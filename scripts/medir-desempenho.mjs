/**
 * Medição de desempenho no celular (Fase 8). Abre o build de produção no Chromium, na tela deitada
 * (844×390, densidade 2, toque), com a CPU estrangulada pelo protocolo de depuração (4× mais lenta,
 * perto de um celular médio), e cronometra o que o jogador faz:
 *
 *   a) abrir o jogo até o menu inicial responder, sem saves e com um save grande no slot automático;
 *   b) abrir o save grande ("Continuar") até o Painel;
 *   c) avançar etapas: decisões pendentes, treino, classificação, largada, "Simular até o fim",
 *      "Concluir etapa e salvar" e a volta ao Painel, várias vezes seguidas;
 *   d) o fechamento da temporada: a última etapa do ano, as propostas e a assinatura do contrato.
 *      As etapas entre (c) e a última são jogadas sem estrangular a CPU e sem cronometrar.
 *
 * De cada passo saem três números: a resposta (do toque até a tela seguinte pintada), o tempo em
 * que a thread principal ficou ocupada (com o trabalho que vem depois da pintura, como a gravação
 * automática) e a maior tarefa (acima de 50 ms a tela engasga; acima de 200 ms, trava). A
 * transmissão da corrida, que fica rodando depois da largada, é medida à parte: quadros por
 * segundo nos 3 s seguintes. No Chromium sem GPU a pintura do canvas é feita em software, então
 * esse número é pessimista perto de um celular.
 *
 * Uso:
 *   npm run perf                                   # build + 3 rodadas com o save de dinastia
 *   npm run perf -- --sem-build --rodadas 5 --etapas 2 --cpu 6 --save tests/fixtures/v11/outro.json
 *   npm run perf -- --comparar ../build-antigo     # compara com outro build (pasta com index.html)
 *   npm run perf -- --pasta ../build-novo --comparar ../build-antigo   # dois builds guardados
 *   npm run perf -- --json --saida medidas.json
 *   npm run perf -- --verboso                      # lista cada passo enquanto mede
 *
 * Com --comparar, os dois builds são servidos ao mesmo tempo e as rodadas se alternam (antigo e
 * atual, depois atual e antigo...): o que mais estiver rodando na máquina pesa igual nos dois.
 * Para guardar o build de antes de uma mudança: `npm run build && cp -r dist ../build-antigo`.
 *
 * Não faz parte da verificação (`npm run check`): os tempos dependem da máquina e do que mais
 * estiver rodando nela. Compare sempre medianas tiradas na mesma máquina, de preferência com
 * --comparar.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const OPCOES = {
  save: 'tests/fixtures/v11/dinastia-segunda-geracao.json',
  cpu: 4,
  rodadas: 3,
  /** Quantas etapas cronometrar no passo (c). */
  etapas: 3,
  porta: 4319,
  build: true,
  fechamento: true,
  /** Pasta do build medido (o "depois", com --comparar). */
  pasta: 'dist',
  /** Pasta de outro build, para comparar (o "antes"). */
  comparar: '',
  /** Lista cada passo na saída de erros enquanto mede. */
  verboso: false,
  json: false,
  saida: '',
};

for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  const valor = () => {
    const v = process.argv[++i];
    if (v === undefined) throw new Error(`Falta o valor de ${arg}.`);
    return v;
  };
  if (arg === '--save') OPCOES.save = valor();
  else if (arg === '--cpu') OPCOES.cpu = Number(valor());
  else if (arg === '--rodadas') OPCOES.rodadas = Number(valor());
  else if (arg === '--etapas') OPCOES.etapas = Number(valor());
  else if (arg === '--porta') OPCOES.porta = Number(valor());
  else if (arg === '--comparar') OPCOES.comparar = valor();
  else if (arg === '--pasta') {
    OPCOES.pasta = valor();
    OPCOES.build = false;
  } else if (arg === '--sem-build') OPCOES.build = false;
  else if (arg === '--sem-fechamento') OPCOES.fechamento = false;
  else if (arg === '--json') OPCOES.json = true;
  else if (arg === '--verboso') OPCOES.verboso = true;
  else if (arg === '--saida') OPCOES.saida = valor();
  else if (arg === '--help' || arg === '-h') {
    console.log(
      readFileSync(new URL(import.meta.url), 'utf8')
        .split('*/')[0]
        .replace(/^\/\*\*\n?/, '')
        .replace(/^ \* ?/gm, ''),
    );
    process.exit(0);
  } else throw new Error(`Opção desconhecida: ${arg} (veja --help).`);
}
for (const chave of ['cpu', 'rodadas', 'etapas', 'porta']) {
  if (!Number.isFinite(OPCOES[chave]) || OPCOES[chave] < (chave === 'etapas' ? 0 : 1)) throw new Error(`Valor inválido para --${chave}.`);
}
for (const pasta of [OPCOES.comparar, OPCOES.pasta === 'dist' ? '' : OPCOES.pasta]) {
  if (pasta && !existsSync(join(pasta, 'index.html'))) throw new Error(`Não há build em ${pasta} (falta o index.html).`);
}

const aviso = (texto) => process.stderr.write(`${texto}\n`);

/* ------------------------------------------------------------------ pacotes */

/** Tamanho, com e sem gzip, dos arquivos JavaScript e CSS do build. */
function pacotesDe(pasta) {
  const assets = join(pasta, 'assets');
  const arquivos = new Map();
  for (const nome of readdirSync(assets)) {
    if (!/\.(js|css)$/.test(nome)) continue;
    const conteudo = readFileSync(join(assets, nome));
    arquivos.set(nome, { bytes: statSync(join(assets, nome)).size, gzip: gzipSync(conteudo).length });
  }
  return arquivos;
}

function somar(arquivos, nomes) {
  let bytes = 0;
  let gzip = 0;
  let quantos = 0;
  for (const nome of nomes) {
    const item = arquivos.get(nome);
    if (!item) continue;
    bytes += item.bytes;
    gzip += item.gzip;
    quantos += 1;
  }
  return { arquivos: quantos, bytes, gzip };
}

/* ------------------------------------------------------------------ página */

/**
 * Instalado antes de qualquer script do jogo: anota as tarefas longas e dá os apoios da medição.
 * As ações e as condições de chegada são descritas por objetos simples (passados de fora):
 *
 * - ações: `{ tocar: alvo, dentro?: 'desfecho' }`, `{ escolher: true }` (a primeira escolha do
 *   cartão), `{ rota: '#/weekend' }` (a navegação, como um link);
 * - condições: `{ botao: alvo }`, `{ semBotao: alvo }`, `{ rota: '#/dashboard' }` (a rota com um
 *   título na tela), `{ cartao: bool }`, `{ desfecho: bool }`, `{ lance: bool }` (a tarja de um
 *   lance decisivo), `{ topo: 'regex' }` (a barra do topo), `{ seletor: 'css' }`,
 *   `{ semTexto: texto }`, `{ tituloDiferente: texto }`; uma lista vale se todas valem e
 *   `{ algum: [...] }` se uma vale.
 *
 * Um alvo é o nome do botão (texto exato) ou `{ re: 'expressão' }`.
 */
function instrumentar() {
  const tarefas = [];
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) tarefas.push({ inicio: e.startTime, duracao: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {
    // Sem o observador, as tarefas longas ficam zeradas.
  }
  const visivel = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !el.closest('[inert]');
  const nomeDe = (el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ');
  const casa = (nome, alvo) => (typeof alvo === 'string' ? nome === alvo : new RegExp(alvo.re).test(nome));
  const botao = (alvo, raiz = document) => {
    for (const el of raiz.querySelectorAll('button, a[href], [role="radio"]')) {
      if (!visivel(el) || el.disabled) continue;
      if (casa(nomeDe(el), alvo)) return el;
    }
    return null;
  };
  const cartao = () => document.querySelector('main [role="group"][aria-label="Escolhas"]');
  const desfecho = () => {
    for (const titulo of document.querySelectorAll('main section h3')) {
      if (titulo.textContent.startsWith('Desfecho: ')) return titulo.closest('section');
    }
    return null;
  };
  const condicao = (c) => {
    if (Array.isArray(c)) return c.every(condicao);
    if ('algum' in c) return c.algum.some(condicao);
    if ('botao' in c) return botao(c.botao) !== null;
    if ('semBotao' in c) return botao(c.semBotao) === null;
    if ('rota' in c) return window.location.hash.startsWith(c.rota) && document.querySelector('main h1, main h2') !== null;
    if ('cartao' in c) return (cartao() !== null) === c.cartao;
    if ('desfecho' in c) return (desfecho() !== null) === c.desfecho;
    if ('lance' in c) return (document.querySelector('[role="dialog"][aria-label^="Lance decisivo"]') !== null) === c.lance;
    if ('topo' in c) return new RegExp(c.topo).test(document.querySelector('header')?.textContent ?? '');
    if ('seletor' in c) return document.querySelector(c.seletor) !== null;
    if ('semTexto' in c) return !document.body.textContent.includes(c.semTexto);
    if ('tituloDiferente' in c) return (document.querySelector('main h1')?.textContent ?? '') !== c.tituloDiferente;
    throw new Error(`condição desconhecida: ${JSON.stringify(c)}`);
  };
  const agir = (a) => {
    if ('tocar' in a) {
      const raiz = a.dentro === 'desfecho' ? desfecho() : document;
      const el = raiz ? botao(a.tocar, raiz) : null;
      if (!el) throw new Error(`botão não encontrado: ${JSON.stringify(a.tocar)}`);
      el.click();
    } else if ('escolher' in a) cartao().querySelector('button').click();
    else if ('rota' in a) window.location.hash = a.rota;
    else throw new Error(`ação desconhecida: ${JSON.stringify(a)}`);
  };
  /** Espera `pronto()` valer e mais dois quadros (a tela pintada); devolve o instante. */
  const pintado = (pronto, descricao, prazo = 60_000) =>
    new Promise((resolve, reject) => {
      const limite = performance.now() + prazo;
      const olhar = () => {
        let ok = false;
        try {
          ok = pronto();
        } catch {
          ok = false;
        }
        if (ok) requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now())));
        else if (performance.now() > limite) reject(new Error(`a tela esperada não apareceu: ${descricao} (em ${window.location.hash || '#/'})`));
        else requestAnimationFrame(olhar);
      };
      olhar();
    });
  window.__perf = {
    tarefas,
    condicao,
    /** Executa a ação e espera a condição: devolve o instante do toque e quanto a tela levou para responder. */
    async passo(acao, chegada) {
      const inicio = performance.now();
      agir(acao);
      const fim = await pintado(() => condicao(chegada), JSON.stringify(chegada));
      return { inicio, resposta: fim - inicio };
    },
    /** Espera a condição, sem agir (abertura da página). */
    async quando(chegada, prazo) {
      return pintado(() => condicao(chegada), JSON.stringify(chegada), prazo);
    },
    /** Os intervalos entre quadros durante `ms` (a animação da corrida, por exemplo). */
    quadros(ms) {
      return new Promise((resolve) => {
        const marcas = [];
        const marcar = (t) => {
          marcas.push(t);
          if (t - marcas[0] < ms) requestAnimationFrame(marcar);
          else resolve(marcas.slice(1).map((x, i) => x - marcas[i]));
        };
        requestAnimationFrame(marcar);
      });
    },
    /** Espera a thread principal sossegar: nada gravando e nenhuma tarefa longa há `folga` ms. */
    sossego(folga = 350, prazo = 120_000) {
      return new Promise((resolve) => {
        const limite = performance.now() + prazo;
        let ultimaOlhada = performance.now();
        let calmoDesde = performance.now();
        const olhar = () => {
          const agora = performance.now();
          const ultima = tarefas.length ? tarefas[tarefas.length - 1] : null;
          const fimDaUltima = ultima ? ultima.inicio + ultima.duracao : 0;
          const gravando = document.querySelector('[aria-label="Salvando"], [aria-busy="true"]') !== null;
          // Se este temporizador atrasou muito, a thread estava ocupada mesmo sem tarefa longa anotada ainda.
          const atrasou = agora - ultimaOlhada > 120;
          ultimaOlhada = agora;
          if (gravando || atrasou) calmoDesde = agora;
          if ((agora - Math.max(fimDaUltima, calmoDesde) >= folga && !gravando) || agora > limite) resolve(agora);
          else setTimeout(olhar, 40);
        };
        setTimeout(olhar, 40);
      });
    },
  };
}

const mediana = (valores) => {
  const lista = [...valores].sort((a, b) => a - b);
  if (lista.length === 0) return 0;
  const meio = Math.floor(lista.length / 2);
  return lista.length % 2 ? lista[meio] : (lista[meio - 1] + lista[meio]) / 2;
};

async function tempoDeCpu(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0) * 1000;
}

/** Liga (ou desliga, com 1) o estrangulamento da CPU da página. */
async function estrangular(sessao, taxa) {
  await sessao.cdp.send('Emulation.setCPUThrottlingRate', { rate: taxa });
}

/** Uma página nova no contexto, com a CPU estrangulada e a medição ligada. */
async function abrirPagina(contexto, erros) {
  const page = await contexto.newPage();
  page.on('pageerror', (erro) => erros.push(String(erro)));
  const cdp = await contexto.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: OPCOES.cpu });
  return { page, cdp };
}

async function novaSessao(browser, url) {
  const contexto = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  await contexto.addInitScript(instrumentar);
  const erros = [];
  return { url, contexto, erros, ...(await abrirPagina(contexto, erros)) };
}

/**
 * Cronometra um passo: a ação, a chegada da tela seguinte e o trabalho que vem depois (até a
 * thread sossegar). Devolve a resposta, a thread ocupada e as tarefas longas do passo. Com
 * `comAnimacao` (a largada, depois da qual a corrida fica rodando na tela), conta só até a tela
 * responder: a transmissão é medida à parte, em quadros por segundo (`transmissao`).
 */
async function passo(sessao, nome, acao, chegada, { comAnimacao = false } = {}) {
  if (OPCOES.verboso) aviso(`  ${nome}`);
  const antes = await tempoDeCpu(sessao.cdp);
  let medida;
  try {
    medida = await sessao.page.evaluate(([a, c]) => window.__perf.passo(a, c), [acao, chegada]);
  } catch (erro) {
    await sessao.page.screenshot({ path: 'test-results/medir-desempenho-falha.png' }).catch(() => undefined);
    throw new Error(`Passo "${nome}" falhou (print em test-results/medir-desempenho-falha.png): ${erro instanceof Error ? erro.message : erro}`);
  }
  const { inicio, resposta } = medida;
  const sossegou = comAnimacao ? inicio + resposta : await sessao.page.evaluate(() => window.__perf.sossego());
  const depois = await tempoDeCpu(sessao.cdp);
  const tarefas = await sessao.page.evaluate(([t0, t1]) => window.__perf.tarefas.filter((t) => t.inicio + t.duracao > t0 && t.inicio < t1), [inicio, sossegou]);
  return {
    nome,
    resposta,
    ocupada: depois - antes,
    longas: tarefas.length,
    maiorLonga: tarefas.reduce((maior, t) => Math.max(maior, t.duracao), 0),
    ateSossegar: sossegou - inicio,
  };
}

const condicao = (sessao, c) => sessao.page.evaluate((x) => window.__perf.condicao(x), c);

/**
 * A transmissão da corrida rodando: quadros por segundo, o intervalo entre quadros que só 5% passam
 * (p95) e quanto da thread ficou ocupada, durante `ms` milissegundos. No Chromium sem GPU, a
 * pintura do canvas é feita em software: o número é pessimista perto de um celular, que pinta na GPU.
 */
async function transmissao(sessao, ms = 3000) {
  const antes = await tempoDeCpu(sessao.cdp);
  const intervalos = await sessao.page.evaluate((x) => window.__perf.quadros(x), ms);
  const depois = await tempoDeCpu(sessao.cdp);
  const ordenados = [...intervalos].sort((a, b) => a - b);
  const duracao = intervalos.reduce((soma, x) => soma + x, 0) || 1;
  return {
    quadros: intervalos.length / (duracao / 1000),
    p95: ordenados[Math.floor(ordenados.length * 0.95)] ?? 0,
    ocupada: Math.min(1, (depois - antes) / duracao),
  };
}

/** Grava o save no slot automático, como o jogo o deixa no navegador (IndexedDB). */
async function gravarNoAparelho(page, json) {
  await page.evaluate(async (texto) => {
    const db = await new Promise((resolve, reject) => {
      const pedido = indexedDB.open('apex-motorsport-dynasty', 1);
      pedido.onupgradeneeded = () => {
        if (!pedido.result.objectStoreNames.contains('saves')) pedido.result.createObjectStore('saves');
      };
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(pedido.error);
    });
    await new Promise((resolve, reject) => {
      const transacao = db.transaction('saves', 'readwrite');
      transacao.objectStore('saves').put(JSON.parse(texto), 'auto');
      transacao.oncomplete = () => resolve();
      transacao.onerror = () => reject(transacao.error);
    });
    db.close();
  }, json);
}

/** Abertura da página até o menu responder: primeira pintura, botão "Nova carreira" e lista de saves conferida. */
async function medirAbertura(sessao) {
  const antes = await tempoDeCpu(sessao.cdp);
  await sessao.page.goto(sessao.url, { waitUntil: 'commit' });
  const marcos = await sessao.page.evaluate(async () => {
    const perf = window.__perf;
    const menu = await perf.quando({ botao: 'Nova carreira' });
    // A lista de saves mostra "Verificando saves…" até a leitura e a conferência terminarem.
    const saves = await perf.quando([{ botao: 'Nova carreira' }, { semTexto: 'Verificando saves' }]);
    const pintura = performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint')?.startTime ?? 0;
    const scripts = performance
      .getEntriesByType('resource')
      .map((e) => e.name.split('/').pop() ?? '')
      .filter((nome) => nome.endsWith('.js'));
    return { pintura, menu, saves, scripts };
  });
  const sossegou = await sessao.page.evaluate(() => window.__perf.sossego());
  const depois = await tempoDeCpu(sessao.cdp);
  const tarefas = await sessao.page.evaluate(() => window.__perf.tarefas);
  return {
    ...marcos,
    ocupada: depois - antes,
    longas: tarefas.length,
    maiorLonga: tarefas.reduce((maior, t) => Math.max(maior, t.duracao), 0),
    ateSossegar: sossegou,
  };
}

/** Um momento marcante (primeira vitória, primeiro título) entra no lugar da tela: fecha e segue. */
async function fecharMomentos(sessao, passos) {
  for (let i = 0; i < 8; i++) {
    const titulo = await sessao.page.evaluate(() => document.querySelector('main h1')?.textContent ?? '');
    if (!titulo.startsWith('Momento marcante')) return;
    passos.push(await passo(sessao, 'momento marcante: continuar', { tocar: 'Continuar' }, { tituloDiferente: titulo }));
  }
}

/** Decisões pendentes: um cartão por vez, a primeira escolha (a "natural") e o botão do desfecho. */
async function resolverDecisoes(sessao, passos) {
  for (let i = 0; i < 16; i++) {
    const cartao = await condicao(sessao, { cartao: true });
    const desfecho = await condicao(sessao, { desfecho: true });
    if (!cartao && !desfecho) return;
    // O cartão ignora toques durante a entrada (220 ms).
    await sessao.page.waitForTimeout(400);
    if (cartao && !desfecho) {
      passos.push(await passo(sessao, 'decisão: escolher', { escolher: true }, { desfecho: true }));
      await sessao.page.waitForTimeout(400);
    }
    passos.push(await passo(sessao, 'decisão: seguir', { tocar: { re: '^(Próxima decisão|Continuar)$' }, dentro: 'desfecho' }, { desfecho: false }));
  }
}

const INICIAR = { re: '^(Iniciar fim de semana|Correr mesmo lesionado|Acompanhar dos boxes)$' };

/**
 * Joga uma etapa inteira pelos botões da tela, como o jogador: decisões pendentes (a primeira
 * escolha de cada cartão), treino, classificação, largada entregue ao piloto, "Simular até o fim",
 * "Concluir etapa e salvar" e a volta ao Painel. Devolve os passos cronometrados.
 */
async function jogarEtapa(sessao, transmissoes = []) {
  const passos = [];
  const anotar = async (...args) => passos.push(await passo(sessao, ...args));
  await resolverDecisoes(sessao, passos);
  await anotar(
    'abrir o fim de semana',
    { rota: '#/weekend' },
    { algum: [{ botao: INICIAR }, { botao: 'Disputar treino livre' }, { botao: 'Simular a etapa' }] },
  );
  await anotar('iniciar o fim de semana', { tocar: INICIAR }, { algum: [{ botao: 'Disputar treino livre' }, { botao: 'Simular a etapa' }] });
  if (await condicao(sessao, { botao: 'Simular a etapa' })) {
    await anotar('simular a etapa (fora do carro)', { tocar: 'Simular a etapa' }, { semBotao: 'Simular a etapa' });
  } else {
    await anotar('treino livre', { tocar: 'Disputar treino livre' }, { botao: 'Disputar classificação' });
    await anotar('classificação', { tocar: 'Disputar classificação' }, { botao: 'Ir para a largada' });
    await anotar('ir para a largada', { tocar: 'Ir para a largada' }, { lance: true });
    await anotar('largada (lance com o piloto)', { tocar: 'Deixar com o piloto' }, { botao: 'Simular até o fim' }, { comAnimacao: true });
    transmissoes.push(await transmissao(sessao));
    await anotar('simular até o fim', { tocar: 'Simular até o fim' }, { botao: 'Concluir etapa e salvar' });
    await anotar('concluir etapa e salvar', { tocar: 'Concluir etapa e salvar' }, { semBotao: 'Concluir etapa e salvar' });
  }
  await fecharMomentos(sessao, passos);
  await anotar('voltar ao painel', { rota: '#/dashboard' }, { rota: '#/dashboard' });
  return passos;
}

/** A etapa da vez e se o ano fechou, pela barra do topo ("Etapa 4 de 12 · …", "Temporada encerrada"). */
async function progresso(sessao) {
  return sessao.page.evaluate(() => {
    const texto = document.querySelector('header')?.textContent ?? '';
    const etapa = /Etapa (\d+) de (\d+)/.exec(texto);
    return { encerrada: texto.includes('Temporada encerrada'), etapa: etapa ? Number(etapa[1]) : null, total: etapa ? Number(etapa[2]) : null };
  });
}

/** Uma rodada completa da medição, num contexto novo (armazenamento vazio). */
async function rodada(browser, url, json) {
  // (a) Abertura sem saves.
  let sessao = await novaSessao(browser, url);
  const aberturaVazia = await medirAbertura(sessao);
  // O save grande vai para o slot automático, e a página é aberta de novo, do zero.
  await gravarNoAparelho(sessao.page, json);
  await sessao.page.close();
  sessao = { ...sessao, ...(await abrirPagina(sessao.contexto, sessao.erros)) };
  const aberturaComSave = await medirAbertura(sessao);
  const scripts = aberturaVazia.scripts;

  // (b) Abrir o save grande: "Continuar" até o Painel.
  const abrirSave = await passo(sessao, 'abrir o save (Continuar → Painel)', { tocar: { re: '^Continuar: ' } }, { rota: '#/dashboard' });
  await sessao.cdp.send('HeapProfiler.collectGarbage');
  const memoria = (await sessao.cdp.send('Runtime.getHeapUsage')).usedSize;
  // O save pode abrir num momento marcante ainda não visto: ele sai da frente antes das etapas.
  await fecharMomentos(sessao, []);

  // (c) Etapas seguidas.
  const etapas = [];
  const transmissoes = [];
  for (let i = 0; i < OPCOES.etapas; i++) {
    if ((await progresso(sessao)).encerrada) break;
    etapas.push(await jogarEtapa(sessao, transmissoes));
  }

  // (d) Fechamento: as etapas até a última do ano vão sem estrangular e sem cronometrar.
  let fechamento = null;
  if (OPCOES.fechamento) {
    await estrangular(sessao, 1);
    for (let i = 0; i < 40; i++) {
      const agora = await progresso(sessao);
      if (agora.encerrada || agora.etapa === null || agora.etapa >= agora.total) break;
      await jogarEtapa(sessao);
    }
    await estrangular(sessao, OPCOES.cpu);
    let ultima = null;
    if (!(await progresso(sessao)).encerrada) ultima = await jogarEtapa(sessao);
    const concluir = ultima?.find((p) => p.nome === 'concluir etapa e salvar' || p.nome === 'simular a etapa (fora do carro)') ?? null;
    // Cartões do fim do ano, antes das propostas.
    const decisoes = [];
    await resolverDecisoes(sessao, decisoes);
    const propostas = await passo(
      sessao,
      'abrir as propostas (Carreira)',
      { rota: '#/career' },
      { algum: [{ botao: { re: '^(Assinar|Cumprir o contrato)$' } }, { seletor: 'main button[aria-pressed]' }] },
    );
    // A primeira proposta que dá para aceitar.
    await sessao.page.evaluate(() => {
      const pronta = () => window.__perf.condicao({ botao: { re: '^(Assinar|Cumprir o contrato)$' } });
      if (pronta()) return;
      for (const linha of document.querySelectorAll('main button[aria-pressed]')) {
        linha.click();
        if (pronta()) return;
      }
    });
    await sessao.page.waitForTimeout(300);
    const assinar = await passo(
      sessao,
      'assinar o contrato (temporada nova)',
      { tocar: { re: '^(Assinar|Cumprir o contrato)$' } },
      { topo: 'Etapa 1 de \\d+' },
    );
    fechamento = { concluir, decisoes, propostas, assinar };
  }

  const erros = sessao.erros;
  await sessao.contexto.close();
  return { aberturaVazia, aberturaComSave, abrirSave, memoria, etapas, transmissoes, fechamento, erros, scripts };
}

/* ------------------------------------------------------------------ relatório */

const ms = (valor) => `${Math.round(valor)} ms`;
const kb = (bytes) => `${(bytes / 1024).toFixed(0)} kB`;

/** As medidas de uma série de rodadas (as do mesmo build), em medianas. */
function resumir(rodadas, arquivos) {
  const med = (de, campo) => mediana(rodadas.map((r) => de(r)?.[campo] ?? 0));
  const linha = (de, resposta = 'resposta') => ({ resposta: med(de, resposta), ocupada: med(de, 'ocupada'), maior: med(de, 'maiorLonga') });
  const medidas = [];
  medidas.push(['(a) Abrir o jogo: primeira pintura', { resposta: med((r) => r.aberturaVazia, 'pintura') }]);
  medidas.push(['(a) Abrir o jogo: menu respondendo (sem saves)', linha((r) => r.aberturaVazia, 'menu')]);
  medidas.push(['(a) Abrir o jogo: menu com o save grande conferido', linha((r) => r.aberturaComSave, 'saves')]);
  medidas.push(['(b) Abrir o save grande: "Continuar" até o Painel', linha((r) => r.abrirSave)]);
  // Cada passo da etapa, somando as etapas de todas as rodadas: mediana (e o pior caso da maior tarefa).
  const porNome = new Map();
  for (const r of rodadas)
    for (const etapa of r.etapas)
      for (const p of etapa) {
        if (!porNome.has(p.nome)) porNome.set(p.nome, []);
        porNome.get(p.nome).push(p);
      }
  for (const [nome, lista] of porNome) {
    medidas.push([
      `(c) ${nome}`,
      {
        resposta: mediana(lista.map((p) => p.resposta)),
        ocupada: mediana(lista.map((p) => p.ocupada)),
        maior: mediana(lista.map((p) => p.maiorLonga)),
        pior: Math.max(...lista.map((p) => p.maiorLonga)),
      },
    ]);
  }
  const etapas = rodadas.flatMap((r) => r.etapas);
  if (etapas.length > 0) {
    const total = (campo) => mediana(etapas.map((etapa) => etapa.reduce((soma, p) => soma + p[campo], 0)));
    medidas.push([
      `**(c) Etapa inteira (${Math.round(mediana(etapas.map((e) => e.length)))} toques)**`,
      {
        resposta: total('resposta'),
        ocupada: total('ocupada'),
        maior: mediana(etapas.map((etapa) => Math.max(...etapa.map((p) => p.maiorLonga)))),
        pior: Math.max(...etapas.map((etapa) => Math.max(...etapa.map((p) => p.maiorLonga)))),
      },
    ]);
  }
  if (rodadas.length > 0 && rodadas.every((r) => r.fechamento)) {
    if (rodadas.every((r) => r.fechamento.concluir))
      medidas.push(['(d) Última etapa do ano: concluir e fechar a temporada', linha((r) => r.fechamento.concluir)]);
    medidas.push(['(d) Abrir as propostas (Carreira)', linha((r) => r.fechamento.propostas)]);
    medidas.push(['(d) Assinar o contrato: temporada nova', linha((r) => r.fechamento.assinar)]);
  }
  const scripts = [...new Set(rodadas.flatMap((r) => r.scripts))];
  const transmissoes = rodadas.flatMap((r) => r.transmissoes);
  return {
    medidas,
    transmissao: transmissoes.length
      ? {
          quadros: mediana(transmissoes.map((t) => t.quadros)),
          p95: mediana(transmissoes.map((t) => t.p95)),
          ocupada: mediana(transmissoes.map((t) => t.ocupada)),
        }
      : null,
    memoria: mediana(rodadas.map((r) => r.memoria)),
    menu: somar(arquivos, scripts),
    js: somar(
      arquivos,
      [...arquivos.keys()].filter((n) => n.endsWith('.js')),
    ),
    css: somar(
      arquivos,
      [...arquivos.keys()].filter((n) => n.endsWith('.css')),
    ),
    maiores: [...arquivos.entries()]
      .filter(([n]) => n.endsWith('.js'))
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .slice(0, 4)
      .map(([n, a]) => `${n.replace(/-[\w-]{8}\.js$/, '.js')} ${kb(a.bytes)}`),
    erros: [...new Set(rodadas.flatMap((r) => r.erros))],
  };
}

function condicoes(navegador) {
  const save = `${OPCOES.save.split('/').pop()} (${(statSync(OPCOES.save).size / 1024 / 1024).toFixed(2)} MB)`;
  return `Condições: Chromium ${navegador}, 844×390 com densidade 2 e toque, CPU ${OPCOES.cpu}× mais lenta, build de produção, save ${save}, ${OPCOES.rodadas} rodadas por build (medianas).`;
}

function pacotesEmTexto(r) {
  return [
    `Pacotes: JavaScript ${kb(r.js.bytes)} (${kb(r.js.gzip)} com gzip) em ${r.js.arquivos} arquivos; carregado até o menu responder: ${kb(r.menu.bytes)} (${kb(r.menu.gzip)} com gzip) em ${r.menu.arquivos}; CSS ${kb(r.css.bytes)}.`,
    `Maiores arquivos: ${r.maiores.join(', ')}.`,
    `Memória de JavaScript com o save aberto (depois da coleta): ${(r.memoria / 1024 / 1024).toFixed(1)} MB.`,
  ];
}

const TRANSMISSAO = 'Transmissão da corrida (3 s logo depois da largada, pintura em software)';

function relatorioSimples(navegador, r) {
  const linhas = [condicoes(navegador), '', '| Medida | Resposta | Thread ocupada | Maior tarefa |', '| --- | ---: | ---: | ---: |'];
  for (const [nome, m] of r.medidas) {
    const maior = m.maior === undefined ? '' : `${ms(m.maior)}${m.pior !== undefined ? ` (pior: ${ms(m.pior)})` : ''}`;
    linhas.push(`| ${nome} | ${ms(m.resposta)} | ${m.ocupada === undefined ? '' : ms(m.ocupada)} | ${maior} |`);
  }
  if (r.transmissao)
    linhas.push(
      '',
      `${TRANSMISSAO}: ${r.transmissao.quadros.toFixed(1)} quadros por segundo, p95 de ${ms(r.transmissao.p95)} entre quadros, thread ${Math.round(r.transmissao.ocupada * 100)}% ocupada.`,
    );
  linhas.push('', ...pacotesEmTexto(r));
  if (r.erros.length) linhas.push('', 'Erros de página durante a medição:', ...r.erros.map((e) => `  ${e}`));
  return linhas.join('\n');
}

function relatorioComparado(navegador, antes, depois) {
  const seta = (a, b) => (a === undefined || b === undefined ? '' : `${ms(a)} → ${ms(b)}`);
  const linhas = [
    condicoes(navegador),
    `Antes: ${OPCOES.comparar}. Depois: ${OPCOES.pasta}${OPCOES.pasta === 'dist' ? ' (este código)' : ''}. As rodadas se alternam entre os dois.`,
    '',
    '| Medida | Resposta (antes → depois) | Thread ocupada (antes → depois) | Maior tarefa (antes → depois) |',
    '| --- | ---: | ---: | ---: |',
  ];
  const deDepois = new Map(depois.medidas);
  for (const [nome, a] of antes.medidas) {
    const b = deDepois.get(nome);
    linhas.push(`| ${nome} | ${seta(a.resposta, b?.resposta)} | ${seta(a.ocupada, b?.ocupada)} | ${seta(a.maior, b?.maior)} |`);
  }
  for (const [nome, b] of depois.medidas) {
    if (!antes.medidas.some(([n]) => n === nome))
      linhas.push(
        `| ${nome} (só depois) | ${ms(b.resposta)} | ${b.ocupada === undefined ? '' : ms(b.ocupada)} | ${b.maior === undefined ? '' : ms(b.maior)} |`,
      );
  }
  if (antes.transmissao && depois.transmissao) {
    const a = antes.transmissao;
    const b = depois.transmissao;
    linhas.push(
      '',
      `${TRANSMISSAO}: ${a.quadros.toFixed(1)} → ${b.quadros.toFixed(1)} quadros por segundo; p95 entre quadros ${ms(a.p95)} → ${ms(b.p95)}; thread ocupada ${Math.round(a.ocupada * 100)}% → ${Math.round(b.ocupada * 100)}%.`,
    );
  }
  linhas.push('', 'Antes:', ...pacotesEmTexto(antes), '', 'Depois:', ...pacotesEmTexto(depois));
  const erros = [...antes.erros.map((e) => `  antes: ${e}`), ...depois.erros.map((e) => `  depois: ${e}`)];
  if (erros.length) linhas.push('', 'Erros de página durante a medição:', ...erros);
  return linhas.join('\n');
}

/* ------------------------------------------------------------------ execução */

async function esperarServidor(processo, url, porta) {
  const limite = Date.now() + 60_000;
  let saiu = false;
  processo.on('exit', () => {
    saiu = true;
  });
  while (Date.now() < limite) {
    if (saiu) throw new Error(`O servidor de prévia não subiu (a porta ${porta} está ocupada?).`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Ainda subindo.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`O servidor de prévia em ${url} não respondeu em 60 s.`);
}

async function principal() {
  if (OPCOES.build) {
    aviso('Gerando o build de produção...');
    const build = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
    if (build.status !== 0) throw new Error('O build falhou.');
  }
  if (!existsSync(join(OPCOES.pasta, 'index.html'))) throw new Error(`Não há build em ${OPCOES.pasta}: rode sem --sem-build.`);
  const json = readFileSync(OPCOES.save, 'utf8');
  const builds = [{ nome: 'depois', pasta: OPCOES.pasta }];
  if (OPCOES.comparar) builds.unshift({ nome: 'antes', pasta: OPCOES.comparar });
  const servidores = [];
  let browser;
  try {
    for (const [i, build] of builds.entries()) {
      const porta = OPCOES.porta + i;
      build.url = `http://localhost:${porta}/`;
      // O Vite é chamado direto pelo Node (sem npx): assim o encerramento no fim alcança o processo certo.
      const servidor = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', build.pasta, '--port', String(porta), '--strictPort'], {
        stdio: 'ignore',
      });
      servidores.push(servidor);
      await esperarServidor(servidor, build.url, porta);
      build.rodadas = [];
    }
    browser = await chromium.launch();
    for (let i = 0; i < OPCOES.rodadas; i++) {
      // A ordem se alterna a cada rodada (A B, B A, ...): a carga da máquina pesa igual nos dois.
      const ordem = i % 2 === 0 ? builds : [...builds].reverse();
      for (const build of ordem) {
        aviso(`Rodada ${i + 1} de ${OPCOES.rodadas}${builds.length > 1 ? ` (${build.nome})` : ''}...`);
        build.rodadas.push(await rodada(browser, build.url, json));
      }
    }
    const navegador = browser.version();
    const resumos = builds.map((b) => resumir(b.rodadas, pacotesDe(b.pasta)));
    const texto = OPCOES.json
      ? JSON.stringify(
          { opcoes: OPCOES, navegador, builds: builds.map((b, i) => ({ nome: b.nome, pasta: b.pasta, rodadas: b.rodadas, resumo: resumos[i] })) },
          null,
          2,
        )
      : resumos.length > 1
        ? relatorioComparado(navegador, resumos[0], resumos[1])
        : relatorioSimples(navegador, resumos[0]);
    if (OPCOES.saida) writeFileSync(OPCOES.saida, `${texto}\n`);
    console.log(texto);
  } finally {
    await browser?.close();
    for (const servidor of servidores) servidor.kill();
  }
}

principal().catch((erro) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
