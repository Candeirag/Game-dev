/**
 * O cartão de consentimento dos anúncios (Fase 9), pedido por qualquer tela: a raiz da interface
 * (`AdHost`) registra quem desenha o cartão, e quem precisa perguntar chama `askAdConsent`.
 *
 * O cartão aparece antes do primeiro anúncio, nunca depois: no botão de uma recompensa de anúncio
 * (`watchRewardedWithConsent`) e na virada de temporada em que o anúncio entre temporadas viria
 * (`AdHost`). Aceitar e recusar têm o mesmo peso; fechar sem responder deixa a pergunta para depois.
 * Nada é dado por aceitar. Quem já respondeu não vê o cartão de novo: muda em Privacidade e anúncios.
 *
 * Quem grava a resposta é a store da loja (`acceptAds`, `declineAds`); aqui só se pergunta.
 */
import { AD_POLICY } from '@/config/store';
import { type AdContext, type RewardedKind, canShowAd } from '@/store/adPolicy';
import { type RewardedResult, rewardedView, useShopStore } from '@/store/shopStore';

/** 'later': o cartão foi fechado sem resposta (ou não havia como perguntar); nada mudou. */
export type ConsentAnswer = 'granted' | 'denied' | 'later';

/** Por que o cartão apareceu: muda uma frase dele. */
export type ConsentReason = 'rewarded' | 'interstitial';

export type ConsentPresenter = (reason: ConsentReason) => Promise<ConsentAnswer>;

let presenter: ConsentPresenter | null = null;

/** A raiz da interface registra aqui o cartão (e tira, ao sair). */
export function connectAdConsent(next: ConsentPresenter | null): void {
  presenter = next;
}

/**
 * Pergunta, se ainda não foi perguntado. Quem já respondeu recebe a resposta guardada, sem cartão
 * nenhum: o cartão não insiste.
 */
export async function askAdConsent(reason: ConsentReason): Promise<ConsentAnswer> {
  const consent = useShopStore.getState().guardian.adConsent;
  if (consent !== 'unasked') return consent;
  if (!presenter) return 'later';
  return presenter(reason);
}

/**
 * O botão de uma recompensa de anúncio: o cartão de consentimento antes, se faltar a resposta, e
 * depois o anúncio pela store (que confere tudo de novo e só entrega no fim). Sem o aceite, nenhum
 * anúncio aparece e nada é entregue.
 */
export async function watchRewardedWithConsent(kind: RewardedKind): Promise<RewardedResult> {
  // O premium que recebe sem anúncio (`AD_REWARDS.PREMIUM_WITHOUT_AD`) não precisa de aceite nenhum.
  if (rewardedView(kind).needsConsent) {
    const answer = await askAdConsent('rewarded');
    if (answer !== 'granted') return { status: 'blocked', reason: 'no-consent' };
  }
  return useShopStore.getState().watchRewarded(kind);
}

/**
 * Na virada de temporada, o anúncio entre temporadas só não vem por falta de resposta ao cartão?
 * Então é a hora de perguntar (antes do primeiro anúncio, nunca depois). Confere as mesmas regras da
 * política (`canShowAd`) como se o aceite já existisse: com a corrida aberta, um momento marcante por
 * ver, o premium, os anúncios bloqueados pelos responsáveis ou fora da frequência, nada se pergunta.
 * Só no modelo de aceite explícito ('opt-in'); quem já respondeu não é perguntado de novo.
 */
export function interstitialWaitsForConsent(context: AdContext, model: 'opt-in' | 'notice' = AD_POLICY.CONSENT_MODEL): boolean {
  if (model !== 'opt-in' || context.guardian.adConsent !== 'unasked') return false;
  return canShowAd('interstitial', { ...context, guardian: { ...context.guardian, adConsent: 'granted' } }).allowed;
}
