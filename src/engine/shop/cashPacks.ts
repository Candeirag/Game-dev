/**
 * Pacotes de dinheiro do jogo (Fase 9): a única venda que mexe em resultado, por isso com regras.
 *
 * O motor não sabe o que é compra: recebe "a loja confirmou esta transação" de quem conferiu o
 * direito (a store) e só então credita. Aqui ficam o valor de cada pacote, o limite por save, o
 * crédito e o estorno. Nada disto tem sorteio: o valor mostrado antes da compra é o que entra, e
 * comprar não mexe na sorte de ninguém.
 *
 * O dinheiro comprado é caixa comum: paga a vaga porque entra na conta que a equipe faz para saber
 * se o piloto banca a temporada, e só nela. Licença, idade, reputação, experiência e o interesse de
 * cada equipe não leem o caixa e continuam valendo como sempre. Ele também nunca expira: não há
 * regra de tempo que o tire do caixa.
 */
import { CASH_PACK_IDS, type CareerState, type CashPackId, type CashPackRecord } from '@/domain/schemas';
import { CASH_PACKS } from '@/config/balance';
import { categoryByTier, getCategory } from '@/data/categories';
import { post } from '../career/economy';

/** Texto do lançamento de cada pacote no extrato. O da categoria (a chave) é um só para os três. */
const packLabel: Record<CashPackId, string> = {
  investimento: 'Investimento',
  'investimento-grande': 'Investimento',
  'patrocinador-da-familia': 'Patrocinador da família',
};

/**
 * A vaga mais cara do campeonato que a carreira acompanha: o do piloto ou, para quem virou
 * dirigente, o da equipe que comanda (`career.categoryId` vale para os dois). Onde a vaga não é
 * paga (no topo, as equipes pagam salário), vale a do degrau de baixo: sem isso, o pacote valeria
 * menos justo para quem chegou mais longe.
 */
function referenceSeatCost(career: CareerState): number {
  let category = getCategory(career.categoryId);
  for (;;) {
    const seat = Math.max(...category.economy.seatCost);
    if (seat > 0) return seat;
    const below = categoryByTier(category.tier - 1);
    if (!below) return 0;
    category = below;
  }
}

/**
 * Quanto o pacote vale nesta carreira, agora. Sai só da categoria atual e da tabela: a tela mostra
 * este valor antes da compra e é exatamente ele que `applyCashPack` credita.
 */
export function cashPackAmount(career: CareerState, packId: CashPackId): number {
  return Math.max(CASH_PACKS.MIN_AMOUNT, Math.round(referenceSeatCost(career) * CASH_PACKS.SEAT_SHARE[packId]));
}

/**
 * Quanto os pacotes estornados deste save tiraram do caixa, somados. Sobe o teto do acordo com os
 * credores na virada (`DEBT_SETTLEMENT.REFUNDED_PACKS_SHARE`): a dívida do estorno não é perdoada.
 */
export function refundedCashPackTotal(career: CareerState): number {
  return career.shop.cashPacks.reduce((total, pack) => (pack.refunded ? total + pack.amount : total), 0);
}

/** Pacotes que já contam no limite deste save (os estornados contam ou não conforme a tabela). */
export function cashPacksUsed(career: CareerState): number {
  return career.shop.cashPacks.filter((pack) => CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT || !pack.refunded).length;
}

/**
 * Esta carreira ainda pode receber um pacote? `left` é quantos cabem até o limite do save. Em
 * desafio e no desafio semanal não cabe nenhum: ali todos partem do mesmo ponto, e o dinheiro
 * comprado desfaria a comparação.
 */
export function cashPackAvailability(career: CareerState): { allowed: boolean; left: number; reason: string | null } {
  if (career.gameMode.kind !== 'career') return { allowed: false, left: 0, reason: 'Os pacotes de dinheiro não valem em desafios nem no desafio semanal.' };
  const left = Math.max(0, CASH_PACKS.MAX_PER_SAVE - cashPacksUsed(career));
  if (left === 0) return { allowed: false, left, reason: `Esta carreira já recebeu os ${CASH_PACKS.MAX_PER_SAVE} pacotes de dinheiro que cabem em um save.` };
  return { allowed: true, left, reason: null };
}

/** Etapa em que o lançamento fica registrado: a próxima a correr ou, com a temporada fechada, a última. */
function ledgerRound(career: CareerState): number {
  return Math.min(career.calendar.length, career.nextRoundIndex + 1);
}

/**
 * Credita um pacote já confirmado pela loja. Repetir a mesma transação não credita de novo (a loja
 * pode entregar a mesma compra mais de uma vez, e a store reaplica o que ficou pendente): é pelo id
 * que se sabe que já entrou, mesmo que a compra tenha sido estornada depois.
 */
export function applyCashPack(career: CareerState, purchase: { transactionId: string; packId: CashPackId }): CareerState {
  const { transactionId, packId } = purchase;
  // O id é a chave do crédito e do estorno. Ao abrir, o save acerta símbolos de moeda e plurais
  // antigos de todo texto gravado: um id com esses sinais seria reescrito e deixaria de bater com o
  // da loja, e a mesma compra entraria duas vezes. Nenhuma loja usa esses sinais nos ids.
  if (transactionId.length === 0 || /[\s€$()]/.test(transactionId)) throw new Error('Compra sem identificação válida da loja.');
  if (!CASH_PACK_IDS.includes(packId)) throw new Error(`Pacote de dinheiro desconhecido: ${String(packId)}.`);
  if (career.shop.cashPacks.some((pack) => pack.transactionId === transactionId)) return career;
  const availability = cashPackAvailability(career);
  if (!availability.allowed) throw new Error(availability.reason ?? 'Esta carreira não pode receber um pacote de dinheiro.');

  const amount = cashPackAmount(career, packId);
  const round = ledgerRound(career);
  const record: CashPackRecord = { transactionId, packId, amount, season: career.season, round, refunded: false };
  return {
    ...career,
    finance: post(career.finance, career.season, round, 'store-investment', amount, packLabel[packId]),
    shop: { ...career.shop, cashPacks: [...career.shop.cashPacks, record] },
  };
}

/**
 * Desfaz as compras que a loja estornou: o valor creditado sai do caixa e o registro fica marcado.
 * Ids que este save não conhece e compras já estornadas são ignorados, então a mesma lista pode
 * chegar quantas vezes for. Sai o valor inteiro, mesmo que o dinheiro já tenha sido gasto: o caixa
 * pode ficar negativo, o que no jogo é dívida comum (juros no fechamento, acordo com os credores),
 * e a carreira segue jogável.
 */
export function refundCashPacks(career: CareerState, transactionIds: readonly string[]): CareerState {
  const wanted = new Set(transactionIds);
  const refunding = career.shop.cashPacks.filter((pack) => wanted.has(pack.transactionId) && !pack.refunded);
  if (refunding.length === 0) return career;
  const round = ledgerRound(career);
  let finance = career.finance;
  for (const pack of refunding) finance = post(finance, career.season, round, 'store-investment', -pack.amount, 'Estorno de compra');
  return {
    ...career,
    finance,
    shop: { ...career.shop, cashPacks: career.shop.cashPacks.map((pack) => (refunding.includes(pack) ? { ...pack, refunded: true } : pack)) },
  };
}
