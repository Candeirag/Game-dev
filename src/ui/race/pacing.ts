/**
 * Ritmo da transmissão e de uma etapa jogada: as contas puras do tempo de relógio, sem React nem
 * navegador.
 *
 * Os números estão em ROUND_PACING (`src/config/balance.ts`). O gancho da transmissão
 * (`useRacePlayback`) usa estas contas para andar a imagem; os testes (`tests/pacing.test.ts`) e o
 * simulador (`npm run sim`, seção 13) usam as mesmas para saber quanto tempo de relógio uma corrida e
 * uma etapa inteira levam (`playedRoundSeconds`).
 *
 * A corrida roda sozinha e só para nos lances decisivos, e é só uma parte da etapa (os passos do fim
 * de semana, os lances e os cartões tomam de dois a três minutos): em 1×, as voltas somam no máximo
 * RACE_SECONDS na tela, pouco mais de um minuto, para a etapa inteira caber na meta de 2 a 4 minutos
 * (`BALANCE_TARGETS.ROUND_TIME`). Corridas curtas não esticam além do ritmo natural da pista, e
 * nenhuma volta dura menos que MIN_LAP_SECONDS. As velocidades 2×, 4× e 8× dividem esse tempo.
 */
import { ROUND_PACING } from '@/config/balance';

export const LAP_SECONDS = ROUND_PACING.LAP_SECONDS;
export const RACE_SECONDS = ROUND_PACING.RACE_SECONDS;
export const MIN_LAP_SECONDS = ROUND_PACING.MIN_LAP_SECONDS;
export const SPEEDS = ROUND_PACING.SPEEDS;
/** Tempo de corrida que a imagem continua rodando depois que o último carro termina (fração da volta). */
export const TAIL = ROUND_PACING.TAIL;
/** Luzes de largada: quantas são, a duração de cada uma e a espera antes de apagarem, em segundos reais (em 1×). */
export const LIGHTS = ROUND_PACING.LIGHTS;
export const LIGHT_STEP = ROUND_PACING.LIGHT_STEP;
export const LIGHT_HOLD = ROUND_PACING.LIGHT_HOLD;
/** O procedimento de largada inteiro, da primeira luz acesa até todas apagarem, em segundos reais (em 1×). */
export const LIGHTS_SECONDS = LIGHTS * LIGHT_STEP + LIGHT_HOLD;
/** Quanto tempo o desfecho de um lance fica na tarja, em segundos reais (ver `RaceBroadcast`). */
export const MOMENT_RESULT_SECONDS = ROUND_PACING.MOMENT_RESULT_SECONDS;
/** Tempo que uma mensagem de rádio do engenheiro fica na faixa, em segundos reais. */
export const RADIO_SECONDS = ROUND_PACING.RADIO_SECONDS;

/**
 * Duração de uma volta na tela, em segundos reais (em 1×): o ritmo natural da pista (pelo comprimento
 * do traçado no desenho), encolhido para a corrida inteira caber em RACE_SECONDS e nunca abaixo de
 * MIN_LAP_SECONDS.
 */
export function lapSecondsFor(circuitLength: number, totalLaps: number): number {
  const natural = Math.min(ROUND_PACING.MAX_LAP_SECONDS, Math.max(LAP_SECONDS, circuitLength / ROUND_PACING.LENGTH_PER_SECOND));
  return Math.max(MIN_LAP_SECONDS, Math.min(natural, RACE_SECONDS / Math.max(1, totalLaps)));
}

/**
 * Tempo de tela de uma corrida inteira, em segundos reais: as luzes de largada mais todas as voltas
 * no ritmo da velocidade dada. Não conta o tempo que o jogador leva pensando em cada lance (não há
 * limite). É a conta do critério "uma corrida leva menos de 4 minutos".
 *
 * `shownLaps` são as voltas que a corrida teve de verdade, quando uma bandeira vermelha a encerrou
 * antes do previsto: a duração de cada volta continua sendo a das voltas previstas (`totalLaps`), que
 * é como o relógio da transmissão anda.
 */
export function raceScreenSeconds(circuitLength: number, totalLaps: number, speed = 1, shownLaps = totalLaps): number {
  const lights = LIGHTS_SECONDS / Math.sqrt(speed);
  if (shownLaps <= 0) return lights;
  return lights + (shownLaps * (1 + TAIL / shownLaps) * lapSecondsFor(circuitLength, totalLaps)) / speed;
}

/* ------------------------------------------------------------------ */
/* Uma etapa jogada (Fase 8)                                           */
/* ------------------------------------------------------------------ */

/** O que se sabe de uma etapa disputada para estimar o tempo de relógio que ela toma do jogador. */
export interface PlayedRound {
  /** Comprimento do traçado no desenho (`buildCircuit(...).length`). */
  circuitLength: number;
  /** Voltas previstas da corrida: é por elas que o relógio acerta a duração de cada volta na tela. */
  plannedLaps: number;
  /** Voltas a que o jogador assiste em 1×: as que a corrida teve ou, se ele abandonou, só até a volta do abandono. */
  lapsWatched: number;
  /** O jogador viu a corrida até o fim (false: abandonou, e dali pula para o resultado com "Simular até o fim"). */
  sawFinish: boolean;
  /** A categoria tem parada nos boxes: antes da largada, o jogador escolhe a estratégia de pneus. */
  pitStrategy: boolean;
  /** Lances decisivos que a corrida teve. */
  moments: number;
  /** Cartões de evento que apareceram depois da etapa. */
  cards: number;
}

/** O tempo de uma etapa jogada, em segundos de relógio, e as parcelas dele. */
export interface PlayedRoundSeconds {
  /** Passos fixos: abrir o fim de semana, treino, classificação, estratégia (se houver), resultado, mensagens e classificação. */
  steps: number;
  /** A corrida na tela, em 1×. */
  race: number;
  /** As decisões dos lances. */
  moments: number;
  /** Os cartões de evento. */
  cards: number;
  total: number;
}

/**
 * Quanto tempo de relógio uma etapa disputada toma de quem joga a corrida em 1× e responde a tudo: os
 * passos do fim de semana (ROUND_PACING.STEPS), a corrida na tela (`raceScreenSeconds`, com as voltas
 * que ela teve de verdade), a decisão de cada lance e a leitura de cada cartão que a etapa deixou.
 *
 * Quem abandona não fica vendo a corrida dos outros: assiste até a volta do abandono e pula para o
 * resultado (sem o rabicho da imagem depois da bandeirada). Não entram na conta as paradas raras da
 * transmissão (ordem de equipe, relargada depois de bandeira vermelha) nem as telas que o jogador
 * abre por conta própria; os cartões do começo da temporada são do fechamento do ano, não da etapa.
 */
export function playedRoundSeconds(round: PlayedRound): PlayedRoundSeconds {
  const { STEPS } = ROUND_PACING;
  const steps = STEPS.OPEN + STEPS.PRACTICE + STEPS.QUALIFYING + (round.pitStrategy ? STEPS.STRATEGY : 0) + STEPS.RESULT + STEPS.WRAP_UP;
  const race = round.sawFinish
    ? raceScreenSeconds(round.circuitLength, round.plannedLaps, 1, round.lapsWatched)
    : LIGHTS_SECONDS + round.lapsWatched * lapSecondsFor(round.circuitLength, round.plannedLaps);
  const moments = round.moments * STEPS.MOMENT;
  const cards = round.cards * STEPS.CARD;
  return { steps, race, moments, cards, total: steps + race + moments + cards };
}
