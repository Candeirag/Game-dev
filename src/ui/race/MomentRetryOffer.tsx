/**
 * "Rever o lance" (Fase 9): depois de um lance do jogador que deu errado, quem tem a ficha de revisão
 * pode voltar a corrida a esse lance e decidir de novo. Aqui não há anúncio nenhum: a ficha foi ganha
 * antes do fim de semana, e com a corrida aberta nenhum anúncio aparece (nem é pedido).
 *
 * Só aparece com a flag `ads`, com a ficha guardada, depois de um desfecho ruim já mostrado na tela e
 * dentro do limite por corrida: quem confere é o motor (`momentRetryCheck`, pela store). O texto mostra
 * a chance que a opção tinha (a mesma que resolveu o lance e que vale de novo) e avisa que a ficha é
 * gasta. "Seguir sem rever" tem o mesmo peso e esconde a oferta deste lance.
 */
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useMomentRetry } from '@/store/shopStore';
import { Button, cx } from '@/ui/kit';
import { monetizationUi } from '../monetization';
import { MOMENT_RETRY_OFFER_TEXT, momentRetryOfferDetail } from '../rewards/rewardTexts';

export interface MomentRetryOfferProps {
  /**
   * O lance que a tela já mostrou por último (volta e tipo), ou null. A oferta só aparece quando é o
   * mesmo lance que o motor deixa rever: o desfecho chega primeiro, a oferta depois.
   */
  shown: { lap: number; kind: string } | null;
  /** Depois de refazer: a tela volta ao ponto do lance (a imagem e a tarja da pergunta). */
  onRetried: () => void;
  className?: string;
}

export function MomentRetryOffer(props: MomentRetryOfferProps) {
  if (!monetizationUi().ads) return null;
  return <Offer {...props} />;
}

function Offer({ shown, onRetried, className }: MomentRetryOfferProps) {
  const check = useMomentRetry();
  const tokens = useGameStore((state) => state.career?.shop.momentRetryTokens ?? 0);
  const [skipped, setSkipped] = useState<string | null>(null);
  const moment = check?.allowed ? check.moment : null;
  if (!check || !moment || !shown || shown.lap !== moment.lap || shown.kind !== moment.kind) return null;
  const key = `${moment.lap}:${moment.kind}:${check.retry}`;
  if (skipped === key) return null;

  const retry = () => {
    useGameStore.getState().retryMoment();
    // Sem a revisão em aberto, a store não refez nada (o aviso dela explica): a tela fica como está.
    if (useGameStore.getState().pendingMomentRetry !== null) onRetried();
  };

  return (
    <section
      aria-label={MOMENT_RETRY_OFFER_TEXT.title}
      className={cx('overlay space-y-2 px-2 py-2 text-xs text-ink-100 shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-overlay)]', className)}
    >
      <p className="flex items-center gap-1 font-semibold text-gold-400">
        <RotateCcw size={14} aria-hidden className="shrink-0" />
        {MOMENT_RETRY_OFFER_TEXT.title}
      </p>
      <p className="leading-snug">{momentRetryOfferDetail(moment, tokens)}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={retry}>{MOMENT_RETRY_OFFER_TEXT.confirm}</Button>
        <Button onClick={() => setSkipped(key)}>{MOMENT_RETRY_OFFER_TEXT.skip}</Button>
      </div>
    </section>
  );
}
