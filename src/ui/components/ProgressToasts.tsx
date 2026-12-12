/**
 * Avisos passageiros do progresso do aparelho (Fase 7): conquista desbloqueada e piloto que entrou no
 * Hall da Fama. Só informam (não têm botão nem seguram toques: o que está embaixo continua clicável)
 * e saem sozinhos; o que chega junto vira um aviso só. Em tela baixa (até 430 px de altura) quem os
 * mostra é `TransientNotices`, um aviso de cada vez. Com um momento marcante na tela, esperam o
 * jogador fechá-lo (o CareerLayout só os monta depois). A lista completa fica nas telas Conquistas e
 * Hall da Fama.
 */
import { Landmark, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { counted, joinList, pluralWord } from '@/domain/text';
import { achievementInfo } from '@/data/achievements';
import { useGameStore } from '@/store/gameStore';
import { cx } from '@/ui/kit';
import { feedback } from '../feedback/feedback';

/** Quanto tempo cada aviso fica na tela. */
export const TOAST_MS = 4500;

/**
 * "A", "A e B", "A, B e mais 3": os nomes do aviso, sem encher a tela. Em tela baixa
 * (`TransientNotices`), um nome só: "A e mais 4".
 */
export function toastNames(list: readonly string[], shown = 2): string {
  if (list.length <= shown) return joinList(list);
  return `${list.slice(0, shown).join(', ')} e mais ${list.length - shown}`;
}

export function ProgressToasts({ className }: { className?: string }) {
  // Tudo o que chegou junto (ao abrir um save, várias conquistas de uma vez) vira um aviso só.
  const achievements = useGameStore((s) => s.achievementToasts);
  const legends = useGameStore((s) => s.hallOfFameToasts);
  const dismissAchievements = useGameStore((s) => s.dismissAchievementToasts);
  const dismissLegends = useGameStore((s) => s.dismissHallOfFameToasts);
  const achievementKey = achievements.join('|');
  const legendKey = legends.join('|');

  useEffect(() => {
    if (!achievementKey) return;
    feedback('achievementUnlocked');
    const id = window.setTimeout(dismissAchievements, TOAST_MS);
    return () => window.clearTimeout(id);
  }, [achievementKey, dismissAchievements]);
  useEffect(() => {
    if (!legendKey) return;
    const id = window.setTimeout(dismissLegends, TOAST_MS);
    return () => window.clearTimeout(id);
  }, [legendKey, dismissLegends]);

  if (achievements.length === 0 && legends.length === 0) return null;
  return (
    // Região de anúncio própria (aria-live), para não disputar o papel de status com as mensagens da tela.
    <div data-transient aria-live="polite" className={cx('pointer-events-none fixed z-30 flex flex-col gap-2', className)}>
      {achievements.length > 0 && (
        <div className="enter flex max-w-[min(22rem,calc(100vw-1.5rem))] items-center gap-2 bg-ink-800 px-4 py-2 shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-pop)]">
          <Trophy size={18} aria-hidden className="shrink-0 text-gold-400" />
          <span className="min-w-0 text-sm text-ink-100">
            <b className="font-semibold">
              {achievements.length === 1 ? 'Conquista desbloqueada:' : `${counted(achievements.length, 'conquista desbloqueada', 'conquistas desbloqueadas')}:`}
            </b>{' '}
            {toastNames(achievements.map((id) => achievementInfo(id).title))}
          </span>
        </div>
      )}
      {legends.length > 0 && (
        <div className="enter flex max-w-[min(22rem,calc(100vw-1.5rem))] items-center gap-2 bg-ink-800 px-4 py-2 shadow-[inset_3px_0_0_0_var(--color-apex-400),var(--shadow-pop)]">
          <Landmark size={18} aria-hidden className="shrink-0 text-apex-400" />
          <span className="min-w-0 text-sm text-ink-100">
            <b className="font-semibold">{toastNames(legends)}</b> {pluralWord(legends.length, 'entrou', 'entraram')} no Hall da Fama
          </span>
        </div>
      )}
    </div>
  );
}
