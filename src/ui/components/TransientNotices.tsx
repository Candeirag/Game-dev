/**
 * Avisos passageiros em tela baixa (Fase 9.1): o celular deitado tem de 360 a 430 px de altura, e
 * o aviso da ação (save importado, erro ao salvar), as conquistas e o Hall da Fama juntos cobriam o
 * texto do evento e os botões. Até `SHORT_SCREEN_QUERY`, eles entram numa fila e aparecem um de cada
 * vez, menores, no canto direito da barra superior: ali só há os números da carreira (caixa,
 * reputação, posição), nenhum botão, e o conteúdo da tela fica livre. Na corrida a barra superior
 * recebe os botões da transmissão; os avisos esperam ela acabar, como esperam o momento marcante.
 *
 * Telas mais altas continuam como antes: o aviso da ação no pé e as conquistas no alto
 * (`CareerLayout`, `ProgressToasts`).
 */
import { Info, Landmark, Trophy, X } from 'lucide-react';
import { useEffect } from 'react';
import { counted, pluralWord } from '@/domain/text';
import { type AchievementId, achievementInfo } from '@/data/achievements';
import { useGameStore } from '@/store/gameStore';
import { cx } from '@/ui/kit';
import { feedback } from '../feedback/feedback';
import { TOAST_MS, toastNames } from './ProgressToasts';

/** Altura até a qual os avisos passageiros fazem fila (o celular deitado; a referência 844×390 entra). */
export const SHORT_SCREEN_QUERY = '(max-height: 430px)';

/** Quanto tempo o aviso da ação (save importado, erro ao salvar) fica na tela, se ninguém o fechar. */
export const NOTICE_MS = 6000;

export type TransientNotice =
  | { kind: 'notice'; text: string }
  | { kind: 'achievements'; ids: readonly AchievementId[] }
  | { kind: 'legends'; names: readonly string[] };

/**
 * A fila dos avisos, na ordem em que aparecem: primeiro o resultado do que o jogador acabou de fazer
 * (o aviso da ação), depois as conquistas e por fim o Hall da Fama. O que chega junto de um mesmo
 * tipo continua sendo um aviso só.
 */
export function noticeQueue(notice: string | null, achievements: readonly AchievementId[], legends: readonly string[]): TransientNotice[] {
  const queue: TransientNotice[] = [];
  if (notice) queue.push({ kind: 'notice', text: notice });
  if (achievements.length > 0) queue.push({ kind: 'achievements', ids: achievements });
  if (legends.length > 0) queue.push({ kind: 'legends', names: legends });
  return queue;
}

/** O texto do aviso compacto: um nome só, e quantos mais ("Luzes apagadas e mais 17"). */
export function compactNoticeText(item: TransientNotice): { lead: string | null; rest: string } {
  switch (item.kind) {
    case 'notice':
      return { lead: null, rest: item.text };
    case 'achievements':
      return {
        lead: item.ids.length === 1 ? 'Conquista desbloqueada:' : `${counted(item.ids.length, 'conquista desbloqueada', 'conquistas desbloqueadas')}:`,
        rest: toastNames(
          item.ids.map((id) => achievementInfo(id).title),
          1,
        ),
      };
    case 'legends':
      return { lead: toastNames(item.names, 1), rest: `${pluralWord(item.names.length, 'entrou', 'entraram')} no Hall da Fama` };
  }
}

const ICON = { notice: Info, achievements: Trophy, legends: Landmark } as const;
const ACCENT = {
  notice: 'shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-pop)]',
  achievements: 'shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-pop)]',
  legends: 'shadow-[inset_3px_0_0_0_var(--color-apex-400),var(--shadow-pop)]',
} as const;
const ICON_COLOR = { notice: 'text-gold-400', achievements: 'text-gold-400', legends: 'text-apex-400' } as const;

/** O primeiro aviso da fila, no canto da barra superior. Quem o monta decide quando ele espera. */
export function CompactNotices() {
  const notice = useGameStore((s) => s.notice);
  const achievements = useGameStore((s) => s.achievementToasts);
  const legends = useGameStore((s) => s.hallOfFameToasts);
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const dismissAchievements = useGameStore((s) => s.dismissAchievementToasts);
  const dismissLegends = useGameStore((s) => s.dismissHallOfFameToasts);
  const head = noticeQueue(notice, achievements, legends)[0] ?? null;
  const kind = head?.kind ?? null;
  // O que chega enquanto o aviso está na tela (mais uma conquista) recomeça a contagem dele.
  const key = head ? `${head.kind}:${head.kind === 'notice' ? head.text : head.kind === 'achievements' ? head.ids.join('|') : head.names.join('|')}` : '';

  // O tempo de cada aviso só começa quando ele aparece; ao sair, entra o próximo da fila.
  useEffect(() => {
    if (!key || kind === null) return;
    if (kind === 'achievements') feedback('achievementUnlocked');
    const dismiss = kind === 'notice' ? dismissNotice : kind === 'achievements' ? dismissAchievements : dismissLegends;
    const id = window.setTimeout(dismiss, kind === 'notice' ? NOTICE_MS : TOAST_MS);
    return () => window.clearTimeout(id);
  }, [key, kind, dismissNotice, dismissAchievements, dismissLegends]);

  if (!head) return null;
  const Icon = ICON[head.kind];
  const { lead, rest } = compactNoticeText(head);
  return (
    <div
      key={key}
      data-transient
      // O aviso da ação é a mensagem de status da tela; conquistas e Hall da Fama só são anunciados.
      {...(head.kind === 'notice' ? { role: 'status' } : { 'aria-live': 'polite' as const })}
      className={cx(
        'enter fixed right-[calc(0.75rem+var(--safe-right))] top-[calc(0.125rem+var(--safe-top))] z-30 flex h-11 max-w-[min(20rem,calc(100vw-var(--rail-w,0px)-1.5rem))] items-center gap-2 bg-ink-800 pl-3 text-xs text-ink-100',
        ACCENT[head.kind],
        head.kind === 'notice' ? 'pr-0' : 'pointer-events-none pr-3',
      )}
    >
      <Icon size={16} aria-hidden className={cx('shrink-0', ICON_COLOR[head.kind])} />
      <span className="line-clamp-2 min-w-0 flex-1 leading-tight">
        {lead ? (
          <>
            <b className="font-semibold">{lead}</b>{' '}
          </>
        ) : null}
        {rest}
      </span>
      {head.kind === 'notice' && (
        <button
          type="button"
          onClick={dismissNotice}
          className="grid h-11 w-11 shrink-0 place-items-center text-ink-300 hover:text-ink-100"
          aria-label="Fechar aviso"
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
