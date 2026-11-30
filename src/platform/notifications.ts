/**
 * Notificações locais (Fase 7): o único módulo que fala com o plugin (`@capacitor/local-notifications`).
 *
 * O jogo avisa só quando algo importante espera o jogador (uma proposta, a sucessão, uma decisão de
 * cadeia; ver `pendingReminder`, no motor), e só depois de pedir permissão, num cartão próprio, na
 * hora em que o primeiro aviso faria sentido. Um aviso por vez: agendado quando o jogo vai para o
 * fundo e cancelado quando ele volta. Sem recompensa por abrir o jogo.
 *
 * No navegador não há aviso agendado (a página fechada não roda nada): tudo aqui responde
 * "indisponível".
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNativeApp } from './native';

/** O id fixo do aviso do jogo: agendar de novo substitui o anterior. */
const REMINDER_ID = 7001;

export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

/** Onde o aparelho pode receber avisos agendados (dentro do aplicativo). */
export function canNotify(): boolean {
  return isNativeApp();
}

export async function notificationPermission(): Promise<NotificationPermission> {
  if (!canNotify()) return 'unavailable';
  try {
    const { display } = await LocalNotifications.checkPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unavailable';
  }
}

/** Pede a permissão ao sistema. Só é chamado depois de o jogador aceitar no cartão do jogo. */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!canNotify()) return 'unavailable';
  try {
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unavailable';
  }
}

/** Agenda o aviso (substitui o que houver). `at` é o instante em que ele aparece. */
export async function scheduleReminder(reminder: { title: string; body: string; at: Date }): Promise<boolean> {
  if (!canNotify()) return false;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
    await LocalNotifications.schedule({
      notifications: [{ id: REMINDER_ID, title: reminder.title, body: reminder.body, schedule: { at: reminder.at, allowWhileIdle: true } }],
    });
    return true;
  } catch {
    return false;
  }
}

/** Cancela o aviso agendado (o jogador voltou ao jogo). */
export async function cancelReminder(): Promise<void> {
  if (!canNotify()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
  } catch {
    // Nada agendado: não há o que cancelar.
  }
}
