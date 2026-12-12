/**
 * Desafios e desafio semanal (Fase 9): os ids e os textos. As regras ficam em
 * `src/engine/challenges`; os números (idade, parte de baixo do campeonato, pontuação), em
 * CHALLENGES e WEEKLY_CHALLENGE (`src/config/balance.ts`), e chegam aqui prontos, por parâmetro.
 *
 * Os textos falam com o jogador sem gênero ("dispute", "conquiste o título"), porque o jogo não
 * sabe o gênero do piloto, e o nome de cada categoria entra só por `categoryRef`.
 *
 * Os ids ficam gravados no save (`gameMode.challengeId`): o nome exibido pode mudar; o id, não.
 * Desafio não é conquista: tem catálogo próprio e não entra em `ACHIEVEMENT_IDS`.
 */
import { FIRST_CATEGORY_ID, FIRST_FORMULA_CATEGORY_ID, TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import type { CategoryId } from '@/domain/schemas';
import { counted } from '@/domain/text';

export const CHALLENGE_IDS = ['topo-antes-dos-22', 'campeao-de-equipe-pequena', 'sem-vermelho'] as const;
export type ChallengeId = (typeof CHALLENGE_IDS)[number];

/** Os números de CHALLENGES que entram nos textos, já lidos pelo motor. */
export interface ChallengeNumbers {
  /** Idade que o piloto não pode completar antes de largar no topo. */
  beforeAge: number;
  /** Quantas equipes formam a parte de baixo de um campeonato. */
  bottomTeams: number;
  /** A categoria a que é preciso chegar sem fechar um ano no vermelho. */
  solventCategoryId: CategoryId;
}

export interface ChallengeText {
  name: string;
  /** O objetivo, em uma frase. */
  objective: (n: ChallengeNumbers) => string;
  /** Como a carreira começa e o que vale, em frases curtas. */
  rules: (n: ChallengeNumbers) => readonly string[];
  /** O prazo, em uma frase; null quando o desafio não tem prazo. */
  deadline: (n: ChallengeNumbers) => string | null;
  /** A mensagem de quando o desafio é cumprido. */
  won: (n: ChallengeNumbers) => string;
}

const humbleStart = 'A carreira começa como todas: família humilde, kart regional.';
const founderOnly = 'O desafio é de quem começa a carreira: se você deixar as pistas antes de cumprir, perdeu.';

export const CHALLENGE_TEXTS: Readonly<Record<ChallengeId, ChallengeText>> = {
  'topo-antes-dos-22': {
    name: `No topo antes dos 22`,
    objective: (n) => `Dispute uma etapa ${categoryRef(TOP_CATEGORY_ID, 'de')} antes de completar ${n.beforeAge} anos.`,
    rules: () => [humbleStart, 'Vale largar: não é preciso pontuar.', founderOnly],
    deadline: (n) => `Até o fim da temporada em que você tem ${n.beforeAge - 1} anos.`,
    won: (n) => `Você largou ${categoryRef(TOP_CATEGORY_ID, 'em')} antes dos ${n.beforeAge} anos.`,
  },
  'campeao-de-equipe-pequena': {
    name: 'Título com equipe pequena',
    objective: (n) =>
      `Nasça com pouco e conquiste um título, ${categoryRef(FIRST_FORMULA_CATEGORY_ID, 'de')} para cima, por uma das ${n.bottomTeams} equipes mais fracas do campeonato.`,
    rules: (n) => [
      'A família é a de menor renda: as profissões que pagam menos, com as economias e a ajuda menores.',
      `Vale o título de pilotos, e a força das equipes é a do fim do ano: a sua tem de estar entre as ${n.bottomTeams} mais fracas.`,
      founderOnly,
    ],
    deadline: () => null,
    won: () => 'Você levou o título por uma das equipes mais fracas do campeonato.',
  },
  'sem-vermelho': {
    name: 'Sem entrar no vermelho',
    objective: (n) => `Dispute uma etapa ${categoryRef(n.solventCategoryId, 'de')} sem nunca fechar uma temporada com o caixa negativo.`,
    rules: () => [humbleStart, 'Vale o caixa no fechamento de cada temporada. Durante o ano ele pode ficar negativo.', founderOnly],
    deadline: () => null,
    won: (n) => `Você chegou ${categoryRef(n.solventCategoryId, 'a')} sem fechar nenhuma temporada no vermelho.`,
  },
};

/** Por que um desafio foi perdido. */
export const CHALLENGE_FAILURE_REASONS = ['deadline', 'stopped', 'red'] as const;
export type ChallengeFailureReason = (typeof CHALLENGE_FAILURE_REASONS)[number];

export const CHALLENGE_FAILURE_TEXTS: Readonly<Record<ChallengeFailureReason, (n: ChallengeNumbers) => string>> = {
  deadline: (n) => `A temporada acabou e, na próxima, você já terá ${n.beforeAge} anos: o prazo passou.`,
  stopped: () => 'Você deixou as pistas antes de cumprir o objetivo.',
  red: () => 'A temporada fechou com o caixa negativo.',
};

/** Frases comuns dos desafios (caixa de entrada e tela). */
export const CHALLENGE_COMMON_TEXTS = {
  startTitle: (name: string) => `Desafio: ${name}`,
  wonTitle: (name: string) => `Desafio cumprido: ${name}`,
  failedTitle: (name: string) => `Desafio perdido: ${name}`,
  /** Fecha as duas mensagens: o desafio acabou, a carreira não. */
  carryOn: 'A carreira continua: tudo o que você fizer daqui em diante segue valendo.',
  wonSituation: (season: number) => `Cumprido na temporada ${season}. A carreira continua.`,
  failedSituation: (season: number) => `Perdido na temporada ${season}. A carreira continua.`,
  seasonsLeft: (seasons: number) => (seasons > 0 ? `${counted(seasons, 'temporada', 'temporadas')} no prazo, contando esta.` : 'O prazo acabou.'),
  seasonsLeftClosed: (seasons: number) => (seasons > 0 ? `${counted(seasons, 'temporada', 'temporadas')} no prazo.` : 'O prazo acabou.'),
  noDeadline: 'Sem prazo: vale enquanto você correr.',
  ageAndCategory: (age: number, categoryId: CategoryId) => `Você tem ${age} anos e corre ${categoryRef(categoryId, 'em')}.`,
  stillInKart: `O título só vale ${categoryRef(FIRST_FORMULA_CATEGORY_ID, 'de')} para cima.`,
  teamCounts: (team: string, bottomTeams: number, categoryId: CategoryId) =>
    `A ${team} está entre as ${bottomTeams} equipes mais fracas ${categoryRef(categoryId, 'de')}: o título por ela vale.`,
  teamDoesNotCount: (team: string, bottomTeams: number, categoryId: CategoryId) =>
    `A ${team} não está entre as ${bottomTeams} equipes mais fracas ${categoryRef(categoryId, 'de')}: o título por ela não vale.`,
  neverRed: (cash: string) => `Nenhuma temporada fechada no vermelho até aqui. Caixa agora: ${cash}.`,
  ladder: 'Degrau da escada',
} as const;

/** Textos do desafio semanal. */
export const WEEKLY_CHALLENGE_TEXTS = {
  name: 'Desafio semanal',
  objective: `Uma temporada ${categoryRef(FIRST_CATEGORY_ID, 'de')}, igual para todo mundo: a mesma família, o mesmo perfil, a mesma equipe e a mesma sorte. Vale a pontuação do fim do ano.`,
  rules: (score: { perPlace: number; perPoint: number; perWin: number }) => [
    'O nascimento, a idade, o perfil e a equipe são os da semana. Você escolhe o nome e os pontos livres.',
    `Pontuação: ${score.perPlace} por piloto que terminar atrás de você no campeonato, ${score.perPoint} por ponto e ${score.perWin} por vitória.`,
    'Sem pacote de dinheiro e sem recompensa de anúncio: a semana é igual para todos.',
  ],
  /** Sem o número da semana (`weekIndex`, contado desde 1970): ele não diz nada a quem joga. A tela mostra as datas. */
  startTitle: 'Desafio semanal: a semana começou',
  finishedTitle: 'Desafio semanal: resultado',
  finishedBody: (position: number, points: number, wins: number, score: number) =>
    `Você terminou o campeonato em ${position}º, com ${counted(points, 'ponto', 'pontos')} e ${counted(wins, 'vitória', 'vitórias')}. Pontuação da semana: ${score}.`,
  /** A recusa de abrir a segunda temporada. */
  oneSeason: 'O desafio semanal dura uma temporada.',
} as const;
