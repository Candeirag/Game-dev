/**
 * Desafio semanal (Fase 9): uma temporada do kart regional, igual para todos. Os números estão em
 * WEEKLY_CHALLENGE (`src/config/balance.ts`); os textos, em `src/data/challenges.ts`.
 *
 * "Igual para todos" quer dizer a mesma sorte e o mesmo ponto de partida: a semente da carreira, o
 * nascimento (o do primeiro sorteio, família humilde), a idade, o perfil e a equipe saem só do
 * número da semana. O que o jogador faz com isso (os pontos livres, o treino, as decisões de cada
 * etapa) é o que a pontuação compara. O nome e a nacionalidade são dele e não mexem em resultado.
 *
 * O motor não lê o relógio: quem sabe que horas são é a store, que passa o instante a `weekIndex`.
 * O número da semana fica gravado no save, então recarregar a carreira não troca de semana.
 */
import { WEEKLY_CHALLENGE } from '@/config/balance';
import { PLAYER_BACKGROUNDS, PLAYER_MAX_AGE, PLAYER_MIN_AGE, type PlayerBackground } from '@/data/rules';
import { ROOKIE_TEAM_IDS } from '@/data/teams';
import type { AttributeKey, CareerMode, CareerState } from '@/domain/schemas';
import type { NewCareerInput } from '../career/createCareer';
import { computeDriverStandings } from '../championship/standings';
import { createRng, hashSeed, type Rng } from '../rng';

const hourMs = 3_600_000;
const weekMs = WEEKLY_CHALLENGE.WEEK_DAYS * 24 * hourMs;
const startOffsetMs = WEEKLY_CHALLENGE.START_OFFSET_HOURS * hourMs;

/**
 * O número da semana de um instante (milissegundos desde 1970, como `Date.now()` devolve). A semana
 * vira no mesmo instante no mundo todo. Um relógio antes da primeira semana, ou quebrado, cai na
 * semana 0.
 */
export function weekIndex(nowMs: number): number {
  if (!Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startOffsetMs) / weekMs));
}

/** Quando a semana começa e quando acaba (o instante em que a seguinte começa), em milissegundos. */
export function weekWindow(week: number): { startsAtMs: number; endsAtMs: number } {
  const startsAtMs = startOffsetMs + week * weekMs;
  return { startsAtMs, endsAtMs: startsAtMs + weekMs };
}

const validWeek = (week: unknown): week is number => typeof week === 'number' && Number.isInteger(week) && week >= 0;

/** A semente da carreira do desafio da semana: a mesma para todo mundo. */
export function weeklyChallengeSeed(week: number): number {
  if (!validWeek(week)) throw new Error(`Semana inválida: ${String(week)}.`);
  return hashSeed('desafio-semanal', week);
}

/** O modo de jogo de uma carreira que começa agora no desafio da semana. */
export function weeklyMode(week: number): CareerMode {
  return { kind: 'weekly', week, status: 'active', score: null };
}

/** Um item da lista, com um único número do gerador. */
function pick<T>(rng: Rng, list: readonly T[]): T {
  const item = list[Math.floor(rng.next() * list.length)];
  if (item === undefined) throw new Error('Lista vazia no sorteio do desafio semanal.');
  return item;
}

/** O ponto de partida que a semana fixa para todos. */
export interface WeeklyChallengeSetup {
  week: number;
  /** A semente da carreira (`createCareer` recusa outra). */
  seed: number;
  age: number;
  background: PlayerBackground;
  /**
   * A equipe sorteada entre as que aceitam estreantes. Se o nascimento da semana for no interior,
   * vale a regra de sempre: a carreira começa na equipe menor (`createCareer` cuida disso).
   */
  teamId: string;
}

/**
 * O piloto da semana: idade, perfil e equipe, por um sorteio próprio (`desafio-semanal`, com o
 * número da semana e `'piloto'`), sempre com três números, na ordem idade, perfil, equipe. Mudar a
 * ordem das listas de perfis ou de equipes de estreante muda o desafio das semanas seguintes.
 */
export function weeklyChallengeSetup(week: number): WeeklyChallengeSetup {
  const seed = weeklyChallengeSeed(week);
  const rng = createRng(hashSeed('desafio-semanal', week, 'piloto'));
  const age = PLAYER_MIN_AGE + Math.floor(rng.next() * (PLAYER_MAX_AGE - PLAYER_MIN_AGE + 1));
  const background = pick(rng, PLAYER_BACKGROUNDS).id;
  const teamId = pick(rng, ROOKIE_TEAM_IDS);
  return { week, seed, age, background, teamId };
}

/** O que o jogador escolhe no desafio semanal: quem é o piloto e onde vão os pontos livres. */
export interface WeeklyIdentity {
  firstName: string;
  lastName: string;
  nationality: string;
  bonus?: Partial<Record<AttributeKey, number>>;
}

/**
 * A entrada de `createCareer` para o desafio da semana: o que a semana fixa mais o que o jogador
 * escolhe. A semente vem de `weeklyChallengeSeed(week)`.
 */
export function weeklyChallengeInput(week: number, identity: WeeklyIdentity): NewCareerInput {
  const setup = weeklyChallengeSetup(week);
  return {
    firstName: identity.firstName,
    lastName: identity.lastName,
    nationality: identity.nationality,
    age: setup.age,
    background: setup.background,
    bonus: identity.bonus ?? {},
    teamId: setup.teamId,
    birthAttempt: 0,
    origin: 'humble',
    mode: weeklyMode(week),
  };
}

/**
 * Problemas de uma criação no desafio semanal (vazio se estiver tudo certo): o que a semana fixa não
 * pode vir diferente, senão a carreira deixaria de ser a de todos.
 */
export function weeklyInputProblems(input: Pick<NewCareerInput, 'age' | 'background' | 'teamId' | 'birthAttempt'>, week: unknown): string[] {
  if (!validWeek(week)) return ['Semana do desafio inválida.'];
  const problems: string[] = [];
  const setup = weeklyChallengeSetup(week);
  if ((input.birthAttempt ?? 0) !== 0) problems.push('No desafio semanal o nascimento é o mesmo para todos: não há novo sorteio.');
  if (input.age !== setup.age || input.background !== setup.background || input.teamId !== setup.teamId)
    problems.push('No desafio semanal a idade, o perfil e a equipe são os da semana.');
  return problems;
}

/** A classificação do piloto do desafio na temporada, pelos resultados gravados. */
export interface WeeklyStanding {
  position: number;
  drivers: number;
  points: number;
  wins: number;
}

/** Quem corre o desafio: o personagem que começou a carreira. */
const challengerId = (career: CareerState) => career.dynasty.lineage[0]?.driverId ?? career.playerDriverId;

/** Onde o piloto do desafio está no campeonato (null se ele não aparece na classificação). */
export function weeklyStanding(career: CareerState): WeeklyStanding | null {
  const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const me = standings.find((s) => s.driverId === challengerId(career));
  return me ? { position: me.position, drivers: standings.length, points: me.points, wins: me.wins } : null;
}

/** A pontuação de uma classificação: inteira, sem sorteio e nunca negativa. */
export function weeklyScoreOf(standing: WeeklyStanding): number {
  const { PER_PLACE, PER_POINT, PER_WIN } = WEEKLY_CHALLENGE.SCORE;
  const behind = Math.max(0, standing.drivers - standing.position);
  return Math.max(0, Math.round(behind * PER_PLACE + standing.points * PER_POINT + standing.wins * PER_WIN));
}

/**
 * A pontuação do desafio semanal. Com o desafio encerrado, a que ficou gravada (ela não muda mais);
 * antes disso, a que a classificação de agora daria. Zero em carreira que não é do desafio semanal.
 */
export function weeklyScore(career: CareerState): number {
  const mode = career.gameMode;
  if (mode.kind !== 'weekly') return 0;
  if (mode.status === 'finished' && mode.score !== null) return mode.score;
  const standing = weeklyStanding(career);
  return standing ? weeklyScoreOf(standing) : 0;
}
