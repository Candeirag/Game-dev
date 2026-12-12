/**
 * A Loja de ponta a ponta (Fase 9, build de teste): comprar o premium com o PIN dos responsáveis,
 * comprar e usar um capacete e vê-lo na tela do piloto, comprar os três pacotes de dinheiro de um
 * save e ver o quarto recusado, restaurar as compras depois de o aparelho esquecê-las, e o "pacote
 * quieto": nenhuma tela de pressão leva à loja.
 *
 * A compra passa pela folha da loja simulada, que faz o papel da janela da loja de aplicativos.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { SAVES, abrirSave, conferirTela, irPara, responderLance, vigiarErros } from '../apoio';
import { PIN, abrirAjustesDoMenu, abrirResponsaveis, criarPin, digitarPin, gravarCompraDeTeste } from './apoio-responsaveis';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** O cartão de um produto, pelo nome. */
function cartao(page: Page, nome: string): Locator {
  return page
    .getByRole('main')
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: nome, exact: true }) });
}

/**
 * Os responsáveis liberaram as compras neste aparelho (com um PIN já criado, a regra "Liberar" vale e
 * as compras não pedem o PIN). Só na primeira abertura.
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

/** Do cartão até a folha da loja de teste: confirma e, na folha, aprova. Devolve o diálogo do resultado. */
async function comprar(page: Page, produto: string, pin?: string): Promise<Locator> {
  await cartao(page, produto).getByRole('button', { name: 'Comprar', exact: true }).click();
  const confirmacao = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Agora não' }) });
  await expect(confirmacao).toContainText('A compra é feita pela sua conta da loja de aplicativos');
  await expect(confirmacao).toContainText('Você pode desistir em até 7 dias pedindo o reembolso à loja de aplicativos.');
  await confirmacao.getByRole('button', { name: 'Comprar', exact: true }).click();
  if (pin) {
    const teclado = page.getByRole('dialog', { name: 'PIN dos responsáveis' });
    await expect(teclado).toBeVisible();
    await digitarPin(teclado, pin);
  }
  const folha = page.getByRole('dialog', { name: 'Compra de teste' });
  await expect(folha).toContainText('Compra de teste: nada é cobrado.');
  await folha.getByRole('button', { name: 'Confirmar', exact: true }).click();
  const resultado = page.getByRole('dialog', { name: 'Compra concluída' });
  await expect(resultado).toBeVisible();
  return resultado;
}

async function fechar(dialogo: Locator): Promise<void> {
  await dialogo.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await expect(dialogo).toHaveCount(0);
}

test('comprar o premium com o PIN criado antes e ver "comprado"', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  await criarPin(page);
  // A Loja pelo menu inicial: a entrada fica ao lado de Conquistas e Hall da Fama.
  await page.goto('/');
  await page.getByRole('button', { name: 'Loja' }).click();
  await expect(page.getByRole('heading', { name: 'Loja', level: 1 })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Modo de teste: nada é cobrado');
  const premium = cartao(page, 'Dinastia');
  await expect(premium).toContainText('Escolher a origem da família e o país de nascimento.');
  await expect(premium).toContainText('Nenhum anúncio entre as temporadas.');

  const resultado = await comprar(page, 'Dinastia', PIN);
  await expect(resultado).toContainText('O premium Dinastia já vale neste aparelho.');
  await fechar(resultado);
  await expect(premium).toContainText('Comprado');
  await expect(premium.getByRole('button', { name: 'Comprar', exact: true })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('PIN errado não compra e diz quantas tentativas restam; cancelar na folha não cobra nada', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  await criarPin(page);
  await page.goto('/#/menu/loja?tab=visual');
  await cartao(page, 'Capacete Maré').getByRole('button', { name: 'Comprar', exact: true }).click();
  await page.getByRole('dialog', { name: 'Capacete Maré' }).getByRole('button', { name: 'Comprar', exact: true }).click();
  const teclado = page.getByRole('dialog', { name: 'PIN dos responsáveis' });
  await digitarPin(teclado, PIN.split('').reverse().join(''));
  await expect(teclado).toContainText('PIN errado. Restam 4 tentativas antes do bloqueio.');
  await expect(page.getByRole('dialog', { name: 'Compra de teste' })).toHaveCount(0);
  await digitarPin(teclado, PIN);
  const folha = page.getByRole('dialog', { name: 'Compra de teste' });
  await folha.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
  const cancelada = page.getByRole('dialog', { name: 'Compra cancelada' });
  await expect(cancelada).toContainText('Nada foi cobrado.');
  await fechar(cancelada);
  await expect(cartao(page, 'Capacete Maré').getByRole('button', { name: 'Comprar', exact: true })).toBeVisible();
  expect(erros).toEqual([]);
});

test('comprar e usar um capacete: ele aparece na tela do piloto', async ({ page }) => {
  const erros = vigiarErros(page);
  await comprasLiberadas(page);
  await abrirSave(page, SAVES.formula);
  await irPara(page, 'Piloto');
  await expect(page.getByTestId('piloto-desenhado')).toHaveAttribute('data-capacete', 'conquistas');

  await irPara(page, 'Loja');
  await page.getByRole('main').getByRole('tab', { name: 'Visual', exact: true }).click();
  const capacete = cartao(page, 'Capacete Brasa');
  await fechar(await comprar(page, 'Capacete Brasa'));
  await expect(capacete).toContainText('Comprado');
  await capacete.getByRole('button', { name: 'Usar', exact: true }).click();
  await expect(capacete).toContainText('Em uso');
  await expect(page.getByTestId('visual-em-uso')).toContainText('Capacete Brasa');

  await irPara(page, 'Piloto');
  await expect(page.getByTestId('piloto-desenhado')).toHaveAttribute('data-capacete', 'capacete-brasa');
  // Tirar volta ao capacete das conquistas.
  await irPara(page, 'Loja');
  await page.getByRole('main').getByRole('tab', { name: 'Visual', exact: true }).click();
  await cartao(page, 'Capacete Brasa').getByRole('button', { name: 'Tirar', exact: true }).click();
  await irPara(page, 'Piloto');
  await expect(page.getByTestId('piloto-desenhado')).toHaveAttribute('data-capacete', 'conquistas');
  expect(erros).toEqual([]);
});

test('o pódio mostra o macacão e a comemoração em uso', async ({ page }) => {
  const erros = vigiarErros(page);
  await comprasLiberadas(page);
  await abrirSave(page, SAVES.formula);
  await irPara(page, 'Loja');
  await page.getByRole('main').getByRole('tab', { name: 'Visual', exact: true }).click();
  for (const item of ['Macacão Brasa', 'Chuva de confete']) {
    await fechar(await comprar(page, item));
    await cartao(page, item).getByRole('button', { name: 'Usar', exact: true }).click();
    await expect(cartao(page, item)).toContainText('Em uso');
  }
  // No save de monopostos o jogador larga na pole; segurando a posição na largada, termina no pódio.
  await irPara(page, 'Fim de semana');
  await page.getByRole('button', { name: 'Iniciar fim de semana' }).click();
  await page.getByRole('button', { name: 'Disputar treino livre' }).click();
  await page.getByRole('button', { name: 'Disputar classificação' }).click();
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  await responderLance(page, 'segura');
  await page.getByRole('button', { name: 'Simular até o fim' }).click();
  await expect(page.getByRole('button', { name: 'Concluir etapa e salvar' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(/Você terminou em [123]º/);
  const podio = page.getByTestId('podio-com-visual');
  await expect(podio).toHaveAttribute('data-comemoracao', 'comemoracao-confete');
  await expect(podio.getByRole('img', { name: 'Comemoração: Chuva de confete' })).toBeVisible();
  await conferirTela(page, 'loja-podio', 'deitado');
  expect(erros).toEqual([]);
});

test('três pacotes de dinheiro num save: o quarto é recusado', async ({ page }) => {
  const erros = vigiarErros(page);
  await comprasLiberadas(page);
  await abrirSave(page, SAVES.formula);
  await irPara(page, 'Loja');
  await page.getByRole('main').getByRole('tab', { name: 'Investimento', exact: true }).click();
  const principal = page.getByRole('main');
  await expect(principal.getByTestId('limites-do-investimento')).toContainText('Não substitui licença, reputação, idade nem experiência');
  await expect(principal.getByTestId('limites-do-investimento')).toContainText('Não muda o interesse das equipes');
  await expect(cartao(page, 'Investimento')).toContainText('Restam 3 de 3 neste save.');
  await expect(cartao(page, 'Investimento')).toContainText('Dinheiro do jogo nesta carreira:');

  for (const [vez, depois] of [
    [1, 'Restam 2 de 3 neste save.'],
    [2, 'Resta 1 de 3 neste save.'],
  ] as const) {
    const resultado = await comprar(page, 'Investimento');
    await expect(resultado, `compra ${vez}`).toContainText('Dinheiro do jogo nesta carreira:');
    await expect(resultado).toContainText('já no caixa');
    await fechar(resultado);
    await expect(cartao(page, 'Investimento')).toContainText(depois);
  }
  await fechar(await comprar(page, 'Investimento grande'));

  // O quarto: o motor recusa e os três cartões dizem por quê, com o botão parado.
  for (const nome of ['Investimento', 'Investimento grande', 'Patrocinador da família']) {
    await expect(cartao(page, nome)).toContainText('Esta carreira já recebeu os 3 pacotes de dinheiro que cabem em um save.');
    await expect(cartao(page, nome).getByRole('button', { name: 'Comprar', exact: true })).toBeDisabled();
  }
  expect(erros).toEqual([]);
});

test('o crédito guardado mostra quanto vale antes de aplicar, e o valor sai da carreira em que entra', async ({ page }) => {
  const erros = vigiarErros(page);
  // Um pacote que a loja confirmou com o jogo fechado (o pagamento aprovado depois): vira crédito guardado.
  await gravarCompraDeTeste(page, 'patrocinador-da-familia');
  await page.goto('/#/menu/loja?tab=investimento');
  const creditos = page
    .getByRole('main')
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Créditos guardados', exact: true }) });
  // Sem carreira: a regra de onde o valor sai, sem botão de aplicar.
  await expect(creditos).toContainText('Patrocinador da família, comprado em');
  await expect(creditos).toContainText('da vaga mais cara da categoria em que a carreira está');
  await expect(creditos).toContainText('O valor do crédito sai da categoria da carreira em que ele entrar');
  await expect(creditos.getByRole('button', { name: 'Aplicar nesta carreira' })).toHaveCount(0);

  // Numa carreira: o valor nela aparece antes do toque, e é o que entra no caixa.
  await abrirSave(page, SAVES.formula);
  await irPara(page, 'Loja');
  await page.getByRole('main').getByRole('tab', { name: 'Investimento', exact: true }).click();
  await expect(creditos).toContainText('Dinheiro do jogo nesta carreira:');
  const antes = ((await creditos.textContent()) ?? '').match(/Dinheiro do jogo nesta carreira: ([^\n]+?\d)(?=Aplicar|$)/)?.[1] ?? '';
  expect(antes).not.toBe('');
  await conferirTela(page, 'loja-credito-guardado', 'deitado');
  await creditos.getByRole('button', { name: 'Aplicar nesta carreira' }).click();
  await expect(creditos).toContainText(`Dinheiro do jogo nesta carreira: ${antes}, já no caixa.`);
  expect(erros).toEqual([]);
});

test('cinco PINs errados na compra: o bloqueio conta os segundos na tela, como nos Responsáveis', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirResponsaveis(page);
  await criarPin(page);
  await page.goto('/#/menu/loja?tab=visual');
  await cartao(page, 'Capacete Brasa').getByRole('button', { name: 'Comprar', exact: true }).click();
  await page.getByRole('dialog', { name: 'Capacete Brasa' }).getByRole('button', { name: 'Comprar', exact: true }).click();
  const teclado = page.getByRole('dialog', { name: 'PIN dos responsáveis' });
  for (let vez = 0; vez < 5; vez++) await digitarPin(teclado, '0000');
  // A mesma frase dos diálogos de Responsáveis, e a contagem anda sozinha (antes, ficava parada em 60).
  const bloqueio = /Tentativas erradas demais\. O PIN volta a ser aceito em (1 minuto|\d+ segundos)\./;
  await expect(teclado).toContainText(bloqueio);
  await expect(teclado.getByRole('button', { name: '1', exact: true })).toBeDisabled();
  const antes = ((await teclado.textContent()) ?? '').match(bloqueio)?.[0];
  await page.waitForTimeout(2100);
  const depois = ((await teclado.textContent()) ?? '').match(bloqueio)?.[0];
  expect(antes).toBeDefined();
  expect(depois).toBeDefined();
  expect(depois).not.toBe(antes);
  await teclado.getByRole('button', { name: 'Cancelar' }).click();
  expect(erros).toEqual([]);
});

test('restaurar as compras depois de o aparelho esquecê-las', async ({ page }) => {
  const erros = vigiarErros(page);
  await comprasLiberadas(page);
  await page.goto('/#/menu/loja?tab=visual');
  await fechar(await comprar(page, 'Pintura Boreal'));
  await expect(cartao(page, 'Pintura Boreal')).toContainText('Comprado');

  // O painel "Modo de teste" de Ajustes faz o aparelho esquecer as compras (a conta da loja continua com elas).
  await abrirAjustesDoMenu(page);
  await page.getByRole('button', { name: 'Limpar as compras do aparelho' }).click();
  await expect(page.getByRole('main')).toContainText('As compras deste aparelho foram esquecidas.');

  await page.goto('/#/menu/loja?tab=visual');
  const pintura = cartao(page, 'Pintura Boreal');
  await expect(pintura.getByRole('button', { name: 'Comprar', exact: true })).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Restaurar compras' }).click();
  await expect(page.getByRole('main').getByRole('status').filter({ hasText: 'Pronto: 1 compra permanente vale neste aparelho.' })).toBeVisible();
  await expect(pintura).toContainText('Comprado');
  await expect(pintura.getByRole('button', { name: 'Usar no carro' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('o pacote fica quieto na loja: nenhuma tela de pressão mostra a loja ou leva até ela', async ({ page }) => {
  const erros = vigiarErros(page);
  await abrirSave(page, SAVES.formula);
  // A entrada da Loja existe (no "Mais"), mas as telas de pressão não falam dela. Caminhos e Finanças
  // abrem pelo endereço, sem recarregar a página (a carreira continua aberta).
  for (const [tela, rota] of [
    ['Painel', 'dashboard'],
    ['Carreira', 'career'],
    ['Caminhos', 'paths'],
    ['Vida', 'life'],
    ['Finanças', 'finance'],
  ] as const) {
    await page.evaluate((destino) => {
      window.location.hash = `#/${destino}`;
    }, rota);
    await expect(page.getByRole('heading', { name: tela, level: 1 })).toBeAttached();
    const principal = page.getByRole('main');
    await expect(principal.locator('a[href*="loja"]'), tela).toHaveCount(0);
    await expect(principal, tela).not.toContainText(/\bLoja\b|pacote de dinheiro|Investimento grande|Patrocinador da família/);
  }
  expect(erros).toEqual([]);
});
