/**
 * Seção 13 do simulador (Fase 8): as metas de equilíbrio. As contas (`sim/targets.ts`, `sim/stats.ts`)
 * em carreiras montadas à mão, o texto da seção e os campos novos das amostras em carreiras de verdade
 * (potencial e renda na criação, nota no começo da temporada, tempo estimado de cada etapa).
 */
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_RULES, BALANCE_TARGETS, BIRTH, ROUND_PACING } from '@/config/balance';
import { CATEGORIES, getCategory } from '@/data/categories';
import { PLAYER_BACKGROUNDS } from '@/data/rules';
import { getTrack, raceLaps } from '@/data/tracks';
import { birthPotentialBonus, buildCircuit, drawBirth, getPlayer, overallRating, startNextSeason } from '@/engine';
import { playedRoundSeconds } from '@/ui/race/pacing';
import type { DynastySample, DynastySeason, GenerationSample } from '../sim/dynasty';
import { botOffseason, botTraining, playRound, resolvePending } from '../sim/policy';
import { formatReport } from '../sim/report';
import {
  type CareerSample,
  type RaceSample,
  type RoundTimeSample,
  SIM_CHOICES,
  type SeasonSample,
  createSimCareer,
  emptyEventSample,
  familyIncome,
  profileForSeed,
  simulateCareer,
  summarize,
} from '../sim/run';
import { mean, percentile, ranks, spearman, sum } from '../sim/stats';
import { type BandStats, TARGET_IDS, type TargetId, type TargetStats, bands, improvesEveryBand, incomeBand, talentBand, targetStats } from '../sim/targets';

const TOP_ID = CATEGORIES.reduce((top, c) => (c.tier > top.tier ? c : top)).id;
const idOf = (tier: number) => CATEGORIES.find((c) => c.tier === tier)!.id;
const levelOf = (tier: number) => getCategory(idOf(tier)).field.driverLevel;

/** Uma etapa de `total` segundos (as parcelas não importam para as contas da meta). */
const time = (total: number): RoundTimeSample => ({
  laps: 20,
  lapsWatched: 20,
  sawFinish: true,
  cardCount: 0,
  steps: 60,
  race: total - 60,
  moments: 0,
  cards: 0,
  total,
});
const race = (round: number, seconds: number): RaceSample => ({ round, edge: 0, completed: true, moments: [], time: time(seconds) });

const season = (number: number, tier: number, extra: Partial<SeasonSample> = {}): SeasonSample => ({
  season: number,
  categoryId: idOf(tier),
  tier,
  age: 15 + number,
  position: 10,
  wins: 0,
  podiums: 0,
  title: false,
  cash: 0,
  netWorth: 0,
  reputation: 30,
  overall: 70,
  overallStart: 70,
  roundsMissed: 0,
  seat: number === 1 ? 'initial' : 'continue',
  noSeatCause: null,
  offersMade: 1,
  offers: 1,
  doorOpen: true,
  lastResort: false,
  door: number === 1 ? 'initial' : 'own',
  yearResult: 0,
  sponsorsBroken: 0,
  investorShare: 0,
  sideJob: false,
  academy: false,
  races: [],
  freshRivalries: 0,
  events: emptyEventSample(),
  goals: [],
  awards: [],
  ...extra,
});

const career = (seed: number, potential: number, income: number, seasons: SeasonSample[], extra: Partial<CareerSample> = {}): CareerSample => ({
  seed,
  profile: { background: 'natural', age: 16, teamId: 'horizonte' },
  birth: { score: 50, region: 'capital', traitBalance: 1 },
  creation: { potential, income },
  seasons,
  ended: 'completed',
  texts: { story: 0, all: 0, repeated: [] },
  progress: { achievements: [], dynastyAchievements: null, milestones: [], hallOfFame: { family: 0, world: 0 } },
  ...extra,
});

const NO_OTHER = { longestNoDoorStreak: 0, dynasty: null };
const statusOf = (stats: TargetStats, id: TargetId) => stats.checks.find((check) => check.id === id)?.status;

describe('contas de apoio', () => {
  it('os postos dão a média aos empatados e não dependem da ordem dos dados', () => {
    expect(ranks([10, 30, 20])).toEqual([1, 3, 2]);
    expect(ranks([5, 5, 1, 9, 5])).toEqual([3, 3, 1, 5, 3]);
    expect(ranks([7, 7])).toEqual([1.5, 1.5]);
    expect(ranks([])).toEqual([]);
  });

  it('a correlação de postos vai de −1 a +1 e não inventa número quando não dá para medir', () => {
    expect(spearman([1, 2, 3, 4], [40, 30, 20, 10])).toBeCloseTo(-1, 12);
    expect(spearman([1, 2, 3, 4], [1, 4, 9, 16])).toBeCloseTo(1, 12);
    // Só a ordem conta: uma relação que sempre desce, mesmo torta, dá −1.
    expect(spearman([-5, 0, 2, 30], [20, 19, 3, 1])).toBeCloseTo(-1, 12);
    // Conta à mão, com empate: postos x = [1, 2, 3, 4], y = [1,5, 1,5, 3, 4]; a correlação dos postos é 0,9487.
    expect(spearman([1, 2, 3, 4], [5, 5, 6, 7])).toBeCloseTo(4.5 / Math.sqrt(5 * 4.5), 12);
    expect(spearman([1, 2, 3], [7, 7, 7])).toBeNull();
    expect(spearman([4], [2])).toBeNull();
    expect(spearman([], [])).toBeNull();
    expect(() => spearman([1, 2], [1])).toThrow(/mesmo tamanho/);
  });

  it('soma, média e percentil (o do posto mais próximo, como no resto do relatório)', () => {
    expect([sum([1, 2, 3]), mean([1, 2, 3]), mean([])]).toEqual([6, 2, 0]);
    expect([percentile([5, 1, 3, 2, 4], 0.5), percentile([10, 20, 30, 40], 0.25), percentile([10, 20, 30, 40], 0.75), percentile([], 0.5)]).toEqual([
      3, 10, 30, 0,
    ]);
  });
});

describe('faixas de talento, de renda, de nota e de vantagem', () => {
  it('o talento sai do potencial na criação e a renda, da soma das faixas dos pais', () => {
    const { HIGH_FROM, LOW_UP_TO } = BALANCE_TARGETS.TALENT;
    expect([talentBand(LOW_UP_TO - 1), talentBand(LOW_UP_TO), talentBand(LOW_UP_TO + 1)]).toEqual(['low', 'low', 'medium']);
    expect([talentBand(HIGH_FROM - 1), talentBand(HIGH_FROM), talentBand(HIGH_FROM + 3)]).toEqual(['medium', 'high', 'high']);
    // Os cortes propostos: alto a partir de 91, fraco até 86 (o natural nasce com 92, o lutador com 89, o técnico com 86).
    expect([HIGH_FROM, LOW_UP_TO]).toEqual([91, 86]);
    expect(PLAYER_BACKGROUNDS.map((b) => talentBand(b.potential))).toEqual(['high', 'low', 'medium']);
    // Pobre: o mesmo corte da conquista de quem nasce pobre e chega ao topo.
    const poor = ACHIEVEMENT_RULES.POOR_INCOME_MAX;
    expect([2, 3, 4, 5, 6].map(incomeBand)).toEqual(['poor', 'poor', 'middle', 'rich', 'rich']);
    expect([incomeBand(poor), incomeBand(poor + 1), incomeBand(BALANCE_TARGETS.RICH_INCOME_FROM)]).toEqual(['poor', 'middle', 'rich']);
  });

  it('a faixa de nota inclui o corte de baixo; a de vantagem, o de cima', () => {
    const at = (overallStart: number, tier = 1) => ({ tier, position: 5, title: false, overallStart });
    const rating = bands([at(69.9), at(70), at(74.9), at(90), at(95), at(99)], [70, 75, 90, 95], (s) => s.overallStart, 'from');
    expect(rating.map((band) => [band.from, band.to, band.seasons])).toEqual([
      [null, 70, 1],
      [70, 75, 2],
      [75, 90, 0],
      [90, 95, 1],
      [95, null, 2],
    ]);
    // Vantagem: "até −5" inclui o −5; "de −5 a 0" inclui o 0; "acima de 0" não.
    const edge = bands([at(-6), at(-5), at(-4.9), at(0), at(0.1)], [-5, 0], (s) => s.overallStart, 'to');
    expect(edge.map((band) => [band.from, band.to, band.seasons])).toEqual([
      [null, -5, 2],
      [-5, 0, 2],
      [0, null, 1],
    ]);
    // Cada faixa traz a posição média, o pódio do campeonato e os títulos das temporadas dela.
    const mixed = bands(
      [
        { tier: 1, position: 1, title: true, overallStart: 80 },
        { tier: 1, position: 3, title: false, overallStart: 80 },
        { tier: 1, position: 8, title: false, overallStart: 80 },
        { tier: 1, position: 12, title: false, overallStart: 80 },
      ],
      [70],
      (s) => s.overallStart,
      'from',
    );
    expect(mixed[1]).toEqual({ from: 70, to: null, seasons: 4, averagePosition: 6, top3Share: 0.5, titleShare: 0.25 });
    expect(mixed[0]).toEqual({ from: null, to: 70, seasons: 0, averagePosition: 0, top3Share: 0, titleShare: 0 });
  });

  it('"melhora a cada faixa" só olha as faixas com temporadas bastantes', () => {
    const band = (seasons: number, averagePosition: number): BandStats => ({ from: null, to: null, seasons, averagePosition, top3Share: 0, titleShare: 0 });
    expect(improvesEveryBand([band(40, 14), band(40, 10), band(40, 6)], 30)).toBe(true);
    // Uma faixa pequena fora da ordem não conta...
    expect(improvesEveryBand([band(40, 14), band(3, 18), band(40, 10)], 30)).toBe(true);
    // ...uma faixa grande fora da ordem (ou empatada), sim.
    expect(improvesEveryBand([band(40, 14), band(40, 15), band(40, 10)], 30)).toBe(false);
    expect(improvesEveryBand([band(40, 14), band(40, 14)], 30)).toBe(false);
    // Com menos de duas faixas cheias, não dá para dizer.
    expect(improvesEveryBand([band(40, 14), band(29, 10)], 30)).toBeNull();
    expect(improvesEveryBand([], 30)).toBeNull();
  });
});

describe('metas em carreiras montadas à mão', () => {
  // Seis carreiras: duas em cada faixa de talento. Em cada talento, uma chega ao topo.
  const reached = (extra: Partial<SeasonSample> = {}) => [season(1, 1), season(2, 4, extra), season(3, 7, { categoryId: TOP_ID })];
  const stuck = (tier: number) => [season(1, 1), season(2, tier)];
  const samples = [
    career(1, 92, 3, reached({ position: 1, title: true })), // pobre, alto, chegou (com um título)
    career(2, 91, 2, stuck(5)), // pobre, alto, não chegou
    career(3, 89, 4, reached()), // média, mediano, chegou
    career(4, 88, 5, stuck(3)), // rica, mediano, não chegou
    career(5, 86, 6, stuck(2)), // rica, fraco, não chegou
    career(6, 85, 4, reached()), // média, fraco, chegou
  ];
  const stats = targetStats(samples, { longestNoDoorStreak: 2, dynasty: null });
  const cell = (income: string, talent: string) => stats.grid.find((c) => c.income === income && c.talent === talent)?.stats;

  it('a grade de renda e talento conta carreiras, chegadas ao topo, degrau mais alto e títulos', () => {
    // Doze casas: três rendas e "qualquer renda", por três talentos.
    expect(stats.grid).toHaveLength(12);
    expect(stats.grid.map((c) => `${c.income}/${c.talent}`).slice(0, 4)).toEqual(['poor/low', 'poor/medium', 'poor/high', 'middle/low']);
    expect(cell('poor', 'high')).toEqual({ careers: 2, reachedTop: 1, topShare: 0.5, averageHighestTier: 6, titlesPerCareer: 0.5 });
    expect(cell('middle', 'medium')).toMatchObject({ careers: 1, reachedTop: 1, topShare: 1, averageHighestTier: 7 });
    expect(cell('rich', 'low')).toMatchObject({ careers: 1, reachedTop: 0, topShare: 0, averageHighestTier: 2 });
    expect(cell('rich', 'high')).toEqual({ careers: 0, reachedTop: 0, topShare: 0, averageHighestTier: 0, titlesPerCareer: 0 });
    // "Qualquer renda" soma as três rendas de cada talento.
    expect(cell('any', 'medium')).toMatchObject({ careers: 2, reachedTop: 1, topShare: 0.5 });
    expect(cell('any', 'low')).toMatchObject({ careers: 2, reachedTop: 1 });
    expect(sum(stats.grid.filter((c) => c.income === 'any').map((c) => c.stats.careers))).toBe(6);
    expect(sum(stats.grid.filter((c) => c.income !== 'any').map((c) => c.stats.careers))).toBe(6);
  });

  it('as três metas de chegar ao topo comparam a parcela de cada grupo com a faixa', () => {
    // Pobre com talento alto: 50% está na faixa de 50% a 70% (as pontas valem).
    expect(statusOf(stats, 'poorHighTalent')).toBe('inside');
    // Mediano: 50% passa dos 25%. Fraco: 50% não é "menos de 5%".
    expect(statusOf(stats, 'mediumTalent')).toBe('outside');
    expect(statusOf(stats, 'lowTalent')).toBe('outside');
    // Sem nenhuma carreira no grupo, não há o que medir.
    const onlyHigh = targetStats([samples[0]!, samples[1]!], NO_OTHER);
    expect([statusOf(onlyHigh, 'poorHighTalent'), statusOf(onlyHigh, 'mediumTalent'), statusOf(onlyHigh, 'lowTalent')]).toEqual(['inside', 'noData', 'noData']);
    // Nenhum fraco no topo: dentro.
    expect(statusOf(targetStats([samples[4]!], NO_OTHER), 'lowTalent')).toBe('inside');
    // Os dois pobres de talento alto no topo: 100% passa dos 70%.
    expect(statusOf(targetStats([samples[0]!, career(7, 93, 3, reached())], NO_OTHER), 'poorHighTalent')).toBe('outside');
  });

  it('o potencial na criação: mínimo, quartis, máximo, carreiras por valor e por perfil', () => {
    expect(stats.potential).toEqual({
      min: 85,
      q1: 86,
      median: 88,
      q3: 91,
      max: 92,
      counts: [85, 86, 88, 89, 91, 92].map((potential) => ({ potential, careers: 1 })),
    });
    // Todas as carreiras montadas à mão são do mesmo perfil.
    expect(stats.profiles).toEqual([{ background: 'natural', careers: 6, minPotential: 85, maxPotential: 92, low: 2, medium: 2, high: 2 }]);
    // Com mais perfis, a ordem é a da criação do piloto no jogo, e não a das sementes.
    const mixed = targetStats(
      [
        career(1, 89, 4, [], { profile: { background: 'fighter', age: 16, teamId: 'horizonte' } }),
        career(2, 86, 4, [], { profile: { background: 'technical', age: 16, teamId: 'horizonte' } }),
        samples[0]!,
      ],
      NO_OTHER,
    );
    expect(mixed.profiles.map((p) => [p.background, p.low, p.medium, p.high])).toEqual([
      ['natural', 0, 0, 1],
      ['technical', 1, 0, 0],
      ['fighter', 0, 1, 0],
    ]);
  });

  it('a sequência sem porta repete a medida da seção 8, com o limite ao lado', () => {
    expect(stats.noDoorStreak).toBe(2);
    expect(statusOf(stats, 'noDoor')).toBe('inside');
    expect(statusOf(targetStats(samples, { longestNoDoorStreak: BALANCE_TARGETS.NO_DOOR_STREAK_MAX + 1, dynasty: null }), 'noDoor')).toBe('outside');
    expect(statusOf(targetStats([], NO_OTHER), 'noDoor')).toBe('noData');
  });

  it('as metas vêm sempre na mesma ordem, e as contagens fecham', () => {
    expect(stats.checks.map((check) => check.id)).toEqual([...TARGET_IDS]);
    expect(stats.inside + stats.outside + stats.noData).toBe(TARGET_IDS.length);
    // Dentro: pobre com talento alto e a sequência sem porta. Fora: mediano e fraco. O resto não tem como medir aqui.
    expect(stats).toMatchObject({ inside: 2, outside: 2, noData: 5 });
  });
});

describe('nota no começo da temporada × resultado', () => {
  // Três carreiras numa categoria só (o 4º degrau), com a posição melhorando com a nota.
  const tier = 4;
  const level = levelOf(tier);
  const at = (number: number, edge: number, position: number, extra: Partial<SeasonSample> = {}) =>
    season(number, tier, { overallStart: level + edge, position, title: position === 1, ...extra });
  // Trinta temporadas em cada uma de três faixas de vantagem (até −5, de 0 a 5 e de 10 a 15): 15º, 9º e 3º.
  const filler = (edge: number, position: number) => Array.from({ length: 30 }, (_, n) => at(n + 1, edge, position));
  const stats = targetStats([career(1, 89, 4, filler(-8, 15)), career(2, 89, 4, filler(3, 9)), career(3, 89, 4, filler(12, 3))], NO_OTHER);

  it('separa as temporadas por faixa de nota e por faixa de vantagem sobre o grid', () => {
    expect(stats.drivingSeasons).toEqual([90]);
    expect(stats.edgeBands.map((band) => band.seasons)).toEqual([30, 0, 30, 0, 30, 0]);
    expect(stats.edgeBands.map((band) => band.averagePosition)).toEqual([15, 0, 9, 0, 3, 0]);
    expect(stats.edgeBands[4]).toMatchObject({ from: 10, to: 15, top3Share: 1, titleShare: 0 });
    // As faixas de nota usam a nota, não a vantagem: no 4º degrau o nível do grid é 76.
    expect(level).toBe(76);
    expect(stats.ratingBands.map((band) => [band.from, band.seasons])).toEqual([
      [null, 30], // 68
      [70, 0],
      [75, 30], // 79
      [80, 0],
      [85, 30], // 88
      [90, 0],
      [95, 0],
    ]);
  });

  it('a meta de atributos pede posição melhor a cada faixa e correlação de postos forte', () => {
    expect(stats.edgeMonotonic).toBe(true);
    // Três degraus perfeitos: a correlação de postos é −1.
    expect(stats.edgeSpearman).toBeCloseTo(-1, 12);
    expect(statusOf(stats, 'attributes')).toBe('inside');
    // Sem relação nenhuma (todo mundo em 10º), não há correlação a medir.
    const flat = targetStats([career(1, 89, 4, filler(-8, 10)), career(2, 89, 4, filler(12, 10))], NO_OTHER);
    expect(flat.edgeSpearman).toBeNull();
    expect(statusOf(flat, 'attributes')).toBe('noData');
    // Relação ao contrário: quem tem mais vantagem termina pior.
    const upsideDown = targetStats([career(1, 89, 4, filler(-8, 3)), career(2, 89, 4, filler(12, 15))], NO_OTHER);
    expect(upsideDown.edgeMonotonic).toBe(false);
    expect(upsideDown.edgeSpearman).toBeCloseTo(1, 12);
    expect(statusOf(upsideDown, 'attributes')).toBe('outside');
    // Faixas de menos (uma só com temporadas bastantes): sem dados.
    expect(statusOf(targetStats([career(1, 89, 4, filler(3, 9))], NO_OTHER), 'attributes')).toBe('noData');
  });

  it('nota 90+: parcela das temporadas com título, por geração, e o "nunca automático"', () => {
    const elite = (number: number, title: boolean) => season(number, 7, { categoryId: TOP_ID, overallStart: 92, position: title ? 1 : 4, title });
    // Dez temporadas 90+ numa carreira, quatro com título (três delas seguidas): 40% está na faixa de 30% a 50%.
    const titles = [true, true, true, false, false, true, false, false, false, false];
    const champion = career(
      1,
      92,
      3,
      titles.map((title, n) => elite(n + 1, title)),
    );
    const one = targetStats([champion], NO_OTHER);
    expect(one.elite).toEqual({
      all: { seasons: 10, titles: 4, titleShare: 0.4 },
      byGeneration: [{ seasons: 10, titles: 4, titleShare: 0.4 }],
      longCareers: 1,
      automaticCareers: 0,
      longestTitleStreak: 3,
    });
    expect([statusOf(one, 'eliteTitles'), statusOf(one, 'neverAutomatic')]).toEqual(['inside', 'inside']);
    // Cinco temporadas 90+, todas com título: automático.
    const automatic = targetStats(
      [
        career(
          2,
          92,
          3,
          [1, 2, 3, 4, 5].map((n) => elite(n, true)),
        ),
      ],
      NO_OTHER,
    );
    expect(automatic.elite).toMatchObject({ longCareers: 1, automaticCareers: 1, longestTitleStreak: 5 });
    expect([statusOf(automatic, 'eliteTitles'), statusOf(automatic, 'neverAutomatic')]).toEqual(['outside', 'outside']);
    // Quatro temporadas 90+ com título em todas ainda não fazem uma carreira "longa": a meta fica sem dados.
    const short = targetStats(
      [
        career(
          3,
          92,
          3,
          [1, 2, 3, 4].map((n) => elite(n, true)),
        ),
      ],
      NO_OTHER,
    );
    expect(short.elite).toMatchObject({ longCareers: 0, automaticCareers: 0 });
    expect(statusOf(short, 'neverAutomatic')).toBe('noData');
    // Uma temporada de 89,9 não é de elite; a de 90, sim.
    const edge = targetStats([career(4, 92, 3, [season(1, 7, { overallStart: 89.9 }), season(2, 7, { overallStart: 90 })])], NO_OTHER);
    expect(edge.elite.all.seasons).toBe(1);
    // Sem nenhuma temporada 90+, não há parcela a comparar.
    expect(statusOf(stats, 'eliteTitles')).toBe('noData');
    // A faixa mais alta da nota (95 ou mais) aparece à parte no relatório: é a última das faixas.
    const top = targetStats(
      [career(5, 92, 3, [elite(1, true), season(2, 7, { overallStart: 96, position: 1, title: true }), season(3, 7, { overallStart: 97 })])],
      NO_OTHER,
    );
    expect(top.ratingBands.at(-1)).toMatchObject({ from: 95, to: null, seasons: 2, titleShare: 0.5 });
  });
});

describe('as duas gerações e o tempo da etapa', () => {
  const run = (tier: number, overallStart: number, extra: Partial<DynastySeason> = {}): DynastySeason => ({
    age: 20,
    tier,
    position: 8,
    wins: 0,
    title: false,
    familyTeam: false,
    overallStart,
    ...extra,
  });
  const generation = (seasons: DynastySeason[]): GenerationSample => ({
    startAge: 16,
    startTier: seasons[0]?.tier ?? 1,
    seasons,
    end: 'retired',
    endAge: null,
  });
  const dynasty = (gen1: DynastySeason[], gen2: DynastySeason[] | null): DynastySample => ({
    gen1: generation(gen1),
    gen2: gen2 ? generation(gen2) : null,
    succession: null,
    afterDriving: { transition: null, transitionSeasons: 0, owner: 0, principal: 0, none: 0, managementEvents: 0, managementRepeats: 0 },
  });
  const OPTIONS = { seeds: 2, seasons: 1, firstSeed: 1, talent: 0, generations: 2 } as const;

  it('com a dinastia, a nota × resultado conta a vida de piloto das duas gerações, e não só a amostra', () => {
    // A amostra tem uma temporada; a 1ª geração correu três ao todo e a 2ª, duas (uma de elite, com título).
    const a = career(1, 92, 3, [season(1, 1)], {
      dynasty: dynasty([run(1, 65), run(5, 91, { position: 1, title: true }), run(7, 93)], [run(6, 90, { position: 1, title: true }), run(7, 94)]),
    });
    const b = career(2, 89, 4, [season(1, 1)], { dynasty: dynasty([run(1, 66)], null) });
    const summary = summarize([a, b], OPTIONS);
    const t = summary.targets;
    expect(t.drivingSeasons).toEqual([4, 2]);
    expect(t.elite.byGeneration).toEqual([
      { seasons: 2, titles: 1, titleShare: 0.5 },
      { seasons: 2, titles: 1, titleShare: 0.5 },
    ]);
    expect(t.elite.all).toEqual({ seasons: 4, titles: 2, titleShare: 0.5 });
    // A 2ª geração (só a carreira A chegou a ela) foi mais longe que a 1ª (7 contra a média de 7 e 1) sem ganhar tudo.
    expect(t.secondGeneration).toEqual({ gen1Tier: 4, gen2Tier: 7, titleSeasonShare: 0.5, maxTitles: 1 });
    // Metade das temporadas com título passa do limite de 15%: fora.
    expect(statusOf(t, 'secondGeneration')).toBe('outside');
    const text = formatReport(summary);
    expect(text).toContain('Temporadas de piloto na nota × resultado: 6 (1ª geração: 4 · 2ª geração: 2).');
    expect(text).toContain('Nota 90+: 4 temporadas, 2 com título (1ª geração: 2 temporadas, 50,0% com título · 2ª geração: 2 temporadas, 50,0% com título).');
    expect(text).toMatch(
      /2ª geração mais longe, sem ganhar tudo +acima do degrau da 1ª; título em menos de 15% das temporadas; menos de 8 por carreira +7,00 contra 4,00; título em 50,0%; máximo de 1 +fora/,
    );
  });

  it('a meta da 2ª geração: mais longe que a 1ª, com poucos títulos; sem 2ª geração, sem dados', () => {
    const first = [run(1, 60), run(4, 70)];
    const check = (gen2: DynastySeason[] | null) =>
      statusOf(summarize([career(1, 89, 4, [season(1, 1)], { dynasty: dynasty(first, gen2) })], { ...OPTIONS, seeds: 1 }).targets, 'secondGeneration');
    const plain = Array.from({ length: 9 }, () => run(5, 75));
    // Dez temporadas, uma com título (10%, menos de 15%), degrau 5 contra 4: dentro.
    expect(check([...plain, run(5, 80, { position: 1, title: true })])).toBe('inside');
    // Mesmo degrau da 1ª: não foi mais longe.
    expect(check(plain.map((s) => ({ ...s, tier: 4 })))).toBe('outside');
    // Oito títulos numa carreira (em 60 temporadas: 13%): passa do máximo por carreira.
    const many = [...Array.from({ length: 52 }, () => run(5, 75)), ...Array.from({ length: 8 }, () => run(5, 80, { position: 1, title: true }))];
    expect(check(many)).toBe('outside');
    // Com sete títulos (12% das temporadas), cabe.
    expect(check(many.slice(0, -1))).toBe('inside');
    expect(check(null)).toBe('noData');
    // Com uma geração só, o resumo nem tem a dinastia.
    expect(statusOf(summarize([career(1, 89, 4, [season(1, 1)])], { ...OPTIONS, seeds: 1, generations: 1 }).targets, 'secondGeneration')).toBe('noData');
  });

  it('o tempo da etapa: percentis, parcela na faixa e as médias das parcelas, no total e por categoria', () => {
    const kart = season(1, 1, { races: [race(1, 100), race(2, 130), race(3, 200)] });
    const formula = season(2, 4, { races: [race(1, 240), race(2, 300)] });
    const t = targetStats([career(1, 89, 4, [kart, formula])], NO_OTHER);
    // Cinco etapas: 100, 130, 200, 240 e 300 s. Na faixa de 120 a 240 s (as pontas valem): três.
    expect(t.roundTime.all).toEqual({ rounds: 5, p10: 100, median: 200, p90: 300, withinShare: 0.6, steps: 60, race: 134, moments: 0, cards: 0 });
    expect(t.roundTime.byCategory.map((c) => [c.categoryId, c.rounds, c.median, c.withinShare])).toEqual([
      ['kart-regional', 3, 130, 2 / 3],
      ['f4', 2, 240, 0.5],
    ]);
    // A mediana está na faixa, mas só 60% das etapas: fora (a meta pede 80%).
    expect(statusOf(t, 'roundTime')).toBe('outside');
    const inside = targetStats([career(1, 89, 4, [season(1, 1, { races: [race(1, 120), race(2, 150), race(3, 200), race(4, 240), race(5, 241)] })])], NO_OTHER);
    expect(inside.roundTime.all).toMatchObject({ median: 200, withinShare: 0.8 });
    expect(statusOf(inside, 'roundTime')).toBe('inside');
    // Mediana fora da faixa: fora, mesmo com muitas etapas dentro dela.
    const slow = targetStats([career(1, 89, 4, [season(1, 1, { races: [race(1, 200), race(2, 300), race(3, 310)] })])], NO_OTHER);
    expect(statusOf(slow, 'roundTime')).toBe('outside');
    expect(statusOf(targetStats([career(1, 89, 4, [season(1, 1)])], NO_OTHER), 'roundTime')).toBe('noData');
  });
});

describe('seção 13 do relatório', () => {
  const samples = [
    career(1, 92, 3, [season(1, 1, { races: [race(1, 150), race(2, 200)] }), season(2, 7, { categoryId: TOP_ID, overallStart: 91, position: 1, title: true })]),
    career(2, 89, 4, [season(1, 1, { races: [race(1, 250)] })]),
    career(3, 86, 6, [season(1, 2)]),
  ];
  const summary = summarize(samples, { seeds: 3, seasons: 2, firstSeed: 1, talent: 0, generations: 1 });
  const text = formatReport(summary);
  const section = text.split('13. METAS DE EQUILÍBRIO')[1] ?? '';

  it('vem depois da seção 12, com a tabela-resumo: meta, faixa, medido e situação por escrito', () => {
    expect(text.indexOf('12. METAS, PRÊMIOS, CONQUISTAS E HALL DA FAMA')).toBeLessThan(text.indexOf('13. METAS DE EQUILÍBRIO'));
    expect(section).toMatch(/Meta +Faixa +Medido +Situação\n/);
    expect(section).toMatch(/Pobre com talento alto chega ao Grand Prix Mundial +50% a 70% +100,0% \(1 de 1 carreira\) +fora\n/);
    expect(section).toMatch(/Talento mediano chega ao Grand Prix Mundial +10% a 25% +0,0% \(0 de 1 carreira\) +fora\n/);
    expect(section).toMatch(/Talento fraco chega ao Grand Prix Mundial +menos de 5% +0,0% \(0 de 1 carreira\) +dentro\n/);
    expect(section).toMatch(/Nota 90\+: temporadas com título +30% a 50% +100,0% \(1 de 1 temporada\) +fora\n/);
    expect(section).toMatch(/Nunca automático \(5 ou mais temporadas 90\+\) +nenhuma carreira com título em todas +nenhuma carreira assim +sem dados\n/);
    expect(section).toMatch(/Atributos × posição média +melhora a cada faixa; correlação até −0,50 +temporadas de menos +sem dados\n/);
    expect(section).toMatch(/Temporadas seguidas sem porta +no máximo 2 +0 +dentro\n/);
    expect(section).toMatch(/2ª geração mais longe, sem ganhar tudo .+ sem 2ª geração na amostra +sem dados\n/);
    expect(section).toMatch(/Tempo de uma etapa jogada +mediana de 2 a 4 minutos; 80% das etapas na faixa +mediana de 3 min 20 s; 66,7% na faixa +fora\n/);
    expect(section).toContain('Metas dentro da faixa: 2 de 9 · fora: 4 · sem dados nesta amostra: 3.');
    // A situação é sempre uma palavra: nenhum símbolo sozinho.
    expect(section).not.toMatch(/[✓✗✔✘]/);
  });

  it('traz as tabelas de apoio: renda × talento, potencial e perfis, nota × resultado e tempo por categoria', () => {
    expect(section).toMatch(/Renda da família +Talento +Carreiras +Chegaram ao Grand Prix Mundial +Degrau mais alto +Títulos por carreira\n/);
    expect(section).toMatch(/Pobre +Alto +1 +1 \(100,0%\) +7,00 +1,00\n/);
    expect(section).toMatch(/Rica +Fraco +1 +0 \(0,0%\) +2,00 +0,00\n/);
    expect(section).toMatch(/Pobre +Fraco +0 +- +- +-\n/);
    expect(section).toMatch(/Qualquer renda +Mediano +1 +0 \(0,0%\) +1,00 +0,00\n/);
    expect(section).toContain('Potencial na criação: mínimo 86 · 1º quartil 86 · mediana 89 · 3º quartil 92 · máximo 92.');
    expect(section).toContain('Carreiras por potencial: 86: 1 · 89: 1 · 92: 1.');
    expect(section).toContain(
      'Faixas de talento: fraco até 86 · alto a partir de 91 · mediano entre os dois. Faixas de renda (de 2 a 6): pobre até 3 · rica a partir de 5 · média entre as duas.',
    );
    expect(section).toMatch(/Perfil do piloto +Carreiras +Potencial +Fraco +Mediano +Alto\n/);
    expect(section).toMatch(/Talento natural +3 +86 a 92 +1 +1 +1\n/);
    expect(section).toContain('Temporadas de piloto na nota × resultado: 4 (só as da amostra: uma geração).');
    expect(section).toMatch(/Abaixo de 70 +0 +- +- +-\n/);
    expect(section).toMatch(/De 70 a 75 +3 +10,0 +0,0% +0,0%\n/);
    expect(section).toMatch(/De 90 a 95 +1 +1,0 +100,0% +100,0%\n/);
    expect(section).toMatch(/95 ou mais +0 +- +- +-\n/);
    expect(section).toMatch(/Até −5 +0 +- +- +-\n/);
    expect(section).toMatch(/De −5 a 0 +1 +10,0 +0,0% +0,0%\n/);
    expect(section).toMatch(/Acima de 15 +0 +- +- +-\n/);
    expect(section).toContain('Nota 90+: 1 temporada, 1 com título (1ª geração: 1 temporada, 100,0% com título).');
    expect(section).toContain(
      'Nunca automático: 0 carreiras com 5 ou mais temporadas 90+; com título em todas elas: 0. Maior sequência de títulos seguidos numa carreira: 1. Na faixa mais alta (95 ou mais): 0 temporadas.',
    );
    expect(section).toMatch(/Tempo de uma etapa jogada +Etapas +10% mais curtas +Mediana +10% mais longas +Na faixa +Passos +Corrida +Lances +Cartões\n/);
    expect(section).toMatch(/Todas as categorias +3 +2 min 30 s +3 min 20 s +4 min 10 s +66,7% +60 s +140 s +0 s +0 s\n/);
    expect(section).toMatch(/Campeonato Regional de Kart +3 +2 min 30 s +3 min 20 s +4 min 10 s +66,7%/);
    expect(section).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('sem carreira nenhuma, não inventa número: todas as metas ficam sem dados', () => {
    const empty = summarize([], { seeds: 4, seasons: 3, firstSeed: 11, talent: 0, generations: 2 });
    expect(empty.targets.checks.every((check) => check.status === 'noData')).toBe(true);
    expect(empty.targets).toMatchObject({
      inside: 0,
      outside: 0,
      noData: 9,
      drivingSeasons: [],
      edgeSpearman: null,
      edgeMonotonic: null,
      secondGeneration: null,
    });
    expect(empty.targets.roundTime).toEqual({
      all: { rounds: 0, p10: 0, median: 0, p90: 0, withinShare: 0, steps: 0, race: 0, moments: 0, cards: 0 },
      byCategory: [],
    });
    const blank = formatReport(empty).split('13. METAS DE EQUILÍBRIO')[1] ?? '';
    expect(blank).toContain('Metas dentro da faixa: 0 de 9 · sem dados nesta amostra: 9.');
    expect(blank).toContain('Carreiras por potencial: nenhuma.');
    expect(blank).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('as seções 1 a 12 não mudam com a seção nova: o relatório só ganha o fim', () => {
    // O que vem antes do título da seção 13 não depende de nada dela.
    const before = text.split('\n13. METAS DE EQUILÍBRIO')[0] ?? '';
    expect(before.trimEnd().split('\n').at(-1)).toContain('jogador (fundar uma equipe, escalar um filho) quase não aparecem.');
    for (const title of ['1. POSIÇÃO FINAL POR CATEGORIA', '10. EVENTOS', '12. METAS, PRÊMIOS, CONQUISTAS E HALL DA FAMA']) expect(before).toContain(title);
  });
});

describe('campos novos das amostras em carreiras de verdade', () => {
  const SEEDS = [11, 12, 13, 14, 15, 16] as const;
  const samples = SEEDS.map((seed) => simulateCareer(seed, { seasons: 2, talent: 0 }));

  it('a renda da família é a soma das faixas dos pais: bate com o apoio que o sorteio do nascimento dá', () => {
    for (const seed of Array.from({ length: 60 }, (_, n) => n + 1)) {
      const birth = drawBirth(seed, 0, 'piloto');
      const income = familyIncome(birth.parents);
      expect(income).toBeGreaterThanOrEqual(2);
      expect(income).toBeLessThanOrEqual(6);
      // O motor escolhe a linha das tabelas do nascimento pela mesma soma (índice = soma − 2).
      expect(birth.support.perSeason, `semente ${seed}`).toBe(BIRTH.SUPPORT_PER_SEASON_BY_INCOME[income - 2]);
      expect(birth.support.seasons, `semente ${seed}`).toBe(BIRTH.SUPPORT_SEASONS_BY_INCOME[income - 2]);
    }
    // Profissão que os dados não conhecem vale a faixa mais alta, como no critério da conquista.
    expect(familyIncome({ mother: 'profissão-que-não-existe', father: 'outra' })).toBe(6);
    for (const sample of samples) expect(sample.creation.income).toBe(familyIncome(createSimCareer(sample.seed).birth!.parents));
  });

  it('o potencial na criação é o do perfil mais o bônus do nascimento, e o --talent não mexe nele', () => {
    for (const sample of samples) {
      const created = createSimCareer(sample.seed);
      const background = PLAYER_BACKGROUNDS.find((b) => b.id === profileForSeed(sample.seed).background)!;
      expect(sample.creation.potential).toBe(getPlayer(created).potential);
      expect(sample.creation.potential).toBe(Math.min(100, background.potential + birthPotentialBonus(created.birth!.aptitudes)));
    }
    // O bônus de talento do simulador representa o jogador: sobe o potencial do piloto em jogo, não o da criação.
    const gifted = simulateCareer(11, { seasons: 1, talent: 8 });
    expect(gifted.creation).toEqual(samples[0]?.creation);
    expect(getPlayer(createSimCareer(11, 8)).potential).toBe(Math.min(99, gifted.creation.potential + 4));
  });

  it('a nota no começo da temporada é a do piloto antes da primeira etapa de cada ano', () => {
    // A mesma carreira, jogada passo a passo com o robô do simulador.
    let c = createSimCareer(11);
    const starts: number[] = [];
    for (let n = 0; n < 2; n++) {
      starts.push(overallRating(getPlayer(c).attributes));
      c = botTraining(c);
      while (c.nextRoundIndex < c.calendar.length) c = playRound(c, SIM_CHOICES);
      c = resolvePending(c, SIM_CHOICES.eventChoice);
      const next = botOffseason(c);
      c = startNextSeason(next.career, next.offerId);
    }
    expect(samples[0]?.seasons.map((s) => s.overallStart)).toEqual(starts);
    // No fim da temporada a nota é outra (o piloto treinou o ano inteiro).
    expect(samples[0]?.seasons[0]?.overall).not.toBe(samples[0]?.seasons[0]?.overallStart);
    // Com o bônus de talento, a nota do começo já vem com ele.
    expect(simulateCareer(11, { seasons: 1, talent: 4 }).seasons[0]?.overallStart).toBeGreaterThan(starts[0] ?? 0);
  });

  it('o tempo de cada etapa disputada é a conta do modelo, com a pista, as voltas, os lances e os cartões dela', () => {
    let rounds = 0;
    for (const sample of samples)
      for (const s of sample.seasons) {
        const category = getCategory(s.categoryId);
        // Uma linha por corrida em que o piloto largou; os cartões de cada etapa, da Fase 5 ou não, entram no tempo dela.
        expect(s.events.cardsPerRound).toHaveLength(s.events.perRound.length);
        for (const [i, cards] of s.events.cardsPerRound.entries()) expect(cards).toBeGreaterThanOrEqual(s.events.perRound[i] ?? 0);
        for (const r of s.races) {
          rounds++;
          const t = r.time;
          expect(t.cardCount).toBe(s.events.cardsPerRound[r.round - 1]);
          expect(t.lapsWatched).toBeGreaterThanOrEqual(1);
          expect(t.lapsWatched).toBeLessThanOrEqual(t.laps);
          // Quem completou a corrida viu todas as voltas previstas.
          if (r.completed) expect([t.sawFinish, t.lapsWatched]).toEqual([true, t.laps]);
          expect(t.moments).toBe(r.moments.length * ROUND_PACING.STEPS.MOMENT);
          expect(t.cards).toBe(t.cardCount * ROUND_PACING.STEPS.CARD);
          expect(t.total).toBe(t.steps + t.race + t.moments + t.cards);
          expect(t.total).toBeGreaterThan(60);
          expect(Number.isFinite(t.total)).toBe(true);
        }
        // As voltas previstas são as do calendário da categoria (no kart, as da pista).
        const laps = new Set(category.trackIds.map((trackId) => raceLaps(getTrack(trackId), category)));
        for (const r of s.races) expect(laps.has(r.time.laps), `${s.categoryId}: ${r.time.laps} voltas`).toBe(true);
      }
    expect(rounds).toBeGreaterThan(100);
    // Uma etapa conferida do começo ao fim: a primeira da semente 11, refeita com o motor.
    const first = samples[0]?.seasons[0]?.races[0];
    const career = createSimCareer(11);
    const event = career.calendar[0]!;
    const category = getCategory(career.categoryId);
    const track = getTrack(event.trackId);
    expect(first?.time.laps).toBe(raceLaps(track, category));
    const expected = playedRoundSeconds({
      circuitLength: buildCircuit(track, category.vehicle).length,
      plannedLaps: raceLaps(track, category),
      lapsWatched: first?.time.lapsWatched ?? 0,
      sawFinish: first?.time.sawFinish ?? false,
      pitStrategy: category.race.pitStops,
      moments: first?.moments.length ?? 0,
      cards: first?.time.cardCount ?? 0,
    });
    expect(first?.time).toMatchObject(expected);
  });

  it('o resumo de carreiras de verdade traz a seção 13 sem número quebrado, e o JSON guarda os campos novos', () => {
    const summary = summarize(samples, { seeds: 6, seasons: 2, firstSeed: 11, talent: 0, generations: 1 });
    const t = summary.targets;
    expect(sum(t.grid.filter((c) => c.income !== 'any').map((c) => c.stats.careers))).toBe(6);
    expect(sum(t.potential.counts.map((c) => c.careers))).toBe(6);
    expect(sum(t.profiles.map((p) => p.careers))).toBe(6);
    expect(t.drivingSeasons).toEqual([12]);
    expect(sum(t.ratingBands.map((band) => band.seasons))).toBe(12);
    expect(sum(t.edgeBands.map((band) => band.seasons))).toBe(12);
    expect(t.roundTime.all.rounds).toBe(sum(samples.flatMap((c) => c.seasons.map((s) => s.races.length))));
    expect(t.roundTime.all.p10).toBeLessThanOrEqual(t.roundTime.all.median);
    expect(t.roundTime.all.median).toBeLessThanOrEqual(t.roundTime.all.p90);
    expect(t.noDoorStreak).toBe(summary.doors.longestNoDoorStreak);
    const section = formatReport(summary).split('13. METAS DE EQUILÍBRIO')[1] ?? '';
    expect(section).toContain('Metas dentro da faixa:');
    expect(section).not.toMatch(/NaN|undefined|Infinity/);
    // O que o --json grava: potencial e renda por carreira, nota do começo de cada temporada e o tempo de cada etapa.
    const data = JSON.parse(JSON.stringify({ samples, summary })) as { samples: CareerSample[]; summary: { targets: TargetStats } };
    expect(data.samples[0]?.creation).toEqual({ potential: expect.any(Number), income: expect.any(Number) });
    expect(data.samples[0]?.seasons[0]?.overallStart).toEqual(expect.any(Number));
    expect(data.samples[0]?.seasons[0]?.races[0]?.time).toMatchObject({ total: expect.any(Number), race: expect.any(Number), laps: expect.any(Number) });
    expect(data.summary.targets.checks).toHaveLength(9);
  });
});
