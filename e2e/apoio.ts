/** Apoio aos testes no navegador: tamanhos de tela, abertura de saves e a verificação visual. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { descrever, medirContraste, reprovadas } from './contraste';

/**
 * Formatos conferidos. O aplicativo é feito para a tela deitada (844×390) e escala para tablet
 * e computador; o celular em pé continua valendo para quem joga pelo navegador.
 */
export const TELAS = [
  { nome: 'em-pe', width: 390, height: 844, toque: true, celular: true },
  { nome: 'deitado', width: 844, height: 390, toque: true, celular: true },
  { nome: 'tablet', width: 1180, height: 820, toque: true, celular: false },
  { nome: 'computador', width: 1366, height: 768, toque: false, celular: false },
] as const;

/** Menor lado aceito para uma área de toque, em px (44, com meio pixel de folga de arredondamento). */
const TOQUE_MINIMO = 43.5;

export const SAVES = {
  naLargada: 'tests/fixtures/v3/atual-kart-na-largada.json',
  fimDeTemporada: 'tests/fixtures/v3/atual-fim-de-temporada.json',
  formula: 'tests/fixtures/v2/formula-mid-season.json',
  antesDaReformulacao: 'tests/fixtures/v3/antes-da-reformulacao-kart-na-largada.json',
  /** Saves da versão 3, de antes dos nomes próprios das categorias: abrem pela migração 3 → 4. */
  antigoComAcademia: 'tests/fixtures/v3/fase0-monoposto-com-academia.json',
  antigoNoTopo: 'tests/fixtures/v3/fase0-topo-fim-de-temporada.json',
  antigoDirigente: 'tests/fixtures/v3/fase0-dirigente-dono-de-equipe.json',
  /** Save da versão 6: nascido no interior, com a mudança para São Paulo pendente e um traço revelado. */
  nascimento: 'tests/fixtures/v6/nascimento-mudanca-pendente.json',
  /** Saves da versão 9 (Fase 5): o rival do kart de volta nas fórmulas, com o cartão do reencontro pendente; e um cartão com escolha de traço. */
  historiaRival: 'tests/fixtures/v9/historia-rival-do-kart-nas-formulas.json',
  escolhaDeTraco: 'tests/fixtures/v9/cartao-com-escolha-de-traco.json',
  /**
   * Saves da versão 10 (Fase 6), todos da mesma família (semente 3): a aposentadoria no meio do ano
   * e no fechamento, com as propostas do ano de transição; o ano de transição em andamento (embaixador,
   * com um cartão pendente); os filhos no teste do kart; o dirigente com dois filhos candidatos; a
   * sucessão com quatro filhos e as vagas; a segunda geração nas pistas e nos negócios; e o herdeiro
   * no fechamento, com a proposta da equipe da família e os apoios de legado.
   */
  aposentadoriaNoMeioDoAno: 'tests/fixtures/v10/aposentadoria-no-meio-do-ano.json',
  fechamentoComAnoDeTransicao: 'tests/fixtures/v10/fechamento-com-ano-de-transicao.json',
  anoDeTransicao: 'tests/fixtures/v10/ano-de-transicao-em-andamento.json',
  filhosNoTesteDoKart: 'tests/fixtures/v10/filhos-no-teste-do-kart.json',
  dirigenteComFilhoPiloto: 'tests/fixtures/v10/dirigente-com-filho-piloto.json',
  sucessaoComVariosFilhos: 'tests/fixtures/v10/sucessao-com-varios-filhos.json',
  segundaGeracao: 'tests/fixtures/v10/dinastia-segunda-geracao.json',
  herdeiroComEquipeDaFamilia: 'tests/fixtures/v10/herdeiro-com-equipe-da-familia.json',
  segundaGeracaoDonaDeEquipe: 'tests/fixtures/v10/segunda-geracao-dona-de-equipe.json',
  /**
   * Saves da versão 11 (Fase 7): o fim de semana com a meta do olheiro; o fechamento com o título,
   * os prêmios do ano e a tela do primeiro título por mostrar; e logo depois da primeira vitória.
   */
  /**
   * O dirigente no Campeonato Mundial de Kart, num save da versão 11, de antes de cada categoria de
   * kart ter um nome só: abre pela migração 11 → 12, com o rótulo "Kart Mundial" na barra do topo.
   */
  dirigenteNoKartMundial: 'tests/fixtures/v11/dirigente-no-meio-da-temporada.json',
  metasComOlheiro: 'tests/fixtures/v11/metas-com-olheiro.json',
  fimDeTemporadaComPremios: 'tests/fixtures/v11/fim-de-temporada-com-premios.json',
  momentoPrimeiraVitoria: 'tests/fixtures/v11/momento-primeira-vitoria.json',
} as const;

/** Nomes de marcas reais que saves antigos traziam por extenso e que não podem aparecer em tela nenhuma. */
export const NOMES_ANTIGOS = /\bF[1-4]\b|Fórmula [1-4]\b/;

/**
 * Os rótulos curtos que o Campeonato Brasileiro e o Mundial de Kart tinham até o save 11 (o "nacional"
 * e o "internacional" depois de "Kart"), que não podem sobrar em tela nenhuma depois da migração.
 */
export const ROTULOS_ANTIGOS_DO_KART = /Kart (?:Inter)?[Nn]acional/;

/**
 * O ícone da aba: o Chrome comum (não o do Playwright) às vezes ainda pede `/favicon.ico` por conta
 * própria e registra o 404 no console. O jogo declara o dele (`favicon.svg`, no `index.html`); esse
 * erro, e só esse, não conta.
 */
const ERRO_DO_ICONE = /favicon/i;

/** Erros de página e de console acumulados durante um teste (menos o do ícone da aba). */
export function vigiarErros(page: Page): string[] {
  const erros: string[] = [];
  page.on('pageerror', (error) => erros.push(String(error)));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // O texto do 404 não diz o endereço ("Failed to load resource: … 404"): quem diz é a origem da mensagem.
    if (ERRO_DO_ICONE.test(message.location().url) || ERRO_DO_ICONE.test(message.text())) return;
    erros.push(message.text());
  });
  return erros;
}

/** Abre o jogo no menu inicial e importa um save pelo seletor de arquivo. */
export async function abrirSave(page: Page, arquivo: string): Promise<void> {
  await page.goto('/');
  await page.setInputFiles('input[type=file]', arquivo);
  await page.waitForURL(/#\/dashboard/);
  const aviso = page.getByRole('button', { name: 'Fechar aviso' });
  if (await aviso.count()) await aviso.click();
}

/**
 * Deixa um save gravado no armazenamento do navegador, como se uma versão anterior do jogo o
 * tivesse salvado naquele slot, e recarrega o menu inicial.
 */
export async function gravarNoAparelho(page: Page, slot: string, arquivo: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nova carreira' }).waitFor();
  await page.evaluate(
    async ([chave, json]) => {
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
        transacao.objectStore('saves').put(JSON.parse(json), chave);
        transacao.oncomplete = () => resolve();
        transacao.onerror = () => reject(transacao.error);
      });
      db.close();
    },
    [slot, readFileSync(arquivo, 'utf8')] as const,
  );
  await page.reload();
}

/** Vai para uma tela pela navegação do jogo (trilho, barra inferior ou "Mais"). */
export async function irPara(page: Page, nome: string): Promise<void> {
  // O nome do link pode vir seguido de um aviso ("Carreira Há propostas"), por isso a busca é pelo começo.
  const link = new RegExp(`^${nome}`);
  // Logo depois de abrir um save a moldura ainda pode estar entrando: espera a navegação aparecer.
  await page.getByRole('navigation', { name: 'Navegação principal' }).first().waitFor();
  const direto = page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: link });
  if (await direto.count()) await direto.first().click();
  else {
    await page.getByRole('button', { name: 'Mais', exact: true }).click();
    // O "Mais" fecha a cada troca de tela. Com a máquina carregada, o toque pode cair no meio da
    // entrada do painel (o link ganha o foco, mas o clique não chega a ele): toca de novo até fechar.
    const mais = page.getByRole('dialog', { name: 'Mais telas' });
    const destino = mais.getByRole('link', { name: link });
    await destino.waitFor();
    await expect(async () => {
      if (await mais.count()) await destino.click({ timeout: 5_000 });
      await expect(mais).toHaveCount(0, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  }
  // Espera a troca de tela e as imagens (sprites e fontes) assentarem.
  await page.waitForTimeout(350);
}

/**
 * Lances decisivos (Fase 4). A corrida para numa tarja presa ao pé da tela, sem tempo limite, e só
 * anda de novo com a resposta do jogador. Para quem corre não existe mais o botão "Largar": a
 * corrida começa pela resposta ao lance da largada, que já vem aberto no grid.
 */

/**
 * A tarja do lance aberto. `tipo` é o título do lance ("Largada", "Ataque", "Defesa", "Chuva
 * começando", "Última volta", "Parada") ou uma expressão que case com ele (/Ataque|Defesa/); sem
 * ele, qualquer lance.
 */
export function tarjaDoLance(page: Page, tipo?: string | RegExp): Locator {
  if (tipo === undefined) return page.getByRole('dialog', { name: /^Lance decisivo: / });
  if (typeof tipo === 'string') return page.getByRole('dialog', { name: `Lance decisivo: ${tipo}`, exact: true });
  return page.getByRole('dialog', { name: new RegExp(`^Lance decisivo: (?:${tipo.source})$`) });
}

/** As opções do lance aberto (os pneus do lance de parada ficam em outro grupo e não entram aqui). */
export function opcoesDoLance(page: Page): Locator {
  return tarjaDoLance(page).getByRole('radiogroup', { name: 'Opções do lance' }).getByRole('radio');
}

/**
 * Como responder a um lance:
 * - 'piloto': o botão "Deixar com o piloto" (o piloto decide pelo estilo dele);
 * - 'segura': a primeira opção de menor prejuízo se der errado ("sem risco" ou "perde pouco"; sem elas, "perde posição"), e "Confirmar";
 * - 'ousada': a primeira de maior prejuízo ("pode abandonar"), e "Confirmar";
 * - uma expressão: a opção cujo nome acessível casa com ela ("Mergulhar na freada: 77% de chance..."), e "Confirmar".
 */
export type RespostaAoLance = 'piloto' | 'segura' | 'ousada' | RegExp;

const RISCOS = ['sem risco', 'se errar: perde pouco', 'se errar: perde posição', 'se errar: pode abandonar'] as const;

/** Marca uma opção do lance aberto, sem confirmar, e devolve o nome acessível dela (rótulo, chance e prejuízo se errar). */
export async function escolherOpcao(page: Page, resposta: Exclude<RespostaAoLance, 'piloto'>): Promise<string> {
  const opcoes = opcoesDoLance(page);
  await opcoes.first().waitFor();
  const nomes = await opcoes.evaluateAll((lista) => lista.map((opcao) => opcao.getAttribute('aria-label') ?? ''));
  let indice = -1;
  if (resposta instanceof RegExp) indice = nomes.findIndex((nome) => resposta.test(nome));
  else {
    // O prejuízo vem por extenso no nome da opção, depois da chance: "...; se errar: perde pouco" ou "...; se errar: perde pouco, escolha do piloto".
    for (const risco of resposta === 'segura' ? RISCOS : [...RISCOS].reverse()) {
      indice = nomes.findIndex((nome) => new RegExp(`; ${risco}(,|$)`).test(nome));
      if (indice >= 0) break;
    }
  }
  expect(indice, `nenhuma opção do lance casa com ${String(resposta)}; as opções são:\n  ${nomes.join('\n  ')}`).toBeGreaterThanOrEqual(0);
  const opcao = opcoes.nth(indice);
  await opcao.click();
  await expect(opcao).toHaveAttribute('aria-checked', 'true');
  return nomes[indice] ?? '';
}

/**
 * Responde ao lance aberto (espera a tarja, se ela ainda não apareceu) e devolve a opção escolhida
 * ('piloto' quando a decisão ficou com ele). No lance de parada, `pneu` troca o composto sugerido
 * ("Pneu duro (H)").
 */
export async function responderLance(page: Page, resposta: RespostaAoLance = 'segura', pneu?: string | RegExp): Promise<string> {
  const tarja = tarjaDoLance(page);
  await tarja.waitFor();
  if (resposta === 'piloto') {
    await tarja.getByRole('button', { name: 'Deixar com o piloto', exact: true }).click();
    return 'piloto';
  }
  const escolhida = await escolherOpcao(page, resposta);
  if (pneu) await tarja.getByRole('radiogroup', { name: 'Pneu a colocar' }).getByRole('radio', { name: pneu }).click();
  await tarja.getByRole('button', { name: 'Confirmar', exact: true }).click();
  return escolhida;
}

/**
 * Daqui em diante, todo lance que abrir é respondido sozinho, para os testes que só querem ver a
 * corrida andar. A resposta é dada quando o teste vai agir sobre a página ou esperar algo dela
 * (clique, `expect` de um elemento): esperas de relógio e `conferirTela` não respondem a nada.
 * Quem quer ver um lance aberto não liga isto, ou desliga antes com `pararDeResponder`.
 */
export async function responderLances(page: Page, resposta: RespostaAoLance = 'segura'): Promise<void> {
  await page.addLocatorHandler(
    tarjaDoLance(page),
    async () => {
      await responderLance(page, resposta);
    },
    // Um lance pode abrir logo atrás do outro (na cronometragem em 8×): não espera a tarja sumir.
    { noWaitAfter: true },
  );
}

/** Desfaz `responderLances`: o próximo lance fica aberto, à espera do teste. */
export async function pararDeResponder(page: Page): Promise<void> {
  await page.removeLocatorHandler(tarjaDoLance(page));
}

/**
 * Deixa a corrida andar até abrir um lance do tipo pedido ("Parada", /Ataque|Defesa/), respondendo aos
 * outros que aparecerem antes. Falha se a corrida acabar, ou o prazo vencer, sem esse lance.
 */
export async function correrAteOLance(page: Page, tipo: string | RegExp, resposta: RespostaAoLance = 'segura', prazo = 90_000): Promise<Locator> {
  const pedido = typeof tipo === 'string' ? new RegExp(`^Lance decisivo: ${tipo}$`) : new RegExp(`^Lance decisivo: (?:${tipo.source})$`);
  const resultado = page.getByRole('button', { name: 'Concluir etapa e salvar' });
  const limite = Date.now() + prazo;
  for (;;) {
    // Uma leitura só por volta do laço: o lance que está aberto agora é o pedido, ou é outro e recebe a resposta.
    const abertos = await tarjaDoLance(page).evaluateAll((lista) => lista.map((tarja) => tarja.getAttribute('aria-label') ?? ''));
    if (abertos.some((nome) => pedido.test(nome))) break;
    if (abertos.length > 0) await responderLance(page, resposta);
    else {
      expect(await resultado.count(), `a corrida acabou sem um lance de ${String(tipo)}`).toBe(0);
      expect(Date.now(), `nenhum lance de ${String(tipo)} abriu em ${prazo / 1000} s`).toBeLessThan(limite);
      await page.waitForTimeout(100);
    }
  }
  const alvo = tarjaDoLance(page, tipo);
  await expect(alvo).toBeVisible();
  return alvo;
}

/**
 * A faixa de desfecho de um lance, na corrida visual: "Deu certo" ou "Deu errado", com a frase do
 * que aconteceu. Fica alguns segundos sobre a pista (no lugar da tarja inferior).
 */
export function desfechoDoLance(page: Page): Locator {
  return page
    .locator('[data-slot="tarja-inferior"]')
    .getByRole('status')
    .filter({ hasText: /Deu (certo|errado)/ });
}

export interface Sobreposicao {
  imagem: string;
  texto: string;
  area: string;
}

/**
 * Procura imagem em cima de texto (ou texto em cima de imagem) no conteúdo da tela.
 *
 * "Imagem" é todo elemento de imagem: <img>, <canvas> e SVG com papel de imagem (o traçado das
 * pistas). Ícones de interface não entram. Para cada uma, compara a caixa visível com a de cada
 * trecho de texto visível; se as duas se cruzam por mais de 3 px, é um defeito.
 *
 * Ficam de fora, de propósito:
 * - o que está dentro de um elemento marcado com `data-overlay-ok` (a transmissão da corrida,
 *   em que nomes e placares ficam sobre a pista);
 * - barras fixas e grudadas (navegação, barra superior, comandos da corrida), que passam por
 *   cima do conteúdo ao rolar.
 */
export async function sobreposicoes(page: Page): Promise<Sobreposicao[]> {
  return page.evaluate(() => {
    type Box = { left: number; top: number; right: number; bottom: number };
    const cross = (a: Box, b: Box): Box | null => {
      const box = { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) };
      return box.right - box.left > 3 && box.bottom - box.top > 3 ? box : null;
    };
    const floating = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
        const position = getComputedStyle(node).position;
        if (position === 'fixed' || position === 'sticky') return true;
        if (node.hasAttribute('data-overlay-ok')) return true;
      }
      return false;
    };
    /** Parte da caixa que os contêineres com rolagem ou corte deixam aparecer. */
    const visibleBox = (element: Element, rect: DOMRect): Box | null => {
      let box: Box | null = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      for (let node = element.parentElement; box && node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible' || style.clipPath !== 'none') {
          const clip = node.getBoundingClientRect();
          const next = {
            left: Math.max(box.left, clip.left),
            top: Math.max(box.top, clip.top),
            right: Math.min(box.right, clip.right),
            bottom: Math.min(box.bottom, clip.bottom),
          };
          box = next.right - next.left > 0.5 && next.bottom - next.top > 0.5 ? next : null;
        }
      }
      return box;
    };
    const shown = (element: Element): boolean => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const name = (element: Element): string => {
      const label = element.getAttribute('aria-label') ?? element.getAttribute('alt') ?? element.getAttribute('title') ?? '';
      return `<${element.tagName.toLowerCase()}> ${label}`.trim();
    };

    const images = [...document.querySelectorAll('img, canvas, svg[role="img"]')]
      .filter((element) => shown(element) && !floating(element))
      .map((element) => ({ element, box: visibleBox(element, element.getBoundingClientRect()) }))
      .filter((item): item is { element: Element; box: Box } => item.box !== null);

    const found: { imagem: string; texto: string; area: string }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? '';
      const parent = node.parentElement;
      if (!text || !parent || !shown(parent) || floating(parent) || parent.closest('svg, script, style, .sr-only')) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const box = visibleBox(parent, rect);
        if (!box) continue;
        for (const image of images) {
          if (image.element.contains(parent)) continue;
          const hit = cross(box, image.box);
          if (hit)
            found.push({
              imagem: name(image.element),
              texto: text.slice(0, 50),
              area: `${Math.round(hit.right - hit.left)}×${Math.round(hit.bottom - hit.top)} px`,
            });
        }
      }
    }
    // Um mesmo par aparece uma vez só.
    const seen = new Set<string>();
    return found.filter((item) => {
      const key = `${item.imagem}|${item.texto}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
}

/**
 * Áreas de toque menores que 44×44 px. Conta tudo que é clicável e está visível: botões, links,
 * abas, campos e caixas de seleção (estas pelo rótulo que as envolve).
 */
export async function alvosPequenos(page: Page): Promise<string[]> {
  return page.evaluate((minimo) => {
    const found: string[] = [];
    for (const element of document.querySelectorAll('button, a[href], input, select, textarea, [role="tab"], summary')) {
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || element.closest('.sr-only, [inert]')) continue;
      if (element instanceof HTMLInputElement && (element.type === 'file' || element.type === 'hidden')) continue;
      const label = element.matches('input[type="checkbox"], input[type="radio"]') ? element.closest('label') : null;
      const box = (label ?? element).getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.width < minimo || box.height < minimo) {
        const name = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
        found.push(`<${element.tagName.toLowerCase()}> "${name}" (${Math.round(box.width)}×${Math.round(box.height)} px)`);
      }
    }
    return [...new Set(found)];
  }, TOQUE_MINIMO);
}

/**
 * Números fora da largura fixa: todo texto com algarismo tem de usar `tabular-nums` (tempos,
 * diferenças, dinheiro, posições e atributos não podem dançar quando mudam).
 */
export async function numerosSemLarguraFixa(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? '';
      const parent = node.parentElement;
      if (!/\d/.test(text) || !parent || parent.closest('svg, script, style, option, .sr-only')) continue;
      if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (!getComputedStyle(parent).fontVariantNumeric.includes('tabular-nums')) found.add(`"${text.slice(0, 40)}"`);
    }
    return [...found];
  });
}

/**
 * Texto pequeno em fonte condensada: a fonte de título (Barlow Condensed) só vale a partir de
 * 16 px, na escala de texto em vigor; abaixo disso é Inter.
 */
export async function condensadaPequena(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const scale = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-scale-user') || '1') || 1;
    const system = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-scale-system') || '1') || 1;
    const minimum = 16 * scale * system - 0.5;
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? '';
      const parent = node.parentElement;
      if (!text || !parent || parent.closest('svg, script, style, option, .sr-only')) continue;
      if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const style = getComputedStyle(parent);
      const family = style.fontFamily.split(',')[0]?.replace(/["']/g, '').trim() ?? '';
      if (/Condensed/i.test(family) && Number.parseFloat(style.fontSize) < minimum) found.add(`"${text.slice(0, 40)}" (${style.fontSize})`);
    }
    return [...found];
  });
}

/**
 * Alvos de toque colados: vizinhos precisam de uns 8 px entre si. Ficam de fora os que formam
 * um controle só, encostados de propósito e cada um com 44 px ou mais (abas, navegação, grupos
 * de botões como as velocidades da corrida) e as linhas de uma lista, uma embaixo da outra.
 */
export async function alvosColados(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const GAP = 7.5;
    const targets = [...document.querySelectorAll('button, a[href], input, select, textarea, summary')].filter((element) => {
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || element.closest('.sr-only, [inert]')) return false;
      if (element instanceof HTMLInputElement && (element.type === 'file' || element.type === 'hidden')) return false;
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    const group = (element: Element) => element.closest('[role="tablist"], [role="group"], [role="radiogroup"], [role="toolbar"], nav, ul, ol, table');
    // Barras fixas e grudadas passam por cima do conteúdo ao rolar: não são vizinhas dele.
    const floating = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
        const position = getComputedStyle(node).position;
        if (position === 'fixed' || position === 'sticky') return true;
      }
      return false;
    };
    const name = (element: Element) => (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);
    const found = new Set<string>();
    for (let i = 0; i < targets.length; i++) {
      for (let j = i + 1; j < targets.length; j++) {
        const a = targets[i];
        const b = targets[j];
        if (!a || !b || a.contains(b) || b.contains(a)) continue;
        if (floating(a) !== floating(b)) continue;
        // Partes de um mesmo controle (abas, navegação, lista) encostam de propósito.
        const shared = group(a);
        if (shared && shared === group(b)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        const gapX = Math.max(ra.left, rb.left) - Math.min(ra.right, rb.right);
        const gapY = Math.max(ra.top, rb.top) - Math.min(ra.bottom, rb.bottom);
        const side = overlapY > 4 && gapX >= -0.5 && gapX < GAP;
        const stacked = overlapX > 4 && gapY >= -0.5 && gapY < GAP;
        if (side || stacked) found.add(`"${name(a)}" e "${name(b)}" (${Math.round(side ? gapX : gapY)} px)`);
      }
    }
    return [...found];
  });
}

/**
 * Conteúdo escondido atrás das barras presas ao pé da tela (a barra do passo principal, a de
 * comandos da corrida, a navegação inferior). Com a página rolada até o fim, nenhum texto pode
 * ficar atrás delas: o conteúdo tem de terminar acima. Avisos passageiros (`data-transient`)
 * ficam de fora.
 */
export async function escondidoNoRodape(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const bars = [...document.querySelectorAll('body *')].filter((element) => {
      if (element.closest('[data-transient], [role="dialog"]')) return false;
      const style = getComputedStyle(element);
      if (style.position !== 'fixed' || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      const box = element.getBoundingClientRect();
      return box.height > 0 && box.width > window.innerWidth * 0.3 && box.bottom >= window.innerHeight - 2;
    });
    const floating = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
        const position = getComputedStyle(node).position;
        if (position === 'fixed' || position === 'sticky') return true;
      }
      return false;
    };
    /** Parte da caixa que os contêineres com rolagem ou corte deixam aparecer. */
    const clipped = (element: Element, rect: DOMRect): { left: number; top: number; right: number; bottom: number } | null => {
      let box: { left: number; top: number; right: number; bottom: number } | null = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      for (let node = element.parentElement; box && node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible' || style.clipPath !== 'none') {
          const clip = node.getBoundingClientRect();
          const next = {
            left: Math.max(box.left, clip.left),
            top: Math.max(box.top, clip.top),
            right: Math.min(box.right, clip.right),
            bottom: Math.min(box.bottom, clip.bottom),
          };
          box = next.right - next.left > 0.5 && next.bottom - next.top > 0.5 ? next : null;
        }
      }
      return box;
    };
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? '';
      const parent = node.parentElement;
      if (!text || !parent || floating(parent) || parent.closest('svg, script, style, .sr-only, [inert]')) continue;
      if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      range.selectNodeContents(node);
      for (const whole of range.getClientRects()) {
        const rect = clipped(parent, whole);
        if (!rect) continue;
        for (const bar of bars) {
          const box = bar.getBoundingClientRect();
          const overlapX = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
          const overlapY = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
          if (overlapX > 2 && overlapY > 2) found.add(`"${text.slice(0, 40)}" atrás de ${bar.getAttribute('aria-label') ?? bar.tagName.toLowerCase()}`);
        }
      }
    }
    window.scrollTo(0, 0);
    return [...found];
  });
}

/**
 * Linhas cortadas nas listas de linhas inteiras (`data-whole-rows`, como a torre da corrida):
 * parada, e também depois de rolada pelo jogador (até o meio de uma linha, até o fim e um pouco
 * acima do fim), a lista mostra cada linha inteira ou não mostra; a linha que gruda (a do
 * jogador) cobre por inteiro a vaga em que está.
 */
export async function linhasCortadas(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const found: string[] = [];
    const check = (list: Element, momento: string) => {
      const view = list.getBoundingClientRect();
      const rows = [...list.querySelectorAll<HTMLElement>('[data-row]')];
      const stuck = rows.filter((row) => getComputedStyle(row).position === 'sticky').map((row) => row.getBoundingClientRect());
      for (const row of rows) {
        const box = row.getBoundingClientRect();
        const label = `"${row.textContent?.trim().slice(0, 30)}" (${momento})`;
        if (getComputedStyle(row).position === 'sticky') {
          const shown = Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top);
          if (shown > 0.5 && shown < box.height - 0.5) found.push(`linha grudada cortada: ${label}`);
          continue;
        }
        let top = Math.max(box.top, view.top);
        let bottom = Math.min(box.bottom, view.bottom);
        // O pedaço coberto pela linha grudada não conta como visível.
        for (const cover of stuck) {
          if (cover.top <= top + 0.5 && cover.bottom > top) top = Math.max(top, cover.bottom);
          if (cover.bottom >= bottom - 0.5 && cover.top < bottom) bottom = Math.min(bottom, cover.top);
        }
        const shown = bottom - top;
        if (shown > 0.5 && shown < box.height - 0.5) found.push(`${label}: ${Math.round(shown)} de ${Math.round(box.height)} px`);
      }
    };
    for (const list of document.querySelectorAll<HTMLElement>('[data-whole-rows]')) {
      if (!list.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      check(list, 'parada');
      // Rolada pelo jogador até um ponto qualquer, e até o fim: depois de assentar, também só linhas inteiras.
      const row = list.querySelector<HTMLElement>('[data-row]');
      const height = row?.getBoundingClientRect().height ?? 0;
      const max = list.scrollHeight - list.clientHeight;
      if (height <= 0 || max <= 0) continue;
      const start = list.scrollTop;
      for (const [target, momento] of [
        [Math.min(max, height * 1.4), 'rolada até o meio de uma linha'],
        [max, 'rolada até o fim'],
        [Math.max(0, max - height * 0.6), 'subindo um pouco do fim'],
      ] as const) {
        list.scrollTop = target;
        list.dispatchEvent(new Event('scroll'));
        await wait(700);
        check(list, momento);
      }
      list.scrollTop = start;
      await wait(300);
    }
    return found;
  });
}

/**
 * Escapes escritos ao pé da letra na tela ("\\u00a0", "\\n"): no texto de JSX o JavaScript não
 * interpreta escapes, então um `\\u00a0` fora das chaves aparece para o jogador como está.
 */
export async function escapesNaTela(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      const match = /\\(u[0-9a-fA-F]{4}|u\{[0-9a-fA-F]+\}|x[0-9a-fA-F]{2}|[ntr])/.exec(text);
      if (match) found.add(`"${text.trim().slice(0, 50)}"`);
    }
    return [...found];
  });
}

/**
 * Tira o print da tela inteira e confere: sobreposição de imagem com texto, transbordo lateral,
 * contraste (texto, ícones e contornos), algarismos de largura fixa, fonte condensada só em texto
 * grande, linhas inteiras na torre, nada escondido atrás das barras do rodapé e, nos formatos de
 * toque, o tamanho das áreas de toque e o espaço entre elas.
 */
export async function conferirTela(page: Page, tela: string, formato: string): Promise<void> {
  await page.waitForTimeout(250);
  // Espera as entradas em curso terminarem (medir uma cor no meio de um esmaecer daria um valor errado).
  await page.evaluate(async () => {
    const running = document.getAnimations().filter((animation) => animation.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
  });
  // Nome de arquivo sem acentos nem espaços.
  const arquivo = tela
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');
  await page.screenshot({ path: `test-results/telas/${formato}/${arquivo}.png`, fullPage: true });
  // DOBRA=1: também o que aparece antes de rolar (a primeira dobra), para a revisão visual.
  if (process.env.DOBRA) await page.screenshot({ path: `test-results/dobra/${formato}/${arquivo}.png` });
  // AUDITORIA=<nome>: só levanta as medidas de contraste de cada tela (test-results/auditoria/<nome>), sem reprovar.
  if (process.env.AUDITORIA) {
    const pasta = `test-results/auditoria/${process.env.AUDITORIA}/${formato}`;
    mkdirSync(pasta, { recursive: true });
    writeFileSync(`${pasta}/${arquivo}.json`, JSON.stringify(await medirContraste(page)));
    return;
  }
  const achados = await sobreposicoes(page);
  const toque = TELAS.find((item) => item.nome === formato)?.toque ?? true;
  const pequenos = toque ? await alvosPequenos(page) : [];
  const medidas = reprovadas(await medirContraste(page));
  const soltos = await numerosSemLarguraFixa(page);
  const condensadas = await condensadaPequena(page);
  const cortadas = await linhasCortadas(page);
  const escapes = await escapesNaTela(page);
  const escondidos = await escondidoNoRodape(page);
  const colados = toque ? await alvosColados(page) : [];
  if (process.env.LEVANTAR) {
    for (const a of achados) console.log(`ACHADO ${formato} | ${tela} | ${a.imagem} × "${a.texto}" (${a.area})`);
    for (const alvo of pequenos) console.log(`ACHADO ${formato} | ${tela} | toque pequeno: ${alvo}`);
    for (const par of colados) console.log(`ACHADO ${formato} | ${tela} | alvos colados: ${par}`);
    for (const m of medidas) console.log(`ACHADO ${formato} | ${tela} | contraste: ${descrever(m)}`);
    for (const n of soltos) console.log(`ACHADO ${formato} | ${tela} | número sem largura fixa: ${n}`);
    for (const c of condensadas) console.log(`ACHADO ${formato} | ${tela} | condensada pequena: ${c}`);
    for (const c of cortadas) console.log(`ACHADO ${formato} | ${tela} | linha cortada: ${c}`);
    for (const e of escapes) console.log(`ACHADO ${formato} | ${tela} | escape literal na tela: ${e}`);
    for (const e of escondidos) console.log(`ACHADO ${formato} | ${tela} | escondido no rodapé: ${e}`);
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (sobra > 0) console.log(`ACHADO ${formato} | ${tela} | transbordo de ${sobra} px`);
    return;
  }
  expect(achados, `${tela} (${formato}): imagem sobre texto\n${achados.map((a) => `  ${a.imagem} × "${a.texto}" (${a.area})`).join('\n')}`).toEqual([]);
  const transbordo = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(transbordo, `${tela} (${formato}): a página passa ${transbordo} px da largura da tela`).toBeLessThanOrEqual(0);
  expect(pequenos, `${tela} (${formato}): áreas de toque menores que 44 px\n  ${pequenos.join('\n  ')}`).toEqual([]);
  expect(colados, `${tela} (${formato}): alvos de toque com menos de 8 px entre si\n  ${colados.join('\n  ')}`).toEqual([]);
  expect(medidas.map(descrever), `${tela} (${formato}): contraste abaixo do mínimo`).toEqual([]);
  expect(soltos, `${tela} (${formato}): números sem algarismos de largura fixa`).toEqual([]);
  expect(condensadas, `${tela} (${formato}): texto pequeno em fonte condensada`).toEqual([]);
  expect(cortadas, `${tela} (${formato}): linha cortada na lista`).toEqual([]);
  expect(escapes, `${tela} (${formato}): escape escrito ao pé da letra no texto (use {'\\u00a0'} no JSX)`).toEqual([]);
  expect(escondidos, `${tela} (${formato}): conteúdo escondido atrás da barra do rodapé (com a página rolada até o fim)`).toEqual([]);
}
