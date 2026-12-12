/**
 * Ritmo da transmissão (Fase 4): "uma corrida jogada com lances leva menos de 4 minutos". Desde a
 * Fase 8 o relógio é acertado pela etapa inteira (de 2 a 4 minutos, com a corrida, os lances e os
 * cartões), e a corrida em 1× cabe em pouco mais de um minuto.
 *
 * A conta é a do relógio da transmissão (`src/ui/race/pacing.ts`, que o gancho `useRacePlayback`
 * usa, com os números de ROUND_PACING): as luzes de largada, todas as voltas no ritmo da tela e, por
 * cima, o tempo em que o desfecho de cada lance fica na tarja. O tempo que o jogador leva para
 * escolher não entra (não há limite: a corrida espera).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE_TARGETS, RACE_MOMENTS, ROUND_PACING } from '@/config/balance';
import { CATEGORIES } from '@/data/categories';
import { getTrack, raceLaps } from '@/data/tracks';
import { buildCircuit } from '@/engine';
import {
  LAP_SECONDS,
  LIGHTS_SECONDS,
  MIN_LAP_SECONDS,
  MOMENT_RESULT_SECONDS,
  type PlayedRound,
  RACE_SECONDS,
  SPEEDS,
  lapSecondsFor,
  playedRoundSeconds,
  raceScreenSeconds,
} from '@/ui/race/pacing';

/** O teto do critério de aceite: quatro minutos. */
const FOUR_MINUTES = 240;

/** Todas as corridas do jogo: cada pista do calendário de cada categoria. */
const RACES = CATEGORIES.flatMap((category) =>
  category.trackIds.map((trackId) => {
    const track = getTrack(trackId);
    return { category: category.id, track: trackId, length: buildCircuit(track, category.vehicle).length, laps: raceLaps(track, category) };
  }),
);

/** O ritmo natural da pista na tela: o de uma corrida de uma volta só, que nunca precisa encolher. */
const naturalLap = (length: number) => lapSecondsFor(length, 1);

/** A corrida inteira com o número máximo de lances, cada desfecho ficando o tempo todo na tarja. */
const playedSeconds = (length: number, laps: number, speed = 1) => raceScreenSeconds(length, laps, speed) + RACE_MOMENTS.MAX_PER_RACE * MOMENT_RESULT_SECONDS;

describe('ritmo da corrida na tela', () => {
  it('há corridas de todas as categorias na conta', () => {
    expect(new Set(RACES.map((r) => r.category)).size).toBe(CATEGORIES.length);
    for (const category of CATEGORIES) expect(category.trackIds.length).toBeGreaterThan(0);
    for (const race of RACES) {
      expect(race.length, `${race.category} em ${race.track}`).toBeGreaterThan(0);
      expect(race.laps, `${race.category} em ${race.track}`).toBeGreaterThanOrEqual(8);
    }
  });

  it('em 1×, toda corrida jogada com o máximo de lances leva menos de 4 minutos', () => {
    let longest = 0;
    let shortest = Number.POSITIVE_INFINITY;
    for (const race of RACES) {
      const seconds = playedSeconds(race.length, race.laps);
      expect(seconds, `${race.category} em ${race.track}: ${race.laps} voltas`).toBeLessThan(FOUR_MINUTES);
      longest = Math.max(longest, raceScreenSeconds(race.length, race.laps, 1));
      shortest = Math.min(shortest, raceScreenSeconds(race.length, race.laps, 1));
    }
    // Desde a Fase 8 a corrida deixa espaço para o resto da etapa: nenhuma passa de um minuto e meio
    // de tela, e nenhuma é um relâmpago de menos de um minuto.
    expect(longest).toBeLessThan(90);
    expect(shortest).toBeGreaterThan(60);
  });

  it('as voltas somadas cabem no tempo de corrida da tela', () => {
    for (const race of RACES) {
      const laps = race.laps * lapSecondsFor(race.length, race.laps);
      expect(laps, `${race.category} em ${race.track}`).toBeLessThanOrEqual(Math.max(RACE_SECONDS, race.laps * MIN_LAP_SECONDS) + 1e-9);
      // As luzes de largada e o rabicho depois da bandeirada somam poucos segundos às voltas.
      const extra = raceScreenSeconds(race.length, race.laps, 1) - laps;
      expect(extra, `${race.category} em ${race.track}`).toBeGreaterThan(0);
      expect(extra, `${race.category} em ${race.track}`).toBeLessThan(10);
    }
  });

  it('em 2× a corrida cai para perto da metade, e cada velocidade é mais curta que a anterior', () => {
    for (const race of RACES) {
      const normal = raceScreenSeconds(race.length, race.laps, 1);
      const double = raceScreenSeconds(race.length, race.laps, 2);
      expect(double / normal, `${race.category} em ${race.track}`).toBeGreaterThan(0.48);
      expect(double / normal, `${race.category} em ${race.track}`).toBeLessThan(0.55);
      let previous = Number.POSITIVE_INFINITY;
      for (const speed of SPEEDS) {
        const seconds = raceScreenSeconds(race.length, race.laps, speed);
        expect(seconds).toBeLessThan(previous);
        previous = seconds;
      }
      // Com lances, a mais rápida das velocidades ainda dá uma corrida de menos de um minuto.
      expect(playedSeconds(race.length, race.laps, SPEEDS[SPEEDS.length - 1])).toBeLessThan(60);
    }
  });

  it('nenhuma volta dura menos que o mínimo nem mais que o ritmo natural da pista', () => {
    for (const race of RACES) {
      const natural = naturalLap(race.length);
      expect(natural, `${race.category} em ${race.track}`).toBeGreaterThanOrEqual(LAP_SECONDS);
      expect(natural, `${race.category} em ${race.track}`).toBeLessThanOrEqual(ROUND_PACING.MAX_LAP_SECONDS);
      const seconds = lapSecondsFor(race.length, race.laps);
      expect(seconds, `${race.category} em ${race.track}`).toBeGreaterThanOrEqual(MIN_LAP_SECONDS);
      expect(seconds, `${race.category} em ${race.track}`).toBeLessThanOrEqual(natural);
    }
    // Fora do calendário: corridas longuíssimas param no mínimo; mais voltas nunca alongam a volta.
    for (const length of [600, 2500, 4200, 7000, 12_000]) {
      expect(lapSecondsFor(length, 500)).toBe(MIN_LAP_SECONDS);
      let previous = Number.POSITIVE_INFINITY;
      for (let laps = 1; laps <= 120; laps++) {
        const seconds = lapSecondsFor(length, laps);
        expect(seconds).toBeGreaterThanOrEqual(MIN_LAP_SECONDS);
        expect(seconds).toBeLessThanOrEqual(previous);
        previous = seconds;
      }
    }
  });

  it('corrida curta não estica: poucas voltas correm no ritmo natural, não espalhadas pelo tempo todo', () => {
    for (const race of RACES) {
      const natural = naturalLap(race.length);
      // Três voltas levam três voltas naturais (e não o tempo de corrida inteiro dividido por três).
      expect(lapSecondsFor(race.length, 3)).toBe(natural);
      expect(3 * lapSecondsFor(race.length, 3)).toBeLessThan(RACE_SECONDS);
      // Enquanto as voltas naturais cabem no tempo de corrida, a volta não muda de tamanho.
      const fits = Math.floor(RACE_SECONDS / natural);
      expect(lapSecondsFor(race.length, fits)).toBe(natural);
      // Passando disso, a volta encolhe para a corrida caber.
      expect(lapSecondsFor(race.length, fits + 2)).toBeLessThan(natural);
      expect(raceScreenSeconds(race.length, 3, 1)).toBeLessThan(raceScreenSeconds(race.length, race.laps, 1));
    }
  });
});

/**
 * Tempo de uma etapa jogada (Fase 8): os passos do fim de semana, a corrida na tela em 1×, a decisão
 * de cada lance e a leitura de cada cartão. É a conta que a seção 13 do simulador faz para cada etapa
 * disputada (a meta da fase: de 2 a 4 minutos).
 */
describe('tempo de uma etapa jogada', () => {
  const { STEPS } = ROUND_PACING;
  /** Um kartódromo de 3.000 unidades de traçado: o ritmo natural é o piso de LAP_SECONDS por volta. */
  const KART: PlayedRound = { circuitLength: 3000, plannedLaps: 26, lapsWatched: 26, sawFinish: true, pitStrategy: false, moments: 3, cards: 2 };

  it('a soma bate com a conta à mão num caso fixo (kart, 26 voltas, 3 lances e 2 cartões)', () => {
    // Passos: abrir 7 + treino 12 + classificação 10 + resultado 10 + mensagens e classificação 22 = 61 s.
    // Corrida: luzes 5 × 0,55 + 0,75 = 3,5 s; cada volta 65 ÷ 26 = 2,5 s; (26 + 0,05) × 2,5 = 65,125 s; ao todo 68,625 s.
    // Lances: 3 × 10 = 30 s. Cartões: 2 × 30 = 60 s. Total: 61 + 68,625 + 30 + 60 = 219,625 s (3 min 40 s).
    const time = playedRoundSeconds(KART);
    expect(time.steps).toBe(61);
    expect(time.race).toBeCloseTo(68.625, 9);
    expect(time.moments).toBe(30);
    expect(time.cards).toBe(60);
    expect(time.total).toBeCloseTo(219.625, 9);
    // Com parada nos boxes, entra a escolha da estratégia de pneus: mais 10 s nos passos, e só neles.
    const withPits = playedRoundSeconds({ ...KART, pitStrategy: true });
    expect(withPits.steps).toBe(71);
    expect(withPits.total).toBeCloseTo(229.625, 9);
    expect([withPits.race, withPits.moments, withPits.cards]).toEqual([time.race, time.moments, time.cards]);
  });

  it('é a soma dos passos da tabela, da corrida na tela, dos lances e dos cartões', () => {
    for (const round of [
      KART,
      { ...KART, moments: 0, cards: 0 },
      { ...KART, pitStrategy: true, moments: 4, cards: 3 },
      { circuitLength: 6500, plannedLaps: 55, lapsWatched: 55, sawFinish: true, pitStrategy: true, moments: 2, cards: 1 },
    ] satisfies PlayedRound[]) {
      const time = playedRoundSeconds(round);
      expect(time.steps).toBe(STEPS.OPEN + STEPS.PRACTICE + STEPS.QUALIFYING + (round.pitStrategy ? STEPS.STRATEGY : 0) + STEPS.RESULT + STEPS.WRAP_UP);
      // Corrida vista até o fim: é a mesma conta do critério "menos de 4 minutos".
      expect(time.race).toBe(raceScreenSeconds(round.circuitLength, round.plannedLaps, 1));
      expect(time.moments).toBe(round.moments * STEPS.MOMENT);
      expect(time.cards).toBe(round.cards * STEPS.CARD);
      expect(time.total).toBe(time.steps + time.race + time.moments + time.cards);
    }
    // O desfecho de um lance não soma tempo (a tarja dele aparece com a corrida andando): só a decisão conta.
    expect(playedRoundSeconds({ ...KART, moments: 4 }).total - playedRoundSeconds({ ...KART, moments: 3 }).total).toBeCloseTo(STEPS.MOMENT, 9);
    expect(playedRoundSeconds({ ...KART, cards: 3 }).total - playedRoundSeconds({ ...KART, cards: 2 }).total).toBeCloseTo(STEPS.CARD, 9);
  });

  it('bandeira vermelha encurta a corrida sem mudar a duração de cada volta', () => {
    // 15 das 26 voltas: as luzes, 15 voltas de 2,5 s e o rabicho de 5% de uma volta.
    const stopped = playedRoundSeconds({ ...KART, lapsWatched: 15 });
    expect(stopped.race).toBeCloseTo(LIGHTS_SECONDS + (15 + 0.05) * 2.5, 9);
    expect(stopped.race).toBe(raceScreenSeconds(3000, 26, 1, 15));
    expect(stopped.race).toBeLessThan(playedRoundSeconds(KART).race);
    // Sem dizer as voltas mostradas, a conta da corrida inteira é a de sempre.
    expect(raceScreenSeconds(3000, 26, 1, 26)).toBe(raceScreenSeconds(3000, 26, 1));
    expect(raceScreenSeconds(3000, 26, 2, 26)).toBe(raceScreenSeconds(3000, 26, 2));
    // Uma corrida sem volta nenhuma é só o procedimento de largada (e não um número quebrado).
    expect(raceScreenSeconds(3000, 26, 1, 0)).toBe(LIGHTS_SECONDS);
  });

  it('quem abandona assiste até a volta do abandono e pula para o resultado, sem o rabicho da imagem', () => {
    // Abandono na 4ª volta: as luzes e 4 voltas de 2,5 s.
    const retired = playedRoundSeconds({ ...KART, lapsWatched: 4, sawFinish: false, moments: 1 });
    expect(retired.race).toBeCloseTo(3.5 + 4 * 2.5, 9);
    expect(retired.total).toBeCloseTo(61 + 13.5 + 10 + 60, 9);
    // Abandonar na última volta dá quase a corrida inteira: falta só o rabicho.
    const late = playedRoundSeconds({ ...KART, sawFinish: false });
    expect(playedRoundSeconds(KART).race - late.race).toBeCloseTo(0.05 * 2.5, 9);
  });

  it('em toda pista de toda categoria, a etapa sem lance nem cartão já passa de dois minutos', () => {
    // A corrida em 1× mais os passos do fim de semana: é o piso de uma etapa jogada até o fim.
    for (const race of RACES) {
      const pitStrategy = CATEGORIES.find((category) => category.id === race.category)?.race.pitStops ?? false;
      const time = playedRoundSeconds({
        circuitLength: race.length,
        plannedLaps: race.laps,
        lapsWatched: race.laps,
        sawFinish: true,
        pitStrategy,
        moments: 0,
        cards: 0,
      });
      expect(Number.isFinite(time.total), `${race.category} em ${race.track}`).toBe(true);
      expect(time.total, `${race.category} em ${race.track}`).toBeGreaterThan(120);
    }
  });

  it('a meta da fase: em toda pista, a etapa vista até o fim cabe na faixa de 2 a 4 minutos, do caso mais leve ao mais carregado que a meta aceita', () => {
    const [from, to] = BALANCE_TARGETS.ROUND_TIME.SECONDS;
    const { MIN_PER_RACE, MAX_PER_RACE } = RACE_MOMENTS;
    const topCategory = CATEGORIES.reduce((top, category) => (category.tier > top.tier ? category : top));
    let over = 0;
    for (const race of RACES) {
      const where = `${race.category} em ${race.track}: ${race.laps} voltas`;
      const pitStrategy = CATEGORIES.find((category) => category.id === race.category)?.race.pitStops ?? false;
      const round = (moments: number, cards: number) =>
        playedRoundSeconds({ circuitLength: race.length, plannedLaps: race.laps, lapsWatched: race.laps, sawFinish: true, pitStrategy, moments, cards }).total;
      // O caso mais leve (o mínimo de lances e um cartão) e os mais comuns (um cartão, com três
      // lances ou com o máximo deles).
      expect(round(MIN_PER_RACE, 1), where).toBeGreaterThanOrEqual(from);
      expect(round(3, 1), where).toBeLessThanOrEqual(to);
      expect(round(MAX_PER_RACE, 1), where).toBeLessThanOrEqual(to);
      // O caso mais carregado que a meta aceita: o máximo de lances e dois cartões (as etapas com três
      // cartões, 7% delas, ficam de fora: a meta pede 80% das etapas na faixa, não todas). Só passam
      // as corridas que batem no piso de MIN_LAP_SECONDS: as mais longas do degrau mais alto.
      if (race.laps * MIN_LAP_SECONDS <= RACE_SECONDS) expect(round(MAX_PER_RACE, 2), where).toBeLessThanOrEqual(to);
      else {
        over++;
        expect(race.category, where).toBe(topCategory.id);
      }
    }
    expect(over).toBeLessThan(RACES.filter((race) => race.category === topCategory.id).length);
  });
});
