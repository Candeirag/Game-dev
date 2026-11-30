/**
 * Conquistas (Fase 7): as 40, por grupo, e os capacetes que algumas liberam. Ficam guardadas neste
 * aparelho, fora dos saves: valem para todas as carreiras e aparecem também pelo menu inicial.
 */
import { ArrowLeft, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ACHIEVEMENT_GROUP_INFO, ACHIEVEMENT_GROUPS, ACHIEVEMENTS, achievementInfo } from '@/data/achievements';
import { HELMET_DESIGNS } from '@/data/cosmetics';
import { unlockedCosmetics, unlockedIds } from '@/persistence/progress';
import { useGameStore } from '@/store/gameStore';
import { AchievementBadge, Card, cx, HelmetSwatch, PageHeader } from '@/ui/kit';
import { formatDateTime } from '../format';

/** Cor de reserva do capacete padrão na amostra (a do piloto muda de carreira para carreira). */
const DEFAULT_SWATCH = { shell: 'var(--color-ink-200)', stripe: 'var(--color-ink-900)' };

function HelmetPicker() {
  const progress = useGameStore((s) => s.progress);
  const setHelmet = useGameStore((s) => s.setHelmet);
  const available = new Set(unlockedCosmetics(progress));
  return (
    <Card title="Capacete" bodyClassName="p-4">
      <p className="mb-2 text-sm text-ink-300">O capacete escolhido vai no carro do seu piloto, na corrida e nas telas que mostram o carro.</p>
      <div role="radiogroup" aria-label="Capacete" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {HELMET_DESIGNS.map((design) => {
          const open = available.has(design.id);
          const selected = progress.helmet === design.id;
          const unlocker = ACHIEVEMENTS.find((a) => a.reward === design.id);
          return (
            <button
              key={design.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!open}
              onClick={() => setHelmet(design.id)}
              className={cx(
                'chamfer-br flex min-h-14 items-center gap-2 p-2 text-left transition-colors',
                selected ? 'bg-apex-500/15 shadow-ring-accent' : 'bg-ink-850 shadow-frame hover:bg-ink-800',
                !open && 'cursor-not-allowed',
              )}
            >
              <HelmetSwatch shell={design.shell ?? DEFAULT_SWATCH.shell} stripe={design.stripe ?? DEFAULT_SWATCH.stripe} pattern={design.pattern} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink-100">{design.name}</span>
                <span className="flex items-center gap-1 text-2xs text-ink-300">
                  {!open && <Lock size={12} aria-hidden className="shrink-0" />}
                  {open ? (selected ? 'Em uso' : design.description) : `Libera com: ${unlocker?.title ?? 'uma conquista'}`}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

export function AchievementsContent() {
  const progress = useGameStore((s) => s.progress);
  const unlocked = new Set(unlockedIds(progress));
  return (
    <div className="space-y-4">
      <PageHeader title="Conquistas" eyebrow={`${unlocked.size} de ${ACHIEVEMENTS.length} · guardadas neste aparelho, para todas as carreiras`} />
      <HelmetPicker />
      {ACHIEVEMENT_GROUPS.map((group) => {
        const list = ACHIEVEMENTS.filter((a) => a.group === group);
        const done = list.filter((a) => unlocked.has(a.id)).length;
        return (
          <Card key={group} title={`${ACHIEVEMENT_GROUP_INFO[group].name} · ${done}/${list.length}`} bodyClassName="p-4">
            <p className="mb-2 text-sm text-ink-400">{ACHIEVEMENT_GROUP_INFO[group].description}</p>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((a) => {
                const record = progress.achievements[a.id];
                const reward = a.reward ? HELMET_DESIGNS.find((h) => h.id === a.reward) : undefined;
                return (
                  <li key={a.id}>
                    <AchievementBadge
                      title={a.title}
                      description={a.description}
                      unlocked={record !== undefined}
                      secret={a.group === 'secret'}
                      meta={record ? `${formatDateTime(record.at)} · ${record.career}` : undefined}
                      reward={reward ? `Libera: ${reward.name.toLowerCase()}` : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

/** Dentro de uma carreira (na moldura do jogo). */
export function AchievementsScreen() {
  return <AchievementsContent />;
}

/** Pelo menu inicial, sem carreira carregada. */
export function MenuAchievementsScreen() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <Link to="/" className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
        <ArrowLeft size={18} aria-hidden />
        Menu principal
      </Link>
      <AchievementsContent />
    </main>
  );
}

/** Para avisos: o título de uma conquista pelo id. */
export function achievementTitle(id: Parameters<typeof achievementInfo>[0]): string {
  return achievementInfo(id).title;
}
