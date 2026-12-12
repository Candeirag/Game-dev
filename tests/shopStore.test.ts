/**
 * Store da loja (Fase 9, seção 12 da especificação): compras, responsáveis, anúncios e o que eles
 * mudam na carreira, com as pontes de plataforma falsas (a loja e os anúncios de teste, e um plugin
 * de anúncios de mentira para conferir o que se pede ao serviço). As flags da monetização são ligadas
 * aqui, teste a teste: o build normal continua com todas desligadas.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MaxAdContentRating } from '@capacitor-community/admob';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AD_REWARDS, BIRTH, CASH_PACKS } from '@/config/balance';
import type { FeatureFlag } from '@/config/featureFlags';
import { AD_UNITS, PREMIUM_PRODUCT_ID } from '@/config/store';
import type { CareerState } from '@/domain/schemas';
import {
  ENTITLEMENTS_BACKUP_KEY,
  ENTITLEMENTS_KEY,
  emptyEntitlements,
  loadEntitlements,
  ownedItems,
  ownsPremium,
  parseEntitlements,
  pendingCashCredits,
  recordPurchase,
  saveEntitlements,
  weeklyBest,
} from '@/persistence/entitlements';
import { readGuardian } from '@/persistence/guardian';
import { loadRaceResume } from '@/persistence/raceResume';
import { exportCareer, importCareer, listSaves, loadCareer, saveCareer } from '@/persistence/saveService';
import { MemoryStorage } from '@/persistence/storage';
import { type NativeAdsApi, type SandboxAdKind, type SandboxAdResult, adRequestOptions, nativeAds, sandboxAds } from '@/platform/ads';
import type { AgeSignal } from '@/platform/ageSignal';
import { type SandboxPurchaseAnswer, type SandboxPurchaseRequest, sandboxPurchases, sandboxReceipts } from '@/platform/purchases';
import { REWARDED_KINDS } from '@/store/adPolicy';
import { AutosaveInUseError, useGameStore } from '@/store/gameStore';
import {
  type AdRewardTicket,
  adDecision,
  allowedBirthRerolls,
  currentWeek,
  hasPremium,
  momentRetryStatus,
  playerLook,
  purchaseCheck,
  resetShopStore,
  rewardedView,
  rewardedViewOf,
  setShopBridges,
  useShopStore,
} from '@/store/shopStore';
import {
  buildRaceContext,
  challengeMode,
  createCareer,
  createWeekendRace,
  runPractice,
  runQualifying,
  startWeekend,
  stepRaceLap,
  weeklyChallengeInput,
  weeklyChallengeSeed,
  type PlayerRaceInput,
} from './engineApi';
import { monetizationUi } from '@/ui/monetization';
import { DEFAULT_INPUT, NOW, botOffseason, botTraining, newCareer, playRound, playSeason, resolvePending } from './helpers';

/* ---------------- Flags, armazenamento e pontes falsas ---------------- */

/** As flags ligadas no teste em curso. O módulo de flags de verdade lê o build, que tem todas desligadas. */
const flags = vi.hoisted(() => ({ on: new Set<string>() }));
vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>();
  return { ...actual, isFeatureEnabled: (flag: string) => flags.on.has(flag) };
});

function setFlags(...names: FeatureFlag[]): void {
  flags.on = new Set(names);
}

/** localStorage de mentira: os responsáveis, a anotação dos anúncios e a corrida interrompida moram nele. */
function installLocalStorage(): void {
  const data = new Map<string, string>();
  const storage = {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
}

/** A folha de compra de teste: o que ela mostrou e o que responde. */
const sheet = {
  shown: [] as SandboxPurchaseRequest[],
  answer: (_request: SandboxPurchaseRequest): SandboxPurchaseAnswer => 'confirm',
};
/** A tela do anúncio de teste: quantas vezes abriu e como termina. */
const adScreen = { shown: [] as SandboxAdKind[], result: 'earned' as SandboxAdResult };
/** Pontes chamadas: com a monetização desligada, nenhuma pode ser. */
const bridgeCalls = { purchases: 0, ads: 0, ageSignal: 0 };
let ageSignal: AgeSignal = { status: 'range', band: 'adult' };

function sandboxBridges() {
  return {
    purchases: (storage: Parameters<typeof sandboxPurchases>[0]) => {
      bridgeCalls.purchases++;
      return sandboxPurchases(storage, () => async (request) => {
        sheet.shown.push(request);
        return sheet.answer(request);
      });
    },
    ads: () => {
      bridgeCalls.ads++;
      return sandboxAds(() => async (kind) => {
        adScreen.shown.push(kind);
        return adScreen.result;
      });
    },
    ageSignal: async () => {
      bridgeCalls.ageSignal++;
      return ageSignal;
    },
  };
}

const game = () => useGameStore.getState();
const shop = () => useShopStore.getState();

beforeEach(async () => {
  // Uma gravação automática do teste anterior ainda em curso não pode cair no armazenamento deste.
  await game().refreshSlots();
  installLocalStorage();
  setFlags();
  sheet.shown = [];
  sheet.answer = () => 'confirm';
  adScreen.shown = [];
  adScreen.result = 'earned';
  bridgeCalls.purchases = 0;
  bridgeCalls.ads = 0;
  bridgeCalls.ageSignal = 0;
  ageSignal = { status: 'range', band: 'adult' };
  useGameStore.setState({ storage: new MemoryStorage(), birthDraft: null });
  game().exitToMenu();
  resetShopStore();
  setShopBridges(sandboxBridges());
});

/* ---------------- Carreiras e atalhos ---------------- */

/** Piloto novo entre uma etapa e outra, na carreira normal. */
const rookie = (seed = 7): CareerState => resolvePending(newCareer(seed));

/** A mesma carreira na hora da corrida da etapa (treino e classificação feitos). */
const atRace = (career: CareerState): CareerState => runQualifying(runPractice(startWeekend(career), 'setup'), 'balanced');

const withSeason = (career: CareerState, season: number): CareerState => ({ ...career, season });

function open(career: CareerState): void {
  useGameStore.setState({ career, notice: null });
}

/** Liga as flags, lê a faixa de idade e as compras: o que a abertura do jogo faz. */
async function start(...names: FeatureFlag[]): Promise<void> {
  setFlags(...names);
  await shop().init();
}

async function buyOk(productId: string): Promise<string> {
  const result = await shop().buy(productId);
  if (result.status !== 'purchased') throw new Error(`Compra de ${productId} não concluída: ${JSON.stringify(result)}`);
  return result.transactionId;
}

const tokens = () => game().career?.shop.momentRetryTokens ?? 0;

/* ---------------- Build normal ---------------- */

describe('com a monetização desligada (o build normal)', () => {
  it('a abertura não lê o armazenamento nem chama ponte nenhuma, e nada se compra ou se assiste', async () => {
    const storage = new MemoryStorage();
    useGameStore.setState({ storage });
    const read = vi.spyOn(storage, 'get');
    const write = vi.spyOn(storage, 'setMany');
    await shop().init();
    expect(shop().ready).toBe(true);
    open(rookie());

    expect(await shop().buy(PREMIUM_PRODUCT_ID)).toMatchObject({ status: 'blocked', reason: 'flag-off' });
    expect(await shop().buy('capacete-mare')).toMatchObject({ status: 'blocked', reason: 'flag-off' });
    expect(await shop().buy('investimento')).toMatchObject({ status: 'blocked', reason: 'flag-off' });
    expect(await shop().restore()).toMatchObject({ status: 'blocked', reason: 'flag-off' });
    expect(await shop().syncRefunds()).toEqual({ refunded: [], recovered: [] });
    for (const kind of REWARDED_KINDS) expect(await shop().watchRewarded(kind)).toEqual({ status: 'blocked', reason: 'flag-off' });
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'flag-off' });

    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(bridgeCalls).toEqual({ purchases: 0, ads: 0, ageSignal: 0 });
    expect(sheet.shown).toEqual([]);
    expect(adScreen.shown).toEqual([]);
    expect(tokens()).toBe(0);
  });

  it('um premium registrado no aparelho não vale sem a flag, e o visual da loja não aparece', () => {
    const owned = recordPurchase(emptyEntitlements(), { transactionId: 'teste-000001', productId: PREMIUM_PRODUCT_ID, at: NOW });
    const helmet = recordPurchase(owned, { transactionId: 'teste-000002', productId: 'capacete-mare', at: NOW });
    useShopStore.setState({ entitlements: { ...helmet, loadout: { ...helmet.loadout, helmet: 'capacete-mare' } } });
    expect(hasPremium()).toBe(false);
    expect(allowedBirthRerolls()).toBe(BIRTH.FREE_REROLLS);
    expect(playerLook().helmet).toEqual({ source: 'achievement', cosmetic: game().progress.helmet });
    expect(shop().equip({ slot: 'helmet', item: 'capacete-mare' })).toBe(false);
  });

  it('a carreira nasce como sempre: família humilde, no Brasil, com os sorteios grátis', async () => {
    game().beginBirth();
    for (let i = 0; i < BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS; i++) game().rerollBirth(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS);
    await game().newCareer(DEFAULT_INPUT);
    expect(game().career?.gameMode).toEqual({ kind: 'career' });
    expect(game().career?.shop.cashPacks).toEqual([]);
  });
});

/* ---------------- Premium ---------------- */

describe('o premium de teste libera origens, sorteios e slots', () => {
  it('sem a compra, a flag sozinha não libera nada', async () => {
    await start('premium');
    expect(hasPremium()).toBe(false);
    game().beginBirth();
    await expect(game().newCareer({ ...DEFAULT_INPUT, origin: 'business-parent' })).rejects.toThrow('origem');
    await expect(game().newCareer({ ...DEFAULT_INPUT, origin: 'abroad', nationality: 'IT' })).rejects.toThrow('premium Dinastia');
    await expect(game().newCareer({ ...DEFAULT_INPUT, nationality: 'IT' })).rejects.toThrow('país');
    await expect(game().newCareer({ ...DEFAULT_INPUT, mode: challengeMode('sem-vermelho') })).rejects.toThrow('desafios');
    const week = currentWeek();
    await expect(game().newCareer(weeklyChallengeInput(week, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }))).rejects.toThrow('desafio');
    expect(game().career).toBeNull();

    // A tela pode pedir mais sorteios (o número que ela calcula): a store para nos grátis.
    for (let i = 0; i < 20; i++) game().rerollBirth(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS);

    await game().newCareer(DEFAULT_INPUT);
    await game().saveToSlot('slot4');
    expect(game().notice).toContain('premium');
    expect((await listSaves(game().storage)).find((slot) => slot.slot === 'slot4')?.summary ?? null).toBeNull();
    await game().saveToSlot('slot1');
    expect((await listSaves(game().storage)).find((slot) => slot.slot === 'slot1')?.summary).toBeTruthy();
  });

  it('com a compra: origem, país, desafios, sorteios a mais e os slots extras', async () => {
    await start('premium');
    await buyOk(PREMIUM_PRODUCT_ID);
    expect(hasPremium()).toBe(true);
    expect(allowedBirthRerolls()).toBe(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);

    game().beginBirth();
    for (let i = 0; i < 20; i++) game().rerollBirth(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);
    await game().newCareer({ ...DEFAULT_INPUT, origin: 'business-parent' });
    expect(game().career?.birth?.origin).toBe('business-parent');
    await game().saveToSlot('slot4');
    expect(game().saveStatus).toMatchObject({ kind: 'saved', slot: 'slot4' });

    // O slot automático guarda a carreira de antes: toda carreira nova pede a confirmação (ver o bloco seguinte).
    game().beginBirth();
    await game().newCareer({ ...DEFAULT_INPUT, origin: 'abroad', nationality: 'IT' }, { replaceAutosave: true });
    expect(game().career?.drivers.find((driver) => driver.id === game().career?.playerDriverId)?.nationality).toBe('IT');

    await game().newCareer({ ...DEFAULT_INPUT, mode: challengeMode('sem-vermelho') }, { replaceAutosave: true });
    expect(game().career?.gameMode.kind).toBe('challenge');

    const week = currentWeek();
    const weekly = weeklyChallengeInput(week, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' });
    await game().newCareer(weekly, { replaceAutosave: true });
    expect(game().career?.gameMode.kind).toBe('weekly');
    // O desafio de uma semana que já passou não se começa mais.
    await expect(game().newCareer(weeklyChallengeInput(week - 1, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }))).rejects.toThrow('já terminou');
  });

  it('o premium estornado devolve o rascunho do nascimento para um sorteio grátis', async () => {
    await start('premium');
    const premium = await buyOk(PREMIUM_PRODUCT_ID);
    game().beginBirth();
    for (let i = 0; i < BIRTH.FREE_REROLLS + 2; i++) game().rerollBirth(BIRTH.FREE_REROLLS + BIRTH.PREMIUM_EXTRA_REROLLS);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS + 2);
    await shop().sandboxRefund(premium);
    expect(hasPremium()).toBe(false);
    await expect(game().newCareer(DEFAULT_INPUT)).rejects.toThrow('sorteios a mais');
    // Sem o premium só se volta para um dos grátis; nunca para outro dos a mais.
    game().chooseBirthAttempt(BIRTH.FREE_REROLLS + 1);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS + 2);
    game().chooseBirthAttempt(BIRTH.FREE_REROLLS);
    expect(game().birthDraft?.attempt).toBe(BIRTH.FREE_REROLLS);
    await game().newCareer(DEFAULT_INPUT);
    expect(game().career).not.toBeNull();
  });
});

describe('carreira nova, desafios e o slot automático', () => {
  const weeklyInput = () => weeklyChallengeInput(currentWeek(), { firstName: 'Ana', lastName: 'Semanal', nationality: 'BR' });
  const autoCareerId = async () => (await loadCareer(game().storage, 'auto')).career.id;

  /** Uma carreira de sempre, gravada no slot automático, e o jogador de volta ao menu. */
  async function careerInAutosave(): Promise<string> {
    await start('premium');
    await buyOk(PREMIUM_PRODUCT_ID);
    game().beginBirth();
    await game().newCareer(DEFAULT_INPUT);
    const id = game().career!.id;
    game().exitToMenu();
    await game().refreshSlots();
    return id;
  }

  it('sem a confirmação, o desafio semanal e os desafios não começam por cima da carreira do slot automático', async () => {
    const id = await careerInAutosave();
    const before = await game().storage.get('auto');
    const write = vi.spyOn(game().storage, 'setMany');

    const inUse = await game().autosaveInUse();
    expect(inUse?.occupant).toMatchObject({ slot: 'auto', status: 'ok', summary: { playerName: 'Ana Teste' } });
    expect(inUse?.freeSlot).toBe('slot1');

    for (const input of [weeklyInput(), { ...DEFAULT_INPUT, mode: challengeMode('sem-vermelho') }]) {
      const attempt = game().newCareer(input);
      await expect(attempt).rejects.toBeInstanceOf(AutosaveInUseError);
      await expect(game().newCareer(input)).rejects.toThrow('Ana Teste');
    }
    expect(game().career).toBeNull();
    expect(write).not.toHaveBeenCalled();
    expect(await game().storage.get('auto')).toEqual(before);
    expect(await autoCareerId()).toBe(id);
  });

  it('a "Nova carreira" de sempre também pede a confirmação antes de tirar a carreira do automático (decisão 8 do dono)', async () => {
    const id = await careerInAutosave();
    const before = await game().storage.get('auto');
    const write = vi.spyOn(game().storage, 'setMany');

    game().beginBirth();
    const attempt = game().newCareer({ ...DEFAULT_INPUT, firstName: 'Bia' });
    await expect(attempt).rejects.toBeInstanceOf(AutosaveInUseError);
    await expect(game().newCareer({ ...DEFAULT_INPUT, mode: { kind: 'career' } })).rejects.toThrow(/^A carreira nova usa o salvamento automático.*Ana Teste/);
    // Recusada, nada muda: nem o slot automático, nem o rascunho do nascimento.
    expect(game().career).toBeNull();
    expect(game().birthDraft).not.toBeNull();
    expect(write).not.toHaveBeenCalled();
    expect(await game().storage.get('auto')).toEqual(before);
    expect(await autoCareerId()).toBe(id);

    // Com a confirmação, a carreira nova ocupa o automático.
    await game().newCareer({ ...DEFAULT_INPUT, firstName: 'Bia' }, { replaceAutosave: true });
    expect(game().career?.gameMode.kind).toBe('career');
    expect(await autoCareerId()).not.toBe(id);
    expect(game().birthDraft).toBeNull();
  });

  it('a "Nova carreira" com o slot automático vazio começa sem perguntar', async () => {
    await start('premium');
    expect(await game().autosaveInUse()).toBeNull();
    game().beginBirth();
    await game().newCareer(DEFAULT_INPUT);
    expect(game().career?.gameMode.kind).toBe('career');
  });

  it('"guardar e começar": a carreira vai para o primeiro slot livre e o desafio para o automático', async () => {
    const id = await careerInAutosave();
    expect(await game().keepAutosaveInSlot()).toBe('slot1');
    // Guardar não abre a carreira, e o slot automático continua com ela até o desafio começar.
    expect(game().career).toBeNull();
    expect((await loadCareer(game().storage, 'slot1')).career.id).toBe(id);
    expect(game().slots.find((slot) => slot.slot === 'slot1')?.summary?.playerName).toBe('Ana Teste');

    await game().newCareer(weeklyInput(), { replaceAutosave: true });
    expect(game().career?.gameMode.kind).toBe('weekly');
    // Um passo do desafio grava duas vezes no automático (a cópia de segurança some): a do slot fica.
    game().startWeekend();
    await game().refreshSlots();
    expect((await loadCareer(game().storage, 'auto')).career.gameMode.kind).toBe('weekly');
    const kept = await loadCareer(game().storage, 'slot1');
    expect(kept.career.id).toBe(id);
    expect(kept.career.gameMode.kind).toBe('career');
  });

  it('"começar mesmo assim" troca a carreira do automático; sem nada lá, o desafio começa sem perguntar', async () => {
    const id = await careerInAutosave();
    await game().newCareer({ ...DEFAULT_INPUT, mode: challengeMode('sem-vermelho') }, { replaceAutosave: true });
    expect(game().career?.gameMode.kind).toBe('challenge');
    expect(await autoCareerId()).not.toBe(id);

    await game().removeSlot('auto');
    game().exitToMenu();
    expect(await game().autosaveInUse()).toBeNull();
    await game().newCareer(weeklyInput());
    expect(game().career?.gameMode.kind).toBe('weekly');
  });

  it('sem slot livre, nada é guardado; os slots do premium só contam com ele', async () => {
    const id = await careerInAutosave();
    const other = rookie(11);
    for (const slot of ['slot1', 'slot2', 'slot3'] as const) await saveCareer(game().storage, slot, other, NOW);
    expect((await game().autosaveInUse())?.freeSlot).toBe('slot4');
    for (const slot of ['slot4', 'slot5', 'slot6'] as const) await saveCareer(game().storage, slot, other, NOW);
    const write = vi.spyOn(game().storage, 'setMany');
    expect((await game().autosaveInUse())?.freeSlot).toBeNull();
    expect(await game().keepAutosaveInSlot()).toBeNull();
    expect(write).not.toHaveBeenCalled();
    expect(await autoCareerId()).toBe(id);

    // Sem o premium (estornado), os slots 4 a 6 não contam como livres, mesmo vazios.
    for (const slot of ['slot4', 'slot5', 'slot6'] as const) await game().removeSlot(slot);
    const [premium] = shop().entitlements.purchases;
    await shop().sandboxRefund(premium!.transactionId);
    expect(hasPremium()).toBe(false);
    expect((await game().autosaveInUse())?.freeSlot).toBeNull();
  });
});

/* ---------------- Responsáveis ---------------- */

describe('responsáveis', () => {
  it('sem PIN e com a idade desconhecida não se compra: um responsável cria o PIN antes', async () => {
    ageSignal = { status: 'unavailable' };
    await start('premium', 'shop');
    expect(shop().ageBand).toBe('unknown');
    expect(purchaseCheck(PREMIUM_PRODUCT_ID)).toEqual({ status: 'needs-setup' });
    expect(await shop().buy(PREMIUM_PRODUCT_ID)).toEqual({ status: 'needs-setup' });
    expect(await shop().buy(PREMIUM_PRODUCT_ID, '1234')).toEqual({ status: 'needs-setup' });
    expect(sheet.shown).toEqual([]);
    expect(hasPremium()).toBe(false);

    expect(shop().createPin('1234')).toBe('created');
    expect(await shop().buy(PREMIUM_PRODUCT_ID)).toEqual({ status: 'needs-pin' });
    expect(await shop().buy(PREMIUM_PRODUCT_ID, '9999')).toMatchObject({ status: 'pin-wrong' });
    expect(sheet.shown).toEqual([]);
    expect(await shop().buy(PREMIUM_PRODUCT_ID, '1234')).toMatchObject({ status: 'purchased' });
    expect(sheet.shown).toHaveLength(1);
    expect(hasPremium()).toBe(true);
  });

  it('compras bloqueadas pelos responsáveis: nem com o PIN certo, nem com a loja dizendo que é adulto', async () => {
    await start('premium', 'shop');
    expect(shop().ageBand).toBe('adult');
    shop().createPin('1234');
    expect(shop().setGuardianRules('1234', { purchases: 'blocked' }).outcome).toBe('ok');
    open(rookie());
    for (const id of [PREMIUM_PRODUCT_ID, 'capacete-mare', 'investimento']) {
      expect(await shop().buy(id, '1234')).toMatchObject({ status: 'blocked', reason: 'guardian-blocked' });
    }
    expect(sheet.shown).toEqual([]);
  });

  it('anúncios bloqueados pelos responsáveis: nenhum aparece, mesmo com o consentimento dado', async () => {
    await start('ads');
    shop().acceptAds();
    shop().createPin('1234');
    expect(shop().setGuardianRules('1234', { ads: 'blocked' }).outcome).toBe('ok');
    open(withSeason(rookie(), 3));
    for (const kind of REWARDED_KINDS) expect(adDecision(kind).reason).toBe('guardian-blocked');
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'blocked', reason: 'guardian-blocked' });
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'guardian-blocked' });
    expect(adScreen.shown).toEqual([]);
    expect(tokens()).toBe(0);
  });
});

/* ---------------- Anúncios ---------------- */

describe('anúncios', () => {
  it('sem consentimento, o botão leva ao cartão; aceito, o anúncio aparece e só então a recompensa sai', async () => {
    await start('ads');
    open(rookie());
    expect(rewardedView('momentRetry')).toMatchObject({ visible: true, needsConsent: true, withoutAd: false });
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'blocked', reason: 'no-consent' });
    expect(adScreen.shown).toEqual([]);

    shop().acceptAds();
    adScreen.result = 'dismissed';
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'dismissed' });
    expect(tokens()).toBe(0);
    adScreen.result = 'earned';
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'granted', kind: 'momentRetry', withAd: true });
    expect(adScreen.shown).toEqual(['rewarded', 'rewarded']);
    expect(tokens()).toBe(1);
    // Quem recusa (ou retira o consentimento) não vê mais o botão nem o anúncio.
    shop().withdrawAdConsent();
    expect(adDecision('interstitial').reason).toBe('no-consent');
    expect(rewardedView('sponsorOffer').needsConsent).toBe(false);
  });

  it('nenhum anúncio com uma corrida em andamento ou à espera de ser retomada', async () => {
    await start('ads', 'premium');
    shop().acceptAds();
    const career = atRace(rookie());
    open(career);
    game().beginRace();
    expect(game().liveRace).not.toBeNull();
    for (const kind of ['interstitial', ...REWARDED_KINDS] as const) expect(adDecision(kind).reason).toBe('live-race');
    for (const kind of REWARDED_KINDS) expect((await shop().watchRewarded(kind)).status).not.toBe('granted');
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'live-race' });

    // Mesmo que a carreira gravada pareça estar entre etapas, a corrida aberta segura tudo.
    open(withSeason(rookie(), 3));
    for (const kind of ['interstitial', ...REWARDED_KINDS] as const) expect(adDecision(kind).reason).toBe('live-race');
    expect(await shop().watchRewarded('momentRetry')).toMatchObject({ status: 'unavailable' });
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'live-race' });

    useGameStore.setState({
      liveRace: null,
      raceResume: { key: 'x', plan: null, steps: [], mode: 'balanced', autoEngineer: false, shownLap: 0, shownTime: null, totalLaps: 10 },
    });
    for (const kind of ['interstitial', ...REWARDED_KINDS] as const) expect(adDecision(kind).reason).toBe('race-resume');
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'race-resume' });
    expect(adScreen.shown).toEqual([]);
    expect(tokens()).toBe(0);
  });

  it('o anúncio entre temporadas: um por virada, nunca no começo da carreira nem no premium', async () => {
    await start('ads', 'premium');
    shop().acceptAds();
    // As primeiras viradas da carreira não têm anúncio (`AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS`).
    open(rookie());
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'too-soon' });
    open(withSeason(rookie(), 2));
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'too-soon' });
    open(withSeason(rookie(), 3));
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: true });
    expect(shop().adLog.lastInterstitial).toEqual({ careerId: game().career?.id, season: 3 });
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'too-soon' });
    open(withSeason(rookie(), 4));
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: true });
    expect(adScreen.shown).toEqual(['interstitial', 'interstitial']);

    await buyOk(PREMIUM_PRODUCT_ID);
    open(withSeason(rookie(), 5));
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: false, reason: 'premium' });
    expect(adScreen.shown).toHaveLength(2);
  });

  it('a store do jogo chama o anúncio entre temporadas na virada do ano, e só nela', async () => {
    const triggers: string[] = [];
    const original = shop().maybeShowInterstitial;
    useShopStore.setState({
      maybeShowInterstitial: (trigger) => {
        triggers.push(trigger);
        return original(trigger);
      },
    });
    const ended = playSeason(botTraining(rookie(11)));
    const offseason = botOffseason(ended);

    // Sem a flag, a virada não chama nada.
    open(offseason.career);
    game().startNextSeason(offseason.offerId);
    expect(game().career?.season).toBe(ended.season + 1);
    await game().refreshSlots();
    expect(triggers).toEqual([]);

    await start('ads');
    open(offseason.career);
    game().startNextSeason(offseason.offerId);
    await vi.waitFor(() => expect(triggers).toEqual(['season-start']));
    // Abrir outra carreira, ou jogar uma etapa, não é virada.
    await game().importJson(exportCareer(rookie(12), NOW));
    open(atRace(rookie()));
    game().beginRace();
    game().simulateRestOfRace();
    game().completeWeekend();
    await game().refreshSlots();
    expect(triggers).toEqual(['season-start']);
    useShopStore.setState({ maybeShowInterstitial: original });
  });

  it('a virada de verdade fica contada para o cartão de consentimento; abrir a mesma carreira um ano à frente, não (anuncios-4)', async () => {
    await start('ads');
    expect(shop().guardian.adConsent).toBe('unasked');
    const ended = playSeason(botTraining(rookie(11)));
    const offseason = botOffseason(ended);
    open(offseason.career);
    game().startNextSeason(offseason.offerId);
    // O `AdHost` assina este número para perguntar: é a virada que a store do jogo fez.
    await vi.waitFor(() => expect(shop().seasonStartChecks).toBe(1));
    const ahead = game().career;
    if (!ahead) throw new Error('A virada não abriu a temporada seguinte.');
    await game().saveToSlot('slot1');

    // A temporada de antes aberta e o slot do ano seguinte carregado: mesma carreira, uma temporada a
    // mais, sem virada nenhuma. Antes, a assinatura comparava as temporadas e o cartão aparecia aqui.
    open(offseason.career);
    await game().loadSlot('slot1');
    expect(game().career?.id).toBe(offseason.career.id);
    expect(game().career?.season).toBe(offseason.career.season + 1);
    // Importar a cópia do ano seguinte também não é virada.
    open(offseason.career);
    await game().importJson(exportCareer(ahead, NOW));
    expect(game().career?.season).toBe(offseason.career.season + 1);
    await game().refreshSlots();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shop().seasonStartChecks).toBe(1);
  });

  it('as outras viradas também chamam o anúncio: temporada de dirigente, equipe fundada e herdeiro piloto', async () => {
    const triggers: string[] = [];
    const original = shop().maybeShowInterstitial;
    useShopStore.setState({
      maybeShowInterstitial: (trigger) => {
        triggers.push(trigger);
        return original(trigger);
      },
    });
    const fixture = (name: string): CareerState => importCareer(readFileSync(join(__dirname, 'fixtures/v13', `${name}.json`), 'utf8'));
    /** Roda a ação na carreira aberta e devolve os pedidos de anúncio entre temporadas que ela fez. */
    async function turn(career: CareerState, act: () => void): Promise<string[]> {
      triggers.length = 0;
      open(career);
      act();
      expect(game().notice).toBeNull();
      // O pedido sai depois de a gravação automática do ano novo terminar: espera a gravação e mais uma volta.
      await game().refreshSlots();
      await new Promise((resolve) => setTimeout(resolve, 0));
      return [...triggers];
    }
    await start('ads');
    const closing = fixture('dirigente-fechamento-com-patrimonio');

    // Dirigente que continua no comando da equipe na temporada seguinte (`startExecutiveSeason`).
    expect(await turn(closing, () => game().startExecutiveSeason({ kind: 'continue' }))).toEqual(['season-start']);
    expect(game().career?.season).toBe(closing.season + 1);
    // Ex-piloto sem equipe, no primeiro fechamento: funda uma (`foundTeam`, pelo mesmo plano do motor).
    const retired = fixture('fechamento-com-ano-de-transicao');
    expect(await turn(retired, () => game().foundTeam('f4', 'Equipe Raiz', '#335577'))).toEqual(['season-start']);
    expect(game().career?.season).toBe(retired.season + 1);

    // Herdeiro piloto: a sucessão começa a temporada seguinte (`resolveSuccession`).
    const succession = fixture('sucessao-pendente');
    expect(await turn(succession, () => game().resolveSuccession('relative-driver', 'driver'))).toEqual(['season-start']);
    expect(game().career?.season).toBe(succession.season + 1);
    // Herdeiro dirigente: fica no mesmo ano, e aí não há virada nem anúncio.
    expect(await turn(succession, () => game().resolveSuccession('relative-adult', 'executive'))).toEqual([]);
    expect(game().career?.season).toBe(succession.season);
    useShopStore.setState({ maybeShowInterstitial: original });
  });

  it('o anúncio que ainda carrega quando o fim de semana abre é descartado: não aparece e nada se perde', async () => {
    // Um plugin cujo download do anúncio espera: no aparelho isso leva segundos, e o jogo continua respondendo.
    const calls: string[] = [];
    let release: () => void = () => {};
    const download = () =>
      new Promise<void>((resolve) => {
        release = resolve;
      });
    const plugin: NativeAdsApi = {
      initialize: async () => void calls.push('initialize'),
      requestConsentInfo: async () => ({
        status: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['status'],
        canRequestAds: true,
        privacyOptionsRequirementStatus: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['privacyOptionsRequirementStatus'],
      }),
      trackingAuthorizationStatus: async () => ({ status: 'notDetermined' }),
      requestTrackingAuthorization: async () => {},
      prepareRewardVideoAd: async (options) => {
        calls.push('prepareRewardVideoAd');
        await download();
        return { adUnitId: options.adId };
      },
      showRewardVideoAd: async () => {
        calls.push('showRewardVideoAd');
        return { type: 'recompensa', amount: 1 };
      },
      prepareInterstitial: async (options) => {
        calls.push('prepareInterstitial');
        await download();
        return { adUnitId: options.adId };
      },
      showInterstitial: async () => void calls.push('showInterstitial'),
    };
    const ratings = ['General', 'ParentalGuidance', 'Teen', 'MatureAudience'] as MaxAdContentRating[];
    const bridge = nativeAds({ plugin, ratings, platform: 'android', units: AD_UNITS.test.android, options: adRequestOptions() });
    setShopBridges({ ...sandboxBridges(), ads: () => bridge });
    await start('ads');
    shop().acceptAds();

    // Anúncio entre temporadas: a virada pediu, e o jogador abre o fim de semana durante o download.
    open(withSeason(rookie(42), 3));
    const interstitial = shop().maybeShowInterstitial('season-start');
    await vi.waitFor(() => expect(calls).toContain('prepareInterstitial'));
    game().startWeekend();
    expect(game().career?.weekend).not.toBeNull();
    release();
    expect(await interstitial).toEqual({ shown: false, reason: 'weekend-open' });
    expect(calls).not.toContain('showInterstitial');
    // Não conta como mostrado: a próxima virada pode ter o seu anúncio.
    expect(shop().adLog.lastInterstitial).toBeNull();
    expect(shop().busy).toBeNull();

    // Anúncio com recompensa: o jogador pede a proposta a mais e, enquanto carrega, abre o fim de semana.
    open(rookie(42));
    expect(rewardedView('sponsorOffer').visible).toBe(true);
    const pendingBefore = game().career?.pendingEvents.length;
    const rewarded = shop().watchRewarded('sponsorOffer');
    await vi.waitFor(() => expect(calls).toContain('prepareRewardVideoAd'));
    game().startWeekend();
    release();
    // Ninguém assiste a um anúncio cuja recompensa já não pode ser entregue.
    expect(await rewarded).toEqual({ status: 'blocked', reason: 'weekend-open' });
    expect(calls).not.toContain('showRewardVideoAd');
    expect(game().career?.shop.adRewards.sponsorOffers ?? 0).toBe(0);
    expect(game().career?.pendingEvents.length).toBe(pendingBefore);

    // Retirar o consentimento durante o download também descarta o anúncio.
    open(rookie(42));
    const withdrawn = shop().watchRewarded('sponsorOffer');
    await vi.waitFor(() => expect(calls.filter((call) => call === 'prepareRewardVideoAd')).toHaveLength(2));
    shop().withdrawAdConsent();
    release();
    expect(await withdrawn).toEqual({ status: 'blocked', reason: 'no-consent' });
    expect(calls).not.toContain('showRewardVideoAd');

    // Com nada mudado no meio, o anúncio aparece e a recompensa sai, como sempre.
    shop().acceptAds();
    open(rookie(42));
    const unchanged = shop().watchRewarded('sponsorOffer');
    await vi.waitFor(() => expect(calls.filter((call) => call === 'prepareRewardVideoAd')).toHaveLength(3));
    release();
    expect(await unchanged).toEqual({ status: 'granted', kind: 'sponsorOffer', withAd: true });
    expect(calls.filter((call) => call === 'showRewardVideoAd')).toHaveLength(1);
  });

  it('o anúncio nunca pede rastreamento: nem ao preparar, nem ao mostrar, no iPhone', async () => {
    const calls: string[] = [];
    const named = (name: string) => calls.filter((call) => call === name).length;
    const plugin: NativeAdsApi = {
      initialize: async () => void calls.push('initialize'),
      requestConsentInfo: async () => {
        calls.push('requestConsentInfo');
        return {
          status: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['status'],
          canRequestAds: true,
          privacyOptionsRequirementStatus: 'NOT_REQUIRED' as Awaited<ReturnType<NativeAdsApi['requestConsentInfo']>>['privacyOptionsRequirementStatus'],
        };
      },
      trackingAuthorizationStatus: async () => {
        calls.push('trackingAuthorizationStatus');
        return { status: 'notDetermined' };
      },
      requestTrackingAuthorization: async () => void calls.push('requestTrackingAuthorization'),
      prepareRewardVideoAd: async (options) => {
        calls.push('prepareRewardVideoAd');
        return { adUnitId: options.adId };
      },
      showRewardVideoAd: async () => {
        calls.push('showRewardVideoAd');
        return { type: 'recompensa', amount: 1 };
      },
      prepareInterstitial: async (options) => {
        calls.push('prepareInterstitial');
        return { adUnitId: options.adId };
      },
      showInterstitial: async () => void calls.push('showInterstitial'),
    };
    const ratings = ['General', 'ParentalGuidance', 'Teen', 'MatureAudience'] as MaxAdContentRating[];
    const bridge = nativeAds({ plugin, ratings, platform: 'ios', units: AD_UNITS.test.ios, options: adRequestOptions() });
    setShopBridges({ ...sandboxBridges(), ads: () => bridge });

    // Antes do aceite, nada do serviço de anúncios é carregado.
    await start('ads');
    expect(calls).toEqual([]);
    shop().acceptAds();
    open(rookie());
    expect(await shop().watchRewarded('momentRetry')).toMatchObject({ status: 'granted', withAd: true });
    open(withSeason(rookie(), 3));
    expect(await shop().maybeShowInterstitial('season-start')).toEqual({ shown: true });
    expect(named('showRewardVideoAd')).toBe(1);
    expect(named('showInterstitial')).toBe(1);
    expect(named('requestTrackingAuthorization')).toBe(0);
    expect(named('trackingAuthorizationStatus')).toBe(0);
  });

  it('a recompensa não depende de notificações: nem a loja nem a política as importam', async () => {
    const root = join(__dirname, '..');
    for (const file of ['src/store/shopStore.ts', 'src/store/adPolicy.ts', 'src/store/adLog.ts']) {
      const source = readFileSync(join(root, file), 'utf8');
      expect(source, file).not.toMatch(/from '@\/(platform|ui)\/notifications/);
      expect(source, file).not.toMatch(/Notification/);
    }
    // E a recompensa sai sem nenhum pedido de permissão de aviso no caminho.
    await start('ads');
    shop().acceptAds();
    open(rookie());
    expect(await shop().watchRewarded('momentRetry')).toMatchObject({ status: 'granted' });
    expect(tokens()).toBe(1);
  });

  it('o painel de teste zera o consentimento pela store: o cartão volta antes do próximo anúncio', async () => {
    await start('ads');
    open(rookie());
    shop().acceptAds();
    expect(adDecision('momentRetry').allowed).toBe(true);
    shop().sandboxResetAdConsent();
    expect(shop().guardian.adConsent).toBe('unasked');
    // Gravado no aparelho pelo caminho de sempre: reabrir o jogo não traz o aceite de volta.
    expect(readGuardian().adConsent).toBe('unasked');
    expect(adDecision('momentRetry').reason).toBe('no-consent');
    expect(rewardedView('momentRetry')).toMatchObject({ visible: true, needsConsent: true });
    // A recusa também volta a "sem resposta"; repetir não muda nada.
    shop().declineAds();
    shop().sandboxResetAdConsent();
    const reset = shop().guardian;
    shop().sandboxResetAdConsent();
    expect(shop().guardian).toBe(reset);
    expect(reset.adConsent).toBe('unasked');
    // Nenhuma tela grava os responsáveis por conta própria: tudo passa pelas ações da store.
    const settings = readFileSync(join(__dirname, '..', 'src/ui/screens/settings/SandboxPanel.tsx'), 'utf8');
    expect(settings).not.toMatch(/writeGuardian|useShopStore\.setState/);
    expect(settings).toContain('sandboxResetAdConsent');
  });

  it('ninguém entrega uma recompensa sem o comprovante do anúncio, nem reaproveita um comprovante', async () => {
    await start('ads');
    shop().acceptAds();
    open(rookie());
    const forged: AdRewardTicket = { kind: 'momentRetry' };
    expect(game().grantMomentRetryToken(forged)).toBe(false);
    expect(game().notice).toContain('anúncio');
    expect(tokens()).toBe(0);

    // Guarda o comprovante que a loja emitiu e tenta usar de novo.
    const issued: AdRewardTicket[] = [];
    const original = game().grantMomentRetryToken;
    useGameStore.setState({
      grantMomentRetryToken: (ticket) => {
        issued.push(ticket);
        return original(ticket);
      },
    });
    expect(await shop().watchRewarded('momentRetry')).toMatchObject({ status: 'granted' });
    useGameStore.setState({ grantMomentRetryToken: original });
    expect(issued).toHaveLength(1);
    expect(tokens()).toBe(1);
    open({ ...game().career!, shop: { ...game().career!.shop, momentRetryTokens: 0 } });
    expect(game().grantMomentRetryToken(issued[0]!)).toBe(false);
    expect(tokens()).toBe(0);
  });
});

/* ---------------- Revisão de lance ---------------- */

const lapInput = (extra: Partial<PlayerRaceInput> = {}): PlayerRaceInput => ({ mode: 'balanced', pit: null, skipPlannedStop: false, auto: false, ...extra });

/** Uma carreira em que o lance da largada, deixado ao estilo do piloto, dá errado. */
function failedStartSeed(): number {
  for (let seed = 1; seed <= 300; seed++) {
    const career = atRace(rookie(seed));
    const race = createWeekendRace(career);
    if (!race.pendingMoment) continue;
    const next = stepRaceLap(race, buildRaceContext(career), lapInput({ moment: null }));
    if (next.moments.at(-1)?.success === false) return seed;
  }
  throw new Error('Nenhuma largada que dá errado em 300 sementes.');
}

describe('revisão de lance', () => {
  it('nunca sai sem anúncio, nem no premium: sem anúncio no build, não há ficha', async () => {
    await start('premium', 'shop');
    await buyOk(PREMIUM_PRODUCT_ID);
    open(rookie());
    expect(AD_REWARDS.PREMIUM_WITHOUT_AD.momentRetry).toBe(false);
    expect(rewardedView('momentRetry')).toMatchObject({ withoutAd: false, visible: false });
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'blocked', reason: 'flag-off' });
    expect(tokens()).toBe(0);
    // O premium dispensa o anúncio só nas recompensas de resultado certo.
    const allowed = { allowed: true, reason: null } as const;
    expect(rewardedViewOf('sponsorOffer', null, true, allowed, shop().guardian).withoutAd).toBe(true);
    expect(rewardedViewOf('recovery', null, true, allowed, shop().guardian).withoutAd).toBe(true);
    expect(rewardedViewOf('momentRetry', null, true, allowed, shop().guardian).withoutAd).toBe(false);
  });

  it('no premium com anúncios, a ficha também passa pelo anúncio', async () => {
    await start('premium', 'ads');
    await buyOk(PREMIUM_PRODUCT_ID);
    shop().acceptAds();
    open(rookie());
    adScreen.result = 'dismissed';
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'dismissed' });
    expect(tokens()).toBe(0);
    adScreen.result = 'earned';
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'granted', kind: 'momentRetry', withAd: true });
    expect(adScreen.shown).toEqual(['rewarded', 'rewarded']);
    expect(tokens()).toBe(1);
  });

  it('sem ficha, rever o lance não faz nada', async () => {
    const seed = failedStartSeed();
    open(atRace(rookie(seed)));
    game().beginRace();
    game().answerMoment(null);
    const race = game().liveRace;
    expect(race?.moments.at(-1)?.success).toBe(false);
    expect(momentRetryStatus(game())).toMatchObject({ allowed: false, reason: 'Sem ficha de revisão de lance.' });
    game().retryMoment();
    expect(game().liveRace).toBe(race);
    expect(game().notice).toBe('Sem ficha de revisão de lance.');
  });

  it('a ficha ganha com anúncio reabre o lance que deu errado, uma vez, e sobrevive a fechar o jogo', async () => {
    const seed = failedStartSeed();
    await start('ads');
    shop().acceptAds();
    open(rookie(seed));
    expect(await shop().watchRewarded('momentRetry')).toMatchObject({ status: 'granted' });
    open(atRace(game().career!));
    expect(tokens()).toBe(1);

    game().beginRace();
    const decision = game().liveRace?.pendingMoment;
    expect(decision).toBeTruthy();
    game().answerMoment(null);
    expect(game().liveRace?.moments.at(-1)?.success).toBe(false);
    expect(momentRetryStatus(game())).toMatchObject({ allowed: true, keepSteps: 0, retry: 1 });

    game().retryMoment();
    expect(tokens()).toBe(0);
    expect(game().pendingMomentRetry).toBe(1);
    expect(game().raceSteps).toEqual([]);
    expect(game().liveRace?.pendingMoment).toEqual(decision);
    expect(momentRetryStatus(game())).toBeNull();
    // A revisão em aberto vai para a corrida interrompida: recarregar não a perde nem a repete.
    expect(loadRaceResume(game().career!)?.pendingRetry).toBe(1);
    await game().refreshSlots();
    const saved = await loadCareer(game().storage, 'auto');
    expect(saved.career.shop.momentRetryTokens).toBe(0);

    useGameStore.setState({ liveRace: null, raceTimeline: null, pendingMomentRetry: null, raceResume: loadRaceResume(game().career!) });
    game().resumeRace(false);
    expect(game().pendingMomentRetry).toBe(1);
    expect(game().liveRace?.pendingMoment).toEqual(decision);

    game().answerMoment(null);
    expect(game().raceSteps).toHaveLength(1);
    expect(game().raceSteps[0]?.momentRetry).toBe(1);
    expect(game().pendingMomentRetry).toBeNull();
    // Um lance revisto por corrida, e a ficha já foi gasta.
    const after = momentRetryStatus(game());
    expect(after?.allowed ?? false).toBe(false);
  });
});

/* ---------------- Recompensas do premium sem anúncio ---------------- */

const SERIOUS_INJURY = { description: 'Fratura no punho', severity: 'serious', roundsRemaining: 3 } as const;
const injured = (career: CareerState): CareerState => ({
  ...career,
  drivers: career.drivers.map((driver) => (driver.id === career.playerDriverId ? { ...driver, injury: { ...SERIOUS_INJURY } } : driver)),
});

describe('recompensas que o premium recebe sem anúncio', () => {
  it('valem num build com o premium e sem anúncios: o cartão do premium promete, e nenhum anúncio aparece', async () => {
    await start('premium', 'shop');
    await buyOk(PREMIUM_PRODUCT_ID);
    // A proposta a mais: o botão aparece sem anúncio e entrega sem abrir tela de anúncio nenhuma.
    open(rookie(42));
    expect(rewardedView('sponsorOffer')).toMatchObject({ withoutAd: true, visible: true, needsConsent: false });
    expect(await shop().watchRewarded('sponsorOffer')).toEqual({ status: 'granted', kind: 'sponsorOffer', withAd: false });
    expect(game().career?.shop.adRewards.sponsorOffers).toBe(1);
    // A recuperação mais rápida da lesão, do mesmo jeito.
    open(injured(rookie(42)));
    expect(rewardedView('recovery')).toMatchObject({ withoutAd: true, visible: true });
    expect(await shop().watchRewarded('recovery')).toEqual({ status: 'granted', kind: 'recovery', withAd: false });
    expect(game().career?.drivers.find((driver) => driver.id === game().career?.playerDriverId)?.injury?.roundsRemaining).toBeLessThan(
      SERIOUS_INJURY.roundsRemaining,
    );
    // A revisão de lance continua só por anúncio: sem a flag `ads`, ela não existe.
    expect(rewardedView('momentRetry')).toMatchObject({ withoutAd: false, visible: false });
    expect(await shop().watchRewarded('momentRetry')).toEqual({ status: 'blocked', reason: 'flag-off' });
    expect(adScreen.shown).toEqual([]);
    expect(bridgeCalls.ads).toBe(0);
  });

  it('os cartões dessas recompensas aparecem num build com o premium e sem anúncios; a ficha de revisão, não', async () => {
    // Antes, os cartões (`BetweenRoundsRewards`, `RecoveryReward`) só existiam com a flag `ads`, e o
    // premium sem anúncios nunca via o botão que o cartão do premium promete.
    setFlags('premium', 'shop');
    expect(monetizationUi()).toMatchObject({ ads: false, rewards: true });
    setFlags('ads');
    expect(monetizationUi()).toMatchObject({ ads: true, rewards: true });
    setFlags('shop');
    expect(monetizationUi()).toMatchObject({ ads: false, rewards: false });
    const cards = readFileSync(join(__dirname, '../src/ui/rewards/RewardCards.tsx'), 'utf8');
    /** O corpo de um componente exportado, até a linha que fecha a função. */
    const body = (component: string) => cards.slice(cards.indexOf(`export function ${component}()`)).split('\n}\n')[0] ?? '';
    expect(body('BetweenRoundsRewards')).toMatch(/if \(!ui\.rewards\) return null;/);
    expect(body('RecoveryReward')).toMatch(/if \(!monetizationUi\(\)\.rewards\) return null;/);
    // A lembrança da ficha guardada e o cartão da ficha pedem anúncio: só com a flag `ads`.
    expect(body('HeldTokenLine')).toMatch(/if \(!monetizationUi\(\)\.ads\) return null;/);
    expect(cards).toMatch(/\{ads && (\(\s*)?<MomentRetryTokenCard /);
  });

  it('a flag do premium sem o direito comprado não dispensa nada: sem anúncios no build, nenhuma recompensa', async () => {
    await start('premium', 'shop');
    open(injured(rookie(42)));
    for (const kind of REWARDED_KINDS) {
      expect(rewardedView(kind).visible, kind).toBe(false);
      expect(await shop().watchRewarded(kind), kind).toEqual({ status: 'blocked', reason: 'flag-off' });
    }
    expect(game().career?.shop.adRewards).toMatchObject({ sponsorOffers: 0, recoveries: 0 });
  });

  it('sem fim de semana aberto: a recompensa do premium segue a regra do motor, só entre etapas', async () => {
    await start('premium', 'shop');
    await buyOk(PREMIUM_PRODUCT_ID);
    open(startWeekend(injured(rookie(42))));
    for (const kind of ['sponsorOffer', 'recovery'] as const) {
      expect(rewardedView(kind).visible, kind).toBe(false);
      expect((await shop().watchRewarded(kind)).status, kind).toBe('unavailable');
    }
  });
});

/* ---------------- Pacotes de dinheiro ---------------- */

describe('pacotes de dinheiro', () => {
  it('entram na carreira aberta, ficam gravados e param no limite de 3 por save', async () => {
    await start('shop');
    open(rookie());
    const before = game().career!;
    for (let i = 1; i <= CASH_PACKS.MAX_PER_SAVE; i++) {
      const result = await shop().buy('investimento');
      expect(result).toMatchObject({ status: 'purchased', applied: true });
    }
    expect(game().career!.shop.cashPacks).toHaveLength(CASH_PACKS.MAX_PER_SAVE);
    expect(game().career!.finance.cash).toBeGreaterThan(before.finance.cash);
    expect((await loadCareer(game().storage, 'auto')).career.shop.cashPacks).toHaveLength(CASH_PACKS.MAX_PER_SAVE);
    expect(pendingCashCredits(shop().entitlements)).toEqual([]);

    expect(purchaseCheck('investimento')).toMatchObject({ status: 'blocked', reason: 'limit' });
    expect(await shop().buy('patrocinador-da-familia')).toMatchObject({ status: 'blocked', reason: 'limit' });
    expect(sheet.shown).toHaveLength(CASH_PACKS.MAX_PER_SAVE);
  });

  it('não se compra em desafio, no desafio semanal nem sem carreira aberta', async () => {
    await start('shop', 'premium');
    expect(await shop().buy('investimento')).toMatchObject({ status: 'blocked', reason: 'no-career' });
    open(resolvePending(newCareer(7, { mode: challengeMode('sem-vermelho') })));
    expect(await shop().buy('investimento')).toMatchObject({ status: 'blocked', reason: 'mode' });
    const week = currentWeek();
    const weekly = resolvePending(
      createCareer(weeklyChallengeInput(week, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(week), NOW),
    );
    expect(weekly.gameMode.kind).toBe('weekly');
    open(weekly);
    expect(await shop().buy('investimento-grande')).toMatchObject({ status: 'blocked', reason: 'mode' });
    expect(sheet.shown).toEqual([]);
  });

  it('a compra fica no aparelho antes de entrar na carreira, e o crédito não aplicado não expira', async () => {
    await start('shop');
    open(rookie());
    // O jogador sai para o menu com a folha de compra aberta: a loja confirma sem carreira aberta.
    sheet.answer = () => {
      game().exitToMenu();
      return 'confirm';
    };
    const result = await shop().buy('investimento');
    expect(result).toMatchObject({ status: 'purchased', applied: false });
    const [credit] = pendingCashCredits(shop().entitlements);
    expect(credit?.packId).toBe('investimento');
    // Gravado no aparelho: um aparelho que reabre o jogo ainda tem o crédito.
    resetShopStore();
    await start('shop');
    expect(pendingCashCredits(shop().entitlements).map((pending) => pending.transactionId)).toEqual([credit?.transactionId]);

    open(rookie(8));
    expect(await shop().applyCashCredit(credit!.transactionId)).toBe(true);
    expect(game().career!.shop.cashPacks.map((pack) => pack.transactionId)).toEqual([credit?.transactionId]);
    expect(pendingCashCredits(shop().entitlements)).toEqual([]);
    // Aplicar de novo não credita duas vezes.
    expect(await shop().applyCashCredit(credit!.transactionId)).toBe(false);
    expect(game().career!.shop.cashPacks).toHaveLength(1);
  });
});

/* ---------------- Estornos e restauração ---------------- */

/** O save continua abrindo pelo schema e a carreira continua jogando uma etapa. */
function expectPlayable(career: CareerState): void {
  const reopened = importCareer(exportCareer(career, NOW));
  const next = playRound(resolvePending(reopened));
  expect(next.nextRoundIndex).toBe(reopened.nextRoundIndex + 1);
}

describe('estornos', () => {
  it('visual: o item sai do aparelho e o equipado volta ao padrão', async () => {
    await start('shop');
    open(rookie());
    const career = game().career;
    const transaction = await buyOk('capacete-mare');
    expect(shop().equip({ slot: 'helmet', item: 'capacete-mare' })).toBe(true);
    expect(playerLook().helmet).toMatchObject({ source: 'shop', item: { id: 'capacete-mare' } });

    expect(await shop().sandboxRefund(transaction)).toBe(true);
    expect(ownedItems(shop().entitlements)).not.toContain('capacete-mare');
    expect(shop().entitlements.loadout.helmet).toBeNull();
    expect(playerLook().helmet).toEqual({ source: 'achievement', cosmetic: game().progress.helmet });
    expect(game().career).toBe(career);
    expectPlayable(game().career!);
  });

  it('premium: o direito sai e o save continua abrindo e jogando, até o gravado num slot extra', async () => {
    await start('premium');
    const transaction = await buyOk(PREMIUM_PRODUCT_ID);
    game().beginBirth();
    await game().newCareer({ ...DEFAULT_INPUT, origin: 'business-parent' });
    await game().saveToSlot('slot4');

    expect(await shop().sandboxRefund(transaction)).toBe(true);
    expect(hasPremium()).toBe(false);
    expect(allowedBirthRerolls()).toBe(BIRTH.FREE_REROLLS);
    await game().saveToSlot('slot5');
    expect(game().notice).toContain('premium');
    // Carregar o slot extra continua valendo: a carreira premium segue jogável.
    game().exitToMenu();
    await game().loadSlot('slot4');
    expect(game().career?.birth?.origin).toBe('business-parent');
    expectPlayable(game().career!);
  });

  it('pacote: sai do caixa da carreira aberta, da gravada e de uma cópia exportada antes do estorno', async () => {
    await start('shop');
    open(rookie());
    const before = game().career!.finance.cash;
    const transaction = await buyOk('investimento-grande');
    const credited = game().career!;
    expect(credited.finance.cash).toBeGreaterThan(before);
    const oldCopy = exportCareer(credited, NOW);

    expect(await shop().sandboxRefund(transaction)).toBe(true);
    const refunded = game().career!;
    expect(refunded.finance.cash).toBe(before);
    expect(refunded.shop.cashPacks).toMatchObject([{ transactionId: transaction, refunded: true }]);
    expect((await loadCareer(game().storage, 'auto')).career.shop.cashPacks[0]?.refunded).toBe(true);
    expect(shop().entitlements.purchases.find((purchase) => purchase.transactionId === transaction)).toMatchObject({ status: 'refunded', settled: true });
    expectPlayable(refunded);

    // A cópia exportada antes do estorno também devolve, uma vez só.
    await game().importJson(oldCopy);
    expect(game().career!.finance.cash).toBe(before);
    expect(game().career!.shop.cashPacks[0]?.refunded).toBe(true);
    await game().importJson(exportCareer(game().career!, NOW));
    expect(game().career!.finance.cash).toBe(before);
    expectPlayable(game().career!);
    // O pacote estornado continua contando no limite do save.
    expect(game().career!.shop.cashPacks).toHaveLength(1);
  });

  it('o estorno não mexe na carreira com a corrida aberta: entra na abertura seguinte', async () => {
    await start('shop');
    open(rookie());
    const before = game().career!.finance.cash;
    const transaction = await buyOk('investimento');
    open(atRace(game().career!));
    game().beginRace();
    const racing = game().career;
    expect(await shop().sandboxRefund(transaction)).toBe(true);
    expect(game().career).toBe(racing);
    game().exitToMenu();
    await game().importJson(exportCareer(racing!, NOW));
    expect(game().career!.shop.cashPacks[0]?.refunded).toBe(true);
    expect(game().career!.finance.cash).toBeLessThan(racing!.finance.cash);
    expect(before).toBeLessThan(racing!.finance.cash);
  });
});

describe('restaurar compras', () => {
  it('devolve o premium e o visual a um aparelho que os esqueceu (o pacote de dinheiro não volta)', async () => {
    await start('premium', 'shop');
    open(rookie());
    await buyOk(PREMIUM_PRODUCT_ID);
    await buyOk('colecao-mare');
    await buyOk('investimento');
    game().exitToMenu();

    await shop().sandboxClearDevice();
    expect(hasPremium()).toBe(false);
    expect(ownedItems(shop().entitlements)).toEqual([]);
    const restored = await shop().restore();
    expect(restored.status).toBe('restored');
    if (restored.status === 'restored') expect(restored.products).toEqual([PREMIUM_PRODUCT_ID, 'colecao-mare']);
    expect(hasPremium()).toBe(true);
    expect(ownedItems(shop().entitlements)).toContain('capacete-mare');
    expect(pendingCashCredits(shop().entitlements)).toEqual([]);
    // Nenhuma folha de compra a mais: restaurar não cobra.
    expect(sheet.shown).toHaveLength(3);
  });
});

describe('compras do aparelho com uma leitura que falha', () => {
  /**
   * Um aparelho que já tem o premium e o crédito de um pacote ainda não aplicado (a loja não devolve
   * esse crédito em "Restaurar compras"), com um armazenamento cuja leitura das compras falha enquanto
   * `down` estiver ligado: com erro (disco, IndexedDB) ou sem achar o arquivo, que é como o aplicativo
   * vê um erro passageiro (`capacitorFiles().read` devolve null).
   */
  async function deviceWithCredit(failure: 'erro' | 'ausente') {
    const storage = new MemoryStorage();
    let saved = recordPurchase(emptyEntitlements(), { transactionId: 'loja-premium', productId: PREMIUM_PRODUCT_ID, at: NOW });
    saved = recordPurchase(saved, { transactionId: 'loja-credito', productId: 'investimento', at: NOW });
    await saveEntitlements(storage, saved);
    const control = { down: true };
    const read = storage.get.bind(storage);
    vi.spyOn(storage, 'get').mockImplementation((key) => {
      if (!control.down || !key.startsWith(ENTITLEMENTS_KEY)) return read(key);
      return failure === 'erro' ? Promise.reject(new Error('armazenamento ocupado')) : Promise.resolve(undefined);
    });
    useGameStore.setState({ storage });
    return { storage, control };
  }

  const keptEverything = async (storage: MemoryStorage) => {
    const stored = await loadEntitlements(storage);
    expect(ownsPremium(stored)).toBe(true);
    expect(pendingCashCredits(stored).map((credit) => credit.transactionId)).toEqual(['loja-credito']);
    expect(ownedItems(stored)).toContain('capacete-mare');
  };

  for (const failure of ['erro', 'ausente'] as const) {
    it(`leitura que falha uma vez (${failure}): a gravação seguinte junta o que estava guardado`, async () => {
      const { storage, control } = await deviceWithCredit(failure);
      await start('premium', 'shop');
      // A abertura não conseguiu ler: a lista em memória começa vazia, sem dar a leitura por feita.
      expect(shop().entitlements.purchases).toEqual([]);
      control.down = false;
      open(rookie());
      await buyOk('capacete-mare');

      await keptEverything(storage);
      expect(hasPremium()).toBe(true);
      expect(pendingCashCredits(shop().entitlements).map((credit) => credit.transactionId)).toEqual(['loja-credito']);
      // Restaurar compras não leva o crédito embora (o premium deste teste foi anotado direto no
      // aparelho, sem passar pela loja de teste: a restauração o tira, como deve).
      expect((await shop().restore()).status).toBe('restored');
      const restored = await loadEntitlements(storage);
      expect(pendingCashCredits(restored).map((credit) => credit.transactionId)).toEqual(['loja-credito']);
      expect(ownedItems(restored)).toContain('capacete-mare');
    });

    it(`leitura que falha a sessão inteira (${failure}): a cópia guarda o que havia e volta na abertura seguinte`, async () => {
      const { storage, control } = await deviceWithCredit(failure);
      await start('premium', 'shop');
      open(rookie());
      await buyOk('capacete-mare');
      control.down = false;
      // A principal foi regravada sem conseguir ler; a cópia ficou como estava.
      expect(pendingCashCredits(parseEntitlements(await storage.get(ENTITLEMENTS_KEY)))).toEqual([]);
      expect(pendingCashCredits(parseEntitlements(await storage.get(ENTITLEMENTS_BACKUP_KEY))).map((c) => c.transactionId)).toEqual(['loja-credito']);
      await keptEverything(storage);

      // O jogo fecha e abre de novo: nada se perdeu, e a primeira gravação deixa as duas chaves completas.
      resetShopStore();
      await start('premium', 'shop');
      expect(hasPremium()).toBe(true);
      expect(pendingCashCredits(shop().entitlements).map((credit) => credit.transactionId)).toEqual(['loja-credito']);
      await buyOk('capacete-brasa');
      expect(await storage.get(ENTITLEMENTS_BACKUP_KEY)).toEqual(await storage.get(ENTITLEMENTS_KEY));
      await keptEverything(storage);
    });
  }
});

describe('a compra só é concluída na loja depois de gravada no aparelho', () => {
  const receiptOf = async (storage: MemoryStorage, transactionId: string) =>
    (await sandboxReceipts(storage)).find((receipt) => receipt.transactionId === transactionId);

  it('gravada a compra, a loja de teste a dá como recebida', async () => {
    const storage = new MemoryStorage();
    useGameStore.setState({ storage });
    await start('premium', 'shop');
    open(rookie());
    const id = await buyOk('capacete-mare');
    expect(ownedItems(await loadEntitlements(storage))).toContain('capacete-mare');
    expect((await receiptOf(storage, id))?.delivered).toBe(true);
  });

  it('o jogo não consegue gravar: a compra não é concluída e chega uma vez só na abertura seguinte', async () => {
    const storage = new MemoryStorage();
    useGameStore.setState({ storage });
    const control = { down: true };
    const write = storage.setMany.bind(storage);
    vi.spyOn(storage, 'setMany').mockImplementation((entries) =>
      control.down && Object.keys(entries).some((key) => key.startsWith(ENTITLEMENTS_KEY)) ? Promise.reject(new Error('disco cheio')) : write(entries),
    );
    await start('premium', 'shop');
    open(rookie());
    const id = await buyOk('capacete-mare');
    // Vale nesta sessão, mas não foi gravado: a loja continua com a compra por concluir.
    expect(ownedItems(shop().entitlements)).toContain('capacete-mare');
    expect(ownedItems(await loadEntitlements(storage))).not.toContain('capacete-mare');
    expect((await receiptOf(storage, id))?.delivered).toBe(false);

    // O jogo fecha e abre de novo: a compra volta pela loja, é gravada e só então concluída.
    control.down = false;
    resetShopStore();
    await start('premium', 'shop');
    expect(ownedItems(shop().entitlements)).toContain('capacete-mare');
    const stored = await loadEntitlements(storage);
    expect(stored.purchases.filter((purchase) => purchase.transactionId === id)).toHaveLength(1);
    expect((await receiptOf(storage, id))?.delivered).toBe(true);
    // E não volta mais.
    expect((await shop().syncRefunds()).recovered).toEqual([]);
  });
});

/* ---------------- Desafio semanal ---------------- */

describe('pontuação do desafio semanal', () => {
  it('guarda a melhor pontuação de cada semana no aparelho; sem o ranking da loja, a da semana espera na fila', async () => {
    await start('premium');
    const week = currentWeek();
    await shop().recordWeeklyResult(week, 500);
    await shop().recordWeeklyResult(week, 300);
    expect(weeklyBest(shop().entitlements, week)).toBe(500);
    await shop().recordWeeklyResult(week, 800);
    expect(weeklyBest(shop().entitlements, week)).toBe(800);
    expect(shop().entitlements.weekly.pendingScores).toEqual([{ week, score: 800 }]);
    // A de uma semana que já acabou fica como recorde do aparelho, mas não vai mais ao ranking.
    await shop().recordWeeklyResult(week - 1, 900);
    expect(weeklyBest(shop().entitlements, week - 1)).toBe(900);
    expect(shop().entitlements.weekly.pendingScores).toEqual([{ week, score: 800 }]);
  });

  it('fechar o desafio semanal na tela manda a pontuação para o aparelho', async () => {
    await start('premium');
    const week = currentWeek();
    let career = resolvePending(
      createCareer(weeklyChallengeInput(week, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(week), NOW),
    );
    while (career.nextRoundIndex < career.calendar.length - 1) career = resolvePending(playRound(career));
    open(atRace(career));
    game().beginRace();
    game().simulateRestOfRace();
    game().completeWeekend();
    const mode = game().career?.gameMode;
    if (mode?.kind !== 'weekly' || mode.score === null) throw new Error(`O desafio semanal não fechou: ${JSON.stringify(mode)}`);
    expect(mode.status).toBe('finished');
    await vi.waitFor(() => expect(weeklyBest(shop().entitlements, week)).toBe(mode.score));
  });

  it('sem a flag do premium, nada é gravado', async () => {
    await start('shop');
    await shop().recordWeeklyResult(currentWeek(), 500);
    expect(weeklyBest(shop().entitlements, currentWeek())).toBeNull();
  });
});
