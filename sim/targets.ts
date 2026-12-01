/**
 * Metas de equilíbrio (Fase 8): o que a seção 13 do relatório mede e a situação de cada meta diante
 * das faixas de BALANCE_TARGETS (`src/config/balance.ts`). Só lê as amostras: não joga, não sorteia e
 * não muda nada nas seções 1 a 12.
 *
 * As medidas:
 * - chegar ao topo, por talento (o potencial do piloto na criação) e por renda da família: as
 *   carreiras da 1ª geração, nas temporadas da amostra (a mesma conta da seção 4);
 * - nota geral no começo da temporada × resultado: as temporadas de piloto das duas gerações (com
 *   `--generations 1`, só as da amostra), por faixa de nota e por faixa de vantagem sobre o grid;
 * - temporadas seguidas sem porta (seção 8) e a 2ª geração contra a 1ª (seção 11), repetidas aqui
 *   com a faixa ao lado;
 * - o tempo de cada etapa jogada (`playedRoundSeconds`), nas temporadas da amostra.
 */
import { ACHIEVEMENT_RULES, BALANCE_TARGETS } from '@/config/balance';
import type { CategoryId } from '@/domain/schemas';
import { CATEGORIES } from '@/data/categories';
import { PLAYER_BACKGROUNDS, type PlayerBackground } from '@/data/rules';
import type { DynastyStats } from './dynasty';
import type { CareerSample, RoundTimeSample } from './run';
import { mean, percentile, spearman, sum } from './stats';

/* ------------------------------------------------------------------ */
/* Faixas                                                              */
/* ------------------------------------------------------------------ */

export const TALENT_BANDS = ['low', 'medium', 'high'] as const;
export type TalentBand = (typeof TALENT_BANDS)[number];
export const INCOME_BANDS = ['poor', 'middle', 'rich'] as const;
export type IncomeBand = (typeof INCOME_BANDS)[number];

/** A faixa de talento de um potencial na criação (cortes em BALANCE_TARGETS.TALENT). */
export function talentBand(potential: number): TalentBand {
  if (potential >= BALANCE_TARGETS.TALENT.HIGH_FROM) return 'high';
  return potential <= BALANCE_TARGETS.TALENT.LOW_UP_TO ? 'low' : 'medium';
}

/** A faixa de renda de uma família (a soma das faixas da mãe e do pai, de 2 a 6). */
export function incomeBand(income: number): IncomeBand {
  if (income <= ACHIEVEMENT_RULES.POOR_INCOME_MAX) return 'poor';
  return income >= BALANCE_TARGETS.RICH_INCOME_FROM ? 'rich' : 'middle';
}

/* ------------------------------------------------------------------ */
/* Medidas                                                             */
/* ------------------------------------------------------------------ */

/** Um grupo de carreiras da 1ª geração, nas temporadas da amostra. */
export interface ReachStats {
  careers: number;
  /** Carreiras que chegaram ao último degrau, e a parcela delas. */
  reachedTop: number;
  topShare: number;
  /** Degrau mais alto alcançado, em média, e títulos por carreira. */
  averageHighestTier: number;
  titlesPerCareer: number;
}

/** Uma casa da grade renda × talento (`income: 'any'` é a linha de todas as rendas). */
export interface GridCell {
  income: IncomeBand | 'any';
  talent: TalentBand;
  stats: ReachStats;
}

/** A distribuição do potencial na criação: mínimo, quartis, máximo e quantas carreiras têm cada valor. */
export interface PotentialStats {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  counts: { potential: number; careers: number }[];
}

/** As carreiras de um perfil inicial, por faixa de talento. */
export interface ProfileTalentStats {
  background: PlayerBackground;
  careers: number;
  minPotential: number;
  maxPotential: number;
  low: number;
  medium: number;
  high: number;
}

/** As temporadas de piloto de uma faixa (de nota ou de vantagem sobre o grid). */
export interface BandStats {
  /** Limites da faixa (null = sem limite desse lado). A de nota inclui `from`; a de vantagem, `to`. */
  from: number | null;
  to: number | null;
  seasons: number;
  averagePosition: number;
  /** Parcela das temporadas terminadas entre os três primeiros do campeonato, e com o título. */
  top3Share: number;
  titleShare: number;
}

/** Temporadas de elite (nota no começo da temporada a partir de BALANCE_TARGETS.ELITE.RATING) e os títulos nelas. */
export interface EliteStats {
  seasons: number;
  titles: number;
  titleShare: number;
}

/** O tempo das etapas disputadas de um grupo, em segundos de relógio. */
export interface RoundTimeStats {
  rounds: number;
  p10: number;
  median: number;
  p90: number;
  /** Parcela das etapas dentro da faixa da meta. */
  withinShare: number;
  /** Médias das parcelas: passos fixos, corrida na tela, decisões dos lances e cartões. */
  steps: number;
  race: number;
  moments: number;
  cards: number;
}

export const TARGET_IDS = [
  'poorHighTalent',
  'mediumTalent',
  'lowTalent',
  'eliteTitles',
  'neverAutomatic',
  'attributes',
  'noDoor',
  'secondGeneration',
  'roundTime',
] as const;
export type TargetId = (typeof TARGET_IDS)[number];
/** `noData`: a amostra não tem como medir a meta (nenhuma carreira no grupo, uma geração só…). */
export type TargetStatus = 'inside' | 'outside' | 'noData';

export interface TargetStats {
  /** A situação de cada meta, na ordem do relatório, e quantas estão dentro, fora e sem dados. */
  checks: { id: TargetId; status: TargetStatus }[];
  inside: number;
  outside: number;
  noData: number;

  /** Renda × talento: as nove casas da grade e, para cada talento, a linha de todas as rendas. */
  grid: GridCell[];
  potential: PotentialStats;
  profiles: ProfileTalentStats[];

  /**
   * Temporadas de piloto contadas na nota × resultado: quantas gerações entraram (2 com a dinastia) e
   * quantas temporadas de cada uma (índice 0 = 1ª geração).
   */
  drivingSeasons: number[];
  ratingBands: BandStats[];
  edgeBands: BandStats[];
  /** Correlação de postos entre a vantagem sobre o grid e a posição final (null: não dá para medir). */
  edgeSpearman: number | null;
  /**
   * A posição média melhora a cada faixa de vantagem? Só entram as faixas com temporadas bastantes
   * (BALANCE_TARGETS.EDGE.MIN_SEASONS); null com menos de duas faixas assim.
   */
  edgeMonotonic: boolean | null;
  elite: {
    all: EliteStats;
    /** Por geração (índice 0 = 1ª geração). */
    byGeneration: EliteStats[];
    /** Carreiras (de uma geração) com temporadas de elite bastantes para a meta "nunca automático", e as que levaram o título em todas elas. */
    longCareers: number;
    automaticCareers: number;
    /** Maior sequência de títulos seguidos numa carreira, com qualquer nota. */
    longestTitleStreak: number;
  };

  /** Maior sequência de temporadas sem porta numa carreira (a medida da seção 8). */
  noDoorStreak: number;
  /** A 2ª geração contra a 1ª (as medidas da seção 11); null sem a dinastia ou sem nenhuma 2ª geração. */
  secondGeneration: { gen1Tier: number; gen2Tier: number; titleSeasonShare: number; maxTitles: number } | null;

  roundTime: { all: RoundTimeStats; byCategory: (RoundTimeStats & { categoryId: CategoryId })[] };
}

const TOP_TIER = Math.max(...CATEGORIES.map((c) => c.tier));
/** O nível médio dos pilotos de cada degrau (`field.driverLevel`): a referência da vantagem sobre o grid. */
const LEVEL_BY_TIER = new Map(CATEGORIES.map((c) => [c.tier, c.field.driverLevel]));

function reachStats(samples: readonly CareerSample[]): ReachStats {
  const highest = samples.map((c) => Math.max(0, ...c.seasons.map((s) => s.tier)));
  const reachedTop = highest.filter((tier) => tier >= TOP_TIER).length;
  return {
    careers: samples.length,
    reachedTop,
    topShare: samples.length ? reachedTop / samples.length : 0,
    averageHighestTier: mean(highest),
    titlesPerCareer: mean(samples.map((c) => c.seasons.filter((s) => s.title).length)),
  };
}

function potentialStats(samples: readonly CareerSample[]): PotentialStats {
  const values = samples.map((c) => c.creation.potential);
  const distinct = [...new Set(values)].sort((a, b) => a - b);
  return {
    min: values.length ? Math.min(...values) : 0,
    q1: percentile(values, 0.25),
    median: percentile(values, 0.5),
    q3: percentile(values, 0.75),
    max: values.length ? Math.max(...values) : 0,
    counts: distinct.map((potential) => ({ potential, careers: values.filter((v) => v === potential).length })),
  };
}

/** Os perfis que a amostra tem, na ordem em que o jogo os oferece na criação do piloto. */
function profileStats(samples: readonly CareerSample[]): ProfileTalentStats[] {
  const backgrounds = PLAYER_BACKGROUNDS.map((b) => b.id).filter((id) => samples.some((c) => c.profile.background === id));
  return backgrounds.map((background) => {
    const potentials = samples.filter((c) => c.profile.background === background).map((c) => c.creation.potential);
    const inBand = (band: TalentBand) => potentials.filter((p) => talentBand(p) === band).length;
    return {
      background,
      careers: potentials.length,
      minPotential: Math.min(...potentials),
      maxPotential: Math.max(...potentials),
      low: inBand('low'),
      medium: inBand('medium'),
      high: inBand('high'),
    };
  });
}

/** Uma temporada de piloto, de qualquer geração: o que a nota × resultado precisa. */
export interface DrivingSeason {
  tier: number;
  position: number;
  title: boolean;
  overallStart: number;
}

/**
 * A vida de piloto de cada geração de uma carreira. Com a dinastia, a 1ª geração conta inteira (as
 * temporadas da amostra e as que vieram até parar) e a 2ª, se houve; sem ela, só as da amostra.
 */
function drivingLives(sample: CareerSample): DrivingSeason[][] {
  if (!sample.dynasty) return [sample.seasons];
  return [sample.dynasty.gen1.seasons, ...(sample.dynasty.gen2 ? [sample.dynasty.gen2.seasons] : [])];
}

const edgeOf = (season: DrivingSeason) => season.overallStart - (LEVEL_BY_TIER.get(season.tier) ?? 0);

function bandStats(from: number | null, to: number | null, seasons: readonly DrivingSeason[]): BandStats {
  return {
    from,
    to,
    seasons: seasons.length,
    averagePosition: mean(seasons.map((s) => s.position)),
    top3Share: seasons.length ? seasons.filter((s) => s.position <= 3).length / seasons.length : 0,
    titleShare: seasons.length ? seasons.filter((s) => s.title).length / seasons.length : 0,
  };
}

/**
 * Separa as temporadas em faixas pelos cortes dados. `inclusive: 'from'`: cada faixa vai do corte,
 * inclusive, até o seguinte (as de nota); `'to'`: vai até o corte, inclusive (as de vantagem).
 */
export function bands(
  seasons: readonly DrivingSeason[],
  cuts: readonly number[],
  value: (season: DrivingSeason) => number,
  inclusive: 'from' | 'to',
): BandStats[] {
  const index = (v: number) => (inclusive === 'from' ? cuts.filter((cut) => v >= cut).length : cuts.filter((cut) => v > cut).length);
  return Array.from({ length: cuts.length + 1 }, (_, i) =>
    bandStats(
      cuts[i - 1] ?? null,
      cuts[i] ?? null,
      seasons.filter((s) => index(value(s)) === i),
    ),
  );
}

function eliteStats(seasons: readonly DrivingSeason[]): EliteStats {
  const elite = seasons.filter((s) => s.overallStart >= BALANCE_TARGETS.ELITE.RATING);
  const titles = elite.filter((s) => s.title).length;
  return { seasons: elite.length, titles, titleShare: elite.length ? titles / elite.length : 0 };
}

/** Maior sequência de temporadas seguidas com título. */
function longestTitleStreak(seasons: readonly DrivingSeason[]): number {
  let best = 0;
  let run = 0;
  for (const season of seasons) {
    run = season.title ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** A posição média melhora (o número cai) de cada faixa para a seguinte, entre as faixas com temporadas bastantes? */
export function improvesEveryBand(rows: readonly BandStats[], minSeasons: number): boolean | null {
  const counted = rows.filter((row) => row.seasons >= minSeasons);
  if (counted.length < 2) return null;
  return counted.every((row, i) => i === 0 || row.averagePosition < (counted[i - 1]?.averagePosition ?? Number.POSITIVE_INFINITY));
}

function roundTimeStats(times: readonly RoundTimeSample[]): RoundTimeStats {
  const [min, max] = BALANCE_TARGETS.ROUND_TIME.SECONDS;
  const totals = times.map((t) => t.total);
  return {
    rounds: times.length,
    p10: percentile(totals, 0.1),
    median: percentile(totals, 0.5),
    p90: percentile(totals, 0.9),
    withinShare: times.length ? totals.filter((t) => t >= min && t <= max).length / times.length : 0,
    steps: mean(times.map((t) => t.steps)),
    race: mean(times.map((t) => t.race)),
    moments: mean(times.map((t) => t.moments)),
    cards: mean(times.map((t) => t.cards)),
  };
}

const within = (value: number, [from, to]: readonly [number, number]) => value >= from && value <= to;
const status = (hasData: boolean, inside: boolean): TargetStatus => (hasData ? (inside ? 'inside' : 'outside') : 'noData');

/**
 * As medidas da seção 13 e a situação de cada meta. `measured` traz o que as outras seções já
 * calcularam: a maior sequência sem porta (seção 8) e a dinastia (seção 11; null com uma geração).
 */
export function targetStats(samples: readonly CareerSample[], measured: { longestNoDoorStreak: number; dynasty: DynastyStats | null }): TargetStats {
  const targets = BALANCE_TARGETS;
  const group = (income: IncomeBand | 'any', talent: TalentBand) =>
    samples.filter((c) => talentBand(c.creation.potential) === talent && (income === 'any' || incomeBand(c.creation.income) === income));
  const grid: GridCell[] = [...INCOME_BANDS, 'any' as const].flatMap((income) =>
    TALENT_BANDS.map((talent) => ({ income, talent, stats: reachStats(group(income, talent)) })),
  );
  const cell = (income: IncomeBand | 'any', talent: TalentBand) => grid.find((c) => c.income === income && c.talent === talent)?.stats ?? reachStats([]);

  const lives = samples.map(drivingLives);
  const generations = Math.max(0, ...lives.map((life) => life.length));
  const byGeneration = Array.from({ length: generations }, (_, g) => lives.flatMap((life) => life[g] ?? []));
  const seasons = byGeneration.flat();
  const edges = seasons.map(edgeOf);
  const edgeBands = bands(seasons, targets.EDGE_BANDS, edgeOf, 'to');
  const edgeSpearman = spearman(
    edges,
    seasons.map((s) => s.position),
  );
  const edgeMonotonic = improvesEveryBand(edgeBands, targets.EDGE.MIN_SEASONS);
  const elite = eliteStats(seasons);
  // "Nunca automático": cada geração de cada carreira é uma carreira de piloto.
  const eliteCareers = lives.flat().map((career) => career.filter((s) => s.overallStart >= targets.ELITE.RATING));
  const longCareers = eliteCareers.filter((career) => career.length >= targets.ELITE.AUTOMATIC_MIN_SEASONS);
  const automaticCareers = longCareers.filter((career) => career.every((s) => s.title)).length;

  const dynasty = measured.dynasty;
  const secondGeneration =
    dynasty && dynasty.gen2.careers > 0
      ? {
          gen1Tier: dynasty.gen1.averageHighestTier,
          gen2Tier: dynasty.gen2.averageHighestTier,
          titleSeasonShare: dynasty.gen2.titleSeasonShare,
          maxTitles: dynasty.gen2.maxTitles,
        }
      : null;

  const sampleSeasons = samples.flatMap((c) => c.seasons);
  const allTimes = sampleSeasons.flatMap((s) => s.races.map((r) => r.time));
  const roundTime = {
    all: roundTimeStats(allTimes),
    byCategory: CATEGORIES.flatMap((category) => {
      const times = sampleSeasons.filter((s) => s.categoryId === category.id).flatMap((s) => s.races.map((r) => r.time));
      return times.length ? [{ categoryId: category.id, ...roundTimeStats(times) }] : [];
    }),
  };

  const poorHigh = cell('poor', 'high');
  const medium = cell('any', 'medium');
  const low = cell('any', 'low');
  const statuses: Record<TargetId, TargetStatus> = {
    poorHighTalent: status(poorHigh.careers > 0, within(poorHigh.topShare, targets.TOP_SHARE.POOR_HIGH_TALENT)),
    mediumTalent: status(medium.careers > 0, within(medium.topShare, targets.TOP_SHARE.MEDIUM_TALENT)),
    lowTalent: status(low.careers > 0, low.topShare < targets.TOP_SHARE.LOW_TALENT_UNDER),
    eliteTitles: status(elite.seasons > 0, within(elite.titleShare, targets.ELITE.TITLE_SHARE)),
    neverAutomatic: status(longCareers.length > 0, automaticCareers === 0),
    attributes: status(edgeMonotonic !== null && edgeSpearman !== null, edgeMonotonic === true && (edgeSpearman ?? 0) <= targets.EDGE.SPEARMAN_MAX),
    noDoor: status(samples.length > 0, measured.longestNoDoorStreak <= targets.NO_DOOR_STREAK_MAX),
    secondGeneration: status(
      secondGeneration !== null,
      secondGeneration !== null &&
        secondGeneration.gen2Tier > secondGeneration.gen1Tier &&
        secondGeneration.titleSeasonShare < targets.SECOND_GENERATION.TITLE_SEASON_SHARE_UNDER &&
        secondGeneration.maxTitles < targets.SECOND_GENERATION.CAREER_TITLES_UNDER,
    ),
    roundTime: status(
      roundTime.all.rounds > 0,
      within(roundTime.all.median, targets.ROUND_TIME.SECONDS) && roundTime.all.withinShare >= targets.ROUND_TIME.MIN_SHARE_WITHIN,
    ),
  };
  const checks = TARGET_IDS.map((id) => ({ id, status: statuses[id] }));
  const count = (wanted: TargetStatus) => checks.filter((check) => check.status === wanted).length;

  return {
    checks,
    inside: count('inside'),
    outside: count('outside'),
    noData: count('noData'),
    grid,
    potential: potentialStats(samples),
    profiles: profileStats(samples),
    drivingSeasons: byGeneration.map((generation) => generation.length),
    ratingBands: bands(seasons, targets.RATING_BANDS, (s) => s.overallStart, 'from'),
    edgeBands,
    edgeSpearman,
    edgeMonotonic,
    elite: {
      all: elite,
      byGeneration: byGeneration.map(eliteStats),
      longCareers: longCareers.length,
      automaticCareers,
      longestTitleStreak: Math.max(0, ...lives.flat().map(longestTitleStreak)),
    },
    noDoorStreak: measured.longestNoDoorStreak,
    secondGeneration,
    roundTime,
  };
}

/** Soma das temporadas de piloto contadas (todas as gerações). */
export const drivingSeasonsTotal = (stats: TargetStats) => sum(stats.drivingSeasons);
