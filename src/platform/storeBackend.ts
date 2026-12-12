/**
 * Quem atende compras, anúncios e sinal de idade (Fase 9): a decisão fica num lugar só, para as três
 * pontes (`purchases.ts`, `ads.ts`, `ageSignal.ts`) nunca discordarem.
 *
 * - `STORE_MODE === 'sandbox'` (o que vale hoje): tudo é simulado dentro do jogo, no navegador e no
 *   aparelho. Nada é cobrado, nenhum anúncio de verdade aparece e nenhum plugin de loja é carregado.
 * - `STORE_MODE === 'live'` dentro do aplicativo: os plugins das lojas.
 * - `STORE_MODE === 'live'` no navegador: nada. Os plugins têm um "falso de navegador" que mente
 *   (compra aprovada, recompensa vazia, rastreamento autorizado); por isso eles nem são carregados
 *   fora do aparelho, e a ponte responde "indisponível".
 */
import { STORE_MODE } from '@/config/store';
import { type NativePlatform, nativePlatform } from './native';

export type StoreBackend = 'sandbox' | 'native' | 'none';

export interface StoreEnvironment {
  mode: 'sandbox' | 'live';
  /** O sistema do aparelho; null no navegador e nos testes. */
  platform: NativePlatform | null;
}

/** O ambiente de agora. Os testes passam um ambiente montado à mão. */
export function storeEnvironment(): StoreEnvironment {
  return { mode: STORE_MODE, platform: nativePlatform() };
}

export function storeBackend(env: StoreEnvironment = storeEnvironment()): StoreBackend {
  if (env.mode === 'sandbox') return 'sandbox';
  return env.platform === null ? 'none' : 'native';
}
