import { defineConfig } from '@playwright/test';

/**
 * Testes no navegador (pasta e2e): o fluxo principal do jogo e a conferência visual das telas.
 *
 * Rodam contra o build de produção servido pelo `vite preview`, que é o que vai para o aplicativo.
 * Os prints das telas ficam em test-results/telas (fora do repositório).
 *
 * São dois builds, cada um com o seu servidor e o seu projeto:
 *
 * - `jogo`: o build de produção (`npm run build`, em `dist`), com tudo o que está em `e2e/` menos a
 *   pasta `e2e/loja/`. É o jogo como ele é publicado: flags desligadas.
 * - `loja`: o build de teste (modo `sandbox`, em `dist-sandbox`), só com os specs de `e2e/loja/`. É o
 *   único build em que o premium, os anúncios e a loja aparecem (`src/config/featureFlags.ts`); as
 *   telas da monetização não existem no build de produção, então é aqui que elas são conferidas.
 *
 * O build de teste vai para uma pasta própria para não trocar os arquivos que o outro servidor está
 * servindo. Os tipos já foram conferidos pelo primeiro servidor (o mesmo `tsc -b` do `npm run build`):
 * o segundo só empacota. Os servidores sobem um depois do outro, na ordem da lista.
 *
 * Portas e pastas podem ser trocadas por variável de ambiente (`E2E_PORT`, `E2E_DIST`,
 * `E2E_LOJA_PORT`, `E2E_LOJA_DIST`), para duas rodadas ao mesmo tempo na mesma máquina não disputarem
 * o servidor nem a pasta do build. Sem elas, vale o de sempre (`dist` na 4317, `dist-sandbox` na 4318).
 */
const PORT = Number(process.env.E2E_PORT ?? 4317);
const DIST_DIR = process.env.E2E_DIST ?? 'dist';
const SANDBOX_PORT = Number(process.env.E2E_LOJA_PORT ?? 4318);
const SANDBOX_DIR = process.env.E2E_LOJA_DIST ?? 'dist-sandbox';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/playwright',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Gravar rastro de tudo custa caro; para depurar uma falha, rode o teste de novo com --trace on.
    trace: 'off',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'jogo', testIgnore: '**/loja/**' },
    { name: 'loja', testMatch: '**/loja/**/*.spec.ts', use: { baseURL: `http://localhost:${SANDBOX_PORT}` } },
  ],
  webServer: [
    {
      command: `npx tsc -b && npx vite build --outDir ${DIST_DIR} && npx vite preview --outDir ${DIST_DIR} --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `npx vite build --mode sandbox --outDir ${SANDBOX_DIR} && npx vite preview --outDir ${SANDBOX_DIR} --port ${SANDBOX_PORT} --strictPort`,
      url: `http://localhost:${SANDBOX_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
