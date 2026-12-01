/**
 * Ponto de entrada de `npm run sim` (ver sim/cli.ts). Com `--jobs`, é este mesmo arquivo, já montado,
 * que cada trabalhador carrega: no processo principal ele roda a linha de comando; num trabalhador,
 * simula as carreiras que o principal mandar (ver sim/parallel.ts).
 */
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { runCli } from './cli';
import { serveWorker } from './parallel';

if (isMainThread) {
  void runCli(
    process.argv.slice(2),
    {
      out: (text) => process.stdout.write(text),
      err: (text) => process.stderr.write(text),
    },
    { workerFile: fileURLToPath(import.meta.url) },
  ).then((code) => {
    process.exitCode = code;
  });
} else serveWorker();
