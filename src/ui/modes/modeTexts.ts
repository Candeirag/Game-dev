/**
 * Textos das telas do nascimento premium, dos modos de jogo e do desafio dentro da carreira (Fase 9).
 * Os textos dos desafios em si (objetivo, regras, prazo, situação) são os de `src/data/challenges.ts`,
 * lidos pelo motor; aqui fica só o que é da interface: títulos, botões, avisos.
 *
 * Sem gênero para "você" (o jogo não sabe o gênero do piloto), sem marca real, sem apelo: nada de
 * contagem regressiva, "última chance" ou frase que empurre para a compra. Quem não tem o premium lê o
 * que ele faz e tem o mesmo peso para seguir sem ele. O premium mostra mais nascimentos da mesma
 * semente e deixa escolher um deles: o texto diz que isso não muda a sorte de nenhum.
 */
import { counted } from '@/domain/text';

/** Nascimento: a escolha da origem e do país, os nascimentos já vistos e o que aparece sem o premium. */
export const BIRTH_PREMIUM_TEXTS = {
  originTitle: 'Origem da família',
  originHint:
    'A origem é escolha, não sorteio: cada uma troca uma vantagem por um custo de peso parecido, e nenhuma leva mais longe que a família humilde. A estreia é no kart regional para todo mundo.',
  originGroup: 'Origem da família',
  perk: 'Vantagem:',
  drawback: 'Custo:',
  countryTitle: 'País de nascimento',
  countryHint: 'Você nasce fora e cresce no Brasil, na cidade deste nascimento. O dinheiro da carreira fica na moeda do país, com os mesmos números.',
  countryMissing: 'Escolha o país de nascimento para continuar.',
  birthsTitle: 'Nascimentos desta carreira',
  birthsHint:
    'Os nascimentos desta carreira estão definidos desde o começo, um depois do outro. O Dinastia mostra mais deles e deixa voltar a qualquer um que você já viu. Ver mais não muda a sorte de nenhum deles.',
  birthsGroup: 'Nascimentos já vistos',
  birthLabel: (attempt: number) => `${attempt + 1}º`,
  seeMore: (left: number) => `Ver mais um (${left})`,
  seeMoreLabel: (left: number) => `Ver mais um nascimento: ${counted(left, 'restante', 'restantes')}`,
  allSeen: 'Você já viu todos os nascimentos desta carreira.',
  allSeenShort: 'Todos vistos',
  chosen: (attempt: number, seen: number) => `${attempt + 1}º de ${seen + 1} já vistos. Depois de começar, o nascimento não muda.`,
  /** A linha de quem não tem o premium (com a flag ligada), no cartão das outras origens. */
  lockedChip: 'Dinastia',
  lockedLine: 'Faz parte do Dinastia: escolher a origem e o país e ver mais nascimentos desta carreira.',
  lockedNote: 'Bloqueado: faz parte do Dinastia.',
  toShop: 'Ver o Dinastia na Loja',
  keepHumble: 'Seguir com a família humilde',
  rerollsOver: 'Os sorteios gratuitos acabaram. Ver mais nascimentos faz parte do Dinastia.',
  /** Premium estornado com o rascunho num dos nascimentos a mais: há volta a um dos gratuitos. */
  beyondFree: (free: number) =>
    `Este nascimento é um dos que só o Dinastia mostra, e o Dinastia não vale mais neste aparelho. Os ${free + 1} primeiros continuam valendo.`,
  backToFree: (free: number) => `Voltar ao ${free + 1}º nascimento`,
  /** No nascimento de um desafio. */
  challengeOrigin: 'Desafio começa sempre na família humilde, no Brasil.',
  poorStart: 'Neste desafio a família é a de menor renda: as economias e a ajuda abaixo já são as desse desafio.',
  weeklyBirth: 'O nascimento é o mesmo para todo mundo nesta semana: não há outro sorteio.',
} as const;

/** A tela "Modos de jogo". */
export const MODES_TEXTS = {
  title: 'Modos de jogo',
  eyebrow: 'Dinastia',
  intro: 'Carreiras com um objetivo e regras próprias. Cumprindo ou não, a carreira continua jogável depois.',
  lockedIntro: 'Os desafios e o desafio semanal fazem parte do Dinastia. Sem ele, a carreira de sempre continua inteira e grátis.',
  lockedNote: 'Bloqueado: faz parte do Dinastia.',
  toShop: 'Ver o Dinastia na Loja',
  back: 'Menu principal',
  challengesTitle: 'Desafios',
  weeklyTitle: 'Desafio semanal',
  objective: 'Objetivo',
  rules: 'Regras',
  deadline: 'Prazo',
  notCounted: 'Não vale: pacote de dinheiro e recompensa de anúncio.',
  startChallenge: 'Começar este desafio',
  startChallengeLabel: (name: string) => `Começar o desafio ${name}`,
  /** A semana pelas datas (`weekRange`, "7 a 13 de dezembro"): o número dela só serve ao save e às sementes. */
  weeklyName: (range: string) => `Semana de ${range}`,
  weeklyWhen: 'Igual para todo mundo nesta semana. Um desafio novo começa toda segunda-feira, à 0h de Brasília.',
  noPrize: 'Sem prêmio por jogar: vale só a pontuação.',
  best: (score: number) => `Melhor resultado deste aparelho nesta semana: ${counted(score, 'ponto', 'pontos')}.`,
  noBest: 'Ainda não há resultado deste aparelho nesta semana.',
  startWeekly: 'Começar o desafio semanal',
  ranking: 'Ver ranking',
  rankingFailed: 'O ranking da loja não abriu agora. O melhor resultado deste aparelho continua guardado.',
} as const;

/** O desafio dentro da carreira: o cartão do Painel, o resultado da semana e o aviso de fim. */
export const MODE_CARD_TEXTS = {
  challengeKicker: 'Desafio',
  status: { active: 'Em andamento', won: 'Cumprido', failed: 'Perdido' },
  objective: 'Objetivo',
  deadline: 'Prazo',
  situation: 'Situação',
  ladder: (current: number, target: number) => `Degrau ${current} de ${target}`,
  notCounted: 'Neste desafio não valem pacote de dinheiro nem recompensa de anúncio.',
  weeklyTitle: (range: string) => `Desafio semanal de ${range}`,
  scoreSoFar: 'Pontuação até aqui',
  score: 'Pontuação da semana',
  position: 'Campeonato',
  positionValue: (position: number, drivers: number) => `${position}º de ${drivers}`,
  noPosition: 'Sem resultado ainda',
  rounds: (done: number, total: number) => `${done} de ${total} etapas`,
  best: 'Melhor deste aparelho',
  bestValue: (score: number) => counted(score, 'ponto', 'pontos'),
  noBest: 'Nenhum ainda',
  finishedTitle: 'Resultado da semana',
  oneSeason: 'O desafio semanal dura uma temporada: não há próxima. A pontuação fica guardada neste aparelho.',
  toMenu: 'Voltar ao menu principal',
  /** O passo da barra do pé da tela com o desafio semanal fechado, e a linha ao lado dele. */
  resultStep: 'Resultado da semana',
  barInfo: 'Desafio semanal encerrado: não há próxima temporada',
  /** O Fim de semana com o desafio semanal fechado. */
  weekendTitle: 'Desafio semanal encerrado',
  stay: 'Ficar na carreira',
  carryOn: 'Seguir na carreira',
  wonTitle: 'Desafio cumprido',
  failedTitle: 'Desafio perdido',
  weeklyDoneTitle: (range: string) => `Desafio semanal de ${range}: resultado`,
  weeklyDoneBody: (position: number, drivers: number, score: number) =>
    `Você terminou o campeonato em ${position}º de ${drivers}. Pontuação da semana: ${counted(score, 'ponto', 'pontos')}.`,
} as const;

/** De quem é a vez no salvamento automático: a carreira de sempre ou um dos modos. */
export type AutosaveGuardSubject = 'career' | 'challenge';

const GUARD_SUBJECT: Record<AutosaveGuardSubject, string> = { career: 'A carreira nova', challenge: 'O desafio' };

/**
 * Antes de começar uma carreira nova, um desafio ou o semanal com o salvamento automático ocupado: o
 * começo grava nele, e a carreira que estiver lá sai (`AutosaveInUseError`, na store do jogo). O cartão
 * diz qual carreira é e oferece guardá-la num slot antes, com o mesmo peso de começar mesmo assim e de
 * voltar.
 */
export const AUTOSAVE_GUARD_TEXTS = {
  kicker: 'Salvamento automático',
  title: (subject: AutosaveGuardSubject) => (subject === 'career' ? 'Antes de começar a carreira nova' : 'Antes de começar o desafio'),
  body: (subject: AutosaveGuardSubject, playerName: string) => `${GUARD_SUBJECT[subject]} usa o salvamento automático: a carreira de ${playerName} sai de lá.`,
  bodyDamaged: (subject: AutosaveGuardSubject) => `${GUARD_SUBJECT[subject]} usa o salvamento automático: o save danificado que está nele sai de lá.`,
  bodyNewer: (subject: AutosaveGuardSubject) =>
    `${GUARD_SUBJECT[subject]} usa o salvamento automático: o save de uma versão mais nova do jogo que está nele sai de lá.`,
  keepHint: (slot: string) => `Guardada no ${slot}, ela continua no menu, em "Carregar carreira".`,
  noFreeSlot: 'Os slots estão todos ocupados. Abra essa carreira em Saves para exportá-la ou gravá-la por cima de outro slot.',
  anywayHint: 'Começando mesmo assim, ela só continua onde já estiver guardada: num slot ou num arquivo exportado.',
  keep: (slot: string) => `Guardar no ${slot} e começar`,
  openSaves: 'Abrir essa carreira em Saves',
  startAnyway: 'Começar mesmo assim',
  back: 'Voltar',
  keepFailed: 'A carreira não foi guardada: nenhum slot ficou livre. Nada mudou.',
} as const;
