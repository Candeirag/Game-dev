/**
 * Conferência visual das telas da monetização (Fase 9), no build de teste: as mesmas medidas de
 * `e2e/telas.spec.ts` (sobreposição, largura, contraste, toque, espaço entre alvos, barra do pé), nos
 * mesmos quatro formatos, com os prints em test-results/telas/<formato>/loja-*.png.
 *
 * Cada pacote da fase põe as telas dele num teste próprio, dentro do mesmo laço de formatos.
 */
import { type Locator, type Page, expect, test } from '@playwright/test';
import { SAVES, TELAS, abrirSave, conferirTela, irPara, vigiarErros } from '../apoio';
import {
  PIN,
  abrirAjustesDoMenu,
  abrirSaveDoFechamento,
  criarPin,
  digitarPin,
  gravarCompraDeTeste,
  semearResponsaveis,
  virarTemporada,
} from './apoio-responsaveis';

/** O cartão de um produto da Loja, pelo nome. */
function cartaoDaLoja(page: Page, nome: string): Locator {
  return page
    .getByRole('main')
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: nome, exact: true }) });
}

for (const formato of TELAS) {
  test.describe(`telas da loja em ${formato.width}×${formato.height}`, () => {
    test.use({
      viewport: { width: formato.width, height: formato.height },
      deviceScaleFactor: formato.celular ? 2 : 1,
      isMobile: formato.celular,
      hasTouch: formato.toque,
    });

    test('Ajustes, Responsáveis e Privacidade e anúncios, pelo menu inicial', async ({ page }) => {
      const erros = vigiarErros(page);
      // Uma compra na conta da loja de teste, para o painel "Modo de teste" ter o que estornar.
      await gravarCompraDeTeste(page, 'capacete-mare');
      await abrirAjustesDoMenu(page);
      const principal = page.getByRole('main');
      await expect(principal.getByRole('button', { name: 'Abrir Responsáveis' })).toBeVisible();
      await expect(principal.getByRole('button', { name: 'Restaurar compras' })).toBeVisible();
      await expect(principal.getByRole('listitem').filter({ hasText: 'teste-000001' })).toBeVisible();
      await conferirTela(page, 'loja-ajustes-menu', formato.nome);

      await principal.getByRole('button', { name: 'Abrir Responsáveis' }).click();
      await expect(page.getByRole('heading', { name: 'Responsáveis', level: 1 })).toBeVisible();
      await conferirTela(page, 'loja-responsaveis-sem-pin', formato.nome);
      await page.getByRole('button', { name: 'Criar PIN', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Criar PIN' })).toBeVisible();
      await conferirTela(page, 'loja-responsaveis-criar-pin', formato.nome);
      await page.getByRole('dialog', { name: 'Criar PIN' }).getByRole('button', { name: 'Cancelar' }).click();
      await criarPin(page);
      await conferirTela(page, 'loja-responsaveis-com-pin', formato.nome);
      await page.getByRole('radiogroup', { name: 'Compras' }).getByRole('radio', { name: 'Bloquear' }).click();
      await expect(page.getByRole('dialog', { name: 'Mudar as compras' })).toBeVisible();
      await conferirTela(page, 'loja-responsaveis-pedir-pin', formato.nome);
      await page.getByRole('dialog', { name: 'Mudar as compras' }).getByRole('button', { name: 'Cancelar' }).click();
      await page.getByRole('button', { name: 'Esqueci o PIN' }).click();
      await expect(page.getByRole('dialog', { name: 'Esqueci o PIN' })).toBeVisible();
      await conferirTela(page, 'loja-responsaveis-esqueci-o-pin', formato.nome);
      await page.getByRole('dialog', { name: 'Esqueci o PIN' }).getByRole('button', { name: 'Pedir um PIN novo' }).click();
      await expect(page.getByRole('main')).toContainText('Até lá, o PIN atual e as restrições continuam valendo.');
      await conferirTela(page, 'loja-responsaveis-espera', formato.nome);

      // Privacidade e anúncios: as três abas.
      await page.getByRole('link', { name: 'Privacidade e anúncios' }).click();
      await expect(page.getByRole('heading', { name: 'Privacidade e anúncios', level: 1 })).toBeVisible();
      await conferirTela(page, 'loja-privacidade-dados', formato.nome);
      for (const [aba, arquivo] of [
        ['Política e termos', 'loja-privacidade-documentos'],
        ['Contato e denúncia', 'loja-privacidade-contato'],
      ] as const) {
        await page.getByRole('main').getByRole('tab', { name: aba, exact: true }).click();
        await conferirTela(page, arquivo, formato.nome);
      }
      expect(erros).toEqual([]);
    });

    test('Ajustes dentro da carreira', async ({ page }) => {
      const erros = vigiarErros(page);
      await abrirSaveDoFechamento(page);
      await irPara(page, 'Ajustes');
      await expect(page.getByRole('main').getByRole('button', { name: 'Abrir Privacidade e anúncios' })).toBeVisible();
      await conferirTela(page, 'loja-ajustes-carreira', formato.nome);
      await page.getByRole('main').getByRole('button', { name: 'Abrir Responsáveis' }).click();
      await expect(page.getByRole('heading', { name: 'Responsáveis', level: 1 })).toBeVisible();
      await conferirTela(page, 'loja-responsaveis-carreira', formato.nome);
      expect(erros).toEqual([]);
    });

    test('cartão de consentimento e anúncio de teste, na virada de temporada', async ({ page }) => {
      const erros = vigiarErros(page);
      await virarTemporada(page);
      const cartao = page.getByRole('dialog', { name: 'Anúncios no jogo' });
      await expect(cartao).toBeVisible();
      await conferirTela(page, 'loja-cartao-de-consentimento', formato.nome);
      await cartao.getByRole('button', { name: 'Recusar anúncios' }).click();
      await expect(cartao).toHaveCount(0);
      expect(erros).toEqual([]);
    });

    test('anúncio de teste entre temporadas', async ({ page }) => {
      const erros = vigiarErros(page);
      await semearResponsaveis(page, { adConsent: 'granted' });
      await virarTemporada(page);
      const anuncio = page.getByRole('dialog', { name: 'Anúncio' });
      await expect(anuncio).toBeVisible();
      await anuncio.getByRole('button', { name: 'Denunciar anúncio' }).click();
      await expect(anuncio).toContainText('O anúncio terminou. Pode fechar.', { timeout: 10_000 });
      await conferirTela(page, 'loja-anuncio-de-teste', formato.nome);
      await anuncio.getByRole('button', { name: 'Voltar ao jogo' }).click();
      await expect(anuncio).toHaveCount(0);
      expect(erros).toEqual([]);
    });

    test('Loja: as três abas, o caminho de uma compra e o investimento numa carreira', async ({ page }) => {
      const erros = vigiarErros(page);
      // O menu inicial, com a entrada da Loja ao lado de Conquistas e Hall da Fama.
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Loja', exact: true })).toBeVisible();
      await conferirTela(page, 'loja-menu-principal', formato.nome);
      // A grade dos atalhos fica equilibrada: dois por linha, todos com a mesma largura.
      const atalho = (nome: string) => page.getByRole('button', { name: nome, exact: true });
      const caixas = await Promise.all(['Conquistas', 'Hall da Fama', 'Loja', 'Modos de jogo'].map((nome) => atalho(nome).boundingBox()));
      const [conquistas, hall, loja, modos] = caixas.map((caixa) => caixa ?? { x: 0, y: 0, width: 0, height: 0 });
      expect(Math.abs(conquistas.y - hall.y)).toBeLessThan(1);
      expect(Math.abs(loja.y - modos.y)).toBeLessThan(1);
      expect(loja.y).toBeGreaterThan(conquistas.y);
      for (const caixa of [hall, loja, modos]) expect(Math.abs(caixa.width - conquistas.width)).toBeLessThan(1);
      // No build só com a loja (sem os modos do premium), a Loja sobra sozinha e ocupa a linha inteira.
      await atalho('Modos de jogo').evaluate((botao) => botao.remove());
      const sozinha = await atalho('Loja').boundingBox();
      expect(Math.abs((sozinha?.width ?? 0) - (hall.x + hall.width - conquistas.x))).toBeLessThan(1);
      await page.reload();
      // Pelo menu inicial, sem carreira: Dinastia (a primeira aba), Visual e Investimento.
      await page.getByRole('button', { name: 'Loja', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Loja', level: 1 })).toBeVisible();
      const principal = page.getByRole('main');
      await expect(cartaoDaLoja(page, 'Dinastia')).toBeVisible();
      await conferirTela(page, 'loja-dinastia', formato.nome);
      await principal.getByRole('tab', { name: 'Visual', exact: true }).click();
      await expect(principal.getByRole('heading', { name: 'Capacetes' })).toBeVisible();
      await conferirTela(page, 'loja-visual', formato.nome);
      await principal.getByRole('tab', { name: 'Investimento', exact: true }).click();
      await expect(principal).toContainText('O que o dinheiro não faz');
      await conferirTela(page, 'loja-investimento-sem-carreira', formato.nome);

      // A compra, passo a passo: a confirmação e, sem PIN, o convite para criar o PIN.
      await principal.getByRole('tab', { name: 'Visual', exact: true }).click();
      await cartaoDaLoja(page, 'Capacete Brasa').getByRole('button', { name: 'Comprar', exact: true }).click();
      const confirmacao = page.getByRole('dialog', { name: 'Capacete Brasa' });
      await expect(confirmacao).toContainText('7 dias');
      await conferirTela(page, 'loja-confirmacao', formato.nome);
      await confirmacao.getByRole('button', { name: 'Comprar', exact: true }).click();
      const convite = page.getByRole('dialog', { name: 'Falta o PIN dos responsáveis' });
      await expect(convite).toBeVisible();
      await conferirTela(page, 'loja-convite-do-pin', formato.nome);
      await convite.getByRole('button', { name: 'Ir para Responsáveis' }).click();
      await expect(page.getByRole('heading', { name: 'Responsáveis', level: 1 })).toBeVisible();
      await criarPin(page);

      // Com o PIN: o teclado do PIN, a folha da loja de teste e o resultado.
      await page.goto('/#/menu/loja?tab=visual');
      await cartaoDaLoja(page, 'Capacete Brasa').getByRole('button', { name: 'Comprar', exact: true }).click();
      await page.getByRole('dialog', { name: 'Capacete Brasa' }).getByRole('button', { name: 'Comprar', exact: true }).click();
      const pin = page.getByRole('dialog', { name: 'PIN dos responsáveis' });
      await expect(pin).toBeVisible();
      await conferirTela(page, 'loja-pin-da-compra', formato.nome);
      await digitarPin(pin, PIN);
      const folha = page.getByRole('dialog', { name: 'Compra de teste' });
      await expect(folha).toContainText('Compra de teste: nada é cobrado.');
      await conferirTela(page, 'loja-folha-de-teste', formato.nome);
      await folha.getByRole('button', { name: 'Confirmar', exact: true }).click();
      const concluida = page.getByRole('dialog', { name: 'Compra concluída' });
      await expect(concluida).toBeVisible();
      await conferirTela(page, 'loja-compra-concluida', formato.nome);
      await concluida.getByRole('button', { name: 'Fechar', exact: true }).last().click();
      await expect(concluida).toHaveCount(0);

      // Numa carreira: o investimento com o valor desta carreira e quantos pacotes ainda cabem.
      await abrirSave(page, SAVES.formula);
      await irPara(page, 'Loja');
      await page.getByRole('main').getByRole('tab', { name: 'Investimento', exact: true }).click();
      await expect(page.getByRole('main')).toContainText('Dinheiro do jogo nesta carreira');
      await conferirTela(page, 'loja-investimento-carreira', formato.nome);
      // A tela do piloto, com o piloto desenhado e o carro na pintura em uso.
      await irPara(page, 'Piloto');
      await expect(page.getByTestId('piloto-desenhado')).toBeVisible();
      await conferirTela(page, 'loja-piloto', formato.nome);
      expect(erros).toEqual([]);
    });

    test('nascimento premium, modos de jogo, o desafio no Painel e os saves a mais', async ({ page }) => {
      const erros = vigiarErros(page);
      // Sem o Dinastia: as origens e os modos bloqueados, com a Loja e a família humilde.
      await page.goto('/');
      await page.getByRole('button', { name: 'Nova carreira' }).click();
      await expect(page.getByRole('button', { name: 'Seguir com a família humilde' })).toBeVisible();
      await conferirTela(page, 'loja-nascimento-bloqueado', formato.nome);
      await page.goto('/');
      await page.getByRole('button', { name: 'Modos de jogo' }).click();
      await expect(page.getByRole('main')).toContainText('Os desafios e o desafio semanal fazem parte do Dinastia.');
      await conferirTela(page, 'loja-modos-bloqueados', formato.nome);

      // Com o Dinastia: os modos, o nascimento com a origem e o país, o de um desafio e o da semana.
      await gravarCompraDeTeste(page, 'premium-dinastia');
      await page.getByRole('button', { name: 'Modos de jogo' }).click();
      await expect(page.getByRole('button', { name: 'Começar o desafio semanal' })).toBeVisible();
      await conferirTela(page, 'loja-modos', formato.nome);
      await page.getByRole('button', { name: 'Começar o desafio semanal' }).click();
      await expect(page.getByRole('heading', { name: 'Nascimento', level: 1 })).toBeVisible();
      await conferirTela(page, 'loja-nascimento-semanal', formato.nome);
      await page.getByRole('button', { name: 'Continuar', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Começar o desafio' }).first()).toBeVisible();
      await conferirTela(page, 'loja-piloto-semanal', formato.nome);
      await page.goto('/#/new?desafio=campeao-de-equipe-pequena');
      await expect(page.getByRole('banner').first()).toContainText('Desafio:');
      await conferirTela(page, 'loja-nascimento-desafio', formato.nome);
      await page.goto('/#/new?origem=abroad&pais=PT');
      await expect(page.getByRole('group', { name: 'Origem da família' })).toBeVisible();
      await conferirTela(page, 'loja-nascimento-premium', formato.nome);

      // Dentro da carreira: o cartão do desafio, o resultado da semana e os slots a mais.
      await abrirSave(page, 'e2e/loja/saves/desafio-em-andamento.json');
      await expect(page.locator('#desafio')).toContainText('Em andamento');
      await conferirTela(page, 'loja-painel-desafio', formato.nome);
      await abrirSave(page, 'e2e/loja/saves/desafio-semanal-fechado.json');
      await expect(page.locator('#desafio').getByRole('heading', { name: 'Resultado da semana' })).toBeVisible();
      await conferirTela(page, 'loja-painel-semanal-fechado', formato.nome);
      await irPara(page, 'Saves');
      await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'Slot 6' })).toHaveCount(1);
      await conferirTela(page, 'loja-saves-premium', formato.nome);
      expect(erros).toEqual([]);
    });

    test('recompensas de anúncio entre etapas e o aviso do anúncio entre temporadas', async ({ page }) => {
      const erros = vigiarErros(page);
      await semearResponsaveis(page, { adConsent: 'granted' });
      // Kart entre etapas, sem decisão pendente: a ficha de revisão e a proposta de patrocínio a mais.
      await abrirSave(page, 'tests/fixtures/v2/kart-pending-events.json');
      await irPara(page, 'Fim de semana');
      const principal = page.getByRole('main');
      await expect(principal.getByRole('button', { name: 'Assistir a um anúncio: receber 1 ficha de revisão', exact: true })).toBeVisible();
      await expect(principal.getByRole('button', { name: /^Assistir a um anúncio: receber a proposta de / })).toBeVisible();
      await conferirTela(page, 'loja-recompensas-entre-etapas', formato.nome);
      // No fechamento, perto de "Assinar": o anúncio entre temporadas nunca chega de surpresa.
      await abrirSaveDoFechamento(page);
      await irPara(page, 'Carreira');
      await expect(page.getByRole('main')).toContainText('Antes da próxima temporada aparece um anúncio curto.');
      await conferirTela(page, 'loja-aviso-entre-temporadas', formato.nome);
      expect(erros).toEqual([]);
    });
  });
}
