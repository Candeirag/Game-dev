/**
 * Anúncios no build de teste (Fase 9): o cartão de consentimento antes do primeiro anúncio, o anúncio
 * de teste entre temporadas (marcado, com fechar sempre ativo e "Denunciar anúncio"), a retirada do
 * consentimento com um toque e o estorno simulado pelo painel "Modo de teste" de Ajustes.
 *
 * O anúncio entre temporadas aparece na virada (assinar o contrato no fechamento), a partir da
 * terceira temporada da carreira; o save do fechamento da 6ª serve para isso.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { irPara, vigiarErros } from '../apoio';
import {
  abrirAjustesDoMenu,
  abrirSaveDoFechamento,
  gravarCompraDeTeste,
  registroDeAnuncios,
  responsaveisGravados,
  semearResponsaveis,
  virarTemporada,
} from './apoio-responsaveis';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

test('consentimento recusado: a virada de temporada não mostra anúncio', async ({ page }) => {
  const erros = vigiarErros(page);
  await virarTemporada(page);
  // Antes do primeiro anúncio, o cartão: aceitar e recusar lado a lado, sem prêmio por aceitar.
  const cartao = page.getByRole('dialog', { name: 'Anúncios no jogo' });
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText('não personalizados');
  await expect(cartao).toContainText('Aceitar não dá prêmio');
  await expect(cartao).toContainText('Ajustes > Privacidade e anúncios');
  const aceitar = cartao.getByRole('button', { name: 'Aceitar anúncios' });
  const recusar = cartao.getByRole('button', { name: 'Recusar anúncios' });
  const [caixaAceitar, caixaRecusar] = await Promise.all([aceitar.boundingBox(), recusar.boundingBox()]);
  expect(caixaAceitar?.height).toBe(caixaRecusar?.height);
  await recusar.click();
  await expect(cartao).toHaveCount(0);
  // Recusado, nada aparece: nem o anúncio de teste, nem o cartão de novo.
  await page.waitForTimeout(1500);
  await expect(page.getByRole('dialog', { name: 'Anúncio' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Anúncios no jogo' })).toHaveCount(0);
  expect((await responsaveisGravados(page)).adConsent).toBe('denied');
  // Dá para mudar de ideia em Ajustes, sem PIN.
  await irParaPrivacidadeNaCarreira(page);
  await expect(page.getByRole('main')).toContainText('Anúncios recusados');
  await expect(page.getByRole('button', { name: 'Aceitar anúncios' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('abrir um save da mesma carreira um ano à frente não pergunta pelos anúncios: só a virada pergunta', async ({ page }) => {
  const erros = vigiarErros(page);
  await virarTemporada(page);
  const cartao = page.getByRole('dialog', { name: 'Anúncios no jogo' });
  await expect(cartao).toBeVisible();
  // Fechado sem resposta: a pergunta fica para a próxima virada.
  await cartao.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(cartao).toHaveCount(0);
  // O ano novo vai para o Slot 1.
  await irPara(page, 'Saves');
  const slot1 = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Slot 1' });
  await slot1.getByRole('button', { name: 'Salvar aqui' }).click();
  await expect(page.getByRole('main')).toContainText('Carreira salva em Slot 1.');
  // De volta ao fechamento do ano de antes, carregar o Slot 1 troca a temporada da mesma carreira sem
  // virada nenhuma: o cartão não aparece (antes, a troca de temporada bastava para perguntar).
  await abrirSaveDoFechamento(page);
  await irPara(page, 'Saves');
  await slot1.getByRole('button', { name: 'Carregar' }).click();
  await expect(page.getByRole('banner').first()).toContainText('Etapa 1 de');
  await page.waitForTimeout(1500);
  await expect(cartao).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('o anúncio de teste entre temporadas é marcado, fecha a qualquer hora e aceita denúncia', async ({ page }) => {
  const erros = vigiarErros(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await virarTemporada(page);
  const anuncio = page.getByRole('dialog', { name: 'Anúncio' });
  await expect(anuncio).toBeVisible();
  await expect(anuncio).toContainText('Anúncio de teste');
  await expect(anuncio).toContainText('Modo de teste: nada é anunciado');
  // Fechar está lá desde o primeiro instante, ativo, com o nome escrito.
  const fechar = anuncio.getByRole('button', { name: 'Fechar', exact: true });
  await expect(fechar).toBeEnabled();
  const caixa = await fechar.boundingBox();
  expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44);
  await expect(anuncio).toContainText(/O anúncio termina em \d segundos?\. Pode fechar quando quiser\./);
  // A denúncia fica registrada no aparelho e mostra o contato.
  await anuncio.getByRole('button', { name: 'Denunciar anúncio' }).click();
  await expect(anuncio.getByRole('button', { name: 'Denúncia registrada' })).toBeDisabled();
  await expect(anuncio).toContainText('Para contar o que houve, escreva para');
  expect((await registroDeAnuncios(page))?.reports).toHaveLength(1);
  // A contagem termina e o anúncio fecha.
  await expect(anuncio).toContainText('O anúncio terminou. Pode fechar.', { timeout: 10_000 });
  await fechar.click();
  await expect(anuncio).toHaveCount(0);
  // A denúncia aparece em Privacidade e anúncios.
  await irParaPrivacidadeNaCarreira(page);
  await expect(page.getByRole('main')).toContainText('1 denúncia de anúncio registrada neste aparelho');
  expect(erros).toEqual([]);
});

test('retirar o consentimento é um toque, sem PIN', async ({ page }) => {
  const erros = vigiarErros(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await abrirAjustesDoMenu(page);
  await page.getByRole('button', { name: 'Abrir Privacidade e anúncios' }).click();
  await expect(page.getByRole('heading', { name: 'Privacidade e anúncios', level: 1 })).toBeVisible();
  const principal = page.getByRole('main');
  await expect(principal).toContainText('Anúncios aceitos');
  await principal.getByRole('button', { name: 'Retirar o consentimento' }).click();
  await expect(principal).toContainText('Anúncios recusados');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await responsaveisGravados(page)).adConsent).toBe('denied');
  expect(erros).toEqual([]);
});

test('"Denunciar anúncio" fica em Privacidade e anúncios, fora do anúncio (o de verdade não tem botão do jogo)', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirAjustesDoMenu(page);
  await page.getByRole('button', { name: 'Abrir Privacidade e anúncios' }).click();
  const principal = page.getByRole('main');
  // A primeira linha não diz mais que "tudo fica no aparelho": logo abaixo vem o que sai dele.
  await expect(principal).not.toContainText('Tudo fica neste aparelho');
  await expect(principal).toContainText('O jogo não tem conta: o que fica e o que sai do aparelho');
  await expect(principal).toContainText('Nenhuma denúncia de anúncio feita neste aparelho.');
  const entreTemporadas = principal.getByRole('button', { name: 'Denunciar o anúncio entre temporadas' });
  const comRecompensa = principal.getByRole('button', { name: 'Denunciar um anúncio com recompensa' });
  // Os dois com o mesmo peso (a mesma altura).
  const [a, b] = await Promise.all([entreTemporadas.boundingBox(), comRecompensa.boundingBox()]);
  expect(a?.height).toBe(b?.height);
  await comRecompensa.click();
  await expect(principal.getByRole('status').filter({ hasText: 'Denúncia registrada neste aparelho' })).toContainText('escreva para');
  await expect(principal).toContainText('1 denúncia de anúncio registrada neste aparelho');
  expect((await registroDeAnuncios(page))?.reports).toEqual([expect.objectContaining({ format: 'rewarded' })]);
  // O canal de denúncia diz onde o botão está.
  await principal.getByRole('tab', { name: 'Contato e denúncia', exact: true }).click();
  await expect(principal).toContainText('"Denunciar anúncio", em Ajustes > Privacidade e anúncios');
  expect(erros).toEqual([]);
});

test('o estorno simulado no painel de teste tira a compra do aparelho', async ({ page }) => {
  const erros = vigiarErros(page);
  await gravarCompraDeTeste(page, 'capacete-mare');
  // Na Loja, o capacete aparece como comprado.
  await page.goto('/#/menu/loja?tab=visual');
  await expect(cartaoDaLoja(page, 'Capacete Maré')).toContainText('Comprado');
  await abrirAjustesDoMenu(page);
  const painel = page.getByRole('main');
  const restaurar = painel.getByRole('button', { name: 'Restaurar compras' });
  // A compra chegou ao aparelho: "Restaurar compras" a confirma.
  await restaurar.click();
  await expect(painel.getByRole('status').filter({ hasText: 'Valendo neste aparelho' })).toContainText('Capacete');
  const compra = painel.getByRole('listitem').filter({ hasText: 'teste-000001' });
  await expect(compra).toContainText('Comprado');
  await compra.getByRole('button', { name: 'Simular estorno' }).click();
  await expect(painel.getByRole('status').filter({ hasText: 'Estorno simulado' })).toBeVisible();
  await expect(compra).toHaveCount(0);
  await expect(painel).toContainText('Nenhuma compra na loja de teste.');
  // Estornada, a compra não volta mais: restaurar não acha nada.
  await restaurar.click();
  await expect(painel.getByRole('status').filter({ hasText: 'não tem o Dinastia nem itens de visual' })).toBeVisible();
  // E a Loja volta a oferecer o capacete.
  await page.goto('/#/menu/loja?tab=visual');
  const cartao = cartaoDaLoja(page, 'Capacete Maré');
  await expect(cartao.getByRole('button', { name: 'Comprar', exact: true })).toBeVisible();
  await expect(cartao).not.toContainText('Comprado');
  expect(erros).toEqual([]);
});

/** Dentro da carreira: Ajustes → Privacidade e anúncios. */
async function irParaPrivacidadeNaCarreira(page: Page): Promise<void> {
  await irPara(page, 'Ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir Privacidade e anúncios' }).click();
  await expect(page.getByRole('heading', { name: 'Privacidade e anúncios', level: 1 })).toBeVisible();
}

/** O cartão de um produto da Loja, pelo nome. */
function cartaoDaLoja(page: Page, nome: string): Locator {
  return page
    .getByRole('main')
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: nome, exact: true }) });
}
