/**
 * O build de teste da monetização (Fase 9): o mesmo jogo do build de produção, gerado no modo
 * `sandbox` do Vite, com o premium, os anúncios e a loja ligados pelo `.env.sandbox`. Os specs desta
 * pasta rodam no projeto `loja` do Playwright, contra esse build (ver `playwright.config.ts`).
 *
 * Aqui só a abertura: o build de teste sobe, é mesmo o de teste e chega ao menu principal sem erro.
 * As telas da loja, dos responsáveis e dos anúncios entram em specs próprios, nesta mesma pasta.
 */
import { expect, test } from '@playwright/test';
import { vigiarErros } from '../apoio';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

test('o build de teste abre o menu principal sem erro de console', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nova carreira' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: /Apex/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test('o servidor desta pasta serve o build de teste, com as flags da monetização no pacote', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nova carreira' })).toBeVisible();
  // O Vite grava o modo e as variáveis `VITE_*` no pacote. Se este servidor estivesse servindo o build
  // de produção (porta trocada, pasta errada), a lista do `.env.sandbox` não estaria em arquivo nenhum
  // e os specs da loja passariam sem ver tela nenhuma da monetização. Os arquivos são os que o
  // navegador de fato baixou para chegar ao menu, venham do HTML ou de um `import()`.
  const pacotes = await page.evaluate(async () => {
    const enderecos = performance
      .getEntriesByType('resource')
      .map((recurso) => recurso.name)
      .filter((endereco) => /\.js(\?|$)/.test(endereco));
    const textos = await Promise.all([...new Set(enderecos)].map((endereco) => fetch(endereco).then((resposta) => resposta.text())));
    return textos.join('\n');
  });
  expect(pacotes).toContain('premium,ads,shop');
  // O minificador escolhe as aspas: vale qualquer uma.
  expect(pacotes).toMatch(/MODE["']?:\s*["'`]sandbox["'`]/);
});
