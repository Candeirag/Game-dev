/**
 * Store da loja (Fase 9): compras do aparelho, controle dos responsáveis, consentimento e anúncios.
 * Como a store do jogo, é uma camada fina: junta a persistência (`entitlements.ts`, `guardian.ts`), as
 * pontes de plataforma (`purchases.ts`, `ads.ts`, `ageSignal.ts`), a política de anúncios
 * (`adPolicy.ts`) e as regras do motor (`src/engine/shop`). Nenhuma regra de jogo mora aqui, e o
 * relógio só é lido aqui (`now()`): persistência e motor recebem a data por parâmetro.
 *
 * COMO AS TELAS USAM
 *
 * - Abertura: nada a fazer. `initStorage()` (store do jogo) chama `init()`, que lê as compras, os
 *   responsáveis, a faixa de idade e os preços, e acerta estornos. A raiz da interface só registra as
 *   folhas de teste (`connectSandboxPurchases`, `connectSandboxAds`, em `src/platform`).
 * - Premium: `usePremium()` (ou `hasPremium()` fora de componente). É a flag `premium` do build E o
 *   direito comprado: a flag sozinha não dá nada. `useAllowedBirthRerolls()` e `usePremium()` (slots a
 *   mais) saem daí. A store do jogo confere o mesmo direito em `newCareer` (origem, país, desafios),
 *   `rerollBirth` e `saveToSlot`; se o premium for estornado com um nascimento "a mais" no rascunho,
 *   `chooseBirthAttempt(n)` (store do jogo) volta para um dos sorteios grátis.
 * - Comprar: `usePurchaseCheck(id)` diz se o botão vale e por quê; `buy(id)` devolve o que falta
 *   (`needs-setup`: um responsável cria o PIN; `needs-pin`: abra o teclado e chame `buy(id, pin)`).
 *   Preço e nome: `useShopStore((s) => s.products[id])` (o que a loja devolve; no modo de teste, o
 *   preço de referência). O preço é dinheiro de verdade; quanto um pacote vale no jogo vem de
 *   `cashPackAmount` (motor). Os dois nunca na mesma frase sem dizer qual é qual.
 * - Pacote de dinheiro: só com uma carreira aberta, em modo de carreira e com vaga no limite do save.
 *   Um crédito comprado e ainda não aplicado aparece em `usePendingCashCredits()` e entra na carreira
 *   aberta com `applyCashCredit(id)`. Ele nunca expira.
 * - Restaurar compras: `restore()` (sem login, sem PIN). Estornos: `syncRefunds()` já roda na abertura
 *   e ao voltar ao aplicativo.
 * - Visual: `equip(...)` e `usePlayerLook()` (capacete, macacão, pinturas, comemoração, número).
 * - Anúncio com recompensa: `useRewarded(kind)` diz se o botão aparece e o que ele entrega;
 *   `watchRewarded(kind)` mostra o anúncio (ou pula, no premium, onde `AD_REWARDS` deixa) e só então
 *   entrega, com um comprovante que só esta store emite (a store do jogo recusa entregar sem ele).
 *   As recompensas que o premium recebe sem anúncio (`AD_REWARDS.PREMIUM_WITHOUT_AD`) são parte do
 *   premium: valem com a flag `premium` e o direito, mesmo num build sem a flag `ads`. As que pedem
 *   anúncio (a revisão de lance, sempre) só existem com a flag `ads`.
 *   `blocked` com `no-consent`: mostre o cartão de consentimento e chame de novo. Nenhum anúncio
 *   aparece com o fim de semana aberto: o botão da ficha de revisão fica entre uma etapa e outra.
 * - Rever o lance na corrida: `useMomentRetry()` diz se o botão vale (lance que deu errado, ficha
 *   guardada, limite da corrida) e `retryMoment()` (store do jogo) gasta a ficha e reabre a decisão;
 *   a resposta vai por `answerMoment`, como sempre.
 * - Anúncio entre temporadas: as telas não chamam nada (a store do jogo chama
 *   `maybeShowInterstitial` na virada). `useInterstitialNotice()` diz se o fechamento deve avisar que
 *   vem um anúncio.
 * - Responsáveis: `createPin`, `changePin`, `checkPin`, `setGuardianRules`, `requestPinReset`,
 *   `pinStatus`. Consentimento: `acceptAds`, `declineAds`, `withdrawAdConsent`. Denúncia: `reportAd`.
 * - Painel "Modo de teste": as ações `sandbox…` (só fazem algo com a loja simulada), inclusive
 *   `sandboxResetAdConsent`, que volta o consentimento dos anúncios para "sem resposta".
 *
 * As duas stores se conhecem: esta chama a do jogo para mexer na carreira (creditar, estornar,
 * entregar recompensa) e a do jogo chama esta nos pontos em que a carreira abre, vira a temporada ou
 * fecha o desafio semanal. Por isso nenhuma das duas toca na outra enquanto o módulo carrega: só
 * dentro de ações e funções.
 *
 * Com as três flags da monetização desligadas (o build normal), nada aqui lê o armazenamento, fala
 * com ponte nenhuma nem muda a carreira: o jogo fica exatamente como era.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { AD_REWARDS, BIRTH } from '@/config/balance';
import { isFeatureEnabled, type FeatureFlag } from '@/config/featureFlags';
import { PRODUCTS, PRODUCT_IDS, isProductId, isSandboxStore, type ProductId } from '@/config/store';
import type { CosmeticId } from '@/data/cosmetics';
import { shopItem, type CelebrationShopItem, type PaintedShopItem, type ShopItemId } from '@/data/shop';
import { CASH_PACK_IDS, type CareerState, type CashPackId } from '@/domain/schemas';
import * as engine from '@/engine';
import type { ExtraSponsorOffer, NewCareerInput } from '@/engine';
import { reportError } from '@/monitoring/crashReporting';
import {
  type DeviceEntitlements,
  type LoadoutChoice,
  type PendingCashCredit,
  cashRefundsFor,
  emptyEntitlements,
  equip as equipLoadout,
  markCashApplied,
  markRefunded,
  markScoresReported,
  markSettled,
  mergeEntitlements,
  ownedItems,
  ownedProducts,
  ownsPremium,
  pendingCashCredits,
  reconcileWithStore,
  recordPurchase,
  readDeviceEntitlements,
  recordWeeklyScore,
  saveEntitlements,
  weeklyBest,
} from '@/persistence/entitlements';
import {
  type AdsRule,
  type AgeBand,
  type GuardianState,
  type PinOutcome,
  type PinResetStatus,
  type PurchaseRule,
  adsGate,
  ageBandOf,
  changePin as changeGuardianPin,
  checkPin as checkGuardianPin,
  createPin as createGuardianPin,
  defaultGuardian,
  pinLockedUntil,
  pinReset,
  purchaseGate,
  readGuardian,
  requestPinReset as requestGuardianPinReset,
  resetAdConsent,
  setAdConsent,
  setGuardianRules as applyGuardianRules,
  writeGuardian,
} from '@/persistence/guardian';
import type { StorageAdapter } from '@/persistence/storage';
import { type AdsBridge, adsBridge } from '@/platform/ads';
import { type AgeSignal, type AgeSignalMode, readAgeSignal, setSandboxAgeSignal } from '@/platform/ageSignal';
import { connectedGameServices, reportScores, storePlatform } from '@/platform/gameServices';
import {
  type PurchasesBridge,
  type SandboxReceipt,
  type StoreProduct,
  purchasesBridge,
  resetSandboxStore,
  sandboxApprovePending,
  sandboxReceipts,
  sandboxRefund,
} from '@/platform/purchases';
import { type AdFormat, type AdLog, emptyAdLog, readAdLog, withAdReport, withInterstitialShown, writeAdLog } from './adLog';
import {
  type AdBlockReason,
  type AdContext,
  type AdDecision,
  type AdKind,
  type RewardedKind,
  adCareerFacts,
  canShowAd,
  interstitialExpectedNextSeason,
} from './adPolicy';
import { type GameStore, useGameStore } from './gameStore';

/* ---------------- Tipos que as telas recebem ---------------- */

/** O que está em andamento: uma compra, uma restauração ou um anúncio na tela. Só uma coisa de cada vez. */
export type ShopBusy = { kind: 'purchase'; productId: ProductId } | { kind: 'restore' } | { kind: 'ad'; ad: AdKind };

export type PurchaseBlock =
  | 'flag-off'
  | 'unknown-product'
  | 'busy'
  | 'owned'
  | 'guardian-blocked'
  | 'no-career'
  /** Desafio ou desafio semanal: o pacote de dinheiro não vale ali. */
  | 'mode'
  /** O save já recebeu os pacotes que cabem nele. */
  | 'limit'
  /** Há um crédito comprado e ainda não aplicado que ocuparia a vaga. */
  | 'pending-credit';

/** A compra pode seguir? `needs-setup`: um responsável precisa criar o PIN antes da primeira compra. */
export type PurchaseCheck =
  | { status: 'ok'; gate: 'free' | 'needs-pin' }
  | { status: 'needs-setup' }
  | { status: 'blocked'; reason: PurchaseBlock; message: string };

export type BuyResult =
  /** `applied`: o direito já vale; no pacote de dinheiro, o valor já entrou na carreira (falso = ficou como crédito). */
  | { status: 'purchased'; productId: ProductId; transactionId: string; applied: boolean }
  | { status: 'cancelled' }
  /** A loja aceitou o pedido e ainda não confirmou o pagamento: o item chega quando ela confirmar. */
  | { status: 'pending'; message: string }
  | { status: 'needs-pin' }
  | { status: 'needs-setup' }
  | { status: 'pin-wrong'; attemptsLeft: number }
  | { status: 'pin-locked'; lockedUntil: string | null }
  | { status: 'blocked'; reason: PurchaseBlock; message: string }
  | { status: 'failed'; message: string };

export type RestoreResult =
  /** Os produtos permanentes que valem neste aparelho depois da restauração. */
  | { status: 'restored'; products: ProductId[] }
  | { status: 'blocked'; reason: 'flag-off' | 'busy'; message: string }
  /** A loja não respondeu: nada mudou. */
  | { status: 'failed'; message: string };

/** O que `syncRefunds` encontrou: transações estornadas agora e compras concluídas fora do fluxo de compra. */
export interface SyncResult {
  refunded: string[];
  recovered: string[];
}

/** O que a recompensa entrega agora, como o motor mostra antes do resgate. */
export type RewardedOffer =
  | { kind: 'sponsorOffer'; offer: ExtraSponsorOffer }
  | { kind: 'recovery'; roundsNow: number; roundsAfter: number }
  /** A ficha de revisão de lance: quantas o piloto tem guardadas hoje. */
  | { kind: 'momentRetry'; tokens: number };

export interface RewardedView {
  /** null: a recompensa não cabe agora (limite da temporada, sem lesão, corrida aberta, modo…). */
  offer: RewardedOffer | null;
  /** O premium recebe esta recompensa sem assistir ao anúncio (`AD_REWARDS.PREMIUM_WITHOUT_AD`). */
  withoutAd: boolean;
  /** O anúncio pode aparecer agora? */
  ad: AdDecision;
  /**
   * O botão aparece: há o que receber e um caminho para receber. Sem anúncio (o premium, onde
   * `AD_REWARDS.PREMIUM_WITHOUT_AD` deixa, mesmo sem a flag `ads`), com anúncio ou aceitando os
   * anúncios (esses dois, só com a flag `ads`).
   */
  visible: boolean;
  /** Só falta aceitar os anúncios neste aparelho: mostre o cartão de consentimento antes. */
  needsConsent: boolean;
}

export type RewardedResult =
  | { status: 'granted'; kind: RewardedKind; withAd: boolean }
  /** O anúncio foi fechado antes da recompensa: nada é entregue. */
  | { status: 'dismissed' }
  /** Não havia anúncio para mostrar. */
  | { status: 'no-ad' }
  /** A recompensa não cabe agora. */
  | { status: 'unavailable'; message: string }
  | { status: 'blocked'; reason: AdBlockReason }
  | { status: 'busy' }
  | { status: 'failed'; message: string };

/** O que pode chamar o anúncio entre temporadas: a virada para uma temporada nova. */
export type InterstitialTrigger = 'season-start';
export type InterstitialResult = { shown: true } | { shown: false; reason: AdBlockReason | 'busy' | 'no-ad' };

/** A resposta a uma conferência de PIN, sem o estado guardado (ele já foi gravado). */
export interface PinAnswer {
  outcome: PinOutcome | 'invalid';
  attemptsLeft: number;
  lockedUntil: string | null;
}

/** O visual do piloto do jogador, já resolvido: itens de loja equipados e o capacete das conquistas. */
export interface PlayerLook {
  /** O capacete de loja equipado; sem ele, vale o capacete escolhido nas conquistas. */
  helmet: { source: 'shop'; item: PaintedShopItem } | { source: 'achievement'; cosmetic: CosmeticId };
  /** null nos demais: o padrão do jogo. */
  suit: PaintedShopItem | null;
  kartLivery: PaintedShopItem | null;
  carLivery: PaintedShopItem | null;
  celebration: CelebrationShopItem | null;
  /** O número escolhido para o carro (com o item "Número à escolha"). */
  number: number | null;
}

/** As pontes de plataforma. Os testes trocam por falsas com `setShopBridges`. */
export interface ShopBridges {
  purchases(storage: StorageAdapter): PurchasesBridge;
  ads(): AdsBridge;
  ageSignal(mode: AgeSignalMode): Promise<AgeSignal>;
}

export interface ShopStore {
  /** `init` terminou (com a monetização desligada, termina na hora). */
  ready: boolean;
  /** Compras do aparelho: fora dos saves, valem para todas as carreiras. */
  entitlements: DeviceEntitlements;
  /** Controle dos responsáveis e consentimento de anúncios. */
  guardian: GuardianState;
  /** Faixa de idade que a loja informou; 'unknown' sem sinal (é tratada como a de quem precisa de um responsável). */
  ageBand: AgeBand;
  /** Nome e preço de cada produto, como a loja devolve. Vazio enquanto ela não responder. */
  products: Partial<Record<ProductId, StoreProduct>>;
  busy: ShopBusy | null;
  /** Anotação dos anúncios: o último entre temporadas e as denúncias. */
  adLog: AdLog;
  /**
   * Quantas viradas de temporada de verdade pediram o anúncio entre temporadas desde que o jogo abriu
   * (só cresce). O cartão de consentimento (`AdHost`) assina este número: a pergunta sai da virada, e
   * não de abrir um save da mesma carreira um ano à frente, que também troca a temporada.
   */
  seasonStartChecks: number;

  /** Lê tudo o que é do aparelho e acerta estornos. A store do jogo chama depois de escolher o armazenamento. */
  init(): Promise<void>;
  /** Pede de novo nomes e preços à loja. */
  refreshProducts(): Promise<void>;
  /**
   * Compra um produto. A ordem não muda: flag do build → modo da carreira (pacote de dinheiro) →
   * responsáveis (PIN) → loja → registro nas compras do aparelho → entrega.
   */
  buy(productId: string, pin?: string): Promise<BuyResult>;
  /** "Restaurar compras": o que a conta da loja tem de permanente (premium e visual) volta a valer aqui. */
  restore(): Promise<RestoreResult>;
  /** Pergunta à loja o que foi estornado e o que ficou por entregar, e acerta o aparelho e a carreira aberta. */
  syncRefunds(): Promise<SyncResult>;
  /** Põe na carreira aberta um pacote de dinheiro comprado e ainda não aplicado. Verdadeiro se entrou (e o save foi gravado). */
  applyCashCredit(transactionId: string): Promise<boolean>;
  /** Equipa um item comprado, escolhe o número ou volta ao padrão. Falso se a escolha não vale. */
  equip(choice: LoadoutChoice): boolean;
  /** Anúncio com recompensa, pedido pelo jogador: confere, mostra e só então entrega. */
  watchRewarded(kind: RewardedKind): Promise<RewardedResult>;
  /** Anúncio entre temporadas: aparece se a política deixar. Quem chama é a store do jogo. */
  maybeShowInterstitial(trigger: InterstitialTrigger): Promise<InterstitialResult>;

  /* Responsáveis */
  createPin(pin: string): 'created' | 'invalid' | 'exists';
  changePin(currentPin: string, newPin: string): PinAnswer;
  /** Confere o PIN (errar conta para o bloqueio). */
  checkPin(pin: string): PinAnswer;
  /** Muda as compras (pedir PIN, liberar, bloquear) e os anúncios (permitir, bloquear), com o PIN. */
  setGuardianRules(pin: string, rules: { purchases?: PurchaseRule; ads?: AdsRule }): PinAnswer;
  /** "Esqueci o PIN": abre o prazo de espera. Não libera nada. */
  requestPinReset(): PinResetStatus;
  /** Como está o PIN agora: se existe, se está bloqueado e como anda o "Esqueci o PIN". */
  pinStatus(): { hasPin: boolean; lockedUntil: string | null; reset: PinResetStatus };
  /** Lê de novo a faixa de idade. `ask` pode abrir a tela do sistema: só por um toque do jogador. */
  refreshAgeBand(mode?: AgeSignalMode): Promise<AgeBand>;

  /* Consentimento de anúncios: um toque, sem PIN */
  acceptAds(): void;
  declineAds(): void;
  /** Retira o consentimento dado. O mesmo que recusar: nenhum anúncio aparece mais. */
  withdrawAdConsent(): void;
  /** "Denunciar anúncio": registra no aparelho. A tela mostra o contato de `SUPPORT`. */
  reportAd(format: AdFormat): void;

  /* Chamadas pela store do jogo */
  /** Estornos de pacote de dinheiro que esta carreira ainda tem de devolver (ids de transação). */
  cashRefundsFor(careerId: string): Promise<string[]>;
  /** Os estornos destas transações já saíram do caixa de uma carreira gravada. */
  markRefundsSettled(transactionIds: readonly string[]): Promise<void>;
  /** A pontuação de um desafio semanal encerrado: guarda a melhor da semana e manda ao ranking da loja. */
  recordWeeklyResult(week: number, score: number): Promise<void>;

  /* Painel "Modo de teste" (só com a loja simulada) */
  sandboxReceipts(): Promise<SandboxReceipt[]>;
  /** Simula o estorno de uma compra pela loja e já acerta o aparelho e a carreira. */
  sandboxRefund(transactionId: string): Promise<boolean>;
  /** Aprova um pagamento que ficou pendente; a compra chega como chegaria da loja. */
  sandboxApprovePending(transactionId: string): Promise<boolean>;
  /** Escolhe a faixa de idade que a loja simulada informa. */
  sandboxSetAgeSignal(signal: AgeSignal): Promise<void>;
  /** Esquece as compras deste aparelho (a conta da loja simulada continua: "Restaurar compras" as traz de volta). */
  sandboxClearDevice(): Promise<void>;
  /** Esvazia a conta da loja simulada, como trocar de conta na loja. */
  sandboxResetAccount(): Promise<void>;
  /**
   * Volta o consentimento dos anúncios para "sem resposta", para ver de novo o cartão do primeiro
   * anúncio. Só com a loja simulada: o jogo de verdade nunca apaga uma resposta (quem respondeu muda
   * em Privacidade e anúncios, com `acceptAds` ou `withdrawAdConsent`).
   */
  sandboxResetAdConsent(): void;
}

/* ---------------- Relógio, flags e pontes ---------------- */

/** O relógio da loja. Só a store o lê; persistência e motor recebem a data pronta. */
const now = () => new Date().toISOString();

/** A semana do desafio semanal de agora (o motor só faz a conta; quem sabe que horas são é a store). */
export function currentWeek(): number {
  return engine.weekIndex(Date.now());
}

/** Alguma parte da monetização existe neste build? Sem nenhuma, a loja não lê nem grava nada. */
function monetizationOn(): boolean {
  return isFeatureEnabled('premium') || isFeatureEnabled('shop') || isFeatureEnabled('ads');
}

/** A flag do build que cada produto pede: o premium, a dele; visual e pacotes de dinheiro, a da loja. */
function productFlag(productId: ProductId): FeatureFlag {
  return PRODUCTS[productId].grant.kind === 'premium' ? 'premium' : 'shop';
}

const defaultBridges: ShopBridges = {
  purchases: (storage) => purchasesBridge(storage),
  ads: () => adsBridge(),
  ageSignal: (mode) => readAgeSignal(mode),
};

let bridgeOverrides: Partial<ShopBridges> = {};

/** Só para os testes: troca as pontes de plataforma por falsas (`null` volta às de verdade). */
export function setShopBridges(overrides: Partial<ShopBridges> | null): void {
  bridgeOverrides = overrides ?? {};
}

const bridges = (): ShopBridges => ({ ...defaultBridges, ...bridgeOverrides });

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const blocked = (reason: PurchaseBlock, message: string): { status: 'blocked'; reason: PurchaseBlock; message: string } => ({
  status: 'blocked',
  reason,
  message,
});

const PURCHASE_TEXT = {
  flagOff: 'Este produto não está à venda nesta versão do jogo.',
  unknown: 'Este produto não existe na loja.',
  busy: 'Há outra compra ou um anúncio em andamento.',
  owned: 'Este item já vale neste aparelho.',
  guardian: 'As compras estão bloqueadas pelos responsáveis.',
  noCareer: 'O investimento entra em uma carreira: abra a carreira que vai receber antes de comprar.',
  pendingCredit: 'Há um investimento comprado e ainda não aplicado. Aplique-o nesta carreira antes de comprar outro.',
  pending: 'A loja ainda não confirmou o pagamento. O item chega assim que ela confirmar; nada se perde.',
  restoreFailed: 'A loja não respondeu. Nada mudou: tente de novo com a internet ligada.',
} as const;

/* ---------------- Regras puras ---------------- */

/**
 * O que desta criação de carreira pede o premium, em palavras (null: nada). O motor só confere a
 * forma; o direito é conferido aqui, logo antes de a carreira nascer.
 */
export function premiumRequirement(input: Pick<NewCareerInput, 'origin' | 'nationality' | 'mode'>, birthAttempt: number): string | null {
  if ((input.mode?.kind ?? 'career') !== 'career') return 'Os desafios e o desafio semanal fazem parte do premium Dinastia.';
  if ((input.origin ?? 'humble') !== 'humble') return 'Escolher a origem da família faz parte do premium Dinastia.';
  // No jogo grátis a carreira nasce no Brasil; o país de nascimento é uma das escolhas do premium.
  if (input.nationality !== 'BR') return 'Nascer em outro país faz parte do premium Dinastia.';
  if (birthAttempt > BIRTH.FREE_REROLLS) return 'Este nascimento é de um dos sorteios a mais do premium Dinastia.';
  return null;
}

/**
 * A compra deste produto pode seguir, com este estado? Pura: a store e os testes passam os fatos.
 * A ordem é a da compra: flag → o que já se tem → modo da carreira → responsáveis.
 */
export function checkPurchase(
  productId: string,
  facts: {
    flagOn: (flag: FeatureFlag) => boolean;
    entitlements: DeviceEntitlements;
    guardian: GuardianState;
    ageBand: AgeBand;
    career: CareerState | null;
  },
): PurchaseCheck {
  if (!isProductId(productId)) return blocked('unknown-product', PURCHASE_TEXT.unknown);
  if (!facts.flagOn(productFlag(productId))) return blocked('flag-off', PURCHASE_TEXT.flagOff);
  const { grant, type } = PRODUCTS[productId];
  if (type === 'non-consumable' && ownedProducts(facts.entitlements).includes(productId)) return blocked('owned', PURCHASE_TEXT.owned);
  if (grant.kind === 'cash-pack') {
    if (!facts.career) return blocked('no-career', PURCHASE_TEXT.noCareer);
    const availability = engine.cashPackAvailability(facts.career);
    if (!availability.allowed) {
      return blocked(
        facts.career.gameMode.kind === 'career' ? 'limit' : 'mode',
        availability.reason ?? 'Esta carreira não pode receber um pacote de dinheiro.',
      );
    }
    // Um crédito já comprado ocupa a vaga dele: comprar outro por cima deixaria um dos dois sem carreira para entrar.
    if (availability.left - pendingCashCredits(facts.entitlements).length <= 0) return blocked('pending-credit', PURCHASE_TEXT.pendingCredit);
  }
  const gate = purchaseGate(facts.guardian, facts.ageBand);
  if (gate === 'blocked') return blocked('guardian-blocked', PURCHASE_TEXT.guardian);
  if (gate === 'needs-setup') return { status: 'needs-setup' };
  return { status: 'ok', gate };
}

/** O visual do jogador a partir do que está equipado e do capacete das conquistas. Pura. */
export function lookOf(loadout: DeviceEntitlements['loadout'], achievementHelmet: CosmeticId): PlayerLook {
  const painted = (id: string | null, kind: PaintedShopItem['kind']): PaintedShopItem | null => {
    const item = id ? shopItem(id) : null;
    return item && item.kind === kind ? item : null;
  };
  const celebration = loadout.celebration ? shopItem(loadout.celebration) : null;
  const helmet = painted(loadout.helmet, 'helmet');
  return {
    helmet: helmet ? { source: 'shop', item: helmet } : { source: 'achievement', cosmetic: achievementHelmet },
    suit: painted(loadout.suit, 'suit'),
    kartLivery: painted(loadout.kartLivery, 'livery'),
    carLivery: painted(loadout.carLivery, 'livery'),
    celebration: celebration?.kind === 'celebration' ? celebration : null,
    number: loadout.number,
  };
}

/** O que a recompensa entrega agora nesta carreira, ou null. `raceOpen`: há corrida ao vivo ou a retomar. */
export function rewardedOfferOf(kind: RewardedKind, career: CareerState | null, raceOpen: boolean): RewardedOffer | null {
  if (!career) return null;
  if (kind === 'sponsorOffer') {
    const offer = engine.extraSponsorOfferPreview(career);
    return offer ? { kind, offer } : null;
  }
  if (kind === 'recovery') {
    const preview = engine.fasterRecoveryPreview(career);
    return preview ? { kind, ...preview } : null;
  }
  // A ficha é pedida antes da corrida, nunca durante: o motor não vê a corrida aberta, a store vê.
  const availability = engine.momentRetryTokenAvailability(career);
  return availability.allowed && !raceOpen ? { kind, tokens: availability.tokens } : null;
}

/** Junta a oferta, o premium e a política num retrato para o botão da recompensa. Pura. */
export function rewardedViewOf(kind: RewardedKind, offer: RewardedOffer | null, premium: boolean, ad: AdDecision, guardian: GuardianState): RewardedView {
  const withoutAd = premium && AD_REWARDS.PREMIUM_WITHOUT_AD[kind];
  // Quem ainda não respondeu ao cartão de consentimento vê o botão: o cartão vem antes do primeiro
  // anúncio. Quem recusou não vê (pode voltar atrás em "Privacidade e anúncios").
  const needsConsent = !withoutAd && ad.reason === 'no-consent' && guardian.adConsent === 'unasked';
  // Sem a flag `ads` não há anúncio, e some a recompensa que depende dele. A que o premium recebe sem
  // anúncio continua: ela é parte do premium (o cartão do premium a promete, `PREMIUM_INFO`), e um
  // build com o premium e sem anúncios tem de cumprir a promessa.
  const adsOn = ad.reason !== 'flag-off';
  return { offer, withoutAd, ad, needsConsent, visible: offer !== null && (withoutAd || (adsOn && (ad.allowed || needsConsent))) };
}

/** A mesma recompensa? As prévias são dados simples, montados sempre do mesmo jeito pelo motor. */
export function sameOffer(a: RewardedOffer | null, b: RewardedOffer | null): boolean {
  return a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b);
}

const REWARD_TEXT = {
  unavailable: 'Esta recompensa não está disponível agora.',
  changed: 'A recompensa mudou enquanto o anúncio carregava. O anúncio não apareceu e nada foi perdido.',
} as const;

/* ---------------- Comprovante de recompensa ---------------- */

/**
 * Comprovante de uma recompensa de anúncio. Só esta store emite um, logo depois do evento de
 * recompensa do anúncio (ou, no premium, onde `AD_REWARDS.PREMIUM_WITHOUT_AD` dispensa o anúncio), e a
 * store do jogo só entrega a recompensa contra ele, uma vez. Assim nenhuma tela entrega uma recompensa
 * pulando o anúncio, e a revisão de lance nunca sai sem anúncio, nem no premium (regra 1 da Fase 9).
 */
export interface AdRewardTicket {
  readonly kind: RewardedKind;
}

const issuedTickets = new WeakSet<AdRewardTicket>();

function issueTicket(kind: RewardedKind): AdRewardTicket {
  const ticket: AdRewardTicket = Object.freeze({ kind });
  issuedTickets.add(ticket);
  return ticket;
}

/** A store do jogo confere e gasta o comprovante antes de entregar. Falso: não foi emitido aqui, é de outra recompensa ou já foi usado. */
export function redeemAdRewardTicket(ticket: AdRewardTicket | undefined, kind: RewardedKind): boolean {
  if (!ticket || ticket.kind !== kind || !issuedTickets.has(ticket)) return false;
  issuedTickets.delete(ticket);
  return true;
}

/* ---------------- A store ---------------- */

/** De que armazenamento as compras em memória foram lidas (a store do jogo pode trocar o dela na abertura). */
let loadedFrom: StorageAdapter | null = null;
let loading: Promise<void> = Promise.resolve();
/**
 * As compras em memória contêm tudo o que está gravado? Só depois de uma leitura boa (ou de começar do
 * zero no painel de teste). Enquanto for falso, a store lê de novo antes de cada ação e de cada
 * gravação e junta o gravado à memória (`mergeEntitlements`): uma falha passageira de leitura nunca
 * vira uma lista vazia gravada por cima da verdadeira, com o crédito de um pacote pago dentro.
 */
let trusted = false;

export const useShopStore = create<ShopStore>((set, get) => {
  const game = () => useGameStore.getState();
  const storage = () => game().storage;

  /**
   * Lê as compras do aparelho, uma vez por armazenamento, e de novo enquanto a leitura não tiver dado
   * certo. Toda ação que mexe nelas espera por isto.
   */
  function ensureLoaded(): Promise<void> {
    if (!monetizationOn()) return Promise.resolve();
    const target = storage();
    if (loadedFrom !== target) {
      loadedFrom = target;
      trusted = false;
      loading = readDeviceEntitlements(target).then((read) => {
        if (loadedFrom !== target) return;
        set({ entitlements: read.entitlements });
        trusted = read.status === 'ok';
      });
    } else if (!trusted) {
      // A última leitura não deu certo (erro do armazenamento, ou nada legível, o que no aplicativo
      // também pode ser um erro passageiro): tenta de novo em vez de dar a lista por lida.
      loading = loading.then(() => absorbStored(target));
    }
    return loading;
  }

  /** Lê de novo e junta à memória o que estiver gravado. Só enquanto a memória não for de confiança. */
  async function absorbStored(target: StorageAdapter): Promise<void> {
    if (trusted || loadedFrom !== target) return;
    const read = await readDeviceEntitlements(target);
    // Começar do zero (painel de teste) ou outro armazenamento durante a leitura: nada a juntar.
    if (trusted || loadedFrom !== target) return;
    // O que deu para ler entra mesmo numa leitura pela metade (uma das chaves com erro): juntar só
    // acrescenta. A memória só passa a valer como completa quando as duas chaves foram lidas.
    const merged = mergeEntitlements(read.entitlements, get().entitlements);
    if (merged !== get().entitlements) set({ entitlements: merged });
    trusted = read.status === 'ok';
  }

  /** As gravações das compras, em fila: uma de cada vez, na ordem em que foram pedidas. */
  let saveQueue: Promise<void> = Promise.resolve();
  /** A última gravação da fila deu certo? É o que libera concluir uma compra na loja (`finish`). */
  let lastSaveOk = true;

  /**
   * Passa a valer e grava, se mudou (as funções de `entitlements.ts` devolvem o mesmo objeto quando
   * nada muda). Falhar na gravação não desfaz o que a loja já confirmou: a compra continua valendo
   * nesta sessão e o erro vai para o relatório.
   *
   * Sem uma leitura boa, lê de novo e junta o gravado antes de gravar; e grava a memória mais recente
   * (que já tem a junção), nunca uma versão de antes dela. Se nem assim der para ler, grava só a chave
   * principal, e a cópia guarda o que havia. `replace` (só o painel de teste) começa do zero de
   * propósito: não junta nada e passa a valer como leitura boa.
   *
   * Responde se a memória ficou gravada (sem mudança, se a última gravação da fila deu certo).
   */
  function commit(next: DeviceEntitlements, options: { replace?: boolean } = {}): Promise<boolean> {
    if (next === get().entitlements) return saveQueue.then(() => lastSaveOk);
    set({ entitlements: next });
    if (options.replace) trusted = true;
    const target = storage();
    saveQueue = saveQueue
      .then(async () => {
        // A primeira leitura (ou uma nova tentativa) ainda em curso termina antes: a junção parte dela.
        await loading;
        await absorbStored(target);
        const current = loadedFrom === target ? get().entitlements : next;
        await saveEntitlements(target, current, { backup: trusted });
        lastSaveOk = true;
      })
      .catch((error: unknown) => {
        lastSaveOk = false;
        reportError(error, { source: 'compras do aparelho' });
      });
    return saveQueue.then(() => lastSaveOk);
  }

  /**
   * Conclui na loja as compras já gravadas no aparelho. Sem a gravação, não conclui: a compra volta em
   * `recovered` na próxima abertura e o registro por id impede a entrega dupla.
   */
  async function finishSaved(bridge: PurchasesBridge, saved: boolean, transactionIds: readonly string[]): Promise<void> {
    if (!saved || transactionIds.length === 0) return;
    await bridge.finish?.(transactionIds).catch((error: unknown) => reportError(error, { source: 'conclusão da compra' }));
  }

  function putGuardian(next: GuardianState): void {
    if (next === get().guardian) return;
    set({ guardian: next });
    writeGuardian(next);
  }

  function putAdLog(next: AdLog): void {
    set({ adLog: next });
    writeAdLog(next);
  }

  const answerOf = (result: { outcome: PinOutcome | 'invalid'; attemptsLeft: number; lockedUntil: string | null }): PinAnswer => ({
    outcome: result.outcome,
    attemptsLeft: result.attemptsLeft,
    lockedUntil: result.lockedUntil,
  });

  /** As compras concluídas pela loja fora do fluxo de compra (pagamento aprovado depois, jogo fechado no meio). */
  async function deliverRecovered(bridge: PurchasesBridge): Promise<string[]> {
    const recovered = (await bridge.recovered?.().catch(() => [])) ?? [];
    let next = get().entitlements;
    const fresh: string[] = [];
    for (const purchase of recovered) {
      const added = recordPurchase(next, { ...purchase, at: now() });
      if (added !== next) fresh.push(purchase.transactionId);
      next = added;
    }
    // Também as que já estavam registradas: gravadas, podem ser concluídas.
    await finishSaved(
      bridge,
      await commit(next),
      recovered.map((purchase) => purchase.transactionId),
    );
    return fresh;
  }

  /** Manda ao ranking da loja as pontuações que esperam na fila (com a flag e o plugin; senão, ficam). */
  async function flushScores(): Promise<void> {
    const pending = get().entitlements.weekly.pendingScores;
    if (pending.length === 0) return;
    const settled = await reportScores(pending, {
      enabled: isFeatureEnabled('storeAchievements'),
      platform: storePlatform(),
      bridge: connectedGameServices(),
      week: currentWeek(),
    });
    await commit(markScoresReported(get().entitlements, settled));
  }

  /** Ao voltar ao aplicativo, a loja é consultada de novo (um estorno pode ter acontecido lá fora). */
  let listening = false;
  function listenForReturn(): void {
    if (listening || typeof document === 'undefined') return;
    listening = true;
    document.addEventListener('visibilitychange', () => {
      // Um anúncio ou a folha de compra do sistema também escondem e mostram o jogo: não é "voltar".
      // E nada da loja acontece com a corrida aberta.
      if (document.visibilityState !== 'visible' || get().busy || game().liveRace) return;
      void get().syncRefunds();
    });
  }

  return {
    ready: false,
    entitlements: emptyEntitlements(),
    guardian: readGuardian(),
    ageBand: 'unknown',
    products: {},
    busy: null,
    adLog: readAdLog(),
    seasonStartChecks: 0,

    async init() {
      if (!monetizationOn()) {
        set({ ready: true });
        return;
      }
      try {
        // As anotações do aparelho podem ter sido restauradas depois de o módulo carregar.
        set({ guardian: readGuardian(), adLog: readAdLog() });
        await ensureLoaded();
        await get().refreshAgeBand('silent');
        await Promise.all([get().refreshProducts(), get().syncRefunds()]);
        await flushScores();
        // O serviço de anúncios só é preparado depois do aceite: sem consentimento, nada dele é carregado.
        if (isFeatureEnabled('ads') && adsGate(get().guardian) === 'allowed') void bridges().ads().prepare();
        listenForReturn();
      } catch (error) {
        // A loja nunca impede o jogo de abrir.
        reportError(error, { source: 'abertura da loja' });
      } finally {
        set({ ready: true });
      }
    },

    async refreshProducts() {
      if (!isFeatureEnabled('premium') && !isFeatureEnabled('shop')) return;
      const list = await bridges()
        .purchases(storage())
        .products(PRODUCT_IDS)
        .catch(() => []);
      if (list.length === 0) return;
      const products: Partial<Record<ProductId, StoreProduct>> = {};
      for (const entry of list) if (isProductId(entry.productId)) products[entry.productId] = entry;
      set({ products });
    },

    async buy(productId, pin) {
      if (get().busy) return blocked('busy', PURCHASE_TEXT.busy);
      await ensureLoaded();
      const check = checkPurchase(productId, {
        flagOn: isFeatureEnabled,
        entitlements: get().entitlements,
        guardian: get().guardian,
        ageBand: get().ageBand,
        career: game().career,
      });
      if (check.status !== 'ok' || !isProductId(productId)) return check.status === 'ok' ? blocked('unknown-product', PURCHASE_TEXT.unknown) : check;
      if (check.gate === 'needs-pin') {
        if (pin === undefined) return { status: 'needs-pin' };
        const checked = checkGuardianPin(get().guardian, pin, now());
        // Grava também quando o PIN está errado: é o que conta as tentativas.
        putGuardian(checked.state);
        if (checked.outcome === 'locked') return { status: 'pin-locked', lockedUntil: checked.lockedUntil };
        if (checked.outcome !== 'ok') return { status: 'pin-wrong', attemptsLeft: checked.attemptsLeft };
      }

      // A conferência acima esperou as compras do aparelho: outra compra pode ter começado nesse meio-tempo.
      if (get().busy) return blocked('busy', PURCHASE_TEXT.busy);
      const careerId = game().career?.id ?? null;
      set({ busy: { kind: 'purchase', productId } });
      try {
        const bridge = bridges().purchases(storage());
        const outcome = await bridge.purchase(productId).catch((error: unknown) => ({ status: 'failed' as const, message: errorMessage(error) }));
        if (outcome.status === 'cancelled') return { status: 'cancelled' };
        if (outcome.status === 'pending') return { status: 'pending', message: PURCHASE_TEXT.pending };
        if (outcome.status === 'failed') return { status: 'failed', message: outcome.message };

        // A loja confirmou: a compra fica registrada no aparelho ANTES de qualquer entrega, e só
        // gravada ela é concluída na loja.
        const { transactionId } = outcome;
        await finishSaved(bridge, await commit(recordPurchase(get().entitlements, { transactionId, productId, at: now() })), [transactionId]);
        if (PRODUCTS[productId].grant.kind !== 'cash-pack') return { status: 'purchased', productId, transactionId, applied: true };
        // O pacote entra na carreira para a qual o valor foi mostrado; se ela não está mais aberta, fica como crédito.
        const applied = game().career?.id === careerId ? await get().applyCashCredit(transactionId) : false;
        return { status: 'purchased', productId, transactionId, applied };
      } finally {
        set({ busy: null });
      }
    },

    async restore() {
      if (!isFeatureEnabled('premium') && !isFeatureEnabled('shop')) return { status: 'blocked', reason: 'flag-off', message: PURCHASE_TEXT.flagOff };
      if (get().busy) return { status: 'blocked', reason: 'busy', message: PURCHASE_TEXT.busy };
      await ensureLoaded();
      set({ busy: { kind: 'restore' } });
      try {
        const bridge = bridges().purchases(storage());
        let restored: Awaited<ReturnType<PurchasesBridge['restore']>>;
        try {
          restored = await bridge.restore();
        } catch {
          // Sem resposta da loja não se conclui nada: uma lista vazia tiraria o premium de quem está sem rede.
          return { status: 'failed', message: PURCHASE_TEXT.restoreFailed };
        }
        await commit(reconcileWithStore(get().entitlements, restored, now()));
        await deliverRecovered(bridge);
        return { status: 'restored', products: ownedProducts(get().entitlements) };
      } finally {
        set({ busy: null });
      }
    },

    async syncRefunds() {
      if (!isFeatureEnabled('premium') && !isFeatureEnabled('shop')) return { refunded: [], recovered: [] };
      await ensureLoaded();
      const bridge = bridges().purchases(storage());
      const recovered = await deliverRecovered(bridge);
      const before = get().entitlements;
      // No Android o item permanente estornado some da consulta: a ponte precisa saber o que este aparelho tem como ativo.
      const known = before.purchases
        .filter((purchase) => purchase.status === 'active' && isProductId(purchase.productId) && PRODUCTS[purchase.productId].type === 'non-consumable')
        .map(({ productId, transactionId }) => ({ productId, transactionId }));
      const ids = await bridge.refunded(known).catch(() => []);
      const active = new Set(before.purchases.filter((purchase) => purchase.status === 'active').map((purchase) => purchase.transactionId));
      // Premium e visual saem aqui (o visual equipado volta ao padrão); o pacote já aplicado fica marcado para sair da carreira.
      await commit(markRefunded(get().entitlements, ids));
      // A carreira aberta devolve agora o que recebeu; as outras, quando forem abertas.
      await game().settleStoreRefunds();
      return { refunded: ids.filter((id) => active.has(id)), recovered };
    },

    async applyCashCredit(transactionId) {
      if (!isFeatureEnabled('shop')) return false;
      await ensureLoaded();
      const credit = pendingCashCredits(get().entitlements).find((pending) => pending.transactionId === transactionId);
      if (!credit) return false;
      const careerId = await game().creditCashPack({ transactionId: credit.transactionId, packId: credit.packId });
      if (careerId === null) return false;
      // Só depois de o save estar gravado: se o jogo fechar no meio, o crédito continua pendente e o
      // motor não credita a mesma transação duas vezes na mesma carreira.
      await commit(markCashApplied(get().entitlements, transactionId, careerId));
      return true;
    },

    equip(choice) {
      if (!isFeatureEnabled('shop')) return false;
      const next = equipLoadout(get().entitlements, choice);
      if (next === get().entitlements) return false;
      void commit(next);
      return true;
    },

    async watchRewarded(kind) {
      // A recompensa que pede anúncio só existe com a flag `ads`. A que o premium recebe sem anúncio
      // (`AD_REWARDS.PREMIUM_WITHOUT_AD`) é do premium e vale com a flag dele, mesmo sem a `ads`. Sem
      // nenhuma das duas (o build normal), nada é lido nem entregue.
      const premiumMayWaive = isFeatureEnabled('premium') && AD_REWARDS.PREMIUM_WITHOUT_AD[kind];
      if (!isFeatureEnabled('ads') && !premiumMayWaive) return { status: 'blocked', reason: 'flag-off' };
      if (get().busy) return { status: 'busy' };
      await ensureLoaded();
      const career = game().career;
      const offer = offerNow(kind);
      if (!career || !offer) return { status: 'unavailable', message: REWARD_TEXT.unavailable };

      // O direito ao premium só é conferido depois de ler as compras do aparelho.
      const withoutAd = hasPremium() && AD_REWARDS.PREMIUM_WITHOUT_AD[kind];
      if (!withoutAd) {
        // A flag do premium sem o direito comprado não dispensa nada: sem anúncios no build, não há caminho.
        if (!isFeatureEnabled('ads')) return { status: 'blocked', reason: 'flag-off' };
        const decision = canShowAd(kind, adContext());
        if (!decision.allowed) return { status: 'blocked', reason: decision.reason ?? 'flag-off' };
        // Carregar o anúncio leva segundos no aparelho, e o jogo continua respondendo. Logo antes de
        // mostrar, a ponte pergunta de novo: a política ainda deixa, a carreira é a mesma e a
        // recompensa é a mesma que o botão mostrou. Se o jogador abriu o fim de semana nesse
        // meio-tempo, o anúncio é descartado sem aparecer, e ninguém assiste sem receber.
        const stillAllowed = () => canShowAd(kind, adContext()).allowed && game().career?.id === career.id && sameOffer(offerNow(kind), offer);
        set({ busy: { kind: 'ad', ad: kind } });
        try {
          const outcome = await bridges()
            .ads()
            .showRewarded(stillAllowed)
            .catch(() => 'unavailable' as const);
          if (outcome === 'cancelled') {
            const now = canShowAd(kind, adContext());
            return now.allowed ? { status: 'unavailable', message: REWARD_TEXT.changed } : { status: 'blocked', reason: now.reason ?? 'flag-off' };
          }
          if (outcome === 'dismissed') return { status: 'dismissed' };
          // Só `earned` entrega: sem anúncio visto até a recompensa, nada sai.
          if (outcome !== 'earned') return { status: 'no-ad' };
        } finally {
          set({ busy: null });
        }
      }

      // A recompensa é entregue uma vez, agora, à carreira para a qual foi mostrada, contra o comprovante.
      if (game().career?.id !== career.id) return { status: 'failed', message: 'A carreira mudou antes de a recompensa ser entregue.' };
      const ticket = issueTicket(kind);
      const delivered =
        kind === 'sponsorOffer'
          ? game().claimExtraSponsorOffer(ticket)
          : kind === 'recovery'
            ? game().claimFasterRecovery(ticket)
            : game().grantMomentRetryToken(ticket);
      if (!delivered) return { status: 'failed', message: game().notice ?? 'Não foi possível entregar a recompensa.' };
      return { status: 'granted', kind, withAd: !withoutAd };
    },

    async maybeShowInterstitial(_trigger) {
      // Antes de tudo: mesmo sem anúncio (falta de aceite, por exemplo), a virada fica registrada para o cartão.
      set((state) => ({ seasonStartChecks: state.seasonStartChecks + 1 }));
      if (get().busy) return { shown: false, reason: 'busy' };
      const context = adContext();
      const decision = canShowAd('interstitial', context);
      if (!decision.allowed || !context.career) return { shown: false, reason: decision.reason ?? 'no-career' };
      const mark = { careerId: context.career.id, season: context.career.season };
      // O anúncio é da virada que acabou de acontecer: se, enquanto ele carrega, o jogador abrir o fim
      // de semana (ou a política mudar, ou outra carreira for aberta), ele é descartado sem aparecer.
      // Nunca cobre a abertura de uma etapa.
      const stillAllowed = () => {
        const now = adContext();
        return canShowAd('interstitial', now).allowed && now.career?.id === mark.careerId && now.career.season === mark.season;
      };
      set({ busy: { kind: 'ad', ad: 'interstitial' } });
      try {
        const outcome = await bridges()
          .ads()
          .showInterstitial(stillAllowed)
          .catch(() => 'unavailable' as const);
        if (outcome === 'cancelled') return { shown: false, reason: canShowAd('interstitial', adContext()).reason ?? 'no-ad' };
        if (outcome !== 'shown') return { shown: false, reason: 'no-ad' };
        putAdLog(withInterstitialShown(get().adLog, mark));
        return { shown: true };
      } finally {
        set({ busy: null });
      }
    },

    createPin(pin) {
      const result = createGuardianPin(get().guardian, pin, now());
      putGuardian(result.state);
      return result.outcome;
    },

    changePin(currentPin, newPin) {
      const result = changeGuardianPin(get().guardian, currentPin, newPin, now());
      putGuardian(result.state);
      return answerOf(result);
    },

    checkPin(pin) {
      const result = checkGuardianPin(get().guardian, pin, now());
      putGuardian(result.state);
      return answerOf(result);
    },

    setGuardianRules(pin, rules) {
      const result = applyGuardianRules(get().guardian, pin, now(), rules);
      putGuardian(result.state);
      return answerOf(result);
    },

    requestPinReset() {
      putGuardian(requestGuardianPinReset(get().guardian, now()));
      return pinReset(get().guardian, now());
    },

    pinStatus() {
      const guardian = get().guardian;
      const at = now();
      return { hasPin: guardian.pin !== null, lockedUntil: pinLockedUntil(guardian, at), reset: pinReset(guardian, at) };
    },

    async refreshAgeBand(mode = 'silent') {
      if (!monetizationOn()) return get().ageBand;
      const signal = await bridges()
        .ageSignal(mode)
        .catch((): AgeSignal => ({ status: 'unavailable' }));
      const ageBand = ageBandOf(signal);
      if (ageBand !== get().ageBand) set({ ageBand });
      return ageBand;
    },

    acceptAds() {
      putGuardian(setAdConsent(get().guardian, 'granted'));
      if (isFeatureEnabled('ads') && adsGate(get().guardian) === 'allowed') void bridges().ads().prepare();
    },

    declineAds() {
      putGuardian(setAdConsent(get().guardian, 'denied'));
    },

    withdrawAdConsent() {
      putGuardian(setAdConsent(get().guardian, 'denied'));
    },

    reportAd(format) {
      putAdLog(withAdReport(get().adLog, { at: now(), format }));
    },

    async cashRefundsFor(careerId) {
      if (!isFeatureEnabled('shop')) return [];
      await ensureLoaded();
      return cashRefundsFor(get().entitlements, careerId);
    },

    async markRefundsSettled(transactionIds) {
      if (transactionIds.length === 0) return;
      await ensureLoaded();
      await commit(markSettled(get().entitlements, transactionIds));
    },

    async recordWeeklyResult(week, score) {
      if (!isFeatureEnabled('premium')) return;
      await ensureLoaded();
      const next = recordWeeklyScore(get().entitlements, week, score);
      // Uma pontuação que não supera a melhor da semana não muda nada nem vai ao ranking.
      if (next === get().entitlements) return;
      await commit(next);
      await flushScores();
    },

    async sandboxReceipts() {
      return isSandboxStore() ? sandboxReceipts(storage()) : [];
    },

    async sandboxRefund(transactionId) {
      if (!isSandboxStore()) return false;
      const done = await sandboxRefund(storage(), transactionId);
      if (done) await get().syncRefunds();
      return done;
    },

    async sandboxApprovePending(transactionId) {
      if (!isSandboxStore()) return false;
      const done = await sandboxApprovePending(storage(), transactionId);
      if (done) await get().syncRefunds();
      return done;
    },

    async sandboxSetAgeSignal(signal) {
      if (!isSandboxStore()) return;
      setSandboxAgeSignal(signal);
      await get().refreshAgeBand('silent');
    },

    async sandboxClearDevice() {
      if (!isSandboxStore()) return;
      await ensureLoaded();
      // Esquecer as compras é de propósito: nada do que estava gravado volta pela junção.
      await commit(emptyEntitlements(), { replace: true });
    },

    async sandboxResetAccount() {
      if (!isSandboxStore()) return;
      await resetSandboxStore(storage());
    },

    sandboxResetAdConsent() {
      // Pelo mesmo caminho de toda mudança dos responsáveis (`putGuardian`): grava a anotação e a
      // store passa a valer o estado novo. Nenhuma tela grava os responsáveis por conta própria.
      if (!isSandboxStore()) return;
      putGuardian(resetAdConsent(get().guardian));
    },
  };
});

/* ---------------- Leituras para as telas e para a store do jogo ---------------- */

/** Premium de verdade: a flag `premium` do build E o direito comprado neste aparelho. */
export function hasPremium(): boolean {
  return isFeatureEnabled('premium') && ownsPremium(useShopStore.getState().entitlements);
}

export function usePremium(): boolean {
  return useShopStore((state) => isFeatureEnabled('premium') && ownsPremium(state.entitlements));
}

/** Sorteios refeitos do nascimento: os gratuitos e, com o premium de verdade, os a mais. */
export function allowedBirthRerolls(): number {
  return BIRTH.FREE_REROLLS + (hasPremium() ? BIRTH.PREMIUM_EXTRA_REROLLS : 0);
}

export function useAllowedBirthRerolls(): number {
  return BIRTH.FREE_REROLLS + (usePremium() ? BIRTH.PREMIUM_EXTRA_REROLLS : 0);
}

/** Os itens de visual liberados neste aparelho (avulsos e de coleções), na ordem do catálogo. */
export function useOwnedItems(): ShopItemId[] {
  const entitlements = useShopStore((state) => state.entitlements);
  return useMemo(() => (isFeatureEnabled('shop') ? ownedItems(entitlements) : []), [entitlements]);
}

/** Os produtos permanentes comprados (premium, itens, coleções), na ordem do catálogo. */
export function useOwnedProducts(): ProductId[] {
  const entitlements = useShopStore((state) => state.entitlements);
  return useMemo(() => ownedProducts(entitlements), [entitlements]);
}

/** Pacotes de dinheiro comprados e ainda não aplicados a uma carreira (não expiram). */
export function usePendingCashCredits(): PendingCashCredit[] {
  const entitlements = useShopStore((state) => state.entitlements);
  return useMemo(() => pendingCashCredits(entitlements), [entitlements]);
}

/** A melhor pontuação deste aparelho no desafio da semana (null: ainda nenhuma). */
export function useWeeklyBest(week: number): number | null {
  return useShopStore((state) => weeklyBest(state.entitlements, week));
}

/**
 * O visual do piloto do jogador: os itens de loja equipados (só com a flag `shop`) por cima do
 * capacete das conquistas. É o que o gancho do capacete (`setPlayerHelmet`, em `src/ui/App.tsx`) e as
 * telas que desenham o piloto e o carro leem.
 */
export function playerLook(): PlayerLook {
  const loadout = isFeatureEnabled('shop') ? useShopStore.getState().entitlements.loadout : emptyEntitlements().loadout;
  return lookOf(loadout, useGameStore.getState().progress.helmet);
}

export function usePlayerLook(): PlayerLook {
  const loadout = useShopStore((state) => state.entitlements.loadout);
  const helmet = useGameStore((state) => state.progress.helmet);
  return useMemo(() => lookOf(isFeatureEnabled('shop') ? loadout : emptyEntitlements().loadout, helmet), [loadout, helmet]);
}

/** A compra deste produto pode seguir agora? (O mesmo que `buy` confere antes de falar com a loja.) */
export function purchaseCheck(productId: string): PurchaseCheck {
  const { entitlements, guardian, ageBand, busy } = useShopStore.getState();
  if (busy) return blocked('busy', PURCHASE_TEXT.busy);
  return checkPurchase(productId, { flagOn: isFeatureEnabled, entitlements, guardian, ageBand, career: useGameStore.getState().career });
}

export function usePurchaseCheck(productId: string): PurchaseCheck {
  const entitlements = useShopStore((state) => state.entitlements);
  const guardian = useShopStore((state) => state.guardian);
  const ageBand = useShopStore((state) => state.ageBand);
  const busy = useShopStore((state) => state.busy !== null);
  const career = useGameStore((state) => state.career);
  return useMemo(
    () => (busy ? blocked('busy', PURCHASE_TEXT.busy) : checkPurchase(productId, { flagOn: isFeatureEnabled, entitlements, guardian, ageBand, career })),
    [productId, entitlements, guardian, ageBand, busy, career],
  );
}

/** O que a recompensa entrega agora, na carreira aberta (a corrida aberta ou à espera de retomada conta). */
function offerNow(kind: RewardedKind): RewardedOffer | null {
  const { career, liveRace, raceResume } = useGameStore.getState();
  return rewardedOfferOf(kind, career, liveRace !== null || raceResume !== null);
}

/** Os fatos de agora para a política de anúncios (das duas stores). */
export function adContext(): AdContext {
  const { career, liveRace, raceResume } = useGameStore.getState();
  const { guardian, adLog } = useShopStore.getState();
  return {
    adsEnabled: isFeatureEnabled('ads'),
    guardian,
    premium: hasPremium(),
    career: career ? adCareerFacts(career) : null,
    liveRace: liveRace !== null,
    raceResume: raceResume !== null,
    lastInterstitial: adLog.lastInterstitial,
  };
}

function useAdContext(): AdContext {
  const career = useGameStore((state) => state.career);
  const liveRace = useGameStore((state) => state.liveRace !== null);
  const raceResume = useGameStore((state) => state.raceResume !== null);
  const guardian = useShopStore((state) => state.guardian);
  const lastInterstitial = useShopStore((state) => state.adLog.lastInterstitial);
  const premium = usePremium();
  return useMemo(
    () => ({ adsEnabled: isFeatureEnabled('ads'), guardian, premium, career: career ? adCareerFacts(career) : null, liveRace, raceResume, lastInterstitial }),
    [career, liveRace, raceResume, guardian, lastInterstitial, premium],
  );
}

/** Um anúncio deste tipo pode aparecer agora? Com o motivo, quando não pode. */
export function adDecision(kind: AdKind): AdDecision {
  return canShowAd(kind, adContext());
}

export function useAdDecision(kind: AdKind): AdDecision {
  const context = useAdContext();
  return useMemo(() => canShowAd(kind, context), [kind, context]);
}

/**
 * O fechamento da temporada deve avisar que vem um anúncio antes da próxima? ("Antes da próxima
 * temporada aparece um anúncio curto": o anúncio nunca chega de surpresa.)
 */
export function useInterstitialNotice(): boolean {
  const context = useAdContext();
  return useMemo(() => interstitialExpectedNextSeason(context), [context]);
}

/** O retrato de uma recompensa de anúncio para o botão dela: o que entrega e se aparece. */
export function rewardedView(kind: RewardedKind): RewardedView {
  return rewardedViewOf(kind, offerNow(kind), hasPremium(), adDecision(kind), useShopStore.getState().guardian);
}

export function useRewarded(kind: RewardedKind): RewardedView {
  const career = useGameStore((state) => state.career);
  const raceOpen = useGameStore((state) => state.liveRace !== null || state.raceResume !== null);
  const guardian = useShopStore((state) => state.guardian);
  const premium = usePremium();
  const ad = useAdDecision(kind);
  return useMemo(() => rewardedViewOf(kind, rewardedOfferOf(kind, career, raceOpen), premium, ad, guardian), [kind, career, raceOpen, premium, ad, guardian]);
}

/**
 * "Rever o lance" durante a corrida: pode agora? Só com a corrida aberta, depois de um lance que deu
 * errado, com a ficha guardada e dentro do limite por corrida (`momentRetryCheck`, do motor). null sem
 * corrida aberta ou com uma revisão já em aberto (a decisão reaberta espera a resposta).
 */
export function momentRetryStatus(state: Pick<GameStore, 'career' | 'liveRace' | 'raceSteps' | 'pendingMomentRetry'>): engine.MomentRetryCheck | null {
  if (!state.career || !state.liveRace || state.pendingMomentRetry !== null) return null;
  return engine.momentRetryCheck(state.career, state.liveRace, state.raceSteps);
}

export function useMomentRetry(): engine.MomentRetryCheck | null {
  const career = useGameStore((state) => state.career);
  const liveRace = useGameStore((state) => state.liveRace);
  const raceSteps = useGameStore((state) => state.raceSteps);
  const pendingMomentRetry = useGameStore((state) => state.pendingMomentRetry);
  return useMemo(() => momentRetryStatus({ career, liveRace, raceSteps, pendingMomentRetry }), [career, liveRace, raceSteps, pendingMomentRetry]);
}

/** Quanto cada pacote de dinheiro vale na carreira aberta (dinheiro do jogo) e quantos ainda cabem no save. */
export function cashPackOffers(career: CareerState): { packs: Array<{ packId: CashPackId; amount: number }>; left: number; reason: string | null } {
  const availability = engine.cashPackAvailability(career);
  const packs = CASH_PACK_IDS.map((packId) => ({
    packId,
    amount: engine.cashPackAmount(career, packId),
  }));
  return { packs, left: availability.left, reason: availability.reason };
}

/** Só para os testes: volta a store ao estado de um aparelho novo. */
export function resetShopStore(): void {
  loadedFrom = null;
  loading = Promise.resolve();
  trusted = false;
  useShopStore.setState({
    ready: false,
    entitlements: emptyEntitlements(),
    guardian: defaultGuardian(),
    ageBand: 'unknown',
    products: {},
    busy: null,
    adLog: emptyAdLog(),
    seasonStartChecks: 0,
  });
}
