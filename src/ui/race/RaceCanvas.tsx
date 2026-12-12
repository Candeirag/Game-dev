import { memo, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { BROADCAST_RENDER } from '@/config/balance';
import type { Driver, Team } from '@/domain/schemas';
import { vehicleFor } from '@/data/vehicles';
import type { Circuit, RaceTimeline } from '@/engine';
import { currentTextScale } from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { cx } from '@/ui/kit';
import { browserFrameHost, createFrameLoop, followPageVisibility, inputChange, type FrameLoop } from './frameLoop';
import { loadCarSprites, onCarArtChange } from './liveries';
import { createSceneMemory, drawScene, type CameraMode, type SceneInput } from './raceScene';
import { buildTrackArt, loadScenery, onSceneryLoaded } from './trackPainter';

interface Props {
  timeline: RaceTimeline;
  circuit: Circuit;
  teams: Readonly<Record<string, Team>>;
  drivers: Readonly<Record<string, Driver>>;
  timeRef: MutableRefObject<number>;
  /**
   * Avisa quando o tempo da corrida muda (o relógio andou, ou a imagem saltou para outro instante).
   * É o que acorda o desenho: parado, o canvas não fica olhando o relógio. Ver `RacePlayback.onTimeChange`.
   */
  onTimeChange(listener: () => void): () => void;
  camera: CameraMode;
  focusId: string;
  mineIds: ReadonlySet<string>;
  lights: number | null;
  /** Menos movimento: a câmera não desliza nem dá zoom (ver SceneInput.still). */
  still?: boolean;
  onSelect(driverId: string): void;
  className?: string;
}

type SceneProps = Omit<SceneInput, 'time'>;

/** O que muda a imagem de uma vez, sem pôr a câmera nem os carros em movimento: um desenho basta. */
const INSTANT_INPUTS: readonly (keyof SceneProps)[] = ['lights'];

/**
 * Canvas da corrida: pista e carros, desenhados a partir do tempo da reprodução.
 *
 * O desenho só acontece quando a imagem muda (Fase 9, regra 12; o laço é o de `frameLoop.ts`, com os
 * números de BROADCAST_RENDER): com a corrida andando, no teto de quadros; parada (pausa, lance
 * aberto, grid), ela termina de assentar e o canvas dorme, sem pedir quadro nenhum ao aparelho, até
 * alguma coisa mudar: o tempo da corrida, o que este componente recebe, o tamanho, uma imagem ou
 * fonte que carregou, o capacete escolhido. Com a página oculta, não desenha.
 */
export const RaceCanvas = memo(function RaceCanvas({
  timeline,
  circuit,
  teams,
  drivers,
  timeRef,
  onTimeChange,
  camera,
  focusId,
  mineIds,
  lights,
  still = false,
  onSelect,
  className,
}: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const memory = useRef(createSceneMemory());
  const loop = useRef<FrameLoop | null>(null);

  // Cores das equipes na ordem dos boxes (a mesma ordem usada pela linha do tempo).
  const boxColors = useMemo(() => {
    const byBox = Object.values(timeline.cars).sort((a, b) => a.boxIndex - b.boxIndex);
    const colors: string[] = [];
    for (const car of byBox) colors[car.boxIndex] = teams[car.teamId]?.color ?? '#9aa3b2';
    return colors;
    // A ordem dos boxes é fixada na largada; por isso basta a referência de `cars` daquela corrida.
  }, [timeline.cars, teams]);
  const art = useMemo(() => buildTrackArt(circuit, boxColors, timeline.order.length), [circuit, boxColors, timeline.order.length]);

  // O laço de desenho lê sempre os dados mais recentes, sem ser recriado a cada atualização.
  // Os rótulos da pista seguem o tamanho de texto do jogo (o do aparelho vezes o de Ajustes).
  const textSize = useSettings().textSize;
  const scene: SceneProps = { timeline, circuit, art, teams, drivers, camera, focusId, mineIds, lights, still, textScale: currentTextScale(textSize) };
  const latest = useRef(scene);
  latest.current = scene;

  // Mudou o que a imagem mostra (outra câmera, outro carro em foco, as luzes, uma volta nova): o laço acorda.
  const shown = useRef<SceneProps | null>(null);
  useEffect(() => {
    const change = inputChange(shown.current, scene, INSTANT_INPUTS);
    shown.current = scene;
    if (change !== 'none') loop.current?.invalidate(change === 'settle');
  });

  const vehicle = vehicleFor(timeline.categoryId);
  useEffect(() => {
    void loadCarSprites(vehicle.categoryId);
    loadScenery();
  }, [vehicle.categoryId]);

  useEffect(() => {
    const element = canvas.current;
    const box = wrapper.current;
    const context = element?.getContext('2d');
    if (!element || !box || !context) return;
    let width = 0;
    let height = 0;
    let ratio = 1;
    /** O tamanho medido que ainda não foi aplicado ao canvas (ver `measure`). */
    let pendingSize: { width: number; height: number; ratio: number } | null = null;
    /** O tempo de corrida do último desenho: enquanto o relógio não sair dele, a imagem não mudou. */
    let drawnTime = Number.NaN;

    const frames = createFrameLoop({
      host: browserFrameHost,
      maxFps: BROADCAST_RENDER.MAX_FPS,
      ambientFps: BROADCAST_RENDER.AMBIENT_FPS,
      settleMs: BROADCAST_RENDER.SETTLE_SECONDS * 1000,
      needsFrame: () => timeRef.current !== drawnTime,
      draw: (now, resumed) => {
        // Depois de um descanso, o tempo parado não entra nas suavizações (a câmera e os carros não pulam).
        if (resumed) memory.current.lastFrame = 0;
        if (pendingSize) {
          ({ width, height, ratio } = pendingSize);
          pendingSize = null;
          element.width = Math.round(width * ratio);
          element.height = Math.round(height * ratio);
        }
        drawnTime = timeRef.current;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        drawScene(context, { ...latest.current, time: drawnTime }, memory.current, width, height, now);
        // Câmera e carros no lugar: com o tempo parado, a imagem não muda mais e o laço pode dormir.
        return !memory.current.settling;
      },
    });
    loop.current = frames;

    // Atribuir o tamanho limpa o canvas, mesmo quando ele não muda. Por isso o tamanho novo só é
    // anotado aqui, se mudou de verdade, e aplicado no próximo desenho, que redesenha na mesma hora:
    // a tela nunca mostra o canvas vazio (por um quadro, mostra a imagem antiga no espaço novo).
    const measure = () => {
      const rect = box.getBoundingClientRect();
      const next = {
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
        ratio: Math.min(BROADCAST_RENDER.MAX_PIXEL_RATIO, window.devicePixelRatio || 1),
      };
      const current = pendingSize ?? { width, height, ratio };
      if (next.width === current.width && next.height === current.height && next.ratio === current.ratio) return;
      pendingSize = next;
      // O enquadramento muda com o tamanho: a câmera ainda vai assentar no espaço novo.
      frames.invalidate(true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // A densidade de pixels muda sem o canvas mudar de tamanho (zoom do navegador, outra tela).
    window.addEventListener('resize', measure);

    // O que muda a imagem sem passar por este componente: o tempo da corrida, as imagens dos carros e
    // do cenário quando carregam, o capacete escolhido e as fontes dos rótulos.
    const redraw = () => frames.invalidate();
    const stopTime = onTimeChange(redraw);
    const stopCars = onCarArtChange(redraw);
    const stopScenery = onSceneryLoaded(redraw);
    // WebView antiga pode não ter a lista de fontes: sem ela, os rótulos só perdem este aviso.
    const fonts: FontFaceSet | undefined = document.fonts;
    fonts?.addEventListener('loadingdone', redraw);
    const stopVisibility = followPageVisibility(frames);
    frames.start();
    return () => {
      frames.stop();
      loop.current = null;
      observer.disconnect();
      window.removeEventListener('resize', measure);
      stopTime();
      stopCars();
      stopScenery();
      fonts?.removeEventListener('loadingdone', redraw);
      stopVisibility();
    };
  }, [timeRef, onTimeChange]);

  // Nova corrida: a câmera e as suavizações recomeçam.
  // biome-ignore lint/correctness/useExhaustiveDependencies: dispara quando a pista ou o circuito mudam, mesmo sem usá-los no corpo
  useEffect(() => {
    memory.current = createSceneMemory();
    loop.current?.invalidate(true);
  }, [timeline.trackId, circuit]);

  return (
    <div ref={wrapper} className={cx('relative overflow-hidden bg-[#13231b]', className)}>
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full cursor-pointer"
        role="img"
        aria-label="Corrida ao vivo: circuito visto de cima com os carros em movimento"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - rect.left;
          const y = event.clientY - rect.top;
          let best: { driverId: string; distance: number } | null = null;
          for (const hit of memory.current.hits) {
            const distance = Math.hypot(hit.x - x, hit.y - y);
            if (distance < 30 && (!best || distance < best.distance)) best = { driverId: hit.driverId, distance };
          }
          if (best) onSelect(best.driverId);
        }}
      />
    </div>
  );
});
