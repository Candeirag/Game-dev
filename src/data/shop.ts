/**
 * Catálogo de visual da loja (Fase 9): capacetes, macacões, pinturas, o número à escolha, as
 * comemorações e as coleções, mais o nome e o resumo do premium e dos pacotes de dinheiro. Só
 * palavras e desenhos: o que cada produto custa e entrega está em `src/config/store.ts`.
 *
 * Nada daqui mexe em resultado de pista. Um item de visual muda como o piloto, o kart e o carro
 * aparecem, e mais nada. O que se compra fica no aparelho (fora do save) e vale para todas as
 * carreiras, como os capacetes das conquistas.
 *
 * O desenho de cada item é dado puro: uma paleta de duas ou três cores e um padrão de uma lista
 * pequena de padrões com nome. Quem desenha é a interface. As cores são de pintura (como as das
 * equipes, em `teams.ts`, e as dos capacetes das conquistas, em `cosmetics.ts`), não da interface:
 * não passam pelos tokens.
 *
 * Os capacetes daqui não entram em `HELMET_DESIGNS`: aquela lista é só dos capacetes que as
 * conquistas liberam (`tests/achievements.test.ts` exige isso), e o capacete das conquistas fica
 * guardado no progresso do aparelho. O capacete de loja equipado fica nas compras do aparelho.
 *
 * Os nomes são do jogo: nenhuma marca, equipe, piloto, país ou patrocinador de verdade, e nenhuma
 * combinação de cores copiada de pintura famosa. Marca nova não é pega por teste: confira cada nome
 * e cada paleta que criar. Os ids ficam gravados nas compras do aparelho e nas lojas: o nome exibido
 * pode mudar; o id, não.
 */
import { AD_REWARDS, BIRTH, CASH_PACKS, PREMIUM } from '@/config/balance';
import type { CashPackId } from '@/domain/schemas';
import { counted } from '@/domain/text';

/** Onde o item aparece: no capacete, no macacão, na pintura (do kart e do carro), no número ou na comemoração. */
export const SHOP_ITEM_KINDS = ['helmet', 'suit', 'livery', 'number', 'celebration'] as const;
export type ShopItemKind = (typeof SHOP_ITEM_KINDS)[number];

export const SHOP_ITEM_IDS = [
  'capacete-mare',
  'capacete-brasa',
  'capacete-bandeirada',
  'capacete-boreal',
  'macacao-mare',
  'macacao-brasa',
  'macacao-boreal',
  'pintura-mare',
  'pintura-brasa',
  'pintura-bandeirada',
  'pintura-boreal',
  'numero-a-escolha',
  'comemoracao-confete',
  'comemoracao-faiscas',
  'comemoracao-bandeira',
] as const;
export type ShopItemId = (typeof SHOP_ITEM_IDS)[number];

/**
 * Padrões de pintura: como a segunda cor entra sobre a cor de fundo. A lista é pequena de propósito,
 * porque a interface precisa saber desenhar cada um no capacete, no macacão, no kart e no carro.
 * - `stripe`: uma faixa de ponta a ponta.
 * - `halves`: metade de uma cor, metade da outra.
 * - `flame`: chamas saindo da frente.
 * - `checker`: xadrez, como a bandeira de chegada.
 */
export const SHOP_PATTERNS = ['stripe', 'halves', 'flame', 'checker'] as const;
export type ShopPattern = (typeof SHOP_PATTERNS)[number];

/**
 * Efeitos de comemoração. É um desenho parado ao lado do piloto, no resultado da corrida, quando o
 * jogador sobe ao pódio (`PodiumLook`); o único movimento é a entrada comum do jogo, que esmaece. Não
 * existe tela de comemoração animada, e a descrição de cada item diz só o que aparece de fato
 * (`tests/shopKit.test.ts`).
 */
export const SHOP_CELEBRATION_EFFECTS = ['confetti', 'sparks', 'flag'] as const;
export type ShopCelebrationEffect = (typeof SHOP_CELEBRATION_EFFECTS)[number];

/** Paleta de duas ou três cores: o fundo, a cor do desenho e, quando há, um detalhe. */
export interface ShopColors {
  base: string;
  accent: string;
  detail: string | null;
}

/** Desenho de capacete, macacão ou pintura: a paleta e o padrão. */
export interface ShopPaint {
  pattern: ShopPattern;
  colors: ShopColors;
}

/** Faixa de números que o jogador pode escolher para o carro. */
export interface ShopNumberRange {
  min: number;
  max: number;
}

export interface ShopCelebration {
  effect: ShopCelebrationEffect;
  colors: ShopColors;
}

interface ShopItemText {
  id: ShopItemId;
  name: string;
  description: string;
}

/** Capacete, macacão ou pintura. A pintura é uma só para o kart e para o carro. */
export interface PaintedShopItem extends ShopItemText {
  kind: 'helmet' | 'suit' | 'livery';
  design: ShopPaint;
}

export interface NumberShopItem extends ShopItemText {
  kind: 'number';
  design: ShopNumberRange;
}

export interface CelebrationShopItem extends ShopItemText {
  kind: 'celebration';
  design: ShopCelebration;
}

export type ShopItem = PaintedShopItem | NumberShopItem | CelebrationShopItem;

// As quatro paletas do catálogo. Cada tema tem um padrão só, para o capacete, o macacão e a pintura
// do mesmo tema combinarem.
const mare: ShopPaint = { pattern: 'halves', colors: { base: '#0e6f7c', accent: '#eef3fb', detail: '#0b2a4a' } };
const brasa: ShopPaint = { pattern: 'flame', colors: { base: '#1b1f27', accent: '#f26a1b', detail: '#f6c343' } };
const bandeirada: ShopPaint = { pattern: 'checker', colors: { base: '#f3f4f6', accent: '#14171c', detail: '#d63a2f' } };
const boreal: ShopPaint = { pattern: 'stripe', colors: { base: '#3a2374', accent: '#6ee7b7', detail: null } };

/**
 * A faixa do número à escolha é a mesma dos números que o jogo já dá aos carros (`assignCarNumbers`,
 * em `src/engine/broadcast/timeline.ts`): de 2 a 99. É aparência, não equilíbrio.
 */
const carNumbers: ShopNumberRange = { min: 2, max: 99 };

export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'capacete-mare', kind: 'helmet', name: 'Capacete Maré', description: 'Metade verde-mar, metade branca, com um fio azul-escuro.', design: mare },
  { id: 'capacete-brasa', kind: 'helmet', name: 'Capacete Brasa', description: 'Grafite com chamas laranja e pontas amarelas.', design: brasa },
  {
    id: 'capacete-bandeirada',
    kind: 'helmet',
    name: 'Capacete Bandeirada',
    description: 'Xadrez preto e branco, com um toque de vermelho.',
    design: bandeirada,
  },
  { id: 'capacete-boreal', kind: 'helmet', name: 'Capacete Boreal', description: 'Violeta escuro cortado por uma faixa verde-clara.', design: boreal },
  { id: 'macacao-mare', kind: 'suit', name: 'Macacão Maré', description: 'Verde-mar de um lado, branco do outro.', design: mare },
  { id: 'macacao-brasa', kind: 'suit', name: 'Macacão Brasa', description: 'Grafite com chamas laranja.', design: brasa },
  { id: 'macacao-boreal', kind: 'suit', name: 'Macacão Boreal', description: 'Violeta escuro com uma faixa verde-clara.', design: boreal },
  {
    id: 'pintura-mare',
    kind: 'livery',
    name: 'Pintura Maré',
    description: 'Verde-mar e branco, meio a meio. Vale para o kart e para o carro.',
    design: mare,
  },
  {
    id: 'pintura-brasa',
    kind: 'livery',
    name: 'Pintura Brasa',
    description: 'Grafite com chamas laranja saindo do bico. Vale para o kart e para o carro.',
    design: brasa,
  },
  {
    id: 'pintura-bandeirada',
    kind: 'livery',
    name: 'Pintura Bandeirada',
    description: 'Xadrez preto e branco com detalhes em vermelho. Vale para o kart e para o carro.',
    design: bandeirada,
  },
  {
    id: 'pintura-boreal',
    kind: 'livery',
    name: 'Pintura Boreal',
    description: 'Violeta escuro com uma faixa verde-clara de ponta a ponta. Vale para o kart e para o carro.',
    design: boreal,
  },
  {
    id: 'numero-a-escolha',
    kind: 'number',
    name: 'Número à escolha',
    description: `Escolha o número que vai no carro, de ${carNumbers.min} a ${carNumbers.max}.`,
    design: carNumbers,
  },
  {
    id: 'comemoracao-confete',
    kind: 'celebration',
    name: 'Chuva de confete',
    description: 'Confete colorido ao lado do piloto, no resultado da corrida, quando você sobe ao pódio.',
    design: { effect: 'confetti', colors: { base: '#d63a2f', accent: '#f6c343', detail: '#eef3fb' } },
  },
  {
    id: 'comemoracao-faiscas',
    kind: 'celebration',
    name: 'Faíscas douradas',
    description: 'Faíscas douradas ao lado do piloto, no resultado da corrida, quando você sobe ao pódio.',
    design: { effect: 'sparks', colors: { base: '#f6c343', accent: '#f26a1b', detail: null } },
  },
  {
    id: 'comemoracao-bandeira',
    kind: 'celebration',
    name: 'Bandeira quadriculada',
    description: 'A bandeira quadriculada ao lado do piloto, no resultado da corrida, quando você sobe ao pódio.',
    design: { effect: 'flag', colors: { base: '#f3f4f6', accent: '#14171c', detail: null } },
  },
];

export const SHOP_COLLECTION_IDS = ['colecao-mare', 'colecao-brasa'] as const;
export type ShopCollectionId = (typeof SHOP_COLLECTION_IDS)[number];

export interface ShopCollection {
  id: ShopCollectionId;
  name: string;
  description: string;
  /** Lista fixa: a coleção entrega exatamente estes itens, mostrados antes da compra. */
  items: readonly ShopItemId[];
}

/**
 * Coleções temáticas: vários itens do mesmo tema numa compra só. Todo item de coleção também é
 * vendido avulso (não há item exclusivo de coleção); `tests/storeConfig.test.ts` confere.
 */
export const SHOP_COLLECTIONS: readonly ShopCollection[] = [
  {
    id: 'colecao-mare',
    name: 'Coleção Maré',
    description: 'O capacete, o macacão e a pintura Maré.',
    items: ['capacete-mare', 'macacao-mare', 'pintura-mare'],
  },
  {
    id: 'colecao-brasa',
    name: 'Coleção Brasa',
    description: 'O capacete, o macacão e a pintura Brasa.',
    items: ['capacete-brasa', 'macacao-brasa', 'pintura-brasa'],
  },
];

/** O item com este id, ou null se o catálogo não o tem (id antigo guardado no aparelho, por exemplo). */
export function shopItem(id: string): ShopItem | null {
  return SHOP_ITEMS.find((item) => item.id === id) ?? null;
}

export function shopCollection(id: string): ShopCollection | null {
  return SHOP_COLLECTIONS.find((collection) => collection.id === id) ?? null;
}

/**
 * O premium "Dinastia": o nome e a lista do que ele libera, para a loja mostrar antes da compra. Os
 * números saem das tabelas de `src/config/balance.ts`, para o texto não prometer outra coisa.
 *
 * O premium não vende acaso: os nascimentos a mais são outros nascimentos da mesma carreira, que o
 * jogador vê e entre os quais escolhe. A revisão de lance não está na lista de propósito: é uma nova
 * tentativa, e nada pago dá nova tentativa (`AD_REWARDS.PREMIUM_WITHOUT_AD.momentRetry`).
 */
export const PREMIUM_INFO: { readonly name: string; readonly description: string; readonly includes: readonly string[] } = {
  name: 'Dinastia',
  description: 'A versão completa do jogo, numa compra só. O caminho até o topo continua o mesmo de quem joga de graça.',
  includes: [
    'Escolher a origem da família e o país de nascimento.',
    `Ver mais ${counted(BIRTH.PREMIUM_EXTRA_REROLLS, 'nascimento', 'nascimentos')} e escolher qualquer um deles.`,
    'Modos de jogo: os desafios e o desafio semanal.',
    `Mais ${counted(PREMIUM.EXTRA_SAVE_SLOTS, 'slot', 'slots')} para salvar carreiras.`,
    'Nenhum anúncio entre as temporadas.',
    ...(AD_REWARDS.PREMIUM_WITHOUT_AD.sponsorOffer ? ['A proposta extra de patrocínio da temporada, sem assistir a anúncio.'] : []),
    ...(AD_REWARDS.PREMIUM_WITHOUT_AD.recovery ? ['A recuperação mais rápida de lesão da temporada, sem assistir a anúncio.'] : []),
  ],
};

/**
 * "metade do custo", "o custo" ou "2 vezes o custo": a parte da vaga que o pacote vale, por extenso.
 * "Custo" e não "preço": no mesmo cartão a etiqueta "Preço" é o dinheiro de verdade cobrado pela loja,
 * e a vaga é paga em dinheiro do jogo (o resto do jogo também diz "custo da vaga").
 */
function seatShareText(share: number): string {
  if (share === 1) return 'o custo';
  if (share === 0.5) return 'metade do custo';
  return `${String(share).replace('.', ',')} vezes o custo`;
}

function cashPack(id: CashPackId, name: string): { name: string; description: string } {
  const description = `Dinheiro do jogo: ${seatShareText(CASH_PACKS.SEAT_SHARE[id])} da vaga mais cara da categoria em que a carreira está.`;
  return { name, description };
}

/**
 * Pacotes de dinheiro do jogo: o nome e a regra do valor, que sai de `CASH_PACKS.SEAT_SHARE`. O valor
 * exato, em dinheiro do jogo, depende da carreira aberta e é mostrado pela loja antes da compra
 * (`cashPackAmount`, no motor).
 */
export const CASH_PACK_INFO: Readonly<Record<CashPackId, { name: string; description: string }>> = {
  investimento: cashPack('investimento', 'Investimento'),
  'investimento-grande': cashPack('investimento-grande', 'Investimento grande'),
  'patrocinador-da-familia': cashPack('patrocinador-da-familia', 'Patrocinador da família'),
};
