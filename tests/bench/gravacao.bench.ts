/**
 * Medições da gravação e da abertura de um save grande (não é teste de regressão): quanto custa
 * cada parte do caminho que roda a cada passo da carreira (a gravação automática) e ao abrir o jogo
 * (a lista de saves do menu e o "Continuar").
 *
 * Usa o save de dinastia de `tests/fixtures/v11` (41 temporadas, 1,6 MB), o maior caso de carreira
 * em andamento; por ser do formato 11, a abertura inclui a migração para o formato atual. Os
 * tempos são do Node, sem estrangular a CPU: num celular médio, conte umas quatro vezes mais.
 * Execute com `npm run bench` (no navegador, com a CPU estrangulada: `npm run perf`).
 */
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { CareerStateSchema, type CareerState } from '@/domain/schemas';
import { canonicalStringify, checksumOf, cyrb53 } from '@/persistence/checksum';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { migrateCareerData } from '@/persistence/migrations';
import { emptyProgress, mergeCareerProgress } from '@/persistence/progress';
import { createEnvelope, listSaves, loadCareer, parseEnvelope, saveCareer, summarize } from '@/persistence/saveService';
import { MemoryStorage } from '@/persistence/storage';
import { achievementsMet, hallOfFameCandidates, runPractice, startWeekend } from '../engineApi';
import { NOW, resolvePending } from '../helpers';

const SAVE = 'tests/fixtures/v11/dinastia-segunda-geracao.json';
const lines: string[] = [];

/** Mediana de `n` execuções, em ms. */
function ms(f: () => unknown, n = 15): number {
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    f();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)] ?? 0;
}
async function msAsync(f: () => Promise<unknown>, n = 15): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    await f();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)] ?? 0;
}
const log = (label: string, value: number | string, unit = 'ms') =>
  lines.push(`${label.padEnd(64)} ${typeof value === 'number' ? value.toFixed(2) : value} ${unit}`);

test('gravação e abertura de um save grande', async () => {
  const text = readFileSync(SAVE, 'utf8');
  const raw = JSON.parse(text) as { career: unknown };
  log('save', `${SAVE.split('/').pop()} · ${(text.length / 1024).toFixed(0)} KB`, '');

  // Abrir: o que o menu faz para cada slot (listar) e o "Continuar" (carregar).
  log(
    'JSON.parse do arquivo',
    ms(() => JSON.parse(text)),
  );
  log(
    'abrir: parseEnvelope inteiro',
    ms(() => parseEnvelope(raw)),
  );
  log(
    '  checksum do conteúdo (serialização canônica + hash)',
    ms(() => checksumOf(raw.career)),
  );
  const canonical = canonicalStringify(raw.career);
  log(
    '    só a serialização canônica',
    ms(() => canonicalStringify(raw.career)),
  );
  log(
    '    só o hash',
    ms(() => cyrb53(canonical)),
  );
  log(
    `  migração (do formato ${(raw.career as { schemaVersion: number }).schemaVersion} para o atual)`,
    ms(() => migrateCareerData(raw.career)),
  );
  const migrated = migrateCareerData(raw.career);
  log(
    '  validação Zod',
    ms(() => CareerStateSchema.safeParse(migrated)),
  );
  const career: CareerState = parseEnvelope(raw);
  log(
    '  integridade',
    ms(() => validateCareerIntegrity(career)),
  );
  log(
    '  resumo do slot (summarize)',
    ms(() => summarize(career)),
  );

  // Gravar: o que roda a cada passo da carreira.
  log(
    'gravar: createEnvelope (integridade + checksum + resumo)',
    ms(() => createEnvelope(career, NOW)),
  );
  const storage = new MemoryStorage();
  await saveCareer(storage, 'auto', career, NOW);
  await saveCareer(storage, 'auto', career, NOW);
  log('gravar: saveCareer inteiro (armazenamento em memória)', await msAsync(() => saveCareer(storage, 'auto', career, NOW)));
  log('listar os saves (um slot ocupado)', await msAsync(() => listSaves(storage)));
  log('carregar o slot (loadCareer)', await msAsync(() => loadCareer(storage, 'auto')));

  // O passo seguinte da carreira: só uma parte pequena do estado muda de uma gravação para a outra.
  const next = runPractice(startWeekend(resolvePending(career)), 'setup');
  log(
    'gravar o passo seguinte: createEnvelope',
    ms(() => createEnvelope(next, NOW), 5),
  );
  log('gravar o passo seguinte: saveCareer inteiro', await msAsync(() => saveCareer(storage, 'auto', next, NOW), 5));

  // Progresso do aparelho: conquistas e Hall da Fama, conferidos depois de cada passo.
  log(
    'conquistas (achievementsMet)',
    ms(() => achievementsMet(career)),
  );
  log(
    'Hall da Fama (hallOfFameCandidates)',
    ms(() => hallOfFameCandidates(career)),
  );
  const progress = mergeCareerProgress(emptyProgress(), career, NOW).progress;
  log(
    'progresso do aparelho (mergeCareerProgress)',
    ms(() => mergeCareerProgress(progress, career, NOW)),
  );

  console.log(`\n${lines.join('\n')}\n`);
}, 900_000);
