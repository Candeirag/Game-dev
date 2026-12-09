/**
 * Onde a Loja (Fase 9) aparece. A rota e as entradas (menu principal e "Mais") só existem com a flag
 * `premium` ou `shop` ligada; no build normal, `/loja` cai no "volta ao início" e nenhum botão aparece.
 * Cada aba tem a sua flag: Dinastia com `premium`; Visual e Investimento com `shop`.
 */
import { type FeatureFlag, isFeatureEnabled } from '@/config/featureFlags';

export type ShopTab = 'dinastia' | 'visual' | 'investimento';

const TABS: readonly { value: ShopTab; label: string; flag: FeatureFlag }[] = [
  { value: 'dinastia', label: 'Dinastia', flag: 'premium' },
  { value: 'visual', label: 'Visual', flag: 'shop' },
  { value: 'investimento', label: 'Investimento', flag: 'shop' },
];

/** As abas deste build, na ordem em que aparecem. */
export function shopTabs(flagOn: (flag: FeatureFlag) => boolean = isFeatureEnabled): { value: ShopTab; label: string }[] {
  return TABS.filter((tab) => flagOn(tab.flag)).map(({ value, label }) => ({ value, label }));
}

/** A Loja existe neste build (rota e entradas)? */
export function shopRouteEnabled(flagOn: (flag: FeatureFlag) => boolean = isFeatureEnabled): boolean {
  return shopTabs(flagOn).length > 0;
}

/** O caminho da Loja: dentro da carreira ou no menu inicial (sem carreira). */
export function shopPath(hasCareer: boolean, tab?: ShopTab): string {
  const base = hasCareer ? '/loja' : '/menu/loja';
  return tab ? `${base}?tab=${tab}` : base;
}
