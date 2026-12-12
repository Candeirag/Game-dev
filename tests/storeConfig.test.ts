/**
 * Configuração da loja e catálogo de visual (Fase 9). É a trava da regra 1 no catálogo: nada pago tem
 * resultado aleatório, e o que se compra mostra antes exatamente o que entrega. Confere também que a
 * loja nasce em modo de teste, que os anúncios são sempre não personalizados e sem rastreamento, que
 * só existem ids de anúncio de demonstração e que o motor não sabe da loja.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AD_REWARDS, CASH_PACKS } from '@/config/balance';
import {
  AD_PLATFORMS,
  AD_POLICY,
  AD_PRIVACY,
  AD_UNITS,
  GOOGLE_TEST_AD_PUBLISHER,
  GUARDIAN_RULES,
  LEADERBOARDS,
  PLACEHOLDER,
  PREMIUM_PRODUCT_ID,
  PRODUCTS,
  PRODUCT_IDS,
  type ProductGrant,
  STORE_MODE,
  SUPPORT,
  adUnits,
  isFilled,
  isProductId,
  isSandboxStore,
  pendingStoreFields,
  productName,
  storeProductId,
} from '@/config/store';
import { COSMETIC_IDS } from '@/data/cosmetics';
import {
  CASH_PACK_INFO,
  PREMIUM_INFO,
  SHOP_CELEBRATION_EFFECTS,
  SHOP_COLLECTIONS,
  SHOP_COLLECTION_IDS,
  SHOP_ITEMS,
  SHOP_ITEM_IDS,
  SHOP_ITEM_KINDS,
  SHOP_PATTERNS,
  type ShopColors,
  shopCollection,
  shopItem,
} from '@/data/shop';
import { CASH_PACK_IDS } from '@/domain/schemas';
import { assignCarNumbers } from './engineApi';

const products = PRODUCT_IDS.map((id) => PRODUCTS[id]);

/**
 * As formas de concessão que existem e os campos de cada uma. Todas são determinísticas: o premium,
 * uma lista fixa de itens de visual e um pacote de dinheiro com id fixo. Uma variante nova em
 * `ProductGrant` não compila enquanto não entrar aqui, e só pode entrar se continuar entregando algo
 * certo e mostrado antes da compra: nada de sorteio, faixa, "surpresa" ou quantidade variável.
 */
const DETERMINISTIC_GRANTS: Readonly<Record<ProductGrant['kind'], readonly string[]>> = {
  premium: ['kind'],
  items: ['items', 'kind'],
  'cash-pack': ['kind', 'pack'],
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Todo texto que a loja mostra saído do catálogo: nomes, descrições e a lista do premium. */
function catalogTexts(): string[] {
  return [
    ...SHOP_ITEMS.flatMap((item) => [item.name, item.description]),
    ...SHOP_COLLECTIONS.flatMap((collection) => [collection.name, collection.description]),
    PREMIUM_INFO.name,
    PREMIUM_INFO.description,
    ...PREMIUM_INFO.includes,
    ...CASH_PACK_IDS.flatMap((id) => [CASH_PACK_INFO[id].name, CASH_PACK_INFO[id].description]),
    ...PRODUCT_IDS.map(productName),
  ];
}

const price = (id: (typeof PRODUCT_IDS)[number]): number => PRODUCTS[id].referencePriceBRL ?? Number.NaN;

describe('produtos da loja', () => {
  it('a lista de produtos é o premium, cada item de visual, cada coleção e cada pacote de dinheiro, sem repetição', () => {
    expect([...PRODUCT_IDS]).toEqual([PREMIUM_PRODUCT_ID, ...SHOP_ITEM_IDS, ...SHOP_COLLECTION_IDS, ...CASH_PACK_IDS]);
    expect(new Set(PRODUCT_IDS).size).toBe(PRODUCT_IDS.length);
  });

  it('a tabela tem os mesmos ids da lista, e cada produto leva o id da própria chave', () => {
    expect(Object.keys(PRODUCTS).sort()).toEqual([...PRODUCT_IDS].sort());
    for (const id of PRODUCT_IDS) expect(PRODUCTS[id].id).toBe(id);
  });

  it('todo produto tem tipo, concessão e preço de referência em reais, com centavos', () => {
    for (const product of products) {
      expect(['non-consumable', 'consumable'], product.id).toContain(product.type);
      expect(product.grant, product.id).toBeDefined();
      const value = product.referencePriceBRL;
      expect(typeof value, product.id).toBe('number');
      expect(value, product.id).toBeGreaterThan(0);
      expect(Math.abs((value ?? 0) * 100 - Math.round((value ?? 0) * 100)), product.id).toBeLessThan(1e-9);
    }
  });

  it('só o pacote de dinheiro é consumível', () => {
    for (const product of products) expect(product.type, product.id).toBe(product.grant.kind === 'cash-pack' ? 'consumable' : 'non-consumable');
    expect(products.filter((product) => product.type === 'consumable').map((product) => product.id)).toEqual([...CASH_PACK_IDS]);
  });

  it('o id nas lojas tem o formato que as duas aceitam e é único', () => {
    // O Google Play recusa hífen no id do produto: só letras minúsculas, números, sublinhado e ponto.
    for (const product of products) {
      expect(product.appleId, product.id).toMatch(/^[a-z0-9][a-z0-9_.]*$/);
      expect(product.appleId, product.id).toBe(storeProductId(product.id));
      expect(product.googleId, product.id).toBe(product.appleId);
    }
    expect(new Set(products.map((product) => product.appleId)).size).toBe(products.length);
    expect(storeProductId('patrocinador-da-familia')).toBe('patrocinador_da_familia');
  });

  it('o premium é um produto só', () => {
    expect(products.filter((product) => product.grant.kind === 'premium').map((product) => product.id)).toEqual([PREMIUM_PRODUCT_ID]);
  });

  it('o produto de um item entrega esse item, o de uma coleção entrega a lista dela e o de um pacote, esse pacote', () => {
    for (const id of SHOP_ITEM_IDS) expect(PRODUCTS[id].grant, id).toEqual({ kind: 'items', items: [id] });
    for (const collection of SHOP_COLLECTIONS) expect(PRODUCTS[collection.id].grant, collection.id).toEqual({ kind: 'items', items: collection.items });
    for (const id of CASH_PACK_IDS) expect(PRODUCTS[id].grant, id).toEqual({ kind: 'cash-pack', pack: id });
  });

  it('a coleção não custa mais do que os itens dela comprados um a um', () => {
    for (const collection of SHOP_COLLECTIONS) {
      const separate = collection.items.reduce((sum, item) => sum + price(item), 0);
      expect(price(collection.id), collection.id).toBeLessThanOrEqual(separate);
    }
  });

  it('pacote de dinheiro maior custa mais', () => {
    const bySize = [...CASH_PACK_IDS].sort((a, b) => CASH_PACKS.SEAT_SHARE[a] - CASH_PACKS.SEAT_SHARE[b]);
    const prices = bySize.map(price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(new Set(prices).size).toBe(prices.length);
  });

  it('todo produto tem nome no modo de teste, e nenhum nome se repete', () => {
    const names = PRODUCT_IDS.map(productName);
    for (const name of names) expect(name.trim().length).toBeGreaterThan(0);
    expect(new Set(names).size).toBe(names.length);
    expect(productName(PREMIUM_PRODUCT_ID)).toBe('Dinastia');
    expect(productName('colecao-brasa')).toBe('Coleção Brasa');
    expect(productName('capacete-brasa')).toBe('Capacete Brasa');
    expect(productName('patrocinador-da-familia')).toBe('Patrocinador da família');
  });

  it('reconhece o que é id de produto', () => {
    for (const id of PRODUCT_IDS) expect(isProductId(id), id).toBe(true);
    for (const id of ['', 'premium', 'capacete-dourado', 'premium_dinastia', 'ficha-de-revisao']) expect(isProductId(id), id).toBe(false);
  });
});

describe('regra 1: nada pago tem resultado aleatório', () => {
  it('toda concessão é de uma forma conhecida e só tem os campos dela', () => {
    for (const product of products) {
      const fields = DETERMINISTIC_GRANTS[product.grant.kind];
      expect(fields, `${product.id}: concessão desconhecida (${product.grant.kind})`).toBeDefined();
      // Nenhum campo a mais: nada de quantidade, faixa, chance ou lista de prêmios possíveis.
      expect(Object.keys(product.grant).sort(), product.id).toEqual(fields);
    }
  });

  it('a concessão de itens é uma lista fixa de itens que existem, sem repetição', () => {
    for (const product of products) {
      if (product.grant.kind !== 'items') continue;
      const { items } = product.grant;
      expect(Array.isArray(items), product.id).toBe(true);
      expect(items.length, product.id).toBeGreaterThan(0);
      expect(new Set(items).size, product.id).toBe(items.length);
      for (const item of items) expect(shopItem(item), `${product.id}: ${item}`).not.toBeNull();
    }
  });

  it('a concessão de dinheiro é um pacote da lista, com valor de regra fixa', () => {
    for (const product of products) {
      if (product.grant.kind !== 'cash-pack') continue;
      expect(CASH_PACK_IDS, product.id).toContain(product.grant.pack);
      // A parte da vaga que o pacote vale é um número só, não uma faixa.
      const share: unknown = CASH_PACKS.SEAT_SHARE[product.grant.pack];
      expect(typeof share, product.id).toBe('number');
      expect(share, product.id).toBeGreaterThan(0);
    }
  });

  it('todo item vendido é de visual: capacete, macacão, pintura, número ou comemoração', () => {
    // Um tipo novo de item (uma ficha, um bônus) não entra sem este teste mudar de propósito.
    expect([...SHOP_ITEM_KINDS]).toEqual(['helmet', 'suit', 'livery', 'number', 'celebration']);
    for (const item of SHOP_ITEMS) expect(SHOP_ITEM_KINDS, item.id).toContain(item.kind);
  });

  it('nenhum produto concede ficha de revisão de lance, novo sorteio ou aumento de chance', () => {
    // A revisão de lance é uma nova tentativa: nem o premium a recebe sem anúncio.
    expect(AD_REWARDS.PREMIUM_WITHOUT_AD.momentRetry).toBe(false);
    const paid = [...catalogTexts(), ...PRODUCT_IDS];
    for (const text of paid) expect(text, text).not.toMatch(/ficha|revis[ãa]o|rever |lance|tentativa|chance|sorteio|reroll/i);
  });

  it('nenhum texto do catálogo promete acaso nem apressa a compra', () => {
    const forbidden = /caixa|surpresa|sorte|aleat[óo]ri|[úu]ltima chance|s[óo] hoje|tempo limitado|imperd[íi]vel|[úu]ltimas unidades/i;
    for (const text of catalogTexts()) expect(text, text).not.toMatch(forbidden);
  });

  it('o catálogo e a configuração da loja não sorteiam nada', () => {
    for (const path of ['src/config/store.ts', 'src/data/shop.ts']) {
      expect(readFileSync(path, 'utf8'), path).not.toMatch(/engine\/rng|createRng|hashSeed|textHash|randomSeed/);
    }
  });

  it('a lista do premium diz o que as tabelas dizem', () => {
    expect(PREMIUM_INFO.includes.length).toBeGreaterThan(0);
    expect(new Set(PREMIUM_INFO.includes).size).toBe(PREMIUM_INFO.includes.length);
    const withoutAd = PREMIUM_INFO.includes.filter((line) => /sem assistir/.test(line)).length;
    expect(withoutAd).toBe(Object.values(AD_REWARDS.PREMIUM_WITHOUT_AD).filter(Boolean).length);
  });
});

describe('catálogo de visual', () => {
  const hex = /^#[0-9a-f]{6}$/;
  const rgb = (color: string): number[] => [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  const distance = (a: string, b: string): number => rgb(a).reduce((sum, value, index) => sum + Math.abs(value - (rgb(b)[index] ?? 0)), 0);

  function expectColors(colors: ShopColors, id: string): void {
    expect(colors.base, id).toMatch(hex);
    expect(colors.accent, id).toMatch(hex);
    if (colors.detail !== null) expect(colors.detail, id).toMatch(hex);
    expect(new Set([colors.base, colors.accent, colors.detail]).size, id).toBe(3);
  }

  it('os itens são os da lista de ids, na mesma ordem, com nome e descrição', () => {
    expect(SHOP_ITEMS.map((item) => item.id)).toEqual([...SHOP_ITEM_IDS]);
    expect(new Set(SHOP_ITEM_IDS).size).toBe(SHOP_ITEM_IDS.length);
    expect(new Set(SHOP_ITEMS.map((item) => item.name)).size).toBe(SHOP_ITEMS.length);
    for (const item of SHOP_ITEMS) {
      expect(item.name.trim().length, item.id).toBeGreaterThan(0);
      expect(item.description.trim(), item.id).toMatch(/\.$/);
    }
  });

  it('há item de todo tipo, e o id diz o tipo', () => {
    const prefix = { helmet: 'capacete-', suit: 'macacao-', livery: 'pintura-', number: 'numero-', celebration: 'comemoracao-' } as const;
    for (const kind of SHOP_ITEM_KINDS) expect(SHOP_ITEMS.filter((item) => item.kind === kind).length, kind).toBeGreaterThan(0);
    for (const item of SHOP_ITEMS) expect(item.id.startsWith(prefix[item.kind]), item.id).toBe(true);
  });

  it('capacete, macacão e pintura têm paleta e um padrão da lista; todo padrão é usado', () => {
    const used = new Set<string>();
    for (const item of SHOP_ITEMS) {
      if (item.kind !== 'helmet' && item.kind !== 'suit' && item.kind !== 'livery') continue;
      expect(SHOP_PATTERNS, item.id).toContain(item.design.pattern);
      expectColors(item.design.colors, item.id);
      // O desenho precisa aparecer sobre o fundo.
      expect(distance(item.design.colors.base, item.design.colors.accent), item.id).toBeGreaterThan(150);
      used.add(item.design.pattern);
    }
    expect([...used].sort()).toEqual([...SHOP_PATTERNS].sort());
  });

  it('as comemorações têm efeito da lista e paleta; todo efeito é usado', () => {
    const used = new Set<string>();
    for (const item of SHOP_ITEMS) {
      if (item.kind !== 'celebration') continue;
      expect(SHOP_CELEBRATION_EFFECTS, item.id).toContain(item.design.effect);
      expectColors(item.design.colors, item.id);
      used.add(item.design.effect);
    }
    expect([...used].sort()).toEqual([...SHOP_CELEBRATION_EFFECTS].sort());
  });

  it('o número à escolha cobre a faixa dos números que o jogo dá aos carros', () => {
    const item = shopItem('numero-a-escolha');
    if (item?.kind !== 'number') throw new Error('o número à escolha saiu do catálogo');
    const { min, max } = item.design;
    expect(Number.isInteger(min) && Number.isInteger(max) && min < max).toBe(true);
    // Com um piloto para cada número da faixa, o jogo usa todos e nenhum de fora.
    const drivers = Array.from({ length: max - min + 1 }, (_, index) => `piloto-${index}`);
    const numbers = Object.values(assignCarNumbers(drivers)).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: max - min + 1 }, (_, index) => min + index));
    expect(item.description).toContain(`de ${min} a ${max}`);
  });

  it('capacete de loja não usa id de capacete das conquistas', () => {
    for (const id of SHOP_ITEM_IDS) expect(COSMETIC_IDS as readonly string[], id).not.toContain(id);
  });

  it('as coleções só citam itens que existem e que também são vendidos avulsos', () => {
    expect(SHOP_COLLECTIONS.map((collection) => collection.id)).toEqual([...SHOP_COLLECTION_IDS]);
    expect(new Set(SHOP_COLLECTIONS.map((collection) => collection.name)).size).toBe(SHOP_COLLECTIONS.length);
    for (const collection of SHOP_COLLECTIONS) {
      expect(collection.items.length, collection.id).toBeGreaterThanOrEqual(2);
      expect(new Set(collection.items).size, collection.id).toBe(collection.items.length);
      for (const item of collection.items) {
        expect(shopItem(item), `${collection.id}: ${item}`).not.toBeNull();
        // Não há item exclusivo de coleção: cada um tem o próprio produto, que entrega só ele.
        expect(PRODUCTS[item].grant, `${collection.id}: ${item}`).toEqual({ kind: 'items', items: [item] });
      }
      expect(collection.description.trim(), collection.id).toMatch(/\.$/);
    }
  });

  it('acha item e coleção pelo id, e devolve null para id que não conhece', () => {
    expect(shopItem('pintura-mare')?.name).toBe('Pintura Maré');
    expect(shopCollection('colecao-mare')?.items).toEqual(['capacete-mare', 'macacao-mare', 'pintura-mare']);
    for (const id of ['', 'capacete-dourado', 'colecao-mare', PREMIUM_PRODUCT_ID]) expect(shopItem(id), id).toBeNull();
    for (const id of ['', 'capacete-mare', 'colecao-boreal']) expect(shopCollection(id), id).toBeNull();
  });

  it('o texto dos pacotes de dinheiro sai da tabela de equilíbrio', () => {
    expect(CASH_PACK_INFO.investimento.description).toContain('metade do custo da vaga mais cara');
    expect(CASH_PACK_INFO['investimento-grande'].description).toContain('o custo da vaga mais cara');
    expect(CASH_PACK_INFO['patrocinador-da-familia'].description).toContain(
      `${CASH_PACKS.SEAT_SHARE['patrocinador-da-familia']} vezes o custo da vaga mais cara`,
    );
    // O que se recebe é dinheiro do jogo, dito com todas as letras: não se confunde com o preço em reais.
    for (const id of CASH_PACK_IDS) expect(CASH_PACK_INFO[id].description, id).toMatch(/^Dinheiro do jogo: /);
    // "Preço" é só o dinheiro de verdade (a etiqueta da loja, no mesmo cartão): a vaga paga em dinheiro
    // do jogo tem "custo", como no resto do jogo (exigência do Google de separar as duas moedas).
    for (const id of CASH_PACK_IDS) expect(CASH_PACK_INFO[id].description, id).not.toMatch(/preço/i);
  });
});

describe('modo da loja, anúncios e responsáveis', () => {
  it('a loja está em modo de teste: nada é cobrado', () => {
    expect(STORE_MODE).toBe('sandbox');
    expect(isSandboxStore()).toBe(true);
  });

  it('o modo da loja é uma constante do código, não uma variável do build', () => {
    expect(readFileSync('src/config/store.ts', 'utf8')).not.toMatch(/import\s*\.\s*meta|featureFlags|process\s*\.\s*env/);
  });

  it('anúncio sempre não personalizado, com tratamento infantojuvenil, sem rastreamento e sem identificador de publicidade', () => {
    expect(AD_PRIVACY).toEqual({
      PERSONALIZED: false,
      CHILD_DIRECTED: true,
      UNDER_AGE_OF_CONSENT: true,
      MAX_CONTENT_RATING: 'G',
      REQUEST_TRACKING: false,
      COLLECT_ADVERTISING_ID: false,
    });
  });

  it('a política de anúncios pede aceite antes do primeiro e poupa o começo da carreira', () => {
    expect(AD_POLICY.CONSENT_MODEL).toBe('opt-in');
    expect(AD_POLICY.INTERSTITIAL_EVERY_SEASONS).toBeGreaterThanOrEqual(1);
    expect(AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS).toBeGreaterThanOrEqual(1);
    // Público infantojuvenil: o anúncio com recompensa libera em poucos segundos.
    expect(AD_POLICY.TEST_REWARDED_SECONDS).toBeGreaterThan(0);
    expect(AD_POLICY.TEST_REWARDED_SECONDS).toBeLessThanOrEqual(5);
    expect(AD_POLICY.TEST_INTERSTITIAL_SECONDS).toBeGreaterThan(0);
    for (const value of [AD_POLICY.INTERSTITIAL_EVERY_SEASONS, AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS]) expect(Number.isInteger(value)).toBe(true);
  });

  it('os ids de anúncio de teste são os de demonstração do Google, um por plataforma e formato', () => {
    const ids: string[] = [];
    for (const platform of AD_PLATFORMS) {
      const units = AD_UNITS.test[platform];
      expect(units.appId, platform).toMatch(new RegExp(`^${GOOGLE_TEST_AD_PUBLISHER}~\\d{10}$`));
      expect(units.interstitial, platform).toMatch(new RegExp(`^${GOOGLE_TEST_AD_PUBLISHER}/\\d{10}$`));
      expect(units.rewarded, platform).toMatch(new RegExp(`^${GOOGLE_TEST_AD_PUBLISHER}/\\d{10}$`));
      ids.push(units.appId, units.interstitial, units.rewarded);
      // Em modo de teste, o que vale são os de demonstração.
      expect(adUnits(platform), platform).toEqual(units);
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(GOOGLE_TEST_AD_PUBLISHER).toBe('ca-app-pub-3940256099942544');
  });

  it('nenhum id de anúncio que não seja o de teste do Google aparece no código do jogo', () => {
    const found = sourceFiles('src').flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(/ca-app-pub-\d+/g)]
        .filter((match) => match[0] !== GOOGLE_TEST_AD_PUBLISHER)
        .map((match) => `${path}: ${match[0]}`),
    );
    expect(found).toEqual([]);
    // Os da conta do dono ainda não existem: ficam marcados, não inventados.
    for (const platform of AD_PLATFORMS) for (const value of Object.values(AD_UNITS.live[platform])) expect(value, platform).toBe(PLACEHOLDER);
  });

  it('o PIN dos responsáveis tem 4 dígitos, com bloqueio depois de tentativas erradas e espera para redefinir', () => {
    expect(GUARDIAN_RULES.PIN_LENGTH).toBe(4);
    for (const value of Object.values(GUARDIAN_RULES).flat()) expect(Number.isInteger(value) && value > 0).toBe(true);
    expect(GUARDIAN_RULES.MAX_ATTEMPTS).toBeGreaterThanOrEqual(3);
    // O bloqueio cresce a cada bloqueio seguido (Fase 9.1): 1 minuto, 5, 15 e, no máximo, 1 hora.
    expect(GUARDIAN_RULES.LOCK_STEPS_SECONDS).toEqual([60, 300, 900, 3600]);
  });

  it('sabe o que já foi preenchido', () => {
    expect(isFilled('contato@exemplo.com.br')).toBe(true);
    for (const value of [null, '', '  ', PLACEHOLDER, `Rua ${PLACEHOLDER}`]) expect(isFilled(value), String(value)).toBe(false);
  });

  it('lista o que ainda depende do dono, e a loja só pode ser de verdade com a lista vazia', () => {
    const pending = pendingStoreFields();
    expect(new Set(pending).size).toBe(pending.length);
    for (const key of Object.keys(SUPPORT)) expect(pending, key).toContain(`SUPPORT.${key}`);
    for (const platform of AD_PLATFORMS) expect(pending, platform).toContain(`AD_UNITS.live.${platform}.rewarded`);
    expect(pending).toContain('LEADERBOARDS.weekly.gameCenter');
    expect(pending).toContain('LEADERBOARDS.weekly.playGames');
    expect(Object.values(LEADERBOARDS.weekly).every((value) => value === PLACEHOLDER)).toBe(true);
    expect(isSandboxStore() || pending.length === 0).toBe(true);
  });
});

describe('a loja fica fora do motor', () => {
  it('o motor, os dados, o domínio e o simulador não importam a configuração da loja', () => {
    const found = ['src/engine', 'src/data', 'src/domain', 'sim'].flatMap(sourceFiles).filter((path) => /config\/store['"]/.test(readFileSync(path, 'utf8')));
    expect(found).toEqual([]);
  });

  it('o catálogo não traz endereço nenhum: compra só pelo sistema da loja', () => {
    for (const path of ['src/config/store.ts', 'src/data/shop.ts']) expect(readFileSync(path, 'utf8'), path).not.toMatch(/https?:\/\/|www\./);
  });
});
