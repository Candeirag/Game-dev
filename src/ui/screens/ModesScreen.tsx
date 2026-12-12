/**
 * Modos de jogo (Fase 9, `/modos`): os desafios e o desafio semanal. A rota só existe com a flag
 * `premium`; sem a compra, os cartões aparecem bloqueados, com o caminho para a Loja.
 *
 * - Desafio: objetivo, regras, prazo e o que não vale (pacote de dinheiro e recompensa de anúncio),
 *   tudo de `challengeInfo` (o motor). "Começar" leva ao nascimento do desafio (`/new?desafio=…`).
 * - Desafio semanal: o mesmo para todo mundo. A semana sai do relógio da store (`currentWeek`), nunca
 *   do motor. Mostra o melhor resultado deste aparelho na semana e, só quando o ranking da loja
 *   existe (flag, plugin com ranking e id cadastrado), o botão "Ver ranking". Jogar não dá prêmio.
 */
import { ArrowLeft, CalendarDays, ListOrdered, Play, ShoppingBag, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { WEEKLY_CHALLENGE } from '@/config/balance';
import { isFeatureEnabled } from '@/config/featureFlags';
import { WEEKLY_CHALLENGE_TEXTS } from '@/data/challenges';
import { type ChallengeInfo, challengeCatalog } from '@/engine';
import { connectedGameServices, openWeeklyLeaderboard, storePlatform, weeklyLeaderboardId } from '@/platform/gameServices';
import { useGameStore } from '@/store/gameStore';
import { currentWeek, usePremium, useShopStore, useWeeklyBest } from '@/store/shopStore';
import { Button, Card, Chip, LockedCard } from '@/ui/kit';
import { birthSearch } from '../modes/modeRoutes';
import { MODES_TEXTS as T } from '../modes/modeTexts';
import { weekRange } from '../modes/weekDates';
import { shopPath } from '../shop/shopAccess';

/** As regras do desafio semanal, com os números da pontuação (`WEEKLY_CHALLENGE`). */
function weeklyRules(): readonly string[] {
  const { PER_PLACE, PER_POINT, PER_WIN } = WEEKLY_CHALLENGE.SCORE;
  return WEEKLY_CHALLENGE_TEXTS.rules({ perPlace: PER_PLACE, perPoint: PER_POINT, perWin: PER_WIN });
}

/** O ranking semanal da loja existe aqui? Flag ligada, loja, plugin com ranking e id cadastrado. */
function rankingAvailable(): boolean {
  if (!isFeatureEnabled('storeAchievements')) return false;
  const platform = storePlatform();
  return platform !== null && connectedGameServices()?.showLeaderboard !== undefined && weeklyLeaderboardId(platform) !== null;
}

export function ModesScreen() {
  const hasCareer = useGameStore((s) => s.career !== null);
  const premium = usePremium();
  // Até a loja ler as compras do aparelho, ninguém tem premium: esperar evita mostrar os cartões
  // bloqueados por um instante a quem comprou.
  const ready = useShopStore((s) => s.ready);
  if (!isFeatureEnabled('premium')) return <Navigate to="/" replace />;
  if (hasCareer) return <Navigate to="/dashboard" replace />;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <Link to="/" className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
        <ArrowLeft size={18} aria-hidden />
        {T.back}
      </Link>
      <div className="mb-4">
        <div className="text-2xs font-semibold uppercase tracking-[0.2em] text-apex-400">{T.eyebrow}</div>
        <h1 className="mt-1 font-display text-title font-bold uppercase leading-none tracking-wide text-ink-100">{T.title}</h1>
        {ready && <p className="mt-2 max-w-2xl text-sm leading-snug text-ink-300">{premium ? T.intro : T.lockedIntro}</p>}
      </div>
      {ready && (premium ? <OpenModes /> : <LockedModes />)}
    </main>
  );
}

/** Sem o Dinastia: os mesmos desafios, bloqueados, e o caminho para a Loja. */
function LockedModes() {
  const navigate = useNavigate();
  return (
    <div className="space-y-4">
      <Button className="max-w-full" onClick={() => navigate(shopPath(false, 'dinastia'))}>
        <ShoppingBag size={16} aria-hidden className="shrink-0" />
        {T.toShop}
      </Button>
      <ul className="grid gap-4 md:grid-cols-2" aria-label={T.title}>
        <li>
          <LockedCard title={T.weeklyTitle} summary={WEEKLY_CHALLENGE_TEXTS.objective} label={T.eyebrow} note={T.lockedNote} />
        </li>
        {challengeCatalog().map((challenge) => (
          <li key={challenge.id}>
            <LockedCard title={challenge.name} summary={challenge.objective} label={T.eyebrow} note={T.lockedNote} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Com o Dinastia: o desafio da semana e os desafios. */
function OpenModes() {
  return (
    <div className="space-y-4">
      <WeeklyModeCard />
      <section aria-labelledby="modos-desafios" className="space-y-2">
        <h2 id="modos-desafios" className="font-display text-xl font-semibold uppercase leading-none tracking-wide text-ink-200">
          {T.challengesTitle}
        </h2>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {challengeCatalog().map((challenge) => (
            <li key={challenge.id} className="min-w-0">
              <ChallengeModeCard challenge={challenge} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Uma lista curta com título: objetivo, regras, prazo. */
function Rules({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <div>
      <h3 className="text-2xs font-semibold uppercase tracking-wide text-ink-400">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm leading-snug text-ink-200">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function Fact({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h3 className="text-2xs font-semibold uppercase tracking-wide text-ink-400">{title}</h3>
      <p className="mt-1 text-sm leading-snug text-ink-200">{children}</p>
    </div>
  );
}

function ChallengeModeCard({ challenge }: { challenge: ChallengeInfo }) {
  const navigate = useNavigate();
  return (
    <Card title={challenge.name} className="h-full" bodyClassName="flex flex-col gap-4">
      <Fact title={T.objective}>{challenge.objective}</Fact>
      <Rules title={T.rules} items={challenge.rules} />
      {challenge.deadline && <Fact title={T.deadline}>{challenge.deadline}</Fact>}
      <p className="text-xs leading-snug text-ink-300">{T.notCounted}</p>
      <Button
        variant="secondary"
        className="mt-auto"
        aria-label={T.startChallengeLabel(challenge.name)}
        onClick={() => navigate(`/new${birthSearch({ kind: 'challenge', challengeId: challenge.id })}`)}
      >
        <Play size={16} aria-hidden className="shrink-0" />
        {T.startChallenge}
      </Button>
    </Card>
  );
}

function WeeklyModeCard() {
  const navigate = useNavigate();
  // A semana é lida uma vez ao abrir a tela: virar a semana com a tela aberta não troca o cartão.
  const [week] = useState(currentWeek);
  const best = useWeeklyBest(week);
  const [ranking] = useState(rankingAvailable);
  const [rankingFailed, setRankingFailed] = useState(false);

  async function openRanking() {
    setRankingFailed(false);
    const opened = await openWeeklyLeaderboard({ enabled: isFeatureEnabled('storeAchievements'), platform: storePlatform(), bridge: connectedGameServices() });
    if (!opened) setRankingFailed(true);
  }

  return (
    <Card
      title={T.weeklyTitle}
      tone="accent"
      action={
        <Chip size="sm" icon={<CalendarDays size={12} aria-hidden className="shrink-0" />}>
          {T.weeklyName(weekRange(week))}
        </Chip>
      }
      bodyClassName="grid gap-4 md:grid-cols-2"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <Fact title={T.objective}>{WEEKLY_CHALLENGE_TEXTS.objective}</Fact>
        <p className="text-xs leading-snug text-ink-300">{T.weeklyWhen}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Rules title={T.rules} items={weeklyRules()} />
        <p className="flex items-start gap-2 text-sm leading-snug text-ink-200">
          <Trophy size={16} aria-hidden className="mt-px shrink-0 text-ink-300" />
          <span>{best === null ? T.noBest : T.best(best)}</span>
        </p>
        <p className="text-xs leading-snug text-ink-300">{T.noPrize}</p>
        {rankingFailed && (
          <p role="status" className="text-xs leading-snug text-gold-400">
            {T.rankingFailed}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className="min-w-0 flex-1" onClick={() => navigate(`/new${birthSearch({ kind: 'weekly', week })}`)}>
            <Play size={16} aria-hidden className="shrink-0" />
            {T.startWeekly}
          </Button>
          {ranking && (
            <Button className="min-w-0 flex-1" onClick={() => void openRanking()}>
              <ListOrdered size={16} aria-hidden className="shrink-0" />
              {T.ranking}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
