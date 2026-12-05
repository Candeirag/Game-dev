/**
 * Catálogo dos desafios (Fase 9): o que a tela de modos mostra antes de a carreira existir. Os
 * textos estão em `src/data/challenges.ts`; os números, em CHALLENGES (`src/config/balance.ts`).
 *
 * O id do desafio vai para o save como texto livre (`gameMode.challengeId`): um save pode trazer um
 * id que esta versão não conhece, e aí cada leitor daqui responde "não sei" (null) em vez de quebrar.
 */
import { CHALLENGES } from '@/config/balance';
import { CHALLENGE_IDS, CHALLENGE_TEXTS, type ChallengeId, type ChallengeNumbers } from '@/data/challenges';
import { categoryByTier, getCategory } from '@/data/categories';
import { initialTeams } from '@/data/teams';
import { FIRST_FORMULA_CATEGORY_ID, TOP_CATEGORY_ID } from '@/domain/categoryNames';
import type { CategoryId } from '@/domain/schemas';

export function isChallengeId(value: unknown): value is ChallengeId {
  return (CHALLENGE_IDS as readonly unknown[]).includes(value);
}

/** O degrau a partir do qual o título vale no desafio da equipe pequena: os monopostos de entrada. */
export function smallTeamMinTier(): number {
  return getCategory(FIRST_FORMULA_CATEGORY_ID).tier;
}

/**
 * Quantas equipes de um campeonato formam a parte de baixo, pela força (as últimas de `rankTeams`).
 * Pelo menos uma: num campeonato pequeno, a mais fraca sempre vale.
 */
export function bottomTeamsCount(teams: number): number {
  return Math.max(1, Math.floor(teams * CHALLENGES['campeao-de-equipe-pequena'].BOTTOM_TEAMS_SHARE));
}

/** A categoria a que o desafio do caixa pede para chegar: a que fica logo abaixo do topo. */
export function solventTargetCategory(): CategoryId {
  const top = getCategory(TOP_CATEGORY_ID);
  return (categoryByTier(top.tier - CHALLENGES['sem-vermelho'].TIERS_BELOW_TOP) ?? top).id;
}

/**
 * Os números que entram nos textos. `teams` é o tamanho do campeonato em que o piloto corre; antes
 * de a carreira existir, vale o dos monopostos de entrada (todos têm o mesmo número de equipes).
 */
export function challengeNumbers(teams = initialTeams(FIRST_FORMULA_CATEGORY_ID).length): ChallengeNumbers {
  return {
    beforeAge: CHALLENGES['topo-antes-dos-22'].BEFORE_AGE,
    bottomTeams: bottomTeamsCount(teams),
    solventCategoryId: solventTargetCategory(),
  };
}

/** Um desafio como a tela de modos o mostra antes de começar. */
export interface ChallengeInfo {
  id: ChallengeId;
  name: string;
  objective: string;
  rules: readonly string[];
  /** O prazo, em uma frase; null quando não há. */
  deadline: string | null;
  /** O desafio troca o nascimento sorteado pelo da família de menor renda (`challengeBirth`). */
  poorStart: boolean;
}

/** As informações de um desafio, ou null para um id que esta versão não conhece. */
export function challengeInfo(id: string): ChallengeInfo | null {
  if (!isChallengeId(id)) return null;
  const text = CHALLENGE_TEXTS[id];
  const numbers = challengeNumbers();
  return {
    id,
    name: text.name,
    objective: text.objective(numbers),
    rules: text.rules(numbers),
    deadline: text.deadline(numbers),
    poorStart: id === 'campeao-de-equipe-pequena',
  };
}

/** Todos os desafios, na ordem do catálogo. */
export function challengeCatalog(): ChallengeInfo[] {
  return CHALLENGE_IDS.flatMap((id) => challengeInfo(id) ?? []);
}
