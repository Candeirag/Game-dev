/**
 * Pacotes de dinheiro do jogo (Fase 9): a única venda que mexe em resultado. Os testes provam os dois
 * critérios de aceite do dono: o limite de 3 por save e que os requisitos continuam valendo (licença,
 * idade, reputação, experiência e o interesse das equipes não mudam com o dinheiro comprado; só o
 * dinheiro muda). E o que sustenta os dois: valor sem sorteio, crédito que não se repete, estorno que
 * não quebra o save, dinheiro que não expira e nada disso em desafio.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CASH_PACKS, DEBT_SETTLEMENT } from '@/config/balance';
import { CASH_PACK_IDS, CareerStateSchema, type CareerMode, type CareerState, type CashPackId, type Offer } from '@/domain/schemas';
import { closeSeasonFinance, emptyFinance } from '@/engine/career/economy';
import { DEBT_SETTLEMENT_REPUTATION } from '@/engine/career/offseason';
import { checksumOf } from '@/persistence/checksum';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { exportCareer, importCareer } from '@/persistence/saveService';
import {
  CATEGORIES,
  applyCashPack,
  buildOffer,
  canAcceptOffer,
  cashPackAmount,
  cashPackAvailability,
  cashPacksUsed,
  financeProjection,
  generateOffers,
  getCategory,
  netWorth,
  offerHelp,
  offerRequirements,
  rankTeams,
  reachableCategories,
  refundCashPacks,
  refundedCashPackTotal,
  startNextSeason,
  targetInterest,
  teamsOfCategory,
  updateMarketInterest,
} from './engineApi';
import { NOW, botOffseason, botSuccession, botTraining, newCareer, playRound, playSeason } from './helpers';

const fixture = (name: string): CareerState => importCareer(readFileSync(`tests/fixtures/v13/${name}.json`, 'utf8'));

/** Compra do pacote `packId`, com um id de transação como o que a loja devolve. */
const buy = (career: CareerState, packId: CashPackId, transactionId = `loja-${career.shop.cashPacks.length + 1}`): CareerState =>
  applyCashPack(career, { transactionId, packId });

/** Os três pacotes, um de cada tipo: o máximo que um save recebe. */
const buyAll = (career: CareerState): CareerState => CASH_PACK_IDS.reduce((c, packId) => buy(c, packId), career);

const SPORTING = ['license', 'age', 'reputation', 'experience'] as const;

/** Tudo o que não é caixa nem registro da loja: o que um pacote não pode tocar. */
const outsideMoney = (career: CareerState) => ({ ...career, finance: null, shop: null });

/** Estreante de 15 anos no meio da primeira temporada de kart regional. */
const rookie = newCareer(42);
/** O mesmo estreante no fim da temporada, com as propostas na mesa. */
const closed = playSeason(botTraining(rookie));

/**
 * Piloto que termina a Fórmula Júnior em 6º, com o contrato vencido, sem patrocinador e com o caixa
 * negativo: toda proposta de verdade esbarra só no dinheiro. É o aperto em que o pacote faz diferença.
 */
const juniorSixth: CareerState = (() => {
  const base = fixture('monoposto-fim-de-temporada');
  const state: CareerState = {
    ...base,
    academy: null,
    investor: null,
    sponsors: [],
    finance: emptyFinance(-73_000),
    contract: { ...base.contract, endSeason: base.season },
    offseason: { ...base.offseason!, playerPosition: 6, contractStatus: 'expired', offers: [] },
  };
  const offers = generateOffers({ ...state, offseason: null }, state.offseason!.reputationAfter, 'expired', 6);
  return { ...state, offseason: { ...state.offseason!, offers } };
})();

/** Uma proposta montada à mão para um campeonato qualquer, da equipe do meio do grid de lá. */
const offerIn = (career: CareerState, categoryId: Offer['categoryId']): Offer => {
  const ranked = rankTeams(teamsOfCategory(career, categoryId));
  return { ...buildOffer(career, getCategory(categoryId), ranked[4]!, 4, 'promotion', 60), id: `offer-teste-${categoryId}` };
};

const withOffer = (career: CareerState, offer: Offer): CareerState => ({
  ...career,
  offseason: { ...career.offseason!, offers: [offer, ...career.offseason!.offers] },
});

describe('valor de cada pacote', () => {
  it('é uma parte da vaga mais cara do campeonato em que o piloto está: meia, uma e duas temporadas', () => {
    expect(rookie.categoryId).toBe('kart-regional');
    expect(CASH_PACK_IDS.map((id) => cashPackAmount(rookie, id))).toEqual([15_000, 30_000, 60_000]);
    const junior = fixture('monoposto-fim-de-temporada');
    expect(junior.categoryId).toBe('f4');
    expect(CASH_PACK_IDS.map((id) => cashPackAmount(junior, id))).toEqual([500_000, 1_000_000, 2_000_000]);
  });

  it('acompanha a escada: em todo campeonato sai da tabela, é inteiro e nunca fica abaixo do piso', () => {
    let previous = 0;
    for (const category of CATEGORIES) {
      const there: CareerState = { ...rookie, categoryId: category.id };
      const reference = Math.max(...category.economy.seatCost);
      for (const id of CASH_PACK_IDS) {
        const amount = cashPackAmount(there, id);
        expect(Number.isInteger(amount), `${category.id}/${id}`).toBe(true);
        expect(amount, `${category.id}/${id}`).toBeGreaterThanOrEqual(CASH_PACKS.MIN_AMOUNT);
        if (reference > 0) expect(amount, `${category.id}/${id}`).toBe(Math.max(CASH_PACKS.MIN_AMOUNT, reference * CASH_PACKS.SEAT_SHARE[id]));
      }
      // O pacote nunca encolhe para quem subiu de degrau.
      const full = cashPackAmount(there, 'investimento-grande');
      expect(full, category.id).toBeGreaterThanOrEqual(previous);
      previous = full;
    }
  });

  it('onde a vaga não é paga (o topo), vale a referência do degrau de baixo', () => {
    const top = CATEGORIES.at(-1)!;
    const below = CATEGORIES.at(-2)!;
    expect(top.economy.seatCost).toEqual([0, 0]);
    const atTop: CareerState = { ...rookie, categoryId: top.id };
    const justBelow: CareerState = { ...rookie, categoryId: below.id };
    for (const id of CASH_PACK_IDS) {
      expect(cashPackAmount(atTop, id)).toBe(cashPackAmount(justBelow, id));
      expect(cashPackAmount(atTop, id)).toBe(Math.max(...below.economy.seatCost) * CASH_PACKS.SEAT_SHARE[id]);
    }
  });

  it('quem virou dirigente recebe pelo campeonato da equipe que comanda', () => {
    const executive = fixture('dirigente-no-meio-da-temporada');
    expect(executive).toMatchObject({ mode: 'executive', categoryId: 'kart-international', management: { categoryId: 'kart-international' } });
    expect(CASH_PACK_IDS.map((id) => cashPackAmount(executive, id))).toEqual([240_000, 480_000, 960_000]);
    const paid = buy(executive, 'investimento-grande');
    expect(paid.finance.cash - executive.finance.cash).toBe(480_000);
    // O dinheiro é do personagem, não da equipe: o caixa da equipe não se mexe.
    expect(paid.management).toEqual(executive.management);
    expect(validateCareerIntegrity(paid)).toEqual([]);
  });
});

describe('crédito', () => {
  it('entra no caixa o valor mostrado antes, num lançamento próprio do extrato, e fica registrado no save', () => {
    const shown = cashPackAmount(rookie, 'patrocinador-da-familia');
    const paid = buy(rookie, 'patrocinador-da-familia', 'loja-abc');
    expect(paid.finance.cash).toBe(rookie.finance.cash + shown);
    expect(paid.finance.transactions[0]).toEqual({
      season: rookie.season,
      round: rookie.nextRoundIndex + 1,
      key: 'store-investment',
      amount: shown,
      label: 'Patrocinador da família',
    });
    expect(paid.finance.seasonTotals['store-investment']).toBe(shown);
    expect(paid.shop.cashPacks).toEqual([
      { transactionId: 'loja-abc', packId: 'patrocinador-da-familia', amount: shown, season: rookie.season, round: rookie.nextRoundIndex + 1, refunded: false },
    ]);
    expect(buy(rookie, 'investimento').finance.transactions[0]?.label).toBe('Investimento');
    expect(buy(rookie, 'investimento-grande').finance.transactions[0]?.label).toBe('Investimento');
  });

  it('só mexe no caixa e no registro da loja: piloto, reputação, licença, relações e mercado ficam como estavam', () => {
    const paid = buyAll(rookie);
    expect(outsideMoney(paid)).toEqual(outsideMoney(rookie));
    expect(netWorth(paid.finance) - netWorth(rookie.finance)).toBe(105_000);
  });

  it('repetir a mesma transação não credita de novo', () => {
    const once = buy(rookie, 'investimento', 'loja-1');
    const twice = applyCashPack(once, { transactionId: 'loja-1', packId: 'investimento' });
    expect(twice).toBe(once);
    // Nem com outro pacote no mesmo id: quem manda é a transação.
    expect(applyCashPack(once, { transactionId: 'loja-1', packId: 'patrocinador-da-familia' })).toBe(once);
    expect(cashPacksUsed(twice)).toBe(1);
  });

  it('a transação repetida continua sem efeito depois que o limite foi atingido, em vez de dar erro', () => {
    const full = buyAll(rookie);
    expect(applyCashPack(full, { transactionId: 'loja-2', packId: 'investimento-grande' })).toBe(full);
  });

  it('recusa compra sem id de transação, com id que o save reescreveria ao abrir e pacote que não existe', () => {
    expect(() => applyCashPack(rookie, { transactionId: '', packId: 'investimento' })).toThrow('Compra sem identificação válida da loja.');
    for (const id of ['R$ 10', 'pedido (s)', 'a b', '5 €'])
      expect(() => applyCashPack(rookie, { transactionId: id, packId: 'investimento' }), id).toThrow('Compra sem identificação válida da loja.');
    // Os formatos das lojas passam: número da transação e pedido com pontos e hifens.
    for (const id of ['2000000123456789', 'GPA.3372-4150-8203-17209', 'teste-000001'])
      expect(applyCashPack(rookie, { transactionId: id, packId: 'investimento' }).shop.cashPacks[0]?.transactionId).toBe(id);
    expect(() => applyCashPack(rookie, { transactionId: 'loja-1', packId: 'pacote-surpresa' as CashPackId })).toThrow('Pacote de dinheiro desconhecido');
  });

  it('o save com pacotes passa no schema e na integridade, e vai e volta do arquivo igual', () => {
    const paid = buyAll(rookie);
    expect(CareerStateSchema.safeParse(paid).success).toBe(true);
    expect(validateCareerIntegrity(paid)).toEqual([]);
    const loaded = importCareer(exportCareer(paid, NOW));
    expect(loaded).toEqual({ ...paid, updatedAt: NOW });
    expect(loaded.shop.cashPacks.map((p) => p.transactionId)).toEqual(['loja-1', 'loja-2', 'loja-3']);
  });

  it('o dinheiro comprado não paga imposto (não é renda)', () => {
    const paid = buyAll(closed);
    const before = closeSeasonFinance(closed).report;
    const after = closeSeasonFinance(paid).report;
    expect(after.taxableIncome).toBe(before.taxableIncome);
    expect(after.tax).toBe(before.tax);
  });
});

describe('limite de 3 por save', () => {
  it('o save recebe três pacotes, de qualquer tipo, e a quarta compra é recusada', () => {
    expect(CASH_PACKS.MAX_PER_SAVE).toBe(3);
    expect(cashPackAvailability(rookie)).toEqual({ allowed: true, left: 3, reason: null });
    let career = rookie;
    for (const [i, packId] of (['investimento', 'investimento', 'patrocinador-da-familia'] as const).entries()) {
      career = buy(career, packId);
      expect(cashPacksUsed(career)).toBe(i + 1);
      expect(cashPackAvailability(career).left).toBe(2 - i);
    }
    const availability = cashPackAvailability(career);
    expect(availability).toMatchObject({ allowed: false, left: 0 });
    expect(availability.reason).toBe('Esta carreira já recebeu os 3 pacotes de dinheiro que cabem em um save.');
    for (const packId of CASH_PACK_IDS) expect(() => buy(career, packId, 'loja-4'), packId).toThrow(availability.reason!);
    // A recusa não mexe em nada.
    expect(career.shop.cashPacks).toHaveLength(3);
    expect(career.finance.cash).toBe(rookie.finance.cash + 15_000 + 15_000 + 60_000);
  });

  it('o limite é do save, não da temporada: uma temporada nova não abre vaga', () => {
    const full = buyAll(closed);
    const choice = botOffseason(full);
    const next = startNextSeason(choice.career, choice.offerId);
    expect(next.season).toBe(full.season + 1);
    expect(cashPackAvailability(next)).toMatchObject({ allowed: false, left: 0 });
    expect(() => buy(next, 'investimento', 'loja-4')).toThrow();
  });

  it('nem do personagem: depois da sucessão o registro e o limite continuam os mesmos', () => {
    const pending = fixture('sucessao-pendente');
    expect(pending.succession).not.toBeNull();
    const full = buyAll(pending);
    const heir = botSuccession(full);
    expect(heir.playerDriverId).not.toBe(full.playerDriverId);
    expect(heir.shop.cashPacks).toEqual(full.shop.cashPacks);
    expect(cashPackAvailability(heir)).toMatchObject({ allowed: false, left: 0 });
    expect(validateCareerIntegrity(heir)).toEqual([]);
  });

  it('a integridade recusa um save com quatro pacotes: o arquivo editado por fora não abre nem é gravado', () => {
    const full = buyAll(rookie);
    const fourth = { ...full.shop.cashPacks[0]!, transactionId: 'loja-4' };
    const tampered: CareerState = { ...full, shop: { ...full.shop, cashPacks: [...full.shop.cashPacks, fourth] } };
    // O schema não tem teto (o limite é número de equilíbrio): quem barra é a integridade.
    expect(CareerStateSchema.safeParse(tampered).success).toBe(true);
    expect(validateCareerIntegrity(tampered)).toEqual(['Pacotes de dinheiro além do limite por save (3).']);
    expect(() => exportCareer(tampered, NOW)).toThrow('A carreira está inconsistente');
    // E o arquivo adulterado direto no JSON, com o checksum refeito, também não entra.
    const envelope = JSON.parse(exportCareer(full, NOW)) as { checksum: string; career: CareerState };
    envelope.career.shop.cashPacks.push(fourth);
    envelope.checksum = checksumOf(envelope.career);
    expect(() => importCareer(JSON.stringify(envelope))).toThrow('O save tem dados inconsistentes.');
  });

  it('a integridade recusa ids de transação repetidos', () => {
    const paid = buy(rookie, 'investimento', 'loja-1');
    const repeated: CareerState = { ...paid, shop: { ...paid.shop, cashPacks: [...paid.shop.cashPacks, { ...paid.shop.cashPacks[0]! }] } };
    expect(validateCareerIntegrity(repeated)).toEqual(['Pacote de dinheiro com id de transação repetido.']);
    expect(() => exportCareer(repeated, NOW)).toThrow('A carreira está inconsistente');
  });
});

describe('estorno', () => {
  it('o valor creditado sai do caixa, o registro fica marcado e o save continua válido e jogável', () => {
    const paid = buy(buy(rookie, 'investimento-grande', 'loja-1'), 'investimento', 'loja-2');
    const refunded = refundCashPacks(paid, ['loja-1']);
    expect(refunded.finance.cash).toBe(paid.finance.cash - 30_000);
    expect(refunded.finance.cash).toBe(rookie.finance.cash + 15_000);
    expect(refunded.finance.transactions[0]).toEqual({
      season: rookie.season,
      round: rookie.nextRoundIndex + 1,
      key: 'store-investment',
      amount: -30_000,
      label: 'Estorno de compra',
    });
    expect(refunded.finance.seasonTotals['store-investment']).toBe(15_000);
    expect(refunded.shop.cashPacks.map((p) => [p.transactionId, p.refunded])).toEqual([
      ['loja-1', true],
      ['loja-2', false],
    ]);
    // O registro guarda o que foi creditado, mesmo depois de estornado.
    expect(refunded.shop.cashPacks[0]).toEqual({ ...paid.shop.cashPacks[0]!, refunded: true });
    expect(outsideMoney(refunded)).toEqual(outsideMoney(rookie));

    expect(CareerStateSchema.safeParse(refunded).success).toBe(true);
    expect(validateCareerIntegrity(refunded)).toEqual([]);
    expect(importCareer(exportCareer(refunded, NOW))).toEqual({ ...refunded, updatedAt: NOW });
    const played = playRound(refunded);
    expect(played.nextRoundIndex).toBe(refunded.nextRoundIndex + 1);
    expect(validateCareerIntegrity(played)).toEqual([]);
  });

  it('estornar de novo, ou um id que o save não conhece, não muda nada', () => {
    const paid = buy(rookie, 'investimento', 'loja-1');
    const refunded = refundCashPacks(paid, ['loja-1']);
    expect(refundCashPacks(refunded, ['loja-1'])).toBe(refunded);
    expect(refundCashPacks(refunded, ['loja-1', 'loja-1', 'de-outra-carreira'])).toBe(refunded);
    expect(refundCashPacks(paid, [])).toBe(paid);
    expect(refundCashPacks(rookie, ['loja-1'])).toBe(rookie);
    // A mesma lista com um id novo no meio estorna só o novo.
    const two = buy(refunded, 'investimento', 'loja-2');
    const both = refundCashPacks(two, ['loja-1', 'loja-2']);
    expect(both.finance.cash).toBe(rookie.finance.cash);
    expect(both.shop.cashPacks.every((p) => p.refunded)).toBe(true);
  });

  it('vários estornos de uma vez saem um a um no extrato', () => {
    const paid = buyAll(rookie);
    const refunded = refundCashPacks(paid, ['loja-3', 'loja-1']);
    expect(refunded.finance.cash).toBe(rookie.finance.cash + 30_000);
    expect(refunded.finance.transactions.slice(0, 2).map((t) => [t.amount, t.label])).toEqual([
      [-60_000, 'Estorno de compra'],
      [-15_000, 'Estorno de compra'],
    ]);
  });

  it('com o dinheiro já gasto, o caixa fica negativo: vira dívida comum, e a carreira segue até a temporada seguinte', () => {
    const paid = buy(rookie, 'patrocinador-da-familia', 'loja-1');
    // O dinheiro do pacote foi todo gasto antes de a loja avisar do estorno.
    const spent: CareerState = { ...paid, finance: { ...paid.finance, cash: 2_000 } };
    const refunded = refundCashPacks(spent, ['loja-1']);
    expect(refunded.finance.cash).toBe(-58_000);
    expect(CareerStateSchema.safeParse(refunded).success).toBe(true);
    expect(validateCareerIntegrity(refunded)).toEqual([]);
    expect(importCareer(exportCareer(refunded, NOW)).finance.cash).toBe(-58_000);

    const season = playSeason(botTraining(refunded));
    expect(season.offseason).not.toBeNull();
    // Dívida de sempre: juros no fechamento, sem regra especial para a compra estornada.
    expect(season.finance.reports.at(-1)?.loanInterest ?? 0).toBeGreaterThan(0);
    const choice = botOffseason(season);
    const next = startNextSeason(choice.career, choice.offerId);
    expect(next.season).toBe(refunded.season + 1);
    expect(validateCareerIntegrity(next)).toEqual([]);
    expect(next.shop.cashPacks).toEqual(refunded.shop.cashPacks);
    expect(playRound(botTraining(next)).nextRoundIndex).toBe(1);
  });

  it('na virada, a dívida que o estorno deixa não é perdoada: o valor estornado sobe o teto do acordo com os credores', () => {
    expect(DEBT_SETTLEMENT.REFUNDED_PACKS_SHARE).toBe(1);
    // Os três pacotes comprados e gastos, e os três estornados: o caixa vai muito abaixo do teto da
    // dívida (metade da vaga mais cara da próxima categoria, ou dois anos de custo de vida).
    const paid = buyAll(rookie);
    const refundTotal = paid.shop.cashPacks.reduce((sum, pack) => sum + pack.amount, 0);
    const spent: CareerState = { ...paid, finance: { ...paid.finance, cash: rookie.finance.cash } };
    const refunded = refundCashPacks(spent, ['loja-1', 'loja-2', 'loja-3']);
    expect(refunded.finance.cash).toBe(rookie.finance.cash - refundTotal);
    expect(refundedCashPackTotal(refunded)).toBe(refundTotal);
    const choice = botOffseason(playSeason(botTraining(refunded)));
    const before = choice.career;
    expect(before.finance.cash).toBeLessThan(-refundTotal / 2);

    const next = startNextSeason(before, choice.offerId);
    // Nada é perdoado: a dívida passa inteira para a temporada seguinte, sem notícia de acordo e sem
    // tirar reputação pelo acordo.
    expect(next.inbox.some((message) => message.body.includes('da sua dívida foram perdoados'))).toBe(false);
    expect(next.finance.transactions.some((t) => t.label.includes('Acordo'))).toBe(false);
    expect(next.finance.cash).toBeLessThanOrEqual(before.finance.cash);
    expect(next.shop.cashPacks.every((pack) => pack.refunded)).toBe(true);
    expect(validateCareerIntegrity(next)).toEqual([]);
    expect(playRound(botTraining(next)).nextRoundIndex).toBe(1);

    // A mesma dívida, sem vir de estorno (os pacotes não estornados), é perdoada acima do teto, como sempre.
    const owing: CareerState = { ...before, shop: { ...before.shop, cashPacks: before.shop.cashPacks.map((pack) => ({ ...pack, refunded: false })) } };
    const forgiven = startNextSeason(owing, choice.offerId);
    expect(forgiven.finance.cash - owing.finance.cash).toBeGreaterThan(refundTotal / 2);
    expect(forgiven.reputation).toBe(Math.max(0, owing.reputation - DEBT_SETTLEMENT_REPUTATION));
    expect(forgiven.inbox.some((message) => message.body.includes('da sua dívida foram perdoados'))).toBe(true);
  });

  it('o teto sobe só pelo valor estornado: a dívida que passa dele é perdoada como sempre', () => {
    const paid = buy(rookie, 'investimento', 'loja-1');
    const refunded = refundCashPacks({ ...paid, finance: { ...paid.finance, cash: rookie.finance.cash } }, ['loja-1']);
    const choice = botOffseason(playSeason(botTraining(refunded)));
    // Outra dívida, bem maior que o estorno, chega à virada.
    const deep: CareerState = { ...choice.career, finance: { ...choice.career.finance, cash: -1_000_000 } };
    const next = startNextSeason(deep, choice.offerId);
    const cleared = next.inbox.find((message) => message.body.includes('da sua dívida foram perdoados'));
    expect(cleared).toBeDefined();
    // Fica devendo o teto de sempre mais o valor estornado (15 mil), e mais nada.
    const kept = -next.finance.cash;
    const withoutRefund = startNextSeason({ ...deep, shop: { ...deep.shop, cashPacks: [] } }, choice.offerId);
    expect(kept - -withoutRefund.finance.cash).toBe(refundedCashPackTotal(refunded));
  });

  it('compra estornada continua contando no limite do save', () => {
    expect(CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT).toBe(true);
    const full = buyAll(rookie);
    const refunded = refundCashPacks(full, ['loja-1', 'loja-2', 'loja-3']);
    expect(refunded.finance.cash).toBe(rookie.finance.cash);
    expect(cashPacksUsed(refunded)).toBe(3);
    expect(cashPackAvailability(refunded)).toMatchObject({ allowed: false, left: 0 });
    expect(() => buy(refunded, 'investimento', 'loja-4')).toThrow('Esta carreira já recebeu os 3 pacotes');
    // A transação estornada, se a loja a entregar de novo, não volta a creditar.
    expect(applyCashPack(refunded, { transactionId: 'loja-1', packId: 'investimento' })).toBe(refunded);
    expect(validateCareerIntegrity(refunded)).toEqual([]);
  });

  it('o estorno vale também para quem já passou a carreira adiante ou virou dirigente', () => {
    const executive = buy(fixture('dirigente-no-meio-da-temporada'), 'investimento', 'loja-1');
    const refunded = refundCashPacks(executive, ['loja-1']);
    expect(refunded.finance.cash).toBe(executive.finance.cash - 240_000);
    expect(validateCareerIntegrity(refunded)).toEqual([]);
  });
});

describe('sem sorteio', () => {
  it('o valor é o mesmo em chamadas repetidas e a compra dá o mesmo resultado de novo', () => {
    for (const id of CASH_PACK_IDS) expect(new Set(Array.from({ length: 5 }, () => cashPackAmount(rookie, id))).size).toBe(1);
    expect(buyAll(rookie)).toEqual(buyAll(rookie));
    // Carreiras de sementes diferentes, no mesmo campeonato, recebem o mesmo valor: não há sorte nenhuma.
    expect(CASH_PACK_IDS.map((id) => cashPackAmount(newCareer(987_654), id))).toEqual(CASH_PACK_IDS.map((id) => cashPackAmount(rookie, id)));
  });

  it('o módulo não usa o gerador de números nem lê a semente da carreira', () => {
    const source = readFileSync('src/engine/shop/cashPacks.ts', 'utf8');
    expect(source).not.toMatch(/createRng|hashSeed|\.seed\b|rng/i);
  });

  it('comprar ou estornar não mexe na sequência de sorteios da carreira: a etapa seguinte sai idêntica', () => {
    const plain = playRound(rookie);
    const paid = playRound(buyAll(rookie));
    const refunded = playRound(refundCashPacks(buyAll(rookie), ['loja-2']));
    for (const [label, other] of [
      ['com pacotes', paid],
      ['com estorno', refunded],
    ] as const) {
      // Treinos, classificação, corrida (com os lances e os incidentes) e o campeonato.
      expect(other.rounds, label).toEqual(plain.rounds);
      expect(other.drivers, label).toEqual(plain.drivers);
      expect(other.teams, label).toEqual(plain.teams);
      expect(other.reputation, label).toBe(plain.reputation);
      expect(other.license, label).toEqual(plain.license);
      expect(other.marketInterest, label).toEqual(plain.marketInterest);
    }
    // E a única diferença no caixa é o próprio pacote.
    expect(paid.finance.cash - plain.finance.cash).toBe(105_000);
    expect(refunded.finance.cash - plain.finance.cash).toBe(75_000);
  });
});

describe('o dinheiro comprado não expira', () => {
  it('atravessa o fechamento e a temporada seguinte sem ser zerado: nada sai pelo lançamento da loja', () => {
    const paid = buyAll(rookie);
    const season = playSeason(botTraining(paid));
    const choice = botOffseason(season);
    const next = playSeason(botTraining(startNextSeason(choice.career, choice.offerId)));
    expect(next.season).toBe(paid.season + 1);
    expect(next.shop.cashPacks).toEqual(paid.shop.cashPacks);
    expect(next.shop.cashPacks.every((p) => !p.refunded)).toBe(true);
    // Em nenhuma temporada o lançamento da loja ficou negativo: o que entrou não foi tirado por regra de tempo.
    expect(next.finance.reports.map((r) => r.totals['store-investment'] ?? 0)).toEqual([105_000, 0]);
    expect(next.finance.transactions.filter((t) => t.key === 'store-investment' && t.amount < 0)).toEqual([]);
  });
});

describe('requisitos continuam valendo', () => {
  it('as propostas e o interesse de cada equipe são os mesmos com e sem os três pacotes', () => {
    for (const [label, career] of [
      ['kart regional', closed],
      ['Fórmula Júnior', juniorSixth],
    ] as const) {
      const paid = buyAll(career);
      expect(netWorth(paid.finance), label).toBeGreaterThan(netWorth(career.finance));
      const reputation = career.offseason!.reputationAfter;
      const status = career.offseason!.contractStatus;
      const position = career.offseason!.playerPosition;
      // As propostas geradas do zero (equipe, vaga, salário, interesse, cláusulas) não leem o caixa.
      expect(generateOffers({ ...paid, offseason: null }, reputation, status, position), label).toEqual(
        generateOffers({ ...career, offseason: null }, reputation, status, position),
      );
      expect(updateMarketInterest(paid, 1), label).toEqual(updateMarketInterest(career, 1));
      expect(
        reachableCategories(paid).map((c) => c.id),
        label,
      ).toEqual(reachableCategories(career).map((c) => c.id));
      for (const category of CATEGORIES)
        rankTeams(teamsOfCategory(career, category.id)).forEach((team, rank) => {
          expect(targetInterest(paid, category, team, rank), `${label}: ${category.id}/${team.id}`).toBe(targetInterest(career, category, team, rank));
        });
    }
  });

  it('licença, idade, reputação e experiência continuam barrando: o dinheiro não compra requisito esportivo', () => {
    // Estreante de 15 anos, uma temporada de kart regional, diante de uma proposta do topo.
    const top = CATEGORIES.at(-1)!;
    const offer = offerIn(closed, top.id);
    const career = withOffer(closed, offer);
    const paid = buyAll(career);
    const sporting = (c: CareerState) => offerRequirements(c, offer).filter((r) => r.key !== 'finance');
    expect(sporting(career).map((r) => r.key)).toEqual([...SPORTING]);
    // Os quatro requisitos faltam, e faltam igual (o mesmo texto, os mesmos números) depois da compra.
    for (const requirement of sporting(career)) expect(requirement.met, requirement.key).toBe(false);
    expect(sporting(paid)).toEqual(sporting(career));
    expect(canAcceptOffer(career, offer)).toBe(false);
    expect(canAcceptOffer(paid, offer)).toBe(false);
    expect(() => startNextSeason(paid, offer.id)).toThrow();
  });

  it('nem com uma fortuna: cada requisito esportivo, sozinho, segura a proposta em todos os degraus acima', () => {
    // O caixa de quem comprou tudo, multiplicado: o requisito de dinheiro passa, os outros não se mexem.
    const rich: CareerState = { ...buyAll(closed), finance: { ...buyAll(closed).finance, cash: 500_000_000 } };
    for (const category of CATEGORIES.filter((c) => c.tier > getCategory(closed.categoryId).tier + 1)) {
      const offer = offerIn(closed, category.id);
      const requirements = offerRequirements(withOffer(rich, offer), offer);
      expect(requirements.find((r) => r.key === 'finance')?.met, category.id).toBe(true);
      const missing = requirements.filter((r) => !r.met).map((r) => r.key);
      expect(missing.length, category.id).toBeGreaterThan(0);
      expect(
        missing.every((key) => (SPORTING as readonly string[]).includes(key)),
        category.id,
      ).toBe(true);
      expect(canAcceptOffer(withOffer(rich, offer), offer), category.id).toBe(false);
    }
  });

  it('só o requisito de dinheiro muda: a proposta que esbarrava só nas finanças passa, e a conta sobe exatamente o valor comprado', () => {
    const real = juniorSixth.offseason!.offers.filter((o) => o.kind !== 'fallback');
    expect(real.length).toBeGreaterThan(3);
    const paid = buyAll(juniorSixth);
    const bought = 500_000 + 1_000_000 + 2_000_000;
    expect(paid.finance.cash - juniorSixth.finance.cash).toBe(bought);
    // As propostas na mesa são as mesmas, uma a uma.
    expect(paid.offseason).toEqual(juniorSixth.offseason);
    let opened = 0;
    for (const offer of real) {
      // Antes: o que falta é só o dinheiro.
      expect(canAcceptOffer(juniorSixth, offer), offer.teamName).toBe(false);
      expect(
        offerHelp(juniorSixth, offer).missing.map((r) => r.key),
        offer.teamName,
      ).toEqual(['finance']);
      // Os requisitos esportivos da proposta não mudam de valor nem de texto.
      const sporting = (c: CareerState) => offerRequirements(c, offer).filter((r) => r.key !== 'finance');
      expect(sporting(paid), offer.teamName).toEqual(sporting(juniorSixth));
      // Na conta da equipe, só o saldo projetado muda, e muda exatamente o que foi comprado.
      const before = financeProjection(juniorSixth, offer);
      const after = financeProjection(paid, offer);
      expect(after.projected - before.projected, offer.teamName).toBe(bought);
      expect({ ...after, projected: 0, met: true }, offer.teamName).toEqual({ ...before, projected: 0, met: true });
      if (canAcceptOffer(paid, offer)) opened += 1;
    }
    // O pacote paga a vaga: com o dinheiro, as propostas que só esbarravam nas finanças abrem.
    expect(opened).toBeGreaterThan(0);
    const offer = real.find((o) => canAcceptOffer(paid, o))!;
    const next = startNextSeason(paid, offer.id);
    expect(next.contract.teamId).toBe(offer.teamId);
    expect(validateCareerIntegrity(next)).toEqual([]);
  });

  it('o estorno desfaz só isso: sem o dinheiro, a proposta volta a esbarrar nas finanças', () => {
    const real = juniorSixth.offseason!.offers.filter((o) => o.kind !== 'fallback');
    const paid = buyAll(juniorSixth);
    const refunded = refundCashPacks(paid, ['loja-1', 'loja-2', 'loja-3']);
    for (const offer of real) {
      expect(canAcceptOffer(refunded, offer), offer.teamName).toBe(false);
      expect(offerRequirements(refunded, offer), offer.teamName).toEqual(offerRequirements(juniorSixth, offer));
    }
    // A vaga de aluguel continua lá: sempre existe uma saída.
    expect(canAcceptOffer(refunded, refunded.offseason!.offers.find((o) => o.kind === 'fallback')!)).toBe(true);
  });
});

describe('desafios', () => {
  const modes: Exclude<CareerMode, { kind: 'career' }>[] = [
    { kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'active', endedSeason: null },
    { kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'won', endedSeason: 4 },
    { kind: 'weekly', week: 12, status: 'active', score: null },
    { kind: 'weekly', week: 12, status: 'finished', score: 310 },
  ];

  it('o pacote não está disponível em desafio nem no desafio semanal, em andamento ou encerrado', () => {
    for (const gameMode of modes) {
      const career: CareerState = { ...rookie, gameMode };
      const label = `${gameMode.kind}/${gameMode.status}`;
      const availability = cashPackAvailability(career);
      expect(availability, label).toEqual({ allowed: false, left: 0, reason: 'Os pacotes de dinheiro não valem em desafios nem no desafio semanal.' });
      for (const packId of CASH_PACK_IDS) expect(() => buy(career, packId), `${label}/${packId}`).toThrow(availability.reason!);
    }
    expect(cashPackAvailability(rookie).allowed).toBe(true);
  });

  it('a integridade recusa um save de desafio com pacote de dinheiro', () => {
    const paid = buy(rookie, 'investimento');
    for (const gameMode of modes) {
      const tampered: CareerState = { ...paid, gameMode };
      expect(validateCareerIntegrity(tampered), gameMode.kind).toEqual(['Pacote de dinheiro em uma carreira de desafio.']);
    }
    // Sem pacote, o save de desafio é válido.
    for (const gameMode of modes) expect(validateCareerIntegrity({ ...rookie, gameMode }), gameMode.kind).toEqual([]);
  });
});
