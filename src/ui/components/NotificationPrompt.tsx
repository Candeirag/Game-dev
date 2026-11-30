/**
 * O cartão que pede licença para avisar (Fase 7). Só aparece no aplicativo, uma vez, quando o
 * primeiro aviso faria sentido (uma proposta esperando, a sucessão, uma decisão de cadeia), e só
 * depois do "Avisar" o sistema pede a permissão. A resposta fica em Ajustes, onde dá para mudar.
 */
import { Bell } from 'lucide-react';
import { pendingReminder } from '@/engine';
import { canNotify } from '@/platform/notifications';
import { Button, Card } from '@/ui/kit';
import { useCareerView } from '../hooks/useCareer';
import { acceptReminders, declineReminders } from '../notifications/reminders';
import { useSettings } from '../settings/useSettings';

export function NotificationPrompt() {
  const { career } = useCareerView();
  const settings = useSettings();
  if (!canNotify() || settings.notifications !== 'unasked' || !pendingReminder(career)) return null;
  return (
    <Card title="Avisos" bodyClassName="flex flex-wrap items-center gap-4 p-4">
      <Bell size={20} aria-hidden className="shrink-0 text-ink-300" />
      <p className="min-w-0 flex-1 basis-60 text-sm text-ink-200">
        Quer um aviso quando uma proposta ou uma decisão importante ficar esperando por você? Só nesses casos, nunca para pedir que você volte a jogar.
      </p>
      <span className="flex gap-2">
        <Button variant="primary" onClick={() => void acceptReminders()}>
          Avisar
        </Button>
        <Button onClick={declineReminders}>Agora não</Button>
      </span>
    </Card>
  );
}
