/**
 * Como uma carreira de desafio começa (Fase 9): a validação do modo na criação, o nascimento de quem
 * "nasce com pouco" e a mensagem que abre a caixa de entrada.
 *
 * Em desafio e no desafio semanal todos partem do mesmo ponto: a família é sempre a humilde (a
 * origem premium ficaria por cima do objetivo) e, no semanal, o nascimento é o do primeiro sorteio.
 * O motor confere só a forma; quem confere se o jogador tem direito ao modo é a store.
 */
import { BIRTH, CHALLENGES, WEEKLY_CHALLENGE } from '@/config/balance';
import { FATHER_PROFESSIONS, MOTHER_PROFESSIONS, type Profession } from '@/data/birth';
import { CHALLENGE_COMMON_TEXTS, CHALLENGE_TEXTS, WEEKLY_CHALLENGE_TEXTS, type ChallengeId } from '@/data/challenges';
import { CareerModeSchema, type Birth, type CareerMode, type InboxMessage } from '@/domain/schemas';
import type { NewCareerInput } from '../career/createCareer';
import { challengeNumbers, isChallengeId } from './catalog';
import { weeklyChallengeSeed, weeklyInputProblems } from './weekly';

/** O modo de quem não escolhe nenhum: a carreira de sempre. */
export const careerMode: CareerMode = { kind: 'career' };

/** O modo de jogo de uma carreira que começa agora neste desafio. */
export function challengeMode(challengeId: ChallengeId): CareerMode {
  return { kind: 'challenge', challengeId, status: 'active', endedSeason: null };
}

/**
 * Problemas no modo escolhido na criação (vazio se estiver tudo certo). O modo tem de chegar como
 * nasce: um desafio em andamento, sem resultado. Um modo já encerrado na criação seria um resultado
 * escrito à mão.
 */
export function careerModeProblems(input: Pick<NewCareerInput, 'mode' | 'origin' | 'age' | 'background' | 'teamId' | 'birthAttempt'>): string[] {
  if (input.mode === undefined) return [];
  const parsed = CareerModeSchema.safeParse(input.mode);
  if (!parsed.success) return ['Modo de jogo inválido.'];
  const mode = parsed.data;
  if (mode.kind === 'career') return [];
  const problems: string[] = [];
  if ((input.origin ?? 'humble') !== 'humble') problems.push('Desafio começa sempre na família humilde.');
  if (mode.kind === 'challenge') {
    if (!isChallengeId(mode.challengeId)) problems.push('Desafio desconhecido.');
    if (mode.status !== 'active' || mode.endedSeason !== null) problems.push('O desafio tem de começar em andamento.');
    return problems;
  }
  if (mode.status !== 'active' || mode.score !== null) problems.push('O desafio semanal tem de começar em andamento.');
  problems.push(...weeklyInputProblems(input, mode.week));
  return problems;
}

/**
 * O que há de errado com a semente para este modo (null se nada). No desafio semanal ela é a da
 * semana: com outra, a carreira não seria a mesma de todo mundo.
 */
export function careerModeSeedProblem(mode: CareerMode, seed: number): string | null {
  if (mode.kind !== 'weekly') return null;
  return seed === weeklyChallengeSeed(mode.week) ? null : 'A semente do desafio semanal é a da semana.';
}

const at = (list: readonly number[], index: number): number => list[Math.max(0, Math.min(list.length - 1, index))] ?? 0;
const roundTo500 = (value: number) => Math.round(value / 500) * 500;

/**
 * A profissão sorteada, ou a que ocupa o lugar dela entre as de menor renda da lista: a posição da
 * sorteada escolhe a substituta, sem número do gerador. Quem já sorteou uma de menor renda fica com ela.
 */
function poorestProfession(list: readonly Profession[], drawnId: string): Profession | null {
  const index = list.findIndex((p) => p.id === drawnId);
  const drawn = list[index];
  if (!drawn) return null;
  const lowest = Math.min(...list.map((p) => p.income));
  if (drawn.income === lowest) return drawn;
  const poorest = list.filter((p) => p.income === lowest);
  return poorest[index % poorest.length] ?? drawn;
}

/**
 * O nascimento de quem "nasce com pouco": o sorteado, levado para a faixa de renda de
 * CHALLENGES['campeao-de-equipe-pequena'].INCOME_BAND. Os pais passam às profissões de menor renda,
 * a ajuda da família é a dessa faixa e as economias guardam a variação que saiu no sorteio, agora em
 * torno do valor dessa faixa. A cidade, o corpo e a mente e os traços ficam como saíram.
 *
 * É uma transformação, não um sorteio: não consome número nenhum, e o mesmo nascimento dá sempre o
 * mesmo resultado. Um nascimento que já saiu na faixa pedida volta como veio.
 */
export function poorestBirth(birth: Birth): Birth {
  const mother = poorestProfession(MOTHER_PROFESSIONS, birth.parents.mother);
  const father = poorestProfession(FATHER_PROFESSIONS, birth.parents.father);
  // Só o nascimento sorteado de um fundador tem as duas profissões nas listas.
  if (!mother || !father) throw new Error('Só o nascimento sorteado pode começar com pouco.');
  const drawnMother = MOTHER_PROFESSIONS.find((p) => p.id === birth.parents.mother) ?? mother;
  const drawnFather = FATHER_PROFESSIONS.find((p) => p.id === birth.parents.father) ?? father;
  const drawnBand = drawnMother.income + drawnFather.income - 2;
  const band = CHALLENGES['campeao-de-equipe-pequena'].INCOME_BAND;
  if (drawnBand === band && birth.origin === 'humble') return birth;
  const drawnBase = at(BIRTH.SAVINGS_BY_INCOME, drawnBand);
  const variation = drawnBase > 0 ? birth.savings / drawnBase : 1;
  return {
    ...birth,
    origin: 'humble',
    parents: { mother: mother.id, father: father.id },
    savings: roundTo500(at(BIRTH.SAVINGS_BY_INCOME, band) * variation),
    support: { perSeason: at(BIRTH.SUPPORT_PER_SEASON_BY_INCOME, band), seasons: at(BIRTH.SUPPORT_SEASONS_BY_INCOME, band) },
  };
}

/** O nascimento com que a carreira começa neste modo: só o desafio de nascer com pouco mexe nele. */
export function challengeBirth(birth: Birth, mode: CareerMode): Birth {
  return mode.kind === 'challenge' && mode.challengeId === 'campeao-de-equipe-pequena' ? poorestBirth(birth) : birth;
}

/** A mensagem que explica o desafio no primeiro dia (null na carreira normal). */
export function modeWelcomeMessage(mode: CareerMode, date: string): InboxMessage | null {
  if (mode.kind === 'weekly') {
    const { PER_PLACE, PER_POINT, PER_WIN } = WEEKLY_CHALLENGE.SCORE;
    const rules = WEEKLY_CHALLENGE_TEXTS.rules({ perPlace: PER_PLACE, perPoint: PER_POINT, perWin: PER_WIN });
    return {
      id: 's1-mode',
      date,
      category: 'season',
      title: WEEKLY_CHALLENGE_TEXTS.startTitle(mode.week),
      body: [WEEKLY_CHALLENGE_TEXTS.objective, ...rules].join(' '),
    };
  }
  if (mode.kind !== 'challenge' || !isChallengeId(mode.challengeId)) return null;
  const text = CHALLENGE_TEXTS[mode.challengeId];
  const numbers = challengeNumbers();
  const deadline = text.deadline(numbers) ?? CHALLENGE_COMMON_TEXTS.noDeadline;
  return {
    id: 's1-mode',
    date,
    category: 'season',
    title: CHALLENGE_COMMON_TEXTS.startTitle(text.name),
    body: [text.objective(numbers), ...text.rules(numbers), deadline].join(' '),
  };
}
