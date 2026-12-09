/**
 * As recompensas de anúncio na interface (Fase 9): a ficha de revisão de lance e a proposta de
 * patrocínio a mais, entre uma etapa e outra, e a recuperação mais rápida de lesão, na tela do piloto.
 *
 * Cada pedido é opcional e discreto: dois botões do mesmo peso ("Assistir a um anúncio: …" e "Agora
 * não"), a recompensa escrita antes (a prévia do motor é a entrega), os limites escritos, e nunca o
 * passo principal da tela. Só aparecem no build com a flag `ads` (ou, as que o premium recebe sem
 * anúncio, com a flag `premium`) e quando a store diz que cabem (`useRewarded`: há o que receber e um
 * caminho para receber). A ficha de revisão pede anúncio sempre, até no premium: só com a flag `ads`.
 * Nenhum deles aparece com o fim de semana aberto: a política não deixa anúncio nenhum do começo do fim
 * de semana ao fim da etapa.
 */
import type { ReactNode } from 'react';
import { getNextEvent } from '@/engine';
import { useGameStore } from '@/store/gameStore';
import { useRewarded } from '@/store/shopStore';
import { Button, Card, cx } from '@/ui/kit';
import { formatMoney } from '../format';
import { monetizationUi } from '../monetization';
import {
  heldTokensLine,
  MOMENT_RETRY_TOKEN_TEXT,
  momentRetryLimits,
  NOT_NOW,
  RECOVERY_TEXT,
  recoveryDetail,
  recoveryLabel,
  SPONSOR_OFFER_TEXT,
  sponsorOfferDetail,
  sponsorOfferLabel,
} from './rewardTexts';
import { notNowKey, useNotNow, useRewardRequest } from './useRewardRequest';

/* ---------------- Entre etapas (tela do fim de semana) ---------------- */

/**
 * As recompensas de antes do fim de semana: a ficha de revisão e a proposta a mais. Só entre etapas e
 * sem decisão pendente: as decisões (algumas de aperto de dinheiro) vêm antes, sozinhas. Com uma
 * decisão na mesa (a proposta extra chega assim), fica só a linha do resultado do último pedido.
 */
export function BetweenRoundsRewards() {
  const ui = monetizationUi();
  if (!ui.rewards) return null;
  return <BetweenRounds ads={ui.ads} />;
}

/** `ads`: o build tem anúncios. Sem eles, só a proposta a mais (que o premium recebe sem anúncio). */
function BetweenRounds({ ads }: { ads: boolean }) {
  const career = useGameStore((state) => state.career);
  if (!career || career.weekend !== null) return null;
  const round = getNextEvent(career)?.round;
  if (round === undefined) return null;
  const quiet = career.pendingEvents.length > 0;
  return (
    <div className="grid items-start gap-4 empty:hidden lg:grid-cols-2">
      {ads && <MomentRetryTokenCard careerId={career.id} season={career.season} round={round} quiet={quiet} tokens={career.shop.momentRetryTokens} />}
      <SponsorOfferCard careerId={career.id} season={career.season} round={round} quiet={quiet} />
    </div>
  );
}

interface RoundKey {
  careerId: string;
  season: number;
  round: number;
  /** Há decisão pendente: nenhum pedido, só o resultado do último. */
  quiet: boolean;
}

/** Ficha de revisão: um anúncio agora, uma nova tentativa de um lance que der errado na corrida. */
function MomentRetryTokenCard({ careerId, season, round, quiet, tokens }: RoundKey & { tokens: number }) {
  const view = useRewarded('momentRetry');
  const reward = useRewardRequest('momentRetry');
  const [hidden, dismiss] = useNotNow(notNowKey('momentRetry', careerId, season, round));
  if (quiet) return reward.message ? <ResultLine>{reward.message}</ResultLine> : null;
  // Com a ficha guardada, só a lembrança (sem anúncio nenhum).
  if (tokens > 0) {
    return (
      <Card title={MOMENT_RETRY_TOKEN_TEXT.title}>
        <p role="status" className="text-sm text-ink-200">
          {reward.granted ? MOMENT_RETRY_TOKEN_TEXT.granted : MOMENT_RETRY_TOKEN_TEXT.held}
        </p>
        <p className="mt-2 text-xs text-ink-400">{momentRetryLimits()}</p>
      </Card>
    );
  }
  if (!view.visible || hidden) return reward.message ? <ResultLine>{reward.message}</ResultLine> : null;
  return (
    <RewardPrompt
      title={MOMENT_RETRY_TOKEN_TEXT.title}
      watchLabel={MOMENT_RETRY_TOKEN_TEXT.watch}
      pending={reward.pending}
      message={reward.message}
      onWatch={() => void reward.request(MOMENT_RETRY_TOKEN_TEXT.granted)}
      onNotNow={dismiss}
    >
      <p className="text-sm text-ink-300">{MOMENT_RETRY_TOKEN_TEXT.what}</p>
      <p className="mt-2 text-xs text-ink-400">
        {MOMENT_RETRY_TOKEN_TEXT.when} {momentRetryLimits()}
      </p>
    </RewardPrompt>
  );
}

/** Mais uma proposta de patrocínio: o patrocinador e o valor escritos no botão, como vão chegar. */
function SponsorOfferCard({ careerId, season, round, quiet }: RoundKey) {
  const view = useRewarded('sponsorOffer');
  const reward = useRewardRequest('sponsorOffer');
  const [hidden, dismiss] = useNotNow(notNowKey('sponsorOffer', careerId, season, round));
  if (quiet) return reward.message ? <ResultLine>{reward.message}</ResultLine> : null;
  const offer = view.offer?.kind === 'sponsorOffer' ? view.offer.offer : null;
  if (!offer || !view.visible || hidden) return reward.message ? <ResultLine>{reward.message}</ResultLine> : null;
  return (
    <RewardPrompt
      title={SPONSOR_OFFER_TEXT.title}
      watchLabel={sponsorOfferLabel(offer.sponsor.name, formatMoney(offer.sponsor.perSeason, { compact: true }), view.withoutAd)}
      pending={reward.pending}
      message={reward.message}
      onWatch={() => void reward.request(SPONSOR_OFFER_TEXT.granted)}
      onNotNow={dismiss}
    >
      <p className="text-xs text-ink-400">{sponsorOfferDetail(offer.replaces)}</p>
    </RewardPrompt>
  );
}

/* ---------------- Tela do piloto: recuperação de lesão ---------------- */

/** Recuperar mais rápido: só com lesão de duas etapas ou mais e entre etapas (a prévia do motor decide). */
export function RecoveryReward() {
  if (!monetizationUi().rewards) return null;
  return <Recovery />;
}

function Recovery() {
  const career = useGameStore((state) => state.career);
  const view = useRewarded('recovery');
  const reward = useRewardRequest('recovery');
  const round = career ? (getNextEvent(career)?.round ?? 0) : 0;
  const [hidden, dismiss] = useNotNow(notNowKey('recovery', career?.id ?? '', career?.season ?? 0, round));
  const offer = view.offer?.kind === 'recovery' ? view.offer : null;
  if (!offer || !view.visible || hidden) return reward.message ? <ResultLine>{reward.message}</ResultLine> : null;
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-400">{recoveryDetail(offer.roundsNow, offer.roundsAfter)}</p>
      <RewardButtons
        watchLabel={recoveryLabel(offer.roundsNow, offer.roundsAfter, view.withoutAd)}
        pending={reward.pending}
        onWatch={() => void reward.request(RECOVERY_TEXT.granted)}
        onNotNow={dismiss}
      />
      {reward.message && <ResultLine>{reward.message}</ResultLine>}
    </div>
  );
}

/* ---------------- No grid: a ficha guardada ---------------- */

/** Antes da largada, a lembrança de que há ficha guardada. Sem anúncio e sem botão: só informa. */
export function HeldTokenLine() {
  if (!monetizationUi().ads) return null;
  return <HeldToken />;
}

function HeldToken() {
  const tokens = useGameStore((state) => state.career?.shop.momentRetryTokens ?? 0);
  if (tokens < 1) return null;
  return <p className="mt-2 text-sm text-ink-300">{heldTokensLine(tokens)}</p>;
}

/* ---------------- Peças ---------------- */

function RewardPrompt({
  title,
  watchLabel,
  pending,
  message,
  onWatch,
  onNotNow,
  children,
}: {
  title: string;
  watchLabel: string;
  pending: boolean;
  message: string | null;
  onWatch: () => void;
  onNotNow: () => void;
  children: ReactNode;
}) {
  return (
    <Card title={title}>
      {children}
      <RewardButtons watchLabel={watchLabel} pending={pending} onWatch={onWatch} onNotNow={onNotNow} className="mt-4" />
      {message && <ResultLine className="mt-2">{message}</ResultLine>}
    </Card>
  );
}

/** Os dois botões do mesmo peso: o mesmo tipo, a mesma largura e a mesma altura, lado a lado. */
function RewardButtons({
  watchLabel,
  pending,
  onWatch,
  onNotNow,
  className,
}: {
  watchLabel: string;
  pending: boolean;
  onWatch: () => void;
  onNotNow: () => void;
  className?: string;
}) {
  return (
    <div className={cx('grid grid-cols-2 items-stretch gap-2', className)}>
      <Button onClick={onWatch} disabled={pending}>
        {watchLabel}
      </Button>
      <Button onClick={onNotNow} disabled={pending}>
        {NOT_NOW}
      </Button>
    </div>
  );
}

function ResultLine({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={cx('text-sm text-ink-200', className)}>
      {children}
    </p>
  );
}
