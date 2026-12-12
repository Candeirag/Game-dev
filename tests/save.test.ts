import 'fake-indexeddb/auto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREMIUM } from '@/config/balance';
import { CAREER_SCHEMA_VERSION, CareerStateSchema, type CareerState } from '@/domain/schemas';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { IndexedDbStorage, LocalStorageAdapter, MemoryStorage } from '@/persistence/storage';
import {
  NewerSaveError,
  PREMIUM_SAVE_SLOTS,
  SAVE_SLOTS,
  SLOT_LABELS,
  SaveError,
  createEnvelope,
  deleteSave,
  exportCareer,
  exportOriginalCopy,
  importCareer,
  isPremiumSlot,
  listOriginalCopies,
  listSaves,
  loadCareer,
  parseEnvelope,
  saveCareer,
  visibleSlots,
} from '@/persistence/saveService';
import { canonicalStringify, checksumOf } from '@/persistence/checksum';
import { F1_TEAM_NAMES, initialTeams } from '@/data/teams';
import { TRACKS } from '@/data/tracks';
import { renameStoredText } from '@/persistence/migrateV3';
import { rewriteStoredText } from '@/persistence/migrateV11';
import { MIGRATIONS, migrateCareerData, migrateStep } from '@/persistence/migrations';
import {
  buildRaceContext,
  completeWeekend,
  computeCareerStats,
  createWeekendRace,
  driverStandings,
  getPlayer,
  isSeasonComplete,
  resolveEvent,
  simulateRemainingRace,
  startNextSeason,
} from './engineApi';
import { NOW, botExecutiveOffseason, newCareer, pickBestOffer, playExecutiveRound, playRound, playSeason, resolvePending } from './helpers';

describe('checksum', () => {
  it('não depende da ordem das chaves', () => {
    expect(canonicalStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalStringify({ a: { c: 3, d: 2 }, b: 1 }));
    expect(checksumOf({ b: 1, a: 2 })).toBe(checksumOf({ a: 2, b: 1 }));
    expect(checksumOf({ a: 1 })).not.toBe(checksumOf({ a: 2 }));
  });
});

describe('saves', () => {
  const career = playRound(playRound(newCareer(31)));

  it('salva e carrega preservando os dados exatamente', async () => {
    const storage = new MemoryStorage();
    await saveCareer(storage, 'slot1', career, NOW);
    const { career: loaded, recoveredFromBackup } = await loadCareer(storage, 'slot1');
    expect(recoveredFromBackup).toBe(false);
    expect(loaded).toEqual({ ...career, updatedAt: NOW });
    expect(loaded.rounds).toHaveLength(2);
  });

  it('funciona com IndexedDB', async () => {
    const storage = new IndexedDbStorage(indexedDB, 'teste-apex');
    await saveCareer(storage, 'auto', career, NOW);
    const { career: loaded } = await loadCareer(storage, 'auto');
    expect(loaded.rounds).toEqual(career.rounds);
    const slots = await listSaves(storage);
    expect(slots.find((s) => s.slot === 'auto')!.status).toBe('ok');
    expect(slots.find((s) => s.slot === 'slot1')!.status).toBe('empty');
    await deleteSave(storage, 'auto');
    expect((await listSaves(storage)).find((s) => s.slot === 'auto')!.status).toBe('empty');
  });

  it('detecta adulteração pelo checksum', () => {
    const envelope = JSON.parse(JSON.stringify(createEnvelope(career, NOW)));
    envelope.career.reputation = 100;
    expect(() => parseEnvelope(envelope)).toThrow(/checksum/);
  });

  it('recusa dados estruturalmente inválidos mesmo com checksum coerente', () => {
    const envelope = JSON.parse(JSON.stringify(createEnvelope(career, NOW)));
    envelope.career.drivers[0].attributes.pace = 140;
    envelope.checksum = checksumOf(envelope.career);
    expect(() => parseEnvelope(envelope)).toThrow(SaveError);
  });

  it('recusa dados inconsistentes (integridade referencial)', () => {
    const envelope = JSON.parse(JSON.stringify(createEnvelope(career, NOW)));
    envelope.career.rounds.pop();
    envelope.checksum = checksumOf(envelope.career);
    expect(() => parseEnvelope(envelope)).toThrow(/inconsistentes/);
  });

  it('recupera do backup quando o arquivo principal está corrompido', async () => {
    const storage = new MemoryStorage();
    await saveCareer(storage, 'slot2', newCareer(31), NOW);
    await saveCareer(storage, 'slot2', career, NOW);
    storage.rawSet('slot2', { format: 'apex-motorsport-dynasty-save', checksum: 'x', career: {} });
    const { career: loaded, recoveredFromBackup } = await loadCareer(storage, 'slot2');
    expect(recoveredFromBackup).toBe(true);
    expect(loaded.rounds).toHaveLength(0);
    expect((await listSaves(storage)).find((s) => s.slot === 'slot2')!.status).toBe('corrupted');
  });

  it('exporta e importa como JSON', () => {
    const json = exportCareer(career, NOW);
    expect(importCareer(json).rounds).toEqual(career.rounds);
    expect(() => importCareer('não é json')).toThrow(SaveError);
    expect(() => importCareer('{"format":"outro"}')).toThrow(/não é um save/);
  });

  it('recusa saves de versões futuras do schema', () => {
    expect(() => migrateCareerData({ schemaVersion: 99 })).toThrow(/mais nova/);
  });

  it('um save de versão mais nova não é dado como danificado nem trocado pela cópia de segurança', async () => {
    const storage = new MemoryStorage();
    await saveCareer(storage, 'slot1', newCareer(31), NOW);
    await saveCareer(storage, 'slot1', career, NOW);
    // O slot passa a ter um save do "futuro" (o build de uma fase seguinte), com a cópia de segurança de hoje ao lado.
    const future = { ...career, schemaVersion: CAREER_SCHEMA_VERSION + 1, campoNovo: true };
    storage.rawSet('slot1', {
      format: 'apex-motorsport-dynasty-save',
      schemaVersion: CAREER_SCHEMA_VERSION + 1,
      savedAt: NOW,
      checksum: checksumOf(future),
      career: future,
    });
    await expect(loadCareer(storage, 'slot1')).rejects.toThrow(NewerSaveError);
    await expect(loadCareer(storage, 'slot1')).rejects.toThrow(/versão mais nova do jogo.*Atualize/);
    const slot = (await listSaves(storage)).find((s) => s.slot === 'slot1')!;
    expect(slot.status).toBe('newer');
    // Jogar outra carreira neste build não apaga o save mais novo: a gravação é recusada, quantas vezes for.
    for (let i = 0; i < 3; i++) await expect(saveCareer(storage, 'slot1', career, NOW)).rejects.toThrow(/não foi sobrescrito/);
    expect(await storage.get('slot1')).toMatchObject({ career: { schemaVersion: CAREER_SCHEMA_VERSION + 1, campoNovo: true } });
    // Só sai quando o jogador apaga o slot; daí em diante grava normalmente.
    await deleteSave(storage, 'slot1');
    await expect(saveCareer(storage, 'slot1', career, NOW)).resolves.toMatchObject({ schemaVersion: CAREER_SCHEMA_VERSION });
    expect(slot.error).toContain(`formato ${CAREER_SCHEMA_VERSION + 1}; esta versão lê até o ${CAREER_SCHEMA_VERSION}`);
  });

  it('não salva uma carreira inconsistente', async () => {
    const broken = { ...career, nextRoundIndex: 5 };
    await expect(saveCareer(new MemoryStorage(), 'slot3', broken, NOW)).rejects.toThrow(SaveError);
  });

  it('preserva os sistemas da Fase 2 (contrato, finanças, eventos, fechamento de temporada)', async () => {
    const storage = new MemoryStorage();
    const season = playSeason(newCareer(64));
    await saveCareer(storage, 'slot1', season, NOW);
    const { career: loaded } = await loadCareer(storage, 'slot1');
    expect(loaded.offseason).toEqual(season.offseason);
    expect(loaded.contract).toEqual(season.contract);
    expect(loaded.finance).toEqual(season.finance);
    expect(loaded.eventLog).toEqual(season.eventLog);
    // A carreira carregada continua jogável.
    const next = startNextSeason(loaded, pickBestOffer(loaded));
    expect(validateCareerIntegrity(next)).toEqual([]);
  });
});

/**
 * Compatibilidade: saves reais gravados pelo código da Fase 1 (schema 1),
 * guardados em tests/fixtures/v1, precisam abrir e continuar jogáveis.
 */
describe('compatibilidade com saves da Fase 1', () => {
  const load = (name: string) => importCareer(readFileSync(`tests/fixtures/v1/${name}.json`, 'utf8'));
  const raw = (name: string) =>
    JSON.parse(readFileSync(`tests/fixtures/v1/${name}.json`, 'utf8')) as {
      career: { schemaVersion: number; rounds: unknown[]; reputation: number; drivers: { id: string; attributes: unknown }[]; history: unknown[] };
    };

  it('os arquivos são mesmo da versão 1', () => {
    for (const name of ['mid-weekend', 'season-complete', 'second-season']) expect(raw(name).career.schemaVersion).toBe(1);
  });

  it('save no meio de um fim de semana: migra, valida e a corrida pode ser disputada', () => {
    const original = raw('mid-weekend').career;
    const c = load('mid-weekend');
    expect(c.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(CareerStateSchema.safeParse(c).success).toBe(true);
    expect(validateCareerIntegrity(c)).toEqual([]);
    expect(c.categoryId).toBe('kart-regional');
    expect(c.rounds).toHaveLength(original.rounds.length);
    expect(c.weekend).toMatchObject({ phase: 'race', playerParticipates: true });
    expect(c.weekend!.entrants).toHaveLength(20);
    // Os atributos e resultados do jogador não mudam na migração.
    expect(getPlayer(c).attributes).toEqual(original.drivers.find((d) => d.id === 'player')!.attributes);
    expect(computeCareerStats(c, 'player').starts).toBe(3);
    // Sistemas novos no estado inicial.
    expect(c.contract.teamId).toBe(getPlayer(c).teamId);
    expect(c.finance.cash).toBeGreaterThan(0);
    expect(c.drivers.filter((d) => d.role === 'reserve')).toHaveLength(10);
    // Continua do ponto em que parou: termina a etapa e o resto da temporada.
    const finished = playSeason(continueWeekend(c));
    expect(finished.rounds).toHaveLength(10);
    expect(validateCareerIntegrity(finished)).toEqual([]);
  });

  it('save com a temporada terminada: ganha o fechamento e as propostas', () => {
    const original = raw('season-complete').career;
    const c = load('season-complete');
    expect(validateCareerIntegrity(c)).toEqual([]);
    expect(isSeasonComplete(c)).toBe(true);
    expect(c.offseason).not.toBeNull();
    expect(c.offseason!.reputationBefore).toBe(original.reputation);
    expect(c.offseason!.playerPosition).toBe(driverStandings(c).find((s) => s.driverId === 'player')!.position);
    expect(c.license.history).toHaveLength(1);
    const next = startNextSeason(c, pickBestOffer(c));
    expect(next.season).toBe(2);
    expect(validateCareerIntegrity(playRound(next))).toEqual([]);
  });

  it('save na segunda temporada: o histórico arquivado é mantido e convertido', () => {
    const c = load('second-season');
    expect(validateCareerIntegrity(c)).toEqual([]);
    expect(c.season).toBe(2);
    expect(c.history).toHaveLength(1);
    expect(c.history[0]).toMatchObject({ categoryId: 'kart-regional', season: 1 });
    expect(c.history[0]!.rounds).toHaveLength(10);
    expect(c.history[0]!.playerTeamName.length).toBeGreaterThan(0);
    expect(c.license.history).toHaveLength(1);
    expect(computeCareerStats(c, 'player').starts).toBe(11);
    const finished = playSeason(c);
    expect(finished.offseason).not.toBeNull();
    expect(validateCareerIntegrity(finished)).toEqual([]);
  });

  it('um save migrado pode ser regravado e relido na versão nova', async () => {
    const storage = new MemoryStorage();
    const c = load('second-season');
    await saveCareer(storage, 'slot1', c, NOW);
    const { career: again } = await loadCareer(storage, 'slot1');
    expect(again).toEqual({ ...c, updatedAt: NOW });
  });
});

/** Termina a etapa de um save carregado com o fim de semana em andamento. */
function continueWeekend(c: Parameters<typeof playRound>[0]) {
  const race = simulateRemainingRace(createWeekendRace(c), buildRaceContext(c), { mode: 'balanced', auto: true });
  return resolvePending(completeWeekend(c, race));
}

/**
 * Degrau 3 → 4 (Fase 0): os nomes próprios das categorias e das equipes entram no lugar dos de
 * marcas reais em tudo o que o save traz escrito, sem mexer em mais nada.
 */
describe('migração da versão 3 para a 4', () => {
  const V3 = ['fase0-monoposto-com-academia', 'fase0-topo-fim-de-temporada', 'fase0-dirigente-dono-de-equipe'] as const;
  const rawCareer = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v3/${name}.json`, 'utf8')) as { career: Record<string, unknown> }).career;
  const OLD_NAMES = /\bF[1-4]\b|Fórmula [1-4]\b|Azure F1 Team|Stallion F1/;

  /** Todas as folhas de texto de um save, com o caminho de cada uma. */
  function strings(value: unknown, path = '', out: [string, string][] = []): [string, string][] {
    if (typeof value === 'string') out.push([path, value]);
    else if (Array.isArray(value)) value.forEach((inner, index) => void strings(inner, `${path}[${index}]`, out));
    else if (value !== null && typeof value === 'object') for (const [key, inner] of Object.entries(value)) strings(inner, `${path}.${key}`, out);
    return out;
  }

  /** O save sem os textos: estrutura, números, booleanos e nulos. */
  const withoutStrings = (value: unknown): unknown =>
    typeof value === 'string'
      ? '§'
      : Array.isArray(value)
        ? value.map(withoutStrings)
        : value !== null && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, withoutStrings(inner)]))
          : value;

  it('troca os nomes nas frases, com a contração no gênero do nome novo', () => {
    const cases: [string, string][] = [
      ['Você se formou na Academia Emerald GP: chegou à Fórmula 1.', 'Você se formou na Academia Emerald GP: chegou ao Grand Prix Mundial.'],
      [
        'Você segue na Fórmula 1, pela Albion Grand Prix, como primeiro piloto.',
        'Você segue no Grand Prix Mundial, pela Albion Grand Prix, como primeiro piloto.',
      ],
      ['Você vai disputar a Fórmula 1, pela Massif Racing.', 'Você vai disputar o Grand Prix Mundial, pela Massif Racing.'],
      [
        'Olheiros da Corsa Imperiale, da Fórmula 1, acompanham a sua temporada.',
        'Olheiros da Corsa Imperiale, do Grand Prix Mundial, acompanham a sua temporada.',
      ],
      ['Você subiu para a Fórmula 2, pela Sterling Motorsport.', 'Você subiu para a Fórmula Elite, pela Sterling Motorsport.'],
      [
        'Você comanda a Castilla Racing na Fórmula 2. Meta: terminar entre as 7 primeiras.',
        'Você comanda a Castilla Racing na Fórmula Elite. Meta: terminar entre as 7 primeiras.',
      ],
      ['Regulamento técnico novo na F1: as equipes refizeram o projeto.', 'Regulamento técnico novo no Grand Prix Mundial: as equipes refizeram o projeto.'],
      ['Bia terminou a F3 em 2º.', 'Bia terminou a Fórmula Sprint em 2º.'],
      ['Na F4, a vaga custa caro.', 'Na Fórmula Júnior, a vaga custa caro.'],
      ['Temporada 2038: F1', 'Temporada 2038: GP Mundial'],
      ['Temporada 2033: F4', 'Temporada 2033: F. Júnior'],
      ['Filho(a): F3, Prisma Racing. Perfil: disciplinado.', 'Filho(a): F. Sprint, Prisma Racing. Perfil: disciplinado.'],
      ['Callum Whitaker troca a Orion Grand Prix pela Stallion F1.', 'Callum Whitaker troca a Orion Grand Prix pela Stallion Autosport.'],
      ['Apoio da Academia Azure F1 Team', 'Apoio da Academia Azure Motorsport'],
    ];
    for (const [before, after] of cases) expect(renameStoredText(before)).toBe(after);
  });

  it('acerta a concordância que as versões antigas erravam nos campeonatos de kart', () => {
    expect(renameStoredText('Você subiu para a Campeonato Mundial de Kart, pela Scuderia Aurora.')).toBe(
      'Você subiu para o Campeonato Mundial de Kart, pela Scuderia Aurora.',
    );
    expect(renameStoredText('Você segue na Campeonato Regional de Kart, pela Cerrado Kart Club.')).toBe(
      'Você segue no Campeonato Regional de Kart, pela Cerrado Kart Club.',
    );
    expect(renameStoredText('Ana Teste é o campeão da Kart Regional.')).toBe('Ana Teste é o campeão do Kart Regional.');
    expect(renameStoredText('Léo terminou a Kart Nacional em 4º.')).toBe('Léo terminou o Kart Nacional em 4º.');
  });

  it('não mexe em ids, em nomes parecidos nem no que já está certo', () => {
    for (const text of [
      'f1-azure-f1-team',
      'offer-s12-f1:f1-stallion-f1',
      'Albion Grand Prix',
      'Serra Kart Team',
      'Você é o novo piloto da Cerrado Kart Club no Campeonato Regional de Kart de 2027.',
      'Você subiu para o Grand Prix Mundial, pela Azure Motorsport.',
      'AF1',
      'F10',
    ]) {
      expect(renameStoredText(text)).toBe(text);
    }
  });

  it('preserva o que o jogador digitou, mesmo dentro das frases', () => {
    const typed = ['Scuderia F1'];
    expect(renameStoredText('Scuderia F1', typed)).toBe('Scuderia F1');
    expect(renameStoredText('Você fundou a Scuderia F1, que estreia na Fórmula 4.', typed)).toBe('Você fundou a Scuderia F1, que estreia na Fórmula Júnior.');
    // Numa carreira inteira: o nome da equipe fundada e o sobrenome da família ficam como estão.
    const raw = rawCareer('fase0-dirigente-dono-de-equipe');
    const teams = raw.teams as { id: string; name: string }[];
    const own = { ...teams[0]!, id: 'own-abc', name: 'Equipe F1 do Zé' };
    const inbox = raw.inbox as { id: string; title: string; body: string }[];
    const custom = {
      ...raw,
      teams: [own, ...teams.slice(1)],
      inbox: [{ ...inbox[0]!, title: 'Temporada 2043: F2', body: 'Você fundou a Equipe F1 do Zé, que estreia na Fórmula 2.' }, ...inbox.slice(1)],
    };
    const migrated = migrateStep(custom, 3) as typeof custom;
    expect(migrated.teams[0]!.name).toBe('Equipe F1 do Zé');
    expect(migrated.inbox[0]).toMatchObject({ title: 'Temporada 2043: F. Elite', body: 'Você fundou a Equipe F1 do Zé, que estreia na Fórmula Elite.' });
  });

  it('uma equipe fundada com sigla "F1" continua abrindo: nome e sigla não são texto para reescrever', () => {
    // O dono rebatiza a equipe do save de exemplo como se a tivesse fundado: id próprio, nome "Força 1", sigla "F1".
    const file = JSON.parse(
      readFileSync('tests/fixtures/v3/fase0-dirigente-dono-de-equipe.json', 'utf8')
        .replaceAll('f2-castilla-racing', 'own-1a2b')
        .replaceAll('Castilla Racing', 'Força 1'),
    ) as { checksum: string; career: { teams: { id: string; name: string; shortName: string }[] } };
    const own = file.career.teams.find((t) => t.id === 'own-1a2b')!;
    own.shortName = 'F1';
    file.checksum = checksumOf(file.career);
    // Passa pelo caminho inteiro de leitura, schema incluído (a sigla tem no máximo quatro letras).
    const career = importCareer(JSON.stringify(file));
    expect(career.teams.find((t) => t.id === 'own-1a2b')).toMatchObject({ name: 'Força 1', shortName: 'F1' });
    expect(career.inbox.some((m) => m.body.includes('Você comanda a Força 1 na Fórmula Elite.'))).toBe(true);
    expect(validateCareerIntegrity(career)).toEqual([]);
  });

  it('o nome de uma equipe fundada é preservado mesmo depois de ela sair do grid', () => {
    const raw = rawCareer('fase0-dirigente-dono-de-equipe');
    const history = raw.history as Record<string, unknown>[];
    const finance = raw.finance as { transactions: Record<string, unknown>[] };
    const inbox = raw.inbox as { title: string; body: string }[];
    const custom = {
      ...raw,
      // A equipe "Scuderia F1" só existe no passado: histórico, retrospecto de dirigente, participações e extrato.
      history: [{ ...history[0], playerTeamId: 'own-9f', playerTeamName: 'Scuderia F1' }, ...history.slice(1)],
      executiveLog: [{ season: 3, teamId: 'own-9f', teamName: 'Scuderia F1' }],
      finance: {
        ...finance,
        stakes: [{ id: 'stake-1', teamId: 'own-9f', teamName: 'Scuderia F1' }],
        transactions: [{ ...finance.transactions[0], label: 'Fundação da equipe Scuderia F1' }, ...finance.transactions.slice(1)],
      },
      inbox: [
        { ...inbox[0]!, title: 'Temporada 2030: F4', body: 'Você fundou a Scuderia F1, que estreia na Fórmula 4. Você comanda a Scuderia F1 na Fórmula 4.' },
        ...inbox.slice(1),
      ],
    };
    const migrated = migrateStep(custom, 3) as typeof custom;
    expect(migrated.history[0]).toMatchObject({ playerTeamName: 'Scuderia F1' });
    expect(migrated.executiveLog[0]).toMatchObject({ teamName: 'Scuderia F1' });
    expect(migrated.finance.stakes[0]).toMatchObject({ teamName: 'Scuderia F1' });
    expect(migrated.finance.transactions[0]).toMatchObject({ label: 'Fundação da equipe Scuderia F1' });
    expect(migrated.inbox[0]).toMatchObject({
      title: 'Temporada 2030: F. Júnior',
      body: 'Você fundou a Scuderia F1, que estreia na Fórmula Júnior. Você comanda a Scuderia F1 na Fórmula Júnior.',
    });
  });

  it('um nome digitado igual a um nome antigo não impede a troca dos nomes de verdade', () => {
    const raw = rawCareer('fase0-monoposto-com-academia');
    const drivers = raw.drivers as { id: string; isPlayer: boolean; firstName: string; lastName: string }[];
    const inbox = raw.inbox as { title: string; body: string }[];
    const custom = {
      ...raw,
      // Piloto de sobrenome "F1", numa família "F1".
      drivers: drivers.map((d) => (d.isPlayer ? { ...d, firstName: 'Zé', lastName: 'F1' } : d)),
      dynasty: { ...(raw.dynasty as object), surname: 'F1' },
      inbox: [
        { ...inbox[0]!, title: 'Temporada 2040: F1', body: 'Zé F1 subiu para a Fórmula 1, pela Stallion F1. Regulamento técnico novo na F1.' },
        ...inbox.slice(1),
      ],
    };
    const migrated = migrateStep(custom, 3) as typeof custom & { academy: { name: string } };
    // O nome do piloto fica como foi digitado, nos campos e nas frases...
    expect(migrated.drivers.find((d) => d.isPlayer)).toMatchObject({ firstName: 'Zé', lastName: 'F1' });
    expect(migrated.dynasty).toMatchObject({ surname: 'F1' });
    // ...e a categoria, a equipe e a academia de verdade são trocadas mesmo assim.
    expect(migrated.inbox[0]).toMatchObject({
      title: 'Temporada 2040: GP Mundial',
      body: 'Zé F1 subiu para o Grand Prix Mundial, pela Stallion Autosport. Regulamento técnico novo no Grand Prix Mundial.',
    });
    expect(migrated.academy.name).toBe('Academia Stallion Autosport');
  });

  it.each(V3)('%s: só os textos com nomes antigos mudam; estrutura, números e ids ficam iguais', (name) => {
    const before = rawCareer(name);
    const after = migrateStep(before, 3);
    expect(after.schemaVersion).toBe(4);
    expect(withoutStrings({ ...after, schemaVersion: 3 })).toEqual(withoutStrings(before));
    const was = strings(before);
    const now = new Map(strings(after));
    const changed = was.filter(([path, text]) => now.get(path) !== text);
    expect(changed.length).toBeGreaterThan(0);
    // Tudo o que mudou citava um nome antigo (ou a sigla de uma das duas equipes rebatizadas)...
    for (const [path, text] of changed) expect(OLD_NAMES.test(text) || /\.shortName$/.test(path), `${path}: ${text}`).toBe(true);
    // ...e nada do que citava ficou para trás.
    expect(strings(after).filter(([, text]) => OLD_NAMES.test(text))).toEqual([]);
    // Ids e referências não são texto de exibição: continuam idênticos.
    const ids = (career: Record<string, unknown>) => strings(career).filter(([path]) => /(\.id|Id|\.driverId|\.teamId)$/.test(path));
    expect(ids(after)).toEqual(ids(before));
    // Rodar a migração de novo não muda mais nada.
    expect(migrateStep({ ...after, schemaVersion: 3 }, 3)).toEqual(after);
  });

  it('as equipes rebatizadas mantêm o id e ganham o nome e a sigla novos', () => {
    const career = importCareer(readFileSync('tests/fixtures/v3/fase0-topo-fim-de-temporada.json', 'utf8'));
    expect(career.teams.find((t) => t.id === 'f1-azure-f1-team')).toMatchObject({ name: 'Azure Motorsport', shortName: 'AM' });
    expect(career.teams.find((t) => t.id === 'f1-stallion-f1')).toMatchObject({ name: 'Stallion Autosport', shortName: 'SA' });
    // O save aberto é igual ao que o jogo de hoje criaria: as equipes batem com os dados atuais.
    const today = Object.fromEntries(initialTeams('f1').map((t) => [t.id, { name: t.name, shortName: t.shortName }]));
    for (const team of career.teams) expect({ name: team.name, shortName: team.shortName }).toEqual(today[team.id]);
  });

  it('a academia gravada com o nome antigo continua reconhecida', () => {
    const career = importCareer(readFileSync('tests/fixtures/v3/fase0-monoposto-com-academia.json', 'utf8'));
    expect(career.academy).toMatchObject({ f1TeamId: 'f1-stallion-f1', name: 'Academia Stallion Autosport' });
    expect(F1_TEAM_NAMES.some((team) => career.academy?.name === `Academia ${team}`)).toBe(true);
    expect(career.finance.transactions.filter((t) => t.label === 'Apoio da Academia Stallion Autosport').length).toBeGreaterThan(0);
  });

  it('a lista de saves mostra o resumo com os nomes de hoje, mesmo de um arquivo antigo', async () => {
    const storage = new MemoryStorage();
    const envelope = JSON.parse(readFileSync('tests/fixtures/v3/fase0-topo-fim-de-temporada.json', 'utf8')) as { summary: { categoryName: string } };
    expect(envelope.summary.categoryName).toBe('F1');
    storage.rawSet('slot1', envelope);
    const slot = (await listSaves(storage)).find((s) => s.slot === 'slot1')!;
    expect(slot).toMatchObject({ status: 'ok', summary: { categoryName: 'GP Mundial', teamName: 'Rheingold Racing' } });
  });

  it('um save da versão 1 passa por todos os degraus até a atual', () => {
    let data = (JSON.parse(readFileSync('tests/fixtures/v1/second-season.json', 'utf8')) as { career: Record<string, unknown> }).career;
    const seen = [data.schemaVersion];
    while ((data.schemaVersion as number) < CAREER_SCHEMA_VERSION) {
      data = migrateStep(data, data.schemaVersion as number);
      seen.push(data.schemaVersion);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(Object.keys(MIGRATIONS).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(() => migrateStep(data, CAREER_SCHEMA_VERSION)).toThrow(/Não há migração/);
  });
});

describe('migração da versão 5 para a 6 (nascimento)', () => {
  const files = readdirSync('tests/fixtures/v5').filter((name) => name.endsWith('.json'));

  it.each(files)('%s: só acrescenta o nascimento vazio e sobe a versão', (name) => {
    const before = (JSON.parse(readFileSync(`tests/fixtures/v5/${name}`, 'utf8')) as { career: Record<string, unknown> }).career;
    expect(before.schemaVersion).toBe(5);
    expect('birth' in before).toBe(false);
    const after = migrateStep(before, 5);
    expect(after).toEqual({ ...before, schemaVersion: 6, birth: null });
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 5 }, 5)).toEqual(after);
  });

  it.each(files)('%s: abre na versão atual, sem nascimento, e joga igual ao que jogaria antes', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v5/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career.birth).toBeNull();
    expect(validateCareerIntegrity(career)).toEqual([]);
  });

  it('um nascimento já gravado (save da versão 6 relido) passa intacto', () => {
    const career = newCareer(77);
    expect(career.birth).not.toBeNull();
    const raw = { ...(JSON.parse(JSON.stringify(career)) as Record<string, unknown>), schemaVersion: 5 };
    expect(migrateStep(raw, 5).birth).toEqual(career.birth);
  });
});

describe('migração da versão 6 para a 7 (economia e polos)', () => {
  const files = readdirSync('tests/fixtures/v6').filter((name) => name.endsWith('.json'));
  const hubs: Record<string, string> = {
    'kart-regional': 'sao-paulo',
    'kart-national': 'sao-paulo',
    'kart-international': 'italia',
    f4: 'sao-paulo',
    f3: 'inglaterra',
    f2: 'inglaterra',
    f1: 'inglaterra',
  };

  it.each(files)('%s: só acrescenta o polo do campeonato e os vínculos vazios, e sobe a versão', (name) => {
    const before = (JSON.parse(readFileSync(`tests/fixtures/v6/${name}`, 'utf8')) as { career: Record<string, unknown> }).career;
    expect(before.schemaVersion).toBe(6);
    expect('hub' in before).toBe(false);
    const after = migrateStep(before, 6);
    expect(after).toEqual({
      ...before,
      schemaVersion: 7,
      hub: { id: hubs[before.categoryId as string], arrivedSeason: 0 },
      investor: null,
      crowdfund: null,
      sideJob: 'none',
      noDoorSeasons: 0,
    });
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 6 }, 6)).toEqual(after);
  });

  it.each(files)('%s: abre na versão atual, sem investidor, vaquinha nem trabalho paralelo, e sem ano de idioma a cumprir', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v6/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career).toMatchObject({
      hub: { id: hubs[career.categoryId], arrivedSeason: 0 },
      investor: null,
      crowdfund: null,
      sideJob: 'none',
      noDoorSeasons: 0,
    });
    expect(validateCareerIntegrity(career)).toEqual([]);
  });
});

describe('migração da versão 7 para a 8 (lances decisivos e registro de rivalidade)', () => {
  const files = readdirSync('tests/fixtures/v7').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  type StoredRound = { race: Loose };
  type StoredSeason = { rounds: StoredRound[] };
  /** O save da versão 7 como está no arquivo, só com os campos que a migração toca tipados. */
  type V7 = Loose & { relations: Loose; rounds: StoredRound[]; history: StoredSeason[]; executiveOffseason: (Loose & { summary: StoredSeason }) | null };
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v7/${name}`, 'utf8')) as { career: V7 }).career;
  /** As etapas com a lista de lances vazia em cada corrida: é só isso que a migração acrescenta a elas. */
  const withMoments = (rounds: StoredRound[]) => rounds.map((round) => ({ ...round, race: { ...round.race, moments: [] } }));
  /** Todos os lugares do save em que um resultado de corrida fica guardado. */
  const storedRaces = (career: CareerState) => [
    ...career.rounds,
    ...career.history.flatMap((season) => season.rounds),
    ...(career.executiveOffseason?.summary.rounds ?? []),
  ];

  it('os saves da versão 7 têm corridas guardadas nos três lugares: etapas do ano, histórico e balanço do dirigente', () => {
    const careers = files.map(read);
    expect(careers.some((c) => c.rounds.length > 0)).toBe(true);
    expect(careers.some((c) => c.history.some((season) => season.rounds.length > 0))).toBe(true);
    expect(careers.some((c) => (c.executiveOffseason?.summary.rounds.length ?? 0) > 0)).toBe(true);
  });

  it.each(files)('%s: só acrescenta a lista de lances a cada corrida guardada e o registro de rivalidade, e sobe a versão', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(7);
    expect('rivalryLog' in before.relations).toBe(false);
    const stored = [...before.rounds, ...before.history.flatMap((season) => season.rounds), ...(before.executiveOffseason?.summary.rounds ?? [])];
    expect(stored.some((round) => 'moments' in round.race)).toBe(false);
    const after = migrateStep(before, 7);
    expect(after).toEqual({
      ...before,
      schemaVersion: 8,
      relations: { ...before.relations, rivalryLog: [] },
      rounds: withMoments(before.rounds),
      history: before.history.map((season) => ({ ...season, rounds: withMoments(season.rounds) })),
      executiveOffseason: before.executiveOffseason && {
        ...before.executiveOffseason,
        summary: { ...before.executiveOffseason.summary, rounds: withMoments(before.executiveOffseason.summary.rounds) },
      },
    });
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 7 }, 7)).toEqual(after);
  });

  it.each(files)('%s: abre na versão atual, com todas as corridas guardadas sem lances e sem registro de rivalidade', (name) => {
    const before = read(name);
    const career = importCareer(readFileSync(`tests/fixtures/v7/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(storedRaces(career).every((round) => round.race.moments.length === 0)).toBe(true);
    // Nenhuma corrida se perde no caminho, e as rivalidades que o save trazia continuam as mesmas.
    expect(storedRaces(career)).toHaveLength(
      before.rounds.length + before.history.reduce((sum, season) => sum + season.rounds.length, 0) + (before.executiveOffseason?.summary.rounds.length ?? 0),
    );
    expect(career.relations).toEqual({ ...before.relations, rivalryLog: [] });
    expect(validateCareerIntegrity(career)).toEqual([]);
  });

  // Carreira jogada já na versão 8: na primeira etapa o robô responde a todos os lances pela opção
  // mais arriscada (e toca num rival); na segunda não responde, e o piloto decide pelo estilo.
  const played = playRound(playRound(newCareer(42), { moments: 'bold' }));

  it('uma carreira jogada na versão 8 tem lances respondidos e decididos pelo estilo, e um toque no registro', () => {
    const [answered, byStyle] = played.rounds.map((round) => round.race.moments);
    expect(answered!.length).toBeGreaterThan(0);
    expect(answered!.every((moment) => !moment.auto)).toBe(true);
    expect(byStyle!.length).toBeGreaterThan(0);
    expect(byStyle!.every((moment) => moment.auto)).toBe(true);
    const touch = answered!.find((moment) => moment.contact);
    expect(touch).toBeDefined();
    expect(played.relations.rivalryLog).toEqual([
      { driverId: touch!.rivalId, season: 1, round: 1, lap: touch!.lap, kind: touch!.kind, retired: touch!.outcome === 'retired', fresh: true },
    ]);
    expect(played.relations.rivalries[touch!.rivalId!]).toBeGreaterThan(0);
  });

  it('lances e registro já gravados (save da versão 8 relido) passam intactos pela migração', () => {
    const raw = { ...(JSON.parse(JSON.stringify(played)) as Loose), schemaVersion: 7 };
    const after = migrateStep(raw, 7) as unknown as CareerState;
    expect(after.rounds).toEqual(played.rounds);
    expect(after.relations).toEqual(played.relations);
  });

  it('uma carreira da versão 8 exporta e reimporta igual: os campos novos sobrevivem ao schema', async () => {
    expect(validateCareerIntegrity(played)).toEqual([]);
    expect(CareerStateSchema.parse(JSON.parse(JSON.stringify(played)))).toEqual(played);
    const back = importCareer(exportCareer(played, NOW));
    expect(back).toEqual({ ...played, updatedAt: NOW });
    expect(back.rounds.map((round) => round.race.moments)).toEqual(played.rounds.map((round) => round.race.moments));
    expect(back.relations.rivalryLog).toEqual(played.relations.rivalryLog);
    // E pelo armazenamento do aparelho também, com a carreira ainda jogável depois.
    const storage = new MemoryStorage();
    await saveCareer(storage, 'slot1', played, NOW);
    const { career: loaded } = await loadCareer(storage, 'slot1');
    expect(loaded).toEqual({ ...played, updatedAt: NOW });
    const next = playRound(loaded);
    expect(validateCareerIntegrity(next)).toEqual([]);
    expect(next.relations.rivalryLog.slice(0, 1)).toEqual(played.relations.rivalryLog);
  });
});

describe('migração da versão 8 para a 9 (memória das histórias)', () => {
  const files = readdirSync('tests/fixtures/v8').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v8/${name}`, 'utf8')) as { career: Loose }).career;

  it('os saves da versão 8 têm cartões pendentes do catálogo antigo, para conferir que continuam resolvíveis', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.map(read).some((c) => Array.isArray(c.pendingEvents) && c.pendingEvents.length > 0)).toBe(true);
  });

  it.each(files)('%s: só acrescenta a memória do personagem atual e sobe a versão', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(8);
    expect('story' in before).toBe(false);
    const after = migrateStep(before, 8) as Loose & { story: { seen: { key: string }[] } };
    expect(after).toEqual({
      ...before,
      schemaVersion: 9,
      story: { driverId: before.playerDriverId, seen: after.story.seen, flags: [], people: [], chains: [] },
    });
    // Só entram como vistos os eventos que continuam depois da Fase 5 (família e mudança), na ordem.
    for (const s of after.story.seen) expect(s.key).toMatch(/^(birth-move|family-(partner|wedding|crisis|child|kart|career))#\d+$/);
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 8 }, 8)).toEqual(after);
  });

  it('a mudança para São Paulo que o save já mostrou entra como vista: a próxima pergunta sai com outro texto', () => {
    const before = read('nascimento-mudanca-pendente.json');
    const after = migrateStep(before, 8) as Loose & { story: { seen: { key: string }[] } };
    expect(after.story.seen.map((s) => s.key)).toEqual(['birth-move#0']);
  });

  it.each(files)('%s: abre na versão atual, íntegro, e os cartões antigos pendentes continuam resolvíveis', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v8/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career.story).toMatchObject({ driverId: career.playerDriverId, flags: [], people: [], chains: [] });
    expect(validateCareerIntegrity(career)).toEqual([]);
    let c = career;
    while (c.pendingEvents.length > 0) {
      const event = c.pendingEvents[0]!;
      c = resolveEvent(c, event.id, event.choices[0]!.id).career;
    }
    expect(validateCareerIntegrity(c)).toEqual([]);
  });

  // Carreira jogada já na versão 9: duas etapas com cartões das histórias resolvidos e pendentes.
  const played = playRound(playRound(newCareer(42)));

  it('uma carreira da versão 9 tem memória: os textos vistos e os cartões novos com a chave da variante', () => {
    expect(played.story.seen.length).toBeGreaterThan(0);
    for (const e of played.pendingEvents.filter((x) => x.definitionId.startsWith('story:')))
      expect(played.story.seen.some((s) => s.key === e.storyKey)).toBe(true);
  });

  it('memória já gravada (save da versão 9 relido) passa intacta pela migração', () => {
    const raw = { ...(JSON.parse(JSON.stringify(played)) as Loose), schemaVersion: 8 };
    const after = migrateStep(raw, 8) as unknown as CareerState;
    expect(after.story).toEqual(played.story);
  });

  it('uma carreira da versão 9 exporta e reimporta igual: a memória sobrevive ao schema', async () => {
    expect(validateCareerIntegrity(played)).toEqual([]);
    expect(CareerStateSchema.parse(JSON.parse(JSON.stringify(played)))).toEqual(played);
    const back = importCareer(exportCareer(played, NOW));
    expect(back).toEqual({ ...played, updatedAt: NOW });
    const storage = new MemoryStorage();
    await saveCareer(storage, 'slot1', played, NOW);
    const { career: loaded } = await loadCareer(storage, 'slot1');
    expect(loaded).toEqual({ ...played, updatedAt: NOW });
    const next = playRound(loaded);
    expect(validateCareerIntegrity(next)).toEqual([]);
    expect(next.story.seen.length).toBeGreaterThanOrEqual(played.story.seen.length);
  });
});

describe('migração da versão 9 para a 10 (dinastia e ano de transição)', () => {
  const files = readdirSync('tests/fixtures/v9').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v9/${name}`, 'utf8')) as { career: Loose }).career;
  const readV3 = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v3/${name}`, 'utf8')) as { career: Loose }).career;

  it.each(files)('%s: só acrescenta os campos da dinastia e do ano de transição, e sobe a versão', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(9);
    expect('transition' in before).toBe(false);
    const after = migrateStep(before, 9);
    const dynasty = before.dynasty as Loose & { lineage: Loose[] };
    const family = before.family as Loose & { children: Loose[] };
    expect(after).toEqual({
      ...before,
      schemaVersion: 10,
      family: { ...family, children: family.children.map((c) => ({ ...c, birthTraits: [], kartTest: null })) },
      dynasty: { ...dynasty, lineage: dynasty.lineage.map((l) => ({ ...l, traits: [], partnerName: null, path: null })), relatives: [], elders: [] },
      transition: null,
      // Nenhum save de exemplo da versão 9 está na temporada da aposentadoria.
      retiredSeason: null,
    });
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 9 }, 9)).toEqual(after);
  });

  it.each(files)('%s: abre na versão atual, íntegro, e os eventos pendentes continuam resolvíveis', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v9/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career.transition).toBeNull();
    expect(career.dynasty).toMatchObject({ relatives: [], elders: [] });
    expect(validateCareerIntegrity(career)).toEqual([]);
    let c = career;
    while (c.pendingEvents.length > 0) {
      const event = c.pendingEvents[0]!;
      c = resolveEvent(c, event.id, event.choices[0]!.id).career;
    }
    expect(validateCareerIntegrity(c)).toEqual([]);
  });

  it('os filhos de um save antigo (o do topo, da versão 3) chegam sem traços e sem teste no kart', () => {
    const before = migrateCareerData(readV3('fase0-topo-fim-de-temporada.json')) as unknown as CareerState;
    expect(before.family.children.length).toBeGreaterThan(0);
    for (const child of before.family.children) expect(child).toMatchObject({ birthTraits: [], kartTest: null });
    expect(CareerStateSchema.safeParse(before).success).toBe(true);
  });

  it('o efeito de ter um filho num evento pendente ganha os mesmos campos', () => {
    const before = read('kart-na-largada.json');
    const child = { id: 'child-g1-s9-0', firstName: 'Bia', traits: ['calm'] };
    const pending = [{ id: 'e', choices: [{ id: 'yes', outcomes: [{ probability: 1, effects: [{ type: 'child', child }, { type: 'marry' }] }] }] }];
    const after = migrateStep({ ...before, pendingEvents: pending }, 9) as Loose & { pendingEvents: typeof pending };
    expect(after.pendingEvents[0]!.choices[0]!.outcomes[0]!.effects).toEqual([
      { type: 'child', child: { ...child, birthTraits: [], kartTest: null } },
      { type: 'marry' },
    ]);
  });

  it('a temporada da aposentadoria é conhecida quando o save está nela', () => {
    const base = read('dirigente-no-meio-da-temporada.json');
    const season = base.season as number;
    const player = base.playerDriverId as string;
    const round = (driverId: string) => ({ race: { entries: [{ driverId, position: 1 }] } });
    const off = (mode: 'driver' | 'executive') => ({ summary: { mode } });
    const retiredSeason = (patch: Loose) => (migrateStep({ ...base, ...patch }, 9) as Loose).retiredSeason;
    // No fechamento que veio da aposentadoria, o resumo do ano é de piloto.
    expect(retiredSeason({ executiveOffseason: off('driver'), rounds: [] })).toBe(season);
    // Parou no meio do ano: as etapas da temporada têm o resultado dele, antes e depois do fechamento.
    expect(retiredSeason({ executiveOffseason: null, rounds: [round('outro'), round(player)] })).toBe(season);
    expect(retiredSeason({ executiveOffseason: off('executive'), rounds: [round(player)] })).toBe(season);
    // Um ano inteiro fora das pistas, ou alguém que ainda corre: não se sabe (ou não houve) aposentadoria.
    expect(retiredSeason({ executiveOffseason: off('executive'), rounds: [round('outro')] })).toBeNull();
    expect(retiredSeason({ mode: 'driver', executiveOffseason: null, rounds: [round(player)] })).toBeNull();
    // Um valor já gravado passa intacto.
    expect(retiredSeason({ retiredSeason: 3 })).toBe(3);
    // Quem assumiu pelos negócios nunca correu, mesmo com o resumo de piloto (o ano do antecessor) ou
    // com as etapas de quando corria no campeonato: no fechamento, a geração dele começa na temporada
    // seguinte; no meio do ano, a v9 também a gravava na seguinte (a v10, na mesma em que a anterior acaba).
    const dynasty = base.dynasty as Loose;
    const founder = (dynasty.lineage as Loose[])[0]!;
    const lineage = (toSeason: number, fromSeason: number) => ({
      ...dynasty,
      lineage: [
        { ...founder, toSeason, endReason: 'death' },
        { ...founder, generation: 2, driverId: player, fromSeason, toSeason: null },
      ],
    });
    expect(retiredSeason({ executiveOffseason: off('driver'), rounds: [], dynasty: lineage(season, season + 1) })).toBeNull();
    expect(retiredSeason({ executiveOffseason: null, rounds: [round(player)], dynasty: lineage(season, season + 1) })).toBeNull();
    expect(retiredSeason({ executiveOffseason: null, rounds: [round(player)], dynasty: lineage(season, season) })).toBeNull();
    // Um herdeiro que correu e parou neste ano é deduzido como qualquer piloto.
    expect(retiredSeason({ executiveOffseason: off('driver'), rounds: [], dynasty: lineage(season - 1, season) })).toBe(season);
    expect(retiredSeason({ executiveOffseason: null, rounds: [round(player)], dynasty: lineage(season - 2, season - 1) })).toBe(season);
    // A mensagem da aposentadoria no correio basta: quem parou antes da 1ª etapa não tem resumo de
    // piloto nem etapa com o resultado dele, no resto do ano e no fechamento. A de um ano anterior não conta.
    const retiredMessage = (s: number) => [...(base.inbox as Loose[]), { id: `s${s}-retired`, season: s, round: 0, title: 'x', body: 'x', tone: 'neutral' }];
    expect(retiredSeason({ executiveOffseason: null, rounds: [], inbox: retiredMessage(season) })).toBe(season);
    expect(retiredSeason({ executiveOffseason: off('executive'), rounds: [round('outro')], inbox: retiredMessage(season) })).toBe(season);
    expect(retiredSeason({ executiveOffseason: null, rounds: [], inbox: retiredMessage(season - 1) })).toBeNull();
    // Mesmo com a mensagem, quem assumiu pelos negócios neste ano não é quem parou.
    expect(retiredSeason({ executiveOffseason: null, rounds: [], inbox: retiredMessage(season), dynasty: lineage(season, season + 1) })).toBeNull();
  });

  it('dados da versão 10 já gravados passam intactos pela migração', () => {
    const career = importCareer(readFileSync(`tests/fixtures/v9/${files[0]}`, 'utf8'));
    const written: CareerState = {
      ...career,
      transition: { role: 'commentator', season: career.season, protegeId: null, protegeName: null, brand: null, earnings: 1000, seen: ['x'], done: false },
      dynasty: {
        ...career.dynasty,
        elders: [{ driverId: 'd', name: 'Nome Antigo', generation: 1, bornYear: 1990, role: 'retired', teamName: null, sinceSeason: 2 }],
      },
    };
    const raw = { ...(JSON.parse(JSON.stringify(written)) as Loose), schemaVersion: 9 };
    const after = migrateStep(raw, 9) as unknown as CareerState;
    expect(after.transition).toEqual(written.transition);
    expect(after.dynasty.elders).toEqual(written.dynasty.elders);
  });
});

describe('migração da versão 10 para a 11 (metas, prêmios e momentos)', () => {
  const files = readdirSync('tests/fixtures/v10').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v10/${name}`, 'utf8')) as { career: Loose }).career;
  const withGoals = (rounds: unknown) => (rounds as Loose[]).map((r) => ({ ...r, goals: [] }));
  const summary = (s: Loose) => ({ ...s, rounds: withGoals(s.rounds), awards: [] });

  it.each(files)('%s: só acrescenta metas, prêmios e momentos vazios, e sobe a versão', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(10);
    expect('milestones' in before).toBe(false);
    const after = migrateStep(before, 10);
    const weekend = before.weekend as Loose | null;
    const offseason = before.offseason as Loose | null;
    const executive = before.executiveOffseason as (Loose & { summary: Loose }) | null;
    expect(after).toEqual({
      ...before,
      schemaVersion: 11,
      weekend: weekend ? { ...weekend, goals: [] } : null,
      rounds: withGoals(before.rounds),
      history: (before.history as Loose[]).map(summary),
      offseason: offseason ? { ...offseason, awards: [] } : null,
      executiveOffseason: executive ? { ...executive, summary: summary(executive.summary) } : null,
      milestones: [],
    });
    // Rodar de novo sobre o resultado não muda nada.
    expect(migrateStep({ ...after, schemaVersion: 10 }, 10)).toEqual(after);
  });

  it.each(files)('%s: abre na versão atual, íntegro, com as metas preenchidas e o jogo seguindo', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v10/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career.milestones).toEqual([]);
    expect(validateCareerIntegrity(career)).toEqual([]);
    // Um prêmio ou um momento gravado sobrevive à migração (que só acrescenta o que falta).
    const written: CareerState = {
      ...career,
      milestones: [
        {
          id: `firstWin:${career.playerDriverId}`,
          kind: 'firstWin',
          driverId: career.playerDriverId,
          name: 'Nome',
          season: career.season,
          year: career.year,
          round: 1,
          categoryId: career.categoryId,
          trackId: null,
          teamId: 'x',
          teamName: 'X',
          teamColor: '#123456',
          detail: 'Largou em 2º e venceu',
          seen: true,
        },
      ],
    };
    const raw = { ...(JSON.parse(JSON.stringify(written)) as Loose), schemaVersion: 10 };
    expect((migrateStep(raw, 10) as unknown as CareerState).milestones).toEqual(written.milestones);
  });
});

describe('migração da versão 11 para a 12 (nomes do kart, pistas na frase, eventos de gestão e campeonato fechado)', () => {
  const files = readdirSync('tests/fixtures/v11').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v11/${name}`, 'utf8')) as { career: Loose }).career;
  const OLD_KART = /Kart (?:Nacional|Internacional)|Licença (?:Nacional|Internacional) de Kart/;
  const GLUED = new RegExp(`(?<![\\p{L}\\p{N}])(?:em|de|para) (?:${TRACKS.map((t) => t.name).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  /** O save sem as frases: a estrutura, os números, os ids e os nomes. */
  const skeleton = (value: unknown): unknown => {
    if (typeof value === 'string') return /\s/.test(value) ? '§' : value;
    if (Array.isArray(value)) return value.map(skeleton);
    if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, skeleton(inner)]));
    return value;
  };

  it('as regras de texto: os rótulos antigos do kart e a preposição antes do nome da pista', () => {
    expect(rewriteStoredText('Temporada 2031: Kart Nacional')).toBe('Temporada 2031: Kart Brasileiro');
    expect(rewriteStoredText('Caio: Kart Internacional, Atlas Kart Club. Perfil: sangue-frio.')).toBe(
      'Caio: Kart Mundial, Atlas Kart Club. Perfil: sangue-frio.',
    );
    expect(rewriteStoredText('Falta a Licença Nacional de Kart; a Licença Internacional de Kart vem depois.')).toBe(
      'Falta a Licença de Kart Brasileiro; a Licença de Kart Mundial vem depois.',
    );
    // Masculino, feminino, começo de frase e as três preposições.
    expect(rewriteStoredText('Largou em 4º e venceu em Kartódromo Vale do Sol')).toBe('Largou em 4º e venceu no Kartódromo Vale do Sol');
    expect(rewriteStoredText('Em Circuito do Lago, os adversários testaram você.')).toBe('No Circuito do Lago, os adversários testaram você.');
    expect(rewriteStoredText('Um áudio longo depois de Pista da Lombardia')).toBe('Um áudio longo depois da Pista da Lombardia');
    expect(rewriteStoredText('De 12º a 3º em Arena da Baviera, na chuva')).toBe('De 12º a 3º na Arena da Baviera, na chuva');
    expect(rewriteStoredText('No portão de embarque para Pista do Lago de Garda, a mala some.')).toBe(
      'No portão de embarque para a Pista do Lago de Garda, a mala some.',
    );
    expect(rewriteStoredText('O primeiro lugar no grid de Autódromo de Kart do Planalto')).toBe('O primeiro lugar no grid do Autódromo de Kart do Planalto');
    expect(rewriteStoredText('O pódio em Anel do Danúbio e a pole de Circuito das Ardenas.')).toBe(
      'O pódio no Anel do Danúbio e a pole do Circuito das Ardenas.',
    );
  });

  it('não mexe no que já está certo, em nomes parecidos nem em ids', () => {
    for (const text of [
      'Você vai disputar o Campeonato Brasileiro de Kart, pela Atlas Kart Club.',
      'Temporada 2031: Kart Brasileiro',
      'Você venceu no Kartódromo Vale do Sol e na Pista da Lombardia.',
      'Etapa 3: Kartódromo Vale do Sol',
      // A empresa da bolsa e a escolinha de um cartão não são pistas do jogo.
      'Você comprou ações da Pista Mídia.',
      'Venda de Pista Mídia',
      'O jovem treina em Kartódromo Morro Azul.',
      // Só o nome inteiro de uma pista: "Circuito do Lago de…" não é o Circuito do Lago.
      'O traçado lembra o de Circuito do Lagoa.',
      'kart-national',
      'offer-s3-kart-international:atlas',
      'O kart nacional revela pilotos todo ano.',
    ]) {
      expect(rewriteStoredText(text), text).toBe(text);
    }
  });

  it.each(files)('%s: sobe a versão, troca os textos e mantém a estrutura; rodar de novo não muda nada', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(11);
    const after = migrateStep(before, 11);
    expect(after.schemaVersion).toBe(12);
    const text = JSON.stringify(after);
    expect(text).not.toMatch(OLD_KART);
    expect(text.match(GLUED) ?? []).toEqual([]);
    // Só frases mudam: estrutura, números, ids e nomes são os mesmos (fora o que a memória dos eventos
    // de gestão ganha, conferido à parte).
    const { story: _storyAfter, ...restAfter } = after;
    const { story: _storyBefore, ...restBefore } = before;
    expect(skeleton(restAfter)).toEqual(skeleton({ ...restBefore, schemaVersion: 12 }));
    expect(migrateStep({ ...after, schemaVersion: 11 }, 11)).toEqual(after);
  });

  it('um save com os nomes antigos abre com os de hoje, sem sobrar nome antigo', async () => {
    // O dirigente no Mundial de Kart: o título da mensagem do ano e o resumo do save traziam "Kart Internacional".
    const file = readFileSync('tests/fixtures/v11/dirigente-no-meio-da-temporada.json', 'utf8');
    expect(file).toContain('Temporada 2035: Kart Internacional');
    const career = importCareer(file);
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(validateCareerIntegrity(career)).toEqual([]);
    expect(career.inbox.some((m) => m.title === 'Temporada 2035: Kart Mundial')).toBe(true);
    expect(JSON.stringify(career)).not.toMatch(OLD_KART);
    // O resumo de um filho que corre no Brasileiro: "Caio: Kart Nacional, …".
    const succession = importCareer(readFileSync('tests/fixtures/v11/sucessao-com-varios-filhos.json', 'utf8'));
    const descriptions = (succession.succession?.heirs ?? []).map((h) => h.description).join(' ');
    expect(descriptions).toContain('Kart Brasileiro');
    expect(JSON.stringify(succession)).not.toMatch(OLD_KART);
    // A lista de saves mostra o rótulo de hoje, mesmo antes de o arquivo ser aberto e regravado.
    const storage = new MemoryStorage();
    const envelope = JSON.parse(file) as { summary: { categoryName: string } };
    expect(envelope.summary.categoryName).toBe('Kart Internacional');
    storage.rawSet('slot1', envelope);
    const slot = (await listSaves(storage)).find((s) => s.slot === 'slot1')!;
    expect(slot).toMatchObject({ status: 'ok', summary: { categoryName: 'Kart Mundial' } });
  });

  it('preserva o que o jogador digitou: uma equipe fundada com o nome antigo de uma categoria', () => {
    const raw = read('dirigente-no-meio-da-temporada.json');
    const teams = raw.teams as { id: string; name: string }[];
    const own = { ...teams[0]!, id: 'own-abc', name: 'Kart Nacional Racing' };
    const inbox = raw.inbox as { id: string; title: string; body: string }[];
    const custom = {
      ...raw,
      teams: [own, ...teams.slice(1)],
      inbox: [
        { ...inbox[0]!, title: 'Temporada 2040: Kart Nacional', body: 'Você fundou a Kart Nacional Racing, que estreia em Kartódromo Vale do Sol.' },
        ...inbox.slice(1),
      ],
    };
    const migrated = migrateStep(custom, 11) as typeof custom;
    expect(migrated.teams[0]!.name).toBe('Kart Nacional Racing');
    expect(migrated.inbox[0]).toMatchObject({
      title: 'Temporada 2040: Kart Brasileiro',
      body: 'Você fundou a Kart Nacional Racing, que estreia no Kartódromo Vale do Sol.',
    });
  });

  it('os eventos de gestão que o dirigente já viu entram na memória: o texto antigo não volta', () => {
    const raw = read('dirigente-com-filho-piloto.json');
    const log = (raw.eventLog as { definitionId: string; season: number }[]).filter((e) => e.definitionId.startsWith('management-'));
    const types = [...new Set(log.map((e) => e.definitionId))].sort();
    expect(types.length).toBeGreaterThan(3);
    expect((raw.story as { seen: { key: string }[] }).seen.some((s) => s.key.startsWith('management-'))).toBe(false);
    const after = migrateStep(raw, 11) as Loose & { story: { seen: { key: string; season: number; round: number }[] } };
    const marked = after.story.seen.filter((s) => s.key.startsWith('management-'));
    expect(marked.map((s) => s.key).sort()).toEqual(types.map((id) => `${id}#0`));
    for (const s of marked) expect(Number.isInteger(s.season) && s.season >= 1 && Number.isInteger(s.round) && s.round >= 0).toBe(true);
    // O save abre íntegro e, jogando adiante, os tipos já vistos saem com outra variante.
    let career = importCareer(readFileSync('tests/fixtures/v11/dirigente-com-filho-piloto.json', 'utf8'));
    expect(validateCareerIntegrity(career)).toEqual([]);
    const fresh: string[] = [];
    for (let guard = 0; guard < 60 && fresh.length < 3 && !career.succession && career.management; guard++) {
      if (career.nextRoundIndex >= career.calendar.length) career = botExecutiveOffseason(career);
      career = playExecutiveRound(career);
      for (const e of career.pendingEvents) if (e.definitionId.startsWith('management-') && e.storyKey && !fresh.includes(e.storyKey)) fresh.push(e.storyKey);
    }
    expect(fresh.length).toBeGreaterThan(0);
    for (const key of fresh) if (types.includes(key.split('#')[0]!)) expect(key.endsWith('#0'), key).toBe(false);
    // Um evento ainda na fila ganha a chave da variante antiga.
    const pendingEvent = {
      id: 's9-r3-management-factory',
      definitionId: 'management-factory',
      category: 'management',
      season: 9,
      round: 3,
      title: 'Atraso na fábrica',
      body: 'Um lote de peças saiu com defeito.',
      choices: [{ id: 'overtime', label: 'Pagar horas extras', description: '', outcomes: [{ probability: 1, text: 'Pronto.', effects: [] }] }],
    };
    const queued = migrateStep({ ...read('dirigente-no-meio-da-temporada.json'), pendingEvents: [pendingEvent] }, 11) as Loose & {
      pendingEvents: { storyKey?: string }[];
      story: { seen: { key: string }[] };
    };
    expect(queued.pendingEvents[0]!.storyKey).toBe('management-factory#0');
    expect(queued.story.seen.map((s) => s.key)).toContain('management-factory#0');
  });

  it('o que o antecessor viu como dirigente não entra na memória de quem herdou', () => {
    // A 2ª geração nas pistas: o registro ainda traz os eventos de gestão do fundador.
    const raw = read('dinastia-segunda-geracao.json');
    expect((raw.eventLog as { definitionId: string }[]).some((e) => e.definitionId.startsWith('management-'))).toBe(true);
    const after = migrateStep(raw, 11) as Loose & { story: { seen: { key: string }[] } };
    expect(after.story.seen.filter((s) => s.key.startsWith('management-'))).toEqual([]);
  });

  it('campeonato fechado: o ajuste de pontos que chegou depois do fechamento sai da tabela', () => {
    const raw = read('monoposto-fim-de-temporada.json');
    const calendar = raw.calendar as unknown[];
    const offseason = raw.offseason as { playerPosition: number; playerPoints: number };
    expect(offseason).not.toBeNull();
    const late = { driverId: raw.playerDriverId, teamId: null, points: -offseason.playerPoints, reason: 'Irregularidade técnica', round: calendar.length };
    const early = { driverId: 'outro', teamId: null, points: -1, reason: 'Etapa 2', round: 2 };
    const after = migrateStep({ ...raw, adjustments: [early, late] }, 11) as Loose;
    expect(after.adjustments).toEqual([early]);
    // No meio do campeonato, nada sai.
    const mid = read('kart-na-largada.json');
    const kept = { driverId: mid.playerDriverId, teamId: null, points: -3, reason: 'Etapa 2', round: (mid.calendar as unknown[]).length };
    expect((migrateStep({ ...mid, adjustments: [kept] }, 11) as Loose).adjustments).toEqual([kept]);
    // O save com o ajuste tardio abre com a tabela igual ao que o fechamento registrou.
    const envelope = JSON.parse(readFileSync('tests/fixtures/v11/monoposto-fim-de-temporada.json', 'utf8')) as { career: Loose; checksum: string };
    const tampered = { ...envelope.career, adjustments: [late] };
    const career = importCareer(JSON.stringify({ ...envelope, career: tampered, checksum: checksumOf(tampered) }));
    const me = driverStandings(career).find((s) => s.driverId === career.playerDriverId)!;
    expect(career.adjustments).toEqual([]);
    expect(me.position).toBe(career.offseason!.playerPosition);
    expect(me.points).toBe(career.offseason!.playerPoints);
  });
});

describe('migração da versão 13 para a 14 (carreira importada)', () => {
  const files = readdirSync('tests/fixtures/v13').filter((name) => name.endsWith('.json'));
  type Loose = Record<string, unknown>;
  const read = (name: string) => (JSON.parse(readFileSync(`tests/fixtures/v13/${name}`, 'utf8')) as { career: Loose }).career;

  it.each(files)('%s: só acrescenta a marca de importação vazia e sobe a versão', (name) => {
    const before = read(name);
    expect(before.schemaVersion).toBe(13);
    expect('importedAt' in before).toBe(false);
    const after = migrateStep(before, 13);
    expect(after).toEqual({ ...before, schemaVersion: 14, importedAt: null });
    // Rodar de novo sobre o resultado não muda nada, e uma data já gravada fica.
    expect(migrateStep({ ...after, schemaVersion: 13 }, 13)).toEqual(after);
    expect(migrateStep({ ...before, importedAt: '2026-12-01T10:00:00.000Z' }, 13).importedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it.each(files)('%s: abre na versão atual, íntegro e sem a marca (quem marca é a importação na store)', (name) => {
    const career = importCareer(readFileSync(`tests/fixtures/v13/${name}`, 'utf8'));
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(career.importedAt).toBeNull();
    expect(validateCareerIntegrity(career)).toEqual([]);
  });
});

describe('cópia intacta do save de formato anterior', () => {
  const file = (version: string, name: string) => JSON.parse(readFileSync(`tests/fixtures/${version}/${name}.json`, 'utf8')) as Record<string, unknown>;
  const V3 = file('v3', 'fase0-topo-fim-de-temporada');
  /** A versão anterior do jogo só aceita o save se o conteúdo e o checksum forem os que ela gravou. */
  const opensInTheVersionThatWroteIt = (raw: unknown) => {
    const envelope = raw as { schemaVersion: number; checksum: string; career: { schemaVersion: number } };
    return envelope.career.schemaVersion === envelope.schemaVersion && checksumOf(envelope.career) === envelope.checksum;
  };

  it('converter um save do formato 3 guarda o original, que continua lá depois de muitas gravações e de apagar o slot', async () => {
    const storage = new MemoryStorage();
    storage.rawSet('slot1', V3);
    // Abrir converte só na memória: o slot ainda guarda o formato 3 e não há cópia para fazer.
    const { career } = await loadCareer(storage, 'slot1');
    expect(career.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(await listOriginalCopies(storage)).toEqual([]);

    // A primeira gravação troca o formato do slot e guarda o original numa chave separada.
    await saveCareer(storage, 'slot1', career, NOW);
    expect(await storage.get('slot1')).toMatchObject({ schemaVersion: CAREER_SCHEMA_VERSION });
    expect(await storage.get('slot1.original-v3')).toEqual(V3);

    // Várias gravações depois, a cópia de segurança comum já é do formato novo; a do formato 3 está intacta.
    for (let i = 0; i < 4; i++) await saveCareer(storage, 'slot1', career, NOW);
    expect(await storage.get('slot1.backup')).toMatchObject({ schemaVersion: CAREER_SCHEMA_VERSION });
    expect(await storage.get('slot1.original-v3')).toEqual(V3);

    // Apagar o slot, gravar outra carreira nele e gravar nos outros slots também não a tocam.
    await deleteSave(storage, 'slot1');
    expect(await storage.get('slot1')).toBeUndefined();
    await saveCareer(storage, 'slot1', playRound(newCareer(7)), NOW);
    await saveCareer(storage, 'auto', career, NOW);
    expect(await storage.get('slot1.original-v3')).toEqual(V3);
    expect((await storage.keys()).filter((key) => key.includes('original'))).toEqual(['slot1.original-v3']);
  });

  it('a cópia ainda abre: na versão que a gravou (conteúdo e checksum originais) e nesta, pela migração', async () => {
    const storage = new MemoryStorage();
    storage.rawSet('auto', V3);
    const { career } = await loadCareer(storage, 'auto');
    await saveCareer(storage, 'auto', career, NOW);
    await saveCareer(storage, 'auto', career, NOW);

    const text = await exportOriginalCopy(storage, 'auto', 3);
    // O arquivo exportado é o save do formato 3 tal como foi gravado.
    expect(JSON.parse(text)).toEqual(V3);
    expect(opensInTheVersionThatWroteIt(JSON.parse(text))).toBe(true);
    // E esta versão o abre de novo, chegando à mesma carreira que a conversão deu da primeira vez.
    expect(importCareer(text)).toEqual(career);

    // A lista mostra de onde a cópia veio, com o resumo já nos nomes de hoje.
    const [copy, ...others] = await listOriginalCopies(storage);
    expect(others).toEqual([]);
    expect(copy).toMatchObject({
      slot: 'auto',
      version: 3,
      savedAt: V3.savedAt,
      summary: { playerName: (V3.summary as { playerName: string }).playerName, categoryName: 'GP Mundial' },
    });
    await expect(exportOriginalCopy(storage, 'slot2', 3)).rejects.toThrow(/não está mais guardada/);
  });

  it('gravar outra carreira por cima de um save antigo que nem foi aberto também guarda o original', async () => {
    const storage = new MemoryStorage();
    storage.rawSet('auto', V3);
    await saveCareer(storage, 'auto', playRound(newCareer(11)), NOW);
    expect(await storage.get('auto.original-v3')).toEqual(V3);
  });

  it('se o slot já foi convertido e o formato 3 só resta na cópia de segurança, a gravação seguinte o guarda', async () => {
    const storage = new MemoryStorage();
    const converted = importCareer(JSON.stringify(V3));
    // Estado deixado por um build que convertia sem guardar o original: slot no formato novo, cópia de segurança no antigo.
    storage.rawSet('slot2', createEnvelope(converted, NOW));
    storage.rawSet('slot2.backup', V3);
    await saveCareer(storage, 'slot2', converted, NOW);
    expect(await storage.get('slot2.backup')).toMatchObject({ schemaVersion: CAREER_SCHEMA_VERSION });
    expect(await storage.get('slot2.original-v3')).toEqual(V3);
  });

  it('com o slot danificado, o original guardado é o que ainda abre (a cópia de segurança)', async () => {
    const storage = new MemoryStorage();
    storage.rawSet('slot3', { ...V3, checksum: 'adulterado' });
    storage.rawSet('slot3.backup', V3);
    const { career, recoveredFromBackup } = await loadCareer(storage, 'slot3');
    expect(recoveredFromBackup).toBe(true);
    await saveCareer(storage, 'slot3', career, NOW);
    expect(await storage.get('slot3.original-v3')).toEqual(V3);
  });

  it('vale para qualquer formato anterior, e cada um tem a sua cópia', async () => {
    const storage = new MemoryStorage();
    const v1 = file('v1', 'second-season');
    const v2 = file('v2', 'formula-mid-season');
    storage.rawSet('slot1', v1);
    await saveCareer(storage, 'slot1', (await loadCareer(storage, 'slot1')).career, NOW);
    storage.rawSet('slot1', v2);
    await saveCareer(storage, 'slot1', (await loadCareer(storage, 'slot1')).career, NOW);
    expect(await storage.get('slot1.original-v1')).toEqual(v1);
    expect(await storage.get('slot1.original-v2')).toEqual(v2);
    expect((await listOriginalCopies(storage)).map((copy) => [copy.slot, copy.version])).toEqual([
      ['slot1', 2],
      ['slot1', 1],
    ]);
    expect(opensInTheVersionThatWroteIt(await storage.get('slot1.original-v1'))).toBe(true);
  });

  it('save do formato atual não gera cópia nenhuma', async () => {
    const storage = new MemoryStorage();
    const career = playRound(newCareer(31));
    for (let i = 0; i < 3; i++) await saveCareer(storage, 'slot1', career, NOW);
    expect((await storage.keys()).sort()).toEqual(['slot1', 'slot1.backup']);
    expect(await listOriginalCopies(storage)).toEqual([]);
  });

  it('com o armazenamento quase cheio, a gravação abre mão da cópia de segurança, nunca do original nem do progresso', async () => {
    // localStorage com espaço para dois saves e meio: é o que um aparelho sem IndexedDB tem, com slot e cópia de segurança.
    const small = file('v3', 'atual-kart-na-largada');
    const unit = JSON.stringify(small).length;
    const data = new Map<string, string>();
    const limited = {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      removeItem: (key: string) => void data.delete(key),
      clear: () => data.clear(),
      setItem(key: string, value: string) {
        const used = [...data].reduce((total, [k, v]) => total + (k === key ? 0 : v.length), 0);
        if (used + value.length > unit * 2.5) throw new DOMException('cota excedida', 'QuotaExceededError');
        data.set(key, value);
      },
    } satisfies Storage;
    const storage = new LocalStorageAdapter(limited);
    await storage.setMany({ slot1: small });
    await storage.setMany({ 'slot1.backup': small });

    const { career } = await loadCareer(storage, 'slot1');
    for (const day of ['2031-01-01', '2031-01-02', '2031-01-03']) {
      // Cada gravação cabe e fica: o slot traz a gravação mais recente, e ela abre.
      const now = `${day}T12:00:00.000Z`;
      await saveCareer(storage, 'slot1', career, now);
      expect(await storage.get('slot1')).toMatchObject({ savedAt: now, schemaVersion: CAREER_SCHEMA_VERSION });
      expect((await loadCareer(storage, 'slot1')).career.updatedAt).toBe(now);
      expect(await storage.get('slot1.original-v3')).toEqual(small);
    }
    // Slot, original e cópia de segurança não cabem juntos: quem ficou de fora foi a cópia de segurança.
    expect((await storage.keys()).sort()).toEqual(['slot1', 'slot1.original-v3']);
  });

  it('se nem o essencial puder ser gravado, o erro aparece e o save antigo continua no slot', async () => {
    const storage = new IndexedDbStorage(indexedDB, 'teste-copia-original');
    await storage.setMany({ slot1: V3 });
    const { career } = await loadCareer(storage, 'slot1');
    // Um valor que o IndexedDB não consegue guardar faz a transação inteira falhar.
    const failing = Object.create(storage, {
      setMany: { value: (entries: Record<string, unknown>) => storage.setMany({ ...entries, 'slot1.original-v3': () => 'não clonável' }) },
    }) as IndexedDbStorage;
    await expect(saveCareer(failing, 'slot1', career, NOW)).rejects.toThrow();
    expect(await storage.get('slot1')).toEqual(V3);
    expect(await storage.get('slot1.backup')).toBeUndefined();
  });
});

describe('slots de save e os slots a mais do premium (Fase 9)', () => {
  it('os slots de sempre continuam na mesma ordem e os a mais entram no fim', () => {
    expect(SAVE_SLOTS.slice(0, 4)).toEqual(['auto', 'slot1', 'slot2', 'slot3']);
    expect(SAVE_SLOTS.slice(4)).toEqual([...PREMIUM_SAVE_SLOTS]);
    // A quantidade é a da tabela do premium, a mesma que o texto da loja promete.
    expect(PREMIUM_SAVE_SLOTS).toHaveLength(PREMIUM.EXTRA_SAVE_SLOTS);
    expect(SAVE_SLOTS.filter(isPremiumSlot)).toEqual([...PREMIUM_SAVE_SLOTS]);
    expect(isPremiumSlot('auto')).toBe(false);
    // Todo slot tem nome, e nenhum nome se repete.
    const labels = SAVE_SLOTS.map((slot) => SLOT_LABELS[slot]);
    expect(labels.every((label) => label.length > 0)).toBe(true);
    expect(new Set(labels).size).toBe(SAVE_SLOTS.length);
    expect(Object.keys(SLOT_LABELS).sort()).toEqual([...SAVE_SLOTS].sort());
  });

  it('um slot a mais guarda, lista, abre, exporta e apaga como qualquer outro, com cópia de segurança', async () => {
    const storage = new MemoryStorage();
    const career = newCareer(31);
    for (const slot of PREMIUM_SAVE_SLOTS) {
      await saveCareer(storage, slot, career, NOW);
      await saveCareer(storage, slot, playRound(career), NOW);
    }
    const listed = await listSaves(storage);
    expect(listed.map((info) => info.slot)).toEqual([...SAVE_SLOTS]);
    for (const slot of PREMIUM_SAVE_SLOTS) {
      expect(listed.find((info) => info.slot === slot)).toMatchObject({ status: 'ok', summary: { roundsCompleted: 1 } });
      const { career: loaded, recoveredFromBackup } = await loadCareer(storage, slot);
      expect(recoveredFromBackup).toBe(false);
      expect(importCareer(exportCareer(loaded, NOW))).toEqual({ ...loaded, updatedAt: NOW });
    }
    // Slot danificado recorre à cópia de segurança, como nos slots de sempre.
    storage.rawSet('slot5', { lixo: true });
    expect((await loadCareer(storage, 'slot5')).recoveredFromBackup).toBe(true);

    await deleteSave(storage, 'slot4');
    expect((await listSaves(storage)).find((info) => info.slot === 'slot4')?.status).toBe('empty');
    expect((await storage.keys()).sort()).toEqual(['slot5', 'slot5.backup', 'slot6', 'slot6.backup']);
  });

  it('sem o direito, slot a mais vazio não aparece; com qualquer coisa gravada, aparece sempre', async () => {
    const storage = new MemoryStorage();
    const semNada = await listSaves(storage);
    expect(visibleSlots(semNada, false).map((info) => info.slot)).toEqual(['auto', 'slot1', 'slot2', 'slot3']);
    expect(visibleSlots(semNada, true).map((info) => info.slot)).toEqual([...SAVE_SLOTS]);

    // Quem perdeu o premium (estorno) continua vendo, carregando e exportando o que gravou lá.
    await saveCareer(storage, 'slot5', newCareer(32), NOW);
    storage.rawSet('slot6', { lixo: true });
    const listed = await listSaves(storage);
    expect(visibleSlots(listed, false).map((info) => [info.slot, info.status])).toEqual([
      ['auto', 'empty'],
      ['slot1', 'empty'],
      ['slot2', 'empty'],
      ['slot3', 'empty'],
      ['slot5', 'ok'],
      ['slot6', 'corrupted'],
    ]);
    expect((await loadCareer(storage, 'slot5')).career.seed).toBe(32);
  });
});
