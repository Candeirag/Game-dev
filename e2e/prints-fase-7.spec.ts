/**
 * Prints da Fase 7 para o PR (docs/fase-7/prints): as metas no painel (piloto e dirigente), a tela do
 * momento marcante (primeira vitória e primeiro título), a cerimônia de premiação, o currículo de
 * prêmios, as conquistas com os capacetes, o Hall da Fama e o menu inicial com os dois atalhos, na
 * tela deitada (844×390) e em pé (390×844).
 *
 * Não fazem parte da verificação: só rodam a pedido, com
 *   PRINTS=1 npx playwright test e2e/prints-fase-7.spec.ts --trace off
 *
 * Os saves (tests/fixtures/v10 e v11) têm semente fixa, então as telas são sempre as mesmas.
 */
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { SAVES, abrirSave, irPara } from './apoio';

const PASTA = 'docs/fase-7/prints';

test.skip(!process.env.PRINTS, 'só a pedido: PRINTS=1 gera os prints do PR em docs/fase-7/prints');

/** Print do que está na tela (sem rolar), depois que as entradas em curso terminam. */
async function fotografar(page: Page, nome: string): Promise<void> {
  mkdirSync(PASTA, { recursive: true });
  await page.waitForTimeout(400);
  await page.evaluate(async () => {
    const running = document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
  });
  await page.screenshot({ path: `${PASTA}/${nome}.png` });
}

/** Rola até o elemento ficar logo abaixo do cabeçalho fixo. */
async function noAlto(alvo: Locator): Promise<void> {
  await alvo.evaluate((elemento) => {
    const header = [...document.querySelectorAll('header')].find((h) => getComputedStyle(h).position === 'sticky');
    const margem = (header?.getBoundingClientRect().bottom ?? 0) + 8;
    window.scrollBy({ top: elemento.getBoundingClientRect().top - margem, behavior: 'instant' });
  });
}

/** Fecha o aviso de importação e espera os avisos de conquista saírem (cobririam o print). */
async function semAvisos(page: Page): Promise<void> {
  const aviso = page.getByRole('button', { name: 'Fechar aviso' });
  await aviso.waitFor({ timeout: 3_000 }).catch(() => undefined);
  if (await aviso.count()) await aviso.click();
  await expect(page.locator('[data-transient]')).toHaveCount(0, { timeout: 10_000 });
}

/** Abre o save sem avisos na tela (com um momento marcante, eles esperam o jogador fechá-lo). */
async function abrir(page: Page, arquivo: string): Promise<void> {
  await abrirSave(page, arquivo);
  await semAvisos(page);
}

for (const formato of [
  { nome: 'deitado', width: 844, height: 390, prefixo: '' },
  { nome: 'em-pe', width: 390, height: 844, prefixo: 'em-pe-' },
] as const) {
  test.describe(`tela ${formato.nome} (${formato.width}×${formato.height})`, () => {
    test.use({ viewport: { width: formato.width, height: formato.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const nome = (n: string) => `${formato.prefixo}${n}`;

    test('metas no painel: o olheiro, o patrocinador e o longo prazo', async ({ page }) => {
      await abrir(page, SAVES.metasComOlheiro);
      const metas = page.getByRole('main').getByText('Esta etapa', { exact: true });
      await expect(metas).toBeVisible();
      await noAlto(metas);
      await fotografar(page, nome('01-painel-metas'));
    });

    test('momentos marcantes: a primeira vitória e o primeiro título', async ({ page }) => {
      test.setTimeout(120_000);
      await abrir(page, SAVES.momentoPrimeiraVitoria);
      await expect(page.getByRole('main').getByRole('heading', { name: 'Primeira vitória', level: 2 })).toBeVisible();
      await fotografar(page, nome('02-momento-primeira-vitoria'));
      await abrir(page, SAVES.fimDeTemporadaComPremios);
      await expect(page.getByRole('main').getByRole('heading', { name: 'Primeiro título', level: 2 })).toBeVisible();
      await fotografar(page, nome('03-momento-primeiro-titulo'));
    });

    test('cerimônia de premiação e o currículo de prêmios', async ({ page }) => {
      test.setTimeout(120_000);
      await abrir(page, SAVES.fimDeTemporadaComPremios);
      await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
      // Fechado o momento, os avisos que esperavam por ele aparecem no painel; o print é da cerimônia.
      await semAvisos(page);
      const principal = page.getByRole('main');
      await principal.getByRole('link', { name: /Cerimônia de premiação/ }).click();
      await expect(page.getByRole('heading', { name: 'Prêmios do ano', level: 1 })).toBeVisible();
      await fotografar(page, nome('04-cerimonia-premios'));
      await irPara(page, 'Histórico');
      const premios = principal.getByText(/^Prêmios · \d+$/);
      await expect(premios).toBeVisible();
      await noAlto(premios);
      await fotografar(page, nome('05-curriculo-premios'));
    });

    test('conquistas, capacetes e Hall da Fama', async ({ page }) => {
      test.setTimeout(120_000);
      await abrir(page, SAVES.segundaGeracao);
      await irPara(page, 'Conquistas');
      await expect(page.getByRole('heading', { name: 'Conquistas', level: 1 })).toBeVisible();
      await fotografar(page, nome('06-conquistas'));
      await noAlto(page.getByRole('main').getByText(/^Superação · /));
      await fotografar(page, nome('07-conquistas-superacao'));
      await irPara(page, 'Hall da Fama');
      await expect(page.getByRole('heading', { name: 'Hall da Fama', level: 1 })).toBeVisible();
      await fotografar(page, nome('08-hall-da-fama'));
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Hall da Fama' })).toBeVisible();
      await fotografar(page, nome('09-menu-inicial'));
    });

    test('metas do dirigente', async ({ page }) => {
      await abrir(page, SAVES.dirigenteComFilhoPiloto);
      const metas = page.getByRole('main').getByText('Esta etapa', { exact: true });
      await expect(metas).toBeVisible();
      await noAlto(metas);
      await fotografar(page, nome('10-painel-metas-dirigente'));
    });
  });
}
