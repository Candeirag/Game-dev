/**
 * Controle dos responsáveis e consentimento de anúncios (Fase 9). Os testes travam o que protege a
 * criança: as compras nascem restritas; o PIN certo libera e o errado conta, até o bloqueio
 * temporário; "Esqueci o PIN" nunca libera nada; mudar uma restrição pede o PIN; e o consentimento
 * de anúncios se retira com um toque. Tudo com as datas dadas pelo teste: nada lê o relógio.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GUARDIAN_RULES } from '@/config/store';
import {
  GUARDIAN_KEY,
  type AgeBand,
  type GuardianState,
  adsGate,
  ageBandOf,
  changePin,
  checkPin,
  createPin,
  defaultGuardian,
  isValidPin,
  lockSeconds,
  parseGuardian,
  pinLockedUntil,
  pinReset,
  purchaseGate,
  readGuardian,
  requestPinReset,
  resetAdConsent,
  setAdConsent,
  setGuardianRules,
  writeGuardian,
} from '@/persistence/guardian';
import { resetPreferenceMirror, restorePreferences, type PreferenceMirror } from '@/persistence/preferences';

const T0 = '2026-12-06T10:00:00.000Z';
/** `seconds` depois de T0. */
const at = (seconds: number): string => new Date(Date.parse(T0) + seconds * 1000).toISOString();

const PIN = '4821';
const BANDS: readonly AgeBand[] = ['child', 'teen', 'adult', 'unknown'];

/** Aparelho com o PIN criado. */
const withPin = (state: GuardianState = defaultGuardian(), pin = PIN, now = T0): GuardianState => {
  const created = createPin(state, pin, now);
  expect(created.outcome).toBe('created');
  return created.state;
};

/** Erra o PIN `times` vezes seguidas, um segundo depois da outra. */
function failTimes(state: GuardianState, times: number, start = 0): GuardianState {
  let current = state;
  for (let i = 0; i < times; i++) current = checkPin(current, '0000', at(start + i)).state;
  return current;
}

describe('estado inicial e leitura', () => {
  it('nasce restrito: sem PIN, compras pedindo o PIN, anúncios sem consentimento', () => {
    const state = defaultGuardian();
    expect(state).toEqual({
      v: 1,
      pin: null,
      purchases: 'ask',
      ads: 'allowed',
      failedAttempts: 0,
      lockouts: 0,
      lockedUntil: null,
      resetRequestedAt: null,
      adConsent: 'unasked',
    });
    expect(adsGate(state)).toBe('no-consent');
    expect(purchaseGate(state, 'unknown')).toBe('needs-setup');
  });

  it('sem anotação, ilegível ou com campos estragados: cai no lado que protege', () => {
    expect(parseGuardian(null)).toEqual(defaultGuardian());
    expect(parseGuardian('{isto não é json')).toEqual(defaultGuardian());
    expect(parseGuardian('"texto"')).toEqual(defaultGuardian());
    expect(parseGuardian(JSON.stringify({ purchases: 'tudo', ads: 7, adConsent: 'sim', pin: 'x', failedAttempts: 'muitas' }))).toEqual(defaultGuardian());
    // "Liberado" sem PIN guardado não vale: liberar as compras exige o PIN de um responsável.
    expect(parseGuardian(JSON.stringify({ purchases: 'allowed' })).purchases).toBe('ask');
    // Bloqueio do responsável e recusa dos anúncios sobrevivem mesmo que o resto venha estragado.
    const parcial = parseGuardian(JSON.stringify({ purchases: 'blocked', ads: 'blocked', adConsent: 'denied', lockedUntil: 'ontem' }));
    expect(parcial).toMatchObject({ purchases: 'blocked', ads: 'blocked', adConsent: 'denied', lockedUntil: null });
    // Contador de erros fora da faixa não vira bloqueio eterno nem tentativas a mais.
    const comPin = { ...withPin(), failedAttempts: 99 };
    expect(parseGuardian(JSON.stringify(comPin)).failedAttempts).toBe(GUARDIAN_RULES.MAX_ATTEMPTS - 1);
    expect(parseGuardian(JSON.stringify({ ...comPin, failedAttempts: -3 })).failedAttempts).toBe(0);
    // Bloqueios seguidos: anotação antiga (sem o campo) começa do zero; fora da faixa, fica no último degrau.
    const { lockouts: _sem, ...antiga } = withPin();
    expect(parseGuardian(JSON.stringify(antiga)).lockouts).toBe(0);
    expect(parseGuardian(JSON.stringify({ ...comPin, lockouts: 99 })).lockouts).toBe(GUARDIAN_RULES.LOCK_STEPS_SECONDS.length - 1);
    expect(parseGuardian(JSON.stringify({ ...comPin, lockouts: -1 })).lockouts).toBe(0);
    expect(parseGuardian(JSON.stringify({ lockouts: 2 })).lockouts).toBe(0);
  });

  it('o que foi gravado volta igual', () => {
    let state = withPin();
    state = setGuardianRules(state, PIN, at(1), { purchases: 'blocked', ads: 'blocked' }).state;
    state = requestPinReset(setAdConsent(state, 'denied'), at(2));
    state = failTimes(state, 2, 3);
    expect(parseGuardian(JSON.stringify(state))).toEqual(state);
  });
});

describe('anotação no aparelho', () => {
  beforeEach(() => resetPreferenceMirror());
  afterEach(() => resetPreferenceMirror());

  it('grava na chave própria, com cópia no aparelho, e lê de volta', async () => {
    const saved = new Map<string, string>();
    const mirror: PreferenceMirror = {
      all: () => Promise.resolve(Object.fromEntries(saved)),
      set: (key, value) => {
        saved.set(key, value);
        return Promise.resolve();
      },
      remove: (key) => {
        saved.delete(key);
        return Promise.resolve();
      },
    };
    await restorePreferences(mirror);
    expect(readGuardian()).toEqual(defaultGuardian());

    const state = setAdConsent(withPin(), 'granted');
    writeGuardian(state);
    expect([...saved.keys()]).toEqual([GUARDIAN_KEY]);
    expect(readGuardian()).toEqual(state);

    // Outra abertura do aplicativo: o que está no aparelho volta.
    resetPreferenceMirror();
    expect(readGuardian()).toEqual(defaultGuardian());
    await restorePreferences(mirror);
    expect(readGuardian()).toEqual(state);
    expect(checkPin(readGuardian(), PIN, at(60)).outcome).toBe('ok');
  });
});

describe('PIN', () => {
  it('são quatro dígitos, e só dígitos', () => {
    expect(GUARDIAN_RULES.PIN_LENGTH).toBe(4);
    for (const pin of ['0000', '4821', '9999']) expect(isValidPin(pin), pin).toBe(true);
    for (const pin of ['', '123', '12345', '12a4', ' 123', '12.4', '١٢٣٤']) expect(isValidPin(pin), pin).toBe(false);
    for (const pin of ['123', 'abcd', '']) {
      const state = defaultGuardian();
      expect(createPin(state, pin, T0)).toEqual({ state, outcome: 'invalid' });
    }
  });

  it('não fica guardado em texto: só o sal e o hash, e o sal muda a cada PIN criado', () => {
    const first = withPin(defaultGuardian(), PIN, T0);
    const second = withPin(defaultGuardian(), PIN, at(1));
    expect(JSON.stringify(first)).not.toContain(PIN);
    expect(first.pin?.salt).toMatch(/^[0-9a-f]{16}$/);
    expect(first.pin?.salt).not.toBe(second.pin?.salt);
    expect(first.pin?.hash).not.toBe(second.pin?.hash);
    // O mesmo instante dá o mesmo sal: nada de acaso solto.
    expect(withPin(defaultGuardian(), PIN, T0)).toEqual(first);
  });

  it('o PIN certo passa; o errado conta e diz quantas tentativas restam', () => {
    const state = withPin();
    const ok = checkPin(state, PIN, at(1));
    expect(ok).toEqual({ state, outcome: 'ok', attemptsLeft: GUARDIAN_RULES.MAX_ATTEMPTS, lockedUntil: null });

    const wrong = checkPin(state, '1234', at(1));
    expect(wrong.outcome).toBe('wrong');
    expect(wrong.attemptsLeft).toBe(GUARDIAN_RULES.MAX_ATTEMPTS - 1);
    expect(wrong.state.failedAttempts).toBe(1);
    // PIN fora do formato também é erro.
    expect(checkPin(wrong.state, '48', at(2))).toMatchObject({ outcome: 'wrong', attemptsLeft: GUARDIAN_RULES.MAX_ATTEMPTS - 2 });
    // Acertar zera a conta.
    const again = checkPin(wrong.state, PIN, at(3));
    expect(again.outcome).toBe('ok');
    expect(again.state.failedAttempts).toBe(0);
    // Sem PIN criado não há o que conferir.
    expect(checkPin(defaultGuardian(), PIN, T0).outcome).toBe('no-pin');
  });

  it('tentativas demais bloqueiam por um tempo; no bloqueio nem o PIN certo passa; depois, volta a valer', () => {
    const max = GUARDIAN_RULES.MAX_ATTEMPTS;
    const almost = failTimes(withPin(), max - 1);
    expect(almost.failedAttempts).toBe(max - 1);
    expect(pinLockedUntil(almost, at(max))).toBeNull();

    const lockAt = max;
    const locked = checkPin(almost, '0000', at(lockAt));
    const until = at(lockAt + 60);
    expect(locked).toMatchObject({ outcome: 'locked', attemptsLeft: 0, lockedUntil: until });
    expect(locked.state.lockedUntil).toBe(until);

    // Durante o bloqueio: nem o certo nem o errado, e a conta não anda.
    const during = at(lockAt + 60 - 1);
    expect(checkPin(locked.state, PIN, during)).toEqual({ state: locked.state, outcome: 'locked', attemptsLeft: 0, lockedUntil: until });
    expect(checkPin(locked.state, '0000', during).state).toBe(locked.state);
    expect(setGuardianRules(locked.state, PIN, during, { purchases: 'allowed' })).toMatchObject({ outcome: 'locked', state: locked.state });
    expect(changePin(locked.state, PIN, '1111', during).outcome).toBe('locked');

    // Passado o prazo, o PIN certo volta a valer e as tentativas recomeçam inteiras.
    expect(pinLockedUntil(locked.state, until)).toBeNull();
    const wrongAfter = checkPin(locked.state, '0000', until);
    expect(wrongAfter).toMatchObject({ outcome: 'wrong', attemptsLeft: max - 1 });
    const okAfter = checkPin(locked.state, PIN, until);
    expect(okAfter.outcome).toBe('ok');
    expect(okAfter.state).toMatchObject({ failedAttempts: 0, lockouts: 0, lockedUntil: null });
  });

  it('cada bloqueio seguido dura mais: 1 minuto, 5 minutos, 15 minutos e, daí em diante, 1 hora', () => {
    expect([0, 1, 2, 3, 4, 10].map(lockSeconds)).toEqual([60, 300, 900, 3600, 3600, 3600]);
    const max = GUARDIAN_RULES.MAX_ATTEMPTS;
    let state = withPin();
    let clock = 0;
    const durations: number[] = [];
    for (let lock = 0; lock < 6; lock++) {
      state = failTimes(state, max - 1, clock);
      clock += max - 1;
      const locked = checkPin(state, '0000', at(clock));
      expect(locked.outcome).toBe('locked');
      durations.push((Date.parse(locked.lockedUntil ?? '') - Date.parse(at(clock))) / 1000);
      state = locked.state;
      // Espera o bloqueio acabar e erra de novo, sem acertar no meio.
      clock = (Date.parse(locked.lockedUntil ?? '') - Date.parse(T0)) / 1000;
    }
    expect(durations).toEqual([60, 300, 900, 3600, 3600, 3600]);
    expect(state.lockouts).toBe(GUARDIAN_RULES.LOCK_STEPS_SECONDS.length - 1);
    expect(parseGuardian(JSON.stringify(state))).toEqual(state);

    // Acertar o PIN volta ao primeiro degrau.
    const ok = checkPin(state, PIN, at(clock));
    expect(ok.outcome).toBe('ok');
    expect(ok.state.lockouts).toBe(0);
    const again = checkPin(failTimes(ok.state, max - 1, clock + 1), '0000', at(clock + max));
    expect(Date.parse(again.lockedUntil ?? '') - Date.parse(at(clock + max))).toBe(60_000);

    // Errar menos que o limite entre dois bloqueios não zera a escada: só o acerto zera.
    const partial = checkPin(failTimes(withPin(), max), '0000', at(max + 60));
    expect(partial.outcome).toBe('wrong');
    expect(partial.state.lockouts).toBe(1);
  });

  it('com a hora ilegível, o bloqueio continua (na dúvida, protege)', () => {
    const locked = failTimes(withPin(), GUARDIAN_RULES.MAX_ATTEMPTS);
    expect(locked.lockedUntil).not.toBeNull();
    expect(checkPin(locked, PIN, 'hora nenhuma').outcome).toBe('locked');
  });

  it('trocar o PIN pede o atual; PIN novo fora do formato não gasta tentativa', () => {
    const state = withPin();
    expect(changePin(state, PIN, '12', at(1))).toMatchObject({ outcome: 'invalid', state });
    const wrong = changePin(state, '0000', '1111', at(1));
    expect(wrong.outcome).toBe('wrong');
    expect(checkPin(wrong.state, PIN, at(2)).outcome).toBe('ok');

    const changed = changePin(state, PIN, '1111', at(3));
    expect(changed.outcome).toBe('ok');
    expect(checkPin(changed.state, '1111', at(4)).outcome).toBe('ok');
    expect(checkPin(changed.state, PIN, at(4)).outcome).toBe('wrong');
    // Criar por cima de um PIN que já existe não é o caminho: 'exists'.
    expect(createPin(state, '1111', at(5))).toEqual({ state, outcome: 'exists' });
  });
});

describe('"Esqueci o PIN": nunca libera nada', () => {
  const waitSeconds = GUARDIAN_RULES.RESET_WAIT_HOURS * 3600;
  /** Aparelho com tudo bloqueado pelo responsável. */
  const strict = () => setGuardianRules(withPin(), PIN, at(1), { purchases: 'blocked', ads: 'blocked' }).state;

  it('o pedido abre um prazo; até um PIN novo, o PIN antigo e as restrições continuam valendo', () => {
    const before = strict();
    expect(pinReset(before, at(2))).toEqual({ status: 'none' });
    const asked = requestPinReset(before, at(10));
    expect(pinReset(asked, at(11))).toEqual({ status: 'waiting', readyAt: at(10 + waitSeconds) });
    // Nada foi liberado: as mesmas restrições, o mesmo PIN.
    expect(asked).toEqual({ ...before, resetRequestedAt: at(10) });
    for (const band of BANDS) expect(purchaseGate(asked, band)).toBe('blocked');
    expect(adsGate(asked)).toBe('blocked');
    // Durante a espera não dá para criar um PIN novo.
    expect(createPin(asked, '1111', at(10 + waitSeconds - 1))).toEqual({ state: asked, outcome: 'exists' });
    // Pedir de novo não reinicia nem encurta a espera.
    expect(requestPinReset(asked, at(500))).toBe(asked);
    // Sem PIN não há o que redefinir.
    expect(requestPinReset(defaultGuardian(), T0)).toEqual(defaultGuardian());
  });

  it('passado o prazo, cria-se um PIN novo, e as restrições ficam exatamente como estavam', () => {
    const asked = requestPinReset(strict(), at(10));
    const ready = at(10 + waitSeconds);
    expect(pinReset(asked, ready)).toEqual({ status: 'ready' });
    // Mesmo com o prazo vencido, enquanto o PIN novo não existe, nada muda.
    for (const band of BANDS) expect(purchaseGate(asked, band)).toBe('blocked');
    expect(adsGate(asked)).toBe('blocked');

    const created = createPin(asked, '1111', ready);
    expect(created.outcome).toBe('created');
    expect(created.state).toMatchObject({ purchases: 'blocked', ads: 'blocked', resetRequestedAt: null, failedAttempts: 0, lockedUntil: null });
    for (const band of BANDS) expect(purchaseGate(created.state, band)).toBe('blocked');
    expect(adsGate(created.state)).toBe('blocked');
    expect(checkPin(created.state, PIN, ready).outcome).toBe('wrong');
    // Só agora, com o PIN novo, alguém muda as restrições.
    expect(setGuardianRules(created.state, '1111', ready, { purchases: 'ask' }).state.purchases).toBe('ask');
  });

  it('lembrar do PIN cancela o pedido', () => {
    const asked = requestPinReset(withPin(), at(10));
    const ok = checkPin(asked, PIN, at(20));
    expect(ok.outcome).toBe('ok');
    expect(pinReset(ok.state, at(10 + waitSeconds))).toEqual({ status: 'none' });
    expect(createPin(ok.state, '1111', at(10 + waitSeconds)).outcome).toBe('exists');
  });

  it('a redefinição também tira o bloqueio por tentativas, mas só com o PIN novo criado', () => {
    const locked = failTimes(requestPinReset(withPin(), at(0)), GUARDIAN_RULES.MAX_ATTEMPTS, waitSeconds);
    expect(locked.lockedUntil).not.toBeNull();
    const created = createPin(locked, '2222', at(waitSeconds + 10));
    expect(created.outcome).toBe('created');
    // O PIN novo também recomeça a escada dos bloqueios.
    expect(created.state).toMatchObject({ failedAttempts: 0, lockouts: 0, lockedUntil: null });
    expect(checkPin(created.state, '2222', at(waitSeconds + 11)).outcome).toBe('ok');
  });
});

describe('compras', () => {
  it('sem PIN no aparelho: só o adulto confirmado pela loja compra direto; os outros precisam de um responsável', () => {
    const state = defaultGuardian();
    expect(purchaseGate(state, 'adult')).toBe('free');
    for (const band of ['child', 'teen', 'unknown'] as const) expect(purchaseGate(state, band)).toBe('needs-setup');
  });

  it('sem faixa informada pela loja, a idade é desconhecida: nunca se supõe um adulto', () => {
    expect(ageBandOf({ status: 'range', band: 'adult' })).toBe('adult');
    expect(ageBandOf({ status: 'range', band: 'teen' })).toBe('teen');
    expect(ageBandOf({ status: 'range', band: 'child' })).toBe('child');
    for (const status of ['declined', 'unavailable'] as const) {
      expect(ageBandOf({ status })).toBe('unknown');
      expect(purchaseGate(defaultGuardian(), ageBandOf({ status }))).toBe('needs-setup');
    }
  });

  it('com PIN criado, comprar pede o PIN a qualquer idade, até o responsável liberar', () => {
    const state = withPin();
    for (const band of BANDS) expect(purchaseGate(state, band)).toBe('needs-pin');
    const released = setGuardianRules(state, PIN, at(1), { purchases: 'allowed' }).state;
    for (const band of BANDS) expect(purchaseGate(released, band)).toBe('free');
    const asking = setGuardianRules(released, PIN, at(2), { purchases: 'ask' }).state;
    for (const band of BANDS) expect(purchaseGate(asking, band)).toBe('needs-pin');
  });

  it('bloqueadas pelo responsável, ninguém compra, nem o adulto', () => {
    const blocked = setGuardianRules(withPin(), PIN, at(1), { purchases: 'blocked' }).state;
    for (const band of BANDS) expect(purchaseGate(blocked, band)).toBe('blocked');
    // Bloqueio guardado sem PIN (anotação estragada) continua bloqueando.
    for (const band of BANDS) expect(purchaseGate({ ...defaultGuardian(), purchases: 'blocked' }, band)).toBe('blocked');
    // "Liberado" sem PIN não libera quem não é adulto.
    expect(purchaseGate({ ...defaultGuardian(), purchases: 'allowed' }, 'child')).toBe('needs-setup');
  });

  it('mudar uma restrição pede o PIN certo; sem ele nada muda, e o erro conta', () => {
    const state = withPin();
    const semPin = setGuardianRules(defaultGuardian(), PIN, at(1), { purchases: 'allowed', ads: 'blocked' });
    expect(semPin).toMatchObject({ outcome: 'no-pin', state: defaultGuardian() });
    const errado = setGuardianRules(state, '0000', at(1), { purchases: 'allowed', ads: 'blocked' });
    expect(errado.outcome).toBe('wrong');
    expect(errado.state).toMatchObject({ purchases: 'ask', ads: 'allowed', failedAttempts: 1 });
    // Nem para restringir mais: toda mudança é do responsável.
    expect(setGuardianRules(state, '0000', at(1), { purchases: 'blocked' }).state.purchases).toBe('ask');
    const certo = setGuardianRules(state, PIN, at(2), { ads: 'blocked' });
    expect(certo.outcome).toBe('ok');
    expect(certo.state).toMatchObject({ purchases: 'ask', ads: 'blocked' });
    // Pedir o que já vale não muda o estado.
    expect(setGuardianRules(state, PIN, at(3), { purchases: 'ask' }).state).toBe(state);
  });
});

describe('anúncios e consentimento', () => {
  it('só aparecem liberados pelo responsável e com o consentimento dado', () => {
    const state = defaultGuardian();
    expect(adsGate(state)).toBe('no-consent');
    const granted = setAdConsent(state, 'granted');
    expect(adsGate(granted)).toBe('allowed');
    expect(adsGate(setAdConsent(granted, 'denied'))).toBe('no-consent');
    const blocked = setGuardianRules(withPin(granted), PIN, at(1), { ads: 'blocked' }).state;
    expect(adsGate(blocked)).toBe('blocked');
    // Liberar de novo não inventa consentimento: vale o que o jogador tinha respondido.
    const denied = setAdConsent(blocked, 'denied');
    expect(adsGate(setGuardianRules(denied, PIN, at(2), { ads: 'allowed' }).state)).toBe('no-consent');
  });

  it('o consentimento se retira com um toque: sem PIN, sem espera, mesmo com o PIN bloqueado', () => {
    const locked = failTimes(setAdConsent(withPin(), 'granted'), GUARDIAN_RULES.MAX_ATTEMPTS);
    expect(locked.lockedUntil).not.toBeNull();
    const withdrawn = setAdConsent(locked, 'denied');
    expect(withdrawn.adConsent).toBe('denied');
    expect(adsGate(withdrawn)).toBe('no-consent');
    // Só o consentimento mudou.
    expect(withdrawn).toEqual({ ...locked, adConsent: 'denied' });
    expect(setAdConsent(withdrawn, 'denied')).toBe(withdrawn);
  });

  it('zerar a resposta (só o painel de teste) volta a "sem resposta" e não mexe em mais nada', () => {
    for (const consent of ['granted', 'denied'] as const) {
      const answered = setAdConsent(withPin(), consent);
      const reset = resetAdConsent(answered);
      expect(reset).toEqual({ ...answered, adConsent: 'unasked' });
      expect(adsGate(reset)).toBe('no-consent');
      expect(resetAdConsent(reset)).toBe(reset);
    }
  });

  it('nada aqui depende das compras: o consentimento não muda o que a compra pede, e vice-versa', () => {
    const state = withPin();
    for (const consent of ['granted', 'denied'] as const) {
      const changed = setAdConsent(state, consent);
      for (const band of BANDS) expect(purchaseGate(changed, band)).toBe(purchaseGate(state, band));
    }
    const released = setGuardianRules(state, PIN, at(1), { purchases: 'allowed' }).state;
    expect(adsGate(released)).toBe(adsGate(state));
  });
});
