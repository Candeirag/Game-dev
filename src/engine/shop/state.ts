/**
 * Estado da loja dentro da carreira (Fase 9): o que vai para o save (`career.shop`).
 *
 * Aqui só o estado vazio. Os pacotes de dinheiro (crédito, limite e estorno) e as recompensas de
 * anúncio têm os seus módulos nesta pasta. O motor não sabe o que é compra nem anúncio: recebe "o
 * jogador comprou" e "o jogador resgatou" de quem conferiu o direito (a store).
 */
import type { ShopState } from '@/domain/schemas';

/**
 * A loja de uma carreira que nunca comprou nem resgatou nada. Os contadores das recompensas de
 * anúncio valem para uma temporada: nascem na temporada em que a carreira está.
 */
export function emptyShop(season: number): ShopState {
  return { cashPacks: [], adRewards: { season, sponsorOffers: 0, recoveries: 0 }, momentRetryTokens: 0 };
}
