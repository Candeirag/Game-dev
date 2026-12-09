/**
 * "Rever o lance" (Fase 9): depois de um lance do jogador que deu errado, quem tem a ficha de revisão
 * pode voltar a corrida a esse lance e decidir de novo. Aqui não há anúncio nenhum: a ficha foi ganha
 * antes do fim de semana, e com a corrida aberta nenhum anúncio aparece (nem é pedido).
 *
 * Só aparece com a flag `ads`, com a ficha guardada, depois de um desfecho ruim já mostrado na tela e
 * dentro do limite por corrida: quem confere é o motor (`momentRetryCheck`, pela store). O texto mostra
 * a chance que a opção tinha (a mesma que resolveu o lance e que vale de novo) e avisa que a ficha é
 * gasta. "Seguir sem rever" tem o mesmo peso e esconde a oferta deste lance.
 *
 * Na transmissão a oferta ocupa a tarja do pé da pista (depois da faixa do desfecho, no lugar do rádio,
 * dos eventos e do cartão do piloto); na cronometragem, fica logo abaixo da faixa do desfecho.
 */
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { MomentRecord } from '@/domain/schemas';
import { useGameStore } from '@/store/gameStore';
import { useMomentRetry } from '@/store/shopStore';
import { Button, cx } from '@/ui/kit';
import { monetizationUi } from '../monetization';
import { MOMENT_RETRY_OFFER_TEXT, momentRetryOfferDetail } from '../rewards/rewardTexts';

/** O lance que a tela já mostrou por último (volta e tipo), ou null. */
export type ShownMoment = Pick<MomentRecord, 'lap' | 'kind'> | null;

export interface MomentRetryOfferState {
  moment: MomentRecord;
  tokens: number;
  /** Volta a corrida ao lance (gasta a ficha). Verdadeiro se a store refez a corrida. */
  retry(): boolean;
  /** "Seguir sem rever": esconde a oferta deste lance. */
  skip(): void;
}

/**
 * A oferta de agora, ou null. Ela só aparece quando o lance que o motor deixa rever é o mesmo que a
 * tela já mostrou (o desfecho chega primeiro, a oferta depois), e some com "Seguir sem rever".
 */
export function useMomentRetryOffer(shown: ShownMoment): MomentRetryOfferState | null {
  const check = useMomentRetry();
  const tokens = useGameStore((state) => state.career?.shop.momentRetryTokens ?? 0);
  const [skipped, setSkipped] = useState<string | null>(null);
  const moment = check?.allowed ? check.moment : null;
  if (!monetizationUi().ads || !check || !moment || !shown || shown.lap !== moment.lap || shown.kind !== moment.kind) return null;
  const key = `${moment.lap}:${moment.kind}:${check.retry}`;
  if (skipped === key) return null;
  return {
    moment,
    tokens,
    retry: () => {
      useGameStore.getState().retryMoment();
      // Sem a revisão em aberto, a store não refez nada (o aviso dela explica): a tela fica como está.
      return useGameStore.getState().pendingMomentRetry !== null;
    },
    skip: () => setSkipped(key),
  };
}

export function MomentRetryOffer({ offer, onRetried, className }: { offer: MomentRetryOfferState; onRetried: () => void; className?: string }) {
  return (
    <section
      aria-label={MOMENT_RETRY_OFFER_TEXT.title}
      className={cx(
        'overlay w-full max-w-xl space-y-2 px-2 py-2 text-xs text-ink-100 shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-overlay)]',
        className,
      )}
    >
      <p className="flex items-center gap-1 font-semibold text-gold-400">
        <RotateCcw size={14} aria-hidden className="shrink-0" />
        {MOMENT_RETRY_OFFER_TEXT.title}
      </p>
      <p className="leading-snug">{momentRetryOfferDetail(offer.moment, offer.tokens)}</p>
      <div className="grid grid-cols-2 items-stretch gap-2">
        <Button
          onClick={() => {
            if (offer.retry()) onRetried();
          }}
        >
          {MOMENT_RETRY_OFFER_TEXT.confirm}
        </Button>
        <Button onClick={offer.skip}>{MOMENT_RETRY_OFFER_TEXT.skip}</Button>
      </div>
    </section>
  );
}
