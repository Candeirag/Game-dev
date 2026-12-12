/**
 * O jogo como ele é publicado (flags desligadas, Fase 9): uma temporada inteira, da virada à virada
 * seguinte, sem anúncio nenhum e sem nenhuma oferta de anúncio (nem o cartão de consentimento, nem a
 * ficha de revisão, nem "Rever o lance", nem o aviso do anúncio entre temporadas).
 *
 * Uma vigia no navegador olha a página a cada mudança durante o teste inteiro: qualquer diálogo de
 * anúncio ou texto de recompensa de anúncio que aparecesse, mesmo por um instante, fica anotado.
 */
import { expect, type Page, test } from '@playwright/test';
import { abrirSave, irPara, responderLance, vigiarErros } from './apoio';

/** O fechamento da 6ª temporada de um piloto de monopostos (o mesmo save dos testes da loja). */
const SAVE_FECHAMENTO = 'tests/fixtures/v13/monoposto-fim-de-temporada.json';

/** O que só existe com a monetização ligada. */
const MONETIZACAO = [
  'Assistir a um anúncio',
  'Ficha de revisão',
  'Rever o lance',
  'Antes da próxima temporada aparece um anúncio curto',
  'Mais uma proposta de patrocínio',
  'Anúncio de teste',
];

test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

interface Vigia {
  achados: string[];
}

async function vigiarMonetizacao(page: Page): Promise<void> {
  await page.addInitScript((textos: string[]) => {
    const vigia: Vigia = { achados: [] };
    (window as unknown as { __vigia?: Vigia }).__vigia = vigia;
    const anotar = (achado: string) => {
      if (!vigia.achados.includes(achado)) vigia.achados.push(achado);
    };
    const conferir = () => {
      for (const dialogo of document.querySelectorAll('[role="dialog"]')) {
        const rotulo = dialogo.getAttribute('aria-labelledby');
        const nome = (dialogo.getAttribute('aria-label') ?? (rotulo ? document.getElementById(rotulo)?.textContent : '') ?? '').trim();
        if (/^Anúncio/.test(nome)) anotar(`diálogo: ${nome}`);
      }
      const texto = document.body?.textContent ?? '';
      for (const procurado of textos) if (texto.includes(procurado)) anotar(`texto: ${procurado}`);
    };
    // Uma conferência a cada 100 ms no máximo: a corrida muda a página o tempo todo, e um anúncio
    // (ou um pedido de anúncio) fica na tela por segundos.
    let agendada = false;
    new MutationObserver(() => {
      if (agendada) return;
      agendada = true;
      setTimeout(() => {
        agendada = false;
        conferir();
      }, 100);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  }, MONETIZACAO);
}

/** Momentos marcantes abrem antes do resto e saem com "Continuar". */
async function passarMomentos(page: Page): Promise<void> {
  const titulo = page.getByRole('main').getByRole('heading', { level: 1 }).first();
  for (let vistos = 0; vistos < 10; vistos++) {
    await titulo.waitFor();
    const texto = (await titulo.textContent()) ?? '';
    if (!texto.startsWith('Momento marcante')) return;
    await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
    await expect(titulo).not.toHaveText(texto);
  }
}

/** Resolve as decisões pendentes da tela com a primeira escolha (a "natural") e fecha os desfechos. */
async function resolverDecisoes(page: Page): Promise<void> {
  const principal = page.getByRole('main');
  const escolhas = principal.getByRole('group', { name: 'Escolhas' });
  const seguir = principal.getByRole('button', { name: /^(Próxima decisão|Continuar)$/ });
  for (let vez = 0; vez < 12; vez++) {
    if (await escolhas.count()) {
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

/** Assina a primeira proposta do fechamento (ou cumpre o contrato): a temporada vira. */
async function virar(page: Page): Promise<void> {
  await irPara(page, 'Carreira');
  await page
    .getByRole('button', { name: /^(Assinar|Cumprir o contrato)/ })
    .first()
    .click();
  await expect(page.getByRole('banner').first()).toContainText('Etapa 1 de');
}

/** Uma etapa inteira, pelos botões de cada tela, como o jogador faria com pressa. */
async function disputarEtapa(page: Page): Promise<void> {
  const inicio = page.getByRole('button', { name: /^(Iniciar fim de semana|Correr mesmo lesionado|Acompanhar dos boxes)$/ });
  await inicio.click();
  // Fora da etapa (lesão, suspensão), o reserva corre: o resultado vem direto.
  await expect(page.getByRole('button', { name: /^(Disputar treino livre|Simular a etapa)$/ })).toBeVisible();
  const ausente = page.getByRole('button', { name: 'Simular a etapa' });
  if (await ausente.count()) {
    await ausente.click();
    return;
  }
  await page.getByRole('button', { name: 'Disputar treino livre' }).click();
  await page.getByRole('button', { name: 'Disputar classificação' }).click();
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  // A largada vem aberta no grid; depois, o resto da corrida de uma vez.
  await responderLance(page, 'piloto');
  await page.getByRole('button', { name: 'Simular até o fim' }).click();
  await page.getByRole('button', { name: 'Concluir etapa e salvar' }).click();
}

test('uma temporada inteira no build normal, sem anúncio e sem oferta de anúncio', async ({ page }) => {
  test.setTimeout(420_000);
  const erros = vigiarErros(page);
  await vigiarMonetizacao(page);
  await abrirSave(page, SAVE_FECHAMENTO);
  await passarMomentos(page);
  await virar(page);
  const topo = page.getByRole('banner').first();
  const total = Number((await topo.textContent())?.match(/Etapa 1 de (\d+)/)?.[1] ?? 0);
  expect(total).toBeGreaterThan(0);

  for (let etapa = 1; etapa <= total; etapa++) {
    await passarMomentos(page);
    await irPara(page, 'Fim de semana');
    await resolverDecisoes(page);
    await expect(topo).toContainText(`Etapa ${etapa} de ${total}`);
    await disputarEtapa(page);
  }

  // Fechada a temporada: os momentos do fim do ano, as decisões e a virada seguinte.
  await passarMomentos(page);
  await irPara(page, 'Painel');
  await resolverDecisoes(page);
  await virar(page);
  await page.waitForTimeout(1500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __vigia?: Vigia }).__vigia?.achados ?? ['vigia ausente'])).toEqual([]);
  expect(erros).toEqual([]);
});
