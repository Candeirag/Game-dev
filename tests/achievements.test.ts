/**
 * Conquistas (Fase 7): um teste para cada um dos 40 critérios, com a carreira montada à mão para
 * cumprir só aquele (e a carreira nova, que não cumpre nenhum), mais os itens de visual, o progresso
 * do aparelho e a camada das lojas atrás da flag.
 */
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_RULES } from '@/config/balance';
import type { CareerState, Child, ManagedTeam, Offseason, SeasonSummary, TraitId } from '@/domain/schemas';
import { ACHIEVEMENT_IDS, ACHIEVEMENTS, type AchievementId } from '@/data/achievements';
import { BIRTH_TRAITS } from '@/data/birth';
import { HELMET_DESIGNS } from '@/data/cosmetics';
import { initialTeams } from '@/data/teams';
import { FEATURE_FLAGS } from '@/config/featureFlags';
import { chooseHelmet, emptyProgress, markReported, mergeCareerProgress, unlockedCosmetics, unlockedIds } from '@/persistence/progress';
import { pendingStoreReports, reportToStore, storeAchievementId, type GameServicesBridge } from '@/platform/gameServices';
import { achievementsMet, getPlayer, newAchievements, rankTeams } from './engineApi';
import { NOW, newCareer } from './helpers';
import { archived, award, entry, roundRecord, withHistory, withRound } from './phase7Helpers';

const base = newCareer(12345);
const P = base.playerDriverId;
const T = getPlayer(base).teamId ?? '';
const regionalGrid = initialTeams('kart-regional').length * 2;

/** Uma corrida da temporada em curso com o resultado do jogador. */
const race = (c: CareerState, position: number, grid: number, options: Parameters<typeof roundRecord>[3] & { teamId?: string } = {}) =>
  withRound(c, roundRecord(c.season, c.rounds.length + 1, [entry(P, options.teamId ?? T, position, grid)], options));

/** Temporada arquivada em que o jogador correu (com uma etapa) e terminou na posição dada. */
const seasonOf = (
  categoryId: SeasonSummary['categoryId'],
  options: { champion?: boolean; wins?: number; driverId?: string; awards?: SeasonSummary['awards'] } = {},
) => {
  const id = options.driverId ?? P;
  const wins = options.wins ?? (options.champion ? 3 : 0);
  const rows = options.champion
    ? [
        { driverId: id, points: 100, wins },
        { driverId: 'rival', points: 80, wins: 1 },
      ]
    : [
        { driverId: 'rival', points: 100, wins: 3 },
        { driverId: id, points: 80, wins },
      ];
  return archived(1, categoryId, rows, { awards: options.awards ?? [], rounds: [roundRecord(1, 1, [entry(id, 'eq', options.champion ? 1 : 2, 3)])] });
};

const defects = (Object.keys(BIRTH_TRAITS) as TraitId[]).filter((id) => BIRTH_TRAITS[id].kind === 'defect');
const lineageOf = (ids: string[]): CareerState['dynasty'] => ({
  ...base.dynasty,
  generation: ids.length,
  lineage: ids.map((driverId, i) => ({ ...(base.dynasty.lineage[0] as CareerState['dynasty']['lineage'][number]), driverId, generation: i + 1 })),
});
const fakeChild = (extra: Partial<Child> = {}) => ({ id: 'filho', kartTest: null, driver: null, ...extra }) as unknown as Child;
const youngDriver = base.drivers.find((d) => !d.isPlayer && d.age <= ACHIEVEMENT_RULES.REVEAL_MAX_AGE);
const executiveClosing = (summary: SeasonSummary): CareerState => ({
  ...base,
  executiveOffseason: { summary } as unknown as NonNullable<CareerState['executiveOffseason']>,
});

/** Para cada conquista, uma carreira que cumpre o critério. */
const CASES: Record<AchievementId, () => CareerState> = {
  'primeira-largada': () => race(base, 12, 14),
  'primeiro-podio': () => race(base, 3, 6),
  'primeira-vitoria': () => race(base, 1, 2),
  'primeira-pole': () => race(base, 5, 1),
  'primeiro-titulo': () => withHistory(base, [seasonOf('kart-regional', { champion: true })]),
  monopostos: () => withHistory(base, [seasonOf('f4')]),
  'estreia-topo': () => withHistory(base, [seasonOf('f1')]),
  'vitoria-topo': () => withHistory(base, [seasonOf('f1', { wins: 1 })]),
  'titulo-mundial': () => withHistory(base, [seasonOf('f1', { champion: true })]),
  'dez-vitorias': () => withHistory(base, [seasonOf('kart-regional', { wins: 6 }), seasonOf('kart-national', { wins: 4 })]),
  'tres-degraus': () =>
    withHistory(base, [seasonOf('kart-regional', { champion: true }), seasonOf('kart-national', { champion: true }), seasonOf('f4', { champion: true })]),
  'piloto-do-ano': () => withHistory(base, [seasonOf('kart-regional', { awards: [award('driver', P)] })]),
  revelacao: () => withHistory(base, [seasonOf('kart-regional', { awards: [award('rookie', P)] })]),
  'ultrapassagem-do-ano': () => withHistory(base, [seasonOf('kart-regional', { awards: [award('overtake', P)] })]),
  'hall-da-fama': () => withHistory(base, [seasonOf('f1', { champion: true })]),

  'topo-nascendo-pobre': () => ({
    ...withHistory(base, [seasonOf('f1')]),
    birth: base.birth && { ...base.birth, origin: 'humble', parents: { mother: 'diarista', father: 'servente-de-obra' } },
  }),
  'topo-do-interior': () => ({ ...withHistory(base, [seasonOf('f1')]), birth: base.birth && { ...base.birth, region: 'interior' } }),
  'pior-kart': () => race(base, 1, 9, { teamId: rankTeams(base.teams).at(-1)?.id }),
  'chuva-do-fundo': () => race(base, 1, Math.ceil(regionalGrid * ACHIEVEMENT_RULES.BACK_OF_GRID_SHARE), { wetness: 0.8 }),
  'ultimo-ao-podio': () => race(base, 3, regionalGrid),
  'mais-piloto-que-carro': () => {
    const weak = rankTeams(base.teams)[ACHIEVEMENT_RULES.UNDERDOG_CAR_RANK + 1]?.id ?? T;
    const c = race(base, 1, 4, { teamId: weak });
    return {
      ...c,
      drivers: c.drivers.map((d) => (d.id === P ? { ...d, teamId: weak } : d)),
      offseason: { championDriverId: P, championTeamId: weak, awards: [] } as unknown as Offseason,
    };
  },
  'dois-defeitos': () => ({
    ...withHistory(base, [seasonOf('kart-regional', { champion: true })]),
    birth: base.birth && {
      ...base.birth,
      traits: defects.slice(0, 2).map((id) => ({ id, revealedSeason: null, revealedRound: null })),
    },
  }),

  'primeiro-filho': () => ({ ...base, family: { ...base.family, children: [fakeChild()] } }),
  'teste-no-kart': () => ({
    ...base,
    family: { ...base.family, children: [fakeChild({ kartTest: { season: 1, depth: 'full', gap: 0.4, revealed: [] } as unknown as Child['kartTest'] })] },
  }),
  sucessao: () => ({ ...base, dynasty: lineageOf(['fundador', P]) }),
  'herdeiro-vence': () => ({ ...race(base, 1, 3), dynasty: lineageOf(['fundador', P]) }),
  'pai-e-filho-campeoes': () => ({
    ...withHistory(base, [seasonOf('kart-regional', { champion: true, driverId: 'fundador' }), seasonOf('kart-regional', { champion: true })]),
    dynasty: lineageOf(['fundador', P]),
  }),
  'tres-geracoes-no-topo': () => ({
    ...withHistory(base, [seasonOf('f1', { driverId: 'avo' }), seasonOf('f1', { driverId: 'pai' }), seasonOf('f1')]),
    dynasty: lineageOf(['avo', 'pai', P]),
  }),
  'familia-de-campeoes': () =>
    withHistory(
      base,
      Array.from({ length: ACHIEVEMENT_RULES.FAMILY_TITLES }, () => seasonOf('kart-regional', { champion: true })),
    ),

  'chefe-de-equipe': () => ({ ...base, executiveLog: [{ season: 1, categoryId: 'f4', teamName: 'Equipe', position: 4, target: 5, profit: 0 }] }),
  'dono-de-equipe': () => ({
    ...base,
    finance: {
      ...base.finance,
      stakes: [{ id: 's', teamId: 't', teamName: 'Equipe', categoryId: 'f4', share: 1, cost: 1, value: 1, lastPosition: 3, lastDividend: 0 }],
    },
  }),
  'titulo-de-dirigente': () =>
    withHistory(base, [archived(1, 'f4', [{ driverId: 'x', points: 90, wins: 4 }], { mode: 'executive', playerTeamId: 'minha', championTeamId: 'minha' })]),
  'fundada-campea': () =>
    withHistory(base, [archived(1, 'f4', [{ driverId: 'x', points: 90, wins: 4 }], { mode: 'executive', playerTeamId: 'own-1a', championTeamId: 'own-1a' })]),
  'revelar-campeao': () =>
    executiveClosing(
      archived(1, 'kart-regional', [{ driverId: youngDriver?.id ?? 'x', teamId: 'minha', points: 90, wins: 4 }], { mode: 'executive', playerTeamId: 'minha' }),
    ),
  'filho-na-equipe': () => ({
    ...base,
    management: { teamId: T } as unknown as ManagedTeam,
    family: { ...base.family, children: [fakeChild({ driver: { id: 'filho' } as Child['driver'] })] },
    drivers: [...base.drivers, { ...getPlayer(base), id: 'filho', isPlayer: false, teamId: T, role: 'second' }],
  }),

  'titulo-sem-vitoria': () => withHistory(base, [seasonOf('kart-national', { champion: true, wins: 0 })]),
  'por-um-ponto': () =>
    withHistory(base, [
      archived(1, 'kart-regional', [
        { driverId: 'rival', points: 100, wins: 3 },
        { driverId: P, points: 99, wins: 2 },
      ]),
    ]),
  'ultima-volta': () =>
    race(base, 1, 2, {
      moments: [
        {
          lap: 20,
          kind: 'lastLap',
          option: 'allIn',
          rivalId: 'rival',
          chance: 0.4,
          success: true,
          auto: false,
          outcome: 'won',
          contact: false,
          penaltySeconds: 0,
          message: 'Passou na última volta.',
        },
      ],
    }),
  'velha-guarda': () => {
    const c = race(base, 8, 9);
    return { ...c, drivers: c.drivers.map((d) => (d.id === P ? { ...d, age: ACHIEVEMENT_RULES.VETERAN_AGE } : d)) };
  },
  'fogo-amigo': () =>
    withRound(
      base,
      roundRecord(1, 1, [entry(P, T, 5, 4), entry('companheiro', T, 6, 5)], {
        events: [{ lap: 3, type: 'collision', driverId: P, otherDriverId: 'companheiro', message: 'Toque entre os dois carros da equipe.' }],
      }),
    ),
};

describe('conquistas', () => {
  it('são 40, com ids únicos, textos sem gênero para "você" e um critério para cada', () => {
    expect(ACHIEVEMENTS).toHaveLength(40);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(40);
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([...ACHIEVEMENT_IDS]);
    expect(Object.keys(CASES).sort()).toEqual([...ACHIEVEMENT_IDS].sort());
    for (const a of ACHIEVEMENTS) {
      expect(a.description, a.id).not.toMatch(/\b(campeão|campeã|sozinho|sozinha|o piloto vencedor)\b/i);
      expect(a.store.gameCenter, a.id).toMatch(/^com\.apexmotorsportdynasty\.app\.[a-z0-9_]+$/);
    }
    // Todos os grupos pedidos estão presentes, com as secretas no fim.
    expect(new Set(ACHIEVEMENTS.map((a) => a.group))).toEqual(new Set(['career', 'overcoming', 'dynasty', 'executive', 'secret']));
  });

  it('uma carreira que acabou de começar não cumpre nenhuma', () => {
    expect(achievementsMet(base)).toEqual([]);
  });

  it.each(ACHIEVEMENT_IDS)('%s: o critério reconhece a carreira que o cumpre', (id) => {
    const met = achievementsMet(CASES[id]());
    expect(met).toContain(id);
  });

  it('chegar ao topo com a família de renda maior não é "nascer pobre"', () => {
    const rich = { ...CASES['topo-nascendo-pobre'](), birth: base.birth && { ...base.birth, parents: { mother: 'professora', father: 'eletricista' } } };
    expect(achievementsMet(rich)).not.toContain('topo-nascendo-pobre');
    expect(achievementsMet(rich)).toContain('estreia-topo');
  });

  it('vencer na chuva largando na frente, ou no seco do fundo, não é "dono da chuva"', () => {
    expect(achievementsMet(race(base, 1, 2, { wetness: 0.9 }))).not.toContain('chuva-do-fundo');
    expect(achievementsMet(race(base, 1, regionalGrid - 1, { wetness: 0 }))).not.toContain('chuva-do-fundo');
  });

  it('vencer com uma equipe que não é a mais fraca não é "milagre na oficina"', () => {
    expect(achievementsMet(race(base, 1, 9, { teamId: rankTeams(base.teams)[0]?.id }))).not.toContain('pior-kart');
  });

  it('títulos em gerações separadas por uma sem título não são "pais e filhos"', () => {
    const c = {
      ...withHistory(base, [seasonOf('kart-regional', { champion: true, driverId: 'avo' }), seasonOf('kart-regional', { champion: true })]),
      dynasty: lineageOf(['avo', 'pai', P]),
    };
    expect(achievementsMet(c)).not.toContain('pai-e-filho-campeoes');
  });

  it('vencer garantindo a posição na última volta não é "na última volta": tem de passar o rival', () => {
    const secured = race(base, 1, 2, {
      moments: [
        { lap: 20, kind: 'lastLap', option: 'secure', chance: 0.9, success: true, auto: true, outcome: 'won', contact: false, penaltySeconds: 0, message: 'x' },
      ],
    });
    expect(achievementsMet(secured)).not.toContain('ultima-volta');
  });

  it('a equipe fundada campeã é dela só quando o id é de equipe fundada', () => {
    expect(achievementsMet(CASES['titulo-de-dirigente']())).not.toContain('fundada-campea');
  });

  it('newAchievements devolve só o que ainda não está desbloqueado', () => {
    const c = CASES['primeira-vitoria']();
    expect(newAchievements(c, new Set())).toEqual(expect.arrayContaining(['primeira-largada', 'primeiro-podio', 'primeira-vitoria']));
    expect(newAchievements(c, new Set(['primeira-largada', 'primeiro-podio', 'primeira-vitoria']))).toEqual([]);
  });
});

describe('progresso do aparelho: conquistas e itens de visual', () => {
  it('desbloqueia uma vez, com data e carreira, e nunca tira o que já foi desbloqueado', () => {
    const first = mergeCareerProgress(emptyProgress(), CASES['primeiro-titulo'](), NOW);
    expect(first.unlocked).toContain('primeiro-titulo');
    expect(first.progress.achievements['primeiro-titulo']).toEqual({ at: NOW, career: expect.stringMatching(/^Família /) });
    const again = mergeCareerProgress(first.progress, CASES['primeiro-titulo'](), '2030-01-01T00:00:00.000Z');
    expect(again.unlocked).toEqual([]);
    expect(again.progress.achievements['primeiro-titulo']?.at).toBe(NOW);
    // Outra carreira, sem título, não apaga nada.
    expect(unlockedIds(mergeCareerProgress(again.progress, base, NOW).progress)).toContain('primeiro-titulo');
  });

  it('o primeiro título libera o capacete dourado; um capacete bloqueado não pode ser escolhido', () => {
    expect(HELMET_DESIGNS.filter((h) => h.id !== 'capacete-padrao').every((h) => ACHIEVEMENTS.some((a) => a.reward === h.id))).toBe(true);
    const start = emptyProgress();
    expect(unlockedCosmetics(start)).toEqual(['capacete-padrao']);
    expect(chooseHelmet(start, 'capacete-dourado').helmet).toBe('capacete-padrao');
    const titled = mergeCareerProgress(start, CASES['primeiro-titulo'](), NOW).progress;
    expect(unlockedCosmetics(titled)).toContain('capacete-dourado');
    expect(chooseHelmet(titled, 'capacete-dourado').helmet).toBe('capacete-dourado');
  });
});

describe('camada das lojas (Game Center e Google Play Games)', () => {
  const fake = () => {
    const calls: string[] = [];
    const bridge: GameServicesBridge = {
      signIn: async () => true,
      unlock: async (id) => {
        calls.push(id);
      },
    };
    return { calls, bridge };
  };

  it('fica atrás da flag, desligada: nada é avisado', async () => {
    expect(FEATURE_FLAGS.storeAchievements).toBe(false);
    const { calls, bridge } = fake();
    expect(await reportToStore(['primeira-vitoria'], [], { enabled: false, platform: 'gameCenter', bridge })).toEqual([]);
    expect(calls).toEqual([]);
  });

  it('ligada, avisa cada conquista uma vez, com o id da loja; sem id cadastrado no Play Games, pula', async () => {
    const { calls, bridge } = fake();
    const reported = await reportToStore(['primeira-vitoria', 'primeiro-titulo'], [], { enabled: true, platform: 'gameCenter', bridge });
    expect(reported).toEqual(['primeira-vitoria', 'primeiro-titulo']);
    expect(calls).toEqual([storeAchievementId('primeira-vitoria', 'gameCenter'), storeAchievementId('primeiro-titulo', 'gameCenter')]);
    const progress = markReported(emptyProgress(), reported);
    expect(pendingStoreReports(['primeira-vitoria', 'primeiro-titulo'], progress.reported, 'gameCenter')).toEqual([]);
    // No Play Console os ids ainda não foram cadastrados.
    expect(pendingStoreReports(['primeira-vitoria'], [], 'playGames')).toEqual([]);
    expect(await reportToStore(['primeira-vitoria'], [], { enabled: true, platform: null, bridge })).toEqual([]);
  });
});
