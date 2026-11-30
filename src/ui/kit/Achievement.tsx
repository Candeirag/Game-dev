/**
 * Conquistas e itens de visual (Fase 7).
 *
 * - `AchievementBadge`: uma conquista. Desbloqueada, o troféu e a data; bloqueada, o cadeado; secreta
 *   e bloqueada, o olho fechado e "Conquista secreta" no lugar do texto. O estado vem sempre em
 *   palavra e ícone, não só na cor.
 * - `HelmetSwatch`: o capacete visto de lado, nas cores do item (cores de pintura, como as das equipes).
 */
import { EyeOff, Lock, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from './Chip';
import { cx } from './cx';

export function AchievementBadge({
  title,
  description,
  unlocked,
  secret = false,
  meta,
  reward,
}: {
  title: string;
  description: string;
  unlocked: boolean;
  /** Secreta: bloqueada, não mostra o título nem o texto. */
  secret?: boolean;
  /** Desbloqueada: quando e em que carreira. */
  meta?: ReactNode;
  /** O item de visual que a conquista libera. */
  reward?: ReactNode;
}) {
  const hidden = secret && !unlocked;
  const Icon = unlocked ? Trophy : hidden ? EyeOff : Lock;
  return (
    <div className={cx('chamfer-br flex h-full gap-2 p-2', unlocked ? 'bg-ink-800 shadow-[inset_0_0_0_1px_var(--color-gold-400)]' : 'bg-ink-850 shadow-frame')}>
      <span aria-hidden className={cx('grid h-10 w-10 shrink-0 place-items-center', unlocked ? 'bg-gold-400 text-ink-950' : 'bg-ink-700 text-ink-300')}>
        <Icon size={20} strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cx('text-sm font-semibold leading-snug', unlocked ? 'text-ink-100' : 'text-ink-200')}>{hidden ? 'Conquista secreta' : title}</span>
          <span className="sr-only">{unlocked ? '(desbloqueada)' : '(bloqueada)'}</span>
        </div>
        <p className="mt-1 text-xs leading-snug text-ink-300">{hidden ? 'O que ela pede só aparece depois de desbloqueada.' : description}</p>
        {unlocked && meta && <div className="mt-1 text-2xs text-ink-400">{meta}</div>}
        {reward && !hidden && (
          <div className="mt-1">
            <Chip size="sm" tone={unlocked ? 'good' : 'neutral'}>
              {reward}
            </Chip>
          </div>
        )}
      </div>
    </div>
  );
}

/** Desenho do capacete, de lado: casca, viseira, faixa e o enfeite do item. */
export function HelmetSwatch({
  shell,
  stripe,
  pattern,
  size = 40,
  className,
}: {
  shell: string;
  stripe: string;
  pattern: 'stripe' | 'star' | 'drops' | 'chevron';
  size?: number;
  className?: string;
}) {
  return (
    // A cor do traço (o contorno da casca) é a do texto: clara sobre as chapas escuras, como os ícones.
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden fill="currentColor" className={cx('shrink-0 text-ink-200', className)}>
      <path d="M6 24C6 13 13 6 22 6c8 0 13 6 13 14v8H6z" fill={shell} stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 24h29v4H6z" fill={stripe} />
      {pattern === 'stripe' && <path d="M20 6.2c2 0 3.5.3 4 .6v17.2h-4z" fill={stripe} />}
      {pattern === 'star' && <path d="M20 9l1.8 3.8 4.2.5-3.1 2.9.8 4.1-3.7-2-3.7 2 .8-4.1-3.1-2.9 4.2-.5z" fill={stripe} />}
      {pattern === 'drops' && (
        <g fill={stripe}>
          <circle cx="15" cy="13" r="2" />
          <circle cx="22" cy="17" r="2" />
          <circle cx="27" cy="11" r="2" />
        </g>
      )}
      {pattern === 'chevron' && <path d="M10 12l9 6-9 6v-3l5-3-5-3z" fill={stripe} />}
      <path d="M24 15h9c1 0 2 1 2 2v5h-11z" fill="rgba(12,14,18,0.82)" />
    </svg>
  );
}
