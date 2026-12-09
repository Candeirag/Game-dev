/**
 * Apoio aos specs dos responsáveis, da privacidade e dos anúncios (Fase 9, build de teste): o que fica
 * no aparelho antes de a página abrir (responsáveis, conta da loja simulada), o PIN digitado no
 * teclado do jogo e a virada de temporada, que é quando o anúncio entre temporadas pode aparecer.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { abrirSave, irPara } from '../apoio';

/**
 * Save no fechamento da 6ª temporada (versão 13, a de agora): assinar leva à 7ª, uma virada que já
 * pode ter o anúncio entre temporadas (as primeiras viradas da carreira não têm nenhum).
 */
export const SAVE_FECHAMENTO = 'tests/fixtures/v13/monoposto-fim-de-temporada.json';

/** O PIN que os specs criam. */
export const PIN = '1357';

/**
 * Deixa os responsáveis gravados no aparelho antes de o jogo abrir (`apex.guardian`, como o jogo
 * grava), sem PIN. Só na primeira abertura: o que o teste mudar depois (recarregando a página) fica.
 */
export async function semearResponsaveis(
  page: Page,
  valores: { adConsent?: 'unasked' | 'granted' | 'denied'; ads?: 'allowed' | 'blocked'; purchases?: 'ask' | 'allowed' | 'blocked' },
): Promise<void> {
  const estado = {
    v: 1,
    pin: null,
    purchases: 'ask',
    ads: 'allowed',
    failedAttempts: 0,
    lockedUntil: null,
    resetRequestedAt: null,
    adConsent: 'unasked',
    ...valores,
  };
  await page.addInitScript((json) => {
    if (localStorage.getItem('apex.guardian') === null) localStorage.setItem('apex.guardian', json);
  }, JSON.stringify(estado));
}

/** O que o jogo guardou dos responsáveis neste aparelho. */
export async function responsaveisGravados(page: Page): Promise<{ pin: unknown; purchases: string; ads: string; adConsent: string }> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('apex.guardian') ?? 'null'));
}

/** O registro de anúncios do aparelho (denúncias e a marca do último anúncio entre temporadas). */
export async function registroDeAnuncios(page: Page): Promise<{ reports: unknown[] } | null> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('apex.adLog') ?? 'null'));
}

/**
 * Grava a conta da loja simulada no armazenamento do jogo (IndexedDB, chave `loja-de-teste`), como
 * se uma compra tivesse sido aprovada e ainda não entregue: ao abrir, a loja do jogo a recebe.
 */
export async function gravarCompraDeTeste(page: Page, productId: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova carreira' }).waitFor();
  const conta = { version: 1, counter: 1, receipts: [{ transactionId: 'teste-000001', productId, state: 'active', delivered: false }] };
  await page.evaluate(async (valor) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const pedido = indexedDB.open('apex-motorsport-dynasty', 1);
      pedido.onupgradeneeded = () => {
        if (!pedido.result.objectStoreNames.contains('saves')) pedido.result.createObjectStore('saves');
      };
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(pedido.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transacao = db.transaction('saves', 'readwrite');
      transacao.objectStore('saves').put(valor, 'loja-de-teste');
      transacao.oncomplete = () => resolve();
      transacao.onerror = () => reject(transacao.error);
    });
    db.close();
  }, conta);
  await page.reload();
}

/** Digita um PIN no teclado do jogo, tecla por tecla. */
export async function digitarPin(dialogo: Locator, pin: string): Promise<void> {
  for (const digito of pin) await dialogo.getByRole('button', { name: digito, exact: true }).click();
}

/** Pelo menu inicial, abre Ajustes. */
export async function abrirAjustesDoMenu(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes', level: 1 })).toBeVisible();
}

/** Pelo menu inicial, abre Responsáveis (Ajustes → Responsáveis). */
export async function abrirResponsaveis(page: Page): Promise<void> {
  await abrirAjustesDoMenu(page);
  await page.getByRole('button', { name: 'Abrir Responsáveis' }).click();
  await expect(page.getByRole('heading', { name: 'Responsáveis', level: 1 })).toBeVisible();
}

/** Cria o PIN pela tela Responsáveis (já aberta), digitado duas vezes. */
export async function criarPin(page: Page, pin = PIN): Promise<void> {
  await page.getByRole('button', { name: 'Criar PIN', exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Criar PIN' });
  await expect(dialogo).toContainText('Passo 1 de 2');
  await digitarPin(dialogo, pin);
  await expect(dialogo).toContainText('Digite o PIN novo mais uma vez');
  await digitarPin(dialogo, pin);
  await expect(dialogo).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'PIN criado.' })).toBeVisible();
}

/**
 * Abre o save do fechamento. Ele guarda momentos marcantes ainda não vistos: cada um abre antes do
 * resto e sai com "Continuar". O aviso passageiro da importação espera os momentos e só aparece
 * depois deles (`abrirSave` não o encontra para fechar): fechado aqui, ele não fica por cima dos
 * cartões nos prints.
 */
export async function abrirSaveDoFechamento(page: Page): Promise<void> {
  await abrirSave(page, SAVE_FECHAMENTO);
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

/** Abre o save do fechamento e assina o contrato da temporada seguinte (a virada). */
export async function virarTemporada(page: Page): Promise<void> {
  await abrirSaveDoFechamento(page);
  await irPara(page, 'Carreira');
  await page
    .getByRole('button', { name: /^(Assinar|Cumprir o contrato)/ })
    .first()
    .click();
  await expect(page.getByRole('banner').first()).toContainText('Etapa 1 de');
}
