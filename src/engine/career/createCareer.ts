import {
  CAREER_SCHEMA_VERSION,
  type AttributeKey,
  type Birth,
  type BirthOrigin,
  type CareerMode,
  type CareerState,
  type ChampionshipEvent,
  type Contract,
  type Driver,
  type DriverAttributes,
} from '@/domain/schemas';
import { CATEGORY_HUB } from '@/data/hubs';
import { getCategory, type CategoryDefinition } from '@/data/categories';
import { AI_DRIVERS, NEUTRAL_CONDITION, ROOKIE_SEAT_DRIVER } from '@/data/drivers';
import {
  FIRST_SEASON_YEAR,
  NATIONALITIES,
  PLAYER_BACKGROUNDS,
  PLAYER_BONUS_MAX_PER_ATTRIBUTE,
  PLAYER_BONUS_POINTS,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  type PlayerBackground,
} from '@/data/rules';
import { ROOKIE_TEAM_IDS, initialTeams } from '@/data/teams';
import { calendarDates, getTrack } from '@/data/tracks';
import { chooseAiTrainingFocus } from '../ai/decisions';
import { hashSeed } from '../rng';
import { generateEventWeather } from '../simulation/weather';
import { generateReserve, rankTeams } from '../world/generation';
import { emptyFamily } from '../dynasty/family';
import { emptyFinance } from './economy';
import { updateMarketInterest } from './market';
import { fullName } from './selectors';
import { familySupport } from './sponsors';
import { TRAINABLE_ATTRIBUTES } from './training';
import { categoryRef } from '@/domain/categoryNames';
import { currencyForNationality, formatMoney } from '@/domain/money';
import { BIRTH, ROOKIE_CONTRACT } from '@/config/balance';
import { HOMETOWNS } from '@/data/birth';
import { birthAttributeBonus, birthPotentialBonus, drawBirth, maxBirthRerolls } from '../birth/draw';
import { applyOrigin, originProblems, originStartingReputation } from '../birth/origins';
import { emptyStory } from '../story/memory';
import { emptyShop } from '../shop/state';
import { careerMode, careerModeProblems, careerModeSeedProblem, challengeBirth, modeWelcomeMessage } from '../challenges/start';

export const PLAYER_DRIVER_ID = 'player';

/** A origem de quem não escolhe nenhuma: a única do jogo grátis. */
const defaultOrigin: BirthOrigin = 'humble';

export interface NewCareerInput {
  firstName: string;
  lastName: string;
  nationality: string;
  age: number;
  background: PlayerBackground;
  bonus: Partial<Record<AttributeKey, number>>;
  /** Equipe escolhida. Quem nasce no interior não escolhe: começa na equipe menor do regional. */
  teamId: string;
  /**
   * Qual sorteio do nascimento vale (Fase 2): 0 é o primeiro; cada "sortear de novo" soma 1. O
   * nascimento sai da semente da carreira e deste número (ver `drawBirth`).
   */
  birthAttempt?: number;
  /**
   * A origem da família (Fase 9): sem ela, a família humilde, e a carreira nasce exatamente como
   * sempre nasceu. É escolha, não sorteio: age por cima do nascimento sorteado (`applyOrigin`). Com
   * "Nascer em outro país" (`abroad`), o país vai em `nationality` e não pode ser o Brasil. O motor
   * confere só a forma; o direito de escolher uma origem premium é conferido pela store.
   */
  origin?: BirthOrigin;
  /**
   * O modo de jogo (Fase 9): sem ele, a carreira de sempre. Um desafio (`challengeMode`) ou o desafio
   * semanal (`weeklyChallengeInput` monta a entrada inteira) chegam em andamento e ficam gravados em
   * `gameMode`. Em qualquer um dos dois a família é a humilde; no semanal, a semente, o nascimento, a
   * idade, o perfil e a equipe são os da semana. O direito ao modo é conferido pela store.
   */
  mode?: CareerMode;
}

/** Valida a criação do piloto e devolve a lista de problemas (vazia se estiver tudo certo). */
export function validateNewCareerInput(input: NewCareerInput): string[] {
  const problems: string[] = [];
  if (!input.firstName.trim()) problems.push('Informe o nome do piloto.');
  if (!input.lastName.trim()) problems.push('Informe o sobrenome do piloto.');
  if (input.firstName.trim().length > 20 || input.lastName.trim().length > 24) problems.push('Nome muito longo.');
  if (!NATIONALITIES.some((n) => n.code === input.nationality)) problems.push('Nacionalidade inválida.');
  if (!Number.isInteger(input.age) || input.age < PLAYER_MIN_AGE || input.age > PLAYER_MAX_AGE) {
    problems.push(`A idade deve estar entre ${PLAYER_MIN_AGE} e ${PLAYER_MAX_AGE} anos.`);
  }
  if (!PLAYER_BACKGROUNDS.some((b) => b.id === input.background)) problems.push('Perfil inválido.');
  if (!ROOKIE_TEAM_IDS.includes(input.teamId)) problems.push('Esta equipe não tem vaga para estreantes.');
  let total = 0;
  for (const [key, value] of Object.entries(input.bonus)) {
    if (!TRAINABLE_ATTRIBUTES.includes(key as AttributeKey)) problems.push(`Atributo não pode receber bônus: ${key}.`);
    if (!Number.isInteger(value) || (value ?? 0) < 0 || (value ?? 0) > PLAYER_BONUS_MAX_PER_ATTRIBUTE) {
      problems.push(`Bônus inválido em ${key}.`);
    }
    total += value ?? 0;
  }
  if (total > PLAYER_BONUS_POINTS) problems.push(`No máximo ${PLAYER_BONUS_POINTS} pontos de bônus.`);
  const attempt = input.birthAttempt ?? 0;
  if (!Number.isInteger(attempt) || attempt < 0 || attempt > maxBirthRerolls()) problems.push('Sorteio de nascimento inválido.');
  problems.push(...originProblems(input.origin ?? defaultOrigin, input.nationality));
  problems.push(...careerModeProblems(input));
  return problems;
}

export function buildCalendar(
  careerSeed: number,
  season: number,
  year: number,
  category: CategoryDefinition = getCategory('kart-regional'),
): ChampionshipEvent[] {
  const dates = calendarDates(year, category.rounds);
  return category.trackIds.slice(0, category.rounds).map((trackId, index) => ({
    round: index + 1,
    trackId,
    date: dates[index] ?? `${year}-01-01`,
    weather: generateEventWeather(hashSeed(careerSeed, season, index + 1, 'weather'), getTrack(trackId)),
  }));
}

/**
 * Atributos do piloto no primeiro dia: o perfil escolhido, os pontos livres e o que o corpo e a
 * mente de nascença somam (ou tiram). A tela de criação mostra a mesma conta.
 */
export function playerStartingAttributes(input: Pick<NewCareerInput, 'background' | 'bonus'>, aptitudes: Birth['aptitudes'] | null): DriverAttributes {
  const background = PLAYER_BACKGROUNDS.find((b) => b.id === input.background) ?? PLAYER_BACKGROUNDS[0];
  if (!background) throw new Error('Perfil inválido.');
  const attributes = { ...background.attributes };
  for (const key of TRAINABLE_ATTRIBUTES) attributes[key] += input.bonus[key] ?? 0;
  if (aptitudes) {
    for (const [key, value] of Object.entries(birthAttributeBonus(aptitudes)) as [AttributeKey, number][]) {
      attributes[key] = Math.min(100, Math.max(0, attributes[key] + value));
    }
  }
  return attributes;
}

/** A frase sobre o dinheiro da família na mensagem de boas-vindas. */
function familyHelpText(birth: Birth, currency: ReturnType<typeof currencyForNationality>): string {
  const town = HOMETOWNS.find((h) => h.id === birth.hometownId);
  const help =
    birth.support.seasons > 0
      ? `a família ajuda com ${formatMoney(birth.support.perSeason, currency)} por ano ${birth.support.seasons === 1 ? 'na primeira temporada' : `nas ${birth.support.seasons} primeiras temporadas`}.`
      : 'a família não tem como ajudar.';
  const interior =
    birth.region === 'interior'
      ? ` Morar em ${town?.name ?? 'cidade do interior'} custa viagens a cada etapa; a mudança para São Paulo vai ser assunto em breve.`
      : '';
  return `${help}${interior}`;
}

export function createCareer(input: NewCareerInput, seed: number, now: string): CareerState {
  const problems = validateNewCareerInput(input);
  if (problems.length) throw new Error(problems.join(' '));
  // A semente vai para o save e entra em todos os sorteios: tem de ser um inteiro de 32 bits sem sinal.
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error(`Semente inválida: ${seed}.`);
  // O modo de jogo vai para o save como nasce: uma cópia, para a carreira não dividir o objeto com quem chamou.
  const gameMode: CareerMode = input.mode ? { ...input.mode } : careerMode;
  const seedProblem = careerModeSeedProblem(gameMode, seed);
  if (seedProblem) throw new Error(seedProblem);

  const background = PLAYER_BACKGROUNDS.find((b) => b.id === input.background);
  if (!background) throw new Error('Perfil inválido.');
  const category = getCategory('kart-regional');

  // Nascimento: a família, o corpo e a mente e os traços ocultos saem da semente da carreira. A
  // origem escolhida age por cima do sorteio, sem consumir nenhum número dele (Fase 9).
  // O desafio de nascer com pouco leva o resultado para a menor faixa de renda, também sem sorteio.
  const birth = challengeBirth(applyOrigin(drawBirth(seed, input.birthAttempt ?? 0, PLAYER_DRIVER_ID), input.origin ?? defaultOrigin), gameMode);
  const reputation = originStartingReputation(birth);
  const teamId = birth.region === 'interior' ? BIRTH.INTERIOR_TEAM_ID : input.teamId;
  const attributes = playerStartingAttributes(input, birth.aptitudes);

  const player: Driver = {
    id: PLAYER_DRIVER_ID,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    nationality: input.nationality,
    age: input.age,
    teamId,
    role: 'second',
    contractEnd: 1,
    isPlayer: true,
    attributes,
    potential: Math.min(100, background.potential + birthPotentialBonus(birth.aptitudes)),
    trainingFocus: 'balanced',
    condition: { ...NEUTRAL_CONDITION },
    injury: null,
  };

  // O estreante que cede a vaga ao jogador vira o reserva da equipe.
  const displacedId = ROOKIE_SEAT_DRIVER[teamId];
  const aiDrivers: Driver[] = AI_DRIVERS.map((d) => ({
    ...d,
    attributes: { ...d.attributes },
    condition: { ...d.condition },
    role: d.id === displacedId ? 'reserve' : d.role,
    trainingFocus: chooseAiTrainingFocus(d.attributes),
  }));

  const teams = initialTeams('kart-regional');
  const team = teams.find((t) => t.id === teamId);
  if (!team) throw new Error('Equipe inválida.');
  const ranked = rankTeams(teams);
  const usedNames = new Set([fullName(player), ...aiDrivers.map(fullName)]);
  const reserves = ranked.filter((t) => t.id !== teamId).map((t) => generateReserve(category, t, ranked.indexOf(t), seed, 1, usedNames));

  const rank = ranked.findIndex((t) => t.id === team.id);
  const [seatTop, seatBottom] = category.economy.seatCost;
  // O estreante paga a vaga com o desconto das equipes de entrada (`ROOKIE_CONTRACT`).
  const seatCost = Math.round(((seatTop + (seatBottom - seatTop) * (rank / 9)) * (1 - ROOKIE_CONTRACT.SEAT_DISCOUNT)) / 500) * 500;
  const contract: Contract = {
    teamId: team.id,
    categoryId: category.id,
    role: 'second',
    startSeason: 1,
    endSeason: 1,
    salary: 0,
    seatCost,
    bonuses: { win: 0, podium: 0, point: 0, title: 0 },
    clauses: { releaseFee: 0, performanceTarget: null },
  };

  const year = FIRST_SEASON_YEAR;
  const calendar = buildCalendar(seed, 1, year, category);
  const firstDate = calendar[0]?.date ?? `${year}-01-01`;

  const modeMessage = modeWelcomeMessage(gameMode, firstDate);

  const career: CareerState = {
    schemaVersion: CAREER_SCHEMA_VERSION,
    id: `career-${seed.toString(16)}`,
    createdAt: now,
    updatedAt: now,
    seed,
    season: 1,
    year,
    status: 'active',
    mode: 'driver',
    categoryId: category.id,
    playerDriverId: PLAYER_DRIVER_ID,
    reputation,
    drivers: [player, ...aiDrivers, ...reserves],
    teams,
    calendar,
    nextRoundIndex: 0,
    weekend: null,
    rounds: [],
    adjustments: [],
    gridPenalties: {},
    playerSeasonStartAttributes: { ...attributes },
    trainingIntensity: 'normal',
    contract,
    finance: emptyFinance(birth.savings),
    sponsors: birth.support.seasons > 0 ? [familySupport(birth.support.perSeason, birth.support.seasons)] : [],
    academy: null,
    license: { history: [], penaltyPoints: 0, banRounds: 0 },
    relations: { teamTrust: 50, teammate: 50, rivalries: {}, rivalryLog: [] },
    marketInterest: {},
    pendingEvents: [],
    eventLog: [],
    offseason: null,
    history: [],
    seasonTrend: [],
    family: emptyFamily(),
    dynasty: {
      generation: 1,
      surname: player.lastName,
      lineage: [
        {
          generation: 1,
          driverId: player.id,
          name: fullName(player),
          bornYear: year - player.age,
          fromSeason: 1,
          toSeason: null,
          endReason: null,
          bestCategoryId: category.id,
          titles: 0,
          wins: 0,
          peakReputation: reputation,
          netWorthPassed: null,
          traits: [],
          partnerName: null,
          path: null,
        },
      ],
      relatives: [],
      elders: [],
    },
    management: null,
    executiveOffseason: null,
    executiveLog: [],
    succession: null,
    tutorial: { done: [], dismissed: false },
    birth,
    hub: { id: CATEGORY_HUB[category.id], arrivedSeason: 1 },
    investor: null,
    crowdfund: null,
    sideJob: 'none',
    noDoorSeasons: 0,
    story: emptyStory(PLAYER_DRIVER_ID),
    transition: null,
    retiredSeason: null,
    milestones: [],
    shop: emptyShop(1),
    gameMode,
    importedAt: null,
    inbox: [
      // Em desafio, a mensagem do objetivo fica no topo da caixa de entrada.
      ...(modeMessage ? [modeMessage] : []),
      {
        id: 's1-welcome',
        date: firstDate,
        category: 'team',
        title: `Bem-vindo à ${team.name}`,
        body: `Você é o novo piloto da ${team.name} ${categoryRef(category.id, 'em')} de ${year}. A equipe espera que você termine o campeonato entre os ${team.driverTarget} primeiros. A vaga custa ${formatMoney(seatCost, currencyForNationality(input.nationality))} por temporada, pagos em parcelas por etapa; ${familyHelpText(birth, currencyForNationality(input.nationality))} Escolha o programa de treino no painel e prepare-se para a etapa de abertura.`,
      },
    ],
  };
  return { ...career, marketInterest: updateMarketInterest(career, 1) };
}
