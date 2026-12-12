/**
 * Textos da Loja (Fase 9): o que cada compra entrega, a confirmação, o PIN, os resultados e os
 * limites do investimento. Ficam juntos para serem conferidos de uma vez (`tests/shopScreen.test.ts`):
 * nada de pressa, sorte ou apelo, nenhum texto pede para abrir mão do reembolso, textos sem gênero
 * para "você" e nenhum nome de loja de verdade ("a loja de aplicativos").
 *
 * O preço (dinheiro de verdade, que a loja informa) e o dinheiro do jogo nunca aparecem na mesma
 * frase: o preço vai na etiqueta "Preço" (`PriceTag`) e o dinheiro do jogo, numa linha que começa
 * por "Dinheiro do jogo".
 */
import { CASH_PACKS } from '@/config/balance';
import { GUARDIAN_RULES, PRODUCTS, type ProductId } from '@/config/store';
import { CASH_PACK_INFO, PREMIUM_INFO, type ShopItem, type ShopItemKind, shopCollection, shopItem } from '@/data/shop';
import type { CashPackId } from '@/domain/schemas';
import { counted } from '@/domain/text';

/** O tipo do produto, em palavra, para o alto do cartão e da confirmação. */
export const KIND_LABELS: Readonly<Record<ShopItemKind | 'collection' | 'premium' | 'cash-pack', string>> = {
  helmet: 'Capacete',
  suit: 'Macacão',
  livery: 'Pintura do kart e do carro',
  number: 'Número do carro',
  celebration: 'Comemoração',
  collection: 'Coleção',
  premium: 'Premium',
  'cash-pack': 'Dinheiro do jogo',
};

/** Os títulos das seções da aba Visual, na ordem em que aparecem. */
export const VISUAL_SECTIONS: readonly { kind: ShopItemKind; title: string }[] = [
  { kind: 'helmet', title: 'Capacetes' },
  { kind: 'suit', title: 'Macacões' },
  { kind: 'livery', title: 'Pinturas' },
  { kind: 'number', title: 'Número do carro' },
  { kind: 'celebration', title: 'Comemorações no pódio' },
];

const ON_DEVICE = 'para todas as carreiras deste aparelho';

/** O que um item de visual entrega, numa linha (a lista exata, mostrada antes da compra). */
export function itemDelivers(item: ShopItem): string {
  switch (item.kind) {
    case 'helmet':
    case 'suit':
      return `${item.name}, ${ON_DEVICE}.`;
    case 'livery':
      return `${item.name}, no kart e no carro, ${ON_DEVICE}.`;
    case 'number':
      return `Escolher o número do carro, de ${item.design.min} a ${item.design.max}, ${ON_DEVICE}.`;
    case 'celebration':
      return `${item.name} nos pódios, ${ON_DEVICE}.`;
  }
}

/** Uma linha com o valor de um pacote nesta carreira. `amount` já vem escrito no dinheiro do jogo. */
export function cashPackLine(amount: string): string {
  return `Dinheiro do jogo nesta carreira: ${amount}`;
}

/**
 * O que a compra entrega, linha por linha: a lista do premium, os itens (a coleção, item por item) ou o
 * dinheiro do jogo do pacote. `cashAmount` é o valor do pacote nesta carreira, já escrito.
 */
export function productDelivers(productId: ProductId, cashAmount: string | null): string[] {
  const { grant } = PRODUCTS[productId];
  if (grant.kind === 'premium') return [...PREMIUM_INFO.includes];
  if (grant.kind === 'cash-pack') return cashAmount ? [cashPackLine(cashAmount)] : [CASH_PACK_INFO[grant.pack].description];
  if (shopCollection(productId)) return grant.items.flatMap((id) => shopItem(id)?.name ?? []);
  return grant.items.flatMap((id) => {
    const item = shopItem(id);
    return item ? [itemDelivers(item)] : [];
  });
}

/** O nome do produto para a confirmação ("Premium Dinastia", "Capacete Maré", "Investimento grande"). */
export function productTitle(productId: ProductId): string {
  const { grant } = PRODUCTS[productId];
  if (grant.kind === 'premium') return `Premium ${PREMIUM_INFO.name}`;
  if (grant.kind === 'cash-pack') return CASH_PACK_INFO[grant.pack].name;
  return shopCollection(productId)?.name ?? shopItem(productId)?.name ?? productId;
}

/** O tipo do produto, em palavra. */
export function productKind(productId: ProductId): string {
  const { grant } = PRODUCTS[productId];
  if (grant.kind === 'premium') return KIND_LABELS.premium;
  if (grant.kind === 'cash-pack') return KIND_LABELS['cash-pack'];
  if (shopCollection(productId)) return KIND_LABELS.collection;
  const item = shopItem(productId);
  return item ? KIND_LABELS[item.kind] : '';
}

/** Os textos que ficam perto do botão de comprar: quem cobra e o direito de desistir. */
export const PURCHASE_TERMS = {
  store: 'A compra é feita pela sua conta da loja de aplicativos, que cobra e guarda o recibo.',
  withdraw: 'Você pode desistir em até 7 dias pedindo o reembolso à loja de aplicativos.',
} as const;

/** O que sai do jogo se a compra for reembolsada. */
export function refundEffect(productId: ProductId): string {
  const { grant } = PRODUCTS[productId];
  if (grant.kind === 'premium') return 'Se o reembolso sair, o premium deixa de valer neste aparelho.';
  if (grant.kind === 'cash-pack') return 'Se o reembolso sair, o dinheiro do jogo sai da carreira que o recebeu, mesmo que o caixa fique negativo.';
  return grant.items.length > 1
    ? 'Se o reembolso sair, os itens saem deste aparelho e o visual volta ao padrão.'
    : 'Se o reembolso sair, o item sai deste aparelho e o visual volta ao padrão.';
}

export const PIN_TEXTS = {
  title: 'PIN dos responsáveis',
  label: 'Digite o PIN dos responsáveis',
  hint: 'Neste aparelho, cada compra pede o PIN de um responsável.',
  forgot: 'Esqueceu o PIN? Em Ajustes, Responsáveis.',
  wrong: (attemptsLeft: number) =>
    `PIN errado. ${attemptsLeft === 1 ? 'Resta' : 'Restam'} ${counted(attemptsLeft, 'tentativa', 'tentativas')} antes do bloqueio.`,
  length: GUARDIAN_RULES.PIN_LENGTH,
} as const;

export const SETUP_TEXTS = {
  title: 'Falta o PIN dos responsáveis',
  body: `Antes da primeira compra, um responsável cria um PIN de ${GUARDIAN_RULES.PIN_LENGTH} dígitos em Ajustes, Responsáveis. Depois disso, cada compra pede esse PIN.`,
  go: 'Ir para Responsáveis',
} as const;

/** Botões de recusar: o mesmo peso de comprar, sem frase que faça a pessoa se sentir mal por recusar. */
export const DECLINE = 'Agora não';
export const BUY = 'Comprar';

export const WAITING_STORE = 'Esperando a resposta da loja de aplicativos…';

/**
 * O crédito guarda o pacote, não o valor: o dinheiro do jogo sai da vaga mais cara da categoria da
 * carreira em que ele entra, na hora de aplicar. Dito antes do toque em "Aplicar" e em toda compra
 * que pode virar crédito (guardada ou com o pagamento ainda em análise).
 */
export const CREDIT_VALUE_NOTE =
  'O valor do crédito sai da categoria da carreira em que ele entrar, na hora de aplicar: pode ser diferente do valor mostrado na compra.';

export const RESULT_TEXTS = {
  purchasedTitle: 'Compra concluída',
  cancelledTitle: 'Compra cancelada',
  cancelled: 'Nada foi cobrado.',
  pendingTitle: 'Pagamento em análise',
  failedTitle: 'A compra não foi concluída',
  blockedTitle: 'Compra indisponível',
  guardianTitle: 'Compras bloqueadas pelos responsáveis',
  premium: `O premium ${PREMIUM_INFO.name} já vale neste aparelho.`,
  items: 'Já é seu: use na aba Visual, quando quiser.',
  cashCredited: (amount: string) => `${cashPackLine(amount)}, já no caixa.`,
  cashPending: `A compra ficou guardada como crédito: entra numa carreira quando você aplicar, aqui no Investimento. O crédito não expira. ${CREDIT_VALUE_NOTE}`,
} as const;

export const RESTORE_TEXTS = {
  title: 'Restaurar compras',
  body: 'O premium e os itens de visual comprados com a mesma conta da loja de aplicativos voltam a valer neste aparelho. Não precisa de login nem de PIN.',
  button: 'Restaurar compras',
  busy: 'Restaurando…',
  done: (count: number) =>
    count === 0
      ? 'Nenhuma compra permanente nesta conta da loja.'
      : `Pronto: ${counted(count, 'compra permanente vale', 'compras permanentes valem')} neste aparelho.`,
} as const;

/** O que o dinheiro do jogo comprado não faz, e as regras dele. */
export const CASH_LIMITS: readonly string[] = [
  'Não substitui licença, reputação, idade nem experiência: cada vaga continua pedindo o mesmo.',
  'Não muda o interesse das equipes: o dinheiro paga a vaga, não convence ninguém a querer você.',
  'Não expira: entra no caixa da carreira e fica lá, como qualquer outro dinheiro do jogo. Um crédito comprado e ainda não aplicado também não expira.',
  `Vale só para a carreira aberta: cada save recebe no máximo ${counted(CASH_PACKS.MAX_PER_SAVE, 'pacote', 'pacotes')}${CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT ? ', contando os reembolsados' : ''}.`,
  'Não vale nos desafios nem no desafio semanal.',
];

/** "Restam 2 de 3 neste save." */
export function cashPacksLeft(left: number): string {
  return `${left === 1 ? 'Resta' : 'Restam'} ${left} de ${CASH_PACKS.MAX_PER_SAVE} neste save.`;
}

export const NO_CAREER_TEXTS = {
  title: 'O investimento entra numa carreira',
  body: 'Cada pacote vale uma parte do custo das vagas da categoria em que a carreira está, então o valor só aparece com a carreira aberta. Abra a carreira pelo menu principal e volte à loja pelo Mais.',
} as const;

/** Um pacote já comprado, esperando uma carreira. */
export function pendingCreditLine(packId: CashPackId, at: string): string {
  return `${CASH_PACK_INFO[packId].name}, comprado em ${at}`;
}

/**
 * Quanto um crédito guardado vale, mostrado antes de aplicar: o valor na carreira aberta (já escrito no
 * dinheiro do jogo) ou, sem carreira, a regra de onde o valor sai.
 */
export function pendingCreditValue(packId: CashPackId, amount: string | null): string {
  return amount === null ? CASH_PACK_INFO[packId].description : cashPackLine(amount);
}

/** A folha de compra da loja simulada (registrada na raiz do aplicativo). */
export const SANDBOX_SHEET_TEXTS = {
  kicker: 'Loja de teste',
  title: 'Compra de teste',
  notice: 'Compra de teste: nada é cobrado.',
  confirm: 'Confirmar',
  cancel: 'Cancelar',
  simulate: 'Para testar os outros caminhos da loja:',
  pending: 'Simular pagamento pendente',
  fail: 'Simular falha',
} as const;
