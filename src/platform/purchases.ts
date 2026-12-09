/**
 * Ponte de compras (Fase 9): o único módulo que fala com o plugin das lojas
 * (`@capgo/native-purchases`: StoreKit 2 no iPhone, Play Billing no Android, sem servidor).
 *
 * Quem usa é a store (`src/store/shopStore.ts`), sempre por `purchasesBridge(storage)`. A ponte fala
 * nos ids de produto do JOGO (`ProductId`, em `src/config/store.ts`); a tradução para o id de cada
 * loja (`appleId`, `googleId`) acontece aqui dentro.
 *
 * Três atendentes, escolhidos por `storeBackend()`:
 * - loja simulada (`STORE_MODE === 'sandbox'`, o que vale hoje): nada é cobrado. A confirmação é uma
 *   folha de teste que a interface registra com `connectSandboxPurchases`. Os "recibos" ficam numa
 *   chave própria do armazenamento (`SANDBOX_STORE_KEY`), que faz o papel da conta do jogador na
 *   loja: é o que "Restaurar compras" lê, mesmo depois de as compras do aparelho serem apagadas;
 * - plugin (`'live'` dentro do aplicativo), carregado só na hora, por `import()`;
 * - nenhum (`'live'` no navegador): o falso de navegador do plugin responde "compra aprovada", então
 *   ele nunca é carregado fora do aparelho.
 *
 * O contrato que a store precisa conhecer:
 * - `purchase` só devolve `purchased` com a transação confirmada pela loja. A store grava a compra
 *   nas compras do aparelho e guarda os ids já concedidos: o mesmo id pode voltar (`recovered`,
 *   `restore`) e não pode ser concedido duas vezes;
 * - `restore` REJEITA quando a loja não respondeu. Lista vazia quer dizer "a loja respondeu e não há
 *   compra": nunca trate uma falha como lista vazia (tiraria o premium de quem está sem rede);
 * - `refunded(known)` devolve os ids de transação que a loja deu como estornados. No iPhone a loja
 *   informa o estorno de qualquer compra, inclusive de pacote de dinheiro. No Android não há aviso:
 *   o item permanente estornado some da consulta de compras, e por isso a store passa em `known` os
 *   itens permanentes que tem como ativos (os que faltarem na resposta são dados como estornados);
 *   pacote de dinheiro já consumido e estornado depois NÃO é detectável no Android sem servidor
 *   (pendência em `docs/fase-9/plataforma.md`). Sem resposta da loja, a lista vem vazia: nada é tirado;
 * - `recovered` (opcional) devolve as compras que a loja confirmou e o jogo ainda não deu como
 *   recebidas (pagamento aprovado depois, aplicativo fechado no meio): chame na abertura e ao voltar
 *   ao aplicativo;
 * - `finish` (opcional) conclui na loja as compras que `purchase` e `recovered` devolveram. A store só
 *   chama depois de gravar a compra nas compras do aparelho. Até lá a compra continua pendente de
 *   conclusão e volta em `recovered` na próxima abertura: se o jogo fechar entre a confirmação e a
 *   gravação, nada se perde (no Android, um pacote consumido antes da gravação sumiria de vez).
 *
 * Nada aqui usa relógio nem acaso: os ids da loja simulada saem de um contador.
 */
import type { NativePurchasesPlugin, PURCHASE_TYPE, Transaction } from '@capgo/native-purchases';
import { z } from 'zod';
import { PRODUCTS, PRODUCT_IDS, type ProductId, isProductId, productName } from '@/config/store';
import type { StorageAdapter } from '@/persistence/storage';
import type { NativePlatform } from './native';
import { type StoreEnvironment, storeBackend, storeEnvironment } from './storeBackend';

/** Um produto como a loja o mostra: nome e preço já formatado (com a moeda). */
export interface StoreProduct {
  productId: string;
  title: string;
  price: string;
}

export type PurchaseOutcome =
  | { status: 'purchased'; transactionId: string }
  | { status: 'cancelled' }
  /** A loja aceitou o pedido e ainda não confirmou o pagamento (aprovação de um responsável, pagamento lento). */
  | { status: 'pending' }
  | { status: 'failed'; message: string };

/** Uma compra confirmada pela loja. */
export interface StorePurchase {
  productId: string;
  transactionId: string;
}

export interface PurchasesBridge {
  /** Nome e preço dos produtos pedidos. Sem resposta da loja, lista vazia. */
  products(ids: readonly string[]): Promise<StoreProduct[]>;
  purchase(productId: string): Promise<PurchaseOutcome>;
  /** As compras permanentes (premium e visual) que a conta da loja tem. Rejeita se a loja não respondeu. */
  restore(): Promise<StorePurchase[]>;
  /** Ids de transação estornados (ver o contrato no topo do arquivo). */
  refunded(known?: readonly StorePurchase[]): Promise<string[]>;
  /** Compras confirmadas pela loja que o jogo ainda não deu como recebidas (ver `finish`). */
  recovered?(): Promise<StorePurchase[]>;
  /**
   * Conclui na loja (no Android, reconhece ou consome) as compras que `purchase` e `recovered`
   * devolveram. Só depois de a compra estar gravada no aparelho. Nunca rejeita: se a conclusão falhar,
   * a compra volta em `recovered` e é concluída de novo.
   */
  finish?(transactionIds: readonly string[]): Promise<void>;
}

const FAILED_GENERIC = 'A loja não concluiu a compra. Tente de novo mais tarde.';
const FAILED_UNKNOWN_PRODUCT = 'Este produto não existe na loja.';

function failed(message: string): PurchaseOutcome {
  return { status: 'failed', message };
}

/* ---------------- Loja simulada ---------------- */

/** Chave dos recibos da loja simulada no armazenamento. Não começa com o nome de nenhum slot. */
export const SANDBOX_STORE_KEY = 'loja-de-teste';

const SandboxReceiptSchema = z.object({
  transactionId: z.string().min(1),
  productId: z.string().min(1),
  /** `pending`: pagamento ainda não aprovado. `refunded`: estornado pelo painel de teste. */
  state: z.enum(['pending', 'active', 'refunded']),
  /** O jogo já recebeu esta compra (pela compra, por `restore` ou por `recovered`)? */
  delivered: z.boolean(),
});
export type SandboxReceipt = z.infer<typeof SandboxReceiptSchema>;

const SandboxAccountSchema = z.object({
  version: z.literal(1),
  /** Quantas transações a loja simulada já emitiu: o id da próxima sai daqui. */
  counter: z.number().int().min(0),
  receipts: z.array(SandboxReceiptSchema),
});
type SandboxAccount = z.infer<typeof SandboxAccountSchema>;

/** O que a folha de compra de teste mostra. */
export interface SandboxPurchaseRequest {
  productId: ProductId;
  title: string;
  /** Preço de referência (dinheiro de verdade, provisório), já formatado. Nada é cobrado. */
  price: string;
  consumable: boolean;
}

/** A resposta da folha de teste: confirmar, cancelar, ou simular pagamento pendente e falha. */
export type SandboxPurchaseAnswer = 'confirm' | 'cancel' | 'pending' | 'fail';
export type SandboxPurchasePresenter = (request: SandboxPurchaseRequest) => Promise<SandboxPurchaseAnswer>;

let sandboxPresenter: SandboxPurchasePresenter | null = null;

/**
 * A interface registra aqui a folha de compra de teste (um componente montado na raiz do
 * aplicativo). Sem ela, a loja simulada não aprova nada: nenhuma compra sai sem o jogador confirmar.
 */
export function connectSandboxPurchases(presenter: SandboxPurchasePresenter | null): void {
  sandboxPresenter = presenter;
}

/** Id de transação da loja simulada: só letras, números e hífen (o motor recusa espaço e símbolo de moeda). */
export function sandboxTransactionId(counter: number): string {
  return `teste-${String(counter).padStart(6, '0')}`;
}

/** Preço de referência em reais, como texto. É dinheiro de verdade: não passa pelo dinheiro do jogo. */
export function referencePriceLabel(value: number | null): string {
  if (value === null) return 'Preço a definir';
  const [whole = '0', cents = '00'] = value.toFixed(2).split('.');
  return `R$ ${whole},${cents}`;
}

function emptyAccount(): SandboxAccount {
  return { version: 1, counter: 0, receipts: [] };
}

/**
 * Lê a conta simulada. Nada guardado (ou guardado de um jeito que este build não entende) é uma conta
 * vazia; erro de leitura do armazenamento sobe para quem chamou, que decide (ver `restore`).
 */
async function readAccount(storage: StorageAdapter): Promise<SandboxAccount> {
  const parsed = SandboxAccountSchema.safeParse(await storage.get(SANDBOX_STORE_KEY));
  return parsed.success ? parsed.data : emptyAccount();
}

/**
 * Mudanças na conta simulada acontecem uma de cada vez (ler, mudar, gravar): duas compras seguidas
 * não podem tirar o mesmo número do contador.
 */
let sandboxQueue: Promise<unknown> = Promise.resolve();

function updateAccount<T>(storage: StorageAdapter, change: (account: SandboxAccount) => { account: SandboxAccount; result: T }): Promise<T> {
  const run = sandboxQueue.then(async () => {
    const { account, result } = change(await readAccount(storage));
    await storage.setMany({ [SANDBOX_STORE_KEY]: account });
    return result;
  });
  sandboxQueue = run.catch(() => undefined);
  return run;
}

function isConsumable(productId: string): boolean {
  return isProductId(productId) && PRODUCTS[productId].type === 'consumable';
}

function markDelivered(storage: StorageAdapter, transactionIds: readonly string[]): Promise<void> {
  const ids = new Set(transactionIds);
  return updateAccount(storage, (account) => ({
    account: { ...account, receipts: account.receipts.map((receipt) => (ids.has(receipt.transactionId) ? { ...receipt, delivered: true } : receipt)) },
    result: undefined,
  }));
}

/**
 * A loja simulada. `presenterOf` existe para os testes passarem a folha de confirmação direto; o jogo
 * usa a que a interface registrou.
 */
export function sandboxPurchases(storage: StorageAdapter, presenterOf: () => SandboxPurchasePresenter | null = () => sandboxPresenter): PurchasesBridge {
  return {
    async products(ids) {
      return ids.filter(isProductId).map((id) => ({ productId: id, title: productName(id), price: referencePriceLabel(PRODUCTS[id].referencePriceBRL) }));
    },

    async purchase(productId) {
      if (!isProductId(productId)) return failed(FAILED_UNKNOWN_PRODUCT);
      const consumable = isConsumable(productId);
      try {
        if (!consumable) {
          // Item permanente que a conta já tem: a loja devolve a compra que existe, sem cobrar de novo.
          const owned = (await readAccount(storage)).receipts.find((receipt) => receipt.productId === productId && receipt.state === 'active');
          if (owned) return { status: 'purchased', transactionId: owned.transactionId };
        }
        const present = presenterOf();
        if (!present) return failed('A loja de teste ainda não abriu. Tente de novo.');
        const answer = await present({
          productId,
          title: productName(productId),
          price: referencePriceLabel(PRODUCTS[productId].referencePriceBRL),
          consumable,
        });
        if (answer === 'cancel') return { status: 'cancelled' };
        if (answer === 'fail') return failed('Compra de teste recusada. Nada foi cobrado.');
        const pending = answer === 'pending';
        const transactionId = await updateAccount(storage, (account) => {
          const counter = account.counter + 1;
          const receipt: SandboxReceipt = {
            transactionId: sandboxTransactionId(counter),
            productId,
            state: pending ? 'pending' : 'active',
            // Só `finish` dá a compra como recebida, depois de o jogo gravá-la.
            delivered: false,
          };
          return { account: { version: 1, counter, receipts: [...account.receipts, receipt] }, result: receipt.transactionId };
        });
        return pending ? { status: 'pending' } : { status: 'purchased', transactionId };
      } catch {
        return failed('Não foi possível registrar a compra de teste. Nada foi cobrado.');
      }
    },

    async restore() {
      const owned = (await readAccount(storage)).receipts.filter((receipt) => receipt.state === 'active' && !isConsumable(receipt.productId));
      const fresh = owned.filter((receipt) => !receipt.delivered).map((receipt) => receipt.transactionId);
      if (fresh.length > 0) await markDelivered(storage, fresh);
      return owned.map(({ productId, transactionId }) => ({ productId, transactionId }));
    },

    async refunded() {
      try {
        return (await readAccount(storage)).receipts.filter((receipt) => receipt.state === 'refunded').map((receipt) => receipt.transactionId);
      } catch {
        return [];
      }
    },

    async recovered() {
      try {
        const waiting = (await readAccount(storage)).receipts.filter((receipt) => receipt.state === 'active' && !receipt.delivered);
        return waiting.map(({ productId, transactionId }) => ({ productId, transactionId }));
      } catch {
        return [];
      }
    },

    async finish(transactionIds) {
      if (transactionIds.length === 0) return;
      await markDelivered(storage, transactionIds).catch(() => {
        // Sem gravar a marca, a compra volta em `recovered`, e o jogo não a concede duas vezes.
      });
    },
  };
}

/** Os recibos da loja simulada, para o painel "Modo de teste" de Ajustes. */
export async function sandboxReceipts(storage: StorageAdapter): Promise<SandboxReceipt[]> {
  try {
    return (await readAccount(storage)).receipts;
  } catch {
    return [];
  }
}

function setReceiptState(
  storage: StorageAdapter,
  transactionId: string,
  from: readonly SandboxReceipt['state'][],
  to: SandboxReceipt['state'],
): Promise<boolean> {
  return updateAccount(storage, (account) => {
    const found = account.receipts.some((receipt) => receipt.transactionId === transactionId && from.includes(receipt.state));
    const receipts = account.receipts.map((receipt) =>
      receipt.transactionId === transactionId && from.includes(receipt.state) ? { ...receipt, state: to } : receipt,
    );
    return { account: { ...account, receipts }, result: found };
  }).catch(() => false);
}

/**
 * Painel de teste: simula o estorno de uma compra pela loja. A próxima consulta de estornos
 * (`refunded`) devolve o id, e "Restaurar compras" deixa de devolver o item. Falso se o id não existe
 * ou já estava estornado.
 */
export function sandboxRefund(storage: StorageAdapter, transactionId: string): Promise<boolean> {
  return setReceiptState(storage, transactionId, ['active', 'pending'], 'refunded');
}

/** Painel de teste: aprova um pagamento que ficou pendente. A compra chega ao jogo por `recovered`. */
export function sandboxApprovePending(storage: StorageAdapter, transactionId: string): Promise<boolean> {
  return setReceiptState(storage, transactionId, ['pending'], 'active');
}

/** Painel de teste: esvazia a conta simulada (como trocar de conta na loja). O contador não volta. */
export function resetSandboxStore(storage: StorageAdapter): Promise<void> {
  return updateAccount(storage, (account) => ({ account: { version: 1, counter: account.counter, receipts: [] }, result: undefined }));
}

/* ---------------- Plugin das lojas ---------------- */

/** O que o jogo usa do plugin. Os testes passam um falso com estes métodos. */
export type NativePurchasesApi = Pick<
  NativePurchasesPlugin,
  'configure' | 'getProducts' | 'purchaseProduct' | 'restorePurchases' | 'getPurchases' | 'getUnfinishedTransactions' | 'finishTransaction' | 'consumePurchase'
>;

export interface NativePurchasesParts {
  plugin: NativePurchasesApi;
  /** O tipo "produto avulso" do plugin (o jogo não vende assinatura). */
  inapp: PURCHASE_TYPE;
  platform: NativePlatform;
}

/** Estado "comprado" de uma compra do Play Billing (`Purchase.PurchaseState.PURCHASED`). O iPhone não manda o campo. */
const ANDROID_PURCHASED = '1';

function storeIdOf(productId: ProductId, platform: NativePlatform): string {
  return platform === 'ios' ? PRODUCTS[productId].appleId : PRODUCTS[productId].googleId;
}

function gameIdOf(storeId: string, platform: NativePlatform): ProductId | null {
  return PRODUCT_IDS.find((id) => storeIdOf(id, platform) === storeId) ?? null;
}

/** O código e a mensagem de um erro do plugin (o Capacitor rejeita com `{ code, message }`). */
function errorInfo(error: unknown): { code: string; message: string } {
  if (typeof error !== 'object' || error === null) return { code: '', message: typeof error === 'string' ? error : '' };
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
  return { code, message };
}

/**
 * Traduz a recusa do plugin. O Android manda um código (`USER_CANCELED`, `PURCHASE_PENDING`…); o
 * iPhone, só a mensagem ("User cancelled", "Transaction pending").
 */
export function purchaseFailure(error: unknown): Exclude<PurchaseOutcome, { status: 'purchased' }> {
  const { code, message } = errorInfo(error);
  if (code === 'USER_CANCELED' || message === 'User cancelled') return { status: 'cancelled' };
  if (code === 'PURCHASE_PENDING' || message === 'Transaction pending') return { status: 'pending' };
  if (code === 'NETWORK_ERROR' || code === 'SERVICE_UNAVAILABLE' || code === 'SERVICE_DISCONNECTED' || code === 'SERVICE_TIMEOUT') {
    return { status: 'failed', message: 'Sem conexão com a loja. Confira a internet e tente de novo.' };
  }
  if (code === 'BILLING_UNAVAILABLE' || code === 'FEATURE_NOT_SUPPORTED')
    return { status: 'failed', message: 'As compras não estão disponíveis neste aparelho.' };
  if (code === 'ITEM_UNAVAILABLE' || code === 'PRODUCT_NOT_FOUND') return { status: 'failed', message: 'Este produto não está disponível na loja agora.' };
  return { status: 'failed', message: FAILED_GENERIC };
}

/** A transação vale como compra confirmada? Estornada, não conferida pela loja ou ainda pendente não vale. */
function isConfirmed(transaction: Transaction): boolean {
  if (!transaction.transactionId || transaction.revocationDate || transaction.verificationError) return false;
  return transaction.purchaseState === undefined || transaction.purchaseState === ANDROID_PURCHASED;
}

/**
 * A ponte sobre o plugin. Função pura sobre o que recebe (o plugin vem por parâmetro), para os testes
 * conferirem o fluxo com um plugin falso: nenhuma compilação nativa é possível no computador de
 * desenvolvimento.
 *
 * O plugin fica com a conclusão automática desligada (`autoFinishTransactions: false`, também em
 * `capacitor.config.ts`): quem conclui a transação é esta ponte, em `finish`, quando a store avisa que
 * a compra já está gravada no aparelho. Assim uma compra aprovada com o aplicativo fechado, ou
 * confirmada logo antes de ele fechar, não é concluída sem o jogo saber: ela espera em `recovered`. No Android, concluir é reconhecer (item permanente) ou consumir (pacote de dinheiro);
 * compra não reconhecida em 3 dias é reembolsada sozinha pela loja, então quem paga nunca fica sem o
 * item e sem o dinheiro.
 */
export function nativePurchases({ plugin, inapp, platform }: NativePurchasesParts): PurchasesBridge {
  let configured: Promise<void> | null = null;
  /** As transações confirmadas que esperam o jogo gravá-las para serem concluídas (`finish`). */
  const unsettled = new Map<string, { transaction: Transaction; productId: ProductId }>();
  const hold = (transaction: Transaction, productId: ProductId): void => {
    unsettled.set(transaction.transactionId, { transaction, productId });
  };
  const ready = (): Promise<void> => {
    configured ??= plugin.configure({ autoFinishTransactions: false }).catch(() => {
      // A configuração também está no capacitor.config.ts; uma falha aqui não impede a consulta à loja.
    });
    return configured;
  };

  /** Conclui a transação na loja. Se falhar, ela continua pendente de conclusão e volta em `recovered`. */
  const settle = async (transaction: Transaction, productId: ProductId): Promise<void> => {
    try {
      if (platform === 'android' && PRODUCTS[productId].type === 'consumable') {
        await plugin.consumePurchase({ purchaseToken: transaction.purchaseToken ?? transaction.transactionId });
      } else {
        await plugin.finishTransaction({ transactionId: transaction.transactionId });
      }
    } catch {
      // Sem rede na hora de concluir: a compra já vale para o jogo; a conclusão é refeita depois.
    }
  };

  /** As compras atuais da conta (itens ainda possuídos). Rejeita se a loja não respondeu. */
  const currentPurchases = async (): Promise<Transaction[]> => {
    const { purchases } = await plugin.getPurchases(platform === 'ios' ? { onlyCurrentEntitlements: true } : { productType: inapp });
    return purchases.filter(isConfirmed);
  };

  const permanent = (transactions: readonly Transaction[]): StorePurchase[] =>
    transactions.flatMap((transaction) => {
      const productId = gameIdOf(transaction.productIdentifier, platform);
      return productId && PRODUCTS[productId].type === 'non-consumable' ? [{ productId, transactionId: transaction.transactionId }] : [];
    });

  return {
    async products(ids) {
      const wanted = ids.filter(isProductId);
      if (wanted.length === 0) return [];
      try {
        await ready();
        const { products } = await plugin.getProducts({ productIdentifiers: wanted.map((id) => storeIdOf(id, platform)), productType: inapp });
        return products.flatMap((product) => {
          const productId = gameIdOf(product.identifier, platform);
          // O nome e o preço mostrados são os que a loja devolve, nunca um texto fixo do jogo.
          return productId ? [{ productId, title: product.title, price: product.priceString }] : [];
        });
      } catch {
        return [];
      }
    },

    async purchase(productId) {
      if (!isProductId(productId)) return failed(FAILED_UNKNOWN_PRODUCT);
      const storeId = storeIdOf(productId, platform);
      await ready();
      let transaction: Transaction;
      try {
        // Conclusão manual (ver `settle`): nem reconhecimento nem consumo automáticos.
        transaction = await plugin.purchaseProduct({
          productIdentifier: storeId,
          productType: inapp,
          quantity: 1,
          isConsumable: false,
          autoAcknowledgePurchases: false,
        });
      } catch (error) {
        if (errorInfo(error).code === 'ITEM_ALREADY_OWNED') {
          // Android: o item permanente já é da conta. Vale a compra que existe.
          const owned = await currentPurchases()
            .then((purchases) => purchases.find((purchase) => purchase.productIdentifier === storeId) ?? null)
            .catch(() => null);
          if (owned) {
            hold(owned, productId);
            return { status: 'purchased', transactionId: owned.transactionId };
          }
        }
        return purchaseFailure(error);
      }
      if (transaction.productIdentifier !== storeId || !isConfirmed(transaction)) {
        return transaction.purchaseState !== undefined && transaction.purchaseState !== ANDROID_PURCHASED && !transaction.revocationDate
          ? { status: 'pending' }
          : failed(FAILED_GENERIC);
      }
      hold(transaction, productId);
      return { status: 'purchased', transactionId: transaction.transactionId };
    },

    async restore() {
      await ready();
      // No iPhone isto sincroniza com a App Store e pode pedir a senha da conta: só no botão "Restaurar compras".
      await plugin.restorePurchases();
      return permanent(await currentPurchases());
    },

    async refunded(known = []) {
      try {
        await ready();
        if (platform === 'ios') {
          // O histórico do StoreKit 2 traz a data do estorno, inclusive de pacote de dinheiro já entregue.
          const { purchases } = await plugin.getPurchases();
          return purchases.filter((purchase) => Boolean(purchase.revocationDate)).map((purchase) => purchase.transactionId);
        }
        // Android: o item permanente estornado some das compras atuais. Só vale com a consulta bem-sucedida.
        const watched = known.filter((purchase) => isProductId(purchase.productId) && PRODUCTS[purchase.productId].type === 'non-consumable');
        if (watched.length === 0) return [];
        const current = new Set((await currentPurchases()).map((purchase) => purchase.transactionId));
        return watched.filter((purchase) => !current.has(purchase.transactionId)).map((purchase) => purchase.transactionId);
      } catch {
        return [];
      }
    },

    async recovered() {
      try {
        await ready();
        const { transactions } = await plugin.getUnfinishedTransactions();
        const delivered: StorePurchase[] = [];
        for (const transaction of transactions) {
          const productId = gameIdOf(transaction.productIdentifier, platform);
          if (!productId || !isConfirmed(transaction)) continue;
          hold(transaction, productId);
          delivered.push({ productId, transactionId: transaction.transactionId });
        }
        return delivered;
      } catch {
        return [];
      }
    },

    async finish(transactionIds) {
      for (const transactionId of transactionIds) {
        const held = unsettled.get(transactionId);
        if (!held) continue;
        unsettled.delete(transactionId);
        await settle(held.transaction, held.productId);
      }
    },
  };
}

/** Sem loja (modo de verdade no navegador): nada se compra e nada se afirma sobre as compras. */
export function unavailablePurchases(): PurchasesBridge {
  return {
    products: async () => [],
    purchase: async () => failed('As compras só funcionam no aplicativo instalado pela loja.'),
    restore: async () => {
      throw new Error('A loja não está disponível aqui.');
    },
    refunded: async () => [],
    recovered: async () => [],
    finish: async () => {},
  };
}

export type NativePurchasesLoader = (platform: NativePlatform) => Promise<PurchasesBridge>;

let loadedNative: Promise<PurchasesBridge> | null = null;

/** Carrega o plugin na primeira vez em que ele é necessário (não entra no pacote inicial do jogo). */
const loadNativePurchases: NativePurchasesLoader = (platform) => {
  loadedNative ??= import('@capgo/native-purchases').then(({ NativePurchases, PURCHASE_TYPE: purchaseType }) =>
    nativePurchases({ plugin: NativePurchases, inapp: purchaseType.INAPP, platform }),
  );
  return loadedNative;
};

/** A ponte do plugin, carregada sob demanda. Se o plugin não carregar, cada chamada responde como "sem loja". */
function lazyNativePurchases(platform: NativePlatform, load: NativePurchasesLoader): PurchasesBridge {
  const fallback = unavailablePurchases();
  const bridge = (): Promise<PurchasesBridge> => load(platform).catch(() => fallback);
  return {
    products: async (ids) => (await bridge()).products(ids),
    purchase: async (productId) => (await bridge()).purchase(productId),
    restore: async () => (await bridge()).restore(),
    refunded: async (known) => (await bridge()).refunded(known),
    recovered: async () => (await (await bridge()).recovered?.()) ?? [],
  };
}

/**
 * A ponte de compras que vale agora. `storage` é o armazenamento do jogo (o mesmo dos saves): a loja
 * simulada guarda nele os recibos. `env` e `load` existem para os testes.
 */
export function purchasesBridge(
  storage: StorageAdapter,
  env: StoreEnvironment = storeEnvironment(),
  load: NativePurchasesLoader = loadNativePurchases,
): PurchasesBridge {
  const backend = storeBackend(env);
  if (backend === 'sandbox') return sandboxPurchases(storage);
  if (backend === 'native' && env.platform !== null) return lazyNativePurchases(env.platform, load);
  return unavailablePurchases();
}
