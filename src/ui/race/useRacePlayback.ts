/**
 * Relógio da transmissão: faz o tempo de corrida avançar e pede ao motor a
 * próxima volta quando o líder termina a que já foi simulada.
 *
 * Aqui não há regra de corrida. O gancho só decide QUANDO chamar o motor
 * (pela loja) e em que ritmo mostrar o que ele já calculou. As decisões do
 * jogador (ritmo, parada, ordem de equipe) continuam valendo para a próxima
 * volta que o motor simular, como no modo de cronometragem.
 *
 * Lance decisivo (Fase 4): enquanto o motor espera a resposta do jogador a um
 * lance, o relógio para no ponto mais recente já simulado, sem tempo limite. A
 * volta seguinte só é pedida depois da resposta, que vai pela loja
 * (`answerMoment`); aqui o gancho só espera.
 *
 * Bateria (Fase 9, regra 12): o relógio só existe enquanto a corrida toca. Pausada,
 * suspensa ou encerrada, não há laço nenhum; à espera de uma resposta do jogador
 * (lance, ordem de equipe) o laço dorme até a loja mudar; com a página oculta ele
 * para, e na volta o tempo que passou escondido não entra na corrida.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { lapInfoAt, type RaceTimeline } from '@/engine';
import { readPreference, writePreference } from '@/persistence/preferences';
import { BROADCAST_RENDER } from '@/config/balance';
import { useGameStore } from '@/store/gameStore';
import { browserFrameHost, createFrameLoop, followPageVisibility } from './frameLoop';
// O ritmo (quanto dura uma volta na tela, as luzes de largada, as velocidades) é conta pura, sem
// React: mora em `pacing.ts`, com os números em ROUND_PACING (`src/config/balance.ts`).
import { LIGHT_STEP, LIGHTS, LIGHTS_SECONDS, SPEEDS, TAIL, lapSecondsFor } from './pacing';

/** `order` e `moment`: a imagem chegou ao ponto em que o motor espera uma resposta do jogador. */
export type PlaybackPhase = 'grid' | 'lights' | 'racing' | 'paused' | 'order' | 'moment' | 'suspended' | 'finished';

export interface RacePlayback {
  /** Tempo de corrida, atualizado a cada quadro (o canvas lê daqui). */
  timeRef: MutableRefObject<number>;
  /** Cópia do tempo para o HUD, atualizada algumas vezes por segundo. */
  time: number;
  playing: boolean;
  speed: number;
  phase: PlaybackPhase;
  /** Luzes de largada acesas (0 a 5), ou null. */
  lights: number | null;
  /** A imagem está atrás do ponto mais recente já simulado (revendo a corrida). */
  behindLive: boolean;
  /**
   * Avisa a cada mudança do tempo de corrida: o relógio andou ou a imagem saltou para outro instante.
   * Quem desenha a corrida usa o aviso para acordar (parado, ninguém fica olhando o relógio).
   * Devolve a função que cancela o aviso.
   */
  onTimeChange(listener: () => void): () => void;
  toggle(): void;
  /**
   * Põe a corrida para andar, se estiver parada: é o que acontece quando o jogador responde a um
   * lance (na largada, as luzes acendem). Não faz nada se ela já está andando.
   */
  start(): void;
  setSpeed(speed: number): void;
  /** Volta a mostrar a corrida desde a largada, sem simular nada de novo. */
  restart(): void;
  goLive(): void;
  /** Leva a imagem ao começo de uma volta já simulada (0 = grid), parada. Usado ao retomar uma corrida interrompida. */
  seekLap(lap: number): void;
  /** O mesmo, para um instante exato da corrida. */
  seekTime(time: number): void;
  /** Avança até o fim da volta do líder. */
  skipLap(): void;
  /** Simula o que falta (engenheiro automático) e vai para o fim. */
  finish(): void;
}

/**
 * O tempo que entra na corrida no primeiro quadro depois de o relógio acordar (a corrida começou a
 * tocar, a página voltou a aparecer, o jogador respondeu a um lance): um quadro comum, não o tempo
 * que passou parado.
 */
const RESUME_STEP_SECONDS = 1 / 60;
/** Mais que isto entre dois quadros (o aparelho engasgou) não entra na corrida, para a imagem não saltar. */
const MAX_STEP_SECONDS = 0.1;

function endOfBroadcast(timeline: RaceTimeline): number {
  return (timeline.endTime ?? timeline.horizon) + timeline.referenceLap * TAIL;
}

/** Bandeira vermelha ainda sem relargada simulada: a corrida para neste instante. */
function openSuspension(timeline: RaceTimeline) {
  if (timeline.finished) return null;
  const last = timeline.suspensions.at(-1);
  return last && !last.final && last.lap === timeline.lapsBuilt ? last : null;
}

/** Velocidade preferida do jogador, lembrada entre corridas e depois de uma recarga. */
function preferredSpeed(): number {
  const saved = Number(readPreference('raceSpeed'));
  return SPEEDS.some((s) => s === saved) ? saved : 1;
}

export function useRacePlayback(): RacePlayback {
  const timeRef = useRef(0);
  const playingRef = useRef(false);
  const speedRef = useRef(preferredSpeed());
  const lightsRef = useRef<{ elapsed: number } | null>(null);
  /** Quem quer saber que o tempo da corrida mudou (o canvas). */
  const timeListeners = useRef(new Set<() => void>());
  /** Acorda o relógio, se ele existe e dorme à espera de uma resposta do jogador. */
  const wakeClock = useRef<(() => void) | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlayingState] = useState(false);
  const [speed, setSpeedState] = useState(() => speedRef.current);
  const [lights, setLights] = useState<number | null>(null);
  const [waiting, setWaiting] = useState<'order' | 'moment' | null>(null);
  const timeline = useGameStore((s) => s.raceTimeline);

  const setPlaying = useCallback((value: boolean) => {
    playingRef.current = value;
    setPlayingState(value);
  }, []);

  /** Único lugar em que o tempo de corrida muda: quem desenha é avisado na hora. */
  const moveTime = useCallback((value: number) => {
    timeRef.current = value;
    for (const listener of timeListeners.current) listener();
  }, []);

  const onTimeChange = useCallback((listener: () => void) => {
    timeListeners.current.add(listener);
    return () => {
      timeListeners.current.delete(listener);
    };
  }, []);

  // O relógio: só existe enquanto a corrida toca.
  useEffect(() => {
    if (!playing) return;
    let last = 0;
    let lastHud = Number.NEGATIVE_INFINITY;
    let shownLights: number | null | undefined;
    let shownWaiting: 'order' | 'moment' | null | undefined;
    /** À espera de uma resposta do jogador: o relógio dorme até a loja mudar. */
    let parked = false;
    const showLights = (value: number | null) => {
      if (value !== shownLights) {
        shownLights = value;
        setLights(value);
      }
    };
    const showWaiting = (value: 'order' | 'moment' | null) => {
      if (value !== shownWaiting) {
        shownWaiting = value;
        setWaiting(value);
      }
    };

    const tick = (now: number, resumed: boolean) => {
      // Depois de dormir (ou de a página voltar a aparecer), o tempo parado não entra na corrida.
      const dt = resumed ? RESUME_STEP_SECONDS : Math.min(MAX_STEP_SECONDS, (now - last) / 1000);
      last = now;
      parked = false;
      const store = useGameStore.getState();
      let tl = store.raceTimeline;
      if (!tl || !playingRef.current) return;

      // Procedimento de largada: cinco luzes acendem, apagam, e só então o tempo corre.
      if (lightsRef.current) {
        lightsRef.current.elapsed += dt * Math.sqrt(speedRef.current);
        const lit = Math.min(LIGHTS, Math.floor(lightsRef.current.elapsed / LIGHT_STEP) + 1);
        if (lightsRef.current.elapsed >= LIGHTS_SECONDS) {
          lightsRef.current = null;
          showLights(null);
        } else {
          showLights(lit);
          return;
        }
      }

      let target = timeRef.current + dt * (tl.referenceLap / lapSecondsFor(tl.circuitLength, tl.totalLaps)) * speedRef.current;
      let waitingFor: 'order' | 'moment' | null = null;

      // Bandeira vermelha: a imagem para no instante da bandeira e espera o jogador relargar.
      const suspension = openSuspension(tl);
      if (suspension && target >= suspension.time && timeRef.current < suspension.time) {
        moveTime(suspension.time);
        setTime(suspension.time);
        setPlaying(false);
        return;
      }

      while (target > tl.horizon && !tl.finished) {
        const race = useGameStore.getState().liveRace;
        if (!race || race.pendingTeamOrder || race.pendingMoment) {
          // O motor só simula a próxima volta depois da resposta à ordem de equipe ou ao lance decisivo.
          target = tl.horizon;
          waitingFor = race?.pendingTeamOrder ? 'order' : race?.pendingMoment ? 'moment' : null;
          break;
        }
        useGameStore.getState().stepRace();
        const next = useGameStore.getState().raceTimeline;
        if (!next || next.lapsBuilt === tl.lapsBuilt) {
          target = tl.horizon;
          break;
        }
        tl = next;
        const built = tl.laps.at(-1);
        if (built?.standing) {
          // Largada parada: os carros já estão no grid; o tempo começa quando as luzes apagarem.
          target = built.start;
          lightsRef.current = { elapsed: 0 };
          showLights(1);
          break;
        }
      }
      showWaiting(waitingFor);

      if (tl.finished && target >= endOfBroadcast(tl)) {
        target = endOfBroadcast(tl);
        setPlaying(false);
      }
      if (target !== timeRef.current) moveTime(target);
      // À espera do jogador, os números em volta da pista chegam já ao instante em que a imagem parou
      // (é por eles que a tarja do lance abre) e o relógio dorme: nada muda até a resposta.
      parked = waitingFor !== null;
      if (now - lastHud > BROADCAST_RENDER.HUD_REFRESH_MS || !playingRef.current || parked) {
        lastHud = now;
        setTime(target);
      }
    };

    // O relógio anda a cada quadro da tela (sem teto: é só conta; quem tem teto é o desenho).
    const clock = createFrameLoop({
      host: browserFrameHost,
      maxFps: Number.POSITIVE_INFINITY,
      ambientFps: 0,
      settleMs: 0,
      needsFrame: () => !parked && playingRef.current,
      draw: (now, resumed) => {
        tick(now, resumed);
        // O relógio não tem "repouso": ou anda a cada quadro, ou dorme (`parked`).
        return false;
      },
    });
    wakeClock.current = () => clock.invalidate();
    // Dormindo à espera de uma resposta, quem acorda o relógio é a loja: a resposta chegou (ou a corrida mudou).
    // Qualquer mudança serve de aviso: o passo seguinte confere se a espera acabou e, se não, dorme de novo.
    const stopStore = useGameStore.subscribe(() => {
      if (parked) clock.invalidate();
    });
    const stopVisibility = followPageVisibility(clock);
    clock.start();
    return () => {
      clock.stop();
      wakeClock.current = null;
      stopStore();
      stopVisibility();
    };
  }, [playing, moveTime, setPlaying]);

  const jump = useCallback(
    (value: number) => {
      moveTime(value);
      setTime(value);
      // Um salto com o relógio dormindo (à espera de uma resposta que ficou para trás) o põe para andar de novo.
      wakeClock.current?.();
    },
    [moveTime],
  );

  /** Ao (re)começar do instante zero com a largada já simulada, as luzes acendem de novo. */
  const armLights = useCallback(() => {
    const tl = useGameStore.getState().raceTimeline;
    lightsRef.current = tl && tl.lapsBuilt > 0 && timeRef.current === 0 ? { elapsed: 0 } : null;
    setLights(lightsRef.current ? 1 : null);
  }, []);

  const toggle = useCallback(() => {
    const { raceTimeline: tl, liveRace } = useGameStore.getState();
    if (!tl) return;
    // Com um lance à espera de resposta, a corrida só anda pela resposta (ver `start`).
    if (!playingRef.current && !tl.finished && liveRace?.pendingMoment && timeRef.current >= tl.horizon - 1e-6) return;
    // Depois do fim, "play" revê a corrida desde a largada.
    if (!playingRef.current && tl.finished && timeRef.current >= endOfBroadcast(tl) - 1e-6) jump(0);
    if (!playingRef.current) armLights();
    setPlaying(!playingRef.current);
  }, [armLights, jump, setPlaying]);

  const start = useCallback(() => {
    if (playingRef.current) {
      // Já tocando: se o relógio dormia à espera da resposta que acabou de chegar, acorda.
      wakeClock.current?.();
      return;
    }
    armLights();
    setPlaying(true);
  }, [armLights, setPlaying]);

  const setSpeed = useCallback((value: number) => {
    speedRef.current = value;
    setSpeedState(value);
    writePreference('raceSpeed', String(value));
  }, []);

  const restart = useCallback(() => {
    jump(0);
    armLights();
    setPlaying(true);
  }, [armLights, jump, setPlaying]);

  const goLive = useCallback(() => {
    const tl = useGameStore.getState().raceTimeline;
    if (tl) jump(tl.finished ? endOfBroadcast(tl) : tl.horizon);
  }, [jump]);

  const seekLap = useCallback(
    (lap: number) => {
      const tl = useGameStore.getState().raceTimeline;
      if (!tl) return;
      lightsRef.current = null;
      setLights(null);
      setPlaying(false);
      const live = tl.finished ? endOfBroadcast(tl) : tl.horizon;
      jump(lap <= 0 ? 0 : Math.min(live, tl.laps[lap - 1]?.start ?? live));
    },
    [jump, setPlaying],
  );

  const seekTime = useCallback(
    (time: number) => {
      const tl = useGameStore.getState().raceTimeline;
      if (!tl) return;
      lightsRef.current = null;
      setLights(null);
      setPlaying(false);
      jump(Math.max(0, Math.min(tl.finished ? endOfBroadcast(tl) : tl.horizon, time)));
    },
    [jump, setPlaying],
  );

  const skipLap = useCallback(() => {
    const store = useGameStore.getState();
    let tl = store.raceTimeline;
    if (!tl) return;
    lightsRef.current = null;
    setLights(null);
    const now = timeRef.current;
    if (now >= tl.horizon - 1e-6 && !tl.finished) {
      if (store.liveRace?.pendingTeamOrder || store.liveRace?.pendingMoment) return;
      store.stepRace();
      tl = useGameStore.getState().raceTimeline ?? tl;
    }
    const info = tl.laps.find((l) => l.end > now + 1e-6) ?? lapInfoAt(tl, now);
    const target = tl.finished && (!info || info.end <= now + 1e-6) ? endOfBroadcast(tl) : Math.min(info?.end ?? tl.horizon, tl.horizon);
    jump(target);
  }, [jump]);

  const finish = useCallback(() => {
    useGameStore.getState().simulateRestOfRace();
    const tl = useGameStore.getState().raceTimeline;
    lightsRef.current = null;
    setLights(null);
    setPlaying(false);
    if (tl) jump(endOfBroadcast(tl));
  }, [jump, setPlaying]);

  const suspension = timeline ? openSuspension(timeline) : null;
  const ended = timeline ? timeline.finished && time >= endOfBroadcast(timeline) - 1e-6 : false;
  const phase: PlaybackPhase = !timeline
    ? 'grid'
    : ended
      ? 'finished'
      : lights !== null
        ? 'lights'
        : suspension && time >= suspension.time - 1e-6
          ? 'suspended'
          : waiting !== null && playing
            ? waiting
            : playing
              ? 'racing'
              : time === 0
                ? 'grid'
                : 'paused';

  return {
    timeRef,
    time,
    playing,
    speed,
    phase,
    lights,
    behindLive: timeline ? time < (timeline.finished ? endOfBroadcast(timeline) : timeline.horizon) - timeline.referenceLap * 1.5 : false,
    onTimeChange,
    toggle,
    start,
    setSpeed,
    restart,
    goLive,
    seekLap,
    seekTime,
    skipLap,
    finish,
  };
}
