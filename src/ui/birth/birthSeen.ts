/**
 * Até que nascimento da semente o jogador já olhou (Fase 9, premium). O rascunho do nascimento
 * (`BirthDraft`) guarda só o nascimento escolhido; quem volta do 5º ao 2º não pode perder a lista
 * dos que já viu, nem ganhar de novo os que já gastou. Fica numa anotação própria do aparelho,
 * presa à semente: um rascunho novo começa a contar do zero.
 *
 * É memória da tela, não regra do jogo: o limite de nascimentos e o direito de escolher um deles são
 * conferidos pela store (`chooseBirthAttempt`, `newCareer`).
 */
import { readPreference, writePreference } from '@/persistence/preferences';

const KEY = 'birthSeen';

interface Seen {
  seed: number;
  seen: number;
}

function read(): Seen | null {
  try {
    const raw = JSON.parse(readPreference(KEY) ?? 'null') as Partial<Seen> | null;
    if (!raw || !Number.isInteger(raw.seed) || !Number.isInteger(raw.seen) || (raw.seen as number) < 0) return null;
    return { seed: raw.seed as number, seen: raw.seen as number };
  } catch {
    return null;
  }
}

/** O último nascimento já visto desta semente (0: só o primeiro), contando o que está na tela agora. */
export function birthsSeen(seed: number, attempt: number): number {
  const stored = read();
  return Math.max(attempt, stored && stored.seed === seed ? stored.seen : 0);
}

/** Anota que o nascimento `attempt` desta semente já apareceu. Nunca diminui o que já foi visto. */
export function noteBirthSeen(seed: number, attempt: number): void {
  const seen = birthsSeen(seed, attempt);
  const stored = read();
  if (stored && stored.seed === seed && stored.seen === seen) return;
  writePreference(KEY, JSON.stringify({ seed, seen }));
}
