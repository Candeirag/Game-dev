/**
 * A raiz dos anúncios na interface (Fase 9), montada uma vez em `App.tsx`:
 *
 * - registra o anúncio de teste na ponte (`connectSandboxAds`, em `src/platform/ads.ts`): sem ele, a
 *   ponte responde "sem anúncio" e nenhuma recompensa sai;
 * - registra o cartão de consentimento (`connectAdConsent`), que qualquer tela pede por `askAdConsent`;
 * - na virada de temporada em que o anúncio entre temporadas só não viria por falta de resposta,
 *   mostra o cartão (antes do primeiro anúncio, nunca depois). Responder não mostra anúncio nenhum
 *   na hora: o primeiro vem na próxima virada ou quando o jogador pedir uma recompensa. A virada é a
 *   que a store do jogo faz (`afterSeasonStart` → `maybeShowInterstitial`, que conta em
 *   `seasonStartChecks`): abrir um save da mesma carreira um ano à frente troca a temporada, mas não
 *   é virada e não pergunta nada.
 *
 * Quem decide se um anúncio aparece é a store da loja (`adPolicy.ts`); aqui só se desenha. Sem a flag
 * `ads` (o build normal), nada é registrado e nada é desenhado.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { isSandboxStore } from '@/config/store';
import { type SandboxAdResult, connectSandboxAds } from '@/platform/ads';
import { useGameStore } from '@/store/gameStore';
import { adContext, useShopStore } from '@/store/shopStore';
import { monetizationUi } from '../monetization';
import { AdConsentDialog } from './AdConsentDialog';
import { type ConsentAnswer, type ConsentReason, askAdConsent, connectAdConsent, interstitialWaitsForConsent } from './consent';
import { type ActiveTestAd, TestAdDialog } from './TestAdDialog';

export function AdHost() {
  return monetizationUi().ads ? <AdLayer /> : null;
}

function AdLayer() {
  const acceptAds = useShopStore((s) => s.acceptAds);
  const declineAds = useShopStore((s) => s.declineAds);
  const [ad, setAd] = useState<ActiveTestAd | null>(null);
  const [consent, setConsent] = useState<ConsentReason | null>(null);
  const pendingAd = useRef<((result: SandboxAdResult) => void) | null>(null);
  const pendingConsent = useRef<((answer: ConsentAnswer) => void) | null>(null);

  useEffect(() => {
    if (!isSandboxStore()) return;
    connectSandboxAds(
      (kind) =>
        new Promise<SandboxAdResult>((resolve) => {
          // A store nunca pede dois anúncios juntos; se pedisse, o de antes termina sem recompensa.
          pendingAd.current?.('dismissed');
          pendingAd.current = resolve;
          setAd({ kind, startedAt: Date.now() });
        }),
    );
    return () => {
      connectSandboxAds(null);
      pendingAd.current?.('dismissed');
      pendingAd.current = null;
    };
  }, []);

  useEffect(() => {
    connectAdConsent(
      (reason) =>
        new Promise<ConsentAnswer>((resolve) => {
          pendingConsent.current?.('later');
          pendingConsent.current = resolve;
          setConsent(reason);
        }),
    );
    return () => {
      connectAdConsent(null);
      pendingConsent.current?.('later');
      pendingConsent.current = null;
    };
  }, []);

  useEffect(
    () =>
      useShopStore.subscribe((state, previous) => {
        if (state.seasonStartChecks === previous.seasonStartChecks) return;
        // Depois do pedido do anúncio entre temporadas, que acabou de ser feito: a pergunta não atropela
        // nada. Com um aviso do jogo na tela, a store do jogo nem pede o anúncio, e o cartão também espera.
        window.setTimeout(() => {
          if (useShopStore.getState().busy || useGameStore.getState().notice || !interstitialWaitsForConsent(adContext())) return;
          void askAdConsent('interstitial');
        }, 0);
      }),
    [],
  );

  const closeAd = useCallback((result: SandboxAdResult) => {
    const resolve = pendingAd.current;
    pendingAd.current = null;
    setAd(null);
    resolve?.(result);
  }, []);

  const answerConsent = useCallback(
    (answer: ConsentAnswer) => {
      if (answer === 'granted') acceptAds();
      if (answer === 'denied') declineAds();
      const resolve = pendingConsent.current;
      pendingConsent.current = null;
      setConsent(null);
      resolve?.(answer);
    },
    [acceptAds, declineAds],
  );

  return (
    <>
      <AdConsentDialog reason={consent} onAnswer={answerConsent} />
      <TestAdDialog ad={ad} onClose={closeAd} />
    </>
  );
}
