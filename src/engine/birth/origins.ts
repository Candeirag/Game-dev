/**
 * Origens do fundador (Fase 9): família humilde, de piloto, de empresários, de mecânicos ou nascer
 * em outro país. Os números estão em `ORIGIN_RULES` (`src/config/balance.ts`); os textos dos cards,
 * em `src/data/birth.ts`.
 *
 * A origem é escolha, não sorteio. `drawBirth` continua sorteando o mesmo nascimento para a mesma
 * semente e a mesma tentativa; `applyOrigin` age por cima do resultado (economias, ajuda da
 * família) sem consumir nenhum número do gerador, e os leitores daqui dizem aos outros sistemas o
 * que a origem muda ao longo da carreira (reputação, contatos, patrocinadores, treino, custos).
 *
 * Duas garantias que não podem quebrar:
 * - com a família humilde tudo fica exatamente como era: a linha `humble` é neutra (fator 1,
 *   soma 0) e cada leitor devolve o valor de entrada intacto;
 * - nada daqui vale para o herdeiro. Desde a Fase 6 ele nasce com `origin: 'racer-parent'`
 *   (`heirBirth`) e tem as regras próprias da dinastia (sobrenome, contatos, imprensa): para ele,
 *   como para a carreira sem nascimento sorteado, os leitores respondem como a família humilde.
 *
 * O motor confere só a forma (origem da lista, país da lista). Quem confere se o jogador pode
 * escolher uma origem premium é a store, antes de `createCareer`.
 */
import { ORIGIN_RULES } from '@/config/balance';
import { BIRTH_ORIGINS, type Birth, type BirthOrigin, type CareerState, type CategoryId, type HubId } from '@/domain/schemas';
import { getCategory } from '@/data/categories';
import { getHub } from '@/data/hubs';
import { NATIONALITIES, STARTING_REPUTATION } from '@/data/rules';
import { isFamilySupport } from '../career/sponsors';
import { isHeirBirth } from '../dynasty/heritage';
import { activeBirth } from './effects';

/** O formato de uma linha de `ORIGIN_RULES` (o que cada campo faz está explicado lá). */
export interface OriginRule {
  SAVINGS_FACTOR: number;
  SUPPORT_FACTOR: number;
  SUPPORT_SEASONS: number;
  REPUTATION_START: number;
  WINDOW: 'none' | 'seasons' | 'support';
  WINDOW_SEASONS: number;
  CONTACTS_INTEREST: number;
  REPUTATION_GAIN: number;
  SPONSOR_TIER_SHIFT: number;
  TRAINING_FACTOR: number;
  KART_EQUIPMENT_FACTOR: number;
  FOREIGN_MOVE_FACTOR: number;
  LOCAL_SPONSOR_VALUE: number;
}

// A atribuição confere, na compilação, que a tabela tem uma linha completa para cada origem.
const rulesByOrigin: Readonly<Record<BirthOrigin, Readonly<OriginRule>>> = ORIGIN_RULES;

/** O país de quem não escolheu "Nascer em outro país". */
const homeCountry = 'BR';

/** As regras de uma origem (a linha de `ORIGIN_RULES`). */
export function originRule(origin: BirthOrigin): Readonly<OriginRule> {
  return rulesByOrigin[origin];
}

export function isBirthOrigin(value: unknown): value is BirthOrigin {
  return (BIRTH_ORIGINS as readonly unknown[]).includes(value);
}

/**
 * Problemas na escolha da origem e do país (vazio se estiver tudo certo). Só a forma: a origem tem
 * de ser da lista e "Nascer em outro país" pede um país da lista que não seja o Brasil. O país das
 * outras origens é conferido com a nacionalidade, em `validateNewCareerInput`.
 */
export function originProblems(origin: unknown, nationality: string): string[] {
  if (!isBirthOrigin(origin)) return ['Origem inválida.'];
  if (origin !== 'abroad') return [];
  if (!NATIONALITIES.some((n) => n.code === nationality)) return ['Escolha o país de nascimento.'];
  if (nationality === homeCountry) return ['Para nascer em outro país, escolha um país que não seja o Brasil.'];
  return [];
}

const roundTo500 = (value: number) => Math.round(value / 500) * 500;

/**
 * O nascimento sorteado com a origem escolhida por cima: as economias e a ajuda da família mudam
 * conforme `ORIGIN_RULES`; a cidade, as profissões, o corpo e a mente e os traços ficam como
 * saíram do sorteio. Não consome sorteio. Com a família humilde devolve o próprio nascimento.
 * Só para o nascimento sorteado de um fundador: o do herdeiro (`heirBirth`) nunca passa por aqui.
 */
export function applyOrigin(birth: Birth, origin: BirthOrigin): Birth {
  if (isHeirBirth(birth)) throw new Error('A origem só se escolhe para o fundador da família.');
  if (origin === 'humble') return birth;
  const rule = originRule(origin);
  return {
    ...birth,
    origin,
    savings: roundTo500(birth.savings * rule.SAVINGS_FACTOR),
    support: {
      perSeason: roundTo500(birth.support.perSeason * rule.SUPPORT_FACTOR),
      seasons: Math.max(0, birth.support.seasons + rule.SUPPORT_SEASONS),
    },
  };
}

/** Reputação do primeiro dia de um fundador com este nascimento. */
export function originStartingReputation(birth: Birth): number {
  return STARTING_REPUTATION + ruleOfBirth(birth).REPUTATION_START;
}

/** As regras que valem para um nascimento: as da origem, ou as neutras para o herdeiro e para quem não tem nascimento. */
function ruleOfBirth(birth: Birth | null): Readonly<OriginRule> {
  return birth && !isHeirBirth(birth) ? originRule(birth.origin) : rulesByOrigin.humble;
}

/**
 * As regras de origem que valem agora nesta carreira: as do fundador que ainda corre. Depois da
 * sucessão (herdeiro, parceiro, parente) e em saves sem nascimento sorteado, as neutras.
 */
export function originRules(career: CareerState): Readonly<OriginRule> {
  return ruleOfBirth(activeBirth(career));
}

/**
 * A fama da origem ainda vale? É o período em que o fundador é visto pelo que a família é, e não
 * pelo que ele fez: as primeiras temporadas (família de piloto) ou enquanto a família ainda ajuda
 * (família de empresários). Fora dele, contatos, comparação e desconfiança dos patrocinadores somem.
 */
export function originWindowOpen(career: CareerState): boolean {
  const rule = originRules(career);
  if (rule.WINDOW === 'seasons') return career.season <= rule.WINDOW_SEASONS;
  if (rule.WINDOW === 'support') return career.sponsors.some(isFamilySupport);
  return false;
}

/** Pontos de interesse a mais das equipes pelos contatos da família, enquanto a fama da origem vale. */
export function originContactsInterest(career: CareerState): number {
  const rule = originRules(career);
  return rule.CONTACTS_INTEREST !== 0 && originWindowOpen(career) ? rule.CONTACTS_INTEREST : 0;
}

/**
 * A reputação depois da temporada, com a origem pesando: enquanto a fama da origem vale, o que a
 * reputação SOBE no ano é multiplicado por REPUTATION_GAIN (a comparação com a família, a fama de
 * quem corre com o dinheiro dela). A queda não muda: resultado ruim pesa igual para todos.
 */
export function originSeasonReputation(career: CareerState, before: number, after: number): number {
  const rule = originRules(career);
  if (rule.REPUTATION_GAIN === 1 || after <= before || !originWindowOpen(career)) return after;
  return Math.round(before + (after - before) * rule.REPUTATION_GAIN);
}

/**
 * O porte de patrocinador que o resultado atrai, com a origem pesando: enquanto a fama da origem
 * vale, SPONSOR_TIER_SHIFT portes abaixo, nunca menos que o comércio do bairro (porte 1).
 */
export function originSponsorTier(career: CareerState, tier: 1 | 2 | 3): 1 | 2 | 3 {
  const rule = originRules(career);
  if (rule.SPONSOR_TIER_SHIFT === 0 || !originWindowOpen(career)) return tier;
  return Math.max(1, tier - rule.SPONSOR_TIER_SHIFT) as 1 | 2 | 3;
}

/** Multiplicador do valor de um patrocinador deste porte: o comércio do bairro (porte 1) paga conforme a origem. */
export function originSponsorValueFactor(career: CareerState, tier: number): number {
  return tier === 1 ? originRules(career).LOCAL_SPONSOR_VALUE : 1;
}

/** Multiplicador do ganho de treino do piloto pela origem. */
export function originTrainingFactor(career: CareerState): number {
  return originRules(career).TRAINING_FACTOR;
}

/** Multiplicador do equipamento por temporada neste campeonato: a origem só pesa nos de kart. */
export function originEquipmentFactor(career: CareerState, categoryId: CategoryId): number {
  return getCategory(categoryId).vehicle === 'kart' ? originRules(career).KART_EQUIPMENT_FACTOR : 1;
}

/** Multiplicador do custo da mudança para este polo: a origem só pesa nos de fora do país. */
export function originMoveFactor(career: CareerState, hubId: HubId): number {
  return getHub(hubId).foreign ? originRules(career).FOREIGN_MOVE_FACTOR : 1;
}
