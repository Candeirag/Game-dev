/**
 * Avisos passageiros do progresso do aparelho (Fase 7): conquista desbloqueada e piloto que entrou no
 * Hall da Fama. Só informam (não têm botão nem seguram toques: o que está embaixo continua clicável)
 * e saem sozinhos; a lista completa fica nas telas Conquistas e Hall da Fama.
 */
import { Landmark, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { achievementInfo } from '@/data/achievements';
import { useGameStore } from '@/store/gameStore';
import { cx } from '@/ui/kit';
import { feedback } from '../feedback/feedback';

/** Quanto tempo cada aviso fica na tela. */
const TOAST_MS = 4500;

export function ProgressToasts({ className }: { className?: string }) {
  const achievement = useGameStore((s) => s.achievementToasts[0]);
  const legend = useGameStore((s) => s.hallOfFameToasts[0]);
  const dismissAchievement = useGameStore((s) => s.dismissAchievementToast);
  const dismissLegend = useGameStore((s) => s.dismissHallOfFameToast);

  useEffect(() => {
    if (!achievement) return;
    feedback('achievementUnlocked');
    const id = window.setTimeout(dismissAchievement, TOAST_MS);
    return () => window.clearTimeout(id);
  }, [achievement, dismissAchievement]);
  useEffect(() => {
    if (!legend) return;
    const id = window.setTimeout(dismissLegend, TOAST_MS);
    return () => window.clearTimeout(id);
  }, [legend, dismissLegend]);

  if (!achievement && !legend) return null;
  return (
    <div data-transient className={cx('pointer-events-none fixed z-30 flex flex-col gap-2', className)}>
      {achievement && (
        <div
          role="status"
          className="enter flex max-w-[min(22rem,calc(100vw-1.5rem))] items-center gap-2 bg-ink-800 px-4 py-2 shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-pop)]"
        >
          <Trophy size={18} aria-hidden className="shrink-0 text-gold-400" />
          <span className="min-w-0 text-sm text-ink-100">
            <b className="font-semibold">Conquista desbloqueada:</b> {achievementInfo(achievement).title}
          </span>
        </div>
      )}
      {legend && (
        <div
          role="status"
          className="enter flex max-w-[min(22rem,calc(100vw-1.5rem))] items-center gap-2 bg-ink-800 px-4 py-2 shadow-[inset_3px_0_0_0_var(--color-apex-400),var(--shadow-pop)]"
        >
          <Landmark size={18} aria-hidden className="shrink-0 text-apex-400" />
          <span className="min-w-0 text-sm text-ink-100">
            <b className="font-semibold">{legend}</b> entrou no Hall da Fama
          </span>
        </div>
      )}
    </div>
  );
}
