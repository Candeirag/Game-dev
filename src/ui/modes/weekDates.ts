/**
 * As datas de uma semana do desafio semanal (Fase 9), como a tela as escreve: "7 a 13 de dezembro".
 *
 * O número da semana (`weekIndex`, contado desde 1970) fica no save e nas sementes, mas não diz nada
 * a quem joga ("Semana nº 2970"). A tela mostra os dias, de segunda a domingo, no calendário de
 * Brasília, que é onde a semana vira (`WEEKLY_CHALLENGE.START_OFFSET_HOURS`). Função pura: recebe o
 * número da semana e não lê o relógio nem o fuso do aparelho, então todo aparelho escreve as mesmas
 * datas para a mesma semana.
 */
import { weekWindow } from '@/engine';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;

const DAY_MS = 86_400_000;
/** Domingo é o sétimo dia: seis dias depois da segunda em que a semana começa. */
const LAST_DAY_OFFSET = 6;

/** Um dia do calendário de Brasília. */
export interface WeekDay {
  day: number;
  /** De 1 (janeiro) a 12 (dezembro). */
  month: number;
  year: number;
}

/**
 * O dia de calendário de um instante de virada. A semana começa à 0h de segunda em Brasília, que é
 * 3h da mesma segunda em UTC: a data UTC desse instante já é a data de Brasília, sem precisar do fuso
 * (vale para qualquer fuso a oeste de Greenwich, como o de Brasília).
 */
function dayOf(ms: number): WeekDay {
  const date = new Date(ms);
  return { day: date.getUTCDate(), month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}

/** A segunda-feira e o domingo da semana, no calendário de Brasília. */
export function weekDays(week: number): { first: WeekDay; last: WeekDay } {
  const { startsAtMs } = weekWindow(week);
  return { first: dayOf(startsAtMs), last: dayOf(startsAtMs + LAST_DAY_OFFSET * DAY_MS) };
}

const monthName = (month: number): string => MONTHS[month - 1] ?? '';

/**
 * "7 a 13 de dezembro"; quando a semana cruza o mês, "28 de dezembro a 3 de janeiro". O ano fica de
 * fora: é sempre a semana de agora (ou a de uma carreira recente), e a frase cabe no título.
 */
export function weekRange(week: number): string {
  const { first, last } = weekDays(week);
  if (first.month === last.month) return `${first.day} a ${last.day} de ${monthName(last.month)}`;
  return `${first.day} de ${monthName(first.month)} a ${last.day} de ${monthName(last.month)}`;
}
