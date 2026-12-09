/**
 * Nascimento premium, modos de jogo e saves (Fase 9, build de teste), como um jogador faria no celular
 * deitado:
 *
 * - sem o Dinastia, as origens, os modos e os nascimentos a mais aparecem bloqueados, com o caminho
 *   para a Loja e, com o mesmo peso, a família humilde;
 * - o premium ativado no modo de teste pela Loja libera as origens (o critério de aceite do dono);
 * - uma carreira na família de mecânicos e outra nascida fora do país levam a origem para o caixa;
 * - voltar a um nascimento já visto;
 * - um desafio começa pelo nascimento dele e mostra o cartão no Painel;
 * - o desafio semanal jogado até o fim com "Simular até o fim": a pontuação, o melhor do aparelho e a
 *   volta ao menu;
 * - os três slots a mais só aparecem com o premium.
 */
import { type Locator, type Page, expect, test } from '@playwright/test';
import { SAVES, abrirSave, conferirTela, gravarNoAparelho, irPara, responderLances, vigiarErros } from '../apoio';
import { gravarCompraDeTeste } from './apoio-responsaveis';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** O premium já comprado neste aparelho (a compra de teste é entregue ao abrir o jogo). */
async function comPremium(page: Page): Promise<void> {
  await gravarCompraDeTeste(page, 'premium-dinastia');
}

/**
 * Os responsáveis liberaram as compras neste aparelho (com um PIN já criado, "Liberar" vale e as
 * compras não pedem o PIN). Só na primeira abertura.
 */
async function comprasLiberadas(page: Page): Promise<void> {
  const estado = {
    v: 1,
    pin: { salt: 'teste', hash: 'teste' },
    purchases: 'allowed',
    ads: 'allowed',
    failedAttempts: 0,
    lockedUntil: null,
    resetRequestedAt: null,
    adConsent: 'unasked',
  };
  await page.addInitScript((json) => {
    if (localStorage.getItem('apex.guardian') === null) localStorage.setItem('apex.guardian', json);
  }, JSON.stringify(estado));
}

/** O grupo das origens do nascimento premium. */
const origens = (page: Page): Locator => page.getByRole('group', { name: 'Origem da família' });
/** A linha do topo do nascimento: origem, país e cidade. */
const linhaDoNascimento = (page: Page): Locator => page.getByRole('banner').first();
/** O valor das economias da família, na ficha do nascimento. */
async function economias(page: Page): Promise<string> {
  const linha = page.getByText('Economias da família', { exact: true }).locator('xpath=..');
  return ((await linha.textContent()) ?? '').replace('Economias da família', '').trim();
}

/** Do formulário do piloto até o Painel. */
async function criarPiloto(page: Page, nome: string, sobrenome: string, botao: string | RegExp): Promise<void> {
  await page.getByLabel(/^Nome/).first().fill(nome);
  await page.getByLabel(/Sobrenome/).fill(sobrenome);
  await page.getByRole('button', { name: botao }).last().click();
  await page.waitForURL(/#\/dashboard/);
}

/** A região de um cartão de decisão pendente e o desfecho dele. */
const cartaoPendente = (page: Page): Locator =>
  page
    .getByRole('region')
    .filter({ has: page.getByRole('group', { name: 'Escolhas' }) })
    .last();
const desfecho = (page: Page): Locator => page.getByRole('region', { name: /^Desfecho:/ });

/** Resolve os cartões pendentes da tela (sempre a primeira escolha). */
async function resolverCartoes(page: Page): Promise<void> {
  for (let i = 0; i < 12 && (await cartaoPendente(page).count()) > 0; i++) {
    await cartaoPendente(page).getByRole('group', { name: 'Escolhas' }).getByRole('button').first().click();
    await desfecho(page)
      .getByRole('button', { name: /Próxima decisão|Continuar/ })
      .click();
  }
}

/** Fecha as telas de momento marcante, se houver. */
async function passarMomentos(page: Page): Promise<void> {
  const titulo = page.getByRole('heading', { name: /^Momento marcante/ });
  for (let i = 0; i < 5 && (await titulo.count()) > 0; i++) {
    await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
  }
}

/** Uma etapa inteira pelo fim de semana: treino, classificação, largada e "Simular até o fim". */
async function jogarEtapa(page: Page): Promise<void> {
  await passarMomentos(page);
  await irPara(page, 'Fim de semana');
  await resolverCartoes(page);
  await page.getByRole('button', { name: /^(Iniciar fim de semana|Correr mesmo lesionado|Acompanhar dos boxes)/ }).click();
  await page.getByRole('button', { name: 'Disputar treino livre' }).click();
  await page.getByRole('button', { name: 'Disputar classificação' }).click();
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  await page.getByRole('button', { name: 'Simular até o fim' }).click();
  await page.getByRole('button', { name: 'Concluir etapa e salvar' }).click();
}

test('sem o Dinastia: origens, modos e nascimentos a mais bloqueados, com a Loja e a família humilde lado a lado', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await expect(page.getByRole('heading', { name: 'Nascimento', level: 1 })).toBeVisible();
  const principal = page.locator('body');
  await expect(principal).toContainText('Faz parte do Dinastia');
  await expect(origens(page)).toHaveCount(0);
  const loja = page.getByRole('button', { name: 'Ver o Dinastia na Loja' });
  const humilde = page.getByRole('button', { name: 'Seguir com a família humilde' });
  await expect(loja).toBeVisible();
  await expect(humilde).toBeVisible();
  // O mesmo peso: o mesmo tamanho de botão.
  const [a, b] = [await loja.boundingBox(), await humilde.boundingBox()];
  expect(a?.height).toBe(b?.height);

  // Pedir uma origem pela URL não passa por cima da compra: volta ao nascimento de sempre.
  await page.goto('/#/new?origem=mechanic-parent');
  await expect(page).toHaveURL(/#\/new$/);
  await expect(principal).toContainText('Faz parte do Dinastia');

  // Modos de jogo: o mesmo bloqueio, com a explicação e a Loja.
  await page.goto('/');
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  await expect(page.getByRole('heading', { name: 'Modos de jogo', level: 1 })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Os desafios e o desafio semanal fazem parte do Dinastia.');
  await expect(page.getByRole('button', { name: 'Começar o desafio semanal' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ver o Dinastia na Loja' })).toBeVisible();
  // Um desafio pela URL também não começa.
  await page.goto('/#/new?desafio=sem-vermelho');
  await expect(page).toHaveURL(/#\/modos$/);
  expect(erros).toEqual([]);
});

test('ativar o premium no modo de teste pela Loja libera as origens', async ({ page }) => {
  const erros = vigiarErros(page);
  await comprasLiberadas(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await page.getByRole('button', { name: 'Ver o Dinastia na Loja' }).click();
  await expect(page.getByRole('heading', { name: 'Loja', level: 1 })).toBeVisible();
  const dinastia = page
    .getByRole('main')
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Dinastia', exact: true }) });
  await dinastia.getByRole('button', { name: 'Comprar', exact: true }).click();
  await page.getByRole('dialog', { name: 'Dinastia' }).getByRole('button', { name: 'Comprar', exact: true }).click();
  const folha = page.getByRole('dialog', { name: 'Compra de teste' });
  await expect(folha).toContainText('Compra de teste: nada é cobrado.');
  await folha.getByRole('button', { name: 'Confirmar', exact: true }).click();
  const concluida = page.getByRole('dialog', { name: 'Compra concluída' });
  await expect(concluida).toBeVisible();
  await concluida.getByRole('button', { name: 'Fechar', exact: true }).last().click();

  await page.getByRole('link', { name: 'Menu principal' }).click();
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await expect(origens(page)).toBeVisible();
  await expect(origens(page).getByRole('button')).toHaveCount(5);
  await expect(page.locator('body')).not.toContainText('Faz parte do Dinastia');
  await expect(page.getByRole('button', { name: /^Ver mais um nascimento/ })).toBeVisible();
  await expect(page.locator('body')).toContainText('Ver mais não muda a sorte de nenhum deles.');
  expect(erros).toEqual([]);
});

test('carreira na família de mecânicos: a origem chega ao caixa do primeiro dia', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  const humilde = await economias(page);
  await origens(page)
    .getByRole('button', { name: /^Família de mecânicos/ })
    .click();
  await expect(page).toHaveURL(/origem=mechanic-parent/);
  await expect(linhaDoNascimento(page)).toContainText('Família de mecânicos · Brasil');
  const mecanicos = await economias(page);
  expect(mecanicos).not.toBe(humilde);
  await conferirTela(page, 'loja-premium-nascimento-mecanicos', 'deitado');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await criarPiloto(page, 'Rui', 'Oficina', 'Começar carreira');
  // O caixa do primeiro dia são as economias da família de mecânicos.
  await expect(page.getByRole('banner').first()).toContainText(mecanicos);

  expect(erros).toEqual([]);
});

test('carreira nascida fora do país: o país é obrigatório e o dinheiro vem na moeda dele', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await origens(page)
    .getByRole('button', { name: /^Nascer em outro país/ })
    .click();
  await expect(page).toHaveURL(/origem=abroad/);
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  await expect(page.locator('body')).toContainText('Escolha o país de nascimento para continuar.');
  await page.getByRole('radiogroup', { name: 'País de nascimento' }).getByRole('radio', { name: 'Portugal' }).click();
  await expect(page).toHaveURL(/origem=abroad&pais=PT/);
  await expect(linhaDoNascimento(page)).toContainText('Nascer em outro país · Portugal');
  await expect(page.locator('body')).toContainText('€');
  await conferirTela(page, 'loja-premium-nascimento-fora', 'deitado');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.locator('body')).toContainText('Portugal · cresce em');
  await criarPiloto(page, 'Inês', 'Lisboa', 'Começar carreira');
  await expect(page.getByRole('banner').first()).toContainText('€');
  await irPara(page, 'Piloto');
  await expect(page.getByRole('main')).toContainText('Portugal · 15 anos');
  expect(erros).toEqual([]);
});

test('voltar a um nascimento já visto', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  const primeiro = { linha: await linhaDoNascimento(page).textContent(), economias: await economias(page) };
  const vistos = page.getByRole('radiogroup', { name: 'Nascimentos já vistos' });
  await expect(vistos.getByRole('radio')).toHaveCount(1);
  await page.getByRole('button', { name: /^Ver mais um nascimento/ }).click();
  await page.getByRole('button', { name: /^Ver mais um nascimento/ }).click();
  await expect(vistos.getByRole('radio')).toHaveCount(3);
  await expect(vistos.getByRole('radio', { name: '3º' })).toHaveAttribute('aria-checked', 'true');
  const terceiro = { linha: await linhaDoNascimento(page).textContent(), economias: await economias(page) };
  expect(terceiro).not.toEqual(primeiro);
  // Recarregar não esquece os que já foram vistos.
  await page.reload();
  await expect(vistos.getByRole('radio')).toHaveCount(3);
  await vistos.getByRole('radio', { name: '1º' }).click();
  await expect(vistos.getByRole('radio', { name: '1º' })).toHaveAttribute('aria-checked', 'true');
  expect({ linha: await linhaDoNascimento(page).textContent(), economias: await economias(page) }).toEqual(primeiro);
  await conferirTela(page, 'loja-premium-nascimentos-vistos', 'deitado');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await criarPiloto(page, 'Ana', 'Volta', 'Começar carreira');
  await expect(page.getByRole('banner').first()).toContainText(primeiro.economias);
  expect(erros).toEqual([]);
});

test('começar um desafio e ver o cartão dele no Painel', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  await expect(page.getByRole('heading', { name: 'Desafios' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar o desafio No topo antes dos 22' }).click();
  await expect(page).toHaveURL(/#\/new\?desafio=topo-antes-dos-22/);
  await expect(linhaDoNascimento(page)).toContainText('Desafio: No topo antes dos 22 · Família humilde · Brasil');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await criarPiloto(page, 'Teo', 'Prazo', 'Começar o desafio');
  const cartao = page.locator('#desafio');
  await expect(cartao.getByRole('heading', { name: 'Desafio: No topo antes dos 22' })).toBeVisible();
  await expect(cartao).toContainText('Em andamento');
  await expect(cartao).toContainText('Objetivo');
  await expect(cartao).toContainText('Prazo');
  await expect(cartao).toContainText('Neste desafio não valem pacote de dinheiro nem recompensa de anúncio.');
  expect(erros).toEqual([]);
});

test('um desafio com o salvamento automático ocupado: o cartão diz que carreira sai de lá e a guarda num slot antes', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  // A carreira de sempre do jogador, no salvamento automático (Ana Teste).
  await gravarNoAparelho(page, 'auto', SAVES.formula);
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  await page.getByRole('button', { name: 'Começar o desafio No topo antes dos 22' }).click();
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByLabel(/^Nome/).first().fill('Teo');
  await page.getByLabel(/Sobrenome/).fill('Prazo');
  const comecar = page.getByRole('button', { name: 'Começar o desafio' }).last();
  await comecar.click();
  // Em vez de gravar por cima, o cartão: de quem é a carreira e três botões do mesmo peso.
  const cartao = page.getByRole('dialog', { name: 'Antes de começar o desafio' });
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText('O desafio usa o salvamento automático: a carreira de Ana Teste sai de lá.');
  await expect(cartao).toContainText('Guardada no Slot 1, ela continua no menu');
  const guardar = cartao.getByRole('button', { name: 'Guardar no Slot 1 e começar' });
  const mesmoAssim = cartao.getByRole('button', { name: 'Começar mesmo assim' });
  const voltar = cartao.getByRole('button', { name: 'Voltar', exact: true });
  const caixas = await Promise.all([guardar, mesmoAssim, voltar].map((botao) => botao.boundingBox()));
  expect(new Set(caixas.map((caixa) => caixa?.height)).size).toBe(1);
  expect(new Set(caixas.map((caixa) => Math.round(caixa?.width ?? 0))).size).toBe(1);
  await conferirTela(page, 'loja-desafio-salvamento-automatico', 'deitado');
  // Voltar não muda nada: continua no formulário, e o salvamento automático continua com a Ana.
  await voltar.click();
  await expect(cartao).toHaveCount(0);
  await expect(page).toHaveURL(/#\/new\/piloto\?desafio=topo-antes-dos-22/);
  // Guardar e começar: a Ana vai para o Slot 1 e o desafio começa no salvamento automático.
  await comecar.click();
  await guardar.click();
  await page.waitForURL(/#\/dashboard/);
  await expect(page.locator('#desafio').getByRole('heading', { name: 'Desafio: No topo antes dos 22' })).toBeVisible();
  await irPara(page, 'Saves');
  const slots = page.getByRole('main').getByRole('listitem');
  await expect(slots.filter({ hasText: 'Slot 1' })).toContainText('Ana Teste');
  // A primeira linha é o slot; a de baixo, a cópia do save de formato antigo, que fica guardada intacta.
  await expect(slots.filter({ hasText: 'Save automático' }).first()).toContainText('Teo Prazo');
  expect(erros).toEqual([]);
});

test('o desafio semanal jogado até o fim: a pontuação, o melhor do aparelho e a volta ao menu', async ({ page }) => {
  test.setTimeout(600_000);
  const erros = vigiarErros(page);
  await comPremium(page);
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  const semanal = page.getByRole('main');
  await expect(semanal).toContainText('Ainda não há resultado deste aparelho nesta semana.');
  await expect(semanal).toContainText('Sem prêmio por jogar: vale só a pontuação.');
  // Sem a ponte do ranking da loja, nada de "Ver ranking".
  await expect(page.getByRole('button', { name: 'Ver ranking' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Começar o desafio semanal' }).click();
  await expect(page).toHaveURL(/#\/new\?semanal=\d+/);
  await expect(page.getByRole('button', { name: /^Ver mais um nascimento/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await criarPiloto(page, 'Lia', 'Semana', 'Começar o desafio');
  await expect(page.locator('#desafio')).toContainText('0 de 10 etapas');

  await responderLances(page);
  // A semana pelas datas ("de 7 a 13 de dezembro"), nunca pelo número que o save guarda.
  const aviso = page.getByRole('dialog', { name: /^Desafio semanal de \d+ (de [a-zç]+ )?a \d+ de [a-zç]+: resultado$/ });
  for (let etapa = 1; etapa <= 10; etapa++) {
    await jogarEtapa(page);
    if (etapa < 10) await expect(page.getByRole('banner').first()).toContainText(`Etapa ${etapa + 1} de 10`);
  }
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('Pontuação da semana');
  await expect(aviso).toContainText(/Melhor deste aparelho: \d+ pontos?/);
  await conferirTela(page, 'loja-premium-semanal-aviso', 'deitado');
  const pontos = ((await aviso.textContent()) ?? '').match(/Pontuação da semana: ([\d.]+)/)?.[1] ?? '';
  expect(pontos).not.toBe('');
  await aviso.getByRole('button', { name: 'Ficar na carreira' }).click();
  await expect(aviso).toHaveCount(0);

  // O Painel mostra o resultado no lugar do fechamento da temporada, e o passo é voltar ao menu.
  await irPara(page, 'Painel');
  const resultado = page.locator('#desafio');
  await expect(resultado.getByRole('heading', { name: 'Resultado da semana' })).toBeVisible();
  await expect(resultado).toContainText('não há próxima');
  await page.getByRole('button', { name: 'Voltar ao menu principal' }).click();
  await expect(page.getByRole('button', { name: 'Nova carreira' })).toBeVisible();
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  await expect(page.getByRole('main')).toContainText(`Melhor resultado deste aparelho nesta semana: ${pontos} ponto`);
  expect(erros).toEqual([]);
});

test('o desafio semanal fechado não oferece propostas nem próxima temporada, e a semana aparece pelas datas', async ({ page }) => {
  const erros = vigiarErros(page);
  await comPremium(page);
  // A tela de modos escreve a semana pelas datas, nunca pelo número absoluto (2970 e tantos).
  await page.getByRole('button', { name: 'Modos de jogo' }).click();
  await expect(page.getByRole('main')).toContainText(/Semana de \d+ (de [a-zç]+ )?a \d+ de [a-zç]+/);
  await expect(page.getByRole('main')).not.toContainText(/Semana nº|nº \d/);

  // O save do semanal fechado (semana 2970, de 7 a 13 de dezembro de 2026), com uma decisão que
  // sobrou do fechamento.
  await abrirSave(page, 'e2e/loja/saves/desafio-semanal-fechado.json');
  const barra = page.getByRole('region', { name: 'Próximo passo' });
  const resultado = page.locator('#desafio');
  await expect(resultado).toContainText('Desafio semanal de 7 a 13 de dezembro');
  // Painel: o botão da barra volta ao menu, e a linha ao lado fala do semanal, não da decisão.
  await expect(barra.getByRole('button', { name: 'Voltar ao menu principal' })).toBeVisible();
  await expect(barra).toContainText('Desafio semanal encerrado: não há próxima temporada');
  await expect(barra).not.toContainText('decisão');
  // Nada na navegação anuncia propostas.
  await expect(page.getByRole('img', { name: 'Há propostas' })).toHaveCount(0);

  // Carreira: sem a aba Propostas nem "Assinar"; no lugar, o resultado da semana e a volta ao menu.
  await irPara(page, 'Carreira');
  await expect(page.getByRole('main').getByRole('tab', { name: 'Propostas' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Assinar', exact: true })).toHaveCount(0);
  await expect(resultado.getByRole('heading', { name: 'Resultado da semana' })).toBeVisible();
  await expect(barra.getByRole('button', { name: 'Voltar ao menu principal' })).toBeVisible();
  await expect(barra).toContainText('Desafio semanal encerrado: não há próxima temporada');
  await expect(page.getByRole('main')).not.toContainText('Antes da próxima temporada aparece um anúncio curto.');
  await conferirTela(page, 'loja-semanal-fechado-carreira', 'deitado');

  // Fim de semana: o texto e o passo do semanal, sem "Ver propostas".
  await irPara(page, 'Fim de semana');
  const principal = page.getByRole('main');
  await expect(principal.getByText('Desafio semanal encerrado', { exact: true })).toBeVisible();
  await expect(principal).not.toContainText('Todas as etapas foram disputadas');
  await expect(page.getByRole('button', { name: 'Ver propostas' })).toHaveCount(0);
  await expect(barra.getByRole('button', { name: 'Resultado da semana' })).toBeVisible();
  await expect(barra).toContainText('Desafio semanal encerrado: não há próxima temporada');
  await conferirTela(page, 'loja-semanal-fechado-fim-de-semana', 'deitado');
  await principal.getByRole('button', { name: 'Resultado da semana' }).click();
  await expect(page).toHaveURL(/#\/dashboard/);
  await expect(resultado.getByRole('heading', { name: 'Resultado da semana' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('os três slots a mais só aparecem com o premium, e salvar neles pede o premium', async ({ page }) => {
  const erros = vigiarErros(page);
  // Sem o premium: Slot 1 a 3.
  await abrirSave(page, 'e2e/loja/saves/desafio-em-andamento.json');
  await irPara(page, 'Saves');
  const slots = page.getByRole('main').getByRole('listitem');
  await expect(slots.filter({ hasText: 'Slot 4' })).toHaveCount(0);
  await expect(slots.filter({ hasText: 'Slot 3' })).toHaveCount(1);

  // Com o premium: os slots 4 a 6, e salvar no 4 funciona.
  await comPremium(page);
  await abrirSave(page, 'e2e/loja/saves/desafio-em-andamento.json');
  await irPara(page, 'Saves');
  for (const slot of ['Slot 4', 'Slot 5', 'Slot 6']) await expect(slots.filter({ hasText: slot })).toHaveCount(1);
  await slots.filter({ hasText: 'Slot 4' }).getByRole('button', { name: 'Salvar aqui' }).click();
  await expect(page.getByRole('main')).toContainText('Carreira salva em Slot 4.');
  await conferirTela(page, 'loja-premium-saves', 'deitado');
  expect(erros).toEqual([]);
});
