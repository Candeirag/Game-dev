/**
 * Ritmo da transmissão: as contas puras do relógio da corrida na tela, sem React nem navegador.
 *
 * Os números estão em ROUND_PACING (`src/config/balance.ts`). O gancho da transmissão
 * (`useRacePlayback`) usa estas contas para andar a imagem; os testes (`tests/pacing.test.ts`) e o
 * simulador (`npm run sim`) usam as mesmas para saber quanto tempo de relógio uma corrida leva.
 *
 * A corrida roda sozinha e só para nos lances decisivos, então ela inteira tem de caber em poucos
 * minutos: em 1×, as voltas somam no máximo RACE_SECONDS na tela. Corridas curtas não esticam além
 * do ritmo natural da pista, e nenhuma volta dura menos que MIN_LAP_SECONDS. As velocidades 2×, 4× e
 * 8× dividem esse tempo.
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
 * limite) nem bandeira vermelha. É a conta do critério "uma corrida leva menos de 4 minutos".
 */
export function raceScreenSeconds(circuitLength: number, totalLaps: number, speed = 1): number {
  const lights = LIGHTS_SECONDS / Math.sqrt(speed);
  return lights + (totalLaps * (1 + TAIL / totalLaps) * lapSecondsFor(circuitLength, totalLaps)) / speed;
}
