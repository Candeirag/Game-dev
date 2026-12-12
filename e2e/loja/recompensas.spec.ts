/**
 * Recompensas de anúncio e anúncio entre temporadas no build de teste (Fase 9):
 *
 * - a ficha de revisão é ganha entre etapas, com o cartão de consentimento antes do primeiro anúncio;
 *   na corrida, depois de um lance que deu errado, "Rever o lance" volta a corrida ao lance, e entre
 *   a largada e a bandeirada nenhum anúncio aparece (critério do dono);
 * - no premium, a proposta de patrocínio a mais vem sem anúncio, e a ficha ainda pede o anúncio;
 * - no fechamento da temporada, o aviso do anúncio curto perto de "Assinar" e o anúncio, que fecha a
 *   qualquer hora; com o premium, nem aviso nem anúncio.
 *
 * O lance que dá errado é sempre o mesmo: o save do rival do kart (semente fixa) na 4ª etapa, largando
 * com "Arriscar por dentro" depois do treino e da classificação padrão (a conta foi feita com o motor;
 * "Ir por fora" também dá errado e "Segurar a posição" dá certo).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { abrirSave, conferirTela, escolherOpcao, irPara, responderLance, responderLances, tarjaDoLance, vigiarErros } from '../apoio';
import { abrirSaveDoFechamento, gravarCompraDeTeste, semearResponsaveis } from './apoio-responsaveis';

/** Piloto da Fórmula Júnior entre a 3ª e a 4ª etapa, com um cartão de cadeia pendente. */
const SAVE_DO_LANCE = 'tests/fixtures/v13/historia-rival-do-kart-nas-formulas.json';
/** Kart entre etapas, sem decisão pendente e com uma proposta de patrocínio a mais por receber. */
const SAVE_DA_PROPOSTA = 'tests/fixtures/v2/kart-pending-events.json';
/** Kart entre a 1ª e a 2ª etapa, com uma fratura que deixa o piloto 3 etapas fora (gerado pelo motor). */
const SAVE_DA_LESAO = 'e2e/loja/saves/piloto-lesionado.json';
const AVISO = 'Antes da próxima temporada aparece um anúncio curto.';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

interface Vigia {
  ligada: boolean;
  anuncios: string[];
}

/**
 * Anota todo diálogo de anúncio ("Anúncio", "Anúncios no jogo") que aparecer enquanto a vigia estiver
 * ligada, pelo DOM, a cada mudança: nem um anúncio que abrisse e fechasse no meio escaparia.
 */
async function vigiarAnuncios(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const janela = window as unknown as { __vigia?: Vigia };
    const vigia: Vigia = { ligada: false, anuncios: [] };
    janela.__vigia = vigia;
    const nome = (el: Element) => {
      const rotulo = el.getAttribute('aria-labelledby');
      return (el.getAttribute('aria-label') ?? (rotulo ? document.getElementById(rotulo)?.textContent : '') ?? '').trim();
    };
    new MutationObserver(() => {
      if (!vigia.ligada) return;
      for (const dialogo of document.querySelectorAll('[role="dialog"], dialog')) {
        const texto = nome(dialogo);
        if (/^Anúncio/.test(texto)) vigia.anuncios.push(texto);
      }
    }).observe(document, { childList: true, subtree: true, attributes: true });
  });
}

async function ligarVigia(page: Page, ligada: boolean): Promise<void> {
  await page.evaluate((valor) => {
    const vigia = (window as unknown as { __vigia?: Vigia }).__vigia;
    if (vigia) vigia.ligada = valor;
  }, ligada);
}

async function anunciosVistos(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __vigia?: Vigia }).__vigia?.anuncios ?? ['vigia ausente']);
}

/**
 * Abre um save e passa pelos momentos marcantes ainda não vistos (cada um abre antes do resto). O aviso
 * da importação espera os momentos: sai no fim, para não ficar por cima dos cartões nos prints.
 */
async function abrirSemMomentos(page: Page, arquivo: string): Promise<void> {
  await abrirSave(page, arquivo);
  const titulo = page.getByRole('main').getByRole('heading', { level: 1 }).first();
  for (let vistos = 0; vistos < 10; vistos++) {
    await titulo.waitFor();
    const texto = (await titulo.textContent()) ?? '';
    if (!texto.startsWith('Momento marcante')) break;
    await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
    await expect(titulo).not.toHaveText(texto);
  }
  const aviso = page.getByRole('button', { name: 'Fechar aviso' });
  if (await aviso.count()) await aviso.click();
}

/** Um cartão da tela pelo título. */
function cartao(page: Page, titulo: string): Locator {
  return page
    .getByRole('main')
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: titulo, exact: true }) });
}

/** Resolve as decisões pendentes da tela com a primeira escolha (a "natural") e fecha os desfechos. */
async function resolverDecisoes(page: Page): Promise<void> {
  const principal = page.getByRole('main');
  const escolhas = principal.getByRole('group', { name: 'Escolhas' });
  const seguir = principal.getByRole('button', { name: /^(Próxima decisão|Continuar)$/ });
  for (let vez = 0; vez < 12; vez++) {
    if (await escolhas.count()) {
      // Logo depois de a face trocar, o painel ignora o toque por um instante: toca até pegar.
      await expect(async () => {
        await escolhas.first().getByRole('button').first().click({ timeout: 2_000 });
        await expect(escolhas).toHaveCount(0, { timeout: 1_000 });
      }).toPass({ timeout: 20_000 });
    } else if (await seguir.count()) {
      await expect(async () => {
        await seguir.first().click({ timeout: 2_000 });
        await expect(seguir).toHaveCount(0, { timeout: 1_000 });
      }).toPass({ timeout: 20_000 });
    } else return;
  }
}

/** Os dois botões de uma escolha têm a mesma altura (o mesmo peso). */
async function mesmaAltura(a: Locator, b: Locator): Promise<void> {
  const [caixaA, caixaB] = await Promise.all([a.boundingBox(), b.boundingBox()]);
  expect(caixaA?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(caixaA?.height).toBe(caixaB?.height);
}

/** O anúncio com recompensa assistido até o fim: "Voltar ao jogo" entrega. */
async function assistirAteOFim(page: Page): Promise<void> {
  const anuncio = page.getByRole('dialog', { name: 'Anúncio', exact: true });
  await expect(anuncio).toBeVisible();
  await expect(anuncio.getByRole('button', { name: 'Fechar', exact: true })).toBeEnabled();
  await expect(anuncio).toContainText('Recompensa liberada', { timeout: 10_000 });
  await anuncio.getByRole('button', { name: 'Voltar ao jogo' }).click();
  await expect(anuncio).toHaveCount(0);
}

test('ficha de revisão entre etapas e "Rever o lance" na corrida, sem anúncio da largada à bandeirada', async ({ page }) => {
  test.setTimeout(180_000);
  const erros = vigiarErros(page);
  await vigiarAnuncios(page);
  await semearResponsaveis(page, { adConsent: 'unasked' });
  await abrirSemMomentos(page, SAVE_DO_LANCE);
  await irPara(page, 'Fim de semana');
  // As decisões vêm antes, sozinhas: com o cartão pendente, nenhum pedido de anúncio.
  await expect(page.getByRole('main').getByRole('group', { name: 'Escolhas' })).toBeVisible();
  await expect(cartao(page, 'Ficha de revisão')).toHaveCount(0);
  await resolverDecisoes(page);

  // O pedido da ficha: discreto, com "Agora não" do mesmo peso, e o anúncio só depois do consentimento.
  const ficha = cartao(page, 'Ficha de revisão');
  await expect(ficha).toContainText('Durante a corrida não aparece anúncio nenhum.');
  await expect(ficha).toContainText('Guarda 1 ficha de cada vez e revê 1 lance por corrida.');
  const assistir = ficha.getByRole('button', { name: 'Assistir a um anúncio: receber 1 ficha de revisão', exact: true });
  await mesmaAltura(assistir, ficha.getByRole('button', { name: 'Agora não', exact: true }));
  await assistir.click();
  const consentimento = page.getByRole('dialog', { name: 'Anúncios no jogo' });
  await expect(consentimento).toBeVisible();
  await consentimento.getByRole('button', { name: 'Aceitar anúncios' }).click();
  await assistirAteOFim(page);
  await expect(ficha.getByRole('status')).toHaveText('Ficha de revisão recebida. Ela fica guardada até ser usada numa corrida.');
  await expect(ficha.getByRole('button')).toHaveCount(0);

  // Daqui até a bandeirada, nenhum diálogo de anúncio pode aparecer.
  await ligarVigia(page, true);
  await page.getByRole('button', { name: 'Iniciar fim de semana' }).click();
  await page.getByRole('button', { name: 'Disputar treino livre' }).click();
  await page.getByRole('button', { name: 'Disputar classificação' }).click();
  // No grid, só a lembrança da ficha guardada, sem botão.
  await expect(page.getByRole('main')).toContainText('1 ficha de revisão guardada: um lance que der errado nesta corrida pode ser revisto.');
  await page.getByRole('button', { name: 'Ir para a largada' }).click();

  // A largada dá errado com "Arriscar por dentro".
  await expect(tarjaDoLance(page, 'Largada')).toBeVisible();
  const escolhida = await escolherOpcao(page, /^Arriscar por dentro/);
  expect(escolhida).toMatch(/47% de chance/);
  await tarjaDoLance(page).getByRole('button', { name: 'Confirmar', exact: true }).click();
  const oferta = page.getByRole('region', { name: 'Rever o lance' });
  await expect(oferta).toBeVisible();
  // A corrida para para a conferência da tela (a oferta continua até a resposta).
  const barra = page.getByRole('region', { name: 'Comandos da corrida' });
  const pausar = barra.getByRole('button', { name: 'Pausar' });
  if (await pausar.count()) await pausar.click();
  await expect(oferta).toContainText('Largada: "Arriscar por dentro" tinha 47% de chance e deu errado.');
  await expect(oferta).toContainText('com as mesmas chances de antes');
  await expect(oferta).toContainText('Rever gasta a ficha de revisão (1 guardada agora).');
  const rever = oferta.getByRole('button', { name: 'Rever o lance', exact: true });
  await mesmaAltura(rever, oferta.getByRole('button', { name: 'Seguir sem rever', exact: true }));
  await conferirTela(page, 'loja-rever-o-lance', 'deitado');

  // Revendo: a corrida volta à largada, a tarja diz que é a revisão e a ficha foi gasta.
  await rever.click();
  await expect(tarjaDoLance(page, 'Largada')).toContainText('Revisão · Largada · volta 1');
  await expect(oferta).toHaveCount(0);
  await responderLance(page, /^Segurar a posição/);
  await expect(tarjaDoLance(page, 'Largada')).toHaveCount(0);
  await expect(oferta).toHaveCount(0);

  // O resto da corrida, até a bandeirada: os lances seguintes respondidos e nenhuma oferta nova.
  await responderLances(page);
  await page.getByRole('button', { name: 'Simular até o fim' }).click();
  await expect(page.getByRole('button', { name: 'Concluir etapa e salvar' })).toBeVisible();
  await expect(oferta).toHaveCount(0);
  expect(await anunciosVistos(page)).toEqual([]);
  await ligarVigia(page, false);
  expect(erros).toEqual([]);
});

test('no premium, a proposta de patrocínio a mais vem sem anúncio; a ficha ainda pede o anúncio', async ({ page }) => {
  const erros = vigiarErros(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await gravarCompraDeTeste(page, 'premium-dinastia');
  await abrirSemMomentos(page, SAVE_DA_PROPOSTA);
  await irPara(page, 'Fim de semana');
  const principal = page.getByRole('main');

  // A ficha é uma nova tentativa: mesmo no premium, só com o anúncio. Fechar antes do fim não entrega nada.
  const ficha = cartao(page, 'Ficha de revisão');
  await ficha.getByRole('button', { name: 'Assistir a um anúncio: receber 1 ficha de revisão', exact: true }).click();
  const anuncio = page.getByRole('dialog', { name: 'Anúncio', exact: true });
  await expect(anuncio).toBeVisible();
  await anuncio.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(anuncio).toHaveCount(0);
  await expect(ficha.getByRole('status')).toHaveText('O anúncio foi fechado antes do fim: nada foi entregue. Dá para pedir de novo.');

  // A proposta a mais: o patrocinador e o valor escritos antes, sem anúncio no premium.
  const proposta = cartao(page, 'Mais uma proposta de patrocínio');
  await expect(proposta).toContainText('Valor em dinheiro do jogo.');
  await expect(proposta).toContainText('Vale 1 proposta a mais por temporada.');
  const receber = proposta.getByRole('button', { name: /^Receber a proposta de Depósito Tijolo Firme, (R\$|€) [\d.,]+( mil| mi)? por temporada$/ });
  await mesmaAltura(receber, proposta.getByRole('button', { name: 'Agora não', exact: true }));
  await receber.click();
  await expect(anuncio).toHaveCount(0);
  // A proposta chega como uma decisão, para assinar ou recusar; o pedido some e fica a linha do resultado.
  await expect(principal.getByRole('status').filter({ hasText: 'A proposta chegou: está nas decisões, para assinar ou recusar.' })).toBeVisible();
  await expect(principal.getByRole('group', { name: 'Escolhas' })).toBeVisible();
  await expect(proposta).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('lesão de 3 etapas: a recuperação mais rápida, com a conta escrita antes, entrega depois do anúncio', async ({ page }) => {
  const erros = vigiarErros(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await abrirSemMomentos(page, SAVE_DA_LESAO);
  await irPara(page, 'Piloto');
  await page.getByRole('tab', { name: 'Condição e treino' }).click();
  const condicao = cartao(page, 'Condição');
  await expect(condicao).toContainText('Fratura no punho: você não pode correr. Recuperação em 3 etapas.');
  // O pedido: discreto, com "Agora não" do mesmo peso, e a conta da recuperação escrita antes.
  await expect(condicao).toContainText(/A recuperação passa de 3 etapas para [12] etapas?\. Vale \d+ vez(es)? por temporada\./);
  const assistir = condicao.getByRole('button', { name: /^Assistir a um anúncio: voltar \d+ etapas? antes$/ });
  await mesmaAltura(assistir, condicao.getByRole('button', { name: 'Agora não', exact: true }));
  const depois = ((await condicao.textContent()) ?? '').match(/para (\d+) etapas?\./)?.[1] ?? '';
  expect(depois).not.toBe('');
  await conferirTela(page, 'loja-recuperacao-da-lesao', 'deitado');
  await assistir.click();
  await assistirAteOFim(page);
  await expect(condicao.getByRole('status')).toHaveText('Recuperação encurtada.');
  await expect(condicao).toContainText(`Recuperação em ${depois} etapa`);
  await expect(condicao.getByRole('button', { name: /^Assistir a um anúncio/ })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('"Agora não" esconde o pedido até a próxima etapa, sem anúncio', async ({ page }) => {
  const erros = vigiarErros(page);
  await vigiarAnuncios(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await abrirSemMomentos(page, SAVE_DA_PROPOSTA);
  await ligarVigia(page, true);
  await irPara(page, 'Fim de semana');
  const proposta = cartao(page, 'Mais uma proposta de patrocínio');
  await expect(proposta.getByRole('button', { name: /^Assistir a um anúncio: receber a proposta de Depósito Tijolo Firme, / })).toBeVisible();
  await proposta.getByRole('button', { name: 'Agora não', exact: true }).click();
  await expect(proposta).toHaveCount(0);
  await cartao(page, 'Ficha de revisão').getByRole('button', { name: 'Agora não', exact: true }).click();
  await expect(cartao(page, 'Ficha de revisão')).toHaveCount(0);
  // Voltando à tela, continua escondido (vale até a próxima etapa).
  await irPara(page, 'Painel');
  await irPara(page, 'Fim de semana');
  await expect(proposta).toHaveCount(0);
  await expect(cartao(page, 'Ficha de revisão')).toHaveCount(0);
  expect(await anunciosVistos(page)).toEqual([]);
  expect(erros).toEqual([]);
});

test('fechar a temporada sem premium: o aviso perto de "Assinar" e o anúncio curto, que fecha', async ({ page }) => {
  const erros = vigiarErros(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await abrirSaveDoFechamento(page);
  await irPara(page, 'Carreira');
  await expect(page.getByRole('main')).toContainText(AVISO);
  await page
    .getByRole('button', { name: /^(Assinar|Cumprir o contrato)/ })
    .first()
    .click();
  const anuncio = page.getByRole('dialog', { name: 'Anúncio', exact: true });
  await expect(anuncio).toBeVisible();
  const fechar = anuncio.getByRole('button', { name: 'Fechar', exact: true });
  await expect(fechar).toBeEnabled();
  await fechar.click();
  await expect(anuncio).toHaveCount(0);
  await expect(page.getByRole('banner').first()).toContainText('Etapa 1 de');
  expect(erros).toEqual([]);
});

test('fechar a temporada com o premium: nem aviso nem anúncio', async ({ page }) => {
  const erros = vigiarErros(page);
  await vigiarAnuncios(page);
  await semearResponsaveis(page, { adConsent: 'granted' });
  await gravarCompraDeTeste(page, 'premium-dinastia');
  await abrirSaveDoFechamento(page);
  await ligarVigia(page, true);
  await irPara(page, 'Carreira');
  await expect(page.getByRole('button', { name: /^(Assinar|Cumprir o contrato)/ }).first()).toBeVisible();
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await page
    .getByRole('button', { name: /^(Assinar|Cumprir o contrato)/ })
    .first()
    .click();
  await expect(page.getByRole('banner').first()).toContainText('Etapa 1 de');
  await page.waitForTimeout(1500);
  await expect(page.getByRole('dialog', { name: 'Anúncio', exact: true })).toHaveCount(0);
  expect(await anunciosVistos(page)).toEqual([]);
  expect(erros).toEqual([]);
});
