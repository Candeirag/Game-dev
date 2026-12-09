/**
 * Desenho do circuito no canvas: gramado, áreas de escape, zebras, asfalto,
 * pit lane e boxes, linha de chegada, grid e setores.
 *
 * Tudo é vetor, montado uma vez por circuito (Path2D em unidades de mundo) e
 * redesenhado sob a transformação da câmera. Assim o zoom da câmera que acompanha
 * um carro continua nítido.
 *
 * Com a câmera parada (o circuito inteiro na tela), a pista não muda de um quadro
 * para o outro: ela é desenhada uma vez numa imagem do tamanho da tela (`trackLayer`)
 * e cada quadro só copia essa imagem (Fase 9, regra 12). A imagem é feita com os
 * mesmos vetores, na mesma escala, então fica igual à que seria desenhada direto.
 */
import { CIRCUIT, pitBoxAt, pitLateralAt, poseAt, textHash01, type Circuit } from '@/engine';
import grandstandUrl from '@/assets/race/scenery/grandstand.webp';
import treeUrl from '@/assets/race/scenery/tree.webp';

/**
 * Cenário em imagem (arquibancada e copa de árvore vistas de cima, geradas no Higgsfield).
 * Enquanto não carregam, ou se falharem, o cenário é desenhado em vetor.
 */
const scenery: { grandstand: HTMLImageElement | null; tree: HTMLImageElement | null; requested: boolean; version: number } = {
  grandstand: null,
  tree: null,
  requested: false,
  version: 0,
};
const sceneryListeners = new Set<() => void>();

export function loadScenery(): void {
  if (scenery.requested) return;
  scenery.requested = true;
  const load = (url: string, assign: (image: HTMLImageElement) => void) => {
    const image = new Image();
    image.onload = () => {
      assign(image);
      // A pista desenhada até aqui estava com o cenário em vetor: quem a guardou ou mostrou precisa refazer.
      scenery.version += 1;
      for (const listener of sceneryListeners) listener();
    };
    image.src = url;
  };
  load(grandstandUrl, (image) => (scenery.grandstand = image));
  load(treeUrl, (image) => (scenery.tree = image));
}

/**
 * Avisa quando uma imagem do cenário termina de carregar. A transmissão só redesenha quando algo
 * muda (Fase 9, regra 12): sem este aviso, a pista parada ficaria com o cenário em vetor.
 * Devolve a função que cancela o aviso.
 */
export function onSceneryLoaded(listener: () => void): () => void {
  sceneryListeners.add(listener);
  return () => {
    sceneryListeners.delete(listener);
  };
}

/** Medidas da arquibancada na pista (a proporção é a da imagem). */
const STAND = { length: 86, depth: 15.9 };

const COLORS = {
  grass: '#13231b',
  grassStripe: '#162a20',
  infield: 'rgba(120, 190, 150, 0.035)',
  shadow: 'rgba(0, 0, 0, 0.28)',
  gravel: '#8d7a55',
  tree: '#0c1912',
  canopy: '#15301f',
  canopyLight: '#1d4029',
  stand: '#262b36',
  seats: '#a92c24',
  runoff: '#232730',
  kerbWhite: '#e9edf2',
  kerbRed: '#d6362a',
  edge: '#c9d0da',
  asphalt: '#363b47',
  asphaltWet: '#232936',
  rubber: 'rgba(8, 9, 12, 0.2)',
  pit: '#2b303a',
  pitEdge: 'rgba(201, 208, 218, 0.55)',
  wall: '#8b95a5',
  building: '#0f131a',
  roof: '#1b212d',
  mark: 'rgba(240, 243, 247, 0.75)',
  sectors: ['#f6c343', '#60a5fa'],
  zone: 'rgba(52, 211, 153, 0.75)',
  barrier: '#8b95a5',
} as const;

export interface TrackArt {
  circuit: Circuit;
  centre: Path2D;
  kerbs: Path2D;
  gravel: Path2D;
  runoff: Path2D;
  racingLine: Path2D;
  pitLane: Path2D;
  pitWall: Path2D;
  building: Path2D;
  roof: Path2D;
  boxes: { path: Path2D; color: string }[];
  gridMarks: Path2D;
  sectorMarks: Path2D[];
  finish: { x: number; y: number; heading: number };
  /** Cenário: árvores (longe da pista) e arquibancadas na reta dos boxes. */
  trees: { x: number; y: number; r: number }[];
  stands: Path2D;
  seats: Path2D;
  /** Posição de cada arquibancada; `flip` vira a frente dela para a pista. */
  standPoses: { x: number; y: number; heading: number; flip: boolean }[];
  /** Tabuleiro de cada viaduto (o trecho que passa por cima). */
  decks: Path2D[];
  /** Bordas das zonas de ultrapassagem. */
  zones: Path2D;
}

/** Linha ao longo da pista, entre dois pontos da volta, com deslocamento lateral. */
function stretch(circuit: Circuit, from: number, to: number, lateral: number | ((s: number) => number)): Path2D {
  const path = new Path2D();
  const first = Math.floor(from * circuit.count);
  const last = Math.ceil(to * circuit.count);
  for (let k = first; k <= last; k++) {
    const s = k / circuit.count;
    const p = poseAt(circuit, s, typeof lateral === 'number' ? lateral : lateral(s));
    if (k === first) path.moveTo(p.x, p.y);
    else path.lineTo(p.x, p.y);
  }
  return path;
}

function append(target: Path2D, source: Path2D): void {
  target.addPath(source);
}

/** Retângulo alinhado à pista: centro em (s, lateral), comprimento ao longo da pista e largura através dela. */
function slab(circuit: Circuit, s: number, lateral: number, along: number, across: number): Path2D {
  const p = poseAt(circuit, s, lateral);
  const cos = Math.cos(p.heading);
  const sin = Math.sin(p.heading);
  const path = new Path2D();
  const corner = (a: number, b: number): [number, number] => [p.x + cos * a - sin * b, p.y + sin * a + cos * b];
  const points = [corner(-along / 2, -across / 2), corner(along / 2, -across / 2), corner(along / 2, across / 2), corner(-along / 2, across / 2)];
  points.forEach(([x, y], i) => {
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  path.closePath();
  return path;
}

/** Menor distância de um ponto ao eixo da pista. */
function distanceToTrack(circuit: Circuit, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < circuit.count; i += 3) best = Math.min(best, Math.hypot((circuit.x[i] ?? 0) - x, (circuit.y[i] ?? 0) - y));
  return best;
}

/** Árvores espalhadas pelo terreno, sempre no mesmo lugar para a mesma pista e longe do asfalto e dos boxes. */
function scatterTrees(circuit: Circuit): TrackArt['trees'] {
  const trees: TrackArt['trees'] = [];
  const pitReach = CIRCUIT.PIT_OFFSET + CIRCUIT.PIT_WIDTH / 2 + circuit.pit.building + 16;
  const pitFrom = poseAt(circuit, circuit.pit.entry, Math.sign(circuit.pit.offset) * pitReach * 0.5);
  const pitTo = poseAt(circuit, circuit.pit.exit, Math.sign(circuit.pit.offset) * pitReach * 0.5);
  const wanted = Math.round((46 * circuit.width * circuit.height) / (CIRCUIT.WORLD_WIDTH * CIRCUIT.WORLD_HEIGHT));
  for (let i = 0; i < wanted * 4 && trees.length < wanted; i++) {
    const x = -60 + textHash01(`tx|${circuit.trackId}|${i}`) * (circuit.width + 120);
    const y = -60 + textHash01(`ty|${circuit.trackId}|${i}`) * (circuit.height + 120);
    if (distanceToTrack(circuit, x, y) < 52) continue;
    // Faixa dos boxes: distância ao segmento entre a entrada e a saída do pit lane.
    const dx = pitTo.x - pitFrom.x;
    const dy = pitTo.y - pitFrom.y;
    const t = Math.min(1, Math.max(0, ((x - pitFrom.x) * dx + (y - pitFrom.y) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(pitFrom.x + dx * t - x, pitFrom.y + dy * t - y) < pitReach * 0.75) continue;
    trees.push({ x, y, r: 7 + textHash01(`tr|${circuit.trackId}|${i}`) * 8 });
  }
  return trees;
}

/** Prepara o desenho de um circuito. `boxColors` são as cores das equipes, na ordem dos boxes. */
export function buildTrackArt(circuit: Circuit, boxColors: readonly string[], gridSize: number): TrackArt {
  const half = CIRCUIT.TRACK_WIDTH / 2;
  const centre = stretch(circuit, 0, 1, 0);
  centre.closePath();

  const kerbs = new Path2D();
  const gravel = new Path2D();
  const runoff = new Path2D();
  for (const corner of circuit.corners) {
    if (corner.radius < 150) append(kerbs, stretch(circuit, corner.from, corner.to, 0));
    // Área de escape do lado de fora: brita nas curvas lentas, asfalto nas médias.
    const length = corner.to - corner.from;
    const outside = -corner.side * (half + 11);
    if (corner.radius < 62) append(gravel, stretch(circuit, corner.from + length * 0.3, corner.to + length * 0.25, outside));
    else if (corner.radius < 130) append(runoff, stretch(circuit, corner.from + length * 0.3, corner.to + length * 0.2, outside));
  }

  const pit = circuit.pit;
  const pitLane = stretch(circuit, pit.entry, 1 + pit.exit, (s) => pitLateralAt(circuit, s));
  const sign = Math.sign(pit.offset);
  const pitWall = stretch(circuit, pit.entryEnd, 1 + pit.exitStart, sign * (half + (CIRCUIT.PIT_OFFSET - half - CIRCUIT.PIT_WIDTH / 2) / 2));
  // O prédio acompanha o espaço disponível: fino (só a mureta dos boxes) onde o traçado real aperta.
  const depth = Math.max(4, pit.building - 8);
  const buildingCentre = pit.offset + sign * (CIRCUIT.PIT_WIDTH / 2 + 4 + depth / 2);
  const buildingLength = (pit.boxTo - pit.boxFrom) * circuit.length + 22;
  const buildingAt = (pit.boxFrom + pit.boxTo) / 2;
  const building = slab(circuit, buildingAt, buildingCentre, buildingLength, depth);
  const roof = slab(circuit, buildingAt, buildingCentre + sign * Math.min(2.5, depth / 6), buildingLength - 6, Math.max(1.5, depth - 9));
  const boxes = boxColors.map((color, i) => ({
    color,
    path: slab(
      circuit,
      pitBoxAt(circuit, i, boxColors.length),
      pit.offset + sign * (CIRCUIT.PIT_WIDTH / 2 + 2.6),
      Math.min(15, (buildingLength - 22) / Math.max(1, boxColors.length) - 2),
      3.2,
    ),
  }));

  // Posições do grid: um colchete na frente de cada carro, em duas filas alternadas.
  const gridMarks = new Path2D();
  for (let i = 0; i < gridSize; i++) {
    const s = -(i + 0.7) * circuit.gridSlot + (CIRCUIT.CAR_LENGTH / 2 + 1.5) / circuit.length;
    const lateral = gridLateral(i);
    const front = poseAt(circuit, s, lateral);
    const cos = Math.cos(front.heading);
    const sin = Math.sin(front.heading);
    const w = CIRCUIT.CAR_WIDTH / 2 + 1.2;
    gridMarks.moveTo(front.x - cos * 4 - sin * -w, front.y - sin * 4 + cos * -w);
    gridMarks.lineTo(front.x - sin * -w, front.y + cos * -w);
    gridMarks.lineTo(front.x - sin * w, front.y + cos * w);
    gridMarks.lineTo(front.x - cos * 4 - sin * w, front.y - sin * 4 + cos * w);
  }

  const sectorMarks = circuit.sectors.map((s) => {
    const path = new Path2D();
    const a = poseAt(circuit, s, -half);
    const b = poseAt(circuit, s, half);
    path.moveTo(a.x, a.y);
    path.lineTo(b.x, b.y);
    return path;
  });

  // Arquibancadas do lado de fora da reta dos boxes, onde houver espaço.
  const stands = new Path2D();
  const seats = new Path2D();
  const outer = -sign * (half + 21);
  const standPoses: TrackArt['standPoses'] = [];
  for (const at of [-(pit.exit * 0.2 + 0.03), pit.exit * 0.75]) {
    const centre = poseAt(circuit, at, outer);
    if (centre.x < 30 || centre.x > circuit.width - 30 || centre.y < 16 || centre.y > circuit.height - 16) continue;
    // Do lado de fora de uma curva o espaço some: só entra onde não encosta em outro trecho.
    if (distanceToTrack(circuit, centre.x, centre.y) < half + 10) continue;
    append(stands, slab(circuit, at, outer, STAND.length, STAND.depth));
    for (const row of [-4.2, 0, 4.2]) append(seats, slab(circuit, at, outer + row, STAND.length - 4, 2.4));
    // Na imagem, a frente da arquibancada (o corredor) fica embaixo; `outer` positivo é o lado direito da pista.
    standPoses.push({ x: centre.x, y: centre.y, heading: centre.heading, flip: outer > 0 });
  }

  const decks = circuit.bridges.map((bridge) => stretch(circuit, bridge.over[0], bridge.over[1], 0));
  const zones = new Path2D();
  for (const zone of circuit.zones) {
    append(zones, stretch(circuit, zone.from, zone.to, half - 2.2));
    append(zones, stretch(circuit, zone.from, zone.to, -(half - 2.2)));
  }

  return {
    circuit,
    decks,
    zones,
    trees: scatterTrees(circuit),
    stands,
    seats,
    standPoses,
    centre,
    kerbs,
    gravel,
    runoff,
    racingLine: (() => {
      const path = stretch(circuit, 0, 1, (s) => circuit.line[Math.round(s * circuit.count) % circuit.count] ?? 0);
      path.closePath();
      return path;
    })(),
    pitLane,
    pitWall,
    building,
    roof,
    boxes,
    gridMarks,
    sectorMarks,
    finish: poseAt(circuit, 0),
  };
}

/** Deslocamento lateral de cada posição do grid: filas alternadas, pole do lado de dentro. */
export function gridLateral(slot: number): number {
  return (slot % 2 === 0 ? 1 : -1) * (CIRCUIT.TRACK_WIDTH / 2 - CIRCUIT.CAR_WIDTH / 2 - 2.8);
}

// Um padrão por contexto: a pista é desenhada no canvas da tela e, com a câmera parada, no da imagem
// guardada. Com uma vaga só, os dois se alternando refariam o padrão a cada desenho.
const grassPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();

function grass(g: CanvasRenderingContext2D): CanvasPattern | string {
  const ready = grassPatterns.get(g);
  if (ready) return ready;
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const t = tile.getContext('2d');
  if (!t) return COLORS.grass;
  t.fillStyle = COLORS.grass;
  t.fillRect(0, 0, 64, 64);
  t.fillStyle = COLORS.grassStripe;
  t.fillRect(0, 0, 64, 32);
  const pattern = g.createPattern(tile, 'repeat');
  if (pattern) grassPatterns.set(g, pattern);
  return pattern ?? COLORS.grass;
}

function mix(a: string, b: string, t: number): string {
  const x = Number.parseInt(a.slice(1), 16);
  const y = Number.parseInt(b.slice(1), 16);
  const channel = (shift: number) => Math.round(((x >> shift) & 255) + (((y >> shift) & 255) - ((x >> shift) & 255)) * t);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

/**
 * Tabuleiros dos viadutos, desenhados por cima da pista (e dos carros que passam por baixo):
 * sombra, mureta, linha branca e asfalto.
 */
export function drawBridges(g: CanvasRenderingContext2D, art: TrackArt, wetness: number): void {
  if (art.decks.length === 0) return;
  const width = CIRCUIT.TRACK_WIDTH;
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  for (const deck of art.decks) {
    g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    g.lineWidth = width + 18;
    g.stroke(deck);
    g.strokeStyle = COLORS.barrier;
    g.lineWidth = width + 8;
    g.stroke(deck);
    g.strokeStyle = COLORS.edge;
    g.lineWidth = width + 2.2;
    g.stroke(deck);
    g.strokeStyle = wetness > 0 ? mix(COLORS.asphalt, COLORS.asphaltWet, Math.min(1, wetness * 1.2)) : COLORS.asphalt;
    g.lineWidth = width;
    g.stroke(deck);
  }
}

/** Desenha o circuito. O contexto já deve estar com a transformação da câmera (unidades de mundo). */
export function drawTrack(g: CanvasRenderingContext2D, art: TrackArt, wetness: number): void {
  const { circuit } = art;
  const width = CIRCUIT.TRACK_WIDTH;
  g.lineJoin = 'round';
  g.lineCap = 'butt';

  g.fillStyle = grass(g);
  g.fillRect(-1500, -1500, circuit.width + 3000, circuit.height + 3000);
  g.fillStyle = COLORS.infield;
  g.fill(art.centre);

  // Árvores: a copa em imagem, girada de forma diferente em cada uma; em vetor, se a imagem não estiver disponível.
  for (const [index, tree] of art.trees.entries()) {
    if (scenery.tree) {
      const size = tree.r * 2.7;
      g.save();
      g.translate(tree.x, tree.y);
      g.rotate(index * 2.4);
      g.globalAlpha = 0.92;
      g.drawImage(scenery.tree, -size / 2, -size / 2, size, size);
      g.restore();
      continue;
    }
    g.fillStyle = COLORS.tree;
    g.beginPath();
    g.arc(tree.x + 2, tree.y + 2.5, tree.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COLORS.canopy;
    g.beginPath();
    g.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    g.arc(tree.x + tree.r * 0.8, tree.y + tree.r * 0.5, tree.r * 0.7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COLORS.canopyLight;
    g.beginPath();
    g.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.3, tree.r * 0.5, 0, Math.PI * 2);
    g.fill();
  }

  // Arquibancadas.
  if (scenery.grandstand) {
    for (const stand of art.standPoses) {
      g.save();
      g.translate(stand.x, stand.y);
      g.rotate(stand.heading + (stand.flip ? Math.PI : 0));
      g.drawImage(scenery.grandstand, -STAND.length / 2, -STAND.depth / 2, STAND.length, STAND.depth);
      g.restore();
    }
  } else {
    g.fillStyle = COLORS.stand;
    g.fill(art.stands);
    g.fillStyle = COLORS.seats;
    g.fill(art.seats);
  }

  // Áreas de escape.
  g.lineCap = 'round';
  g.strokeStyle = COLORS.gravel;
  g.lineWidth = 17;
  g.stroke(art.gravel);
  g.strokeStyle = COLORS.runoff;
  g.lineWidth = 15;
  g.stroke(art.runoff);
  g.lineCap = 'butt';

  // Sombra suave em volta da pista.
  g.strokeStyle = COLORS.shadow;
  g.lineWidth = width + 20;
  g.stroke(art.centre);

  // Prédio dos boxes e pit lane.
  g.fillStyle = COLORS.building;
  g.fill(art.building);
  g.fillStyle = COLORS.roof;
  g.fill(art.roof);
  g.strokeStyle = COLORS.pitEdge;
  g.lineWidth = CIRCUIT.PIT_WIDTH + 1.6;
  g.stroke(art.pitLane);
  g.strokeStyle = COLORS.pit;
  g.lineWidth = CIRCUIT.PIT_WIDTH;
  g.stroke(art.pitLane);
  for (const box of art.boxes) {
    g.fillStyle = box.color;
    g.fill(box.path);
  }

  // Zebras: uma faixa larga listrada sob o asfalto; sobram as bordas de dentro e de fora da curva.
  g.strokeStyle = COLORS.kerbWhite;
  g.lineWidth = width + 10;
  g.stroke(art.kerbs);
  g.strokeStyle = COLORS.kerbRed;
  g.setLineDash([6, 6]);
  g.stroke(art.kerbs);
  g.setLineDash([]);

  // Linha branca da borda e asfalto.
  g.strokeStyle = COLORS.edge;
  g.lineWidth = width + 2.2;
  g.stroke(art.centre);
  g.strokeStyle = wetness > 0 ? mix(COLORS.asphalt, COLORS.asphaltWet, Math.min(1, wetness * 1.2)) : COLORS.asphalt;
  g.lineWidth = width;
  g.stroke(art.centre);

  // Borracha na linha de corrida (some com a pista molhada).
  if (wetness < 0.6) {
    g.strokeStyle = COLORS.rubber;
    g.globalAlpha = 1 - wetness / 0.6;
    g.lineWidth = 8;
    g.stroke(art.racingLine);
    g.globalAlpha = 1;
  }

  // Zonas de ultrapassagem: faixa verde tracejada junto às bordas das retas mais longas.
  g.strokeStyle = COLORS.zone;
  g.lineWidth = 1.4;
  g.setLineDash([9, 7]);
  g.stroke(art.zones);
  g.setLineDash([]);

  // Mureta dos boxes.
  g.strokeStyle = COLORS.wall;
  g.lineWidth = 1.6;
  g.stroke(art.pitWall);

  // Grid e setores.
  g.strokeStyle = COLORS.mark;
  g.lineWidth = 1.1;
  g.stroke(art.gridMarks);
  art.sectorMarks.forEach((path, i) => {
    g.strokeStyle = COLORS.sectors[i] ?? COLORS.mark;
    g.globalAlpha = 0.75;
    g.lineWidth = 1.6;
    g.stroke(path);
    g.globalAlpha = 1;
  });

  // Linha de chegada quadriculada.
  const { x, y, heading } = art.finish;
  g.save();
  g.translate(x, y);
  g.rotate(heading);
  const rows = 8;
  const cell = width / rows;
  for (let column = 0; column < 2; column++) {
    for (let row = 0; row < rows; row++) {
      g.fillStyle = (row + column) % 2 === 0 ? '#f2f4f7' : '#0c0e12';
      g.fillRect(-cell + column * cell, -width / 2 + row * cell, cell, cell);
    }
  }
  g.restore();
}

/** A pista já desenhada para uma câmera parada: uma imagem do tamanho do canvas, em pixels do aparelho. */
export interface TrackLayer {
  canvas: HTMLCanvasElement;
  /** Para que desenho de pista a imagem foi feita. */
  art: TrackArt;
  /** Tudo o mais de que a imagem depende (tamanho, escala do aparelho, câmera, pista molhada, cenário). */
  key: string;
}

/** O enquadramento de um quadro, para desenhar a pista fora do canvas da tela. */
export interface TrackView {
  /** A transformação com que o canvas da tela chega ao desenho (a densidade de pixels do aparelho). */
  base: DOMMatrix;
  /** Tamanho do canvas da tela, em pixels do aparelho. */
  pixelWidth: number;
  pixelHeight: number;
  /** Tamanho em pixels CSS, a rotação (tela em pé) e a câmera. */
  width: number;
  height: number;
  rotation: number;
  camera: { x: number; y: number; scale: number };
}

/**
 * A imagem da pista para uma câmera parada. Reaproveita `previous` enquanto nada do que ela mostra
 * mudou; senão desenha de novo (no mesmo canvas, se o tamanho for o mesmo). Devolve null se o
 * navegador não der um contexto: quem chama desenha a pista direto.
 */
export function trackLayer(previous: TrackLayer | null, art: TrackArt, wetness: number, view: TrackView): TrackLayer | null {
  const { base, pixelWidth, pixelHeight, width, height, rotation, camera } = view;
  const key = [pixelWidth, pixelHeight, base.a, base.d, width, height, rotation, camera.x, camera.y, camera.scale, wetness, scenery.version].join('|');
  if (previous && previous.art === art && previous.key === key) return previous;
  const canvas = previous?.canvas ?? document.createElement('canvas');
  // Atribuir o tamanho limpa o canvas, mesmo quando ele não muda.
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.setTransform(base);
  g.translate(width / 2, height / 2);
  g.rotate(rotation);
  g.scale(camera.scale, camera.scale);
  g.translate(-camera.x, -camera.y);
  drawTrack(g, art, wetness);
  return { canvas, art, key };
}
