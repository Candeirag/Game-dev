/**
 * Migração do save da versão 12 para a 13 (Fase 9 da grande atualização): loja e modo de jogo.
 *
 * A versão 13 acrescenta:
 * - `shop`, a loja da carreira: os pacotes de dinheiro creditados, as recompensas de anúncio usadas
 *   na temporada e as fichas de revisão de lance guardadas. Uma carreira de antes da loja nunca
 *   comprou nem resgatou nada: a lista fica vazia e os contadores, em zero, na temporada em que o
 *   save está (eles valem por temporada);
 * - `gameMode`, o modo de jogo. Toda carreira de antes da versão 13 é uma carreira normal (os
 *   desafios e o desafio semanal nasceram com ela).
 *
 * O lançamento `store-investment` também é da versão 13, mas nenhum save antigo o tem: o extrato não
 * muda. O que é do aparelho e da conta da loja (premium, itens de visual) não está no save.
 *
 * O estado vazio é escrito aqui de propósito, sem chamar `emptyShop` do motor: a migração é só de
 * dados e não pode mudar se o jogo um dia mudar o que é uma loja vazia. Pode rodar duas vezes sem
 * mudar nada na segunda.
 */
type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value);

export function migrateV12(data: Loose): Loose {
  const season = typeof data.season === 'number' ? data.season : 1;
  return {
    ...data,
    shop: isObject(data.shop) ? data.shop : { cashPacks: [], adRewards: { season, sponsorOffers: 0, recoveries: 0 }, momentRetryTokens: 0 },
    gameMode: isObject(data.gameMode) ? data.gameMode : { kind: 'career' },
  };
}
