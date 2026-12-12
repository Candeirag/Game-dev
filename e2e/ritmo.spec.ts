/**
 * Ritmo da corrida (critério de aceite da Fase 4): "uma corrida jogada com lances leva menos de
 * 4 minutos". Desde a Fase 8 a meta é da etapa inteira (de 2 a 4 minutos), e a corrida em 1× tem de
 * caber em pouco mais de um minuto para deixar espaço para o resto.
 *
 * A conta pura está em tests/pacing.test.ts (`raceScreenSeconds`). Aqui é o relógio de parede, com
 * o jogo de verdade: o save abre na largada, a corrida inteira roda em 1× na corrida visual e cada
 * lance é respondido pela interface assim que aparece (opção marcada e "Confirmar"; nada de
 * "Simular até o fim" nem de "+1 volta"). O tempo vai do primeiro toque até o resultado na tela.
 *
 * A corrida do save (kart, 19 voltas) dá 65 s de voltas em 1× mais 3,5 s de luzes: a conta prevê
 * cerca de 69 s, e a imagem ainda espera o último carro cruzar a linha.
 */
import { type Page, expect, test } from '@playwright/test';
import { SAVES, abrirSave, escolherOpcao, irPara, responderLance, tarjaDoLance, vigiarErros } from './apoio';

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** O teto do critério de aceite, em segundos. */
const QUATRO_MINUTOS = 240;
/**
 * O teto da Fase 8 para a corrida sozinha: com mais que isto, a etapa (passos, lances e cartões
 * somam de dois a três minutos) não cabe na meta de 4 minutos. A conta dá 69 s; a folga é para a
 * máquina de testes, que nem sempre desenha 60 quadros por segundo.
 */
const DOIS_MINUTOS = 120;
/** Abaixo disto a corrida não foi mostrada em 1× (as voltas somam 65 s): algo a pulou ou acelerou. */
const CORRIDA_INTEIRA = 60;

test('uma corrida inteira em 1×, respondendo a cada lance pela interface, leva menos de 4 minutos', async ({ page }) => {
  test.setTimeout(420_000);
  const erros = vigiarErros(page);
  await abrirSave(page, SAVES.naLargada);
  await irPara(page, 'Fim de semana');
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  const tarja = tarjaDoLance(page);
  const barra = page.getByRole('region', { name: 'Comandos da corrida' });
  const resultado = page.getByRole('button', { name: 'Concluir etapa e salvar' });
  await expect(tarjaDoLance(page, 'Largada')).toBeVisible();
  // A corrida do save tem 19 voltas (a volta aparece na barra superior do jogo).
  await expect(page.getByRole('banner').first()).toContainText('0/19');

  const lances: string[] = [];
  let pensando = 0;
  const inicio = Date.now();
  while (!(await resultado.count())) {
    if (await tarja.count()) {
      // O lance abriu: a opção mais segura é marcada e confirmada na hora (o jogador não demora).
      const aberto = Date.now();
      const titulo = (await tarja.getAttribute('aria-label'))?.replace('Lance decisivo: ', '') ?? '';
      const opcao = await escolherOpcao(page, 'segura');
      await tarja.getByRole('button', { name: 'Confirmar', exact: true }).click();
      lances.push(`${titulo}: ${opcao}`);
      pensando += Date.now() - aberto;
      // Depois da largada a corrida anda em 1×, a velocidade de quem abre o jogo pela primeira vez.
      if (lances.length === 1) await expect(barra.getByRole('button', { name: '1×' })).toHaveAttribute('aria-pressed', 'true');
    } else await page.waitForTimeout(100);
    expect(Date.now() - inicio, 'a corrida passou de 4 minutos sem chegar ao resultado').toBeLessThan(QUATRO_MINUTOS * 1000);
  }
  const segundos = (Date.now() - inicio) / 1000;

  const medida = `corrida de 19 voltas em 1×: ${segundos.toFixed(1)} s do primeiro toque ao resultado, com ${lances.length} lances (${(pensando / 1000).toFixed(1)} s com a tarja aberta)`;
  test.info().annotations.push({ type: 'tempo de corrida', description: medida });
  console.log(`${medida}\n  ${lances.join('\n  ')}`);

  expect(segundos).toBeLessThan(QUATRO_MINUTOS);
  expect(segundos, 'a corrida em 1× não deixa a etapa caber em 4 minutos').toBeLessThan(DOIS_MINUTOS);
  expect(segundos, 'a corrida não foi mostrada inteira em 1×').toBeGreaterThan(CORRIDA_INTEIRA);
  // Foi uma corrida jogada: pelo menos a largada e mais um lance, todos decididos pelo jogador.
  expect(lances.length).toBeGreaterThanOrEqual(2);
  await expect(page.getByText(/Você terminou em \d+º|Você abandonou/)).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Lances da corrida');
  await expect(page.getByRole('main')).toContainText(new RegExp(`de ${lances.length}`));
  await expect(page.getByText('Decidido pelo piloto')).toHaveCount(0);
  expect(erros).toEqual([]);
});

/* ------------------------------------------------------------------ */
/* Fase 9, regra 12: a transmissão não redesenha a tela sem necessidade */
/* ------------------------------------------------------------------ */

/**
 * O teto de desenhos por segundo da transmissão: BROADCAST_RENDER.MAX_FPS (`src/config/balance.ts`).
 * Quem mudar o número lá muda aqui também.
 */
const TETO_DE_QUADROS = 30;
/** Folga sobre o teto: a janela de medida não começa junto com um desenho. */
const FOLGA_DO_TETO = 1.15;
/** Abaixo disto a corrida não está sendo mostrada andando (a máquina de testes pinta o canvas sem GPU, então o piso é baixo). */
const PISO_ANDANDO = 5;
/**
 * Depois de parar, a tela ainda é desenhada até a câmera e os carros chegarem ao lugar: no máximo
 * BROADCAST_RENDER.SETTLE_SECONDS (4 s). O teste espera isso, com folga, antes de exigir zero.
 */
const ASSENTAR_MS = 6000;

/**
 * Conta os desenhos da corrida: o desenho de um quadro começa por um `clearRect` no canvas da
 * transmissão (e só ali: as imagens guardadas fora da tela não têm o rótulo). Tem de ser chamada
 * antes de a página abrir.
 */
async function contarDesenhos(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const medida = { desenhos: 0 };
    (window as unknown as { __transmissao: typeof medida }).__transmissao = medida;
    const limpar = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
      if ((this.canvas.getAttribute('aria-label') ?? '').startsWith('Corrida ao vivo')) medida.desenhos += 1;
      limpar.call(this, x, y, w, h);
    };
  });
}

/** Quantos desenhos a transmissão faz em `ms`, e a quantos por segundo isso corresponde (pelo relógio da página). */
async function desenhosEm(page: Page, ms: number): Promise<{ total: number; porSegundo: number }> {
  const ler = () =>
    page.evaluate(() => ({ desenhos: (window as unknown as { __transmissao: { desenhos: number } }).__transmissao.desenhos, agora: performance.now() }));
  const antes = await ler();
  await page.waitForTimeout(ms);
  const depois = await ler();
  const total = depois.desenhos - antes.desenhos;
  return { total, porSegundo: total / ((depois.agora - antes.agora) / 1000) };
}

test('a transmissão só redesenha quando a imagem muda: parada não desenha, andando fica no teto', async ({ page }) => {
  test.setTimeout(240_000);
  const erros = vigiarErros(page);
  await contarDesenhos(page);
  await abrirSave(page, SAVES.naLargada);
  await irPara(page, 'Fim de semana');
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  const tarja = tarjaDoLance(page);
  const barra = page.getByRole('region', { name: 'Comandos da corrida' });
  const medidas: string[] = [];
  const anotar = (estado: string, medida: { total: number; porSegundo: number }) =>
    medidas.push(`${estado}: ${medida.total} desenhos (${medida.porSegundo.toFixed(1)} por segundo)`);

  // 1. O grid, com o lance da largada aberto: a imagem está parada e a corrida espera o jogador.
  await expect(tarjaDoLance(page, 'Largada')).toBeVisible();
  await page.waitForTimeout(ASSENTAR_MS);
  // Os carros foram desenhados (com as imagens que carregaram depois do primeiro quadro), e a tela parou.
  expect(await page.evaluate(() => (window as unknown as { __transmissao: { desenhos: number } }).__transmissao.desenhos)).toBeGreaterThan(0);
  const noGrid = await desenhosEm(page, 3000);
  anotar('lance da largada aberto', noGrid);
  expect(noGrid.total, 'com o lance da largada aberto a tela continua sendo redesenhada').toBeLessThanOrEqual(1);

  // 2. A corrida andando em 1×: desenha, e não passa do teto.
  await responderLance(page, 'segura');
  await expect(barra.getByRole('button', { name: '1×' })).toHaveAttribute('aria-pressed', 'true');
  await expect(barra.getByRole('button', { name: 'Pausar' })).toBeVisible();
  // As luzes de largada levam 3,5 s; depois delas os carros andam.
  await page.waitForTimeout(4500);
  const andando: number[] = [];
  for (let tentativa = 0; tentativa < 12 && andando.length < 4; tentativa++) {
    // Uma janela só vale se nenhum lance abriu nela (com o lance aberto a corrida para).
    if (await tarja.count()) {
      await responderLance(page, 'segura');
      await page.waitForTimeout(500);
      continue;
    }
    const janela = await desenhosEm(page, 1000);
    if (!(await tarja.count())) andando.push(janela.porSegundo);
  }
  medidas.push(`andando em 1×: ${andando.map((x) => x.toFixed(1)).join(', ')} desenhos por segundo`);
  expect(andando.length, 'não houve um segundo de corrida sem lance aberto para medir').toBeGreaterThan(0);
  for (const porSegundo of andando) {
    expect(porSegundo, 'a corrida andando passou do teto de quadros').toBeLessThanOrEqual(TETO_DE_QUADROS * FOLGA_DO_TETO);
    expect(porSegundo, 'a corrida andando quase não é desenhada').toBeGreaterThanOrEqual(PISO_ANDANDO);
  }

  // 3. Pausada: termina de assentar e para de desenhar.
  if (await tarja.count()) await responderLance(page, 'segura');
  await barra.getByRole('button', { name: 'Pausar' }).click();
  await expect(barra.getByRole('button', { name: 'Continuar' })).toBeVisible();
  await page.waitForTimeout(ASSENTAR_MS);
  const pausada = await desenhosEm(page, 3000);
  anotar('pausada', pausada);
  expect(pausada.total, 'pausada, a tela continua sendo redesenhada').toBeLessThanOrEqual(1);

  // Mudar de câmera com a corrida pausada redesenha (a câmera desliza até o lugar) e para de novo.
  await page.getByRole('button', { name: 'Câmera geral' }).click();
  const trocando = await desenhosEm(page, 1000);
  anotar('pausada, trocando de câmera', trocando);
  expect(trocando.total, 'trocar de câmera com a corrida pausada não redesenhou a tela').toBeGreaterThan(0);
  await page.waitForTimeout(ASSENTAR_MS);
  const naGeral = await desenhosEm(page, 2000);
  anotar('pausada, na câmera geral', naGeral);
  expect(naGeral.total, 'pausada na câmera geral, a tela continua sendo redesenhada').toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Meu piloto' }).click();

  // 4. Um lance aberto no meio da corrida: a imagem para no ponto do lance e a tela descansa.
  await barra.getByRole('button', { name: 'Continuar' }).click();
  await expect(tarja).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(ASSENTAR_MS);
  const noLance = await desenhosEm(page, 3000);
  anotar('lance aberto no meio da corrida', noLance);
  expect(noLance.total, 'com um lance aberto a tela continua sendo redesenhada').toBeLessThanOrEqual(1);

  // E a corrida volta a andar (e a ser desenhada) com a resposta.
  await responderLance(page, 'segura');
  const deVolta = await desenhosEm(page, 1500);
  anotar('depois da resposta', deVolta);
  expect(deVolta.total, 'a corrida não voltou a ser desenhada depois da resposta ao lance').toBeGreaterThan(PISO_ANDANDO);

  test.info().annotations.push({ type: 'desenhos da transmissão', description: medidas.join('; ') });
  console.log(`desenhos da transmissão:\n  ${medidas.join('\n  ')}`);
  expect(erros).toEqual([]);
});
