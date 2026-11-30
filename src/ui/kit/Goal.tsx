/**
 * Metas (Fase 7): uma linha por meta, com o ícone, o título, o detalhe, o estado e, quando dá para
 * medir, a barra de progresso com o número ao lado. O estado nunca é só cor: "Cumprida" vem com o
 * visto, "Perdida" com o xis e o alerta.
 */
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from './Chip';
import { cx } from './cx';
import { ProgressBar } from './ProgressBar';

export type GoalRowStatus = 'open' | 'met' | 'missed';

export function GoalRow({
  icon,
  title,
  detail,
  status,
  progress,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  status: GoalRowStatus;
  /** De 0 a 1; null quando não dá para medir. */
  progress: number | null;
}) {
  const pct = progress === null ? null : Math.round(progress * 100);
  return (
    <li className="flex gap-2 py-2">
      <span aria-hidden className="mt-1 grid h-6 w-6 shrink-0 place-items-center bg-ink-800 text-ink-200">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <span className={cx('min-w-0 text-sm font-semibold leading-snug', status === 'missed' ? 'text-ink-300' : 'text-ink-100')}>{title}</span>
          {status === 'met' && (
            <Chip size="sm" tone="good" icon={<Check size={12} strokeWidth={3} aria-hidden className="shrink-0" />}>
              Cumprida
            </Chip>
          )}
          {status === 'missed' && (
            <Chip size="sm" tone="attention" icon={<X size={12} strokeWidth={3} aria-hidden className="shrink-0" />}>
              Perdida
            </Chip>
          )}
        </div>
        <p className="mt-1 text-xs leading-snug text-ink-400">{detail}</p>
        {pct !== null && status === 'open' && (
          <div className="mt-1 flex items-center gap-2">
            <ProgressBar value={pct} tone={pct >= 100 ? 'good' : 'neutral'} className="flex-1" />
            <span className="w-9 shrink-0 text-right text-2xs font-semibold text-ink-300">{pct}%</span>
          </div>
        )}
      </div>
    </li>
  );
}

/** Uma coluna de metas com o nome do tempo ("Esta etapa", "Esta temporada", "Longo prazo"). */
export function GoalColumn({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-ink-300">
        <span aria-hidden className="h-3 w-1 shrink-0 bg-apex-500" />
        {title}
      </h3>
      <ul className="divide-y divide-ink-700/70">{children}</ul>
    </div>
  );
}
