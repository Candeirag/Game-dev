/**
 * Prêmio de fim de temporada (Fase 7): o troféu, o nome do prêmio, quem ganhou (com a cor da equipe
 * numa faixa, nunca sozinha: o nome da equipe vem escrito) e o porquê. O prêmio do jogador ganha o
 * contorno vermelho e a marca "Você".
 */
import { Trophy } from 'lucide-react';
import { cx } from './cx';
import { YouMark } from './bits';

export function AwardCard({
  award,
  winner,
  team,
  teamColor,
  detail,
  mine = false,
}: {
  award: string;
  winner: string;
  team: string;
  teamColor: string;
  detail: string;
  mine?: boolean;
}) {
  return (
    <div className={cx('chamfer-br flex h-full gap-4 bg-ink-850 p-4', mine ? 'shadow-ring-accent' : 'shadow-frame')}>
      <span aria-hidden className={cx('grid h-12 w-12 shrink-0 place-items-center', mine ? 'bg-apex-500 text-white' : 'bg-ink-700 text-gold-400')}>
        <Trophy size={24} strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-300">{award}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="font-display text-xl font-bold uppercase leading-none tracking-wide text-ink-100">{winner}</span>
          {mine && <YouMark />}
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-ink-300">
          <span aria-hidden className="h-3 w-1 shrink-0" style={{ backgroundColor: teamColor }} />
          <span className="min-w-0 truncate">{team}</span>
        </div>
        <p className="mt-1 text-sm leading-snug text-ink-200">{detail}</p>
      </div>
    </div>
  );
}
