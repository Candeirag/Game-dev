/** Linha de comando do simulador: lê os argumentos, roda as carreiras e escreve o relatório. */
import { accessSync, constants, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { counted } from '@/domain/text';
import { BIRTH_ORIGINS, CAREER_SCHEMA_VERSION } from '@/domain/schemas';
import type { MomentPolicy } from './policy';
import { SIM_DYNASTY } from './dynasty';
import { MAX_DEFAULT_JOBS, MAX_JOBS, defaultJobs, runParallel } from './parallel';
import { formatReport } from './report';
import { DEFAULT_SIM_OPTIONS, SIM_POPULATION, type SimOptions, type SimResult, runSimulation } from './run';

/** As políticas de lances que `--moments` aceita, na ordem em que a ajuda as mostra. */
const MOMENT_POLICIES: readonly MomentPolicy[] = ['style', 'safe', 'bold'];
/** As gerações que `--generations` aceita. */
const GENERATIONS = [1, 2] as const;
/**
 * Com duas gerações, a 1ª corre todas as temporadas da amostra e para aos SIM_DYNASTY.RETIRE_AGE anos:
 * quem estreia mais velho chega lá nesta temporada. Mais que isso, a 1ª geração correria depois dos
 * 36 e a comparação da seção 11 deixaria de ser justa.
 */
export const MAX_DYNASTY_SEASONS = SIM_DYNASTY.RETIRE_AGE - Math.max(...SIM_POPULATION.ages) + 1;

export interface CliOptions extends Required<SimOptions> {
  /**
   * Quantas carreiras simular ao mesmo tempo (`sim/parallel.ts`). Não é opção da simulação: o
   * resultado é o mesmo com qualquer valor, e por isso não entra no resumo nem no `--json`.
   */
  jobs: number;
  /** Escreve os dados completos (uma linha por temporada de cada carreira) em JSON, no lugar do relatório. */
  json: boolean;
  /** Arquivo em que o relatório (ou o JSON) também é gravado. */
  out: string | null;
  help: boolean;
}

export const HELP = `Simulador de carreiras do Apex Motorsport Dynasty.

Uso: npm run sim -- [opções]

  --seeds N        quantas carreiras simular (padrão: ${DEFAULT_SIM_OPTIONS.seeds})
  --seasons N      temporadas por carreira (padrão: ${DEFAULT_SIM_OPTIONS.seasons})
  --first-seed N   semente da primeira carreira (padrão: ${DEFAULT_SIM_OPTIONS.firstSeed})
  --talent N       bônus de talento do piloto, de 0 a 12 (padrão: ${DEFAULT_SIM_OPTIONS.talent}; 4 = bom jogador, 8 = excelente)
  --moments P      como o robô responde aos lances decisivos: ${MOMENT_POLICIES.join(', ')} (padrão: ${DEFAULT_SIM_OPTIONS.moments};
                   style = não responde, o estilo do piloto decide; safe = sempre a opção
                   mais segura; bold = sempre a mais arriscada)
  --generations N  gerações por carreira: 1 (só as temporadas pedidas) ou 2 (depois delas, a
                   carreira segue até a 2ª geração e o relatório ganha a seção 11; padrão: ${DEFAULT_SIM_OPTIONS.generations}).
                   Com 2, --seasons vai até ${MAX_DYNASTY_SEASONS}
  --origin O       origem da família de todas as carreiras: ${BIRTH_ORIGINS.join(', ')}
                   (padrão: ${DEFAULT_SIM_OPTIONS.origin}, a família humilde do jogo grátis; as outras servem para
                   comparar com ela, de preferência com --generations 1)
  --jobs N         carreiras simuladas ao mesmo tempo, de 1 a ${MAX_JOBS} (padrão: os núcleos da
                   máquina, até ${MAX_DEFAULT_JOBS}; 1 = uma de cada vez, sem trabalhadores). Só muda o
                   tempo: o relatório e o JSON saem iguais com qualquer valor
  --json           escreve os dados completos em JSON, no lugar do relatório
  --out ARQUIVO    grava também a saída neste arquivo
  --help           mostra esta ajuda

O relatório vai para a saída padrão e é sempre o mesmo para os mesmos argumentos
(--jobs não conta: só muda o tempo). O progresso e o tempo gasto vão para a saída de erro.
`;

const LIMITS = {
  seeds: [1, 5000],
  seasons: [1, 80],
  firstSeed: [0, 0xffffffff],
  talent: [0, 12],
  jobs: [1, MAX_JOBS],
} as const;

const NUMERIC: Readonly<Record<string, keyof typeof LIMITS>> = {
  '--seeds': 'seeds',
  '--seasons': 'seasons',
  '--first-seed': 'firstSeed',
  '--talent': 'talent',
  '--jobs': 'jobs',
};

/** Interpreta os argumentos. Lança um erro com a explicação se algum for inválido. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { ...DEFAULT_SIM_OPTIONS, jobs: defaultJobs(), json: false, out: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    // Aceita "--seeds 50" e "--seeds=50" (o valor é tudo o que vem depois do primeiro "=").
    const equals = arg.indexOf('=');
    const name = equals < 0 ? arg : arg.slice(0, equals);
    const inline = equals < 0 ? undefined : arg.slice(equals + 1);
    const value = () => {
      const next = inline ?? argv[++i];
      // Sem valor, com valor vazio ou com outra opção no lugar do valor ("--out --json").
      if (next === undefined || next === '' || (inline === undefined && next.startsWith('--'))) throw new Error(`Falta o valor de ${name}.`);
      return next;
    };
    const key = NUMERIC[name];
    if (key) {
      const text = value();
      const number = Number(text);
      const [min, max] = LIMITS[key];
      // Só algarismos: "0x2", "1e0" e " 5" não são o que parecem.
      if (!/^\d+$/.test(text) || number < min || number > max) throw new Error(`${name} precisa ser um número inteiro de ${min} a ${max} (veio "${text}").`);
      options[key] = number;
    } else if (name === '--moments') {
      const text = value();
      const policy = MOMENT_POLICIES.find((p) => p === text);
      if (!policy) throw new Error(`${name} precisa ser ${MOMENT_POLICIES.slice(0, -1).join(', ')} ou ${MOMENT_POLICIES.at(-1)} (veio "${text}").`);
      options.moments = policy;
    } else if (name === '--generations') {
      const text = value();
      const generations = GENERATIONS.find((g) => String(g) === text);
      if (!generations) throw new Error(`${name} precisa ser ${GENERATIONS.join(' ou ')} (veio "${text}").`);
      options.generations = generations;
    } else if (name === '--origin') {
      const text = value();
      const origin = BIRTH_ORIGINS.find((o) => o === text);
      if (!origin) throw new Error(`${name} precisa ser ${BIRTH_ORIGINS.slice(0, -1).join(', ')} ou ${BIRTH_ORIGINS.at(-1)} (veio "${text}").`);
      options.origin = origin;
    } else if (name === '--json') options.json = true;
    else if (name === '--out') options.out = value();
    else if (name === '--help' || name === '-h') options.help = true;
    else throw new Error(`Opção desconhecida: ${arg}. Use --help para ver as opções.`);
  }
  if (options.firstSeed + options.seeds - 1 > LIMITS.firstSeed[1]) throw new Error('As sementes passam do limite de 32 bits.');
  if (options.generations === 2 && options.seasons > MAX_DYNASTY_SEASONS)
    throw new Error(
      `Com duas gerações, --seasons vai até ${MAX_DYNASTY_SEASONS}: a 1ª geração para aos ${SIM_DYNASTY.RETIRE_AGE} anos. Para amostras mais longas, use --generations 1.`,
    );
  return options;
}

export interface CliStreams {
  out: (text: string) => void;
  err: (text: string) => void;
}

/** Confere, antes de gastar o tempo da simulação, que dá para gravar no arquivo pedido. */
function checkWritable(file: string): void {
  const directory = dirname(resolve(file));
  if (!statSync(directory, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`a pasta ${directory} não existe`);
  accessSync(directory, constants.W_OK);
  if (statSync(file, { throwIfNoEntry: false })?.isDirectory()) throw new Error('o destino é uma pasta');
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** De onde a linha de comando tira o que não está nos argumentos. */
export interface CliRuntime {
  /**
   * O arquivo do simulador já montado, de onde saem os trabalhadores de `--jobs` (`sim/main.ts`
   * passa o próprio endereço). Sem ele, como nos testes, que rodam o código-fonte, as carreiras são
   * simuladas uma a uma neste processo, seja qual for o `--jobs`.
   */
  workerFile?: string;
  /** Troca a simulação de uma a uma (os testes usam para provocar uma falha do motor). */
  simulate?: typeof runSimulation;
}

/**
 * Roda a linha de comando e devolve o código de saída: 0 = certo, 1 = uma carreira quebrou,
 * 2 = argumento inválido (inclusive um arquivo de saída em que não dá para gravar).
 */
export async function runCli(argv: readonly string[], streams: CliStreams, runtime: CliRuntime = {}): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    streams.err(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  if (options.help) {
    streams.out(HELP);
    return 0;
  }
  const { json, out, help: _help, jobs: asked, ...sim } = options;
  // Mais trabalhadores que carreiras não ajudam; sem o arquivo montado, não há de onde tirá-los.
  const jobs = runtime.workerFile ? Math.min(asked, sim.seeds) : 1;
  if (out) {
    try {
      checkWritable(out);
    } catch (error) {
      streams.err(`Não dá para gravar em ${out}: ${reason(error)}.\n`);
      return 2;
    }
  }
  const started = performance.now();
  let result: SimResult;
  const progress = (done: number, total: number) => {
    if (done % 10 === 0 || done === total) streams.err(`  ${done}/${counted(total, 'carreira', 'carreiras')}\n`);
  };
  try {
    result = jobs > 1 && runtime.workerFile ? await runParallel(sim, jobs, runtime.workerFile, progress) : (runtime.simulate ?? runSimulation)(sim, progress);
  } catch (error) {
    // Uma regra quebrada no motor aparece aqui: a mensagem traz a semente e a temporada para reproduzir.
    streams.err(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
  const text = json ? `${JSON.stringify(result, null, 1)}\n` : formatReport(result.summary);
  streams.out(text);
  if (out) {
    try {
      writeFileSync(out, text);
    } catch (error) {
      streams.err(`Não dá para gravar em ${out}: ${reason(error)}.\n`);
      return 2;
    }
  }
  const seconds = (performance.now() - started) / 1000;
  streams.err(
    `${counted(result.summary.careers, 'carreira', 'carreiras')}, ${counted(result.summary.seasonsPlayed, 'temporada', 'temporadas')} em ${seconds.toFixed(1).replace('.', ',')} s${jobs > 1 ? `, ${jobs} ao mesmo tempo` : ''} · jogo ${__APP_VERSION__}, save v${CAREER_SCHEMA_VERSION}${out ? ` · gravado em ${out}` : ''}\n`,
  );
  return 0;
}
