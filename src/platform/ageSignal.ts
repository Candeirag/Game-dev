/**
 * Sinal de idade das lojas (Fase 9): o único módulo que fala com o plugin
 * (`@capawesome/capacitor-age-signals`: Play Age Signals no Android, Declared Age Range no iPhone).
 *
 * O jogo não pergunta a idade a ninguém. Quando a loja informa a faixa, ela serve só para proteger:
 * as compras nascem pedindo o PIN de um responsável e só deixam de pedir com a faixa de adulto
 * (`purchaseGate`, em `src/persistence/guardian.ts`). O sinal nunca escolhe anúncio (os termos do
 * Google proíbem, e os anúncios já são iguais para todos: ver `ads.ts`), nunca vai para o save e não
 * é guardado: a store lê de novo quando precisa.
 *
 * "Indisponível" é o caso normal, não um erro: navegador, iPhone anterior ao sistema que tem o
 * recurso, loja sem dado, aplicativo sem a permissão da Apple (pendência em
 * `docs/fase-9/plataforma.md`). Sem sinal vale o tratamento mais protetivo.
 *
 * - `STORE_MODE === 'sandbox'` (o que vale hoje): devolve o valor escolhido no painel "Modo de teste"
 *   (`setSandboxAgeSignal`); o plugin não é carregado.
 * - `'live'` dentro do aplicativo: o plugin, carregado só na hora.
 * - `'live'` no navegador: indisponível.
 */
import type { AgeSignalsPlugin } from '@capawesome/capacitor-age-signals';
import { AGE_SIGNAL } from '@/config/store';
import { readPreference, writePreference } from '@/persistence/preferences';
import type { NativePlatform } from './native';
import { type StoreEnvironment, storeBackend, storeEnvironment } from './storeBackend';

export const SIGNAL_AGE_BANDS = ['child', 'teen', 'adult'] as const;
/** A faixa que a loja informou. "Desconhecida" não é faixa: é a falta do sinal. */
export type SignalAgeBand = (typeof SIGNAL_AGE_BANDS)[number];

export type AgeSignal =
  | { status: 'range'; band: SignalAgeBand }
  /** A pessoa (ou o responsável) preferiu não compartilhar a faixa. */
  | { status: 'declined' }
  | { status: 'unavailable' };

/**
 * `silent`: só lê o que a loja já tem, sem abrir tela nenhuma (o que a store usa na abertura).
 * `ask`: pode abrir a tela do sistema que pergunta se a faixa pode ser compartilhada; só por um
 * toque do jogador (o botão da tela Responsáveis), nunca sozinho.
 */
export type AgeSignalMode = 'silent' | 'ask';

const UNAVAILABLE: AgeSignal = { status: 'unavailable' };

/**
 * A faixa a partir dos limites que a loja devolve (qualquer um dos dois pode faltar). Na dúvida entre
 * duas faixas, vale a mais nova (a mais protegida); sem limite nenhum, não há faixa.
 */
export function ageBandFromRange(lowerBound: number | undefined, upperBound: number | undefined): SignalAgeBand | null {
  if (lowerBound === undefined && upperBound === undefined) return null;
  if (lowerBound !== undefined && lowerBound >= AGE_SIGNAL.ADULT_FROM) return 'adult';
  if (lowerBound !== undefined && lowerBound >= AGE_SIGNAL.TEEN_FROM) return 'teen';
  return 'child';
}

/* ---------------- Modo de teste ---------------- */

/** Anotação do aparelho com o sinal escolhido no painel de teste (para ele valer depois de recarregar). */
const SANDBOX_PREFERENCE = 'loja-de-teste.sinal-de-idade';
const SANDBOX_VALUES = [...SIGNAL_AGE_BANDS, 'declined', 'unavailable'] as const;
type SandboxValue = (typeof SANDBOX_VALUES)[number];

let sandboxValue: SandboxValue | null = null;

function toSignal(value: SandboxValue): AgeSignal {
  return value === 'declined' || value === 'unavailable' ? { status: value } : { status: 'range', band: value };
}

/** Painel "Modo de teste": escolhe o que a loja simulada responde sobre a idade. */
export function setSandboxAgeSignal(signal: AgeSignal): void {
  sandboxValue = signal.status === 'range' ? signal.band : signal.status;
  writePreference(SANDBOX_PREFERENCE, sandboxValue);
}

/** O sinal de teste escolhido (indisponível enquanto ninguém escolher). */
export function sandboxAgeSignal(): AgeSignal {
  if (sandboxValue === null) {
    const saved = readPreference(SANDBOX_PREFERENCE);
    sandboxValue = SANDBOX_VALUES.find((value) => value === saved) ?? 'unavailable';
  }
  return toSignal(sandboxValue);
}

/* ---------------- Plugin ---------------- */

/** O que o jogo usa do plugin. Os testes passam um falso com estes métodos. */
export type NativeAgeSignalApi = Pick<AgeSignalsPlugin, 'isAvailable' | 'getAgeRange' | 'requestAgeRange'>;

export interface NativeAgeSignalParts {
  plugin: NativeAgeSignalApi;
  platform: NativePlatform;
}

/** Os estados em que o plugin diz se a faixa foi compartilhada (o enum dele, pelo valor). */
const SHARED = 'SHARED';
const NOT_SHARED = 'NOT_SHARED';

/**
 * A leitura pelo plugin. Função pura sobre o que recebe, para os testes conferirem com um plugin
 * falso. Qualquer falha é "indisponível".
 */
export function nativeAgeSignal({ plugin, platform }: NativeAgeSignalParts): (mode: AgeSignalMode) => Promise<AgeSignal> {
  return async (mode) => {
    try {
      if (!(await plugin.isAvailable()).available) return UNAVAILABLE;
      if (mode === 'silent') {
        // No iPhone não existe leitura sem a tela do sistema: sem o toque do jogador, não se pergunta.
        if (platform === 'ios') return UNAVAILABLE;
        const { ageRange } = await plugin.getAgeRange();
        const band = ageBandFromRange(ageRange?.lowerBound, ageRange?.upperBound);
        return band ? { status: 'range', band } : UNAVAILABLE;
      }
      const result = await plugin.requestAgeRange({ ageGates: [AGE_SIGNAL.TEEN_FROM, AGE_SIGNAL.ADULT_FROM] });
      const status: string = result.status;
      if (status === NOT_SHARED) return { status: 'declined' };
      if (status !== SHARED) return UNAVAILABLE;
      const band = ageBandFromRange(result.ageRange?.lowerBound, result.ageRange?.upperBound);
      return band ? { status: 'range', band } : UNAVAILABLE;
    } catch {
      return UNAVAILABLE;
    }
  };
}

export type NativeAgeSignalLoader = (platform: NativePlatform) => Promise<(mode: AgeSignalMode) => Promise<AgeSignal>>;

let loadedNative: ReturnType<NativeAgeSignalLoader> | null = null;

/** Carrega o plugin na primeira vez em que ele é necessário (não entra no pacote inicial do jogo). */
const loadNativeAgeSignal: NativeAgeSignalLoader = (platform) => {
  loadedNative ??= import('@capawesome/capacitor-age-signals').then(({ AgeSignals }) => nativeAgeSignal({ plugin: AgeSignals, platform }));
  return loadedNative;
};

/** A faixa de idade que a loja informa (ver o topo do arquivo). `env` e `load` existem para os testes. */
export async function readAgeSignal(
  mode: AgeSignalMode = 'silent',
  env: StoreEnvironment = storeEnvironment(),
  load: NativeAgeSignalLoader = loadNativeAgeSignal,
): Promise<AgeSignal> {
  const backend = storeBackend(env);
  if (backend === 'sandbox') return sandboxAgeSignal();
  if (backend !== 'native' || env.platform === null) return UNAVAILABLE;
  try {
    return await (await load(env.platform))(mode);
  } catch {
    return UNAVAILABLE;
  }
}
