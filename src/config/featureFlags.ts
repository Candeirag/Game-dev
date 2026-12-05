/**
 * Feature flags: o único lugar que liga e desliga o que ainda não está pronto.
 *
 * Cada fase que começa algo que o jogador ainda não deve ver (uma tela de loja,
 * um botão de compra, um anúncio) esconde isso atrás de uma flag daqui e só a
 * liga quando a parte estiver completa. Regras:
 *
 * - Tudo nasce desligado. `tests/featureFlags.test.ts` falha se alguma flag for
 *   para a `main` ligada sem o teste ser atualizado de propósito.
 * - A interface e a store perguntam a `isFeatureEnabled`; ninguém espalha
 *   `if (false)` nem constantes próprias pelo código.
 * - O motor do jogo (`src/engine`) não lê flags: regra de jogo não depende de
 *   loja, anúncio ou versão paga.
 * - Para testar uma parte escondida sem mexer neste arquivo, ligue a flag no
 *   servidor de desenvolvimento: `VITE_FEATURE_FLAGS=premium,ads npm run dev`
 *   (ver `.env.example`). No build de produção a variável é ignorada: um
 *   `.env.local` esquecido não publica o jogo com uma flag ligada.
 * - O build de teste (Fase 9) é a única outra porta: `npm run build:teste` (o Vite no modo
 *   `sandbox`) lê a lista de `.env.sandbox`, que é versionado, e gera o mesmo jogo do build de
 *   produção com a monetização ligada, para testar no navegador e no aparelho. O modo tem de ser
 *   pedido pelo nome na linha de comando: `npm run build` nunca passa por ele. Ligar a flag não
 *   liga cobrança: enquanto `STORE_MODE` (`src/config/store.ts`) for `'sandbox'`, a loja é a
 *   simulada e nada é cobrado.
 * - Um recurso premium pede as duas coisas: a flag `premium` (o build) e o direito de compra no
 *   aparelho. A flag sozinha não dá nada a ninguém.
 */
export const FEATURE_FLAGS = {
  /** Versão paga do jogo e tudo o que só ela libera. */
  premium: false,
  /** Anúncios (intervalos entre temporadas e recompensas por assistir). */
  ads: false,
  /** Conquistas das lojas (Game Center, no iPhone; Play Jogos, no Android). */
  storeAchievements: false,
  /** Loja: itens de visual e pacotes de dinheiro do jogo. */
  shop: false,
} as const satisfies Readonly<Record<string, boolean>>;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

export const FEATURE_FLAG_NAMES = Object.keys(FEATURE_FLAGS) as FeatureFlag[];

/**
 * Aplica a lista de flags ligadas por fora (nomes separados por vírgula) sobre os valores
 * deste arquivo. Nomes desconhecidos são ignorados; nada aqui desliga uma flag.
 */
export function resolveFeatureFlags(overrides: string | undefined): Readonly<Record<FeatureFlag, boolean>> {
  const on = new Set(
    (overrides ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
  );
  return Object.fromEntries(FEATURE_FLAG_NAMES.map((name) => [name, FEATURE_FLAGS[name] || on.has(name)])) as Record<FeatureFlag, boolean>;
}

/** O modo do Vite que gera o build de teste (`vite build --mode sandbox`, com o `.env.sandbox`). */
export const SANDBOX_BUILD_MODE = 'sandbox';

/**
 * As flags que valem neste build: a lista de fora só é aceita fora da produção e no build de teste.
 * O build de teste também é um build de produção (`PROD` é verdadeiro: sem catálogo, sem ferramentas
 * de desenvolvimento); o que o separa é o modo.
 */
export function activeFeatureFlags(env: { PROD: boolean; MODE?: string; VITE_FEATURE_FLAGS?: string }): Readonly<Record<FeatureFlag, boolean>> {
  const acceptsOverrides = !env.PROD || env.MODE === SANDBOX_BUILD_MODE;
  return resolveFeatureFlags(acceptsOverrides ? env.VITE_FEATURE_FLAGS : undefined);
}

const ACTIVE = activeFeatureFlags(import.meta.env);

/** A parte protegida por esta flag pode aparecer para o jogador? */
export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return ACTIVE[flag];
}
