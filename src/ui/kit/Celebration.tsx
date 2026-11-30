/**
 * Cartão de momento marcante (Fase 7): a primeira vitória, o primeiro título, a estreia no topo. Um
 * cartão grande, com a faixa da cor da equipe (sempre com o nome dela escrito ao lado), o nome do
 * piloto, o que aconteceu e o detalhe. É o mesmo cartão que vira imagem para compartilhar
 * (`src/ui/share/milestoneImage.ts` desenha a versão em imagem com os mesmos tokens).
 */
import type { ReactNode } from 'react';
import { cx } from './cx';

export function CelebrationCard({
  eyebrow,
  title,
  name,
  team,
  teamColor,
  detail,
  meta,
  art,
  className,
}: {
  eyebrow: string;
  title: string;
  name: string;
  team: string;
  teamColor: string;
  detail: string;
  /** Data, campeonato e pista. */
  meta: string;
  /** O carro da categoria (ou a reserva desenhada pelo jogo). */
  art?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('chamfer bg-ink-700 p-px [--chamfer:18px]', className)}>
      <div className="chamfer relative overflow-hidden bg-ink-900 [--chamfer:18px]">
        <div aria-hidden className="stripes absolute -right-8 top-0 h-full w-32 -skew-x-12 opacity-70" />
        <div aria-hidden className="absolute inset-y-0 left-0 w-2" style={{ backgroundColor: teamColor }} />
        <div className="relative grid gap-4 p-4 pl-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-apex-400">{eyebrow}</div>
            <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none tracking-wide text-ink-100">{title}</h2>
            <div className="mt-4 font-display text-2xl font-semibold uppercase leading-none tracking-wide text-ink-100">{name}</div>
            <div className="mt-2 flex items-center gap-2 text-sm text-ink-300">
              <span aria-hidden className="h-4 w-1 shrink-0" style={{ backgroundColor: teamColor }} />
              <span className="min-w-0 truncate">{team}</span>
            </div>
            <p className="mt-2 text-base leading-snug text-ink-200">{detail}</p>
            <p className="mt-2 text-xs text-ink-400">{meta}</p>
          </div>
          {art && <div className="hidden w-48 md:block">{art}</div>}
        </div>
      </div>
    </div>
  );
}
