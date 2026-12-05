/**
 * O andamento de um desafio (Fase 9): quando ele é cumprido ou perdido, o que a tela mostra e o fim
 * do desafio semanal. Os números estão em CHALLENGES e WEEKLY_CHALLENGE (`src/config/balance.ts`);
 * os textos, em `src/data/challenges.ts`.
 *
 * `updateCareerMode` é chamada onde a etapa e a temporada fecham (`completeWeekend`). Na carreira
 * normal devolve a própria carreira, sem tocar em nada: quem não joga desafio não percebe diferença.
 * Nada aqui tem sorteio.
 *
 * O desafio é de quem começou a carreira (o primeiro da linhagem). Se esse personagem deixa as
 * pistas sem cumprir (aposentadoria, morte), o desafio está perdido; a família segue jogável, e o
 * herdeiro não cumpre o desafio no lugar dele. Cumprido ou perdido, o resultado fica gravado em
 * `gameMode` e não muda mais.
 */
import { CHALLENGES } from '@/config/balance';
import { getCategory } from '@/data/categories';
import {
  CHALLENGE_COMMON_TEXTS,
  CHALLENGE_FAILURE_TEXTS,
  CHALLENGE_TEXTS,
  WEEKLY_CHALLENGE_TEXTS,
  type ChallengeFailureReason,
  type ChallengeId,
} from '@/data/challenges';
import { TOP_CATEGORY_ID } from '@/domain/categoryNames';
import type { CareerMode, CareerState, Driver, InboxMessage } from '@/domain/schemas';
import { pushMessages } from '../career/inbox';
import { money } from '../career/selectors';
import { rankTeams } from '../world/generation';
import { bottomTeamsCount, challengeNumbers, isChallengeId, smallTeamMinTier, solventTargetCategory } from './catalog';
import { weeklyScoreOf, weeklyStanding, type WeeklyStanding } from './weekly';

type ChallengeMode = Extract<CareerMode, { kind: 'challenge' }>;
type WeeklyMode = Extract<CareerMode, { kind: 'weekly' }>;

/** Como o desafio está agora, pela carreira: em andamento, cumprido ou perdido (com o motivo). */
type Verdict = { status: 'active' } | { status: 'won' } | { status: 'failed'; reason: ChallengeFailureReason };

const active: Verdict = { status: 'active' };
const won: Verdict = { status: 'won' };
const failed = (reason: ChallengeFailureReason): Verdict => ({ status: 'failed', reason });

/** Quem corre o desafio: o personagem que começou a carreira. */
const challengerId = (career: CareerState) => career.dynasty.lineage[0]?.driverId ?? career.playerDriverId;

/** O que os critérios leem, calculado uma vez por avaliação. */
interface Facts {
  career: CareerState;
  /** O piloto do desafio (pode faltar em saves em que ele já saiu da lista de pilotos). */
  challenger: Driver | undefined;
  /** Ele ainda é o personagem e ainda corre. */
  racing: boolean;
  /** Ele disputou alguma etapa da temporada em curso. */
  racedThisSeason: boolean;
  /** A temporada de piloto está fechada (as propostas estão na mesa). */
  seasonClosed: boolean;
  tier: number;
}

function factsOf(career: CareerState): Facts {
  const id = challengerId(career);
  return {
    career,
    challenger: career.drivers.find((d) => d.id === id),
    racing: career.mode === 'driver' && career.playerDriverId === id && career.succession === null,
    racedThisSeason: career.rounds.some((r) => r.season === career.season && r.race.entries.some((e) => e.driverId === id)),
    seasonClosed: career.offseason !== null,
    tier: getCategory(career.categoryId).tier,
  };
}

/** A equipe do piloto do desafio está na parte de baixo do campeonato, pela força de agora? */
function inBottomTeams(career: CareerState, teamId: string | null | undefined): boolean {
  if (!teamId) return false;
  const ranked = rankTeams(career.teams);
  const rank = ranked.findIndex((t) => t.id === teamId);
  return rank >= 0 && rank >= ranked.length - bottomTeamsCount(ranked.length);
}

/**
 * Um critério por desafio. Em todos, o que cumpre é conferido antes do que perde: quem larga no topo
 * aos 21 e morre no fechamento do mesmo ano cumpriu.
 */
const verdicts: Readonly<Record<ChallengeId, (f: Facts) => Verdict>> = {
  // Largar no topo antes da idade-limite. A idade só muda na virada do ano: fechada a temporada sem
  // largar, quem faz a idade-limite no ano seguinte perdeu o prazo.
  'topo-antes-dos-22': (f) => {
    const limit = CHALLENGES['topo-antes-dos-22'].BEFORE_AGE;
    const age = f.challenger?.age ?? limit;
    if (f.racedThisSeason && f.career.categoryId === TOP_CATEGORY_ID && age < limit) return won;
    if (!f.racing) return failed('stopped');
    return age >= limit || (f.seasonClosed && age + 1 >= limit) ? failed('deadline') : active;
  },
  // Título de pilotos, dos monopostos de entrada para cima, por uma equipe da parte de baixo. A
  // força das equipes só é conhecida na temporada em curso: por isso é conferido no fechamento.
  'campeao-de-equipe-pequena': (f) => {
    const off = f.career.offseason;
    const champion = off !== null && f.challenger !== undefined && off.championDriverId === f.challenger.id && f.career.playerDriverId === f.challenger.id;
    if (champion && f.tier >= smallTeamMinTier() && inBottomTeams(f.career, f.challenger?.teamId)) return won;
    return f.racing ? active : failed('stopped');
  },
  // Largar na categoria-alvo (ou acima dela) sem ter fechado um ano no vermelho. Cada fechamento é
  // conferido na hora: um ano que fechou negativo encerra o desafio ali.
  'sem-vermelho': (f) => {
    if (f.racedThisSeason && f.tier >= getCategory(solventTargetCategory()).tier) return won;
    if (!f.racing) return failed('stopped');
    return f.seasonClosed && f.career.finance.cash < CHALLENGES['sem-vermelho'].MIN_CASH ? failed('red') : active;
  },
};

/** O veredito de agora para um desafio em andamento (null para um id desconhecido). */
function verdictOf(career: CareerState, mode: ChallengeMode): Verdict | null {
  if (!isChallengeId(mode.challengeId)) return null;
  return verdicts[mode.challengeId](factsOf(career));
}

/** Data das mensagens: a da última etapa disputada (ou a da abertura do ano). */
function messageDate(career: CareerState): string {
  return career.calendar[Math.min(career.calendar.length - 1, Math.max(0, career.nextRoundIndex - 1))]?.date ?? `${career.year}-01-01`;
}

/** Os números dos textos, com o tamanho do campeonato em que a carreira está. */
const numbersOf = (career: CareerState) => challengeNumbers(career.teams.length);

/**
 * A temporada em que o desafio acabou. Quem deixou as pistas pode ter saído antes de a etapa de
 * agora fechar (a aposentadoria e a sucessão não passam por aqui): vale a temporada da saída.
 */
function endedSeasonOf(career: CareerState, verdict: Verdict): number {
  if (verdict.status !== 'failed' || verdict.reason !== 'stopped') return career.season;
  const entry = career.dynasty.lineage[0];
  return Math.min(career.season, entry?.toSeason ?? career.retiredSeason ?? career.season);
}

function updateChallenge(career: CareerState, mode: ChallengeMode): CareerState {
  if (mode.status !== 'active' || !isChallengeId(mode.challengeId)) return career;
  const verdict = verdictOf(career, mode);
  if (!verdict || verdict.status === 'active') return career;
  const text = CHALLENGE_TEXTS[mode.challengeId];
  const numbers = numbersOf(career);
  const message: InboxMessage = {
    id: `s${career.season}-challenge`,
    date: messageDate(career),
    category: 'season',
    title: verdict.status === 'won' ? CHALLENGE_COMMON_TEXTS.wonTitle(text.name) : CHALLENGE_COMMON_TEXTS.failedTitle(text.name),
    body: `${verdict.status === 'won' ? text.won(numbers) : CHALLENGE_FAILURE_TEXTS[verdict.reason](numbers)} ${CHALLENGE_COMMON_TEXTS.carryOn}`,
  };
  return {
    ...career,
    gameMode: { ...mode, status: verdict.status, endedSeason: endedSeasonOf(career, verdict) },
    inbox: pushMessages(career.inbox, [message]),
  };
}

/** A temporada do desafio semanal acabou: fechou, ou o piloto não corre mais. */
const weeklyOver = (career: CareerState) => career.offseason !== null || career.executiveOffseason !== null || career.succession !== null;

function updateWeekly(career: CareerState, mode: WeeklyMode): CareerState {
  if (mode.status !== 'active' || !weeklyOver(career)) return career;
  const standing = weeklyStanding(career);
  const score = standing ? weeklyScoreOf(standing) : 0;
  const message: InboxMessage = {
    id: `s${career.season}-weekly`,
    date: messageDate(career),
    category: 'season',
    title: WEEKLY_CHALLENGE_TEXTS.finishedTitle(mode.week),
    body: WEEKLY_CHALLENGE_TEXTS.finishedBody(standing?.position ?? 0, standing?.points ?? 0, standing?.wins ?? 0, score),
  };
  return { ...career, gameMode: { ...mode, status: 'finished', score }, inbox: pushMessages(career.inbox, standing ? [message] : []) };
}

/**
 * Põe o modo de jogo em dia com a carreira: marca o desafio cumprido ou perdido (com a temporada) e
 * fecha o desafio semanal com a pontuação. Pura e sem sorteio. Na carreira normal, e em desafio que
 * já acabou ou segue em andamento, devolve a mesma carreira.
 */
export function updateCareerMode(career: CareerState): CareerState {
  const mode = career.gameMode;
  if (mode.kind === 'challenge') return updateChallenge(career, mode);
  if (mode.kind === 'weekly') return updateWeekly(career, mode);
  return career;
}

/**
 * Por que a próxima temporada não pode começar neste modo de jogo (null: pode). Só o desafio semanal
 * recusa: ele dura uma temporada. Um desafio comum, cumprido ou perdido, nunca trava a carreira.
 */
export function seasonStartBlockedReason(career: CareerState): string | null {
  return career.gameMode.kind === 'weekly' ? WEEKLY_CHALLENGE_TEXTS.oneSeason : null;
}

/** O desafio como a tela o mostra durante a carreira. */
export interface ChallengeView {
  id: ChallengeId;
  name: string;
  objective: string;
  rules: readonly string[];
  /**
   * Em andamento, cumprido ou perdido, pela carreira de agora. Pode estar um passo à frente do que
   * está gravado: quem se aposenta no fechamento já vê o desafio perdido, e o save registra isso
   * quando a etapa seguinte fechar.
   */
  status: 'active' | 'won' | 'failed';
  /** Temporada em que acabou; null em andamento. */
  endedSeason: number | null;
  /** O prazo, em uma frase; null quando o desafio não tem prazo. */
  deadline: string | null;
  /** Temporadas que ainda cabem no prazo (a atual conta enquanto não fecha); null sem prazo ou com o desafio encerrado. */
  seasonsLeft: number | null;
  /** O degrau em que o piloto está e o degrau do objetivo; null quando o objetivo não é um degrau. */
  ladder: { label: string; current: number; target: number } | null;
  /** A situação de agora, em uma ou duas frases. */
  situation: string;
}

/** A situação de um desafio em andamento, em texto. */
function activeSituation(id: ChallengeId, f: Facts, seasonsLeft: number | null): string {
  const { career } = f;
  const numbers = numbersOf(career);
  if (id === 'topo-antes-dos-22') {
    const left = seasonsLeft ?? 0;
    const prazo = f.seasonClosed ? CHALLENGE_COMMON_TEXTS.seasonsLeftClosed(left) : CHALLENGE_COMMON_TEXTS.seasonsLeft(left);
    return `${CHALLENGE_COMMON_TEXTS.ageAndCategory(f.challenger?.age ?? 0, career.categoryId)} ${prazo}`;
  }
  if (id === 'sem-vermelho') return CHALLENGE_COMMON_TEXTS.neverRed(money(career, career.finance.cash));
  if (f.tier < smallTeamMinTier()) return CHALLENGE_COMMON_TEXTS.stillInKart;
  const team = career.teams.find((t) => t.id === f.challenger?.teamId);
  if (!team) return CHALLENGE_COMMON_TEXTS.noDeadline;
  return inBottomTeams(career, team.id)
    ? CHALLENGE_COMMON_TEXTS.teamCounts(team.name, numbers.bottomTeams, career.categoryId)
    : CHALLENGE_COMMON_TEXTS.teamDoesNotCount(team.name, numbers.bottomTeams, career.categoryId);
}

/**
 * O desafio desta carreira para a tela: objetivo, prazo e situação. Null na carreira normal, no
 * desafio semanal (que tem `weeklyChallengeView`) e para um desafio que esta versão não conhece.
 */
export function challengeView(career: CareerState): ChallengeView | null {
  const mode = career.gameMode;
  if (mode.kind !== 'challenge' || !isChallengeId(mode.challengeId)) return null;
  const id = mode.challengeId;
  const text = CHALLENGE_TEXTS[id];
  const numbers = numbersOf(career);
  const facts = factsOf(career);
  // O que está gravado manda; em andamento, vale o que a carreira de agora já mostra.
  const verdict: Verdict = mode.status === 'active' ? (verdictOf(career, mode) ?? active) : mode.status === 'won' ? won : failed('stopped');
  const endedSeason = verdict.status === 'active' ? null : (mode.endedSeason ?? endedSeasonOf(career, verdict));
  const running = verdict.status === 'active';

  let seasonsLeft: number | null = null;
  if (running && id === 'topo-antes-dos-22') {
    const age = facts.challenger?.age ?? numbers.beforeAge;
    seasonsLeft = Math.max(0, numbers.beforeAge - age - (facts.seasonClosed ? 1 : 0));
  }
  const targetTier =
    id === 'topo-antes-dos-22' ? getCategory(TOP_CATEGORY_ID).tier : id === 'sem-vermelho' ? getCategory(numbers.solventCategoryId).tier : null;
  const ladder = targetTier === null ? null : { label: CHALLENGE_COMMON_TEXTS.ladder, current: Math.min(facts.tier, targetTier), target: targetTier };
  const situation = running
    ? activeSituation(id, facts, seasonsLeft)
    : verdict.status === 'won'
      ? CHALLENGE_COMMON_TEXTS.wonSituation(endedSeason ?? career.season)
      : CHALLENGE_COMMON_TEXTS.failedSituation(endedSeason ?? career.season);

  return {
    id,
    name: text.name,
    objective: text.objective(numbers),
    rules: text.rules(numbers),
    status: verdict.status,
    endedSeason,
    deadline: text.deadline(numbers),
    seasonsLeft,
    ladder,
    situation,
  };
}

/** O desafio semanal como a tela o mostra durante a carreira. */
export interface WeeklyChallengeView {
  week: number;
  status: 'active' | 'finished';
  /** A pontuação final ou, com a temporada em curso, a que a classificação de agora daria. */
  score: number;
  /** Onde o piloto está no campeonato (null antes de qualquer resultado contar para ele). */
  standing: WeeklyStanding | null;
  roundsDone: number;
  rounds: number;
}

/** O desafio semanal desta carreira para a tela; null se a carreira não é do desafio semanal. */
export function weeklyChallengeView(career: CareerState): WeeklyChallengeView | null {
  const mode = career.gameMode;
  if (mode.kind !== 'weekly') return null;
  const standing = weeklyStanding(career);
  const live = standing ? weeklyScoreOf(standing) : 0;
  return {
    week: mode.week,
    status: mode.status,
    score: mode.status === 'finished' && mode.score !== null ? mode.score : live,
    standing,
    roundsDone: Math.min(career.nextRoundIndex, career.calendar.length),
    rounds: career.calendar.length,
  };
}
