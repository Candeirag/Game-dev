/**
 * Laço de desenho da transmissão (Fase 9, regra 12): "a transmissão da corrida não redesenha a tela
 * sem necessidade". O laço (`src/ui/race/frameLoop.ts`) é puro; aqui quem entrega os quadros é um
 * relógio falso, que imita telas de 50, 60, 90, 120 e 144 Hz.
 *
 * O que está travado: o teto de desenhos por segundo é o mesmo em qualquer tela; imagem parada não é
 * desenhada nem deixa quadro pedido ao aparelho; uma mudança de fora rende um desenho só; página
 * oculta não desenha; e a volta (da página oculta ou do descanso) não entrega um salto de tempo a
 * quem desenha.
 */
import { describe, expect, it } from 'vitest';
import { BROADCAST_RENDER } from '@/config/balance';
import { type FrameHost, createFrameLoop, inputChange } from '@/ui/race/frameLoop';

/** Uma tela de `hz` quadros por segundo, com o relógio na mão do teste. `jitter` (ms) desalinha os quadros. */
function fakeScreen(hz: number, jitter = 0) {
  let clock = 0;
  let frames = 0;
  let nextHandle = 1;
  let requests = 0;
  const queue = new Map<number, (now: number) => void>();
  const host: FrameHost = {
    request(callback) {
      requests += 1;
      const handle = nextHandle++;
      queue.set(handle, callback);
      return handle;
    },
    cancel(handle) {
      queue.delete(handle);
    },
    now: () => clock,
  };
  /** Um quadro da tela: o relógio anda e quem pediu retorno recebe. */
  const frame = () => {
    frames += 1;
    // O instante oscila em volta do quadro certo, alternando para cedo e para tarde.
    clock = (frames * 1000) / hz + (frames % 2 === 0 ? jitter : -jitter);
    const callbacks = [...queue.values()];
    queue.clear();
    for (const callback of callbacks) callback(clock);
  };
  return {
    host,
    frame,
    /** Deixa passar `ms` de tela. */
    run(ms: number) {
      const until = clock + ms;
      while ((frames + 1) * (1000 / hz) <= until + 1e-6) frame();
    },
    /** O tempo passa sem a tela entregar quadro (página oculta: o navegador segura os quadros). */
    sleep(ms: number) {
      frames += Math.round((ms * hz) / 1000);
      clock = (frames * 1000) / hz;
    },
    now: () => clock,
    pending: () => queue.size,
    requests: () => requests,
  };
}

interface Drawn {
  now: number;
  resumed: boolean;
}

/** Um laço com os números do jogo, sobre uma tela falsa. `moving.value` diz se a imagem está andando. */
function setup(hz: number, overrides: { maxFps?: number; ambientFps?: number; settleMs?: number; jitter?: number } = {}) {
  const screen = fakeScreen(hz, overrides.jitter);
  const moving = { value: false };
  /** O que o desenho devolve: true = a imagem ficou em repouso (o laço pode dormir já). */
  const rest = { value: false };
  const draws: Drawn[] = [];
  const loop = createFrameLoop({
    host: screen.host,
    maxFps: overrides.maxFps ?? BROADCAST_RENDER.MAX_FPS,
    ambientFps: overrides.ambientFps ?? BROADCAST_RENDER.AMBIENT_FPS,
    settleMs: overrides.settleMs ?? BROADCAST_RENDER.SETTLE_SECONDS * 1000,
    needsFrame: () => moving.value,
    draw: (now, resumed) => {
      draws.push({ now, resumed });
      return rest.value;
    },
  });
  return { screen, moving, rest, draws, loop };
}

describe('teto de quadros', () => {
  it.each([50, 60, 90, 120, 144])('em tela de %i Hz, a corrida andando é desenhada no teto, nem mais nem menos', (hz) => {
    const { screen, moving, loop } = setup(hz);
    moving.value = true;
    loop.start();
    screen.run(1000);
    const before = loop.drawn();
    screen.run(10_000);
    const perSecond = (loop.drawn() - before) / 10;
    expect(perSecond).toBeGreaterThanOrEqual(BROADCAST_RENDER.MAX_FPS - 1);
    expect(perSecond).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 1);
  });

  it.each([50, 60, 120])('em tela de %i Hz com os quadros chegando um pouco cedo ou tarde, o ritmo não cai', (hz) => {
    const { screen, moving, loop } = setup(hz, { jitter: 0.4 });
    moving.value = true;
    loop.start();
    screen.run(10_000);
    expect(loop.drawn() / 10).toBeGreaterThanOrEqual(BROADCAST_RENDER.MAX_FPS - 1);
    expect(loop.drawn() / 10).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 1);
  });

  it('em tela de 60 Hz com teto de 30, desenha quadro sim, quadro não', () => {
    const { screen, moving, draws, loop } = setup(60, { maxFps: 30 });
    moving.value = true;
    loop.start();
    screen.run(1000);
    const gaps = draws.slice(1).map((d, i) => d.now - (draws[i]?.now ?? 0));
    for (const gap of gaps) expect(gap).toBeCloseTo(1000 / 30, 3);
  });

  it('o teto nunca passa do ritmo da tela', () => {
    const { screen, moving, loop } = setup(60, { maxFps: 240 });
    moving.value = true;
    loop.start();
    screen.run(2000);
    expect(loop.drawn()).toBeLessThanOrEqual(121);
    expect(loop.drawn()).toBeGreaterThanOrEqual(119);
  });

  it('sem teto (infinito), um desenho por quadro da tela', () => {
    const { screen, moving, loop } = setup(60, { maxFps: Number.POSITIVE_INFINITY, settleMs: 0 });
    moving.value = true;
    loop.start();
    screen.run(1000);
    expect(loop.drawn()).toBe(60);
  });

  it('depois de um engasgo do aparelho, não desenha em rajada para recuperar', () => {
    const { screen, moving, draws, loop } = setup(120);
    moving.value = true;
    loop.start();
    screen.run(500);
    screen.sleep(700);
    const before = loop.drawn();
    screen.run(100);
    // Em 100 ms cabem 3 desenhos no teto de 30; uma rajada de recuperação daria 12 (um por quadro).
    expect(loop.drawn() - before).toBeLessThanOrEqual(4);
    const last = draws.slice(-3).map((d) => d.now);
    expect((last[2] ?? 0) - (last[1] ?? 0)).toBeGreaterThan(1000 / BROADCAST_RENDER.MAX_FPS - 10);
  });
});

describe('imagem parada', () => {
  it('parada desde o começo: um desenho e mais nenhum, sem quadro pedido ao aparelho', () => {
    const { screen, loop } = setup(60);
    loop.start();
    screen.run(10_000);
    expect(loop.drawn()).toBe(1);
    expect(loop.pending()).toBe(false);
    expect(screen.pending()).toBe(0);
    // Dormindo, o laço não acorda o aparelho: nenhum pedido de quadro além do primeiro.
    expect(screen.requests()).toBe(1);
  });

  it('a corrida para: desenha até assentar e dorme', () => {
    const { screen, moving, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(3000);
    moving.value = false;
    const stopped = loop.drawn();
    const settle = BROADCAST_RENDER.SETTLE_SECONDS;
    screen.run(settle * 1000 + 500);
    const settling = loop.drawn() - stopped;
    // Durante a janela de assentamento o teto continua valendo.
    expect(settling).toBeGreaterThanOrEqual(BROADCAST_RENDER.MAX_FPS * settle - 2);
    expect(settling).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS * settle + 2);
    expect(loop.pending()).toBe(false);
    const asleep = loop.drawn();
    const requests = screen.requests();
    screen.run(30_000);
    expect(loop.drawn()).toBe(asleep);
    expect(screen.requests()).toBe(requests);
  });

  it('a corrida para com a imagem já em repouso: dorme na hora, sem esperar a janela', () => {
    const { screen, moving, rest, loop } = setup(60);
    moving.value = true;
    rest.value = true;
    loop.start();
    screen.run(3000);
    // Andando, o repouso da cena não segura o desenho: o tempo da corrida muda a imagem.
    expect(loop.drawn()).toBeGreaterThanOrEqual(3 * BROADCAST_RENDER.MAX_FPS - 2);
    moving.value = false;
    const stopped = loop.drawn();
    screen.run(1000);
    expect(loop.drawn() - stopped).toBeLessThanOrEqual(1);
    expect(loop.pending()).toBe(false);
  });

  it('uma mudança que põe a cena em movimento: desenha até o repouso e dorme', () => {
    const { screen, rest, loop } = setup(60);
    loop.start();
    screen.run(1000);
    loop.invalidate(true);
    screen.run(500);
    const during = loop.drawn();
    expect(during).toBeGreaterThanOrEqual(BROADCAST_RENDER.MAX_FPS / 2 - 1);
    rest.value = true;
    screen.run(1000);
    // O desenho que avisou o repouso foi o último.
    expect(loop.drawn() - during).toBe(1);
    expect(loop.pending()).toBe(false);
  });

  it('a corrida volta a andar com o laço dormindo: quem avisa é o invalidate, e o desenho segue no teto', () => {
    const { screen, moving, loop } = setup(60);
    loop.start();
    screen.run(5000);
    expect(loop.pending()).toBe(false);
    moving.value = true;
    loop.invalidate();
    const before = loop.drawn();
    screen.run(2000);
    expect(loop.drawn() - before).toBeGreaterThanOrEqual(2 * BROADCAST_RENDER.MAX_FPS - 2);
    expect(loop.drawn() - before).toBeLessThanOrEqual(2 * BROADCAST_RENDER.MAX_FPS + 2);
  });

  it('com quadros de ambiente (2 por segundo), a imagem parada é desenhada nesse ritmo', () => {
    const { screen, loop } = setup(60, { ambientFps: 2 });
    loop.start();
    screen.run(10_000);
    expect(loop.drawn()).toBeGreaterThanOrEqual(19);
    expect(loop.drawn()).toBeLessThanOrEqual(21);
  });
});

describe('invalidate', () => {
  it('uma mudança de fora rende exatamente um desenho', () => {
    const { screen, loop } = setup(60);
    loop.start();
    screen.run(1000);
    expect(loop.drawn()).toBe(1);
    loop.invalidate();
    screen.run(5000);
    expect(loop.drawn()).toBe(2);
    expect(loop.pending()).toBe(false);
  });

  it('várias mudanças antes do quadro seguinte rendem um desenho só', () => {
    const { screen, loop } = setup(60);
    loop.start();
    screen.run(1000);
    for (let i = 0; i < 20; i++) loop.invalidate();
    screen.run(1000);
    expect(loop.drawn()).toBe(2);
  });

  it('mudanças em rajada (uma por quadro da tela) respeitam o teto', () => {
    const { screen, loop } = setup(120);
    loop.start();
    screen.run(1000);
    const before = loop.drawn();
    for (let i = 0; i < 120; i++) {
      loop.invalidate();
      screen.frame();
    }
    expect(loop.drawn() - before).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 1);
    // E a última mudança não se perde: sai mais um desenho se o teto segurou o último quadro.
    screen.run(1000);
    expect(loop.pending()).toBe(false);
  });

  it('com assentamento, desenha no teto pela janela inteira e dorme', () => {
    const { screen, loop } = setup(60, { settleMs: 1000 });
    loop.start();
    screen.run(1000);
    loop.invalidate(true);
    screen.run(5000);
    expect(loop.drawn() - 1).toBeGreaterThanOrEqual(BROADCAST_RENDER.MAX_FPS - 2);
    expect(loop.drawn() - 1).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 2);
    expect(loop.pending()).toBe(false);
  });

  it('antes de começar e depois de parar, não desenha nem pede quadro', () => {
    const { screen, loop } = setup(60);
    loop.invalidate();
    loop.drawNow();
    screen.run(1000);
    expect(loop.drawn()).toBe(0);
    loop.start();
    screen.run(1000);
    loop.stop();
    loop.invalidate(true);
    loop.drawNow();
    screen.run(1000);
    expect(loop.drawn()).toBe(1);
    expect(screen.pending()).toBe(0);
  });
});

describe('drawNow (mudança de tamanho)', () => {
  it('desenha na hora, sem esperar o quadro', () => {
    const { screen, draws, loop } = setup(60);
    loop.start();
    screen.run(5000);
    loop.drawNow();
    expect(loop.drawn()).toBe(2);
    expect(draws[1]?.now).toBe(screen.now());
    // O laço dormia: o desenho não continua o anterior.
    expect(draws[1]?.resumed).toBe(true);
  });

  it('com a corrida andando, o desenho na hora continua o anterior e o teto segue valendo', () => {
    const { screen, moving, draws, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(1000);
    loop.drawNow();
    expect(draws.at(-1)?.resumed).toBe(false);
    const before = loop.drawn();
    screen.run(1000);
    expect(loop.drawn() - before).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 1);
  });
});

describe('página oculta', () => {
  it('oculta, não desenha nem deixa quadro pedido, mesmo com a corrida andando', () => {
    const { screen, moving, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(1000);
    loop.setVisible(false);
    expect(screen.pending()).toBe(0);
    const before = loop.drawn();
    const requests = screen.requests();
    // Mesmo que o aparelho continuasse entregando quadros e chegassem mudanças de fora.
    for (let i = 0; i < 300; i++) {
      loop.invalidate(true);
      screen.frame();
    }
    loop.drawNow();
    expect(loop.drawn()).toBe(before);
    expect(screen.requests()).toBe(requests);
  });

  it('de volta à vista, desenha de novo e marca a retomada, sem rajada', () => {
    const { screen, moving, draws, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(1000);
    loop.setVisible(false);
    screen.sleep(10_000);
    loop.setVisible(true);
    const before = loop.drawn();
    screen.frame();
    expect(loop.drawn()).toBe(before + 1);
    expect(draws.at(-1)?.resumed).toBe(true);
    screen.run(1000);
    // Um segundo depois da volta: o teto, e nenhum desenho a mais para "recuperar" os 10 s.
    expect(loop.drawn() - before).toBeLessThanOrEqual(BROADCAST_RENDER.MAX_FPS + 2);
    expect(draws.slice(before + 1).every((d) => !d.resumed)).toBe(true);
  });

  it('de volta à vista com a imagem parada: um desenho (a imagem pode ter sido descartada), assenta e dorme', () => {
    const { screen, loop } = setup(60);
    loop.start();
    screen.run(5000);
    loop.setVisible(false);
    screen.sleep(60_000);
    loop.setVisible(true);
    screen.frame();
    expect(loop.drawn()).toBe(2);
    screen.run(BROADCAST_RENDER.SETTLE_SECONDS * 1000 + 500);
    expect(loop.pending()).toBe(false);
    const asleep = loop.drawn();
    screen.run(10_000);
    expect(loop.drawn()).toBe(asleep);
  });

  it('avisar duas vezes a mesma visibilidade não muda nada', () => {
    const { screen, loop } = setup(60);
    loop.start();
    screen.run(5000);
    loop.setVisible(true);
    loop.setVisible(true);
    screen.run(5000);
    expect(loop.drawn()).toBe(1);
  });
});

describe('retomada sem salto', () => {
  it('o primeiro desenho é uma retomada; os seguintes, com a corrida andando, continuam o anterior', () => {
    const { screen, moving, draws, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(1000);
    expect(draws[0]?.resumed).toBe(true);
    expect(draws.slice(1).every((d) => !d.resumed)).toBe(true);
  });

  it('acordar do descanso marca a retomada: quem desenha não recebe os segundos parados como um quadro', () => {
    const { screen, moving, draws, loop } = setup(60);
    moving.value = true;
    loop.start();
    screen.run(1000);
    moving.value = false;
    screen.run(20_000);
    expect(loop.pending()).toBe(false);
    moving.value = true;
    loop.invalidate();
    const before = draws.length;
    screen.run(500);
    expect(draws[before]?.resumed).toBe(true);
    expect(draws.slice(before + 1).every((d) => !d.resumed)).toBe(true);
    // Entre desenhos encadeados, o intervalo nunca passa muito do teto.
    const chained = draws.slice(before);
    for (let i = 1; i < chained.length; i++) expect((chained[i]?.now ?? 0) - (chained[i - 1]?.now ?? 0)).toBeLessThan(2000 / BROADCAST_RENDER.MAX_FPS);
  });

  it('um desenho que falha não derruba o laço', () => {
    const screen = fakeScreen(60);
    let calls = 0;
    const loop = createFrameLoop({
      host: screen.host,
      maxFps: 30,
      ambientFps: 0,
      settleMs: 1000,
      needsFrame: () => true,
      draw: () => {
        calls += 1;
        if (calls === 3) throw new Error('falha de desenho');
        return false;
      },
    });
    loop.start();
    expect(() => screen.run(1000)).toThrow('falha de desenho');
    screen.run(1000);
    expect(calls).toBeGreaterThan(20);
  });
});

describe('o relógio da corrida (o laço sem teto, que dorme à espera do jogador)', () => {
  /** O relógio como o `useRacePlayback` o monta: anda a cada quadro e dorme enquanto `parked`. */
  function clock() {
    const screen = fakeScreen(60);
    const state = { parked: false, answered: true, ticks: [] as Drawn[] };
    const loop = createFrameLoop({
      host: screen.host,
      maxFps: Number.POSITIVE_INFINITY,
      ambientFps: 0,
      settleMs: 0,
      needsFrame: () => !state.parked,
      draw: (now, resumed) => {
        state.ticks.push({ now, resumed });
        // Cada passo descobre se o motor ainda espera a resposta do jogador.
        state.parked = !state.answered;
        return false;
      },
    });
    return { screen, state, loop };
  }

  it('tocando, anda a cada quadro da tela', () => {
    const { screen, state, loop } = clock();
    loop.start();
    screen.run(1000);
    expect(state.ticks.length).toBe(60);
  });

  it('à espera da resposta, dorme: nenhum passo e nenhum quadro pedido', () => {
    const { screen, state, loop } = clock();
    loop.start();
    screen.run(500);
    state.answered = false;
    screen.run(100);
    const ticks = state.ticks.length;
    const requests = screen.requests();
    screen.run(60_000);
    expect(state.ticks.length).toBe(ticks);
    expect(screen.requests()).toBe(requests);
    expect(loop.pending()).toBe(false);
  });

  it('a loja muda sem a resposta ter chegado: um passo só, e volta a dormir', () => {
    const { screen, state, loop } = clock();
    loop.start();
    state.answered = false;
    screen.run(500);
    const ticks = state.ticks.length;
    loop.invalidate();
    screen.run(5000);
    expect(state.ticks.length).toBe(ticks + 1);
    expect(loop.pending()).toBe(false);
  });

  it('a resposta chega: o relógio acorda marcado como retomada e volta a andar a cada quadro', () => {
    const { screen, state, loop } = clock();
    loop.start();
    state.answered = false;
    screen.run(500);
    screen.sleep(30_000);
    const ticks = state.ticks.length;
    state.answered = true;
    loop.invalidate();
    screen.run(1000);
    expect(state.ticks.length - ticks).toBeGreaterThanOrEqual(59);
    // O primeiro passo não recebe os 30 s de espera como se fossem um quadro.
    expect(state.ticks[ticks]?.resumed).toBe(true);
    expect(state.ticks.slice(ticks + 1).every((t) => !t.resumed)).toBe(true);
  });

  it('página oculta: o relógio para; na volta, retoma sem contar o tempo escondido', () => {
    const { screen, state, loop } = clock();
    loop.start();
    screen.run(500);
    loop.setVisible(false);
    const ticks = state.ticks.length;
    screen.sleep(120_000);
    expect(state.ticks.length).toBe(ticks);
    loop.setVisible(true);
    screen.run(500);
    expect(state.ticks[ticks]?.resumed).toBe(true);
    expect(state.ticks.length - ticks).toBeGreaterThanOrEqual(29);
  });
});

describe('o que mudou na tela (inputChange)', () => {
  const base = { camera: 'follow', focusId: 'a', lights: null as number | null, teams: {} };

  it('nada mudou: nenhum desenho', () => {
    expect(inputChange(base, { ...base })).toBe('none');
  });

  it('o primeiro retrato sempre desenha e assenta', () => {
    expect(inputChange(null, base)).toBe('settle');
  });

  it('só as luzes de largada mudaram: um desenho basta', () => {
    expect(inputChange(base, { ...base, lights: 3 }, ['lights'])).toBe('frame');
  });

  it('outra câmera ou outro carro em foco: a cena vai se mexer', () => {
    expect(inputChange(base, { ...base, camera: 'overview' }, ['lights'])).toBe('settle');
    expect(inputChange(base, { ...base, focusId: 'b', lights: 2 }, ['lights'])).toBe('settle');
  });

  it('compara por identidade: um objeto novo com o mesmo conteúdo conta como mudança', () => {
    expect(inputChange(base, { ...base, teams: {} })).toBe('settle');
  });
});

describe('os números da transmissão', () => {
  it('BROADCAST_RENDER tem valores que fazem sentido', () => {
    expect(BROADCAST_RENDER.MAX_FPS).toBeGreaterThanOrEqual(24);
    expect(BROADCAST_RENDER.MAX_FPS).toBeLessThanOrEqual(60);
    expect(BROADCAST_RENDER.AMBIENT_FPS).toBeGreaterThanOrEqual(0);
    expect(BROADCAST_RENDER.AMBIENT_FPS).toBeLessThan(BROADCAST_RENDER.MAX_FPS);
    expect(BROADCAST_RENDER.SETTLE_SECONDS).toBeGreaterThan(0);
    expect(BROADCAST_RENDER.SETTLE_SECONDS).toBeLessThanOrEqual(5);
    expect(BROADCAST_RENDER.MAX_PIXEL_RATIO).toBeGreaterThanOrEqual(1);
    // O relógio precisa de pelo menos 10 atualizações por segundo dos números para a corrida não parecer travada.
    expect(BROADCAST_RENDER.HUD_REFRESH_MS).toBeLessThanOrEqual(250);
  });
});
