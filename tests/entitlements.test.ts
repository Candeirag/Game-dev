/**
 * Compras do aparelho (Fase 9): o que foi comprado, o visual equipado e as pontuações do desafio
 * semanal, fora dos saves. Os testes travam as regras que protegem o jogador e a loja: a mesma
 * transação nunca entra duas vezes; "Restaurar compras" manda nos produtos que não se gastam; o
 * estorno tira o direito e o visual volta ao padrão; premium estornado deixa de valer; o crédito de
 * um pacote de dinheiro comprado e ainda não aplicado nunca some; e nada disso é apagado junto com
 * um save.
 */
import { describe, expect, it } from 'vitest';
import { PREMIUM_PRODUCT_ID, PRODUCT_IDS, PRODUCTS } from '@/config/store';
import { SHOP_COLLECTIONS, SHOP_ITEMS, shopItem } from '@/data/shop';
import { CASH_PACK_IDS } from '@/domain/schemas';
import {
  ENTITLEMENTS_BACKUP_KEY,
  ENTITLEMENTS_KEY,
  LOADOUT_SLOTS,
  type DeviceEntitlements,
  canEquip,
  cashRefundsFor,
  emptyEntitlements,
  equip,
  gameProductId,
  loadEntitlements,
  markCashApplied,
  markRefunded,
  markScoresReported,
  markSettled,
  mergeEntitlements,
  numberChoiceRange,
  ownedItems,
  ownedProducts,
  ownsPremium,
  parseEntitlements,
  pendingCashCredits,
  readDeviceEntitlements,
  reconcileWithStore,
  recordPurchase,
  recordWeeklyScore,
  sanitizeLoadout,
  saveEntitlements,
  unsettledCashRefunds,
  weeklyBest,
} from '@/persistence/entitlements';
import { PROGRESS_KEY } from '@/persistence/progress';
import { SAVE_SLOTS, deleteSave, listOriginalCopies, listSaves, saveCareer } from '@/persistence/saveService';
import { MemoryStorage, type StorageAdapter } from '@/persistence/storage';
import { applyCashPack, cashPackAmount, refundCashPacks } from './engineApi';
import { NOW, newCareer } from './helpers';

const LATER = '2027-03-01T09:30:00.000Z';

/** Compra confirmada pela loja, com um id de transação como o da loja simulada. */
const buy = (ent: DeviceEntitlements, productId: string, transactionId = `teste-${String(ent.purchases.length + 1).padStart(6, '0')}`, at = NOW) =>
  recordPurchase(ent, { transactionId, productId, at });

const transactionOf = (ent: DeviceEntitlements, productId: string): string => {
  const purchase = ent.purchases.find((p) => p.productId === productId);
  if (!purchase) throw new Error(`Sem compra de ${productId} no teste.`);
  return purchase.transactionId;
};

describe('formato e leitura', () => {
  it('começa vazio: nada comprado, visual padrão, nenhuma pontuação', () => {
    const ent = emptyEntitlements();
    expect(ent).toEqual({
      version: 1,
      purchases: [],
      loadout: { helmet: null, suit: null, kartLivery: null, carLivery: null, celebration: null, number: null },
      weekly: { best: {}, pendingScores: [] },
    });
    expect(ownsPremium(ent)).toBe(false);
    expect(ownedProducts(ent)).toEqual([]);
    expect(ownedItems(ent)).toEqual([]);
    expect(pendingCashCredits(ent)).toEqual([]);
  });

  it('grava e lê de volta exatamente o que foi guardado', async () => {
    const storage = new MemoryStorage();
    let ent = buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID), 'capacete-mare');
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    ent = recordWeeklyScore(buy(ent, 'investimento'), 12, 340);
    await saveEntitlements(storage, ent);
    // A principal e a cópia, com o mesmo conteúdo (ver a leitura com falha, mais abaixo).
    expect(await storage.keys()).toEqual([ENTITLEMENTS_KEY, ENTITLEMENTS_BACKUP_KEY]);
    expect(await storage.get(ENTITLEMENTS_BACKUP_KEY)).toEqual(await storage.get(ENTITLEMENTS_KEY));
    expect(await loadEntitlements(storage)).toEqual(ent);
  });

  it('nunca trava: sem nada guardado, com lixo ou com o armazenamento falhando, começa vazio', async () => {
    const storage = new MemoryStorage();
    expect(await loadEntitlements(storage)).toEqual(emptyEntitlements());
    for (const lixo of [null, 'texto', 42, [], { versão: 'estranha' }, { version: 2, purchases: [] }]) {
      storage.rawSet(ENTITLEMENTS_KEY, lixo);
      expect(await loadEntitlements(storage), JSON.stringify(lixo)).toEqual(emptyEntitlements());
    }
    const quebrado: StorageAdapter = {
      kind: 'memory',
      get: () => Promise.reject(new Error('disco com defeito')),
      setMany: () => Promise.resolve(),
      delete: () => Promise.resolve(),
      keys: () => Promise.resolve([]),
    };
    expect(await loadEntitlements(quebrado)).toEqual(emptyEntitlements());
  });

  it('lê parte por parte: uma compra estragada, um visual ilegível ou uma pontuação torta não levam as compras junto', () => {
    const boa = { transactionId: 'teste-000001', productId: 'investimento', at: NOW, status: 'active', careerId: null, settled: false };
    const ent = parseEntitlements({
      version: 1,
      purchases: [boa, { transactionId: '', productId: 'capacete-mare' }, 'lixo', { ...boa, productId: PREMIUM_PRODUCT_ID }, null],
      loadout: { helmet: 7 },
      weekly: 'nada',
    });
    // A segunda cópia da mesma transação é descartada: vale a primeira.
    expect(ent.purchases).toEqual([boa]);
    expect(pendingCashCredits(ent)).toEqual([{ transactionId: 'teste-000001', packId: 'investimento', at: NOW }]);
    expect(ent.loadout).toEqual(emptyEntitlements().loadout);
    expect(ent.weekly).toEqual({ best: {}, pendingScores: [] });
  });

  it('arquivo editado à mão não equipa o que não foi comprado', () => {
    const ent = parseEntitlements({
      ...emptyEntitlements(),
      loadout: { helmet: 'capacete-brasa', suit: 'macacao-mare', kartLivery: null, carLivery: 'pintura-boreal', celebration: null, number: 7 },
    });
    expect(ent.loadout).toEqual(emptyEntitlements().loadout);
  });
});

describe('registrar uma compra', () => {
  it('a mesma transação nunca entra duas vezes, nem com outro produto, nem depois de estornada', () => {
    const once = buy(emptyEntitlements(), 'capacete-mare', 'teste-000001');
    expect(once.purchases).toHaveLength(1);
    // Repetir devolve o mesmo objeto: a store não grava de novo.
    expect(buy(once, 'capacete-mare', 'teste-000001')).toBe(once);
    expect(buy(once, 'investimento', 'teste-000001')).toBe(once);
    const refunded = markRefunded(once, ['teste-000001']);
    expect(buy(refunded, 'capacete-mare', 'teste-000001')).toBe(refunded);
    expect(ownedItems(refunded)).toEqual([]);
  });

  it('compra sem id de transação ou sem produto não é registrada', () => {
    const ent = emptyEntitlements();
    expect(recordPurchase(ent, { transactionId: '', productId: 'capacete-mare', at: NOW })).toBe(ent);
    expect(recordPurchase(ent, { transactionId: 'teste-000001', productId: '', at: NOW })).toBe(ent);
  });

  it('o id do produto na loja (com sublinhado) vira o id do jogo', () => {
    for (const id of PRODUCT_IDS) {
      expect(gameProductId(PRODUCTS[id].appleId)).toBe(id);
      expect(gameProductId(PRODUCTS[id].googleId)).toBe(id);
      expect(gameProductId(id)).toBe(id);
    }
    expect(gameProductId('produto_de_outra_versao')).toBe('produto_de_outra_versao');
    const ent = buy(emptyEntitlements(), PRODUCTS[PREMIUM_PRODUCT_ID].googleId);
    expect(ent.purchases[0]?.productId).toBe(PREMIUM_PRODUCT_ID);
    expect(ownsPremium(ent)).toBe(true);
  });

  it('cada produto do catálogo concede exatamente o que a tabela diz, e mais nada', () => {
    for (const id of PRODUCT_IDS) {
      const ent = buy(emptyEntitlements(), id);
      const { grant } = PRODUCTS[id];
      expect(ownsPremium(ent), id).toBe(grant.kind === 'premium');
      expect(ownedItems(ent), id).toEqual(grant.kind === 'items' ? SHOP_ITEMS.map((item) => item.id).filter((item) => grant.items.includes(item)) : []);
      expect(
        pendingCashCredits(ent).map((credit) => credit.packId),
        id,
      ).toEqual(grant.kind === 'cash-pack' ? [grant.pack] : []);
      // Pacote de dinheiro é gasto, não possuído.
      expect(ownedProducts(ent), id).toEqual(grant.kind === 'cash-pack' ? [] : [id]);
    }
  });

  it('a coleção libera os itens dela; produto que este build não conhece fica guardado e não concede nada', () => {
    const colecao = SHOP_COLLECTIONS[0];
    if (!colecao) throw new Error('O catálogo não tem coleção.');
    let ent = buy(emptyEntitlements(), colecao.id);
    expect(ownedItems(ent)).toEqual([...colecao.items]);
    expect(ownedProducts(ent)).toEqual([colecao.id]);
    ent = buy(ent, 'produto-do-futuro');
    expect(ent.purchases.map((p) => p.productId)).toEqual([colecao.id, 'produto-do-futuro']);
    expect(ownedProducts(ent)).toEqual([colecao.id]);
    expect(ownsPremium(ent)).toBe(false);
  });
});

describe('visual equipado', () => {
  const owner = () =>
    ['capacete-mare', 'macacao-brasa', 'pintura-boreal', 'comemoracao-confete', 'numero-a-escolha'].reduce((e, id) => buy(e, id), emptyEntitlements());

  it('só equipa item comprado e do tipo certo; voltar ao padrão vale sempre', () => {
    let ent = owner();
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    ent = equip(ent, { slot: 'suit', item: 'macacao-brasa' });
    // A pintura é um item só e serve ao kart e ao carro.
    ent = equip(ent, { slot: 'kartLivery', item: 'pintura-boreal' });
    ent = equip(ent, { slot: 'carLivery', item: 'pintura-boreal' });
    ent = equip(ent, { slot: 'celebration', item: 'comemoracao-confete' });
    expect(ent.loadout).toEqual({
      helmet: 'capacete-mare',
      suit: 'macacao-brasa',
      kartLivery: 'pintura-boreal',
      carLivery: 'pintura-boreal',
      celebration: 'comemoracao-confete',
      number: null,
    });
    // Não comprado, tipo errado e id que não existe: nada muda (o mesmo objeto).
    expect(equip(ent, { slot: 'helmet', item: 'capacete-brasa' })).toBe(ent);
    expect(equip(ent, { slot: 'helmet', item: 'macacao-brasa' })).toBe(ent);
    expect(equip(ent, { slot: 'suit', item: 'pintura-boreal' })).toBe(ent);
    expect(equip(ent, { slot: 'celebration', item: 'capacete-padrao' })).toBe(ent);
    expect(canEquip(ent, { slot: 'carLivery', item: 'pintura-mare' })).toBe(false);
    // Equipar o que já está equipado também não muda nada.
    expect(equip(ent, { slot: 'helmet', item: 'capacete-mare' })).toBe(ent);
    for (const slot of LOADOUT_SLOTS) ent = equip(ent, { slot, item: null });
    expect(ent.loadout).toEqual(emptyEntitlements().loadout);
    // Sem nada comprado, o padrão continua valendo.
    expect(canEquip(emptyEntitlements(), { slot: 'helmet', item: null })).toBe(true);
  });

  it('o número só com o item comprado e dentro da faixa do catálogo', () => {
    const range = shopItem('numero-a-escolha')?.design;
    if (!range || !('min' in range)) throw new Error('O catálogo não tem a faixa do número à escolha.');
    const semItem = buy(emptyEntitlements(), 'capacete-mare');
    expect(numberChoiceRange(semItem)).toBeNull();
    expect(equip(semItem, { slot: 'number', number: 27 })).toBe(semItem);

    let ent = owner();
    expect(numberChoiceRange(ent)).toEqual(range);
    for (const invalido of [range.min - 1, range.max + 1, 7.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(equip(ent, { slot: 'number', number: invalido }), String(invalido)).toBe(ent);
    }
    ent = equip(ent, { slot: 'number', number: range.max });
    expect(ent.loadout.number).toBe(range.max);
    ent = equip(ent, { slot: 'number', number: range.min });
    expect(ent.loadout.number).toBe(range.min);
    expect(equip(ent, { slot: 'number', number: null }).loadout.number).toBeNull();
  });

  it('sanitizeLoadout devolve o mesmo objeto quando tudo o que está equipado continua comprado', () => {
    const ent = equip(owner(), { slot: 'helmet', item: 'capacete-mare' });
    expect(sanitizeLoadout(ent)).toBe(ent);
    expect(sanitizeLoadout(emptyEntitlements()).loadout).toEqual(emptyEntitlements().loadout);
  });
});

describe('estorno', () => {
  it('tira o item, e o visual que dependia dele volta ao padrão; o resto fica', () => {
    let ent = ['capacete-mare', 'macacao-brasa', 'numero-a-escolha'].reduce((e, id) => buy(e, id), emptyEntitlements());
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    ent = equip(ent, { slot: 'suit', item: 'macacao-brasa' });
    ent = equip(ent, { slot: 'number', number: 27 });

    const semCapacete = markRefunded(ent, [transactionOf(ent, 'capacete-mare')]);
    expect(ownedItems(semCapacete)).toEqual(['macacao-brasa', 'numero-a-escolha']);
    expect(semCapacete.loadout).toMatchObject({ helmet: null, suit: 'macacao-brasa', number: 27 });
    expect(canEquip(semCapacete, { slot: 'helmet', item: 'capacete-mare' })).toBe(false);
    // O registro da compra continua lá, marcado: é por ele que a mesma transação não volta a valer.
    expect(semCapacete.purchases.find((p) => p.productId === 'capacete-mare')).toMatchObject({ status: 'refunded', settled: true });

    const semNumero = markRefunded(semCapacete, [transactionOf(ent, 'numero-a-escolha')]);
    expect(semNumero.loadout).toMatchObject({ suit: 'macacao-brasa', number: null });
  });

  it('é idempotente e ignora transações que o aparelho não conhece', () => {
    const ent = buy(emptyEntitlements(), 'capacete-mare', 'teste-000001');
    expect(markRefunded(ent, ['desconhecida'])).toBe(ent);
    expect(markRefunded(ent, [])).toBe(ent);
    const refunded = markRefunded(ent, ['teste-000001', 'desconhecida']);
    expect(markRefunded(refunded, ['teste-000001'])).toBe(refunded);
  });

  it('coleção estornada tira os itens dela, menos o que também foi comprado avulso', () => {
    let ent = buy(buy(emptyEntitlements(), 'colecao-mare', 'teste-000001'), 'macacao-mare', 'teste-000002');
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    ent = equip(ent, { slot: 'suit', item: 'macacao-mare' });
    ent = equip(ent, { slot: 'kartLivery', item: 'pintura-mare' });
    const after = markRefunded(ent, ['teste-000001']);
    expect(ownedItems(after)).toEqual(['macacao-mare']);
    expect(after.loadout).toMatchObject({ helmet: null, suit: 'macacao-mare', kartLivery: null });
  });

  it('premium estornado deixa de valer; o que foi comprado à parte continua', () => {
    let ent = buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'teste-000001'), 'capacete-brasa', 'teste-000002');
    ent = equip(ent, { slot: 'helmet', item: 'capacete-brasa' });
    expect(ownsPremium(ent)).toBe(true);
    const after = markRefunded(ent, ['teste-000001']);
    expect(ownsPremium(after)).toBe(false);
    expect(ownedProducts(after)).toEqual(['capacete-brasa']);
    expect(after.loadout.helmet).toBe('capacete-brasa');
    // Comprar de novo (outra transação) devolve o direito.
    expect(ownsPremium(buy(after, PREMIUM_PRODUCT_ID, 'teste-000003'))).toBe(true);
  });
});

describe('restaurar compras: a loja manda nos produtos que não se gastam', () => {
  const daLoja = [
    { productId: PRODUCTS[PREMIUM_PRODUCT_ID].appleId, transactionId: 'loja-1' },
    { productId: 'capacete-mare', transactionId: 'loja-2' },
  ];

  it('devolve o premium e o visual a um aparelho que perdeu as compras', () => {
    const restored = reconcileWithStore(emptyEntitlements(), daLoja, LATER);
    expect(ownsPremium(restored)).toBe(true);
    expect(ownedItems(restored)).toEqual(['capacete-mare']);
    expect(restored.purchases).toEqual([
      { transactionId: 'loja-1', productId: PREMIUM_PRODUCT_ID, at: LATER, status: 'active', careerId: null, settled: false },
      { transactionId: 'loja-2', productId: 'capacete-mare', at: LATER, status: 'active', careerId: null, settled: false },
    ]);
    // Restaurar de novo com a mesma resposta não muda nada (o mesmo objeto: nada a gravar).
    expect(reconcileWithStore(restored, daLoja, '2028-01-01T00:00:00.000Z')).toBe(restored);
    // A mesma transação repetida na resposta entra uma vez só.
    expect(reconcileWithStore(emptyEntitlements(), [...daLoja, ...daLoja], LATER).purchases).toHaveLength(2);
  });

  it('o que a loja não devolve deixa de valer, e o visual equipado volta ao padrão', () => {
    let ent = buy(buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'loja-1'), 'capacete-mare', 'loja-2'), 'macacao-brasa', 'loja-9');
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    ent = equip(ent, { slot: 'suit', item: 'macacao-brasa' });
    const after = reconcileWithStore(ent, daLoja, LATER);
    expect(ownsPremium(after)).toBe(true);
    expect(ownedItems(after)).toEqual(['capacete-mare']);
    expect(after.loadout).toMatchObject({ helmet: 'capacete-mare', suit: null });
    // Arquivo forjado com um premium que a loja não reconhece: a restauração tira.
    const forjado = buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'inventada');
    expect(ownsPremium(reconcileWithStore(forjado, [], LATER))).toBe(false);
  });

  it('o que o aparelho dava como estornado e a loja devolve volta a valer', () => {
    const refunded = markRefunded(buy(emptyEntitlements(), 'capacete-mare', 'loja-2'), ['loja-2']);
    expect(ownedItems(refunded)).toEqual([]);
    const after = reconcileWithStore(refunded, daLoja, LATER);
    expect(ownedItems(after)).toEqual(['capacete-mare']);
    expect(after.purchases.find((p) => p.transactionId === 'loja-2')).toMatchObject({ status: 'active', at: NOW });
  });

  it('outra transação do mesmo produto não derruba a que o aparelho já tinha', () => {
    const ent = buy(emptyEntitlements(), 'capacete-mare', 'recibo-antigo');
    const after = reconcileWithStore(ent, [{ productId: 'capacete-mare', transactionId: 'loja-2' }], LATER);
    expect(ownedItems(after)).toEqual(['capacete-mare']);
    expect(after.purchases.map((p) => [p.transactionId, p.status])).toEqual([
      ['recibo-antigo', 'active'],
      ['loja-2', 'active'],
    ]);
  });

  it('não mexe em pacote de dinheiro nem em produto desconhecido, e não aceita pacote vindo na restauração', () => {
    let ent = buy(buy(emptyEntitlements(), 'investimento', 'loja-3'), 'produto-do-futuro', 'loja-4');
    ent = markCashApplied(buy(ent, 'investimento-grande', 'loja-5'), 'loja-5', 'career-abc');
    const after = reconcileWithStore(ent, [{ productId: 'patrocinador-da-familia', transactionId: 'loja-6' }], LATER);
    // Nada mudou: a loja não devolve consumíveis na restauração, e o que ela mandar desse tipo é ignorado.
    expect(after).toBe(ent);
    expect(pendingCashCredits(after).map((credit) => credit.transactionId)).toEqual(['loja-3']);
  });
});

describe('pacotes de dinheiro: crédito e estorno', () => {
  it('o crédito comprado e ainda não aplicado nunca some: nem com o tempo, nem restaurando, nem estornando outra compra, nem regravando', async () => {
    const antigo = '2019-01-01T00:00:00.000Z';
    let ent = buy(emptyEntitlements(), 'investimento', 'loja-1', antigo);
    ent = buy(buy(ent, PREMIUM_PRODUCT_ID, 'loja-2'), 'capacete-mare', 'loja-3');
    const credito = [{ transactionId: 'loja-1', packId: 'investimento', at: antigo }];
    expect(pendingCashCredits(ent)).toEqual(credito);

    // Nenhuma função daqui recebe "hoje" para decidir se o crédito ainda vale: não há prazo.
    ent = reconcileWithStore(ent, [], '2031-06-01T00:00:00.000Z');
    expect(ownsPremium(ent)).toBe(false);
    expect(pendingCashCredits(ent)).toEqual(credito);
    ent = markRefunded(ent, ['loja-2', 'loja-3']);
    ent = recordWeeklyScore(sanitizeLoadout(ent), 3, 100);
    expect(pendingCashCredits(ent)).toEqual(credito);

    const storage = new MemoryStorage();
    await saveEntitlements(storage, ent);
    expect(pendingCashCredits(await loadEntitlements(storage))).toEqual(credito);
  });

  it('aplicado a uma carreira, deixa de estar pendente e fica ligado a ela; não se aplica duas vezes', () => {
    let ent = CASH_PACK_IDS.reduce((e, id) => buy(e, id), emptyEntitlements());
    expect(pendingCashCredits(ent).map((credit) => credit.packId)).toEqual([...CASH_PACK_IDS]);
    const first = transactionOf(ent, 'investimento');
    ent = markCashApplied(ent, first, 'career-abc');
    expect(pendingCashCredits(ent).map((credit) => credit.packId)).toEqual(CASH_PACK_IDS.filter((id) => id !== 'investimento'));
    expect(ent.purchases.find((p) => p.transactionId === first)?.careerId).toBe('career-abc');
    // Já aplicado, desconhecido ou de produto que não é pacote: nada muda.
    expect(markCashApplied(ent, first, 'career-outra')).toBe(ent);
    expect(markCashApplied(ent, 'desconhecida', 'career-abc')).toBe(ent);
    const comVisual = buy(ent, 'capacete-mare', 'loja-visual');
    expect(markCashApplied(comVisual, 'loja-visual', 'career-abc')).toBe(comVisual);
  });

  it('estorno de crédito ainda não aplicado: deixa de ser crédito e não há nada a descontar', () => {
    const ent = markRefunded(buy(emptyEntitlements(), 'investimento', 'loja-1'), ['loja-1']);
    expect(pendingCashCredits(ent)).toEqual([]);
    expect(unsettledCashRefunds(ent)).toEqual([]);
    expect(cashRefundsFor(ent, 'career-abc')).toEqual([]);
    // Crédito estornado não pode mais ser aplicado.
    expect(markCashApplied(ent, 'loja-1', 'career-abc')).toBe(ent);
  });

  it('estorno de pacote já aplicado fica a descontar da carreira que recebeu, até ser acertado', () => {
    let ent = buy(buy(emptyEntitlements(), 'investimento', 'loja-1'), 'investimento-grande', 'loja-2');
    ent = markCashApplied(markCashApplied(ent, 'loja-1', 'career-abc'), 'loja-2', 'career-def');
    expect(cashRefundsFor(ent, 'career-abc')).toEqual([]);
    ent = markRefunded(ent, ['loja-1']);
    expect(cashRefundsFor(ent, 'career-abc')).toEqual(['loja-1']);
    expect(cashRefundsFor(ent, 'career-def')).toEqual([]);
    expect(unsettledCashRefunds(ent)).toEqual([{ transactionId: 'loja-1', careerId: 'career-abc' }]);

    const settled = markSettled(ent, ['loja-1', 'desconhecida']);
    expect(unsettledCashRefunds(settled)).toEqual([]);
    expect(markSettled(settled, ['loja-1'])).toBe(settled);
    // Compra ativa não é "acertada".
    expect(markSettled(settled, ['loja-2'])).toBe(settled);
    // A lista para o motor continua trazendo a transação: outra cópia da mesma carreira também devolve.
    expect(cashRefundsFor(settled, 'career-abc')).toEqual(['loja-1']);
  });

  it('do começo ao fim com o motor: compra, crédito, estorno; o dinheiro sai de toda cópia da carreira, uma vez só', () => {
    const career = newCareer(42);
    let ent = buy(emptyEntitlements(), 'investimento', 'teste-000001');
    const [credit] = pendingCashCredits(ent);
    if (!credit) throw new Error('O crédito deveria estar pendente.');
    const amount = cashPackAmount(career, credit.packId);
    const funded = applyCashPack(career, credit);
    ent = markCashApplied(ent, credit.transactionId, funded.id);
    expect(funded.finance.cash).toBe(career.finance.cash + amount);
    expect(pendingCashCredits(ent)).toEqual([]);
    // Sem estorno, abrir a carreira não desconta nada.
    expect(refundCashPacks(funded, cashRefundsFor(ent, funded.id))).toBe(funded);

    // A mesma carreira guardada em outro slot antes do estorno.
    const copy = structuredClone(funded);
    ent = markRefunded(ent, [credit.transactionId]);
    const debited = refundCashPacks(funded, cashRefundsFor(ent, funded.id));
    expect(debited.finance.cash).toBe(career.finance.cash);
    ent = markSettled(ent, [credit.transactionId]);
    // Abrir de novo a carreira já acertada não desconta outra vez.
    expect(refundCashPacks(debited, cashRefundsFor(ent, debited.id))).toBe(debited);
    // A cópia do outro slot devolve o dinheiro quando for aberta, mesmo com o estorno já acertado.
    expect(refundCashPacks(copy, cashRefundsFor(ent, copy.id)).finance.cash).toBe(career.finance.cash);
  });
});

describe('desafio semanal no aparelho', () => {
  it('guarda a melhor pontuação de cada semana e põe só ela na fila do ranking', () => {
    let ent = recordWeeklyScore(emptyEntitlements(), 12, 300);
    expect(weeklyBest(ent, 12)).toBe(300);
    expect(weeklyBest(ent, 13)).toBeNull();
    // Pontuação igual ou pior não muda nada.
    expect(recordWeeklyScore(ent, 12, 300)).toBe(ent);
    expect(recordWeeklyScore(ent, 12, 120)).toBe(ent);
    ent = recordWeeklyScore(recordWeeklyScore(ent, 12, 450), 13, 80);
    expect(ent.weekly).toEqual({
      best: { '12': 450, '13': 80 },
      pendingScores: [
        { week: 12, score: 450 },
        { week: 13, score: 80 },
      ],
    });
    // Semana ou pontuação que não é número inteiro não entra.
    for (const [week, score] of [
      [-1, 10],
      [1.5, 10],
      [2, 10.5],
      [2, Number.NaN],
    ] as const) {
      expect(recordWeeklyScore(ent, week, score)).toBe(ent);
    }
  });

  it('o que o ranking já recebeu sai da fila; uma pontuação melhor, guardada depois, continua', () => {
    let ent = recordWeeklyScore(recordWeeklyScore(emptyEntitlements(), 12, 300), 13, 80);
    const enviado = [...ent.weekly.pendingScores];
    ent = recordWeeklyScore(ent, 13, 95);
    ent = markScoresReported(ent, enviado);
    expect(ent.weekly.pendingScores).toEqual([{ week: 13, score: 95 }]);
    expect(weeklyBest(ent, 12)).toBe(300);
    expect(markScoresReported(ent, enviado)).toBe(ent);
  });
});

/**
 * Armazenamento que dá erro nas chaves pedidas enquanto `down` estiver ligado (erro passageiro do
 * disco, do IndexedDB ou do arquivo do aparelho).
 */
function flaky(storage: MemoryStorage, keys: readonly string[]) {
  const control = { down: true };
  const adapter: StorageAdapter = {
    kind: 'memory',
    get: (key) => (control.down && keys.includes(key) ? Promise.reject(new Error('armazenamento ocupado')) : storage.get(key)),
    setMany: (entries) => storage.setMany(entries),
    delete: (list) => storage.delete(list),
    keys: () => storage.keys(),
  };
  return { adapter, control };
}

describe('leitura com falha: a cópia e a junção nunca deixam uma compra se perder', () => {
  const comCredito = () => buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'loja-1'), 'investimento', 'loja-2');

  it('diz se a leitura deu certo: nada guardado, erro do armazenamento, só a cópia, as duas', async () => {
    const storage = new MemoryStorage();
    expect(await readDeviceEntitlements(storage)).toEqual({ entitlements: emptyEntitlements(), status: 'absent' });

    const ent = comCredito();
    await saveEntitlements(storage, ent);
    expect(await readDeviceEntitlements(storage)).toEqual({ entitlements: ent, status: 'ok' });

    // Principal ilegível (arquivo truncado, editado): a cópia responde, e a leitura vale.
    storage.rawSet(ENTITLEMENTS_KEY, { version: 1, purchases: 'trunc' });
    expect((await readDeviceEntitlements(storage)).status).toBe('ok');
    storage.rawSet(ENTITLEMENTS_KEY, 'lixo');
    expect(await readDeviceEntitlements(storage)).toEqual({ entitlements: ent, status: 'ok' });

    // Erro na principal: o que a cópia tem vem junto, mas a leitura não vale como completa (a
    // principal pode guardar o que a cópia não tem).
    await saveEntitlements(storage, ent);
    const soPrincipal = flaky(storage, [ENTITLEMENTS_KEY]);
    expect(await readDeviceEntitlements(soPrincipal.adapter)).toEqual({ entitlements: ent, status: 'failed' });
    const tudo = flaky(storage, [ENTITLEMENTS_KEY, ENTITLEMENTS_BACKUP_KEY]);
    expect(await readDeviceEntitlements(tudo.adapter)).toEqual({ entitlements: emptyEntitlements(), status: 'failed' });
    tudo.control.down = false;
    expect(await readDeviceEntitlements(tudo.adapter)).toEqual({ entitlements: ent, status: 'ok' });
  });

  it('gravar sem conseguir ler não apaga a cópia, e a próxima leitura junta as duas', async () => {
    const storage = new MemoryStorage();
    const ent = comCredito();
    await saveEntitlements(storage, ent);
    // A sessão começou sem ler (lista vazia), comprou um capacete e gravou só a principal.
    const daSessao = buy(emptyEntitlements(), 'capacete-mare', 'loja-3');
    await saveEntitlements(storage, daSessao, { backup: false });
    expect(await loadEntitlements(storage)).not.toEqual(daSessao);
    const lido = await readDeviceEntitlements(storage);
    expect(lido.status).toBe('ok');
    expect(lido.entitlements.purchases.map((p) => p.transactionId)).toEqual(['loja-3', 'loja-1', 'loja-2']);
    expect(pendingCashCredits(lido.entitlements)).toEqual([{ transactionId: 'loja-2', packId: 'investimento', at: NOW }]);
    expect(ownsPremium(lido.entitlements)).toBe(true);
    expect(ownedItems(lido.entitlements)).toContain('capacete-mare');
  });

  it('a junção acrescenta o que só um lado tem e devolve o mesmo objeto quando nada falta', () => {
    const ent = comCredito();
    expect(mergeEntitlements(ent, ent)).toBe(ent);
    expect(mergeEntitlements(emptyEntitlements(), ent)).toBe(ent);
    const daSessao = buy(emptyEntitlements(), 'capacete-mare', 'loja-3');
    const junto = mergeEntitlements(ent, daSessao);
    expect(junto.purchases.map((p) => p.transactionId)).toEqual(['loja-3', 'loja-1', 'loja-2']);
    expect(mergeEntitlements(ent, junto)).toBe(junto);
  });

  it('pacote de dinheiro: as marcas só andam para a frente (estorno, carreira que recebeu, desconto feito)', () => {
    const credito = buy(emptyEntitlements(), 'investimento', 'loja-1');
    const aplicado = markCashApplied(credito, 'loja-1', 'career-abc');
    const estornado = markRefunded(aplicado, ['loja-1']);
    const acertado = markSettled(estornado, ['loja-1']);
    const status = (ent: DeviceEntitlements) => {
      const [p] = ent.purchases;
      return p ? { status: p.status, careerId: p.careerId, settled: p.settled } : null;
    };

    // A memória (que não leu o arquivo) acha que o crédito está livre: a carreira que o recebeu não se perde.
    expect(status(mergeEntitlements(aplicado, credito))).toEqual({ status: 'active', careerId: 'career-abc', settled: false });
    expect(pendingCashCredits(mergeEntitlements(aplicado, credito))).toEqual([]);
    // Estornado de um lado: não volta a ser crédito, e o estorno continua a descontar daquela carreira.
    expect(status(mergeEntitlements(estornado, credito))).toEqual({ status: 'refunded', careerId: 'career-abc', settled: false });
    expect(cashRefundsFor(mergeEntitlements(estornado, credito), 'career-abc')).toEqual(['loja-1']);
    expect(status(mergeEntitlements(credito, estornado))).toEqual({ status: 'refunded', careerId: 'career-abc', settled: false });
    // O desconto já feito continua feito, de qualquer lado que venha.
    expect(status(mergeEntitlements(acertado, aplicado))).toEqual({ status: 'refunded', careerId: 'career-abc', settled: true });
    expect(status(mergeEntitlements(estornado, acertado))).toEqual({ status: 'refunded', careerId: 'career-abc', settled: true });
    // Estornado antes de ser aplicado: não há nada a descontar.
    const estornadoLivre = markRefunded(credito, ['loja-1']);
    expect(status(mergeEntitlements(estornadoLivre, credito))).toEqual({ status: 'refunded', careerId: null, settled: true });
  });

  it('produto que não se gasta: vale a memória, que já passou pela loja; visual e desafio semanal juntam os dois lados', () => {
    let gravado = buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'loja-1'), 'capacete-mare', 'loja-2');
    gravado = equip(gravado, { slot: 'helmet', item: 'capacete-mare' });
    gravado = recordWeeklyScore(recordWeeklyScore(gravado, 10, 300), 11, 120);
    // A memória viu o estorno do premium e uma pontuação melhor na semana 11, pior na 10.
    let memoria = markRefunded(buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID, 'loja-1'), 'capacete-mare', 'loja-2'), ['loja-1']);
    memoria = recordWeeklyScore(recordWeeklyScore(memoria, 10, 200), 11, 500);
    const junto = mergeEntitlements(gravado, memoria);
    expect(ownsPremium(junto)).toBe(false);
    expect(junto.loadout.helmet).toBe('capacete-mare');
    expect(weeklyBest(junto, 10)).toBe(300);
    expect(weeklyBest(junto, 11)).toBe(500);
    expect(junto.weekly.pendingScores).toEqual(
      expect.arrayContaining([
        { week: 10, score: 300 },
        { week: 11, score: 500 },
      ]),
    );
    expect(junto.weekly.pendingScores).toHaveLength(2);

    // Um visual gravado de um item que a memória dá como estornado não é equipado.
    const semCapacete = markRefunded(memoria, ['loja-2']);
    expect(mergeEntitlements(gravado, semCapacete).loadout.helmet).toBeNull();
  });
});

describe('fora dos saves', () => {
  it('as compras sobrevivem a apagar o save: ficam numa chave própria, que a exclusão dos slots não toca', async () => {
    const storage = new MemoryStorage();
    const career = newCareer(7);
    let ent = buy(buy(buy(emptyEntitlements(), PREMIUM_PRODUCT_ID), 'capacete-mare'), 'investimento');
    ent = equip(ent, { slot: 'helmet', item: 'capacete-mare' });
    for (const slot of SAVE_SLOTS) await saveCareer(storage, slot, career, NOW);
    await saveEntitlements(storage, ent);

    for (const slot of SAVE_SLOTS) await deleteSave(storage, slot);
    expect((await listSaves(storage)).every((slot) => slot.status === 'empty')).toBe(true);
    const after = await loadEntitlements(storage);
    expect(after).toEqual(ent);
    expect(ownsPremium(after)).toBe(true);
    expect(pendingCashCredits(after)).toHaveLength(1);
    expect(await storage.keys()).toEqual([ENTITLEMENTS_KEY, ENTITLEMENTS_BACKUP_KEY]);
  });

  it('a chave não se confunde com slot, cópia de segurança, cópia de formato anterior nem com o progresso', async () => {
    for (const key of [ENTITLEMENTS_KEY, ENTITLEMENTS_BACKUP_KEY]) {
      expect(key).not.toBe(PROGRESS_KEY);
      for (const slot of SAVE_SLOTS) expect(key.startsWith(slot)).toBe(false);
      expect(key).not.toMatch(/\.backup$|\.original-v\d+$/);
    }
    const storage = new MemoryStorage();
    await saveEntitlements(storage, buy(emptyEntitlements(), PREMIUM_PRODUCT_ID));
    expect((await listSaves(storage)).every((slot) => slot.status === 'empty')).toBe(true);
    expect(await listOriginalCopies(storage)).toEqual([]);
  });
});
