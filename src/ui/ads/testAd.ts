/**
 * As contas do anúncio de teste (Fase 9), puras para os testes: quanto dura, quanto falta e como ele
 * termina quando é fechado. A duração está em `AD_POLICY` (`src/config/store.ts`).
 */
import { AD_POLICY } from '@/config/store';
import type { SandboxAdKind, SandboxAdResult } from '@/platform/ads';

/** Duração do anúncio de teste, em segundos: com recompensa, até a recompensa sair; entre temporadas, o anúncio inteiro. */
export function testAdSeconds(kind: SandboxAdKind): number {
  return kind === 'rewarded' ? AD_POLICY.TEST_REWARDED_SECONDS : AD_POLICY.TEST_INTERSTITIAL_SECONDS;
}

export interface TestAdCountdown {
  total: number;
  /** Segundos inteiros já passados (nunca mais que `total`). */
  elapsed: number;
  left: number;
  /** A contagem acabou: com recompensa, a recompensa está liberada. */
  done: boolean;
}

export function testAdCountdown(kind: SandboxAdKind, elapsedMs: number): TestAdCountdown {
  const total = testAdSeconds(kind);
  const elapsed = Math.min(total, Math.max(0, Math.floor(elapsedMs / 1000)));
  return { total, elapsed, left: total - elapsed, done: elapsed >= total };
}

/**
 * Como o anúncio termina quando é fechado: a recompensa só sai se a contagem acabou. Fechar antes é
 * sempre permitido (o botão está sempre visível) e não entrega nada.
 */
export function testAdResult(kind: SandboxAdKind, done: boolean): SandboxAdResult {
  return kind === 'rewarded' && done ? 'earned' : 'dismissed';
}
