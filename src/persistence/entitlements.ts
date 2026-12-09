/**
 * Compras do aparelho (Fase 9): o que foi comprado na loja, o visual equipado e as pontuações do
 * desafio semanal. Fica FORA dos saves, numa chave própria do mesmo armazenamento (como o progresso
 * do aparelho, `progress.ts`): vale para todas as carreiras, e apagar um save (`deleteSave`, que só
 * apaga as chaves do slot) não toca nela.
 *
 * É um caderno, não um cofre. O arquivo pode ser apagado ou editado; quem sabe o que foi comprado é
 * a loja. Por isso "Restaurar compras" manda nos produtos que não se gastam (`reconcileWithStore`) e
 * o estorno informado pela loja tira o direito (`markRefunded`). Duas coisas a loja não devolve e
 * este arquivo guarda com cuidado: o crédito de um pacote de dinheiro comprado e ainda não aplicado
 * a uma carreira (nunca expira; não há regra de tempo aqui) e o estorno de pacote que ainda falta
 * descontar de uma carreira.
 *
 * Tudo aqui é função pura: nada lê o relógio (a data vem de quem chama, a store) nem o aparelho.
 * Toda função devolve o MESMO objeto quando nada muda, para a store gravar só quando houver mudança
 * (`tests/autosave.test.ts` conta as gravações). O motor não sabe o que é compra: quem confere o
 * direito é a store, antes de chamar o motor.
 */
import { z } from 'zod';
import { PRODUCT_IDS, PRODUCTS, isProductId, type ProductId } from '@/config/store';
import { SHOP_ITEM_IDS, SHOP_ITEMS, shopItem, type ShopItemId, type ShopItemKind, type ShopNumberRange } from '@/data/shop';
import type { CashPackId } from '@/domain/schemas';
import type { StorageAdapter } from './storage';

/** Chave das compras no armazenamento. Não começa com o nome de nenhum slot nem se parece com uma cópia de save. */
export const ENTITLEMENTS_KEY = 'compras-do-aparelho';
/**
 * Cópia das compras, gravada junto com a principal sempre que o que está em memória reflete o que
 * estava gravado. Um arquivo principal ilegível (truncado, editado) cai nela, e uma gravação feita sem
 * conseguir ler o arquivo nunca a apaga (`saveEntitlements` com `backup: false`). Também não se parece
 * com cópia de save (`.backup`, `.original-v…`): a lista de saves e a das cópias não a veem.
 */
export const ENTITLEMENTS_BACKUP_KEY = 'compras-do-aparelho.anterior';

const PurchaseSchema = z.object({
  /** Id da transação na loja (ou na loja simulada). Único: a mesma transação nunca entra duas vezes. */
  transactionId: z.string().min(1),
  /**
   * Id do produto no jogo (`PRODUCT_IDS`). É texto livre de propósito: uma compra de um produto que
   * este build não conhece (gravada por uma versão mais nova) fica guardada e só não concede nada aqui.
   */
  productId: z.string().min(1),
  /** Quando a compra foi registrada neste aparelho (data do aparelho, ISO). */
  at: z.string(),
  status: z.enum(['active', 'refunded']),
  /** Pacote de dinheiro: a carreira que recebeu o valor. `null` = crédito ainda não aplicado. */
  careerId: z.string().nullable(),
  /** Compra estornada: não falta descontar nada de carreira nenhuma por causa dela. */
  settled: z.boolean(),
});
export type DevicePurchase = z.infer<typeof PurchaseSchema>;

const LoadoutSchema = z.object({
  /** Capacete de loja equipado. `null` = vale o capacete das conquistas (`progress.helmet`). */
  helmet: z.string().nullable(),
  /** `null` nos demais = o padrão do jogo. */
  suit: z.string().nullable(),
  kartLivery: z.string().nullable(),
  carLivery: z.string().nullable(),
  celebration: z.string().nullable(),
  /** Número escolhido para o carro (só com o item "Número à escolha"). */
  number: z.number().int().nullable(),
});
export type Loadout = z.infer<typeof LoadoutSchema>;

const WeeklyScoreSchema = z.object({ week: z.number().int().min(0), score: z.number().int() });
export type WeeklyScore = z.infer<typeof WeeklyScoreSchema>;

const WeeklySchema = z.object({
  /** Melhor pontuação deste aparelho em cada semana (a chave é o número da semana). */
  best: z.record(z.string(), z.number().int()),
  /** Pontuações que ainda não foram enviadas ao ranking da loja. */
  pendingScores: z.array(WeeklyScoreSchema),
});

export interface DeviceEntitlements {
  version: 1;
  purchases: DevicePurchase[];
  loadout: Loadout;
  weekly: z.infer<typeof WeeklySchema>;
}

// A raiz só confere a versão: cada parte é lida por conta própria (ver `parseEntitlements`).
const RootSchema = z.object({ version: z.literal(1), purchases: z.unknown(), loadout: z.unknown(), weekly: z.unknown() });

const emptyLoadout = (): Loadout => ({ helmet: null, suit: null, kartLivery: null, carLivery: null, celebration: null, number: null });

export function emptyEntitlements(): DeviceEntitlements {
  return { version: 1, purchases: [], loadout: emptyLoadout(), weekly: { best: {}, pendingScores: [] } };
}

/**
 * Lê o que estiver guardado, parte por parte: uma compra estragada não leva as outras junto, e um
 * visual ou uma pontuação ilegível volta ao padrão sem apagar as compras (um crédito de pacote ainda
 * não aplicado não tem como ser recuperado na loja). Sem nada guardado, ou de um formato que este
 * build não conhece, começa vazio.
 */
export function parseEntitlements(raw: unknown): DeviceEntitlements {
  const root = RootSchema.safeParse(raw);
  if (!root.success) return emptyEntitlements();
  const seen = new Set<string>();
  const purchases: DevicePurchase[] = [];
  for (const entry of Array.isArray(root.data.purchases) ? root.data.purchases : []) {
    const parsed = PurchaseSchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data.transactionId)) continue;
    seen.add(parsed.data.transactionId);
    purchases.push(parsed.data);
  }
  const loadout = LoadoutSchema.safeParse(root.data.loadout);
  const weekly = WeeklySchema.safeParse(root.data.weekly);
  return sanitizeLoadout({
    version: 1,
    purchases,
    loadout: loadout.success ? loadout.data : emptyLoadout(),
    weekly: weekly.success ? weekly.data : { best: {}, pendingScores: [] },
  });
}

/**
 * O que foi lido do aparelho e se a leitura deu certo. `ok`: as duas chaves foram lidas sem erro e havia
 * compras legíveis (na principal, na cópia ou nas duas, juntas). `absent`: nada legível, sem erro do
 * armazenamento (aparelho novo, ou o arquivo do aplicativo que não abriu: a leitura de arquivos do
 * aparelho não distingue os dois casos). `failed`: o armazenamento deu erro em pelo menos uma das
 * chaves; as compras trazem o que deu para ler da outra (talvez nada). Só `ok` é a lista completa: nos
 * outros, gravar por cima apagaria o que não foi lido. Uma principal que deu erro pode guardar o que a
 * cópia não tem (uma gravação feita sem conseguir ler, ver `saveEntitlements`), por isso a cópia
 * sozinha não basta para dar a leitura por boa.
 */
export interface EntitlementsRead {
  entitlements: DeviceEntitlements;
  status: 'ok' | 'absent' | 'failed';
}

/** As compras guardadas neste valor, ou null se ele não é uma lista de compras deste formato. */
function readEntitlementsValue(raw: unknown): DeviceEntitlements | null {
  return RootSchema.safeParse(raw).success ? parseEntitlements(raw) : null;
}

/**
 * Lê as compras do aparelho, da chave principal e da cópia. Com as duas legíveis, junta as duas
 * (`mergeEntitlements`): normalmente são iguais, e quando a principal foi gravada sem conseguir ler o
 * arquivo, a cópia devolve o que ficou de fora. Nunca trava o jogo.
 */
export async function readDeviceEntitlements(storage: StorageAdapter): Promise<EntitlementsRead> {
  let failed = false;
  const read = async (key: string): Promise<DeviceEntitlements | null> => {
    try {
      return readEntitlementsValue(await storage.get(key));
    } catch {
      failed = true;
      return null;
    }
  };
  const primary = await read(ENTITLEMENTS_KEY);
  const backup = await read(ENTITLEMENTS_BACKUP_KEY);
  const found = primary && backup ? mergeEntitlements(backup, primary) : (primary ?? backup);
  if (failed) return { entitlements: found ?? emptyEntitlements(), status: 'failed' };
  return found ? { entitlements: found, status: 'ok' } : { entitlements: emptyEntitlements(), status: 'absent' };
}

/** Lê as compras do aparelho, sem dizer se a leitura deu certo. O que não der para ler vira vazio. */
export async function loadEntitlements(storage: StorageAdapter): Promise<DeviceEntitlements> {
  return (await readDeviceEntitlements(storage)).entitlements;
}

/**
 * Grava as compras. Chame só quando o objeto mudou (as funções daqui devolvem o mesmo quando nada
 * muda). `backup: false` grava só a chave principal: é o que a store faz quando não conseguiu ler o
 * arquivo, para a cópia guardar o que havia antes.
 */
export async function saveEntitlements(storage: StorageAdapter, entitlements: DeviceEntitlements, options: { backup?: boolean } = {}): Promise<void> {
  const entries: Record<string, unknown> = { [ENTITLEMENTS_KEY]: entitlements };
  if (options.backup ?? true) entries[ENTITLEMENTS_BACKUP_KEY] = entitlements;
  await storage.setMany(entries);
}

/**
 * Junta o que está gravado (`stored`) ao que está em memória (`current`), quando a memória não saiu
 * de uma leitura boa: uma falha passageira do armazenamento deixou a lista vazia, e a sessão seguiu
 * comprando, recebendo compras recuperadas ou marcando estornos. Nada do que estava gravado se perde,
 * e nada do que a sessão fez é desfeito:
 *
 * - compra que só um dos lados conhece entra (as da memória primeiro, na ordem delas);
 * - produto que não se gasta (premium, visual): vale a memória, que já passou pela loja (restauração e
 *   estornos mandam nele, e a loja os informa de novo a cada consulta);
 * - pacote de dinheiro (e produto que este build não conhece): as marcas só andam para a frente. O
 *   estornado não volta a ativo (voltaria a ser crédito), a carreira que recebeu o valor não se perde,
 *   e o estorno já descontado dessa carreira continua descontado;
 * - visual: a escolha da memória, e o gravado onde a memória está no padrão;
 * - desafio semanal: a melhor pontuação de cada semana, dos dois lados, e as pontuações por enviar.
 *
 * Devolve `current` (o mesmo objeto) quando o gravado não acrescenta nada.
 */
export function mergeEntitlements(stored: DeviceEntitlements, current: DeviceEntitlements): DeviceEntitlements {
  let changed = false;
  const storedById = new Map(stored.purchases.map((purchase) => [purchase.transactionId, purchase]));
  const purchases = current.purchases.map((purchase) => {
    const old = storedById.get(purchase.transactionId);
    const combined = old ? combinePurchase(old, purchase) : purchase;
    if (combined !== purchase) changed = true;
    return combined;
  });
  const known = new Set(current.purchases.map((purchase) => purchase.transactionId));
  for (const purchase of stored.purchases) {
    if (known.has(purchase.transactionId)) continue;
    purchases.push(purchase);
    changed = true;
  }

  const loadout = { ...current.loadout };
  for (const slot of LOADOUT_SLOTS) {
    if (loadout[slot] !== null || stored.loadout[slot] === null) continue;
    loadout[slot] = stored.loadout[slot];
    changed = true;
  }
  if (loadout.number === null && stored.loadout.number !== null) {
    loadout.number = stored.loadout.number;
    changed = true;
  }

  const best = { ...current.weekly.best };
  for (const [week, score] of Object.entries(stored.weekly.best)) {
    const mine = best[week];
    if (mine !== undefined && mine >= score) continue;
    best[week] = score;
    changed = true;
  }
  const pendingScores = [...current.weekly.pendingScores];
  for (const score of stored.weekly.pendingScores) {
    const index = pendingScores.findIndex((pending) => pending.week === score.week);
    const mine = index >= 0 ? pendingScores[index] : undefined;
    if (mine && mine.score >= score.score) continue;
    if (index >= 0) pendingScores.splice(index, 1, score);
    else pendingScores.push(score);
    changed = true;
  }

  return changed ? sanitizeLoadout({ ...current, purchases, loadout, weekly: { best, pendingScores } }) : current;
}

/** A mesma transação vista dos dois lados (o gravado e a memória): ver `mergeEntitlements`. */
function combinePurchase(stored: DevicePurchase, current: DevicePurchase): DevicePurchase {
  if (isNonConsumable(current)) return current;
  const status = stored.status === 'refunded' || current.status === 'refunded' ? 'refunded' : 'active';
  const careerId = current.careerId ?? stored.careerId;
  // Estornado sem carreira: nada a descontar. Com carreira, descontado só se um dos lados já tinha
  // descontado o estorno sabendo de que carreira ele sai.
  const settled =
    status === 'active'
      ? false
      : careerId === null || [stored, current].some((side) => side.status === 'refunded' && side.settled && side.careerId === careerId);
  if (status === current.status && careerId === current.careerId && settled === current.settled) return current;
  return { ...current, status, careerId, settled };
}

/* ---------------- O que cada compra concede ---------------- */

/**
 * O id do produto no jogo. As lojas usam outro id para o mesmo produto (`PRODUCTS[id].appleId` e
 * `googleId`, com sublinhado): aqui os dois caminhos chegam ao mesmo lugar, para uma compra nunca
 * ficar guardada com um id que o catálogo não reconhece. Id desconhecido volta como veio.
 */
export function gameProductId(id: string): string {
  if (isProductId(id)) return id;
  return PRODUCT_IDS.find((known) => PRODUCTS[known].appleId === id || PRODUCTS[known].googleId === id) ?? id;
}

function productOf(purchase: DevicePurchase): (typeof PRODUCTS)[ProductId] | null {
  return isProductId(purchase.productId) ? PRODUCTS[purchase.productId] : null;
}

/** O pacote de dinheiro desta compra, ou null se ela é de outra coisa. */
function cashPackOf(purchase: DevicePurchase): CashPackId | null {
  const grant = productOf(purchase)?.grant;
  return grant?.kind === 'cash-pack' ? grant.pack : null;
}

/** Compra de produto que não se gasta (premium, visual, coleção) e que este build conhece. */
function isNonConsumable(purchase: DevicePurchase): boolean {
  return productOf(purchase)?.type === 'non-consumable';
}

/** O premium "Dinastia" está comprado (e não foi estornado)? A flag `premium` do build é conferida pela store. */
export function ownsPremium(entitlements: DeviceEntitlements): boolean {
  return entitlements.purchases.some((purchase) => purchase.status === 'active' && productOf(purchase)?.grant.kind === 'premium');
}

/** Os produtos que não se gastam e estão comprados, na ordem do catálogo. Pacote de dinheiro não é "possuído": é gasto. */
export function ownedProducts(entitlements: DeviceEntitlements): ProductId[] {
  const owned = new Set(entitlements.purchases.filter((purchase) => purchase.status === 'active' && isNonConsumable(purchase)).map((p) => p.productId));
  return PRODUCT_IDS.filter((id) => owned.has(id));
}

/** Os itens de visual liberados, na ordem do catálogo: os comprados avulsos e os de cada coleção comprada. */
export function ownedItems(entitlements: DeviceEntitlements): ShopItemId[] {
  const owned = new Set<ShopItemId>();
  for (const id of ownedProducts(entitlements)) {
    const { grant } = PRODUCTS[id];
    if (grant.kind === 'items') for (const item of grant.items) owned.add(item);
  }
  return SHOP_ITEM_IDS.filter((id) => owned.has(id));
}

/* ---------------- Compra, estorno e restauração ---------------- */

/**
 * Registra uma compra confirmada pela loja. A mesma transação nunca entra duas vezes: a loja pode
 * entregar a mesma compra de novo (ouvinte de transações, restauração), e repetir não muda nada,
 * nem reativa uma compra já estornada.
 */
export function recordPurchase(entitlements: DeviceEntitlements, purchase: { transactionId: string; productId: string; at: string }): DeviceEntitlements {
  const { transactionId, at } = purchase;
  if (transactionId.length === 0 || purchase.productId.length === 0) return entitlements;
  if (entitlements.purchases.some((known) => known.transactionId === transactionId)) return entitlements;
  const added: DevicePurchase = { transactionId, productId: gameProductId(purchase.productId), at, status: 'active', careerId: null, settled: false };
  return { ...entitlements, purchases: [...entitlements.purchases, added] };
}

/**
 * A loja estornou estas transações: o direito sai e o visual que dependia dele volta ao padrão.
 * Pacote de dinheiro já aplicado fica marcado para ser descontado da carreira que o recebeu
 * (`cashRefundsFor`); o que ainda não tinha sido aplicado deixa de ser crédito. Ids desconhecidos e
 * compras já estornadas são ignorados: a mesma lista pode chegar quantas vezes for.
 */
export function markRefunded(entitlements: DeviceEntitlements, transactionIds: readonly string[]): DeviceEntitlements {
  const wanted = new Set(transactionIds);
  if (!entitlements.purchases.some((purchase) => wanted.has(purchase.transactionId) && purchase.status === 'active')) return entitlements;
  const purchases = entitlements.purchases.map((purchase) =>
    wanted.has(purchase.transactionId) && purchase.status === 'active' ? refunded(purchase) : purchase,
  );
  return sanitizeLoadout({ ...entitlements, purchases });
}

/** Só o pacote de dinheiro que entrou numa carreira deixa algo a descontar. */
function refunded(purchase: DevicePurchase): DevicePurchase {
  return { ...purchase, status: 'refunded', settled: !(cashPackOf(purchase) !== null && purchase.careerId !== null) };
}

/**
 * "Restaurar compras": o que a loja devolve manda nos produtos que não se gastam. O que ela devolve
 * fica ativo (inclusive o que este aparelho não conhecia ou dava como estornado); o que ela não
 * devolve deixa de valer, e o visual equipado que dependia disso volta ao padrão.
 *
 * Pacotes de dinheiro não passam por aqui: a loja não os devolve na restauração, e um crédito ainda
 * não aplicado nunca some por causa dela. Compras de produto que este build não conhece também
 * ficam como estão.
 *
 * Só chame com a resposta de uma consulta que deu certo: sem rede, a lista vazia não quer dizer
 * que nada foi comprado, e o estado tem de ficar como estava.
 */
export function reconcileWithStore(
  entitlements: DeviceEntitlements,
  restored: ReadonlyArray<{ productId: string; transactionId: string }>,
  now: string,
): DeviceEntitlements {
  const fromStore = restored
    .map((entry) => ({ transactionId: entry.transactionId, productId: gameProductId(entry.productId) }))
    .filter((entry) => entry.transactionId.length > 0 && isProductId(entry.productId) && PRODUCTS[entry.productId].type === 'non-consumable');
  const restoredTransactions = new Set(fromStore.map((entry) => entry.transactionId));
  const restoredProducts = new Set(fromStore.map((entry) => entry.productId));

  let changed = false;
  const purchases = entitlements.purchases.map((purchase) => {
    if (!isNonConsumable(purchase)) return purchase;
    // A transação que a loja devolveu vale; outra transação do mesmo produto fica como estava (o
    // produto está comprado de qualquer jeito); produto que a loja não devolveu deixa de valer.
    const status = restoredTransactions.has(purchase.transactionId) ? 'active' : restoredProducts.has(purchase.productId) ? purchase.status : 'refunded';
    if (status === purchase.status) return purchase;
    changed = true;
    return status === 'active' ? { ...purchase, status, settled: false } : refunded(purchase);
  });
  const known = new Set(purchases.map((purchase) => purchase.transactionId));
  for (const entry of fromStore) {
    if (known.has(entry.transactionId)) continue;
    known.add(entry.transactionId);
    purchases.push({ transactionId: entry.transactionId, productId: entry.productId, at: now, status: 'active', careerId: null, settled: false });
    changed = true;
  }
  return changed ? sanitizeLoadout({ ...entitlements, purchases }) : entitlements;
}

/* ---------------- Pacotes de dinheiro ---------------- */

export interface PendingCashCredit {
  transactionId: string;
  packId: CashPackId;
  /** Quando foi comprado. Só para mostrar: o crédito não expira. */
  at: string;
}

/**
 * Pacotes de dinheiro comprados e ainda não aplicados a uma carreira (a compra foi confirmada sem
 * carreira aberta, ou a carreira não pôde receber). Ficam disponíveis até serem aplicados: não há
 * prazo, e nenhuma função daqui os apaga, a não ser o estorno da própria compra.
 */
export function pendingCashCredits(entitlements: DeviceEntitlements): PendingCashCredit[] {
  return entitlements.purchases.flatMap((purchase) => {
    const packId = cashPackOf(purchase);
    return packId !== null && purchase.status === 'active' && purchase.careerId === null
      ? [{ transactionId: purchase.transactionId, packId, at: purchase.at }]
      : [];
  });
}

/**
 * Anota a carreira que recebeu o crédito. Chame depois de `applyCashPack` e de o save ser gravado:
 * se o jogo fechar no meio, o crédito continua pendente e o motor não credita duas vezes a mesma
 * transação na mesma carreira.
 */
export function markCashApplied(entitlements: DeviceEntitlements, transactionId: string, careerId: string): DeviceEntitlements {
  const target = entitlements.purchases.find((purchase) => purchase.transactionId === transactionId);
  if (!target || cashPackOf(target) === null || target.status !== 'active' || target.careerId !== null) return entitlements;
  return { ...entitlements, purchases: entitlements.purchases.map((purchase) => (purchase === target ? { ...purchase, careerId } : purchase)) };
}

/**
 * As transações de pacote de dinheiro estornadas que entraram nesta carreira, para passar a
 * `refundCashPacks` (motor) toda vez que a carreira for aberta. Vêm todas, inclusive as já
 * descontadas uma vez: a mesma carreira pode estar em mais de um slot, numa cópia de segurança ou
 * num arquivo exportado, e cada cópia tem de devolver o dinheiro. O motor ignora o que o save já
 * devolveu, então repetir não desconta duas vezes.
 */
export function cashRefundsFor(entitlements: DeviceEntitlements, careerId: string): string[] {
  return entitlements.purchases
    .filter((purchase) => purchase.status === 'refunded' && cashPackOf(purchase) !== null && purchase.careerId === careerId)
    .map((purchase) => purchase.transactionId);
}

/** Estornos de pacote que ainda não foram descontados de nenhuma cópia da carreira que recebeu o valor. */
export function unsettledCashRefunds(entitlements: DeviceEntitlements): Array<{ transactionId: string; careerId: string }> {
  return entitlements.purchases.flatMap((purchase) =>
    purchase.status === 'refunded' && !purchase.settled && purchase.careerId !== null && cashPackOf(purchase) !== null
      ? [{ transactionId: purchase.transactionId, careerId: purchase.careerId }]
      : [],
  );
}

/** O estorno destas transações já foi descontado de uma carreira. */
export function markSettled(entitlements: DeviceEntitlements, transactionIds: readonly string[]): DeviceEntitlements {
  const wanted = new Set(transactionIds);
  const pending = (purchase: DevicePurchase) => wanted.has(purchase.transactionId) && purchase.status === 'refunded' && !purchase.settled;
  if (!entitlements.purchases.some(pending)) return entitlements;
  return { ...entitlements, purchases: entitlements.purchases.map((purchase) => (pending(purchase) ? { ...purchase, settled: true } : purchase)) };
}

/* ---------------- Visual equipado ---------------- */

/** As peças do visual que levam um item de loja (o número fica à parte). */
export const LOADOUT_SLOTS = ['helmet', 'suit', 'kartLivery', 'carLivery', 'celebration'] as const;
export type LoadoutSlot = (typeof LOADOUT_SLOTS)[number];

/** Que tipo de item cabe em cada peça. A pintura é um item só, que serve ao kart e ao carro. */
const SLOT_KIND: Readonly<Record<LoadoutSlot, ShopItemKind>> = {
  helmet: 'helmet',
  suit: 'suit',
  kartLivery: 'livery',
  carLivery: 'livery',
  celebration: 'celebration',
};

/** Uma troca no visual. `null` volta ao padrão do jogo (no capacete, ao das conquistas). */
export type LoadoutChoice = { slot: LoadoutSlot; item: string | null } | { slot: 'number'; number: number | null };

/** A faixa do número à escolha, se o item que a libera estiver comprado. */
export function numberChoiceRange(entitlements: DeviceEntitlements): ShopNumberRange | null {
  const owned = ownedItems(entitlements);
  for (const item of SHOP_ITEMS) if (item.kind === 'number' && owned.includes(item.id)) return item.design;
  return null;
}

function numberAllowed(range: ShopNumberRange | null, value: number): boolean {
  return range !== null && Number.isInteger(value) && value >= range.min && value <= range.max;
}

/** A escolha vale? Voltar ao padrão vale sempre; o resto, só com o item comprado e do tipo certo. */
export function canEquip(entitlements: DeviceEntitlements, choice: LoadoutChoice): boolean {
  if (choice.slot === 'number') return choice.number === null || numberAllowed(numberChoiceRange(entitlements), choice.number);
  if (choice.item === null) return true;
  return shopItem(choice.item)?.kind === SLOT_KIND[choice.slot] && (ownedItems(entitlements) as string[]).includes(choice.item);
}

/** Equipa um item (ou escolhe o número), se a escolha valer; senão, nada muda. */
export function equip(entitlements: DeviceEntitlements, choice: LoadoutChoice): DeviceEntitlements {
  if (!canEquip(entitlements, choice)) return entitlements;
  const loadout: Loadout =
    choice.slot === 'number' ? { ...entitlements.loadout, number: choice.number } : { ...entitlements.loadout, [choice.slot]: choice.item };
  return LOADOUT_SLOTS.every((slot) => loadout[slot] === entitlements.loadout[slot]) && loadout.number === entitlements.loadout.number
    ? entitlements
    : { ...entitlements, loadout };
}

/**
 * Tira do visual o que não está mais comprado (item estornado, coleção estornada, arquivo editado):
 * cada peça assim volta ao padrão. É chamada na leitura, no estorno e na restauração.
 */
export function sanitizeLoadout(entitlements: DeviceEntitlements): DeviceEntitlements {
  const loadout = { ...entitlements.loadout };
  let changed = false;
  for (const slot of LOADOUT_SLOTS) {
    if (loadout[slot] === null || canEquip(entitlements, { slot, item: loadout[slot] })) continue;
    loadout[slot] = null;
    changed = true;
  }
  if (loadout.number !== null && !canEquip(entitlements, { slot: 'number', number: loadout.number })) {
    loadout.number = null;
    changed = true;
  }
  return changed ? { ...entitlements, loadout } : entitlements;
}

/* ---------------- Desafio semanal ---------------- */

/** A melhor pontuação deste aparelho na semana, ou null se ainda não há nenhuma. */
export function weeklyBest(entitlements: DeviceEntitlements, week: number): number | null {
  return entitlements.weekly.best[String(week)] ?? null;
}

/**
 * Guarda a pontuação do desafio semanal. Só a melhor de cada semana fica, e só ela entra na fila do
 * ranking da loja (uma por semana: a melhor nova toma o lugar da que ainda não tinha sido enviada).
 */
export function recordWeeklyScore(entitlements: DeviceEntitlements, week: number, score: number): DeviceEntitlements {
  if (!Number.isInteger(week) || week < 0 || !Number.isInteger(score)) return entitlements;
  const best = weeklyBest(entitlements, week);
  if (best !== null && best >= score) return entitlements;
  return {
    ...entitlements,
    weekly: {
      best: { ...entitlements.weekly.best, [String(week)]: score },
      pendingScores: [...entitlements.weekly.pendingScores.filter((pending) => pending.week !== week), { week, score }],
    },
  };
}

/** Tira da fila as pontuações que o ranking da loja já recebeu. Uma melhor, guardada depois do envio, continua na fila. */
export function markScoresReported(entitlements: DeviceEntitlements, reported: readonly WeeklyScore[]): DeviceEntitlements {
  const sent = (pending: WeeklyScore) => reported.some((score) => score.week === pending.week && score.score === pending.score);
  if (!entitlements.weekly.pendingScores.some(sent)) return entitlements;
  return { ...entitlements, weekly: { ...entitlements.weekly, pendingScores: entitlements.weekly.pendingScores.filter((pending) => !sent(pending)) } };
}
