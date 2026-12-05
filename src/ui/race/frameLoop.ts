/**
 * Laço de desenho da transmissão (Fase 9, regra 12): decide QUANDO redesenhar, para a corrida não
 * gastar bateria com imagem repetida. Sem React e sem navegador: quem entrega os quadros (o "host")
 * vem de fora, então o laço roda igual nos testes, com relógio falso (`tests/frameLoop.test.ts`).
 *
 * São quatro regras:
 *
 * 1. Teto. Com a imagem mudando, no máximo `maxFps` desenhos por segundo, seja a tela de 50, 60, 90
 *    ou 120 Hz. A conta é um acumulador: cada desenho consome um intervalo inteiro e a sobra fica
 *    para o seguinte, então a média bate com o teto mesmo quando o quadro da tela não divide o
 *    intervalo (comparar "passou 33 ms?" a cada quadro de 16,7 ms daria 20 por segundo, não 30).
 * 2. Estado sujo. Só há desenho se alguma coisa mudou: `needsFrame()` diz que a imagem está andando
 *    (o tempo da corrida avançou) e `invalidate()` avisa de uma mudança de fora (uma imagem que
 *    carregou, outra câmera, outro tamanho). Depois da última mudança o laço ainda desenha, para a
 *    câmera e os carros terminarem de assentar: até o desenho dizer que a imagem ficou em repouso
 *    ou, no máximo, por `settleMs`. Então dorme: não pede mais quadro nenhum ao aparelho até a
 *    próxima mudança.
 * 3. Página oculta não desenha. Na volta sai um desenho só, marcado como retomada.
 * 4. Retomada sem salto. O desenho que não continua o anterior (o laço dormia, a página estava
 *    oculta) recebe `resumed = true`: quem desenha não deve usar "o tempo desde o último quadro",
 *    que nessa hora são segundos, senão a câmera e os carros dão um pulo.
 *
 * Os números (teto, janela de assentamento) vêm de BROADCAST_RENDER, em `src/config/balance.ts`.
 */

/** Quem entrega os quadros: no jogo, o navegador (`browserFrameHost`); nos testes, um relógio falso. */
export interface FrameHost {
  /** Pede um retorno no próximo quadro da tela; devolve o identificador para cancelar. */
  request(callback: (now: number) => void): number;
  cancel(handle: number): void;
  /** O relógio do host, em milissegundos, na mesma escala do `now` entregue aos quadros. */
  now(): number;
}

export interface FrameLoopOptions {
  host: FrameHost;
  /** Teto de desenhos por segundo com a imagem mudando. Infinito (ou zero): sem teto, um por quadro da tela. */
  maxFps: number;
  /** Desenhos por segundo com a imagem parada (animações de ambiente). Zero: parada, não desenha. */
  ambientFps: number;
  /** Depois da última mudança, o laço ainda desenha por, no máximo, este tempo, em milissegundos. */
  settleMs: number;
  /** A imagem mudou sozinha desde o último desenho? Consultada uma vez por quadro, antes de desenhar. */
  needsFrame(): boolean;
  /**
   * Desenha. `resumed`: este desenho não continua o anterior (ver a regra 4, no topo). Devolve true
   * se a imagem ficou em repouso (nada mais a caminho do destino): o laço pode dormir já, sem
   * esperar o fim da janela de assentamento. Quem não sabe dizer devolve false.
   */
  draw(now: number, resumed: boolean): boolean;
}

export interface FrameLoop {
  /** Começa a desenhar (o primeiro desenho sai no próximo quadro). */
  start(): void;
  /** Para de vez e cancela o quadro pedido. */
  stop(): void;
  /**
   * Alguma coisa que a imagem mostra mudou: sai um desenho no próximo quadro que o teto permitir.
   * Com `settle`, abre também a janela de assentamento (a mudança põe a câmera ou os carros em
   * movimento: outra câmera, outro carro em foco, outro tamanho).
   */
  invalidate(settle?: boolean): void;
  /** Desenha agora, sem esperar o quadro (o canvas acabou de ser limpo por uma mudança de tamanho). */
  drawNow(): void;
  /** Página à vista ou oculta. Oculta, o laço não pede quadros; na volta, sai um desenho. */
  setVisible(visible: boolean): void;
  /** Quantos desenhos o laço já fez. */
  drawn(): number;
  /** Há um quadro pedido ao host? Falso: o laço dorme e o aparelho não é acordado por ele. */
  pending(): boolean;
}

/**
 * Folga do teto, em fração do intervalo. O instante dos quadros oscila um pouco: sem folga, um
 * quadro que chega 0,1 ms "cedo" seria pulado e o ritmo cairia pela metade. A folga não aumenta a
 * média (cada desenho consome um intervalo inteiro do acumulador).
 */
const CAP_TOLERANCE = 0.1;

export function createFrameLoop(options: FrameLoopOptions): FrameLoop {
  const { host, needsFrame, draw, settleMs } = options;
  const interval = options.maxFps > 0 && Number.isFinite(options.maxFps) ? 1000 / options.maxFps : 0;
  const ambientInterval = options.ambientFps > 0 ? 1000 / options.ambientFps : Number.POSITIVE_INFINITY;

  let started = false;
  let visible = true;
  let handle: number | null = null;
  /** O quadro em curso foi pedido pelo anterior (o laço não dormiu entre os dois). */
  let chained = false;
  let dirty = false;
  let settleUntil = Number.NEGATIVE_INFINITY;
  /** Começo do intervalo do teto em curso (o acumulador). */
  let slot = Number.NEGATIVE_INFINITY;
  let lastDraw = Number.NEGATIVE_INFINITY;
  let count = 0;

  const paint = (now: number, resumed: boolean) => {
    dirty = false;
    lastDraw = now;
    count += 1;
    // Em repouso, a janela de assentamento fecha: se nada mais mudar, o próximo quadro já não desenha.
    if (draw(now, resumed)) settleUntil = Number.NEGATIVE_INFINITY;
  };

  /** O teto deixa desenhar neste quadro? Se deixa, consome um intervalo do acumulador. */
  const capAllows = (now: number): boolean => {
    const elapsed = now - slot;
    if (elapsed < interval * (1 - CAP_TOLERANCE)) return false;
    // Atrasou mais de um intervalo inteiro (o laço dormia, o aparelho engasgou): recomeça daqui,
    // sem tentar recuperar os desenhos perdidos.
    slot = elapsed >= 2 * interval ? now : slot + interval;
    return true;
  };

  const onFrame = (now: number) => {
    handle = null;
    const resumed = !chained;
    chained = false;
    if (!started || !visible) return;
    const active = needsFrame();
    if (active) settleUntil = now + settleMs;
    const moving = active || now < settleUntil;
    // Parada, só os quadros de ambiente (se houver): meio milissegundo de folga para o quadro que chega um fio cedo.
    const due = moving || dirty ? capAllows(now) : now - lastDraw >= ambientInterval - 0.5;
    // O próximo quadro é pedido antes de desenhar: se um desenho falhar, o laço não morre com ele.
    if (moving || (dirty && !due) || options.ambientFps > 0) {
      chained = true;
      handle = host.request(onFrame);
    }
    if (due) paint(now, resumed);
    // O próprio desenho pode ter posto a imagem em movimento (o relógio da corrida, que acordou com
    // a resposta do jogador e voltou a andar): nesse caso o laço segue, em vez de dormir.
    if (handle === null && started && visible && needsFrame()) {
      chained = true;
      handle = host.request(onFrame);
    }
  };

  const wake = () => {
    if (handle === null && started && visible) handle = host.request(onFrame);
  };

  return {
    start() {
      if (started) return;
      started = true;
      dirty = true;
      slot = Number.NEGATIVE_INFINITY;
      wake();
    },
    stop() {
      started = false;
      chained = false;
      if (handle !== null) host.cancel(handle);
      handle = null;
    },
    invalidate(settle = false) {
      dirty = true;
      if (settle) settleUntil = host.now() + settleMs;
      wake();
    },
    drawNow() {
      if (!started || !visible) {
        dirty = true;
        return;
      }
      const now = host.now();
      // Dormindo (sem quadro pedido), este desenho não continua o anterior.
      const resumed = handle === null;
      slot = now;
      paint(now, resumed);
    },
    setVisible(value) {
      if (value === visible) return;
      visible = value;
      if (!value) {
        chained = false;
        if (handle !== null) host.cancel(handle);
        handle = null;
        return;
      }
      // De volta: um desenho na hora (o sistema pode ter descartado a imagem do canvas) e a janela de
      // assentamento de novo, para terminar o que a saída interrompeu. O acumulador recomeça.
      dirty = true;
      slot = Number.NEGATIVE_INFINITY;
      if (started) settleUntil = host.now() + settleMs;
      wake();
    },
    drawn: () => count,
    pending: () => handle !== null,
  };
}

/** Os quadros do navegador. */
export const browserFrameHost: FrameHost = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
  now: () => performance.now(),
};

/**
 * Liga o laço à visibilidade da página: com o jogo em segundo plano (outra aba, tela apagada,
 * aplicativo minimizado) ele para de pedir quadros. Devolve a função que desfaz a ligação.
 */
export function followPageVisibility(loop: Pick<FrameLoop, 'setVisible'>): () => void {
  const sync = () => loop.setVisible(document.visibilityState !== 'hidden');
  document.addEventListener('visibilitychange', sync);
  sync();
  return () => document.removeEventListener('visibilitychange', sync);
}

/** O que mudou entre dois retratos do que a tela mostra: nada, um desenho basta, ou a cena vai se mexer. */
export type InputChange = 'none' | 'frame' | 'settle';

/**
 * Compara, campo a campo (por identidade), o que a tela mostrava com o que ela deve mostrar agora.
 * Os campos de `instant` mudam a imagem de uma vez, sem pôr nada em movimento (as luzes de largada):
 * se só eles mudaram, um desenho basta. Qualquer outro campo abre a janela de assentamento.
 */
export function inputChange<T extends object>(previous: T | null, next: T, instant: readonly (keyof T)[] = []): InputChange {
  if (previous === null) return 'settle';
  let change: InputChange = 'none';
  for (const key of Object.keys(next) as (keyof T)[]) {
    if (Object.is(previous[key], next[key])) continue;
    if (!instant.includes(key)) return 'settle';
    change = 'frame';
  }
  return change;
}
