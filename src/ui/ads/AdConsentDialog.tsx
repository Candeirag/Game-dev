/**
 * O cartão de consentimento dos anúncios (Fase 9), antes do primeiro anúncio. Diz o que os anúncios
 * são (não personalizados, iguais para todos), o que muda sem eles e que nada é dado por aceitar.
 * Aceitar e recusar são o mesmo botão, do mesmo tamanho, lado a lado; fechar sem responder deixa a
 * pergunta para depois. O aviso de que dá para mudar em Ajustes vai no próprio cartão.
 */
import { Megaphone } from 'lucide-react';
import { useRef } from 'react';
import { AD_CONSENT_TEXT } from '@/data/legal';
import { Button, Dialog } from '@/ui/kit';
import type { ConsentAnswer, ConsentReason } from './consent';

const REASON_TEXT: Record<ConsentReason, string> = {
  rewarded: 'A recompensa que você pediu vem depois de um anúncio curto. Para ele aparecer, os anúncios precisam do seu aceite.',
  interstitial: 'Com o aceite, aparece um anúncio curto entre uma temporada e outra e quando você pedir uma recompensa de anúncio.',
};

export function AdConsentDialog({ reason, onAnswer }: { reason: ConsentReason | null; onAnswer: (answer: ConsentAnswer) => void }) {
  // Saindo (esmaecendo), o cartão continua com o texto que tinha.
  const last = useRef<ConsentReason>(reason ?? 'interstitial');
  if (reason) last.current = reason;
  return (
    <Dialog
      open={reason !== null}
      onClose={() => onAnswer('later')}
      // Tocar fora não conta como resposta: o cartão fecha pelo botão de fechar (fica para depois) ou por uma das duas escolhas.
      dismissable={false}
      kicker="Antes do primeiro anúncio"
      title="Anúncios no jogo"
      actions={
        <>
          <Button onClick={() => onAnswer('granted')}>Aceitar anúncios</Button>
          <Button onClick={() => onAnswer('denied')}>Recusar anúncios</Button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <Megaphone size={28} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-ink-300" />
        <div className="min-w-0 space-y-2 text-sm leading-snug text-ink-100">
          <p>{AD_CONSENT_TEXT.what}</p>
          <p>{REASON_TEXT[last.current]}</p>
          {/* Sem prêmio e com volta: antes do texto longo, para caber sem rolar na tela deitada. */}
          <p className="text-xs font-semibold text-ink-200">
            {AD_CONSENT_TEXT.noPrize} {AD_CONSENT_TEXT.change}
          </p>
          <p className="text-xs text-ink-300">{AD_CONSENT_TEXT.without}</p>
        </div>
      </div>
    </Dialog>
  );
}
