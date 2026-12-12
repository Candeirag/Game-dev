/**
 * Controle dos responsáveis e consentimento de anúncios (Fase 9). Fica no aparelho, fora dos saves,
 * como uma anotação (`preferences.ts`): a leitura é síncrona, vale antes de qualquer save ser aberto
 * e tem cópia no armazenamento do aparelho. Vale para todas as carreiras.
 *
 * O PIN é uma BARREIRA, não uma proteção de segurança: serve para a criança não comprar nem liberar
 * anúncios sem um adulto por perto. São quatro dígitos guardados como um hash simples com sal
 * (`cyrb53`, o mesmo do checksum dos saves; o jogo não usa o gerador criptográfico do aparelho fora
 * da semente da carreira), num arquivo que quem tem o aparelho na mão consegue apagar. Reinstalar o
 * jogo também apaga o PIN. Quem precisa de proteção de verdade usa o controle parental do sistema e
 * da loja, que continuam valendo por cima deste.
 *
 * Regras que não podem quebrar:
 * - As compras nascem restritas: enquanto a loja não confirmar que quem joga é adulto, comprar pede
 *   o PIN de um responsável (e, sem PIN criado, pede que um responsável crie um).
 * - "Esqueci o PIN" nunca libera nada: o pedido só abre um prazo de espera; até um PIN novo ser
 *   criado, o PIN antigo e as restrições continuam valendo, e o PIN novo não muda as restrições.
 * - A faixa de idade só serve para proteger (as compras). Anúncio não olha a idade: é sempre o mesmo
 *   para todos (`AD_PRIVACY`, em `src/config/store.ts`).
 * - Retirar o consentimento de anúncios não pede PIN nem espera: é um toque.
 *
 * Tudo aqui é função pura, e as datas chegam por parâmetro (ISO, vindas da store): nada lê o relógio.
 * Mexer no relógio do aparelho encurta o bloqueio e a espera; para uma barreira, é aceitável.
 */
import { GUARDIAN_RULES } from '@/config/store';
import { createRng, hashSeed } from '@/engine/rng';
import { cyrb53 } from './checksum';
import { readPreference, writePreference } from './preferences';

/** Chave da anotação (`apex.guardian` no navegador; `guardian` na cópia do aparelho). */
export const GUARDIAN_KEY = 'guardian';

/** A partir daqui todo bloqueio dura o último degrau; a conta de bloqueios seguidos não precisa passar disso. */
const MAX_LOCKOUTS = GUARDIAN_RULES.LOCK_STEPS_SECONDS.length - 1;

/**
 * Faixa de idade de quem joga, quando a loja informa (`src/platform/ageSignal.ts`). 'unknown': a
 * loja não informou ou o jogador não quis compartilhar; é tratada como a de quem precisa de um
 * responsável.
 */
export type AgeBand = 'child' | 'teen' | 'adult' | 'unknown';

/**
 * A faixa a partir do que a loja respondeu (`readAgeSignal`, em `src/platform/ageSignal.ts`). Sem
 * faixa (a pessoa não quis compartilhar, ou o aparelho não informa), a idade é desconhecida: nunca
 * se supõe um adulto.
 */
export function ageBandOf(signal: { status: 'range'; band: Exclude<AgeBand, 'unknown'> } | { status: 'declined' | 'unavailable' }): AgeBand {
  return signal.status === 'range' ? signal.band : 'unknown';
}

/** Compras: 'ask' pede o PIN a cada compra (o padrão); 'allowed' libera; 'blocked' não deixa comprar. */
export const PURCHASE_RULES = ['ask', 'allowed', 'blocked'] as const;
export type PurchaseRule = (typeof PURCHASE_RULES)[number];

export const ADS_RULES = ['allowed', 'blocked'] as const;
export type AdsRule = (typeof ADS_RULES)[number];

/** Consentimento de anúncios: ainda não perguntado, aceito ou recusado. */
export const AD_CONSENTS = ['unasked', 'granted', 'denied'] as const;
export type AdConsent = (typeof AD_CONSENTS)[number];

export interface GuardianState {
  v: 1;
  pin: { salt: string; hash: string } | null;
  purchases: PurchaseRule;
  ads: AdsRule;
  /** Tentativas erradas seguidas desde o último acerto ou bloqueio. */
  failedAttempts: number;
  /**
   * Bloqueios seguidos desde o último acerto (Fase 9.1): escolhe o degrau de
   * `GUARDIAN_RULES.LOCK_STEPS_SECONDS` do próximo bloqueio. Acertar o PIN ou criar um novo zera.
   */
  lockouts: number;
  /** Até quando o PIN não é aceito, depois de tentativas demais (ISO). */
  lockedUntil: string | null;
  /** Quando "Esqueci o PIN" foi pedido (ISO). */
  resetRequestedAt: string | null;
  adConsent: AdConsent;
}

export function defaultGuardian(): GuardianState {
  return {
    v: 1,
    pin: null,
    purchases: 'ask',
    ads: 'allowed',
    failedAttempts: 0,
    lockouts: 0,
    lockedUntil: null,
    resetRequestedAt: null,
    adConsent: 'unasked',
  };
}

const isoOrNull = (value: unknown): string | null => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null);

/**
 * Lê a anotação guardada, campo a campo. O que faltar ou vier estragado cai no lado que protege:
 * compras pedindo o PIN e consentimento ainda não dado. Liberar as compras exige o PIN de um
 * responsável, então "liberado" sem PIN guardado não vale.
 */
export function parseGuardian(raw: string | null): GuardianState {
  let saved: Partial<Record<keyof GuardianState, unknown>> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') saved = parsed as typeof saved;
  } catch {
    // Anotação ilegível: valem os padrões.
  }
  const base = defaultGuardian();
  const savedPin = saved.pin as { salt?: unknown; hash?: unknown } | null | undefined;
  const pin =
    savedPin && typeof savedPin.salt === 'string' && typeof savedPin.hash === 'string' && savedPin.hash ? { salt: savedPin.salt, hash: savedPin.hash } : null;
  const purchases = PURCHASE_RULES.find((rule) => rule === saved.purchases) ?? base.purchases;
  const attempts = typeof saved.failedAttempts === 'number' && Number.isInteger(saved.failedAttempts) ? saved.failedAttempts : 0;
  // Anotação de antes da Fase 9.1 (sem o campo): nenhum bloqueio seguido.
  const lockouts = typeof saved.lockouts === 'number' && Number.isInteger(saved.lockouts) ? saved.lockouts : 0;
  return {
    v: 1,
    pin,
    purchases: pin === null && purchases === 'allowed' ? 'ask' : purchases,
    ads: ADS_RULES.find((rule) => rule === saved.ads) ?? base.ads,
    // Sem PIN não há o que errar, bloquear nem redefinir.
    failedAttempts: pin ? Math.max(0, Math.min(GUARDIAN_RULES.MAX_ATTEMPTS - 1, attempts)) : 0,
    lockouts: pin ? Math.max(0, Math.min(MAX_LOCKOUTS, lockouts)) : 0,
    lockedUntil: pin ? isoOrNull(saved.lockedUntil) : null,
    resetRequestedAt: pin ? isoOrNull(saved.resetRequestedAt) : null,
    adConsent: AD_CONSENTS.find((consent) => consent === saved.adConsent) ?? base.adConsent,
  };
}

export function readGuardian(): GuardianState {
  return parseGuardian(readPreference(GUARDIAN_KEY));
}

export function writeGuardian(state: GuardianState): void {
  writePreference(GUARDIAN_KEY, JSON.stringify(state));
}

/* ---------------- PIN ---------------- */

/** O PIN tem o formato certo? Só dígitos, na quantidade de `GUARDIAN_RULES.PIN_LENGTH`. */
export function isValidPin(pin: string): boolean {
  return pin.length === GUARDIAN_RULES.PIN_LENGTH && /^\d+$/.test(pin);
}

/** O sal muda a cada PIN criado. Sai do gerador com semente, a partir do instante que a store informa. */
function pinSalt(now: string): string {
  const rng = createRng(hashSeed(now, 'pin'));
  const part = () =>
    Math.floor(rng.next() * 0x100000000)
      .toString(16)
      .padStart(8, '0');
  return part() + part();
}

const pinHash = (salt: string, pin: string): string => cyrb53(`${salt}|${pin}`);

/** O instante `seconds` depois de `from`. Com uma data ilegível, devolve a própria (não há como somar). */
function later(from: string, seconds: number): string {
  const start = Date.parse(from);
  return Number.isFinite(start) ? new Date(start + seconds * 1000).toISOString() : from;
}

/**
 * Quanto dura o próximo bloqueio, depois de `lockouts` bloqueios seguidos sem acertar o PIN: o degrau
 * de `GUARDIAN_RULES.LOCK_STEPS_SECONDS`, parando no último (1 hora).
 */
export function lockSeconds(lockouts: number): number {
  const steps = GUARDIAN_RULES.LOCK_STEPS_SECONDS;
  return steps[Math.max(0, Math.min(MAX_LOCKOUTS, lockouts))] ?? Math.max(...steps);
}

/** Até quando o PIN está bloqueado, se o bloqueio ainda vale em `now`. */
export function pinLockedUntil(state: GuardianState, now: string): string | null {
  if (state.pin === null || state.lockedUntil === null) return null;
  const current = Date.parse(now);
  // Sem saber que horas são, o bloqueio continua: na dúvida, vale o lado que protege.
  if (!Number.isFinite(current)) return state.lockedUntil;
  return current < Date.parse(state.lockedUntil) ? state.lockedUntil : null;
}

/** 'no-pin': ainda não há PIN. 'locked': tentativas demais, o PIN não é aceito até `lockedUntil`. */
export type PinOutcome = 'ok' | 'wrong' | 'locked' | 'no-pin';

export interface PinResult {
  /** O estado depois da tentativa (conta os erros e o bloqueio): grave-o mesmo quando o PIN estiver errado. */
  state: GuardianState;
  outcome: PinOutcome;
  /** Tentativas que restam antes do bloqueio. */
  attemptsLeft: number;
  lockedUntil: string | null;
}

/**
 * Confere o PIN. Errar conta: na tentativa de número `MAX_ATTEMPTS` o PIN fica bloqueado, e durante
 * o bloqueio nem o PIN certo é aceito. Cada bloqueio seguido dura mais (`lockSeconds`: 1 minuto,
 * 5 minutos, 15 minutos, 1 hora). Acertar zera os erros e os bloqueios seguidos e cancela um pedido
 * de "Esqueci o PIN" (quem lembrou do PIN não precisa de outro).
 */
export function checkPin(state: GuardianState, pin: string, now: string): PinResult {
  const max = GUARDIAN_RULES.MAX_ATTEMPTS;
  if (state.pin === null) return { state, outcome: 'no-pin', attemptsLeft: max, lockedUntil: null };
  const lock = pinLockedUntil(state, now);
  if (lock !== null) return { state, outcome: 'locked', attemptsLeft: 0, lockedUntil: lock };

  if (isValidPin(pin) && pinHash(state.pin.salt, pin) === state.pin.hash) {
    const clean = state.failedAttempts === 0 && state.lockouts === 0 && state.lockedUntil === null && state.resetRequestedAt === null;
    return {
      state: clean ? state : { ...state, failedAttempts: 0, lockouts: 0, lockedUntil: null, resetRequestedAt: null },
      outcome: 'ok',
      attemptsLeft: max,
      lockedUntil: null,
    };
  }
  const failed = state.failedAttempts + 1;
  if (failed >= max) {
    const lockedUntil = later(now, lockSeconds(state.lockouts));
    const lockouts = Math.min(MAX_LOCKOUTS, state.lockouts + 1);
    return { state: { ...state, failedAttempts: 0, lockouts, lockedUntil }, outcome: 'locked', attemptsLeft: 0, lockedUntil };
  }
  return { state: { ...state, failedAttempts: failed, lockedUntil: null }, outcome: 'wrong', attemptsLeft: max - failed, lockedUntil: null };
}

/** Como está o "Esqueci o PIN": sem pedido, esperando o prazo (até `readyAt`) ou pronto para criar o PIN novo. */
export type PinResetStatus = { status: 'none' } | { status: 'waiting'; readyAt: string } | { status: 'ready' };

export function pinReset(state: GuardianState, now: string): PinResetStatus {
  if (state.pin === null || state.resetRequestedAt === null) return { status: 'none' };
  const readyAt = later(state.resetRequestedAt, GUARDIAN_RULES.RESET_WAIT_HOURS * 3600);
  const current = Date.parse(now);
  return Number.isFinite(current) && current >= Date.parse(readyAt) ? { status: 'ready' } : { status: 'waiting', readyAt };
}

/**
 * "Esqueci o PIN": abre o prazo de espera. Não libera nada: o PIN antigo e as restrições continuam
 * valendo até um PIN novo ser criado, depois do prazo (`createPin`). Pedir de novo não reinicia nem
 * encurta a espera.
 */
export function requestPinReset(state: GuardianState, now: string): GuardianState {
  if (state.pin === null || state.resetRequestedAt !== null) return state;
  return { ...state, resetRequestedAt: now };
}

/**
 * Cria o PIN: quando ainda não há um, ou quando o prazo do "Esqueci o PIN" já passou. As restrições
 * (compras, anúncios) ficam exatamente como estavam: quem cria o PIN decide depois, com ele.
 * 'exists': já há um PIN (troque com `changePin`, ou espere o prazo da redefinição).
 */
export function createPin(state: GuardianState, pin: string, now: string): { state: GuardianState; outcome: 'created' | 'invalid' | 'exists' } {
  if (!isValidPin(pin)) return { state, outcome: 'invalid' };
  if (state.pin !== null && pinReset(state, now).status !== 'ready') return { state, outcome: 'exists' };
  return { state: withPin(state, pin, now), outcome: 'created' };
}

function withPin(state: GuardianState, pin: string, now: string): GuardianState {
  const salt = pinSalt(now);
  return { ...state, pin: { salt, hash: pinHash(salt, pin) }, failedAttempts: 0, lockouts: 0, lockedUntil: null, resetRequestedAt: null };
}

/** Troca o PIN, conferindo o atual. PIN novo fora do formato ('invalid') não gasta tentativa. */
export function changePin(
  state: GuardianState,
  currentPin: string,
  newPin: string,
  now: string,
): Omit<PinResult, 'outcome'> & { outcome: PinOutcome | 'invalid' } {
  if (!isValidPin(newPin)) return { state, outcome: 'invalid', attemptsLeft: GUARDIAN_RULES.MAX_ATTEMPTS - state.failedAttempts, lockedUntil: null };
  const checked = checkPin(state, currentPin, now);
  return checked.outcome === 'ok' ? { ...checked, state: withPin(checked.state, newPin, now) } : checked;
}

/* ---------------- Restrições ---------------- */

/** Muda as restrições, conferindo o PIN: sem o PIN certo, nada muda (nem para restringir mais). */
export function setGuardianRules(state: GuardianState, pin: string, now: string, rules: { purchases?: PurchaseRule; ads?: AdsRule }): PinResult {
  const checked = checkPin(state, pin, now);
  if (checked.outcome !== 'ok') return checked;
  const purchases = rules.purchases ?? checked.state.purchases;
  const ads = rules.ads ?? checked.state.ads;
  if (purchases === checked.state.purchases && ads === checked.state.ads) return checked;
  return { ...checked, state: { ...checked.state, purchases, ads } };
}

/**
 * O que falta para uma compra poder seguir:
 * - 'blocked': o responsável bloqueou as compras.
 * - 'free': pode comprar (adulto confirmado pela loja e sem PIN no aparelho, ou compras liberadas
 *   pelo responsável).
 * - 'needs-pin': pede o PIN (`checkPin`). Vale também para o adulto num aparelho em que alguém criou
 *   um PIN: quem o criou quis a barreira ali.
 * - 'needs-setup': ninguém criou um PIN ainda e a loja não confirmou um adulto (criança, adolescente
 *   ou idade desconhecida): um responsável precisa criar o PIN antes da primeira compra.
 */
export function purchaseGate(state: GuardianState, ageBand: AgeBand): 'free' | 'needs-pin' | 'needs-setup' | 'blocked' {
  if (state.purchases === 'blocked') return 'blocked';
  if (state.pin === null) return ageBand === 'adult' ? 'free' : 'needs-setup';
  return state.purchases === 'allowed' ? 'free' : 'needs-pin';
}

/**
 * Os anúncios podem aparecer? 'blocked': o responsável bloqueou. 'no-consent': ninguém aceitou ainda
 * (ou recusou). 'allowed': liberados e aceitos. A idade não entra: o anúncio é o mesmo para todos.
 */
export function adsGate(state: GuardianState): 'blocked' | 'no-consent' | 'allowed' {
  if (state.ads === 'blocked') return 'blocked';
  return state.adConsent === 'granted' ? 'allowed' : 'no-consent';
}

/** Aceita ou recusa os anúncios. Sem PIN e sem espera: o consentimento se retira com um toque. */
export function setAdConsent(state: GuardianState, consent: Exclude<AdConsent, 'unasked'>): GuardianState {
  return state.adConsent === consent ? state : { ...state, adConsent: consent };
}

/**
 * Esquece a resposta ao cartão de consentimento (volta a "sem resposta"). Só o painel do modo de
 * teste usa, pela store da loja (`sandboxResetAdConsent`): no jogo de verdade a resposta só muda de
 * um lado para o outro (`setAdConsent`), nunca some.
 */
export function resetAdConsent(state: GuardianState): GuardianState {
  return state.adConsent === 'unasked' ? state : { ...state, adConsent: 'unasked' };
}
