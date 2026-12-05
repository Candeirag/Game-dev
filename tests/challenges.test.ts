/**
 * Desafios e desafio semanal (Fase 9), no motor. Os testes provam o que a especificação pede: cada
 * desafio é cumprido e perdido com carreiras montadas à mão; o desafio semanal dá a mesma carreira
 * para a mesma semana e outra para a seguinte, com pontuação sem sorteio; e nenhum dos modos muda a
 * carreira normal (quem não joga desafio não percebe diferença). E o que sustenta isso: o desafio
 * não trava a carreira, não aceita pacote de dinheiro nem recompensa de anúncio, e o nascimento de
 * quem "nasce com pouco" é uma transformação, não um sorteio.
 */
import { describe, expect, it } from 'vitest';
import { BIRTH, CHALLENGES, WEEKLY_CHALLENGE } from '@/config/balance';
import { ACHIEVEMENT_IDS } from '@/data/achievements';
import { FATHER_PROFESSIONS, MOTHER_PROFESSIONS } from '@/data/birth';
import { CHALLENGE_COMMON_TEXTS, CHALLENGE_FAILURE_TEXTS, CHALLENGE_IDS, CHALLENGE_TEXTS, WEEKLY_CHALLENGE_TEXTS, type ChallengeId } from '@/data/challenges';
import { PLAYER_BACKGROUNDS, PLAYER_MAX_AGE, PLAYER_MIN_AGE } from '@/data/rules';
import { ROOKIE_TEAM_IDS, initialTeams } from '@/data/teams';
import { CATEGORY_NAMES, TOP_CATEGORY_ID } from '@/domain/categoryNames';
import { CareerStateSchema, type CareerMode, type CareerState, type CategoryId } from '@/domain/schemas';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { exportCareer, importCareer } from '@/persistence/saveService';
import {
  applyCashPack,
  bottomTeamsCount,
  cashPackAvailability,
  challengeCatalog,
  challengeInfo,
  challengeMode,
  challengeView,
  claimExtraSponsorOffer,
  claimFasterRecovery,
  createCareer,
  drawBirth,
  extraSponsorOfferPreview,
  fasterRecoveryPreview,
  getCategory,
  grantMomentRetryToken,
  hashSeed,
  momentRetryTokenAvailability,
  poorestBirth,
  rankTeams,
  retireFromDriving,
  seasonStartBlockedReason,
  startExecutiveSeason,
  startNextSeason,
  updateCareerMode,
  validateNewCareerInput,
  weekIndex,
  weekWindow,
  weeklyChallengeInput,
  weeklyChallengeSeed,
  weeklyChallengeSetup,
  weeklyChallengeView,
  weeklyMode,
  weeklyScore,
  weeklyScoreOf,
  weeklyStanding,
} from './engineApi';
import { DEFAULT_INPUT, NOW, botOffseason, botTraining, newCareer, playRound, playSeason } from './helpers';
import { entry, roundRecord } from './phase7Helpers';

const SEED = 42;
const PLAYER = 'player';

/** Uma carreira que começa agora neste desafio (15 anos, kart regional). */
const inChallenge = (id: ChallengeId, seed = SEED): CareerState => newCareer(seed, { mode: challengeMode(id) });

/** A mesma carreira, sem desafio. */
const normal = newCareer(SEED);
/** Fechamento de uma temporada de verdade: de onde os testes tiram um `offseason` bem formado. */
const closedNormal = playSeason(botTraining(normal));

const challengeOf = (career: CareerState) => {
  const mode = career.gameMode;
  if (mode.kind !== 'challenge') throw new Error('A carreira não está em desafio.');
  return mode;
};
const weeklyOf = (career: CareerState) => {
  const mode = career.gameMode;
  if (mode.kind !== 'weekly') throw new Error('A carreira não é do desafio semanal.');
  return mode;
};

/** O piloto do jogador com outra idade ou outra equipe. */
const withPlayer = (career: CareerState, patch: { age?: number; teamId?: string }): CareerState => ({
  ...career,
  drivers: career.drivers.map((d) => (d.id === career.playerDriverId ? { ...d, ...patch } : d)),
});

/** A carreira levada a outro campeonato, com as equipes de lá e o piloto na equipe de `rank` (1 = a mais forte). */
function inCategory(career: CareerState, categoryId: CategoryId, rank = 5): CareerState {
  const teams = initialTeams(categoryId);
  const team = rankTeams(teams)[rank - 1];
  if (!team) throw new Error(`Sem equipe de rank ${rank}.`);
  return withPlayer({ ...career, categoryId, teams }, { teamId: team.id });
}

/** Uma etapa da temporada em curso em que o piloto do jogador largou. */
function withRace(career: CareerState, driverId = PLAYER): CareerState {
  const teamId = career.drivers.find((d) => d.id === driverId)?.teamId ?? 'equipe';
  return { ...career, rounds: [...career.rounds, roundRecord(career.season, career.rounds.length + 1, [entry(driverId, teamId, 12, 14)])] };
}

/** A temporada fechada: o `offseason` de uma temporada de verdade, com o campeão que o teste pedir. */
function withClosedSeason(career: CareerState, championDriverId = 'outro'): CareerState {
  if (!closedNormal.offseason) throw new Error('A temporada de apoio não fechou.');
  return { ...career, nextRoundIndex: career.calendar.length, offseason: { ...closedNormal.offseason, championDriverId } };
}

const withCash = (career: CareerState, cash: number): CareerState => ({ ...career, finance: { ...career.finance, cash } });

/** O personagem que começou a carreira já não é quem corre: um herdeiro assumiu. */
const withHeir = (career: CareerState): CareerState => {
  const heir = { ...career.drivers.find((d) => d.id === PLAYER)!, id: 'herdeiro' };
  return { ...career, playerDriverId: heir.id, drivers: [...career.drivers.map((d) => ({ ...d, isPlayer: false })), { ...heir, isPlayer: true }] };
};

/** Tudo menos o modo de jogo e a caixa de entrada (onde o desafio escreve). */
const outsideMode = (career: CareerState) => ({ ...career, gameMode: null, inbox: null });

describe('catálogo dos desafios', () => {
  it('são três desafios, cada um com nome, objetivo, regras e mensagem de cumprido', () => {
    expect([...CHALLENGE_IDS]).toEqual(['topo-antes-dos-22', 'campeao-de-equipe-pequena', 'sem-vermelho']);
    expect(Object.keys(CHALLENGE_TEXTS).sort()).toEqual([...CHALLENGE_IDS].sort());
    expect(Object.keys(CHALLENGES).sort()).toEqual([...CHALLENGE_IDS].sort());
    const catalog = challengeCatalog();
    expect(catalog.map((c) => c.id)).toEqual([...CHALLENGE_IDS]);
    for (const info of catalog) {
      expect(info.name.length, info.id).toBeGreaterThan(3);
      expect(info.objective.length, info.id).toBeGreaterThan(20);
      expect(info.rules.length, info.id).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(catalog.map((c) => c.name)).size).toBe(catalog.length);
  });

  it('um id que esta versão não conhece não tem informação, em vez de quebrar', () => {
    expect(challengeInfo('desafio-do-futuro')).toBeNull();
    expect(challengeInfo('')).toBeNull();
  });

  it('os textos usam os números da tabela e o nome das categorias', () => {
    const top = challengeInfo('topo-antes-dos-22')!;
    expect(top.objective).toContain(CATEGORY_NAMES[TOP_CATEGORY_ID].name);
    expect(top.objective).toContain(`${CHALLENGES['topo-antes-dos-22'].BEFORE_AGE} anos`);
    expect(top.deadline).toContain(`${CHALLENGES['topo-antes-dos-22'].BEFORE_AGE - 1} anos`);
    const small = challengeInfo('campeao-de-equipe-pequena')!;
    expect(small.objective).toContain(CATEGORY_NAMES.f4.name);
    expect(small.objective).toContain(`${bottomTeamsCount(10)} equipes`);
    expect(small.poorStart).toBe(true);
    expect(small.deadline).toBeNull();
    const solvent = challengeInfo('sem-vermelho')!;
    expect(solvent.objective).toContain(CATEGORY_NAMES.f2.name);
    expect(solvent.poorStart).toBe(false);
  });

  it('a parte de baixo é um terço do campeonato: 3 das 10 equipes, e nunca menos de uma', () => {
    expect(bottomTeamsCount(10)).toBe(3);
    expect(bottomTeamsCount(12)).toBe(4);
    expect(bottomTeamsCount(2)).toBe(1);
  });

  it('desafio não é conquista: nenhum id de desafio entra em ACHIEVEMENT_IDS', () => {
    for (const id of CHALLENGE_IDS) expect(ACHIEVEMENT_IDS as readonly string[]).not.toContain(id);
  });

  it('os textos falam com "você" sem gênero', () => {
    const numbers = { beforeAge: 22, bottomTeams: 3, solventCategoryId: 'f2' as const };
    const texts = [
      ...CHALLENGE_IDS.flatMap((id) => {
        const t = CHALLENGE_TEXTS[id];
        return [t.name, t.objective(numbers), ...t.rules(numbers), t.deadline(numbers) ?? '', t.won(numbers)];
      }),
      ...Object.values(CHALLENGE_FAILURE_TEXTS).map((text) => text(numbers)),
      CHALLENGE_COMMON_TEXTS.carryOn,
      CHALLENGE_COMMON_TEXTS.stillInKart,
      CHALLENGE_COMMON_TEXTS.noDeadline,
      WEEKLY_CHALLENGE_TEXTS.objective,
      ...WEEKLY_CHALLENGE_TEXTS.rules({ perPlace: 100, perPoint: 10, perWin: 50 }),
      WEEKLY_CHALLENGE_TEXTS.finishedBody(1, 100, 3, 3000),
      WEEKLY_CHALLENGE_TEXTS.oneSeason,
    ];
    // Palavras que só cabem a um gênero quando ditas de "você".
    const gendered = /\b(campe(ão|ã)|vencedor|vencedora|sozinh[oa]|pront[oa]|obrigad[oa]|bem-vind[oa]|nascid[oa]|o jogador|a jogadora)\b/i;
    for (const text of texts) expect(text, text).not.toMatch(gendered);
  });
});

describe('como a carreira de desafio começa', () => {
  it('sem modo, ou com o modo carreira, a carreira nasce como sempre nasceu', () => {
    expect(createCareer({ ...DEFAULT_INPUT, mode: { kind: 'career' } }, SEED, NOW)).toEqual(normal);
    expect(normal.gameMode).toEqual({ kind: 'career' });
    for (let seed = 1; seed <= 5; seed++) expect(newCareer(seed, { mode: { kind: 'career' } })).toEqual(newCareer(seed));
  });

  it('o desafio fica gravado em andamento e explica o objetivo na caixa de entrada', () => {
    for (const id of CHALLENGE_IDS) {
      const career = inChallenge(id);
      expect(career.gameMode, id).toEqual({ kind: 'challenge', challengeId: id, status: 'active', endedSeason: null });
      const first = career.inbox[0]!;
      expect(first.title, id).toBe(`Desafio: ${CHALLENGE_TEXTS[id].name}`);
      expect(first.body, id).toContain(challengeInfo(id)!.objective);
      // A mensagem de boas-vindas da equipe continua lá.
      expect(
        career.inbox.map((m) => m.id),
        id,
      ).toEqual(['s1-mode', 's1-welcome']);
    }
  });

  it('o modo gravado é uma cópia: mexer no objeto de quem chamou não mexe na carreira', () => {
    const mode = challengeMode('sem-vermelho');
    const career = newCareer(SEED, { mode });
    expect(career.gameMode).toEqual(mode);
    expect(career.gameMode).not.toBe(mode);
  });

  it('fora o modo e a mensagem, o mundo é o da carreira normal (o desafio não é sorteio)', () => {
    for (const id of ['topo-antes-dos-22', 'sem-vermelho'] as const) expect(outsideMode(inChallenge(id)), id).toEqual(outsideMode(normal));
    // Quem nasce com pouco muda só de família: pilotos, equipes, calendário e clima são os mesmos.
    const poor = inChallenge('campeao-de-equipe-pequena');
    expect(poor.drivers).toEqual(normal.drivers);
    expect(poor.teams).toEqual(normal.teams);
    expect(poor.calendar).toEqual(normal.calendar);
    expect(poor.contract).toEqual(normal.contract);
  });

  it('recusa desafio desconhecido, modo já encerrado na criação, origem premium e modo malformado', () => {
    const problems = (mode: unknown, extra: object = {}) => validateNewCareerInput({ ...DEFAULT_INPUT, ...extra, mode: mode as CareerMode });
    expect(problems(challengeMode('sem-vermelho'))).toEqual([]);
    expect(problems({ kind: 'challenge', challengeId: 'desafio-do-futuro', status: 'active', endedSeason: null })).toEqual(['Desafio desconhecido.']);
    expect(problems({ kind: 'challenge', challengeId: 'sem-vermelho', status: 'won', endedSeason: 1 })).toEqual(['O desafio tem de começar em andamento.']);
    expect(problems({ kind: 'challenge', challengeId: 'sem-vermelho', status: 'active', endedSeason: 3 })).toEqual(['O desafio tem de começar em andamento.']);
    expect(problems(challengeMode('sem-vermelho'), { origin: 'business-parent' })).toEqual(['Desafio começa sempre na família humilde.']);
    expect(problems(challengeMode('sem-vermelho'), { origin: 'humble' })).toEqual([]);
    expect(problems({ kind: 'torneio' })).toEqual(['Modo de jogo inválido.']);
    expect(problems('challenge')).toEqual(['Modo de jogo inválido.']);
    expect(problems({ kind: 'challenge' })).toEqual(['Modo de jogo inválido.']);
    expect(() => newCareer(SEED, { mode: { kind: 'challenge', challengeId: 'x', status: 'active', endedSeason: null } })).toThrow('Desafio desconhecido.');
  });

  it('toda carreira de desafio é um save válido, íntegro e que volta igual da exportação', () => {
    for (const id of CHALLENGE_IDS) {
      const career = inChallenge(id);
      expect(() => CareerStateSchema.parse(career), id).not.toThrow();
      expect(validateCareerIntegrity(career), id).toEqual([]);
      expect(importCareer(exportCareer(career, NOW)).gameMode, id).toEqual(career.gameMode);
    }
  });
});

describe('nascer com pouco: transformação, não sorteio', () => {
  const band = CHALLENGES['campeao-de-equipe-pequena'].INCOME_BAND;
  const income = (birth: { parents: { mother: string; father: string } }) =>
    MOTHER_PROFESSIONS.find((p) => p.id === birth.parents.mother)!.income + FATHER_PROFESSIONS.find((p) => p.id === birth.parents.father)!.income - 2;

  it('leva o nascimento para a menor faixa de renda e deixa o resto como saiu do sorteio', () => {
    const base = BIRTH.SAVINGS_BY_INCOME[band]!;
    let changed = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const drawn = drawBirth(seed, 0, PLAYER);
      const poor = poorestBirth(drawn);
      expect(income(poor), `semente ${seed}`).toBe(band);
      expect(poor.origin).toBe('humble');
      expect(poor.support).toEqual({ perSeason: BIRTH.SUPPORT_PER_SEASON_BY_INCOME[band], seasons: BIRTH.SUPPORT_SEASONS_BY_INCOME[band] });
      // As economias guardam a variação do sorteio, em torno do valor da faixa, arredondadas a R$ 500.
      expect(poor.savings % 500).toBe(0);
      expect(poor.savings).toBeGreaterThanOrEqual(Math.floor((base * (1 - BIRTH.SAVINGS_VARIATION)) / 500) * 500);
      expect(poor.savings).toBeLessThanOrEqual(Math.ceil((base * (1 + BIRTH.SAVINGS_VARIATION)) / 500) * 500);
      expect(poor.savings).toBeLessThanOrEqual(drawn.savings);
      // Cidade, corpo e mente e traços: os do sorteio.
      expect({ ...poor, parents: null, savings: null, support: null }).toEqual({ ...drawn, parents: null, savings: null, support: null });
      if (income(drawn) === band) expect(poor).toBe(drawn);
      else changed++;
    }
    // A amostra tem de exercitar a transformação: a maior parte dos nascimentos sai acima da menor faixa.
    expect(changed).toBeGreaterThan(30);
  });

  it('o mesmo nascimento dá sempre o mesmo resultado, e a transformação não altera o que recebeu', () => {
    const drawn = drawBirth(7, 2, PLAYER);
    const copy = structuredClone(drawn);
    expect(poorestBirth(drawn)).toEqual(poorestBirth(drawn));
    expect(drawn).toEqual(copy);
    // Aplicar de novo não muda mais nada.
    expect(poorestBirth(poorestBirth(drawn))).toEqual(poorestBirth(drawn));
  });

  it('a carreira do desafio nasce com esse nascimento; os outros desafios, com o sorteado', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const drawn = drawBirth(seed, 0, PLAYER);
      expect(inChallenge('campeao-de-equipe-pequena', seed).birth, `semente ${seed}`).toEqual(poorestBirth(drawn));
      expect(inChallenge('topo-antes-dos-22', seed).birth).toEqual(drawn);
      expect(inChallenge('sem-vermelho', seed).birth).toEqual(drawn);
    }
    const career = inChallenge('campeao-de-equipe-pequena', 3);
    expect(career.finance.cash).toBe(career.birth!.savings);
    expect(career.sponsors[0]?.perSeason).toBe(BIRTH.SUPPORT_PER_SEASON_BY_INCOME[band]);
  });

  it('só vale para o nascimento sorteado de um fundador', () => {
    const heir = { ...drawBirth(1, 0, PLAYER), parents: { mother: 'familia', father: 'familia' } };
    expect(() => poorestBirth(heir)).toThrow('Só o nascimento sorteado pode começar com pouco.');
  });
});

describe('no topo antes dos 22', () => {
  const limit = CHALLENGES['topo-antes-dos-22'].BEFORE_AGE;
  const base = inChallenge('topo-antes-dos-22');
  const atTop = (age: number) => withRace(withPlayer(inCategory(base, TOP_CATEGORY_ID), { age }));

  it('cumpre: largou numa etapa do topo com 21 anos', () => {
    const career = { ...atTop(limit - 1), season: 7 };
    const done = updateCareerMode({ ...career, rounds: career.rounds.map((r) => ({ ...r, season: 7 })) });
    expect(challengeOf(done)).toEqual({ kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'won', endedSeason: 7 });
    expect(done.inbox[0]!.title).toBe(`Desafio cumprido: ${CHALLENGE_TEXTS['topo-antes-dos-22'].name}`);
    expect(done.inbox[0]!.body).toContain(CHALLENGE_COMMON_TEXTS.carryOn);
    expect(challengeView(done)).toMatchObject({ status: 'won', endedSeason: 7, seasonsLeft: null });
  });

  it('não cumpre largando no topo já com 22, nem correndo um degrau abaixo, nem no topo sem largar', () => {
    expect(challengeOf(updateCareerMode(atTop(limit))).status).toBe('failed');
    const below = withRace(withPlayer(inCategory(base, 'f2'), { age: limit - 1 }));
    expect(updateCareerMode(below)).toBe(below);
    // No topo, mas de fora da etapa (lesão): quem largou foi outro piloto.
    const absent = withRace(withPlayer(inCategory(base, TOP_CATEGORY_ID), { age: limit - 1 }), 'outro');
    expect(updateCareerMode(absent)).toBe(absent);
  });

  it('perde no fechamento da temporada em que tem 21 anos sem ter largado no topo', () => {
    const last = withClosedSeason(withPlayer(inCategory(base, 'f2'), { age: limit - 1 }));
    const lost = updateCareerMode(last);
    expect(challengeOf(lost)).toMatchObject({ status: 'failed', endedSeason: last.season });
    expect(lost.inbox[0]!.title).toBe(`Desafio perdido: ${CHALLENGE_TEXTS['topo-antes-dos-22'].name}`);
    expect(lost.inbox[0]!.body).toContain(`${limit} anos`);
    // Um ano antes, o prazo ainda não acabou.
    const early = withClosedSeason(withPlayer(inCategory(base, 'f2'), { age: limit - 2 }));
    expect(updateCareerMode(early)).toBe(early);
    // Durante a temporada dos 21, também não.
    const during = withPlayer(inCategory(base, 'f2'), { age: limit - 1 });
    expect(updateCareerMode(during)).toBe(during);
  });

  it('perde se o piloto deixa as pistas ou se um herdeiro assume antes de cumprir', () => {
    const retired = { ...withPlayer(base, { age: 19 }), mode: 'executive' as const, retiredSeason: 1 };
    expect(challengeOf(updateCareerMode(retired))).toMatchObject({ status: 'failed', endedSeason: 1 });
    // O herdeiro larga no topo com 18 anos: o desafio era de quem começou.
    const heir = withRace(inCategory(withHeir(base), TOP_CATEGORY_ID), 'herdeiro');
    expect(challengeOf(updateCareerMode(heir)).status).toBe('failed');
  });

  it('quem larga no topo aos 21 e morre no fechamento do mesmo ano cumpriu', () => {
    const succession = { cause: 'death' as const, year: 2033, formerName: 'Ana Teste', estate: 0, tax: 0, heirs: [] };
    const career = { ...withClosedSeason(atTop(limit - 1)), succession };
    expect(challengeOf(updateCareerMode(career)).status).toBe('won');
  });

  it('a tela mostra o prazo: as temporadas que ainda cabem, contando a atual enquanto ela não fecha', () => {
    const view = challengeView(base)!;
    expect(view).toMatchObject({ id: 'topo-antes-dos-22', status: 'active', endedSeason: null, seasonsLeft: limit - 15 });
    expect(view.ladder).toEqual({ label: CHALLENGE_COMMON_TEXTS.ladder, current: 1, target: getCategory(TOP_CATEGORY_ID).tier });
    expect(view.situation).toContain('15 anos');
    expect(view.situation).toContain(CATEGORY_NAMES['kart-regional'].name);
    expect(view.deadline).toContain(`${limit - 1} anos`);
    expect(challengeView(withClosedSeason(base))!.seasonsLeft).toBe(limit - 16);
    expect(challengeView(withPlayer(inCategory(base, 'f3'), { age: 20 }))!).toMatchObject({ seasonsLeft: 2, ladder: { current: 5 } });
  });
});

describe('título com equipe pequena', () => {
  const base = inChallenge('campeao-de-equipe-pequena');
  const champion = (categoryId: CategoryId, rank: number) => withClosedSeason(inCategory(base, categoryId, rank), PLAYER);

  it('cumpre: título de pilotos nos monopostos de entrada pela equipe mais fraca', () => {
    const done = updateCareerMode(champion('f4', 10));
    expect(challengeOf(done)).toMatchObject({ status: 'won', endedSeason: done.season });
    expect(done.inbox[0]!.title).toContain('Desafio cumprido');
  });

  it('vale para as três equipes mais fracas e em qualquer degrau dos monopostos; a quarta mais fraca não vale', () => {
    for (const rank of [8, 9, 10]) expect(challengeOf(updateCareerMode(champion('f4', rank))).status, `rank ${rank}`).toBe('won');
    for (const rank of [1, 5, 7]) {
      const career = champion('f4', rank);
      expect(updateCareerMode(career), `rank ${rank}`).toBe(career);
    }
    for (const categoryId of ['f3', 'f2', 'f1'] as const) expect(challengeOf(updateCareerMode(champion(categoryId, 9))).status, categoryId).toBe('won');
  });

  it('não vale título no kart, nem terminar sem o título, nem o título de outro piloto da família', () => {
    for (const categoryId of ['kart-regional', 'kart-national', 'kart-international'] as const) {
      const career = champion(categoryId, 10);
      expect(updateCareerMode(career), categoryId).toBe(career);
    }
    const second = withClosedSeason(inCategory(base, 'f4', 10), 'outro');
    expect(updateCareerMode(second)).toBe(second);
    const heir = withClosedSeason(inCategory(withHeir(base), 'f4', 10), 'herdeiro');
    expect(challengeOf(updateCareerMode(heir)).status).toBe('failed');
  });

  it('não tem prazo: só perde quando o piloto deixa as pistas', () => {
    const old = withClosedSeason(withPlayer(inCategory(base, 'f4', 2), { age: 38 }));
    expect(updateCareerMode(old)).toBe(old);
    const retired = { ...old, mode: 'executive' as const, offseason: null, retiredSeason: old.season };
    const lost = updateCareerMode(retired);
    expect(challengeOf(lost)).toMatchObject({ status: 'failed', endedSeason: old.season });
    expect(lost.inbox[0]!.body).toContain(CHALLENGE_FAILURE_TEXTS.stopped({ beforeAge: 22, bottomTeams: 3, solventCategoryId: 'f2' }));
  });

  it('a tela diz se o título pela equipe de agora vale', () => {
    expect(challengeView(base)!).toMatchObject({
      status: 'active',
      seasonsLeft: null,
      deadline: null,
      ladder: null,
      situation: CHALLENGE_COMMON_TEXTS.stillInKart,
    });
    expect(challengeView(inCategory(base, 'f4', 10))!.situation).toMatch(/está entre as 3 equipes mais fracas da Fórmula Júnior: o título por ela vale\.$/);
    expect(challengeView(inCategory(base, 'f4', 2))!.situation).toMatch(/não está entre as 3 equipes mais fracas/);
  });
});

describe('sem entrar no vermelho', () => {
  const base = inChallenge('sem-vermelho');

  it('cumpre: largou numa etapa da categoria logo abaixo do topo (ou do próprio topo)', () => {
    for (const categoryId of ['f2', 'f1'] as const) {
      const done = updateCareerMode(withRace(inCategory(base, categoryId)));
      expect(challengeOf(done), categoryId).toMatchObject({ status: 'won', endedSeason: done.season });
    }
    const below = withRace(inCategory(base, 'f3'));
    expect(updateCareerMode(below)).toBe(below);
    // Assinou com uma equipe de lá, mas ainda não largou.
    const signed = inCategory(base, 'f2');
    expect(updateCareerMode(signed)).toBe(signed);
  });

  it('perde na temporada que fecha com o caixa negativo; durante o ano o caixa pode ficar negativo', () => {
    const red = withCash(withClosedSeason({ ...inCategory(base, 'f4'), season: 4 }), -1);
    const lost = updateCareerMode(red);
    expect(challengeOf(lost)).toMatchObject({ status: 'failed', endedSeason: 4 });
    expect(lost.inbox[0]!.body).toContain('caixa negativo');
    const zero = withCash(withClosedSeason(inCategory(base, 'f4')), 0);
    expect(updateCareerMode(zero)).toBe(zero);
    const during = withCash(inCategory(base, 'f4'), -50_000);
    expect(updateCareerMode(during)).toBe(during);
  });

  it('perde se o piloto deixa as pistas antes de chegar', () => {
    const retired = { ...base, mode: 'executive' as const, retiredSeason: 1 };
    expect(challengeOf(updateCareerMode(retired)).status).toBe('failed');
  });

  it('quem larga lá e sofre o acidente fatal na mesma etapa cumpriu', () => {
    const succession = { cause: 'accident' as const, year: 2033, formerName: 'Ana Teste', estate: 0, tax: 0, heirs: [] };
    const career = { ...withRace(inCategory(base, 'f2')), succession };
    expect(challengeOf(updateCareerMode(career)).status).toBe('won');
  });

  it('a tela mostra o caixa e o degrau do objetivo', () => {
    const view = challengeView(withCash(inCategory(base, 'f4'), 12_500))!;
    expect(view).toMatchObject({ status: 'active', deadline: null, seasonsLeft: null, ladder: { current: 4, target: getCategory('f2').tier } });
    expect(view.situation).toContain('R$ 12.500');
  });
});

describe('o desafio não trava a carreira', () => {
  it('cumprido ou perdido, o resultado fica gravado e não muda mais', () => {
    const won = updateCareerMode(withRace(inCategory(inChallenge('sem-vermelho'), 'f2')));
    // Depois de cumprido, um ano no vermelho não desfaz o desafio.
    const later = withCash(withClosedSeason(won), -90_000);
    expect(updateCareerMode(later)).toBe(later);
    const lost = updateCareerMode(withCash(withClosedSeason(inChallenge('sem-vermelho')), -1));
    // Depois de perdido, chegar lá não o cumpre.
    const arrived = withRace(inCategory({ ...lost, offseason: null, nextRoundIndex: 0 }, 'f2'));
    expect(updateCareerMode(arrived)).toBe(arrived);
    expect(challengeView(arrived)!).toMatchObject({ status: 'failed', situation: CHALLENGE_COMMON_TEXTS.failedSituation(1) });
  });

  it('uma carreira de verdade perde o desafio no fechamento e segue jogável na temporada seguinte', () => {
    let career = botTraining(inChallenge('sem-vermelho'));
    while (career.nextRoundIndex < career.calendar.length - 1) career = playRound(career);
    expect(challengeOf(career).status).toBe('active');
    // Uma dívida que nenhum prêmio da última etapa cobre.
    career = playRound(withCash(career, -400_000));
    expect(career.offseason).not.toBeNull();
    expect(career.finance.cash).toBeLessThan(0);
    expect(challengeOf(career)).toEqual({ kind: 'challenge', challengeId: 'sem-vermelho', status: 'failed', endedSeason: 1 });
    expect(career.inbox.some((m) => m.id === 's1-challenge' && m.title.startsWith('Desafio perdido'))).toBe(true);
    expect(seasonStartBlockedReason(career)).toBeNull();
    expect(validateCareerIntegrity(career)).toEqual([]);

    const { career: signed, offerId } = botOffseason(career);
    let next = startNextSeason(signed, offerId);
    expect(next.season).toBe(2);
    next = playRound(next);
    expect(next.rounds).toHaveLength(1);
    expect(challengeOf(next)).toEqual({ kind: 'challenge', challengeId: 'sem-vermelho', status: 'failed', endedSeason: 1 });
    expect(() => CareerStateSchema.parse(next)).not.toThrow();
  });

  it('quem se aposenta no fechamento já vê o desafio perdido, e o save registra na etapa seguinte', () => {
    const closed = playSeason(botTraining(inChallenge('topo-antes-dos-22')));
    expect(challengeOf(closed).status).toBe('active');
    const retired = retireFromDriving(closed);
    // A aposentadoria não passa pelo fechamento de etapa: o que está gravado ainda diz "em andamento".
    expect(challengeOf(retired).status).toBe('active');
    expect(challengeView(retired)!).toMatchObject({ status: 'failed', endedSeason: 1 });
    expect(challengeOf(updateCareerMode(retired))).toMatchObject({ status: 'failed', endedSeason: 1 });
  });

  it('um desafio que esta versão não conhece não quebra a carreira', () => {
    const unknown: CareerState = {
      ...botTraining(normal),
      gameMode: { kind: 'challenge', challengeId: 'desafio-do-futuro', status: 'active', endedSeason: null },
    };
    expect(() => CareerStateSchema.parse(unknown)).not.toThrow();
    expect(updateCareerMode(unknown)).toBe(unknown);
    expect(challengeView(unknown)).toBeNull();
    const played = playRound(unknown);
    expect(played.rounds).toHaveLength(1);
    expect(played.gameMode).toEqual(unknown.gameMode);
  });
});

describe('desafio semanal: a semana', () => {
  const hour = 3_600_000;
  const week = WEEKLY_CHALLENGE.WEEK_DAYS * 24 * hour;
  const start = WEEKLY_CHALLENGE.START_OFFSET_HOURS * hour;

  it('a semana vira na segunda-feira, à meia-noite de Brasília (3h UTC), no mesmo instante para todos', () => {
    // 7 de dezembro de 2026 é uma segunda-feira.
    const monday = Date.UTC(2026, 11, 7, 3, 0, 0);
    expect(new Date(monday).getUTCDay()).toBe(1);
    expect(weekIndex(monday)).toBe(weekIndex(monday - 1) + 1);
    expect(weekIndex(monday + week - 1)).toBe(weekIndex(monday));
    expect(weekIndex(monday + week)).toBe(weekIndex(monday) + 1);
    // Domingo à noite em Brasília ainda é a semana anterior, embora em UTC já seja segunda.
    expect(weekIndex(Date.UTC(2026, 11, 7, 2, 59, 59))).toBe(weekIndex(monday) - 1);
  });

  it('conta a partir da primeira segunda-feira de 1970 e nunca dá semana negativa', () => {
    expect(weekIndex(start)).toBe(0);
    expect(weekIndex(start + week)).toBe(1);
    expect(weekIndex(0)).toBe(0);
    expect(weekIndex(-5 * week)).toBe(0);
    expect(weekIndex(Number.NaN)).toBe(0);
    expect(weekIndex(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('a janela da semana bate com a conta: começa no instante em que a semana vira', () => {
    for (const w of [0, 1, 2970, 2971]) {
      const window = weekWindow(w);
      expect(weekIndex(window.startsAtMs)).toBe(w);
      expect(weekIndex(window.endsAtMs - 1)).toBe(w);
      expect(weekIndex(window.endsAtMs)).toBe(w + 1);
      expect(window.endsAtMs - window.startsAtMs).toBe(week);
    }
  });

  it('a semente é a da semana: hashSeed("desafio-semanal", semana)', () => {
    expect(weeklyChallengeSeed(2970)).toBe(hashSeed('desafio-semanal', 2970));
    expect(weeklyChallengeSeed(2971)).not.toBe(weeklyChallengeSeed(2970));
    expect(new Set(Array.from({ length: 200 }, (_, w) => weeklyChallengeSeed(w))).size).toBe(200);
    for (const bad of [-1, 1.5, Number.NaN]) expect(() => weeklyChallengeSeed(bad)).toThrow('Semana inválida');
  });
});

describe('desafio semanal: a mesma carreira para todos', () => {
  const WEEK = 2970;
  const ana = { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' };
  const weekly = (week = WEEK, identity = ana): CareerState => createCareer(weeklyChallengeInput(week, identity), weeklyChallengeSeed(week), NOW);

  it('o piloto da semana sai só do número da semana: idade, perfil e equipe de estreante', () => {
    const setup = weeklyChallengeSetup(WEEK);
    expect(weeklyChallengeSetup(WEEK)).toEqual(setup);
    expect(setup.seed).toBe(weeklyChallengeSeed(WEEK));
    const setups = Array.from({ length: 60 }, (_, w) => weeklyChallengeSetup(w));
    for (const s of setups) {
      expect(s.age).toBeGreaterThanOrEqual(PLAYER_MIN_AGE);
      expect(s.age).toBeLessThanOrEqual(PLAYER_MAX_AGE);
      expect(PLAYER_BACKGROUNDS.map((b) => b.id)).toContain(s.background);
      expect(ROOKIE_TEAM_IDS).toContain(s.teamId);
    }
    // As semanas variam: todos os perfis, equipes e idades aparecem em 60 semanas.
    expect(new Set(setups.map((s) => s.background)).size).toBe(PLAYER_BACKGROUNDS.length);
    expect(new Set(setups.map((s) => s.teamId)).size).toBe(ROOKIE_TEAM_IDS.length);
    expect(new Set(setups.map((s) => s.age)).size).toBe(PLAYER_MAX_AGE - PLAYER_MIN_AGE + 1);
  });

  it('a mesma semana dá a mesma carreira, do nascimento ao clima de cada etapa', () => {
    const a = weekly();
    expect(weekly()).toEqual(a);
    expect(a.gameMode).toEqual({ kind: 'weekly', week: WEEK, status: 'active', score: null });
    expect(a.seed).toBe(weeklyChallengeSeed(WEEK));
    expect(a.categoryId).toBe('kart-regional');
    expect(a.birth).toEqual(drawBirth(a.seed, 0, PLAYER));
    expect(a.birth!.origin).toBe('humble');
    expect(a.inbox[0]!.title).toBe(WEEKLY_CHALLENGE_TEXTS.startTitle(WEEK));
    expect(validateCareerIntegrity(a)).toEqual([]);
    expect(() => CareerStateSchema.parse(a)).not.toThrow();

    // Outro jogador, com outro nome e outro país: o mesmo mundo e o mesmo piloto.
    const b = weekly(WEEK, { firstName: 'Bruno', lastName: 'Outro', nationality: 'PT' });
    const player = (c: CareerState) => c.drivers.find((d) => d.isPlayer)!;
    expect({ ...player(b), firstName: '', lastName: '', nationality: '' }).toEqual({ ...player(a), firstName: '', lastName: '', nationality: '' });
    expect(b.drivers.filter((d) => !d.isPlayer)).toEqual(a.drivers.filter((d) => !d.isPlayer));
    expect(b.teams).toEqual(a.teams);
    expect(b.calendar).toEqual(a.calendar);
    expect(b.birth).toEqual(a.birth);
    expect(b.finance).toEqual(a.finance);
    expect(b.contract).toEqual(a.contract);
  });

  it('a semana seguinte dá outra carreira', () => {
    const a = weekly(WEEK);
    const b = weekly(WEEK + 1);
    expect(b.seed).not.toBe(a.seed);
    expect(b.calendar.map((e) => e.weather)).not.toEqual(a.calendar.map((e) => e.weather));
    expect(b.birth).not.toEqual(a.birth);
  });

  it('recusa o que a semana fixa vindo diferente: semente, nascimento, origem, idade, perfil e equipe', () => {
    const input = weeklyChallengeInput(WEEK, ana);
    const seed = weeklyChallengeSeed(WEEK);
    expect(input.mode).toEqual(weeklyMode(WEEK));
    expect(input).toMatchObject({ birthAttempt: 0, origin: 'humble' });
    expect(validateNewCareerInput(input)).toEqual([]);
    expect(() => createCareer(input, seed + 1, NOW)).toThrow('A semente do desafio semanal é a da semana.');
    expect(validateNewCareerInput({ ...input, birthAttempt: 1 })).toEqual(['No desafio semanal o nascimento é o mesmo para todos: não há novo sorteio.']);
    expect(validateNewCareerInput({ ...input, origin: 'racer-parent' })).toEqual(['Desafio começa sempre na família humilde.']);
    const fixed = 'No desafio semanal a idade, o perfil e a equipe são os da semana.';
    expect(validateNewCareerInput({ ...input, age: input.age === 14 ? 15 : 14 })).toEqual([fixed]);
    expect(validateNewCareerInput({ ...input, background: input.background === 'fighter' ? 'natural' : 'fighter' })).toEqual([fixed]);
    expect(validateNewCareerInput({ ...input, teamId: input.teamId === 'cerrado' ? 'horizonte' : 'cerrado' })).toEqual([fixed]);
    expect(validateNewCareerInput({ ...input, mode: { kind: 'weekly', week: WEEK, status: 'finished', score: 9999 } })).toEqual([
      'O desafio semanal tem de começar em andamento.',
    ]);
    expect(validateNewCareerInput({ ...input, mode: { kind: 'weekly', week: -1, status: 'active', score: null } })).toEqual(['Modo de jogo inválido.']);
    // Os pontos livres são escolha do jogador, com o mesmo teto de sempre.
    expect(validateNewCareerInput({ ...input, bonus: { pace: 4, focus: 4 } })).toEqual([]);
    expect(validateNewCareerInput({ ...input, bonus: { pace: 4, focus: 4, consistency: 1 } })).not.toEqual([]);
  });

  it('a pontuação sai da classificação pela tabela: posição, pontos e vitórias', () => {
    const { PER_PLACE, PER_POINT, PER_WIN } = WEEKLY_CHALLENGE.SCORE;
    expect(weeklyScoreOf({ position: 1, drivers: 20, points: 180, wins: 6 })).toBe(19 * PER_PLACE + 180 * PER_POINT + 6 * PER_WIN);
    expect(weeklyScoreOf({ position: 20, drivers: 20, points: 0, wins: 0 })).toBe(0);
    // Nunca negativa, mesmo com pontos tirados pelos comissários; sempre inteira.
    expect(weeklyScoreOf({ position: 20, drivers: 20, points: -8, wins: 0 })).toBe(0);
    expect(Number.isInteger(weeklyScoreOf({ position: 3, drivers: 20, points: 77, wins: 1 }))).toBe(true);
    // Uma posição acima, com os mesmos pontos e vitórias, vale mais.
    for (let position = 2; position <= 20; position++)
      expect(weeklyScoreOf({ position: position - 1, drivers: 20, points: 50, wins: 0 })).toBeGreaterThan(
        weeklyScoreOf({ position, drivers: 20, points: 50, wins: 0 }),
      );
  });

  // Uma temporada inteira do desafio, jogada pelo robô: o que todos os testes abaixo leem.
  const started = botTraining(weekly());
  const finished = playSeason(started);

  it('durante a temporada a pontuação é a que a classificação de agora daria', () => {
    expect(weeklyScore(started)).toBe(weeklyScoreOf(weeklyStanding(started)!));
    const one = playRound(started);
    expect(weeklyOf(one)).toEqual({ kind: 'weekly', week: WEEK, status: 'active', score: null });
    const view = weeklyChallengeView(one)!;
    expect(view).toMatchObject({ week: WEEK, status: 'active', roundsDone: 1, rounds: one.calendar.length });
    expect(view.score).toBe(weeklyScoreOf(weeklyStanding(one)!));
    expect(view.score).toBe(weeklyScore(one));
  });

  it('ao fechar a temporada, o modo vira encerrado, com a pontuação da classificação final', () => {
    expect(finished.offseason).not.toBeNull();
    const standing = weeklyStanding(finished)!;
    expect(standing.position).toBe(finished.offseason!.playerPosition);
    expect(standing.points).toBe(finished.offseason!.playerPoints);
    expect(standing.wins).toBe(finished.offseason!.wins);
    expect(weeklyOf(finished)).toEqual({ kind: 'weekly', week: WEEK, status: 'finished', score: weeklyScoreOf(standing) });
    expect(Number.isInteger(weeklyOf(finished).score)).toBe(true);
    expect(weeklyScore(finished)).toBe(weeklyOf(finished).score);
    expect(weeklyChallengeView(finished)!).toMatchObject({ status: 'finished', score: weeklyOf(finished).score, roundsDone: finished.calendar.length });
    const message = finished.inbox.find((m) => m.id === 's1-weekly')!;
    expect(message.title).toBe(WEEKLY_CHALLENGE_TEXTS.finishedTitle(WEEK));
    expect(message.body).toContain(`${weeklyOf(finished).score}`);
    expect(validateCareerIntegrity(finished)).toEqual([]);
    expect(() => CareerStateSchema.parse(finished)).not.toThrow();
  });

  it('a pontuação é determinística: as mesmas decisões dão a mesma temporada e a mesma pontuação', () => {
    const again = playSeason(botTraining(weekly()));
    expect(again).toEqual(finished);
    expect(weeklyScore(again)).toBe(weeklyScore(finished));
  });

  it('o nome e o país do piloto não mexem no resultado: a mesma temporada, etapa por etapa', () => {
    const other = playSeason(botTraining(weekly(WEEK, { firstName: 'Bruno', lastName: 'Outro', nationality: 'PT' })));
    const results = (c: CareerState) => c.rounds.map((r) => r.race.entries.map((e) => [e.driverId, e.position, e.totalTime, e.points]));
    expect(results(other)).toEqual(results(finished));
    expect(weeklyScore(other)).toBe(weeklyScore(finished));
  });

  it('a pontuação gravada não muda mais, mesmo que a carreira mude depois', () => {
    const tampered = { ...finished, rounds: [] };
    expect(weeklyScore(tampered)).toBe(weeklyOf(finished).score);
    expect(updateCareerMode(tampered)).toBe(tampered);
  });

  it('o desafio semanal dura uma temporada: a seguinte não começa, nem para quem se aposenta', () => {
    expect(seasonStartBlockedReason(finished)).toBe('O desafio semanal dura uma temporada.');
    const { career: signed, offerId } = botOffseason(finished);
    expect(() => startNextSeason(signed, offerId)).toThrow('O desafio semanal dura uma temporada.');
    const retired = retireFromDriving(finished);
    expect(() => startExecutiveSeason(retired, { kind: 'spectate' })).toThrow('O desafio semanal dura uma temporada.');
    // A recusa não depende do resultado: vale desde o primeiro dia.
    expect(seasonStartBlockedReason(started)).toBe('O desafio semanal dura uma temporada.');
  });

  it('quem se aposenta no meio do ano fecha o desafio com o que fez até ali', () => {
    let career = playRound(playRound(started));
    const before = weeklyStanding(career)!;
    career = retireFromDriving(career);
    while (career.nextRoundIndex < career.calendar.length) career = playRound(career);
    expect(career.executiveOffseason).not.toBeNull();
    expect(weeklyOf(career).status).toBe('finished');
    expect(weeklyStanding(career)!.points).toBe(before.points);
    expect(weeklyOf(career).score).toBe(weeklyScoreOf(weeklyStanding(career)!));
  });
});

describe('em desafio e no desafio semanal não há pacote de dinheiro nem recompensa de anúncio', () => {
  const week = 2970;
  const careers: [string, CareerState][] = [
    ['desafio', botTraining(inChallenge('sem-vermelho'))],
    [
      'desafio cumprido',
      { ...botTraining(inChallenge('sem-vermelho')), gameMode: { kind: 'challenge', challengeId: 'sem-vermelho', status: 'won', endedSeason: 1 } },
    ],
    [
      'desafio semanal',
      botTraining(createCareer(weeklyChallengeInput(week, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(week), NOW)),
    ],
  ];

  it.each(careers)('%s: o pacote de dinheiro é recusado', (_label, career) => {
    expect(cashPackAvailability(career)).toMatchObject({ allowed: false, left: 0 });
    expect(() => applyCashPack(career, { transactionId: 'loja-1', packId: 'investimento' })).toThrow('não valem em desafios');
  });

  it.each(careers)('%s: nenhuma recompensa de anúncio é oferecida nem entregue', (_label, career) => {
    // Um piloto lesionado, que na carreira normal poderia encurtar a recuperação.
    const injured: CareerState = {
      ...career,
      drivers: career.drivers.map((d) => (d.isPlayer ? { ...d, injury: { description: 'Punho', severity: 'serious' as const, roundsRemaining: 3 } } : d)),
    };
    expect(extraSponsorOfferPreview(career)).toBeNull();
    expect(() => claimExtraSponsorOffer(career)).toThrow();
    expect(fasterRecoveryPreview(injured)).toBeNull();
    expect(() => claimFasterRecovery(injured)).toThrow();
    expect(momentRetryTokenAvailability(career)).toMatchObject({ allowed: false });
    expect(() => grantMomentRetryToken(career)).toThrow('não valem em desafios');
  });
});

describe('os modos não mudam a carreira normal', () => {
  it('na carreira normal o modo nunca é tocado: a mesma carreira volta', () => {
    expect(updateCareerMode(normal)).toBe(normal);
    expect(updateCareerMode(closedNormal)).toBe(closedNormal);
    expect(closedNormal.gameMode).toEqual({ kind: 'career' });
    expect(seasonStartBlockedReason(closedNormal)).toBeNull();
    expect(challengeView(normal)).toBeNull();
    expect(weeklyChallengeView(normal)).toBeNull();
    expect(weeklyScore(closedNormal)).toBe(0);
    expect(closedNormal.inbox.some((m) => m.id.endsWith('-challenge') || m.id.endsWith('-weekly') || m.id.endsWith('-mode'))).toBe(false);
  });

  it('o desafio não mexe na sorte: uma temporada em desafio é a mesma temporada da carreira normal', () => {
    const challenge = playSeason(botTraining(inChallenge('topo-antes-dos-22')));
    expect(challengeOf(challenge).status).toBe('active');
    expect(outsideMode(challenge)).toEqual(outsideMode(closedNormal));
    // E a temporada seguinte também, com as mesmas decisões.
    const a = botOffseason(challenge);
    const b = botOffseason(closedNormal);
    expect(a.offerId).toBe(b.offerId);
    expect(outsideMode(playRound(startNextSeason(a.career, a.offerId)))).toEqual(outsideMode(playRound(startNextSeason(b.career, b.offerId))));
  });
});
