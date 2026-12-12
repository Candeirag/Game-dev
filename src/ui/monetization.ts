/**
 * O que da monetização (Fase 9) aparece na interface deste build. Sem nenhuma das três flags (o build
 * normal), nada aparece: Ajustes fica como era, as rotas novas não existem e nenhum anúncio de teste
 * é registrado. As flags valem pelo build (`src/config/featureFlags.ts`); o direito comprado é outra
 * conta, da store da loja.
 */
import { isFeatureEnabled } from '@/config/featureFlags';
import { isSandboxStore } from '@/config/store';

export interface MonetizationUi {
  /** Alguma parte da monetização existe neste build: Responsáveis e Privacidade e anúncios aparecem. */
  any: boolean;
  /** Há o que restaurar: o premium ou os itens de visual estão à venda. */
  restore: boolean;
  /** Anúncios: o cartão de consentimento, o anúncio de teste e as recompensas que pedem anúncio. */
  ads: boolean;
  /**
   * Os cartões de recompensa (proposta a mais, recuperação de lesão): com anúncio, ou sem ele no
   * premium (`AD_REWARDS.PREMIUM_WITHOUT_AD`). Um build com o premium e sem anúncios tem de mostrar o
   * que o cartão do premium promete; quem decide se cada cartão aparece é `useRewarded`.
   */
  rewards: boolean;
  /** Compras (premium ou loja): as regras de compra dos responsáveis valem. */
  purchases: boolean;
  /** Loja simulada: o painel "Modo de teste" de Ajustes. */
  sandbox: boolean;
}

export function monetizationUi(): MonetizationUi {
  const premium = isFeatureEnabled('premium');
  const shop = isFeatureEnabled('shop');
  const ads = isFeatureEnabled('ads');
  const any = premium || shop || ads;
  return { any, restore: premium || shop, ads, rewards: ads || premium, purchases: premium || shop, sandbox: any && isSandboxStore() };
}
