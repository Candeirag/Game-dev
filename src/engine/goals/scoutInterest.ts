/** Olheiros das metas da etapa (Fase 7), lidos pela conta do interesse das equipes (`career/market.ts`). */
import { ROUND_GOALS } from '@/config/balance';
import type { CareerState } from '@/domain/schemas';

/**
 * Interesse extra de uma equipe ("categoria:equipe") pelos olheiros dela que viram uma meta cumprida
 * nesta temporada. Entra na conta do interesse (`targetInterest`) até o fechamento do ano, quando
 * pesa nas propostas; a temporada seguinte começa sem ele.
 */
export function scoutInterest(career: CareerState, key: string): number {
  let met = 0;
  // `?? []`: a migração da versão 1 calcula o interesse antes de as etapas ganharem as metas (v11).
  for (const round of career.rounds) for (const goal of round.goals ?? []) if (goal.kind === 'scout' && goal.met && goal.targetId === key) met++;
  return met * ROUND_GOALS.SCOUT_INTEREST;
}
