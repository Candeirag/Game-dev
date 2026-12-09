/**
 * Execução em paralelo do simulador (`--jobs N`).
 *
 * As carreiras não dependem umas das outras: a da semente N é sempre a mesma, seja qual for a ordem
 * em que as outras rodem. Por isso dá para simular várias ao mesmo tempo, cada uma num trabalhador
 * (`worker_threads`), e o resultado é o mesmo de simular uma a uma: o processo principal entrega as
 * sementes em ordem crescente, uma por vez, ao trabalhador que ficar livre, guarda cada amostra na
 * posição da semente dela e só monta o resumo quando todas chegaram. O relatório e o `--json` saem
 * idênticos com qualquer número de trabalhadores (`tests/sim.test.ts` confere com o pacote montado).
 *
 * O trabalhador carrega o mesmo arquivo do simulador já montado (`sim/main.ts` decide o papel por
 * `isMainThread`), então não existe um segundo pacote para manter igual ao primeiro.
 *
 * Nada aqui lê o relógio nem sorteia: quem termina primeiro muda só a ordem das linhas de progresso.
 */
import { availableParallelism } from 'node:os';
import { Worker, parentPort, workerData } from 'node:worker_threads';
import { type CareerSample, type SimOptions, type SimResult, simulateCareer, summarize } from './run';

/** Sem `--jobs`, o simulador usa os núcleos da máquina, até este teto (acima dele o ganho é pequeno e a memória pesa). */
export const MAX_DEFAULT_JOBS = 4;
/** O maior valor que `--jobs` aceita. */
export const MAX_JOBS = 64;

/** Quantas carreiras ao mesmo tempo quando a linha de comando não diz: os núcleos da máquina, até MAX_DEFAULT_JOBS. */
export function defaultJobs(): number {
  return Math.max(1, Math.min(MAX_DEFAULT_JOBS, availableParallelism()));
}

/** O que cada trabalhador recebe ao nascer: as opções de uma carreira (a semente vem depois, uma por mensagem). */
type WorkerOptions = Pick<SimOptions, 'seasons' | 'talent' | 'moments' | 'generations' | 'origin'>;

/** A resposta a uma semente: a amostra da carreira ou a mensagem do erro que a interrompeu. */
type WorkerReply = { seed: number; sample: CareerSample } | { seed: number; error: string };

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * O papel do trabalhador: simula a carreira de cada semente que o processo principal mandar e devolve
 * a amostra. Uma carreira que quebra não derruba o trabalhador: a mensagem do erro (que traz a
 * semente e a temporada) volta no lugar da amostra.
 */
export function serveWorker(): void {
  const port = parentPort;
  if (!port) throw new Error('O trabalhador do simulador só existe dentro de uma execução com --jobs.');
  const options = workerData as WorkerOptions;
  port.on('message', (seed: number) => {
    let reply: WorkerReply;
    try {
      reply = { seed, sample: simulateCareer(seed, options) };
    } catch (error) {
      reply = { seed, error: reason(error) };
    }
    port.postMessage(reply);
  });
}

/**
 * Roda todas as carreiras pedidas com até `jobs` trabalhadores criados de `workerFile` (o arquivo do
 * simulador já montado) e devolve o mesmo que `runSimulation`: as amostras na ordem das sementes e o
 * resumo delas. `onCareer` recebe o progresso a cada carreira terminada.
 *
 * Se uma carreira quebrar, nenhuma outra começa; as que já estavam em andamento terminam e o erro
 * devolvido é o da menor semente que falhou, que é o mesmo que a execução de uma em uma daria.
 */
export function runParallel(options: SimOptions, jobs: number, workerFile: string, onCareer?: (done: number, total: number) => void): Promise<SimResult> {
  const total = options.seeds;
  const setup: WorkerOptions = {
    seasons: options.seasons,
    talent: options.talent,
    moments: options.moments,
    generations: options.generations,
    origin: options.origin,
  };
  return new Promise<SimResult>((resolve, reject) => {
    const workers: Worker[] = [];
    const samples: CareerSample[] = [];
    const failures: { seed: number; message: string }[] = [];
    let next = 0;
    let done = 0;
    let busy = 0;
    let settled = false;

    /** Encerra os trabalhadores e só então entrega o desfecho: o processo não fica à espera deles. */
    const finish = (outcome: () => void) => {
      if (settled) return;
      settled = true;
      void Promise.allSettled(workers.map((worker) => worker.terminate())).then(outcome);
    };

    /** Dá a próxima semente ao trabalhador livre; sem mais sementes (ou depois de uma falha), fecha a conta quando o último terminar. */
    const feed = (worker: Worker) => {
      if (failures.length === 0 && next < total) {
        busy++;
        worker.postMessage(options.firstSeed + next++);
        return;
      }
      if (busy > 0) return;
      const first = failures.reduce<{ seed: number; message: string } | null>((lowest, f) => (lowest === null || f.seed < lowest.seed ? f : lowest), null);
      if (first) finish(() => reject(new Error(first.message)));
      else
        finish(() => {
          // Um defeito ao montar o resumo também tem de sair como erro, e não deixar a execução pendurada.
          try {
            resolve({ samples, summary: summarize(samples, options) });
          } catch (error) {
            reject(error);
          }
        });
    };

    for (let i = 0; i < Math.max(1, Math.min(jobs, total)); i++) {
      let worker: Worker;
      try {
        worker = new Worker(workerFile, { workerData: setup });
      } catch (error) {
        // Sem conseguir criar um trabalhador, os que já existem são encerrados: nada fica rodando por trás do erro.
        finish(() => reject(new Error(`Não deu para criar um trabalhador do simulador: ${reason(error)}`)));
        return;
      }
      workers.push(worker);
      worker.on('message', (reply: WorkerReply) => {
        busy--;
        if ('error' in reply) failures.push({ seed: reply.seed, message: reply.error });
        else {
          samples[reply.seed - options.firstSeed] = reply.sample;
          onCareer?.(++done, total);
        }
        feed(worker);
      });
      // Um trabalhador que cai por inteiro (falta de memória, erro fora da carreira) encerra a execução.
      worker.on('error', (error) => finish(() => reject(new Error(`Um trabalhador do simulador parou: ${reason(error)}`))));
      worker.on('exit', (code) => finish(() => reject(new Error(`Um trabalhador do simulador saiu antes da hora (código ${code}).`))));
      feed(worker);
    }
  });
}
