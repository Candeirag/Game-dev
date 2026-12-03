/**
 * Apresentação da corrida, quadro a quadro: a formação dos carros na pista.
 *
 * A linha do tempo diz onde cada carro está ao longo da volta; a cena decide o
 * lado da pista e um pequeno recuo para dois carros não se sobreporem. Estes
 * testes reproduzem corridas a 60 quadros por segundo e conferem que o
 * resultado na tela é contínuo e cabe na pista.
 */
import { describe, expect, it } from 'vitest';
import type { CategoryId, Driver, Team } from '@/domain/schemas';
import { getTrack } from '@/data/tracks';
import { vehicleFor } from '@/data/vehicles';
import { createSceneMemory, driverCode, placeCars, stepCamera } from '@/ui/race/raceScene';
import { lapSecondsFor } from '@/ui/race/pacing';
import {
  CIRCUIT,
  buildCategoryField,
  buildRaceTimeline,
  circuitForRace,
  createRaceSim,
  getCategory,
  isRaceFinished,
  lapInfoAt,
  standingsAt,
  stepRaceLap,
  type RaceContext,
  type RaceSimState,
} from './engineApi';

function fieldRace(categoryId: CategoryId, trackId: string, seed: number, wetness = 0) {
  const category = getCategory(categoryId);
  const field = buildCategoryField(categoryId, seed, 1);
  const starters = field.drivers.filter((d) => d.role !== 'reserve');
  const ctx: RaceContext = {
    track: getTrack(trackId),
    category,
    drivers: Object.fromEntries(starters.map((d): [string, Driver] => [d.id, d])),
    teams: Object.fromEntries(field.teams.map((t): [string, Team] => [t.id, t])),
  };
  const grid = starters.map((d) => ({ driverId: d.id, teamId: d.teamId ?? '', modifiers: { setupScore: 0.6, qualifyingBonus: 0, tyreWearFactor: 1 } }));
  const weather = { condition: wetness >= 0.5 ? ('wet' as const) : ('dry' as const), wetness, trackTemp: 30 };
  const states: RaceSimState[] = [createRaceSim(grid, ctx, weather, seed, starters[0]!.id)];
  while (!isRaceFinished(states.at(-1)!)) states.push(stepRaceLap(states.at(-1)!, ctx, { mode: 'balanced', auto: true }));
  return { ctx, timeline: buildRaceTimeline(states, ctx)!, circuit: circuitForRace(ctx), final: states.at(-1)! };
}

interface FrameStats {
  frames: number;
  /** Maior deslocamento de um carro entre dois quadros, em unidades de mundo. */
  worstJump: number;
  /** Quadros × pares de carros na pista, e quantos deles estavam sobrepostos. */
  pairs: number;
  overlapping: number;
  /** Maior distância de um carro em disputa ao eixo da pista. */
  widest: number;
}

/** Duração de uma volta de referência na tela, em segundos, em 1× (o ritmo da transmissão). */
const lapSeconds = (race: ReturnType<typeof fieldRace>) => lapSecondsFor(race.timeline.circuitLength, race.timeline.totalLaps);

/**
 * Passo médio: quanto um carro anda de um quadro para o outro, em unidades de mundo, na velocidade
 * dada. É a régua dos saltos. Desde a Fase 4 a corrida inteira cabe em poucos minutos (na Fase 8,
 * em pouco mais de um), então o passo depende do número de voltas (um kart de 22 voltas anda 32
 * unidades por quadro em 1×; um carro do topo, em 55 voltas, 82) e um limite fixo em unidades
 * deixou de fazer sentido.
 */
const stride = (race: ReturnType<typeof fieldRace>, speed: number) => (race.circuit.length / (lapSeconds(race) * 60)) * speed;

/** Reproduz um trecho da corrida a 60 quadros por segundo, na velocidade dada. */
function play(race: ReturnType<typeof fieldRace>, from: number, to: number, speed: number): FrameStats {
  const { timeline, circuit } = race;
  const memory = createSceneMemory();
  const size = vehicleFor(timeline.categoryId);
  const dt = 1 / 60;
  const rate = (timeline.referenceLap / lapSeconds(race)) * speed;
  const restarts = timeline.suspensions.filter((s) => !s.final).map((s) => s.time);
  const stats: FrameStats = { frames: 0, worstJump: 0, pairs: 0, overlapping: 0, widest: 0 };
  let previous = new Map<string, { x: number; y: number }>();
  for (let t = from; t <= to; t += dt * rate) {
    const info = lapInfoAt(timeline, t);
    const placed = placeCars(standingsAt(timeline, circuit, t), circuit, memory, dt, info?.flag === 'sc' && t < info.end, size);
    const regrid = restarts.some((r) => r > t - dt * rate && r <= t);
    const positions = new Map<string, { x: number; y: number }>();
    for (const car of placed) {
      positions.set(car.row.driverId, { x: car.x, y: car.y });
      const before = previous.get(car.row.driverId);
      if (before && !regrid) stats.worstJump = Math.max(stats.worstJump, Math.hypot(car.x - before.x, car.y - before.y));
      if (car.row.state === 'racing' && !car.row.sample.inPitLane) stats.widest = Math.max(stats.widest, Math.abs(car.lateral));
    }
    const racing = placed.filter((c) => c.row.state === 'racing' && !c.row.sample.inPitLane);
    for (let i = 0; i < racing.length; i++) {
      for (let j = i + 1; j < racing.length; j++) {
        const a = racing[i]!;
        const b = racing[j]!;
        stats.pairs++;
        // Sobrepostos: menos de 70% de um carro de distância, na mesma faixa.
        const along = Math.abs(((((a.along - b.along) % 1) + 1.5) % 1) - 0.5) * circuit.length;
        if (along < size.length * 0.7 && Math.abs(a.lateral - b.lateral) < size.width * 0.6) stats.overlapping++;
      }
    }
    previous = positions;
    stats.frames++;
  }
  return stats;
}

describe('formação dos carros na pista', () => {
  it('largada e primeiras voltas de kart: sem saltos, sem sobreposição, todos dentro da pista', () => {
    const race = fieldRace('kart-regional', 'vale-do-sol', 11);
    const stats = play(race, 0, race.timeline.laps[2]!.end, 1);
    // Três voltas inteiras, a 60 quadros por segundo (2,95 s por volta numa corrida de 22).
    expect(stats.frames).toBeGreaterThan(3 * lapSeconds(race) * 60 * 0.95);
    // Sem saltos: nas retas o carro anda 1,4 passo médio por quadro; mais que 1,6 seria um pulo na tela.
    expect(stats.worstJump).toBeLessThan(stride(race, 1) * 1.6);
    expect(stats.widest).toBeLessThanOrEqual(CIRCUIT.TRACK_WIDTH / 2 - vehicleFor('kart-regional').width / 2);
    // Com 20 karts em 5 segundos de pista, a formação em duas filas quase elimina a sobreposição.
    expect(stats.overlapping / stats.pairs).toBeLessThan(0.004);
  });

  // Corrida molhada do topo, com safety car (de mais de uma volta) e bandeira vermelha com relargada.
  // A semente é procurada, a partir da 147 (a de antes): na Fase 8, com o grid e o peso do carro novos
  // no Grand Prix Mundial, a 147 deixou de ter o caso, e qualquer ajuste de corrida muda a semente.
  let wet: ReturnType<typeof fieldRace> | null = null;
  const wetRace = () => {
    for (let seed = 147; !wet && seed < 147 + 400; seed++) {
      const race = fieldRace('f1', 'suzuka', seed, 1);
      const { laps, suspensions } = race.timeline;
      const longSafetyCar = laps.some((l) => l.flag === 'sc' && laps[l.lap - 2]?.flag === 'sc');
      if (race.final.safetyCars > 0 && race.final.redFlags > 0 && suspensions.some((s) => !s.final) && longSafetyCar) wet = race;
    }
    if (!wet) throw new Error('Nenhuma corrida molhada com safety car e relargada nas sementes procuradas.');
    return wet;
  };

  it('F1 com chuva, safety car e relargada: a imagem continua contínua em 1× e em 8×', () => {
    const race = wetRace();
    expect(race.final.safetyCars).toBeGreaterThan(0);
    expect(race.final.redFlags).toBeGreaterThan(0);
    expect(race.timeline.suspensions.some((s) => !s.final)).toBe(true);
    const inside = CIRCUIT.TRACK_WIDTH / 2 - vehicleFor('f1').width / 2;
    // Largada e primeiras voltas, com o pelotão ainda junto.
    const opening = play(race, 0, race.timeline.laps[3]!.end, 1);
    expect(opening.worstJump).toBeLessThan(stride(race, 1) * 1.8);
    expect(opening.widest).toBeLessThanOrEqual(inside);
    expect(opening.overlapping / opening.pairs).toBeLessThan(0.006);
    // A corrida inteira em 1×: safety car, bandeiras vermelhas e relargadas.
    const slow = play(race, 0, race.timeline.endTime!, 1);
    // Pelo menos um quadro a cada 1/60 s do tempo de tela de todas as voltas (as de safety car duram mais).
    expect(slow.frames).toBeGreaterThan(race.timeline.totalLaps * lapSeconds(race) * 60 * 0.95);
    expect(slow.worstJump).toBeLessThan(stride(race, 1) * 1.8);
    expect(slow.widest).toBeLessThanOrEqual(inside);
    // Em 8× cada quadro avança oito vezes mais; o limite de deslocamento cresce na mesma proporção.
    const fast = play(race, 0, race.timeline.endTime!, 8);
    expect(fast.frames).toBeGreaterThan((race.timeline.totalLaps * lapSeconds(race) * 60 * 0.95) / 8);
    expect(fast.worstJump).toBeLessThan(stride(race, 8) * 1.8);
    expect(fast.widest).toBeLessThanOrEqual(inside);
  });

  it('atrás do safety car os carros ficam em fila única', () => {
    const race = wetRace();
    const sc = race.timeline.laps.find((l) => l.flag === 'sc' && race.timeline.laps[l.lap - 2]?.flag === 'sc');
    expect(sc).toBeDefined();
    const memory = createSceneMemory();
    const t = sc!.start + (sc!.end - sc!.start) * 0.6;
    let placed = placeCars(standingsAt(race.timeline, race.circuit, t), race.circuit, memory, 1 / 60, true, vehicleFor('f1'));
    for (let i = 0; i < 120; i++) placed = placeCars(standingsAt(race.timeline, race.circuit, t), race.circuit, memory, 1 / 60, true, vehicleFor('f1'));
    // Fila na ordem em que os carros estão na pista, a partir do líder (um retardatário pode estar no meio dela).
    const onTrack = placed.filter((c) => c.row.state === 'racing' && !c.row.sample.inPitLane);
    const leader = onTrack.find((c) => c.row.position === Math.min(...onTrack.map((o) => o.row.position)))!;
    const behindLeader = (c: (typeof onTrack)[number]) => (((leader.along - c.along) % 1) + 1) % 1;
    const queue = [...onTrack].sort((a, b) => behindLeader(a) - behindLeader(b));
    expect(queue.length).toBeGreaterThan(10);
    for (let i = 1; i < queue.length; i++) {
      const gap = (behindLeader(queue[i]!) - behindLeader(queue[i - 1]!)) * race.circuit.length;
      // Um carro atrás do outro, nunca lado a lado.
      expect(gap, `fila ${i}`).toBeGreaterThanOrEqual(vehicleFor('f1').length * 1.02);
      expect(Math.abs(queue[i]!.lateral - queue[i - 1]!.lateral), `fila ${i}`).toBeLessThan(vehicleFor('f1').width);
    }
  });

  // No ritmo da transmissão a rampa de saída dos boxes (38 unidades) passa em menos de um quadro (o
  // carro anda 82 por quadro em 1×): o último quadro "no pit lane" pega o carro ainda longe do eixo.
  // A cena o traz para a borda da pista antes de seguir para a linha de corrida, em vez de desenhá-lo
  // fora do asfalto por vários quadros. Corrida seca com paradas em bandeira verde.
  it('saindo dos boxes no ritmo da transmissão, o carro volta à pista sem ser desenhado fora do asfalto', () => {
    const race = fieldRace('f1', 'suzuka', 3);
    expect(race.final.cars.some((c) => c.pitStops > 0)).toBe(true);
    const inside = CIRCUIT.TRACK_WIDTH / 2 - vehicleFor('f1').width / 2;
    for (const speed of [1, 8]) expect(play(race, 0, race.timeline.endTime!, speed).widest, `${speed}×`).toBeLessThanOrEqual(inside + 1e-9);
  });

  // Com a corrida inteira em pouco mais de um minuto (Fase 8), o carro anda na tela bem mais do que
  // o deslizamento da câmera alcança: sem limite, ela ficava para trás e o carro saía do quadro.
  it('a câmera que acompanha um carro desliza, mas nunca o deixa sair da parte central da tela', () => {
    /** Tela deitada de celular: o desenho da pista ocupa perto de 490 × 250 pixels. */
    const view = { still: false, follow: true, shortSide: 250 };
    for (const [categoryId, trackId] of [
      ['kart-regional', 'vale-do-sol'],
      ['f1', 'suzuka'],
    ] as const) {
      const race = fieldRace(categoryId, trackId, 11);
      const { timeline, circuit } = race;
      const focusId = race.final.cars[0]!.driverId;
      const size = vehicleFor(timeline.categoryId);
      const scale = 250 / (circuit.style === 'formula' ? 310 : 250);
      for (const speed of [1, 8]) {
        const memory = createSceneMemory();
        const dt = 1 / 60;
        const rate = (timeline.referenceLap / lapSeconds(race)) * speed;
        let camera: ReturnType<typeof stepCamera> | null = null;
        let worst = 0;
        let moved = 0;
        // Da terceira à sexta volta, em bandeira verde e com o pelotão já espalhado.
        for (let t = timeline.laps[2]!.start; t <= timeline.laps[5]!.end; t += dt * rate) {
          const placed = placeCars(standingsAt(timeline, circuit, t), circuit, memory, dt, false, size);
          const focus = placed.find((p) => p.row.driverId === focusId)!;
          const goal = { x: focus.x, y: focus.y, scale };
          const next = stepCamera(camera ?? goal, goal, dt, view);
          if (camera) moved = Math.max(moved, Math.hypot(next.x - camera.x, next.y - camera.y));
          camera = next;
          worst = Math.max(worst, Math.hypot(goal.x - camera.x, goal.y - camera.y) * camera.scale);
        }
        const where = `${categoryId}, ${speed}×`;
        // O carro fica a no máximo um quarto do lado menor da tela do centro: sempre no quadro.
        expect(worst, where).toBeLessThanOrEqual(view.shortSide * 0.25 + 1e-6);
        // E a câmera anda junto com ele, sem saltos maiores que os do próprio carro.
        expect(moved, where).toBeGreaterThan(0);
        expect(moved, where).toBeLessThan(stride(race, speed) * 1.8);
      }
    }
    // Devagar (o ritmo natural de uma volta de kart), o limite não entra: é só o deslizamento de sempre.
    const slow = stepCamera({ x: 0, y: 0, scale: 1 }, { x: 10, y: 0, scale: 1 }, 1 / 60, view);
    expect(slow.x).toBeCloseTo(10 * (1 - Math.exp(-5 / 60)), 9);
    expect(slow.y).toBe(0);
    // Longe demais, ela encosta no limite, na direção do carro.
    const far = stepCamera({ x: 0, y: 0, scale: 2 }, { x: 1000, y: 0, scale: 2 }, 1 / 60, view);
    expect(far.x).toBeCloseTo(1000 - (250 * 0.25) / 2, 9);
    // Câmera geral: sem limite. Menos movimento: vai direto ao destino, sem deslizar.
    expect(stepCamera({ x: 0, y: 0, scale: 1 }, { x: 1000, y: 0, scale: 1 }, 1 / 60, { ...view, follow: false }).x).toBeCloseTo(
      1000 * (1 - Math.exp(-5 / 60)),
      9,
    );
    expect(stepCamera({ x: 0, y: 0, scale: 1 }, { x: 1000, y: 40, scale: 2 }, 1 / 60, { ...view, still: true })).toEqual({ x: 1000, y: 40, scale: 2 });
  });

  it('a sigla do piloto usa só letras', () => {
    expect(driverCode('De Groot')).toBe('DEG');
    expect(driverCode("O'Brien")).toBe('OBR');
    expect(driverCode('Kjær')).toBe('KJÆ');
    expect(driverCode('Li')).toBe('LI');
  });
});
