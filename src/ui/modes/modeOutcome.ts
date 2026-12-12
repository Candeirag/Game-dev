/**
 * Quando avisar que o desafio acabou (Fase 9): a virada do modo de jogo dentro da carreira aberta.
 * Só lê o que o motor gravou (`career.gameMode`) e o que ele mostra (`challengeView`,
 * `weeklyChallengeView`); não decide nada do jogo. Abrir um save, trocar de carreira ou voltar a um
 * save mais antigo da mesma carreira não avisa.
 */
import type { CareerState } from '@/domain/schemas';
import { challengeView, weeklyChallengeView } from '@/engine';

/**
 * O desafio semanal desta carreira já fechou (a temporada acabou)? Ele dura uma temporada: daí em
 * diante não há propostas nem próxima temporada (o motor recusa), e as telas trocam o fechamento de
 * sempre pelo resultado da semana e pela volta ao menu.
 */
export function isWeeklyFinished(career: CareerState): boolean {
  return career.gameMode.kind === 'weekly' && career.gameMode.status === 'finished';
}

/**
 * Há propostas abertas para a próxima temporada (piloto ou dirigente)? No desafio semanal fechado,
 * não: a temporada seguinte não existe, então nada leva às propostas.
 */
export function offersOpen(career: CareerState): boolean {
  return !isWeeklyFinished(career) && (career.offseason !== null || career.executiveOffseason !== null);
}

/** O desfecho que o aviso mostra. */
export type ModeOutcome =
  | { kind: 'challenge'; status: 'won' | 'failed'; name: string; situation: string }
  | { kind: 'weekly'; week: number; score: number; position: number | null; drivers: number | null };

/** O que identifica a carreira aberta e o estado do modo dela, para notar a virada. */
export interface ModeMark {
  career: string;
  rounds: number;
  status: 'career' | 'active' | 'won' | 'failed' | 'finished';
}

export function modeMark(career: CareerState): ModeMark {
  return {
    career: `${career.id}|${career.createdAt}`,
    rounds: career.rounds.length,
    status: career.gameMode.kind === 'career' ? 'career' : career.gameMode.status,
  };
}

/** O desfecho que merece aviso entre a marca de antes e a carreira de agora (null: nenhum). */
export function modeOutcome(before: ModeMark | null, career: CareerState): ModeOutcome | null {
  const now = modeMark(career);
  if (!before || before.career !== now.career || now.rounds < before.rounds || before.status !== 'active') return null;
  const mode = career.gameMode;
  if (mode.kind === 'challenge' && (mode.status === 'won' || mode.status === 'failed')) {
    const view = challengeView(career);
    return view ? { kind: 'challenge', status: mode.status, name: view.name, situation: view.situation } : null;
  }
  if (mode.kind === 'weekly' && mode.status === 'finished') {
    const view = weeklyChallengeView(career);
    return view
      ? { kind: 'weekly', week: view.week, score: view.score, position: view.standing?.position ?? null, drivers: view.standing?.drivers ?? null }
      : null;
  }
  return null;
}
