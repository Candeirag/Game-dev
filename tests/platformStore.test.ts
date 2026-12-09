/**
 * Pontes de plataforma da Fase 9: compras, anúncios, sinal de idade e ranking.
 *
 * O que estes testes travam:
 * - no modo de teste nada é cobrado e nenhum plugin de loja é carregado, nem no aparelho; no modo de
 *   verdade, o plugin só é carregado dentro do aplicativo (o falso de navegador dele mente);
 * - a loja simulada compra, restaura e estorna sem relógio nem acaso (ids por contador), e nenhuma
 *   compra sai sem o jogador confirmar;
 * - os anúncios pedem sempre o mesmo: não personalizado, tratamento infantil, classificação livre,
 *   sem pedido de rastreamento, e a idade não entra na conta;
 * - a ponte sobre os plugins (conferida com plugins falsos, porque nada nativo compila no computador
 *   de desenvolvimento) só dá a compra por feita com a transação confirmada, conclui a transação na
 *   loja e nunca toma falta de resposta por "nada comprado".
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { MaxAdContentRating } from '@capacitor-community/admob';
import type { PURCHASE_TYPE, Product, Transaction } from '@capgo/native-purchases';
import { describe, expect, it } from 'vitest';
import { AD_PRIVACY, AD_UNITS, AGE_SIGNAL, GOOGLE_TEST_AD_PUBLISHER, PREMIUM_PRODUCT_ID, PRODUCTS, STORE_MODE } from '@/config/store';
import { applyCashPack } from '@/engine';
import { MemoryStorage, type StorageAdapter } from '@/persistence/storage';
import {
  type AdRequestOptions,
  type AdsBridge,
  type NativeAdsApi,
  type SandboxAdPresenter,
  adRequestOptions,
  adsBridge,
  connectSandboxAds,
  nativeAds,
  sandboxAds,
} from '@/platform/ads';
import {
  type AgeSignalMode,
  type NativeAgeSignalApi,
  ageBandFromRange,
  nativeAgeSignal,
  readAgeSignal,
  sandboxAgeSignal,
  setSandboxAgeSignal,
} from '@/platform/ageSignal';
import { type GameServicesBridge, openWeeklyLeaderboard, reportScores, weeklyLeaderboardId } from '@/platform/gameServices';
import {
  type NativePurchasesApi,
  type PurchasesBridge,
  SANDBOX_STORE_KEY,
  type SandboxPurchaseAnswer,
  type SandboxPurchaseRequest,
  connectSandboxPurchases,
  nativePurchases,
  purchaseFailure,
  purchasesBridge,
  referencePriceLabel,
  resetSandboxStore,
  sandboxApprovePending,
  sandboxPurchases,
  sandboxReceipts,
  sandboxRefund,
  sandboxTransactionId,
} from '@/platform/purchases';
import { type StoreEnvironment, storeBackend, storeEnvironment } from '@/platform/storeBackend';
import { newCareer } from './helpers';

const ROOT = join(__dirname, '..');
const SANDBOX: StoreEnvironment = { mode: 'sandbox', platform: null };
const SANDBOX_ON_DEVICE: StoreEnvironment = { mode: 'sandbox', platform: 'android' };
const LIVE_BROWSER: StoreEnvironment = { mode: 'live', platform: null };
const LIVE_ANDROID: StoreEnvironment = { mode: 'live', platform: 'android' };
const LIVE_IOS: StoreEnvironment = { mode: 'live', platform: 'ios' };
/** A conferência de antes de mostrar o anúncio, quando nada mudou desde o pedido. */
const always = (): boolean => true;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** Uma folha de compra de teste que responde sempre o mesmo e anota o que lhe foi mostrado. */
function sheet(answer: SandboxPurchaseAnswer) {
  const shown: SandboxPurchaseRequest[] = [];
  const presenter = async (request: SandboxPurchaseRequest) => {
    shown.push(request);
    return answer;
  };
  return { shown, presenter };
}

/** Um carregador de plugin que só conta as chamadas: nos testes daqui ele nunca pode ser chamado. */
function neverLoads<T>() {
  const calls: string[] = [];
  const load = async (platform: string): Promise<T> => {
    calls.push(platform);
    throw new Error('O plugin não podia ter sido carregado.');
  };
  return { calls, load };
}

describe('quem atende a loja', () => {
  it('o jogo sai no modo de teste: tudo simulado, no navegador e no aparelho', () => {
    expect(STORE_MODE).toBe('sandbox');
    expect(storeEnvironment()).toEqual({ mode: 'sandbox', platform: null });
    expect(storeBackend()).toBe('sandbox');
    expect(storeBackend(SANDBOX)).toBe('sandbox');
    expect(storeBackend(SANDBOX_ON_DEVICE)).toBe('sandbox');
  });

  it('no modo de verdade, o plugin só vale dentro do aplicativo', () => {
    expect(storeBackend(LIVE_ANDROID)).toBe('native');
    expect(storeBackend(LIVE_IOS)).toBe('native');
    expect(storeBackend(LIVE_BROWSER)).toBe('none');
  });

  it('no modo de teste nenhum plugin de loja é carregado, nem no aparelho', async () => {
    const purchases = neverLoads<PurchasesBridge>();
    const ads = neverLoads<AdsBridge>();
    const age = neverLoads<(mode: AgeSignalMode) => ReturnType<typeof readAgeSignal>>();
    const storage = new MemoryStorage();
    for (const env of [SANDBOX, SANDBOX_ON_DEVICE]) {
      const bridge = purchasesBridge(storage, env, purchases.load);
      await bridge.products([PREMIUM_PRODUCT_ID]);
      await bridge.purchase(PREMIUM_PRODUCT_ID);
      await bridge.restore();
      await bridge.refunded();
      await bridge.recovered?.();
      const adBridge = adsBridge(env, ads.load);
      await adBridge.prepare();
      await adBridge.showRewarded(always);
      await adBridge.showInterstitial(always);
      await readAgeSignal('ask', env, age.load);
    }
    expect(purchases.calls).toEqual([]);
    expect(ads.calls).toEqual([]);
    expect(age.calls).toEqual([]);
  });

  it('no modo de verdade no navegador nada é chamado: sem compra, sem anúncio, sem recompensa', async () => {
    const purchases = neverLoads<PurchasesBridge>();
    const ads = neverLoads<AdsBridge>();
    const age = neverLoads<(mode: AgeSignalMode) => ReturnType<typeof readAgeSignal>>();
    const storage = new MemoryStorage();
    // Mesmo com a folha e a tela de teste registradas, o modo de verdade não cai na loja simulada.
    connectSandboxPurchases(async () => 'confirm');
    connectSandboxAds(async () => 'earned');
    try {
      const bridge = purchasesBridge(storage, LIVE_BROWSER, purchases.load);
      expect(await bridge.products([PREMIUM_PRODUCT_ID])).toEqual([]);
      expect((await bridge.purchase(PREMIUM_PRODUCT_ID)).status).toBe('failed');
      await expect(bridge.restore()).rejects.toThrow();
      expect(await bridge.refunded([{ productId: PREMIUM_PRODUCT_ID, transactionId: 'x' }])).toEqual([]);
      expect(await bridge.recovered?.()).toEqual([]);
      const adBridge = adsBridge(LIVE_BROWSER, ads.load);
      await adBridge.prepare();
      expect(await adBridge.showRewarded(always)).toBe('unavailable');
      expect(await adBridge.showInterstitial(always)).toBe('unavailable');
      expect(await readAgeSignal('ask', LIVE_BROWSER, age.load)).toEqual({ status: 'unavailable' });
    } finally {
      connectSandboxPurchases(null);
      connectSandboxAds(null);
    }
    expect(await storage.keys()).toEqual([]);
    expect(purchases.calls).toEqual([]);
    expect(ads.calls).toEqual([]);
    expect(age.calls).toEqual([]);
  });

  it('no aplicativo em modo de verdade, se o plugin não carrega, a ponte responde "sem loja" em vez de inventar', async () => {
    const failing = async (): Promise<never> => {
      throw new Error('plugin ausente');
    };
    const bridge = purchasesBridge(new MemoryStorage(), LIVE_ANDROID, failing);
    expect((await bridge.purchase(PREMIUM_PRODUCT_ID)).status).toBe('failed');
    await expect(bridge.restore()).rejects.toThrow();
    expect(await bridge.refunded()).toEqual([]);
    const adBridge = adsBridge(LIVE_IOS, failing);
    expect(await adBridge.showRewarded(always)).toBe('unavailable');
    expect(await adBridge.showInterstitial(always)).toBe('unavailable');
    expect(await readAgeSignal('silent', LIVE_IOS, failing)).toEqual({ status: 'unavailable' });
  });

  it('os plugins das lojas só entram por import() dentro de src/platform (nunca no pacote inicial)', () => {
    const plugin = /@capgo\/|@capacitor-community\/|@capawesome\//;
    const found: string[] = [];
    for (const file of walk(join(ROOT, 'src')).filter((path) => /\.(ts|tsx)$/.test(path))) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          if (!plugin.test(line) || /^\s*(\*|\/\/|\/\*)/.test(line)) return;
          const where = `${file.slice(ROOT.length + 1)}:${index + 1}`;
          if (!file.includes(join('src', 'platform'))) found.push(`${where}: fora de src/platform`);
          // Importação estática só de tipos (some na compilação); o código do plugin, só por import().
          else if (!/^import type /.test(line) && !/\bimport\(/.test(line)) found.push(`${where}: importação estática`);
        });
    }
    expect(found).toEqual([]);
  });

  it('as pontes não usam relógio nem acaso', () => {
    for (const name of ['purchases.ts', 'ads.ts', 'ageSignal.ts', 'storeBackend.ts']) {
      const source = readFileSync(join(ROOT, 'src/platform', name), 'utf8');
      expect(source, name).not.toMatch(/Math\.random|Date\.now|new Date|performance\.now|crypto\./);
    }
  });
});

describe('loja simulada', () => {
  const start = (answer: SandboxPurchaseAnswer = 'confirm') => {
    const storage = new MemoryStorage();
    const { shown, presenter } = sheet(answer);
    return { storage, shown, bridge: sandboxPurchases(storage, () => presenter) };
  };

  it('mostra o nome do catálogo e o preço de referência em reais', async () => {
    const { bridge } = start();
    expect(await bridge.products([PREMIUM_PRODUCT_ID, 'investimento', 'nao-existe'])).toEqual([
      { productId: PREMIUM_PRODUCT_ID, title: 'Dinastia', price: 'R$ 24,90' },
      { productId: 'investimento', title: 'Investimento', price: 'R$ 19,90' },
    ]);
    expect(referencePriceLabel(4.9)).toBe('R$ 4,90');
    expect(referencePriceLabel(120)).toBe('R$ 120,00');
    expect(referencePriceLabel(null)).toBe('Preço a definir');
  });

  it('sem a folha de confirmação registrada, nada é comprado', async () => {
    const storage = new MemoryStorage();
    const outcome = await sandboxPurchases(storage, () => null).purchase(PREMIUM_PRODUCT_ID);
    expect(outcome.status).toBe('failed');
    expect(await sandboxReceipts(storage)).toEqual([]);
  });

  it('a compra confirmada vira recibo com id de contador; a folha mostra o que vai ser comprado', async () => {
    const { storage, shown, bridge } = start();
    expect(await bridge.purchase('capacete-mare')).toEqual({ status: 'purchased', transactionId: 'teste-000001' });
    expect(await bridge.purchase('investimento')).toEqual({ status: 'purchased', transactionId: 'teste-000002' });
    expect(shown).toEqual([
      { productId: 'capacete-mare', title: expect.any(String), price: 'R$ 4,90', consumable: false },
      { productId: 'investimento', title: 'Investimento', price: 'R$ 19,90', consumable: true },
    ]);
    // Confirmada, a compra só fica como recebida quando o jogo avisa que já a gravou (`finish`).
    expect(await sandboxReceipts(storage)).toEqual([
      { transactionId: 'teste-000001', productId: 'capacete-mare', state: 'active', delivered: false },
      { transactionId: 'teste-000002', productId: 'investimento', state: 'active', delivered: false },
    ]);
    await bridge.finish?.(['teste-000001', 'teste-000002']);
    expect((await sandboxReceipts(storage)).map((receipt) => receipt.delivered)).toEqual([true, true]);
  });

  it('o jogo fechado entre a confirmação e a gravação não perde a compra: ela volta em "recovered" até ser concluída', async () => {
    const { bridge } = start();
    expect(await bridge.purchase('investimento')).toEqual({ status: 'purchased', transactionId: 'teste-000001' });
    // Sem `finish` (o jogo fechou antes de gravar), a compra continua esperando o jogo.
    expect(await bridge.recovered?.()).toEqual([{ productId: 'investimento', transactionId: 'teste-000001' }]);
    expect(await bridge.recovered?.()).toEqual([{ productId: 'investimento', transactionId: 'teste-000001' }]);
    await bridge.finish?.(['teste-000001']);
    expect(await bridge.recovered?.()).toEqual([]);
  });

  it('a mesma sequência de compras dá sempre os mesmos ids (sem relógio, sem acaso)', async () => {
    const run = async () => {
      const { bridge } = start();
      const ids: string[] = [];
      for (const id of ['investimento', 'capacete-brasa', 'investimento-grande'] as const) {
        const outcome = await bridge.purchase(id);
        if (outcome.status === 'purchased') ids.push(outcome.transactionId);
      }
      return ids;
    };
    expect(await run()).toEqual(['teste-000001', 'teste-000002', 'teste-000003']);
    expect(await run()).toEqual(await run());
    expect(sandboxTransactionId(42)).toBe('teste-000042');
  });

  it('o motor aceita o id da loja simulada num pacote de dinheiro', async () => {
    const { bridge } = start();
    const outcome = await bridge.purchase('investimento');
    if (outcome.status !== 'purchased') throw new Error('a compra de teste devia ter sido confirmada');
    expect(outcome.transactionId).toMatch(/^[a-z0-9-]+$/);
    const career = applyCashPack(newCareer(), { transactionId: outcome.transactionId, packId: 'investimento' });
    expect(career.shop.cashPacks.map((pack) => pack.transactionId)).toEqual([outcome.transactionId]);
  });

  it('cancelar, falhar e produto desconhecido não deixam recibo nem gastam número', async () => {
    const cancelled = start('cancel');
    expect(await cancelled.bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'cancelled' });
    expect(await cancelled.storage.keys()).toEqual([]);

    const refused = start('fail');
    expect((await refused.bridge.purchase(PREMIUM_PRODUCT_ID)).status).toBe('failed');
    expect(await refused.storage.keys()).toEqual([]);

    const unknown = start();
    expect((await unknown.bridge.purchase('caixa-misteriosa')).status).toBe('failed');
    expect(unknown.shown).toEqual([]);
    expect(await unknown.storage.keys()).toEqual([]);
  });

  it('item permanente já comprado não é cobrado de novo; pacote de dinheiro pode ser comprado outra vez', async () => {
    const { shown, bridge } = start();
    const first = await bridge.purchase(PREMIUM_PRODUCT_ID);
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual(first);
    expect(shown).toHaveLength(1);
    expect(await bridge.purchase('investimento')).toEqual({ status: 'purchased', transactionId: 'teste-000002' });
    expect(await bridge.purchase('investimento')).toEqual({ status: 'purchased', transactionId: 'teste-000003' });
  });

  it('"Restaurar compras" devolve premium e visual, não pacote de dinheiro, e lê a conta da loja (outra instância, mesmo armazenamento)', async () => {
    const { storage, bridge } = start();
    await bridge.purchase(PREMIUM_PRODUCT_ID);
    await bridge.purchase('investimento');
    await bridge.purchase('pintura-boreal');
    // Um jogo recém-instalado: nada nas compras do aparelho, a mesma conta na loja.
    const reinstalled = sandboxPurchases(storage, () => null);
    expect(await reinstalled.restore()).toEqual([
      { productId: PREMIUM_PRODUCT_ID, transactionId: 'teste-000001' },
      { productId: 'pintura-boreal', transactionId: 'teste-000003' },
    ]);
    expect(await storage.keys()).toEqual([SANDBOX_STORE_KEY]);
  });

  it('restaurar rejeita quando o armazenamento não responde: falha nunca vira "nada comprado"', async () => {
    const broken: StorageAdapter = {
      kind: 'memory',
      get: async () => {
        throw new Error('sem leitura');
      },
      setMany: async () => {},
      delete: async () => {},
      keys: async () => [],
    };
    const bridge = sandboxPurchases(broken, () => async () => 'confirm');
    await expect(bridge.restore()).rejects.toThrow();
    expect(await bridge.refunded()).toEqual([]);
    expect(await bridge.recovered?.()).toEqual([]);
    expect((await bridge.purchase(PREMIUM_PRODUCT_ID)).status).toBe('failed');
  });

  it('o estorno do painel de teste aparece na consulta de estornos e tira o item da restauração', async () => {
    const { storage, bridge } = start();
    await bridge.purchase(PREMIUM_PRODUCT_ID);
    await bridge.purchase('investimento');
    expect(await bridge.refunded()).toEqual([]);
    expect(await sandboxRefund(storage, 'teste-000001')).toBe(true);
    expect(await sandboxRefund(storage, 'teste-000002')).toBe(true);
    // Estornar de novo, ou um id que não existe, não muda nada.
    expect(await sandboxRefund(storage, 'teste-000001')).toBe(false);
    expect(await sandboxRefund(storage, 'teste-999999')).toBe(false);
    expect(await bridge.refunded()).toEqual(['teste-000001', 'teste-000002']);
    expect(await bridge.restore()).toEqual([]);
    // Estornado, o premium pode ser comprado de novo: é outra transação.
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'purchased', transactionId: 'teste-000003' });
  });

  it('pagamento pendente não entrega nada; aprovado depois, chega uma vez por "recovered"', async () => {
    const { storage, bridge } = start('pending');
    expect(await bridge.purchase('investimento')).toEqual({ status: 'pending' });
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'pending' });
    expect(await bridge.recovered?.()).toEqual([]);
    expect(await bridge.restore()).toEqual([]);
    expect(await sandboxApprovePending(storage, 'teste-000001')).toBe(true);
    expect(await sandboxApprovePending(storage, 'teste-000001')).toBe(false);
    expect(await bridge.recovered?.()).toEqual([{ productId: 'investimento', transactionId: 'teste-000001' }]);
    await bridge.finish?.(['teste-000001']);
    expect(await bridge.recovered?.()).toEqual([]);
    // O premium aprovado chega pela restauração e não volta a aparecer como compra por entregar.
    await sandboxApprovePending(storage, 'teste-000002');
    expect(await bridge.restore()).toEqual([{ productId: PREMIUM_PRODUCT_ID, transactionId: 'teste-000002' }]);
    expect(await bridge.recovered?.()).toEqual([]);
  });

  it('compras simultâneas não repetem o número da transação', async () => {
    const { bridge } = start();
    const outcomes = await Promise.all(['investimento', 'investimento', 'investimento-grande'].map((id) => bridge.purchase(id)));
    const ids = outcomes.map((outcome) => (outcome.status === 'purchased' ? outcome.transactionId : ''));
    expect([...ids].sort()).toEqual(['teste-000001', 'teste-000002', 'teste-000003']);
  });

  it('esvaziar a conta de teste não faz o contador voltar', async () => {
    const { storage, bridge } = start();
    await bridge.purchase(PREMIUM_PRODUCT_ID);
    await resetSandboxStore(storage);
    expect(await bridge.restore()).toEqual([]);
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'purchased', transactionId: 'teste-000002' });
  });

  it('a ponte do jogo usa a folha que a interface registrou', async () => {
    const storage = new MemoryStorage();
    const bridge = purchasesBridge(storage, SANDBOX);
    expect((await bridge.purchase(PREMIUM_PRODUCT_ID)).status).toBe('failed');
    const { shown, presenter } = sheet('confirm');
    connectSandboxPurchases(presenter);
    try {
      expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'purchased', transactionId: 'teste-000001' });
      expect(shown).toHaveLength(1);
    } finally {
      connectSandboxPurchases(null);
    }
  });
});

/* ---------------- Plugin de compras (falso) ---------------- */

const INAPP = 'inapp' as PURCHASE_TYPE;

function tx(productIdentifier: string, transactionId: string, extra: Partial<Transaction> = {}): Transaction {
  return { transactionId, productIdentifier, purchaseDate: '2026-12-01T12:00:00Z', willCancel: null, ...extra };
}

function storeProduct(identifier: string, title: string, priceString: string): Product {
  return {
    identifier,
    title,
    priceString,
    description: '',
    price: 0,
    currencyCode: 'BRL',
    currencySymbol: 'R$',
    isFamilyShareable: false,
    subscriptionGroupIdentifier: '',
    introductoryPrice: null,
    discounts: [],
  };
}

interface FakeStore {
  /** O que `purchaseProduct` faz: devolve a transação ou rejeita com o erro. */
  onPurchase?: (productIdentifier: string) => Transaction;
  purchases?: Transaction[] | Error;
  unfinished?: Transaction[];
  products?: Product[];
}

function fakePurchases(store: FakeStore = {}) {
  const calls: Array<[string, unknown]> = [];
  const note = (name: string, options?: unknown) => calls.push([name, options]);
  const plugin: NativePurchasesApi = {
    configure: async (options) => {
      note('configure', options);
    },
    getProducts: async (options) => {
      note('getProducts', options);
      return { products: store.products ?? [] };
    },
    purchaseProduct: async (options) => {
      note('purchaseProduct', options);
      if (!store.onPurchase) throw new Error('sem resposta');
      return store.onPurchase(options.productIdentifier);
    },
    restorePurchases: async () => {
      note('restorePurchases');
    },
    getPurchases: async (options) => {
      note('getPurchases', options);
      if (store.purchases instanceof Error) throw store.purchases;
      return { purchases: store.purchases ?? [] };
    },
    getUnfinishedTransactions: async () => {
      note('getUnfinishedTransactions');
      return { transactions: store.unfinished ?? [] };
    },
    finishTransaction: async (options) => {
      note('finishTransaction', options);
    },
    consumePurchase: async (options) => {
      note('consumePurchase', options);
    },
  };
  const named = (name: string) => calls.filter(([call]) => call === name).map(([, options]) => options);
  return { plugin, calls, named };
}

/** Um erro como o Capacitor entrega: objeto com `code` e `message`. */
function pluginError(message: string, code?: string): Error {
  return Object.assign(new Error(message), code ? { code } : {});
}

describe('ponte sobre o plugin de compras', () => {
  const premiumStoreId = PRODUCTS[PREMIUM_PRODUCT_ID].googleId;
  const packStoreId = PRODUCTS.investimento.googleId;

  it('os ids das lojas não são os do jogo: a ponte traduz na ida e na volta', async () => {
    expect(premiumStoreId).toBe('premium_dinastia');
    const { plugin, named } = fakePurchases({
      products: [storeProduct('premium_dinastia', 'Dinastia (Apex)', 'R$ 27,90'), storeProduct('outro_app', 'Outro', 'R$ 1,00')],
    });
    const bridge = nativePurchases({ plugin, inapp: INAPP, platform: 'android' });
    // Nome e preço são os que a loja devolve, não os do catálogo do jogo.
    expect(await bridge.products([PREMIUM_PRODUCT_ID, 'nao-existe'])).toEqual([{ productId: PREMIUM_PRODUCT_ID, title: 'Dinastia (Apex)', price: 'R$ 27,90' }]);
    expect(named('getProducts')).toEqual([{ productIdentifiers: ['premium_dinastia'], productType: 'inapp' }]);
  });

  it('a conclusão automática fica desligada e a ponte só conclui a compra quando o jogo avisa que a gravou', async () => {
    const { plugin, calls } = fakePurchases({ onPurchase: (id) => tx(id, 'token-1', { purchaseState: '1', purchaseToken: 'token-1' }) });
    const bridge = nativePurchases({ plugin, inapp: INAPP, platform: 'android' });
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'purchased', transactionId: 'token-1' });
    const purchase = [
      ['configure', { autoFinishTransactions: false }],
      ['purchaseProduct', { productIdentifier: 'premium_dinastia', productType: 'inapp', quantity: 1, isConsumable: false, autoAcknowledgePurchases: false }],
    ];
    // Confirmada e ainda não gravada pelo jogo: nada é concluído na loja.
    expect(calls).toEqual(purchase);
    await bridge.finish?.(['token-1']);
    expect(calls).toEqual([...purchase, ['finishTransaction', { transactionId: 'token-1' }]]);
    // Concluída uma vez; um id que a ponte não entregou não é concluído.
    await bridge.finish?.(['token-1', 'outro']);
    expect(calls).toHaveLength(purchase.length + 1);
  });

  it('pacote de dinheiro: consumido no Android (para poder ser comprado de novo), concluído no iPhone', async () => {
    const android = fakePurchases({ onPurchase: (id) => tx(id, 'token-9', { purchaseState: '1', purchaseToken: 'token-9' }) });
    const androidBridge = nativePurchases({ plugin: android.plugin, inapp: INAPP, platform: 'android' });
    await androidBridge.purchase('investimento');
    // Consumir antes de o jogo gravar o crédito perderia o pacote se o jogo fechasse no meio.
    expect(android.named('consumePurchase')).toEqual([]);
    await androidBridge.finish?.(['token-9']);
    expect(android.named('consumePurchase')).toEqual([{ purchaseToken: 'token-9' }]);
    expect(android.named('finishTransaction')).toEqual([]);

    const ios = fakePurchases({ onPurchase: (id) => tx(id, '2000000123') });
    const iosBridge = nativePurchases({ plugin: ios.plugin, inapp: INAPP, platform: 'ios' });
    expect(await iosBridge.purchase('investimento')).toEqual({
      status: 'purchased',
      transactionId: '2000000123',
    });
    expect(ios.named('finishTransaction')).toEqual([]);
    await iosBridge.finish?.(['2000000123']);
    expect(ios.named('finishTransaction')).toEqual([{ transactionId: '2000000123' }]);
    expect(ios.named('consumePurchase')).toEqual([]);
  });

  it('cancelamento e pagamento pendente não são compra nem erro (Android por código, iPhone por mensagem)', async () => {
    expect(purchaseFailure(pluginError('cancelado', 'USER_CANCELED'))).toEqual({ status: 'cancelled' });
    expect(purchaseFailure(pluginError('User cancelled'))).toEqual({ status: 'cancelled' });
    expect(purchaseFailure(pluginError('Purchase is pending', 'PURCHASE_PENDING'))).toEqual({ status: 'pending' });
    expect(purchaseFailure(pluginError('Transaction pending'))).toEqual({ status: 'pending' });
    expect(purchaseFailure(pluginError('x', 'NETWORK_ERROR')).status).toBe('failed');
    expect(purchaseFailure('qualquer coisa').status).toBe('failed');
    expect(purchaseFailure(null).status).toBe('failed');

    const { plugin, named } = fakePurchases({
      onPurchase: () => {
        throw pluginError('cancelado', 'USER_CANCELED');
      },
    });
    expect(await nativePurchases({ plugin, inapp: INAPP, platform: 'android' }).purchase(PREMIUM_PRODUCT_ID)).toEqual({ status: 'cancelled' });
    expect(named('finishTransaction')).toEqual([]);
  });

  it('só dá a compra por feita com a transação confirmada: pendente, estornada, não conferida ou de outro produto não valem', async () => {
    const outcomeOf = async (transaction: (id: string) => Transaction) => {
      const { plugin, named } = fakePurchases({ onPurchase: transaction });
      const outcome = await nativePurchases({ plugin, inapp: INAPP, platform: 'android' }).purchase(PREMIUM_PRODUCT_ID);
      expect(named('finishTransaction')).toEqual([]);
      expect(named('consumePurchase')).toEqual([]);
      return outcome.status;
    };
    expect(await outcomeOf((id) => tx(id, 'token', { purchaseState: '2' }))).toBe('pending');
    expect(await outcomeOf((id) => tx(id, 'token', { revocationDate: '2026-12-02T00:00:00Z' }))).toBe('failed');
    expect(await outcomeOf((id) => tx(id, 'token', { verificationError: 'assinatura inválida' }))).toBe('failed');
    expect(await outcomeOf((id) => tx(id, ''))).toBe('failed');
    expect(await outcomeOf(() => tx('outro_produto', 'token', { purchaseState: '1' }))).toBe('failed');
  });

  it('item que a conta já tem (Android): vale a compra que existe', async () => {
    const { plugin } = fakePurchases({
      onPurchase: () => {
        throw pluginError('já comprado', 'ITEM_ALREADY_OWNED');
      },
      purchases: [tx(premiumStoreId, 'token-antigo', { purchaseState: '1' })],
    });
    expect(await nativePurchases({ plugin, inapp: INAPP, platform: 'android' }).purchase(PREMIUM_PRODUCT_ID)).toEqual({
      status: 'purchased',
      transactionId: 'token-antigo',
    });
  });

  it('restaurar: pede à loja, devolve só os itens permanentes confirmados e rejeita se a loja não respondeu', async () => {
    const purchases = [
      tx(premiumStoreId, 'a', { purchaseState: '1' }),
      tx(packStoreId, 'b', { purchaseState: '1' }),
      tx('outro_app', 'c', { purchaseState: '1' }),
      tx(PRODUCTS['capacete-mare'].googleId, 'd', { purchaseState: '2' }),
      tx(PRODUCTS['pintura-brasa'].googleId, 'e', { purchaseState: '1' }),
    ];
    const android = fakePurchases({ purchases });
    expect(await nativePurchases({ plugin: android.plugin, inapp: INAPP, platform: 'android' }).restore()).toEqual([
      { productId: PREMIUM_PRODUCT_ID, transactionId: 'a' },
      { productId: 'pintura-brasa', transactionId: 'e' },
    ]);
    expect(android.named('restorePurchases')).toHaveLength(1);
    expect(android.named('getPurchases')).toEqual([{ productType: 'inapp' }]);

    // No iPhone valem os direitos atuais da conta (o estornado não aparece neles).
    const ios = fakePurchases({ purchases: [tx(PRODUCTS[PREMIUM_PRODUCT_ID].appleId, '2000000001')] });
    expect(await nativePurchases({ plugin: ios.plugin, inapp: INAPP, platform: 'ios' }).restore()).toEqual([
      { productId: PREMIUM_PRODUCT_ID, transactionId: '2000000001' },
    ]);
    expect(ios.named('getPurchases')).toEqual([{ onlyCurrentEntitlements: true }]);

    const offline = fakePurchases({ purchases: new Error('sem rede') });
    await expect(nativePurchases({ plugin: offline.plugin, inapp: INAPP, platform: 'android' }).restore()).rejects.toThrow('sem rede');
  });

  it('estorno no iPhone: a loja informa a data, inclusive de pacote de dinheiro já entregue', async () => {
    const { plugin, named } = fakePurchases({
      purchases: [
        tx(PRODUCTS[PREMIUM_PRODUCT_ID].appleId, '1'),
        tx(PRODUCTS.investimento.appleId, '2', { revocationDate: '2026-12-03T10:00:00Z', revocationReason: 'other' }),
        tx(PRODUCTS['capacete-mare'].appleId, '3', { revocationDate: '2026-12-04T10:00:00Z' }),
      ],
    });
    expect(await nativePurchases({ plugin, inapp: INAPP, platform: 'ios' }).refunded()).toEqual(['2', '3']);
    // O histórico inteiro, não só os direitos atuais (o estornado não está neles).
    expect(named('getPurchases')).toEqual([undefined]);
  });

  it('estorno no Android: o item permanente conhecido que sumiu das compras atuais; pacote de dinheiro não é detectável', async () => {
    const known = [
      { productId: PREMIUM_PRODUCT_ID, transactionId: 'a' },
      { productId: 'capacete-mare', transactionId: 'b' },
      { productId: 'investimento', transactionId: 'c' },
    ];
    const { plugin } = fakePurchases({ purchases: [tx(premiumStoreId, 'a', { purchaseState: '1' })] });
    const bridge = nativePurchases({ plugin, inapp: INAPP, platform: 'android' });
    expect(await bridge.refunded(known)).toEqual(['b']);

    // Sem itens permanentes a vigiar, a loja nem é consultada.
    const idle = fakePurchases();
    expect(
      await nativePurchases({ plugin: idle.plugin, inapp: INAPP, platform: 'android' }).refunded([known[2] ?? { productId: '', transactionId: '' }]),
    ).toEqual([]);
    expect(idle.named('getPurchases')).toEqual([]);
  });

  it('sem resposta da loja, nada é dado como estornado', async () => {
    const known = [{ productId: PREMIUM_PRODUCT_ID, transactionId: 'a' }];
    for (const platform of ['android', 'ios'] as const) {
      const { plugin } = fakePurchases({ purchases: new Error('sem rede') });
      expect(await nativePurchases({ plugin, inapp: INAPP, platform }).refunded(known), platform).toEqual([]);
    }
  });

  it('compras confirmadas fora do fluxo (aprovadas depois) são entregues e, gravadas, concluídas; as não conferidas ficam de fora', async () => {
    const { plugin, named } = fakePurchases({
      unfinished: [
        tx(packStoreId, 'p1', { purchaseState: '1', purchaseToken: 'p1' }),
        tx(premiumStoreId, 'p2', { purchaseState: '1' }),
        tx(premiumStoreId, 'p3', { verificationError: 'assinatura inválida' }),
        tx('outro_app', 'p4', { purchaseState: '1' }),
      ],
    });
    const bridge = nativePurchases({ plugin, inapp: INAPP, platform: 'android' });
    expect(await bridge.recovered?.()).toEqual([
      { productId: 'investimento', transactionId: 'p1' },
      { productId: PREMIUM_PRODUCT_ID, transactionId: 'p2' },
    ]);
    expect(named('consumePurchase')).toEqual([]);
    expect(named('finishTransaction')).toEqual([]);
    await bridge.finish?.(['p1', 'p2', 'p3']);
    expect(named('consumePurchase')).toEqual([{ purchaseToken: 'p1' }]);
    expect(named('finishTransaction')).toEqual([{ transactionId: 'p2' }]);
  });

  it('falha ao concluir a transação não desfaz a compra já confirmada (a conclusão é refeita depois)', async () => {
    const { plugin } = fakePurchases({ onPurchase: (id) => tx(id, 'token-1', { purchaseState: '1' }) });
    const flaky: NativePurchasesApi = {
      ...plugin,
      finishTransaction: async () => {
        throw new Error('sem rede');
      },
    };
    const bridge = nativePurchases({ plugin: flaky, inapp: INAPP, platform: 'android' });
    expect(await bridge.purchase(PREMIUM_PRODUCT_ID)).toEqual({
      status: 'purchased',
      transactionId: 'token-1',
    });
    await expect(bridge.finish?.(['token-1'])).resolves.toBeUndefined();
  });

  it('o capacitor.config.ts também desliga a conclusão automática do plugin (vale antes de o jogo carregar)', () => {
    expect(readFileSync(join(ROOT, 'capacitor.config.ts'), 'utf8')).toMatch(/NativePurchases:\s*\{\s*autoFinishTransactions:\s*false\s*\}/);
  });
});

/* ---------------- Anúncios ---------------- */

const RATINGS = ['General', 'ParentalGuidance', 'Teen', 'MatureAudience'] as MaxAdContentRating[];

interface FakeAdsStore {
  canRequestAds?: boolean;
  /** O que acontece ao mostrar o anúncio com recompensa: 'reward' resolve; qualquer outro texto é o código da recusa. */
  rewarded?: string;
  failPrepare?: boolean;
  tracking?: 'authorized' | 'denied' | 'notDetermined' | 'restricted';
}

function fakeAds(store: FakeAdsStore = {}) {
  const calls: Array<[string, unknown]> = [];
  const note = (name: string, options?: unknown) => calls.push([name, options]);
  const plugin: NativeAdsApi = {
    initialize: async (options) => {
      note('initialize', options);
    },
    requestConsentInfo: async (options) => {
      note('requestConsentInfo', options);
      const info: Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>> = {
        status: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['status'],
        canRequestAds: store.canRequestAds ?? true,
        privacyOptionsRequirementStatus: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['privacyOptionsRequirementStatus'],
      };
      return info;
    },
    trackingAuthorizationStatus: async () => {
      note('trackingAuthorizationStatus');
      return { status: store.tracking ?? 'notDetermined' };
    },
    requestTrackingAuthorization: async () => {
      note('requestTrackingAuthorization');
    },
    prepareRewardVideoAd: async (options) => {
      note('prepareRewardVideoAd', options);
      if (store.failPrepare) throw new Error('sem anúncio');
      return { adUnitId: options.adId };
    },
    showRewardVideoAd: async (options) => {
      note('showRewardVideoAd', options);
      if ((store.rewarded ?? 'reward') !== 'reward') throw Object.assign(new Error('fechado'), { code: store.rewarded });
      return { type: 'recompensa', amount: 1 };
    },
    prepareInterstitial: async (options) => {
      note('prepareInterstitial', options);
      if (store.failPrepare) throw new Error('sem anúncio');
      return { adUnitId: options.adId };
    },
    showInterstitial: async (options) => {
      note('showInterstitial', options);
    },
  };
  const named = (name: string) => calls.filter(([call]) => call === name).map(([, options]) => options);
  return { plugin, calls, named };
}

describe('opções dos anúncios', () => {
  it('sempre não personalizado, com tratamento infantil, classificação livre e sem pedir rastreamento', () => {
    expect(adRequestOptions()).toEqual({
      initialize: { tagForChildDirectedTreatment: true, maxAdContentRating: 'General' },
      consent: { tagForUnderAgeOfConsent: true },
      request: { npa: true },
      requestTracking: false,
    } satisfies AdRequestOptions);
    expect(AD_PRIVACY.PERSONALIZED).toBe(false);
    expect(AD_PRIVACY.REQUEST_TRACKING).toBe(false);
    expect(AD_PRIVACY.COLLECT_ADVERTISING_ID).toBe(false);
  });

  it('a idade não entra na conta: a função não recebe nada e os anúncios não conhecem o sinal de idade', () => {
    expect(adRequestOptions.length).toBe(0);
    expect(adRequestOptions()).toEqual(adRequestOptions());
    // Mudar o sinal de idade de teste não muda o que se pede ao serviço de anúncios.
    const before = adRequestOptions();
    for (const band of ['child', 'teen', 'adult'] as const) {
      setSandboxAgeSignal({ status: 'range', band });
      expect(adRequestOptions(), band).toEqual(before);
    }
    setSandboxAgeSignal({ status: 'unavailable' });
    const source = readFileSync(join(ROOT, 'src/platform/ads.ts'), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
      .join('\n');
    expect(source).not.toMatch(/ageSignal|AgeBand|ageBand|AGE_SIGNAL|guardian/);
  });

  it('as duas marcações de idade nunca vão juntas na configuração dos pedidos de anúncio', async () => {
    const { plugin, named } = fakeAds();
    const bridge = nativeAds({ plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
    await bridge.prepare();
    // A de menor de idade vai só no pedido de consentimento; a de público infantil, só na inicialização.
    expect(named('requestConsentInfo')).toEqual([{ tagForUnderAgeOfConsent: true }]);
    expect(named('initialize')).toEqual([{ tagForChildDirectedTreatment: true, maxAdContentRating: 'General' }]);
  });

  it('prepara uma vez só, por mais que seja chamado', async () => {
    const { plugin, named } = fakeAds();
    const bridge = nativeAds({ plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
    await Promise.all([bridge.prepare(), bridge.prepare()]);
    await bridge.showInterstitial(always);
    await bridge.showRewarded(always);
    expect(named('initialize')).toHaveLength(1);
    expect(named('requestConsentInfo')).toHaveLength(1);
  });

  it('todo pedido de anúncio vai como não personalizado; com os blocos de demonstração do Google, marcado como teste', async () => {
    const { plugin, named } = fakeAds();
    const units = AD_UNITS.test.ios;
    const bridge = nativeAds({ plugin, ratings: RATINGS, platform: 'ios', units, options: adRequestOptions() });
    expect(await bridge.showRewarded(always)).toBe('earned');
    expect(await bridge.showInterstitial(always)).toBe('shown');
    expect(named('prepareRewardVideoAd')).toEqual([{ adId: units.rewarded, npa: true, isTesting: true }]);
    expect(named('prepareInterstitial')).toEqual([{ adId: units.interstitial, npa: true, isTesting: true }]);
    expect(units.rewarded.startsWith(GOOGLE_TEST_AD_PUBLISHER)).toBe(true);

    const own = fakeAds();
    const ownUnits = { appId: 'ca-app-pub-0000000000000000~1', interstitial: 'ca-app-pub-0000000000000000/2', rewarded: 'ca-app-pub-0000000000000000/3' };
    await nativeAds({ plugin: own.plugin, ratings: RATINGS, platform: 'android', units: ownUnits, options: adRequestOptions() }).showRewarded(always);
    expect(own.named('prepareRewardVideoAd')).toEqual([{ adId: ownUnits.rewarded, npa: true, isTesting: false }]);
  });

  it('o rastreamento do iPhone nunca é pedido (nem consultado) enquanto o jogo não rastrear', async () => {
    for (const platform of ['ios', 'android'] as const) {
      const { plugin, named } = fakeAds();
      const bridge = nativeAds({ plugin, ratings: RATINGS, platform, units: AD_UNITS.test[platform], options: adRequestOptions() });
      await bridge.prepare();
      await bridge.showRewarded(always);
      await bridge.showInterstitial(always);
      expect(named('requestTrackingAuthorization'), platform).toEqual([]);
      expect(named('trackingAuthorizationStatus'), platform).toEqual([]);
    }
  });

  it('o pedido de rastreamento está preparado: só existiria com REQUEST_TRACKING ligado, no iPhone e sem resposta anterior', async () => {
    const tracking: AdRequestOptions = { ...adRequestOptions(), requestTracking: true };
    const asked = fakeAds({ tracking: 'notDetermined' });
    await nativeAds({ plugin: asked.plugin, ratings: RATINGS, platform: 'ios', units: AD_UNITS.test.ios, options: tracking }).prepare();
    expect(asked.named('requestTrackingAuthorization')).toHaveLength(1);

    const answered = fakeAds({ tracking: 'denied' });
    await nativeAds({ plugin: answered.plugin, ratings: RATINGS, platform: 'ios', units: AD_UNITS.test.ios, options: tracking }).prepare();
    expect(answered.named('requestTrackingAuthorization')).toEqual([]);

    const android = fakeAds();
    await nativeAds({ plugin: android.plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: tracking }).prepare();
    expect(android.named('trackingAuthorizationStatus')).toEqual([]);
  });

  it('a recompensa só existe quando o plugin diz que foi ganha; fechar antes não dá nada', async () => {
    const show = async (store: FakeAdsStore) => {
      const { plugin } = fakeAds(store);
      return nativeAds({ plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() }).showRewarded(always);
    };
    expect(await show({})).toBe('earned');
    expect(await show({ rewarded: 'REWARDED_AD_CANCELLED' })).toBe('dismissed');
    expect(await show({ rewarded: 'AD_EXPIRED' })).toBe('unavailable');
    expect(await show({ failPrepare: true })).toBe('unavailable');
  });

  it('confere de novo logo antes de mostrar: o anúncio carregado que não cabe mais é descartado sem aparecer', async () => {
    for (const kind of ['rewarded', 'interstitial'] as const) {
      const { plugin, named } = fakeAds();
      const bridge = nativeAds({ plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
      // A situação muda durante o download (o jogador abriu o fim de semana, por exemplo).
      let downloaded = false;
      const stillAllowed = () => !downloaded;
      const prepare = kind === 'rewarded' ? 'prepareRewardVideoAd' : 'prepareInterstitial';
      const original = plugin[prepare];
      plugin[prepare] = async (options) => {
        const loaded = await original(options);
        downloaded = true;
        return loaded;
      };
      const outcome = kind === 'rewarded' ? await bridge.showRewarded(stillAllowed) : await bridge.showInterstitial(stillAllowed);
      expect(outcome, kind).toBe('cancelled');
      expect(named(prepare), kind).toHaveLength(1);
      expect(named('showRewardVideoAd'), kind).toEqual([]);
      expect(named('showInterstitial'), kind).toEqual([]);
    }
    // Já sem lugar antes de pedir: nem baixa o anúncio.
    const { plugin, named } = fakeAds();
    const bridge = nativeAds({ plugin, ratings: RATINGS, platform: 'ios', units: AD_UNITS.test.ios, options: adRequestOptions() });
    expect(await bridge.showRewarded(() => false)).toBe('cancelled');
    expect(await bridge.showInterstitial(() => false)).toBe('cancelled');
    expect(named('prepareRewardVideoAd')).toEqual([]);
    expect(named('prepareInterstitial')).toEqual([]);
  });

  it('sem poder pedir anúncios (consentimento) ou sem a classificação máxima, não há anúncio', async () => {
    const blocked = fakeAds({ canRequestAds: false });
    const bridge = nativeAds({ plugin: blocked.plugin, ratings: RATINGS, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
    expect(await bridge.showRewarded(always)).toBe('unavailable');
    expect(await bridge.showInterstitial(always)).toBe('unavailable');
    expect(blocked.named('initialize')).toEqual([]);
    expect(blocked.named('prepareRewardVideoAd')).toEqual([]);

    const unrated = fakeAds();
    const noRating = nativeAds({ plugin: unrated.plugin, ratings: [], platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
    expect(await noRating.showInterstitial(always)).toBe('unavailable');
    expect(unrated.calls).toEqual([]);
  });
});

describe('anúncio de teste', () => {
  const screen = (result: 'earned' | 'dismissed') => {
    const shown: string[] = [];
    const presenter: SandboxAdPresenter = async (kind) => {
      shown.push(kind);
      return result;
    };
    return { shown, presenter };
  };

  it('sem a tela registrada não há anúncio nem recompensa', async () => {
    const bridge = sandboxAds(() => null);
    await bridge.prepare();
    expect(await bridge.showRewarded(always)).toBe('unavailable');
    expect(await bridge.showInterstitial(always)).toBe('unavailable');
  });

  it('a recompensa depende de ver até o fim; o anúncio entre temporadas só é mostrado', async () => {
    const seen = screen('earned');
    expect(await sandboxAds(() => seen.presenter).showRewarded(always)).toBe('earned');
    const closed = screen('dismissed');
    const bridge = sandboxAds(() => closed.presenter);
    expect(await bridge.showRewarded(always)).toBe('dismissed');
    expect(await bridge.showInterstitial(always)).toBe('shown');
    expect(closed.shown).toEqual(['rewarded', 'interstitial']);
  });

  it('a tela de teste também confere antes de abrir: sem lugar, ela nem aparece', async () => {
    const { shown, presenter } = screen('earned');
    const bridge = sandboxAds(() => presenter);
    expect(await bridge.showRewarded(() => false)).toBe('cancelled');
    expect(await bridge.showInterstitial(() => false)).toBe('cancelled');
    expect(shown).toEqual([]);
  });

  it('uma falha da tela de teste não vira recompensa', async () => {
    const bridge = sandboxAds(() => async () => {
      throw new Error('tela fechada');
    });
    expect(await bridge.showRewarded(always)).toBe('unavailable');
    expect(await bridge.showInterstitial(always)).toBe('unavailable');
  });

  it('a ponte do jogo usa a tela que a interface registrou', async () => {
    const bridge = adsBridge(SANDBOX);
    expect(await bridge.showRewarded(always)).toBe('unavailable');
    const { shown, presenter } = screen('earned');
    connectSandboxAds(presenter);
    try {
      expect(await bridge.showRewarded(always)).toBe('earned');
      expect(shown).toEqual(['rewarded']);
    } finally {
      connectSandboxAds(null);
    }
  });
});

/* ---------------- Sinal de idade ---------------- */

describe('sinal de idade', () => {
  it('a faixa sai dos limites que a loja informa; na dúvida, a mais protegida', () => {
    expect(AGE_SIGNAL).toEqual({ TEEN_FROM: 13, ADULT_FROM: 18 });
    expect(ageBandFromRange(18, undefined)).toBe('adult');
    expect(ageBandFromRange(21, 99)).toBe('adult');
    expect(ageBandFromRange(13, 15)).toBe('teen');
    expect(ageBandFromRange(16, 17)).toBe('teen');
    expect(ageBandFromRange(0, 12)).toBe('child');
    expect(ageBandFromRange(undefined, 12)).toBe('child');
    // Só o limite de cima, ou uma faixa que atravessa um corte: não dá para afirmar que é mais velho.
    expect(ageBandFromRange(undefined, 17)).toBe('child');
    expect(ageBandFromRange(0, 17)).toBe('child');
    expect(ageBandFromRange(undefined, undefined)).toBeNull();
  });

  it('no modo de teste vale o que o painel de teste escolheu; sem escolha, indisponível', async () => {
    expect(sandboxAgeSignal()).toEqual({ status: 'unavailable' });
    expect(await readAgeSignal('silent', SANDBOX)).toEqual({ status: 'unavailable' });
    setSandboxAgeSignal({ status: 'range', band: 'teen' });
    expect(await readAgeSignal('silent', SANDBOX)).toEqual({ status: 'range', band: 'teen' });
    expect(await readAgeSignal('ask', SANDBOX_ON_DEVICE)).toEqual({ status: 'range', band: 'teen' });
    setSandboxAgeSignal({ status: 'declined' });
    expect(await readAgeSignal()).toEqual({ status: 'declined' });
    setSandboxAgeSignal({ status: 'unavailable' });
    expect(await readAgeSignal()).toEqual({ status: 'unavailable' });
  });

  const fakeAge = (store: { available?: boolean; status?: string; lower?: number; upper?: number; fail?: boolean }) => {
    const calls: Array<[string, unknown]> = [];
    type Requested = Awaited<ReturnType<NativeAgeSignalApi['requestAgeRange']>>;
    const plugin: NativeAgeSignalApi = {
      isAvailable: async () => ({ available: store.available ?? true }),
      getAgeRange: async () => {
        calls.push(['getAgeRange', undefined]);
        if (store.fail) throw new Error('sem loja');
        return store.lower === undefined && store.upper === undefined ? {} : { ageRange: { lowerBound: store.lower, upperBound: store.upper } };
      },
      requestAgeRange: async (options) => {
        calls.push(['requestAgeRange', options]);
        if (store.fail) throw new Error('sem loja');
        return { status: (store.status ?? 'SHARED') as Requested['status'], ageRange: { lowerBound: store.lower, upperBound: store.upper } };
      },
    };
    return { plugin, calls };
  };

  it('leitura silenciosa: no Android lê o que a loja já tem; no iPhone não pergunta nada sem o toque do jogador', async () => {
    const android = fakeAge({ lower: 18 });
    expect(await nativeAgeSignal({ plugin: android.plugin, platform: 'android' })('silent')).toEqual({ status: 'range', band: 'adult' });
    expect(android.calls).toEqual([['getAgeRange', undefined]]);

    const ios = fakeAge({ lower: 18 });
    expect(await nativeAgeSignal({ plugin: ios.plugin, platform: 'ios' })('silent')).toEqual({ status: 'unavailable' });
    expect(ios.calls).toEqual([]);

    const empty = fakeAge({});
    expect(await nativeAgeSignal({ plugin: empty.plugin, platform: 'android' })('silent')).toEqual({ status: 'unavailable' });
  });

  it('com o toque do jogador, pede a faixa pelos dois cortes e entende a resposta', async () => {
    const teen = fakeAge({ lower: 13, upper: 17 });
    expect(await nativeAgeSignal({ plugin: teen.plugin, platform: 'ios' })('ask')).toEqual({ status: 'range', band: 'teen' });
    expect(teen.calls).toEqual([['requestAgeRange', { ageGates: [13, 18] }]]);

    const declined = fakeAge({ status: 'NOT_SHARED' });
    expect(await nativeAgeSignal({ plugin: declined.plugin, platform: 'ios' })('ask')).toEqual({ status: 'declined' });

    for (const status of ['UNSPECIFIED', 'VERIFICATION_REQUIRED', 'OUTRO']) {
      const other = fakeAge({ status, lower: 18 });
      expect(await nativeAgeSignal({ plugin: other.plugin, platform: 'android' })('ask'), status).toEqual({ status: 'unavailable' });
    }
    // Compartilhou, mas sem limite nenhum: não há faixa para afirmar.
    const hollow = fakeAge({ status: 'SHARED' });
    expect(await nativeAgeSignal({ plugin: hollow.plugin, platform: 'android' })('ask')).toEqual({ status: 'unavailable' });
  });

  it('sem o recurso no aparelho, ou com qualquer falha, o sinal é "indisponível" (o caso normal)', async () => {
    const missing = fakeAge({ available: false, lower: 18 });
    expect(await nativeAgeSignal({ plugin: missing.plugin, platform: 'android' })('ask')).toEqual({ status: 'unavailable' });
    expect(missing.calls).toEqual([]);
    const failing = fakeAge({ fail: true });
    expect(await nativeAgeSignal({ plugin: failing.plugin, platform: 'android' })('silent')).toEqual({ status: 'unavailable' });
    expect(await nativeAgeSignal({ plugin: failing.plugin, platform: 'ios' })('ask')).toEqual({ status: 'unavailable' });
  });
});

/* ---------------- Ranking ---------------- */

describe('ranking do desafio semanal', () => {
  const fakeRanking = (options: { signIn?: boolean; reject?: number } = {}) => {
    const sent: Array<[string, number]> = [];
    const opened: string[] = [];
    const bridge: GameServicesBridge = {
      signIn: async () => options.signIn ?? true,
      unlock: async () => {},
      submitScore: async (leaderboardId, score) => {
        if (score === options.reject) throw new Error('recusada');
        sent.push([leaderboardId, score]);
      },
      showLeaderboard: async (leaderboardId) => {
        opened.push(leaderboardId);
      },
    };
    return { sent, opened, bridge };
  };
  const pending = [
    { week: 10, score: 900 },
    { week: 11, score: 1200 },
  ];

  it('os ids dos rankings ainda não existem: nada é enviado e a pontuação da semana fica na fila', async () => {
    expect(weeklyLeaderboardId('gameCenter')).toBeNull();
    expect(weeklyLeaderboardId('playGames')).toBeNull();
    const { sent, opened, bridge } = fakeRanking();
    // A da semana passada sai da fila (não cabe mais no ranking); a da semana corrente espera.
    expect(await reportScores(pending, { enabled: true, platform: 'playGames', bridge, week: 11 })).toEqual([{ week: 10, score: 900 }]);
    expect(sent).toEqual([]);
    expect(await openWeeklyLeaderboard({ enabled: true, platform: 'playGames', bridge })).toBe(false);
    expect(opened).toEqual([]);
  });

  it('com a flag desligada, sem loja ou com um plugin sem ranking, nada é enviado', async () => {
    const { sent, bridge } = fakeRanking();
    const current = [{ week: 11, score: 1200 }];
    const options = { week: 11, leaderboardId: 'ranking-semanal' };
    expect(await reportScores(current, { ...options, enabled: false, platform: 'gameCenter', bridge })).toEqual([]);
    expect(await reportScores(current, { ...options, enabled: true, platform: null, bridge })).toEqual([]);
    expect(await reportScores(current, { ...options, enabled: true, platform: 'gameCenter', bridge: null })).toEqual([]);
    const achievementsOnly: GameServicesBridge = { signIn: async () => true, unlock: async () => {} };
    expect(await reportScores(current, { ...options, enabled: true, platform: 'gameCenter', bridge: achievementsOnly })).toEqual([]);
    expect(await openWeeklyLeaderboard({ enabled: true, platform: 'gameCenter', bridge: achievementsOnly, leaderboardId: 'ranking-semanal' })).toBe(false);
    expect(sent).toEqual([]);
  });

  it('com ranking cadastrado, envia a pontuação da semana corrente e devolve o que pode sair da fila', async () => {
    const { sent, opened, bridge } = fakeRanking();
    const options = { enabled: true, platform: 'gameCenter' as const, bridge, leaderboardId: 'ranking-semanal' };
    expect(await reportScores(pending, { ...options, week: 11 })).toEqual(pending);
    expect(sent).toEqual([['ranking-semanal', 1200]]);
    expect(await openWeeklyLeaderboard(options)).toBe(true);
    expect(opened).toEqual(['ranking-semanal']);
  });

  it('sem entrar na conta da loja, ou com a loja recusando, a pontuação da semana fica para a próxima vez', async () => {
    const offline = fakeRanking({ signIn: false });
    const options = { enabled: true, platform: 'playGames' as const, leaderboardId: 'ranking-semanal', week: 11 };
    expect(await reportScores(pending, { ...options, bridge: offline.bridge })).toEqual([{ week: 10, score: 900 }]);
    expect(offline.sent).toEqual([]);
    const refusing = fakeRanking({ reject: 1200 });
    expect(await reportScores(pending, { ...options, bridge: refusing.bridge })).toEqual([{ week: 10, score: 900 }]);
  });
});
