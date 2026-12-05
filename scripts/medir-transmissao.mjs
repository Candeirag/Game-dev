/**
 * Quantas vezes por segundo a transmissão da corrida redesenha a tela (Fase 9, regra 12: "a
 * transmissão não redesenha a tela sem necessidade"). Abre o build no Chromium, na tela deitada
 * (844×390, densidade 2, toque), leva o save de exemplo até a largada e mede, em cada estado:
 *
 *   - o lance da largada aberto, no grid (a imagem está parada);
 *   - as luzes de largada;
 *   - a corrida andando em 1×, na câmera que acompanha o carro e na câmera geral;
 *   - pausada;
 *   - um lance aberto no meio da corrida;
 *   - a página oculta, com a corrida andando;
 *   - depois da bandeirada, com o resultado na tela.
 *
 * De cada estado saem três números:
 *
 *   - desenhos por segundo: cada quadro desenhado começa por um `clearRect` no canvas da corrida;
 *   - quadros pedidos por segundo: os retornos de `requestAnimationFrame` que a página recebeu, de
 *     qualquer laço. É o que acorda o aparelho, mesmo quando nada é desenhado;
 *   - thread ocupada: quanto da thread principal trabalhou no período.
 *
 * Nos estados parados a medida sai duas vezes: nos 3 s logo depois de parar (a câmera e os carros
 * ainda assentam) e nos 3 s seguintes (aqui tem de dar zero).
 *
 * Uso:
 *   node scripts/medir-transmissao.mjs                       # build + medição
 *   node scripts/medir-transmissao.mjs --sem-build           # mede o que está em dist/
 *   node scripts/medir-transmissao.mjs --pasta ../outro      # mede outro build (pasta com index.html)
 *   node scripts/medir-transmissao.mjs --comparar ../antigo  # antes × depois, lado a lado
 *   node scripts/medir-transmissao.mjs --cpu 4               # CPU 4× mais lenta, como o `npm run perf`
 *   node scripts/medir-transmissao.mjs --json --saida medidas.json
 *
 * O Chromium sem GPU pinta o canvas em software: a thread ocupada é pessimista perto de um celular.
 * Os desenhos por segundo não dependem disso enquanto a máquina dá conta (com --cpu 4 ela deixa de
 * dar, e a corrida andando fica abaixo do teto). A página oculta é simulada (o navegador sem
 * interface não esconde abas): o navegador continua entregando quadros, coisa que um aparelho de
 * verdade não faz; a medida mostra o que o jogo faz por conta própria.
 *
 * Não faz parte da verificação (`npm run check`); o que trava a regra são `tests/frameLoop.test.ts`
 * e `e2e/ritmo.spec.ts`.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const OPCOES = {
  save: 'tests/fixtures/v3/atual-kart-na-largada.json',
  cpu: 1,
  porta: 4321,
  build: true,
  pasta: 'dist',
  comparar: '',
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
  else if (arg === '--porta') OPCOES.porta = Number(valor());
  else if (arg === '--comparar') OPCOES.comparar = valor();
  else if (arg === '--pasta') {
    OPCOES.pasta = valor();
    OPCOES.build = false;
  } else if (arg === '--sem-build') OPCOES.build = false;
  else if (arg === '--json') OPCOES.json = true;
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
for (const chave of ['cpu', 'porta']) {
  if (!Number.isFinite(OPCOES[chave]) || OPCOES[chave] < 1) throw new Error(`Valor inválido para --${chave}.`);
}

const aviso = (texto) => process.stderr.write(`${texto}\n`);

/** Instalado antes de qualquer script do jogo: conta os desenhos da corrida e os quadros pedidos. */
function instrumentar() {
  const medida = { desenhos: 0, quadros: 0 };
  window.__transmissao = medida;
  const limpar = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function (...args) {
    // Só o canvas da tela tem o rótulo; as imagens guardadas fora da tela não contam.
    if ((this.canvas?.getAttribute?.('aria-label') ?? '').startsWith('Corrida ao vivo')) medida.desenhos += 1;
    return limpar.apply(this, args);
  };
  const pedir = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (retorno) =>
    pedir((instante) => {
      medida.quadros += 1;
      retorno(instante);
    });
}

const mediana = (valores) => {
  const lista = [...valores].sort((a, b) => a - b);
  return lista.length ? lista[Math.floor(lista.length / 2)] : Number.NaN;
};

/** Leva o save até a largada e mede cada estado. Devolve `{ estado: { desenhos, quadros, ocupada } }`. */
async function medirBuild(browser, url) {
  const contexto = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    baseURL: url,
  });
  await contexto.addInitScript(instrumentar);
  const page = await contexto.newPage();
  const erros = [];
  page.on('pageerror', (erro) => erros.push(String(erro)));
  const cdp = await contexto.newCDPSession(page);
  await cdp.send('Performance.enable');

  const tempoDeCpu = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0) * 1000;
  };
  const ler = () => page.evaluate(() => ({ ...window.__transmissao, agora: performance.now() }));
  const medir = async (ms) => {
    const a = await ler();
    const cpuA = await tempoDeCpu();
    await page.waitForTimeout(ms);
    const b = await ler();
    const cpuB = await tempoDeCpu();
    const segundos = (b.agora - a.agora) / 1000;
    return {
      desenhos: (b.desenhos - a.desenhos) / segundos,
      quadros: (b.quadros - a.quadros) / segundos,
      ocupada: Math.min(1, (cpuB - cpuA) / (segundos * 1000)),
    };
  };

  const tarja = page.getByRole('dialog', { name: /^Lance decisivo: / });
  const barra = page.getByRole('region', { name: 'Comandos da corrida' });
  /** Responde ao lance aberto (a primeira opção), se houver um. */
  const responder = async () => {
    if (!(await tarja.count())) return false;
    await tarja.getByRole('radiogroup', { name: 'Opções do lance' }).getByRole('radio').first().click();
    await tarja.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await tarja.waitFor({ state: 'detached' }).catch(() => undefined);
    return true;
  };
  /** Mediana de janelas de 1 s com a corrida andando; as que pegaram um lance aberto não contam. */
  const medirAndando = async (janelas) => {
    const boas = [];
    for (let i = 0; i < janelas * 3 && boas.length < janelas; i++) {
      if (await responder()) {
        await page.waitForTimeout(400);
        continue;
      }
      const medida = await medir(1000);
      if (!(await tarja.count())) boas.push(medida);
    }
    return { desenhos: mediana(boas.map((x) => x.desenhos)), quadros: mediana(boas.map((x) => x.quadros)), ocupada: mediana(boas.map((x) => x.ocupada)) };
  };

  const estados = {};
  await page.goto('/');
  await page.setInputFiles('input[type=file]', OPCOES.save);
  await page.waitForURL(/#\/dashboard/);
  const fechar = page.getByRole('button', { name: 'Fechar aviso' });
  if (await fechar.count()) await fechar.click();
  await page.evaluate(() => {
    window.location.hash = '#/weekend';
  });
  await page.getByRole('button', { name: 'Ir para a largada' }).click();
  await page.getByRole('dialog', { name: 'Lance decisivo: Largada', exact: true }).waitFor();
  if (OPCOES.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: OPCOES.cpu });

  estados['Lance da largada aberto: primeiros 3 s'] = await medir(3000);
  estados['Lance da largada aberto: depois de assentar'] = await medir(3000);

  await responder();
  estados['Luzes de largada'] = await medir(2500);
  await page.waitForTimeout(1800);
  estados['Andando em 1×, câmera no piloto'] = await medirAndando(8);

  await responder();
  await page.getByRole('button', { name: 'Câmera geral' }).first().click();
  await page.waitForTimeout(1500);
  estados['Andando em 1×, câmera geral'] = await medirAndando(8);
  await page.getByRole('button', { name: 'Meu piloto' }).first().click();
  await page.waitForTimeout(1000);

  await responder();
  await barra.getByRole('button', { name: 'Pausar' }).click();
  estados['Pausada: primeiros 3 s'] = await medir(3000);
  estados['Pausada: depois de assentar'] = await medir(3000);

  await barra.getByRole('button', { name: 'Continuar' }).click();
  const limite = Date.now() + 60_000;
  while (!(await tarja.count()) && Date.now() < limite) await page.waitForTimeout(100);
  if (await tarja.count()) {
    estados['Lance aberto no meio da corrida: primeiros 3 s'] = await medir(3000);
    estados['Lance aberto no meio da corrida: depois de assentar'] = await medir(3000);
    await responder();
  }
  await page.waitForTimeout(1500);

  await responder();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  estados['Página oculta, com a corrida andando'] = await medir(3000);
  await page.evaluate(() => {
    delete document.visibilityState;
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);

  // A corrida pode acabar sozinha no meio do toque: tenta até o resultado aparecer.
  const concluir = page.getByRole('button', { name: 'Concluir etapa e salvar' });
  for (let i = 0; i < 40 && !(await concluir.count()); i++) {
    await responder();
    await page
      .getByRole('button', { name: 'Simular até o fim' })
      .first()
      .click({ timeout: 2000 })
      .catch(() => undefined);
    await page.waitForTimeout(250);
  }
  await concluir.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1000);
  estados['Depois da bandeirada (resultado na tela)'] = await medir(3000);

  await contexto.close();
  return { estados, erros };
}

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

const numero = (x) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '?');
const fracao = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '?');

function relatorio(navegador, builds) {
  const linhas = [
    `Condições: Chromium ${navegador}, 844×390 com densidade 2 e toque, CPU ${OPCOES.cpu === 1 ? 'solta' : `${OPCOES.cpu}× mais lenta`}, pintura do canvas em software, save ${OPCOES.save.split('/').pop()}.`,
    '',
  ];
  const [a, b] = builds;
  if (b) {
    linhas.push('| Estado | Desenhos/s | Quadros pedidos/s | Thread ocupada |', '| --- | ---: | ---: | ---: |');
    for (const estado of Object.keys(b.estados)) {
      const x = a.estados[estado];
      const y = b.estados[estado];
      const par = (campo, formato) => `${x ? formato(x[campo]) : '?'} → ${formato(y[campo])}`;
      linhas.push(`| ${estado} | ${par('desenhos', numero)} | ${par('quadros', numero)} | ${par('ocupada', fracao)} |`);
    }
    linhas.push('', `Antes: ${a.pasta}. Depois: ${b.pasta}.`);
  } else {
    linhas.push('| Estado | Desenhos/s | Quadros pedidos/s | Thread ocupada |', '| --- | ---: | ---: | ---: |');
    for (const [estado, m] of Object.entries(a.estados)) linhas.push(`| ${estado} | ${numero(m.desenhos)} | ${numero(m.quadros)} | ${fracao(m.ocupada)} |`);
  }
  for (const build of builds) if (build.erros.length) linhas.push('', `Erros de página em ${build.pasta}:`, ...build.erros.map((e) => `  ${e}`));
  return linhas.join('\n');
}

async function principal() {
  if (OPCOES.build) {
    aviso('Gerando o build de produção...');
    const build = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
    if (build.status !== 0) throw new Error('O build falhou.');
  }
  const builds = [{ pasta: OPCOES.pasta }];
  if (OPCOES.comparar) builds.unshift({ pasta: OPCOES.comparar });
  for (const build of builds) {
    if (!existsSync(join(build.pasta, 'index.html'))) throw new Error(`Não há build em ${build.pasta} (falta o index.html).`);
  }
  const servidores = [];
  let browser;
  try {
    browser = await chromium.launch();
    for (const [i, build] of builds.entries()) {
      const porta = OPCOES.porta + i;
      const url = `http://localhost:${porta}/`;
      // O Vite é chamado direto pelo Node (sem npx): assim o encerramento no fim alcança o processo certo.
      const servidor = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', build.pasta, '--port', String(porta), '--strictPort'], {
        stdio: 'ignore',
      });
      servidores.push(servidor);
      await esperarServidor(servidor, url, porta);
      aviso(`Medindo ${build.pasta}...`);
      Object.assign(build, await medirBuild(browser, url));
    }
    const texto = OPCOES.json ? JSON.stringify({ opcoes: OPCOES, navegador: browser.version(), builds }, null, 2) : relatorio(browser.version(), builds);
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
