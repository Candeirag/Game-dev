/**
 * Responsáveis no build de teste (Fase 9): criar o PIN (digitado duas vezes), mudar as compras e os
 * anúncios só com o PIN, o bloqueio depois de cinco PINs errados (com a contagem em texto) e a faixa
 * de idade que a loja informa (escolhida no painel "Modo de teste" de Ajustes). A recusa da compra
 * bloqueada e a compra do adulto sem PIN são conferidas na própria Loja.
 */
import { expect, type Page, test } from '@playwright/test';
import { vigiarErros } from '../apoio';
import {
  PIN,
  abrirAjustesDoMenu,
  abrirResponsaveis,
  criarPin,
  digitarPin,
  responsaveisGravados,
  semearResponsaveis,
  virarTemporada,
} from './apoio-responsaveis';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

test('criar o PIN: digitado duas vezes, e os dois têm de ser iguais', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  const principal = page.getByRole('main');
  await expect(principal).toContainText('controla as compras e os anúncios deste aparelho');
  await expect(principal).toContainText('barreira para o dia a dia, não um cofre');
  await expect(principal).toContainText('Nenhum PIN criado.');
  await expect(principal).toContainText('A loja não informou');
  // Sem PIN, nada muda: as regras aparecem como texto, não como escolha.
  await expect(principal.getByRole('radiogroup')).toHaveCount(0);

  await page.getByRole('button', { name: 'Criar PIN', exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Criar PIN' });
  await digitarPin(dialogo, PIN);
  await expect(dialogo).toContainText('Digite o PIN novo mais uma vez');
  await digitarPin(dialogo, '2468');
  await expect(dialogo).toContainText('Os dois PINs digitados não são iguais');
  await expect(dialogo).toContainText('Passo 1 de 2');
  await digitarPin(dialogo, PIN);
  await digitarPin(dialogo, PIN);
  await expect(dialogo).toHaveCount(0);
  await expect(principal.getByRole('status').filter({ hasText: 'PIN criado.' })).toBeVisible();
  await expect(principal).toContainText('PIN criado neste aparelho.');
  await expect(principal.getByRole('button', { name: 'Trocar PIN' })).toBeVisible();
  await expect(principal.getByRole('button', { name: 'Esqueci o PIN' })).toBeVisible();
  // Criar o PIN não muda as regras: as compras continuam pedindo o PIN.
  await expect(principal.getByRole('radiogroup', { name: 'Compras' }).getByRole('radio', { name: 'Pedir o PIN' })).toBeChecked();
  expect((await responsaveisGravados(page)).pin).not.toBeNull();
  expect(erros).toEqual([]);
});

test('bloquear as compras pede o PIN, e a loja recusa', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  await criarPin(page);
  const compras = page.getByRole('radiogroup', { name: 'Compras' });
  await compras.getByRole('radio', { name: 'Bloquear' }).click();
  // A mudança espera o PIN: até lá, nada mudou.
  const dialogo = page.getByRole('dialog', { name: 'Mudar as compras' });
  await expect(dialogo).toBeVisible();
  await expect(compras.getByRole('radio', { name: 'Pedir o PIN' })).toBeChecked();
  await digitarPin(dialogo, PIN);
  await expect(dialogo).toHaveCount(0);
  await expect(compras.getByRole('radio', { name: 'Bloquear' })).toBeChecked();
  await expect(page.getByRole('main')).toContainText('Nenhuma compra: a loja do jogo recusa.');
  await expect(page.getByRole('main')).toContainText('Hoje: as compras estão bloqueadas.');
  expect((await responsaveisGravados(page)).purchases).toBe('blocked');

  // Na Loja, o cartão diz que as compras estão bloqueadas e o botão de comprar fica parado.
  await abrirLoja(page);
  await expect(page.getByRole('main')).toContainText('Compras bloqueadas pelos responsáveis neste aparelho.');
  await expect(page.getByRole('main').getByRole('button', { name: 'Comprar', exact: true }).first()).toBeDisabled();
  expect(erros).toEqual([]);
});

test('bloquear os anúncios: a virada de temporada não oferece anúncio nenhum', async ({ page }) => {
  const erros = vigiarErros(page);
  // Mesmo com os anúncios aceitos neste aparelho, o bloqueio dos responsáveis vale por cima.
  await semearResponsaveis(page, { adConsent: 'granted' });
  await abrirResponsaveis(page);
  await criarPin(page);
  const anuncios = page.getByRole('radiogroup', { name: 'Anúncios' });
  await anuncios.getByRole('radio', { name: 'Bloquear' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Mudar os anúncios' });
  await digitarPin(dialogo, PIN);
  await expect(dialogo).toHaveCount(0);
  await expect(anuncios.getByRole('radio', { name: 'Bloquear' })).toBeChecked();
  await expect(page.getByRole('main')).toContainText('Nenhum anúncio aparece, nem os que dão recompensa.');

  await virarTemporada(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole('dialog', { name: 'Anúncio' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Anúncios no jogo' })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('cinco PINs errados bloqueiam o PIN, com a contagem em texto', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  await criarPin(page);
  await page.getByRole('radiogroup', { name: 'Compras' }).getByRole('radio', { name: 'Liberar' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Mudar as compras' });
  for (const restam of [4, 3, 2]) {
    await digitarPin(dialogo, '0000');
    await expect(dialogo).toContainText(`PIN errado. Restam ${restam} tentativas antes do bloqueio.`);
  }
  await digitarPin(dialogo, '0000');
  await expect(dialogo).toContainText('PIN errado. Resta 1 tentativa antes do bloqueio.');
  await digitarPin(dialogo, '0000');
  await expect(dialogo).toContainText(/Tentativas erradas demais\. O PIN volta a ser aceito em (1 minuto|\d+ segundos)\./);
  // Bloqueado, as teclas ficam desativadas: nem o PIN certo entra.
  await expect(dialogo.getByRole('button', { name: '1', exact: true })).toBeDisabled();
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  // Fora do diálogo, a tela continua contando, e a regra não mudou.
  const principal = page.getByRole('main');
  await expect(principal.getByRole('status').filter({ hasText: 'Tentativas erradas demais' })).toBeVisible();
  const antes = await principal.getByRole('status').filter({ hasText: 'Tentativas erradas demais' }).textContent();
  await page.waitForTimeout(2100);
  const depois = await principal.getByRole('status').filter({ hasText: 'Tentativas erradas demais' }).textContent();
  expect(depois).not.toBe(antes);
  await expect(page.getByRole('radiogroup', { name: 'Compras' }).getByRole('radio', { name: 'Pedir o PIN' })).toBeChecked();
  expect((await responsaveisGravados(page)).purchases).toBe('ask');
  expect(erros).toEqual([]);
});

test('com um adulto informado pela loja e sem PIN, comprar não pede o PIN', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirAjustesDoMenu(page);
  const painel = page.getByRole('main');
  const idade = painel.getByRole('radiogroup', { name: 'Faixa de idade que a loja informa' });
  await expect(idade.getByRole('radio', { name: 'Não informada' })).toBeChecked();
  await idade.getByRole('radio', { name: 'Adulto' }).click();
  await expect(painel.getByRole('status').filter({ hasText: 'A loja de teste agora informa: Adulto.' })).toBeVisible();
  await expect(idade.getByRole('radio', { name: 'Adulto' })).toBeChecked();
  await page.getByRole('button', { name: 'Abrir Responsáveis' }).click();
  const principal = page.getByRole('main');
  await expect(principal).toContainText('Adulto (18 anos ou mais)');
  await expect(principal).toContainText('Nenhum PIN criado.');
  await expect(principal).toContainText('Hoje: as compras não pedem o PIN.');

  // Na Loja, depois da confirmação a compra vai direto para a loja de teste, sem o teclado do PIN.
  await abrirLoja(page);
  await page.getByRole('main').getByRole('button', { name: 'Comprar', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Comprar', exact: true }).click();
  const folha = page.getByRole('dialog', { name: 'Compra de teste' });
  await expect(folha).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'PIN dos responsáveis' })).toHaveCount(0);
  await folha.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('dialog', { name: 'Compra concluída' })).toBeVisible();
  expect(erros).toEqual([]);
});

/** Abre a Loja do menu inicial. */
async function abrirLoja(page: Page): Promise<void> {
  await page.goto('/#/menu/loja');
  await expect(page.getByRole('heading', { name: 'Loja', level: 1 })).toBeVisible();
}
