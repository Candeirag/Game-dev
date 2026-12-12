/**
 * Configuração da loja (Fase 9): o que se vende, o que cada produto entrega, a política dos anúncios,
 * as regras do controle dos responsáveis e os dados que ainda dependem do dono. Arquivo puro: não lê
 * o aparelho, o relógio nem variáveis do build.
 *
 * - O motor (`src/engine`) não importa este arquivo: regra de jogo não depende de loja. Quem confere
 *   o direito de compra é a store, antes de chamar o motor.
 * - Nenhum produto tem resultado aleatório: o que se compra mostra antes exatamente o que entrega. O
 *   tipo `ProductGrant` não tem variante com sorteio, faixa ou quantidade variável, e
 *   `tests/storeConfig.test.ts` falha se uma variante nova aparecer sem ser conferida.
 * - Aqui não há número de equilíbrio do jogo. Quanto vale um pacote de dinheiro, o limite por save e
 *   as recompensas de anúncio estão em `src/config/balance.ts` (`CASH_PACKS`, `AD_REWARDS`, `PREMIUM`).
 * - Tudo marcado `[PREENCHER]` depende do dono (contas das lojas, conta de anúncios, empresa,
 *   endereços). `pendingStoreFields()` lista o que falta; nada disso pode ficar por preencher quando
 *   a loja for de verdade.
 */
import { CASH_PACK_INFO, PREMIUM_INFO, SHOP_COLLECTION_IDS, SHOP_ITEM_IDS, shopCollection, shopItem } from '@/data/shop';
import type { ShopCollectionId, ShopItemId } from '@/data/shop';
import { CASH_PACK_IDS } from '@/domain/schemas';
import type { CashPackId } from '@/domain/schemas';

/**
 * 'sandbox': loja e anúncios simulados dentro do jogo; nada é cobrado e nenhum anúncio de verdade
 * aparece. 'live': os plugins das lojas. Só muda depois de as contas estarem configuradas e de
 * `pendingStoreFields()` voltar vazio.
 */
export const STORE_MODE: 'sandbox' | 'live' = 'sandbox';

/** Enquanto for verdade, toda tela de compra mostra a tarja "Modo de teste: nada é cobrado". */
export function isSandboxStore(): boolean {
  return STORE_MODE === 'sandbox';
}

/** Marca de dado que depende do dono e ainda não existe. */
export const PLACEHOLDER = '[PREENCHER]';

/** O dado já foi preenchido? `null` e `[PREENCHER]` contam como ainda não. */
export function isFilled(value: string | null): value is string {
  return value !== null && value.trim() !== '' && !value.includes(PLACEHOLDER);
}

/* ---------------- Produtos ---------------- */

export const PREMIUM_PRODUCT_ID = 'premium-dinastia';

/**
 * Todos os produtos da loja: o premium, um por item de visual, um por coleção e um por pacote de
 * dinheiro. O id do produto de um item, de uma coleção ou de um pacote é o próprio id dele. Os ids
 * ficam gravados nas compras do aparelho: o nome exibido pode mudar; o id, não.
 */
export const PRODUCT_IDS = [PREMIUM_PRODUCT_ID, ...SHOP_ITEM_IDS, ...SHOP_COLLECTION_IDS, ...CASH_PACK_IDS] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

/**
 * O que a compra entrega. Só três formas, todas certas e mostradas antes da compra: o premium, uma
 * lista fixa de itens de visual (um item ou uma coleção) ou um pacote de dinheiro do jogo (o valor
 * sai de uma conta sem sorteio, `cashPackAmount`, no motor). Nada pago dá sorteio, nova tentativa
 * nem aumento de chance.
 */
export type ProductGrant = { kind: 'premium' } | { kind: 'items'; items: readonly ShopItemId[] } | { kind: 'cash-pack'; pack: CashPackId };

export interface Product {
  id: ProductId;
  /** Só o pacote de dinheiro é consumível: pode ser comprado mais de uma vez (até o limite do save). */
  type: 'non-consumable' | 'consumable';
  grant: ProductGrant;
  /** Id do produto na App Store. */
  appleId: string;
  /** Id do produto no Google Play. */
  googleId: string;
  /**
   * Preço de referência em reais, PROVISÓRIO: quem define o preço é o dono, no cadastro de cada loja.
   * Só aparece no modo de teste, com a tarja de teste. Na loja de verdade vale o preço que a loja
   * informa. É dinheiro de verdade: nunca se mistura com o dinheiro do jogo.
   */
  referencePriceBRL: number | null;
}

/**
 * O id do produto nas lojas: o id do jogo com sublinhado no lugar do hífen. O Google Play só aceita
 * letras minúsculas, números, sublinhado e ponto no id de um produto; a App Store aceita o mesmo
 * formato. É o mesmo caminho dos ids das conquistas (`src/data/achievements.ts`). Enquanto as contas
 * não existem, o id é este; se o cadastro de uma loja ficar diferente, troca-se aqui.
 */
export function storeProductId(id: ProductId): string {
  return id.replaceAll('-', '_');
}

function product(id: ProductId, type: Product['type'], grant: ProductGrant, referencePriceBRL: number): Product {
  return { id, type, grant, appleId: storeProductId(id), googleId: storeProductId(id), referencePriceBRL };
}

function itemProduct(id: ShopItemId, referencePriceBRL: number): Product {
  return product(id, 'non-consumable', { kind: 'items', items: [id] }, referencePriceBRL);
}

function collectionProduct(id: ShopCollectionId, referencePriceBRL: number): Product {
  // A coleção entrega a lista do catálogo, por inteiro e só ela.
  return product(id, 'non-consumable', { kind: 'items', items: shopCollection(id)?.items ?? [] }, referencePriceBRL);
}

function cashPackProduct(id: CashPackId, referencePriceBRL: number): Product {
  return product(id, 'consumable', { kind: 'cash-pack', pack: id }, referencePriceBRL);
}

/**
 * A tabela dos produtos. Os preços são de referência e PROVISÓRIOS: o dono define os de verdade no
 * cadastro das lojas (ver `Product.referencePriceBRL`).
 */
export const PRODUCTS: Readonly<Record<ProductId, Product>> = {
  'premium-dinastia': product(PREMIUM_PRODUCT_ID, 'non-consumable', { kind: 'premium' }, 24.9),
  'capacete-mare': itemProduct('capacete-mare', 4.9),
  'capacete-brasa': itemProduct('capacete-brasa', 4.9),
  'capacete-bandeirada': itemProduct('capacete-bandeirada', 4.9),
  'capacete-boreal': itemProduct('capacete-boreal', 4.9),
  'macacao-mare': itemProduct('macacao-mare', 4.9),
  'macacao-brasa': itemProduct('macacao-brasa', 4.9),
  'macacao-boreal': itemProduct('macacao-boreal', 4.9),
  'pintura-mare': itemProduct('pintura-mare', 6.9),
  'pintura-brasa': itemProduct('pintura-brasa', 6.9),
  'pintura-bandeirada': itemProduct('pintura-bandeirada', 6.9),
  'pintura-boreal': itemProduct('pintura-boreal', 6.9),
  'numero-a-escolha': itemProduct('numero-a-escolha', 3.9),
  'comemoracao-confete': itemProduct('comemoracao-confete', 3.9),
  'comemoracao-faiscas': itemProduct('comemoracao-faiscas', 3.9),
  'comemoracao-bandeira': itemProduct('comemoracao-bandeira', 3.9),
  'colecao-mare': collectionProduct('colecao-mare', 12.9),
  'colecao-brasa': collectionProduct('colecao-brasa', 12.9),
  investimento: cashPackProduct('investimento', 19.9),
  'investimento-grande': cashPackProduct('investimento-grande', 34.9),
  'patrocinador-da-familia': cashPackProduct('patrocinador-da-familia', 59.9),
};

/** O id é de um produto da loja? (Serve para ler compras guardadas no aparelho por outra versão do jogo.) */
export function isProductId(id: string): id is ProductId {
  return (PRODUCT_IDS as readonly string[]).includes(id);
}

/**
 * Nome do produto no modo de teste, tirado do catálogo. Na loja de verdade, o nome e o preço mostrados
 * são os que a loja devolve, não estes.
 */
export function productName(id: ProductId): string {
  const { grant } = PRODUCTS[id];
  if (grant.kind === 'premium') return PREMIUM_INFO.name;
  if (grant.kind === 'cash-pack') return CASH_PACK_INFO[grant.pack].name;
  return shopCollection(id)?.name ?? shopItem(id)?.name ?? id;
}

/* ---------------- Anúncios ---------------- */

/**
 * Privacidade dos anúncios: vale para todos os jogadores, seja qual for a idade informada. Anúncio
 * sempre não personalizado (contextual), com tratamento de público infantojuvenil, classificação
 * máxima de conteúdo livre ("G"), sem identificador de publicidade e sem pedido de rastreamento.
 *
 * As duas marcações de idade não vão juntas na configuração dos pedidos de anúncio: `CHILD_DIRECTED`
 * entra na inicialização dos anúncios e `UNDER_AGE_OF_CONSENT`, só no pedido de consentimento. Quem
 * traduz isto para o plugin é `src/platform/ads.ts`.
 */
export const AD_PRIVACY = {
  PERSONALIZED: false,
  CHILD_DIRECTED: true,
  UNDER_AGE_OF_CONSENT: true,
  MAX_CONTENT_RATING: 'G',
  REQUEST_TRACKING: false,
  COLLECT_ADVERTISING_ID: false,
} as const;

/** Quando e como um anúncio pode aparecer. As regras que decidem estão em `src/store/adPolicy.ts`. */
export const AD_POLICY = {
  // 'opt-in': nenhum anúncio antes de o jogador aceitar no cartão de consentimento (o padrão, o mais
  // protetivo). 'notice': só um aviso, sem pedir aceite. Trocar é decisão do dono, com orientação jurídica.
  CONSENT_MODEL: 'opt-in' as 'opt-in' | 'notice',
  // Um anúncio a cada quantas viradas de temporada.
  INTERSTITIAL_EVERY_SEASONS: 1,
  // Viradas de temporada do começo da carreira sem anúncio nenhum.
  INTERSTITIAL_SKIP_FIRST_SEASONS: 1,
  // Anúncio de teste com recompensa: segundos até a recompensa ser liberada.
  TEST_REWARDED_SECONDS: 5,
  // Anúncio de teste entre temporadas: duração em segundos. O botão de fechar fica visível o tempo todo.
  TEST_INTERSTITIAL_SECONDS: 3,
} as const;

/**
 * O código de editor dos anúncios de demonstração do Google. Enquanto a conta de anúncios do dono
 * não existir, nenhum outro pode aparecer no jogo nem nos projetos nativos.
 */
export const GOOGLE_TEST_AD_PUBLISHER = 'ca-app-pub-3940256099942544';

/**
 * Ids de anúncio por plataforma e formato. `test`: os de demonstração do Google (não estão ligados a
 * conta nenhuma e não geram tráfego inválido; conferidos nas páginas "test ads" e "quick start" da
 * documentação do Google em 05/12/2026). `live`: os da conta do dono, que ainda não existe.
 */
export const AD_UNITS = {
  test: {
    android: {
      appId: 'ca-app-pub-3940256099942544~3347511713',
      interstitial: 'ca-app-pub-3940256099942544/1033173712',
      rewarded: 'ca-app-pub-3940256099942544/5224354917',
    },
    ios: {
      appId: 'ca-app-pub-3940256099942544~1458002511',
      interstitial: 'ca-app-pub-3940256099942544/4411468910',
      rewarded: 'ca-app-pub-3940256099942544/1712485313',
    },
  },
  live: {
    android: { appId: '[PREENCHER]', interstitial: '[PREENCHER]', rewarded: '[PREENCHER]' },
    ios: { appId: '[PREENCHER]', interstitial: '[PREENCHER]', rewarded: '[PREENCHER]' },
  },
} as const;

export const AD_PLATFORMS = ['android', 'ios'] as const;
export type AdPlatform = (typeof AD_PLATFORMS)[number];

/** Os ids de anúncio de uma plataforma: o do aplicativo e o de cada formato. */
export interface AdUnitIds {
  appId: string;
  interstitial: string;
  rewarded: string;
}

/** Os ids que valem agora: os de demonstração enquanto a loja for de teste. */
export function adUnits(platform: AdPlatform): AdUnitIds {
  return AD_UNITS[isSandboxStore() ? 'test' : 'live'][platform];
}

/* ---------------- Responsáveis ---------------- */

/**
 * Controle dos responsáveis: o PIN e o que acontece com tentativas erradas e com "Esqueci o PIN". O
 * PIN é uma barreira para a criança não comprar sem um adulto, não uma proteção de segurança.
 */
export const GUARDIAN_RULES = {
  PIN_LENGTH: 4,
  // Tentativas erradas seguidas até o bloqueio temporário.
  MAX_ATTEMPTS: 5,
  // Duração do bloqueio temporário, um degrau por bloqueio seguido (sem acertar o PIN entre eles):
  // 1 minuto, 5 minutos, 15 minutos e, daí em diante, 1 hora. Acertar o PIN volta ao primeiro.
  LOCK_STEPS_SECONDS: [60, 5 * 60, 15 * 60, 60 * 60],
  // "Esqueci o PIN": espera até poder criar um PIN novo. Até lá, as restrições ficam como estavam.
  RESET_WAIT_HOURS: 24,
} as const;

/**
 * Sinal de idade das lojas: de que idade em diante a faixa informada conta como adolescente e como
 * adulto. São os cortes que as duas lojas sabem informar (o Google devolve 0 a 12, 13 a 15, 16 a 17 e
 * 18 ou mais; à Apple o jogo pede estes dois cortes). A lei brasileira põe a adolescência aos 12; como
 * a loja não separa os 12 dos 11, quem tem 12 cai em "criança", a faixa mais protegida. O sinal só
 * serve para proteger (compras e padrões): nunca escolhe anúncio, nunca vai para o save.
 */
export const AGE_SIGNAL = {
  TEEN_FROM: 13,
  ADULT_FROM: 18,
} as const;

/* ---------------- Rankings e contatos ---------------- */

/** Ids dos rankings nas lojas (Game Center e Play Jogos). Dependem do cadastro do dono. */
export const LEADERBOARDS = {
  weekly: { gameCenter: '[PREENCHER]', playGames: '[PREENCHER]' },
} as const;

/** Quem responde pelo jogo. `ageRating` é a classificação indicativa, quando houver. */
export interface SupportInfo {
  company: string;
  taxId: string;
  address: string;
  email: string;
  privacyUrl: string;
  termsUrl: string;
  ageRating: string | null;
}

/** Aparece em "Privacidade e anúncios", no "Denunciar anúncio" e nos documentos das lojas. */
export const SUPPORT: Readonly<SupportInfo> = {
  company: '[PREENCHER]',
  taxId: '[PREENCHER]',
  address: '[PREENCHER]',
  email: '[PREENCHER]',
  privacyUrl: '[PREENCHER]',
  termsUrl: '[PREENCHER]',
  ageRating: null,
};

/**
 * O que ainda depende do dono, pelo nome do campo: ids de anúncio e de ranking de verdade, dados da
 * empresa, endereços dos documentos e a classificação indicativa. Enquanto a lista não estiver vazia,
 * `STORE_MODE` não pode ser 'live' (`tests/storeConfig.test.ts` confere).
 */
export function pendingStoreFields(): string[] {
  const pending: string[] = [];
  const check = (name: string, value: string | null): void => {
    if (!isFilled(value)) pending.push(name);
  };
  for (const platform of AD_PLATFORMS) {
    const units = AD_UNITS.live[platform];
    check(`AD_UNITS.live.${platform}.appId`, units.appId);
    check(`AD_UNITS.live.${platform}.interstitial`, units.interstitial);
    check(`AD_UNITS.live.${platform}.rewarded`, units.rewarded);
  }
  check('LEADERBOARDS.weekly.gameCenter', LEADERBOARDS.weekly.gameCenter);
  check('LEADERBOARDS.weekly.playGames', LEADERBOARDS.weekly.playGames);
  for (const [key, value] of Object.entries(SUPPORT)) check(`SUPPORT.${key}`, value);
  return pending;
}
