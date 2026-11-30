/**
 * Avisos do aplicativo (Fase 7). Um aviso só, agendado quando o jogo vai para o fundo e cancelado
 * quando ele volta, e só se:
 * - o jogador aceitou os avisos (o cartão do Painel pede antes; o interruptor fica em Ajustes);
 * - o sistema deu a permissão;
 * - algo importante espera uma decisão (`pendingReminder`, do motor: proposta, sucessão, cadeia).
 *
 * Nada de lembrete para "voltar a jogar" e nenhuma recompensa por abrir o jogo.
 */
import { useEffect } from 'react';
import { pendingReminder } from '@/engine';
import { canNotify, cancelReminder, notificationPermission, requestNotificationPermission, scheduleReminder } from '@/platform/notifications';
import { useGameStore } from '@/store/gameStore';
import { getSettings, updateSettings } from '../settings/settings';

/** Quanto depois de sair do jogo o aviso aparece: no dia seguinte, não em cima da hora. */
export const REMINDER_DELAY_HOURS = 20;

async function scheduleIfNeeded(): Promise<void> {
  const career = useGameStore.getState().career;
  if (!career || !canNotify() || getSettings().notifications !== 'on') return;
  const reminder = pendingReminder(career);
  if (!reminder) return;
  if ((await notificationPermission()) !== 'granted') return;
  await scheduleReminder({ title: reminder.title, body: reminder.body, at: new Date(Date.now() + REMINDER_DELAY_HOURS * 3_600_000) });
}

/** Liga o agendamento ao ciclo da página. Usado uma vez, na raiz do jogo. */
export function useReminderScheduling(): void {
  useEffect(() => {
    if (!canNotify()) return;
    void cancelReminder();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void scheduleIfNeeded();
      else void cancelReminder();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
}

/** O jogador aceitou no cartão: pede a permissão ao sistema e guarda a resposta. */
export async function acceptReminders(): Promise<void> {
  const permission = await requestNotificationPermission();
  updateSettings({ notifications: permission === 'granted' ? 'on' : 'off' });
}

/** O jogador recusou no cartão (dá para ligar depois em Ajustes). */
export function declineReminders(): void {
  updateSettings({ notifications: 'off' });
}

/** Liga ou desliga em Ajustes (ligar pede a permissão, se ainda não foi dada). */
export async function setRemindersEnabled(enabled: boolean): Promise<void> {
  if (!enabled) {
    updateSettings({ notifications: 'off' });
    await cancelReminder();
    return;
  }
  await acceptReminders();
}
