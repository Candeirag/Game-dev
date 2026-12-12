/**
 * Morte e sucessão.
 *
 * A carreira é da família, não de uma pessoa. Quando o personagem morre (de
 * idade ou, raramente, em um acidente) ou decide passar o comando, o jogo abre
 * uma sucessão: o jogador escolhe um herdeiro e o caminho dele.
 *
 * - Como piloto: um filho (ou parente jovem) com carreira em andamento vira o
 *   novo piloto do jogador, na categoria e na equipe em que já corria.
 * - Como dirigente: um herdeiro adulto assume o patrimônio e, se a família for
 *   dona de uma equipe, o comando dela.
 *
 * O patrimônio passa ao herdeiro com imposto; os irmãos recebem uma parte. Há
 * sempre ao menos um parente jovem que corre, para o save nunca ficar sem
 * continuação.
 *
 * Desde a Fase 6, a sucessão também cuida da família que fica: o herdeiro que é filho (ou o parente
 * jovem piloto) ganha um nascimento próprio, com os talentos e defeitos que herdou; os outros filhos
 * viram parentes com caminho próprio (`relatives.ts`); quem passa o comando em vida segue vivo como
 * dono, investidor ou aposentado (podem ser vários: quem assumiu também pode passar o comando em
 * vida); e o herdeiro piloto pode começar na equipe em que já corria, numa equipe da frente paga pela
 * família ou na equipe da família (`heirSeatOptions`).
 */
import type {
  Academy,
  CareerState,
  CategoryId,
  Child,
  ChildRacing,
  Contract,
  Driver,
  DriverAttributes,
  Elder,
  Finance,
  HeirOption,
  InboxMessage,
  LineageEntry,
  SeasonSummary,
  Sponsor,
  Succession,
  Team,
  TeamStake,
} from '@/domain/schemas';
import { FAMILY_TEAM, HEIR_START } from '@/config/balance';
import { ASSET_RULES } from '@/data/assets';
import { getCategory, type CategoryDefinition } from '@/data/categories';
import { NEUTRAL_CONDITION } from '@/data/drivers';
import { CATEGORY_HUB } from '@/data/hubs';
import { CHILD_FIRST_NAMES, FAMILY, getTrait } from '@/data/family';
import { RELATIVE_PATH_INFO } from '@/data/dynasty';
import { F1_TEAM_NAMES, TEAM_TARGETS, f1TeamId } from '@/data/teams';
import { buildCalendar } from '../career/createCareer';
import { netWorth, post } from '../career/economy';
import { pushMessages } from '../career/inbox';
import { updateMarketInterest } from '../career/market';
import { archiveSeason, trimHistory } from '../career/offseason';
import { familyDriverIds, fullName, getPlayer } from '../career/selectors';
import { activeBirth } from '../birth/effects';
import { addSeasonStartStoryEvents } from '../story/select';
import { emptyStory } from '../story/memory';
import {
  buildExecutiveOffseason,
  buildJobOffers,
  convertToExecutive,
  executiveSummary,
  normalizeFieldDevelopment,
  vacatePlayerSeat,
} from '../management/executive';
import { ownedTeamValue } from '../management/team';
import { createRng, hashSeed } from '../rng';
import { overallRating } from '../simulation/performance';
import { buildCategoryField, generateDriver, rankTeams } from '../world/generation';
import { computeDriverStandings } from '../championship/standings';
import { childSummary, closeFamilyYear, emptyFamily, racerMeetsRequirements } from './family';
import { beginSeasonFamily } from './familyEvents';
import { ensureHeritage, heirBirth } from './heritage';
import { drivingRecord, lastRaceTeam } from './lineage';
import { businessSponsor, elderAfterHandover, refreshElders, relativeFromChild, stillRacing } from './relatives';
import { ambassadorSponsor } from './transition';
import { categoryRef } from '@/domain/categoryNames';
import { joinList } from '@/domain/text';
import { money } from '../career/selectors';
import { recordSeasonTrend } from '../career/trend';

const lerp = (range: readonly [number, number], t: number) => range[0] + (range[1] - range[0]) * t;

/**
 * Risco anual de morte pela idade (`FAMILY.MORTALITY`). Abaixo de `FAMILY.ADULT_AGE` é zero: menor de
 * idade não morre no jogo (Fase 9.1), seja o personagem, seja o herdeiro que assume depois.
 */
export function mortalityRisk(age: number): number {
  if (age < FAMILY.ADULT_AGE) return 0;
  return FAMILY.MORTALITY.find((band) => age <= band.upTo)?.risk ?? 0.3;
}

/**
 * Uma lesão grave pode ser fatal aqui? Nunca no kart nem com menor de idade (Fase 9.1): nesses casos a
 * lesão grave continua valendo (etapas fora, atributos), mas ninguém morre.
 */
export function fatalAccidentPossible(categoryId: CategoryId, age: number): boolean {
  return getCategory(categoryId).vehicle !== 'kart' && age >= FAMILY.ADULT_AGE;
}

/** Patrimônio que entra na sucessão: o pessoal mais a equipe própria. */
export function estateValue(career: CareerState): number {
  return netWorth(career.finance) + ownedTeamValue(career);
}

/** Atualiza, no fim de cada temporada, o registro do personagem atual na linhagem. */
export function touchLineage(career: CareerState): CareerState {
  const category = getCategory(career.categoryId);
  const lineage = career.dynasty.lineage.map((entry, index, all) => {
    if (index !== all.length - 1) return entry;
    const best = entry.bestCategoryId ? getCategory(entry.bestCategoryId).tier : 0;
    return {
      ...entry,
      peakReputation: Math.max(entry.peakReputation, career.reputation),
      bestCategoryId: career.mode === 'driver' && category.tier > best ? category.id : entry.bestCategoryId,
    };
  });
  return { ...career, dynasty: { ...career.dynasty, lineage } };
}

/* ------------------------------------------------------------------ */
/* Abertura da sucessão                                                */
/* ------------------------------------------------------------------ */

/**
 * O nome de um parente, sem repetir o de ninguém da família (quem saiu, os filhos e os parentes da
 * árvore). Só quando o nome sorteado já tem dono sai outro, entre os livres, por um sorteio próprio
 * (`draw`): sem repetição, a sorte de quem já joga não muda.
 */
function freeRelativeName(career: CareerState, drawn: string, taken: ReadonlySet<string>, draw: string): string {
  if (!taken.has(drawn)) return drawn;
  const free = CHILD_FIRST_NAMES.filter((name) => !taken.has(name));
  return free[Math.floor(createRng(hashSeed(career.seed, career.season, draw)).next() * free.length)] ?? drawn;
}

function relativeHeirs(career: CareerState): HeirOption[] {
  const former = getPlayer(career);
  const taken = new Set([former.firstName, ...career.family.children.map((c) => c.firstName), ...career.dynasty.relatives.map((r) => r.firstName)]);
  const rng = createRng(hashSeed(career.seed, career.season, 'relative'));
  const category = getCategory('kart-regional');
  const young = generateDriver({
    id: `dyn-rel-g${career.dynasty.generation + 1}-s${career.season}`,
    seed: hashSeed(career.seed, career.season, 'relative-driver'),
    category,
    teamRank: 5,
    teamId: null,
    role: 'second',
    season: career.season + 1,
    usedNames: new Set(),
    rookie: true,
  });
  const firstName = freeRelativeName(career, CHILD_FIRST_NAMES[Math.floor(rng.next() * CHILD_FIRST_NAMES.length)] ?? 'Alex', taken, 'relative-driver-name');
  const driver: Driver = {
    ...young,
    firstName,
    lastName: former.lastName,
    nationality: former.nationality,
    age: 15,
    potential: Math.round(80 + rng.next() * 8),
    teamId: null,
    role: null,
    contractEnd: 0,
  };
  const racing: ChildRacing = {
    categoryId: category.id,
    teamName: '',
    teamRank: 5,
    reputation: 5,
    license: [],
    academy: null,
    seasons: [],
    stalled: 0,
    familyCost: 0,
  };
  const adultFirst = CHILD_FIRST_NAMES[Math.floor(rng.next() * CHILD_FIRST_NAMES.length)] ?? 'Sam';
  const adultName = `${freeRelativeName(career, adultFirst, new Set([...taken, firstName]), 'relative-adult-name')} ${former.lastName}`;
  return [
    {
      id: 'relative-driver',
      kind: 'relative',
      name: fullName(driver),
      age: driver.age,
      description: `Parente jovem de ${former.firstName}, promessa do kart regional. Assume a carreira nas pistas do começo.`,
      canDrive: true,
      canManage: false,
      childId: null,
      driver,
      racing,
    },
    {
      id: 'relative-adult',
      kind: 'relative',
      name: adultName,
      age: Math.max(28, former.age - 6),
      description: `Parente de ${former.firstName}, da mesma geração. Não corre, mas pode cuidar do patrimônio e dos negócios da família.`,
      canDrive: false,
      canManage: true,
      childId: null,
      driver: null,
      racing: null,
    },
  ];
}

/**
 * Um filho como herdeiro. A descrição não tem gênero (o jogo não sabe o de ninguém): vai pelo nome, e
 * o perfil, pelos traços em substantivo ("sangue-frio e carisma").
 */
function childHeir(child: Child): HeirOption {
  const profile = joinList(child.traits.map((t) => getTrait(t).quality));
  const canDrive = child.stage === 'racing' && child.driver !== null && child.racing !== null;
  const canManage = child.age >= FAMILY.ADULT_AGE;
  const limits =
    !canDrive && !canManage ? ` Tem ${child.age} anos (mínimo ${FAMILY.ADULT_AGE} para assumir os negócios) e não corre: precisa de tutela até lá.` : '';
  return {
    id: child.id,
    kind: 'child',
    name: fullName(child),
    age: child.age,
    description: `${child.firstName}: ${childSummary(child)}.${profile ? ` Perfil: ${profile}.` : ''}${limits}`,
    canDrive,
    canManage,
    childId: child.id,
    driver: null,
    racing: null,
  };
}

export function beginSuccession(original: CareerState, cause: 'death' | 'accident' | 'handover'): CareerState {
  if (original.succession) return original;
  // Fase 6: filhos de saves antigos ganham os traços de nascença antes da escolha do herdeiro.
  const career = ensureHeritage(original);
  const former = getPlayer(career);
  const estate = estateValue(career);
  const rate = cause === 'handover' ? ASSET_RULES.HANDOVER_TAX : ASSET_RULES.INHERITANCE_TAX;
  const tax = Math.max(0, Math.round((estate - ASSET_RULES.INHERITANCE_EXEMPT) * rate));
  const heirs: HeirOption[] = career.family.children.map(childHeir);
  const partner = career.family.partner;
  if (partner)
    heirs.push({
      id: 'partner',
      kind: 'partner',
      name: `${partner.firstName} ${partner.lastName}`,
      age: partner.age,
      description: `${partner.married ? 'Cônjuge de' : 'Divide a vida com'} ${former.firstName}. Pode cuidar dos negócios e dos filhos até um deles assumir.`,
      canDrive: false,
      canManage: true,
      childId: null,
      driver: null,
      racing: null,
    });
  heirs.push(...relativeHeirs(career));

  // Morte no meio da temporada de piloto: o reserva assume o carro.
  let state = career.mode === 'driver' && !career.offseason ? vacatePlayerSeat(career) : career;
  const date = state.calendar[Math.min(state.calendar.length - 1, Math.max(0, state.nextRoundIndex - 1))]?.date ?? `${state.year}-01-01`;
  const title = cause === 'handover' ? 'Passagem de comando' : `Luto na família ${former.lastName}`;
  const body =
    cause === 'handover'
      ? `${fullName(former)} decidiu passar o comando da família. Escolha quem assume.`
      : cause === 'accident'
        ? `${fullName(former)} não resistiu aos ferimentos do acidente. O automobilismo está de luto. A história da família continua com quem você escolher.`
        : `${fullName(former)} morreu aos ${former.age} anos. A história da família continua com quem você escolher.`;
  const message: InboxMessage = { id: `s${state.season}-succession`, date, category: 'family', title, body };
  state = {
    ...state,
    weekend: null,
    pendingEvents: [],
    inbox: pushMessages(state.inbox, [message]),
    succession: { cause, year: state.year, formerName: fullName(former), estate, tax, heirs },
  };
  return state;
}

/**
 * Quem passou o comando em vida envelhece e segue a mesma tábua de mortalidade, cada um com o seu
 * sorteio (`elder-mortality`, pelo id). Ao morrer, sai da família com uma mensagem; a equipe ou as
 * participações de que cuidava continuam da família. Antes, o papel de cada um é posto em dia com o
 * que a família ainda tem (`refreshElders`). Sem ninguém nesse papel (a primeira geração), nada é
 * sorteado e a carreira volta como veio.
 */
export function checkElderMortality(original: CareerState): CareerState {
  if (original.succession) return original;
  const career = refreshElders(original);
  const { elders } = career.dynasty;
  if (elders.length === 0) return career;
  const date = career.calendar[career.calendar.length - 1]?.date ?? `${career.year}-12-01`;
  const living: Elder[] = [];
  const messages: InboxMessage[] = [];
  for (const elder of elders) {
    const age = career.year - elder.bornYear;
    const roll = createRng(hashSeed(career.seed, career.season, 'elder-mortality', elder.driverId)).next();
    if (roll >= mortalityRisk(age)) {
      living.push(elder);
      continue;
    }
    const keeps = elder.teamName !== null && career.finance.stakes.some((s) => s.teamName === elder.teamName);
    const legacy = keeps ? ` A participação na ${elder.teamName} segue com a família.` : '';
    messages.push({
      id: `s${career.season}-elder-${elder.driverId}`,
      date,
      category: 'family',
      title: `Luto na família ${career.dynasty.surname}`,
      body: `${elder.name}, que passou o comando da família em vida, morreu aos ${age} anos.${legacy}`,
    });
  }
  if (messages.length === 0) return career;
  return { ...career, dynasty: { ...career.dynasty, elders: living }, inbox: pushMessages(career.inbox, messages) };
}

/** Sorteio anual de mortalidade, feito no fechamento de cada temporada (de quem passou o comando e, depois, do personagem). */
export function checkMortality(original: CareerState): CareerState {
  if (original.succession) return original;
  const career = checkElderMortality(original);
  const player = getPlayer(career);
  const roll = createRng(hashSeed(career.seed, career.season, 'mortality', player.id)).next();
  return roll < mortalityRisk(player.age) ? beginSuccession(career, 'death') : career;
}

/**
 * Uma lesão grave sofrida em corrida pode, raramente, ser fatal: nas fórmulas e só para quem já é
 * adulto (`fatalAccidentPossible`). O sorteio é próprio (`fatal`) e só acontece quando a morte é
 * possível, então pular os outros casos não mexe na sorte de nada mais.
 */
export function checkFatalAccident(career: CareerState, season: number, round: number, injuredInRace: boolean): CareerState {
  if (career.mode !== 'driver' || career.succession || !injuredInRace) return career;
  const player = getPlayer(career);
  if (player.injury?.severity !== 'serious') return career;
  if (!fatalAccidentPossible(career.categoryId, player.age)) return career;
  const roll = createRng(hashSeed(career.seed, season, round, 'fatal', player.id)).next();
  return roll < FAMILY.FATAL_ACCIDENT_CHANCE ? beginSuccession(career, 'accident') : career;
}

/** Passagem de comando em vida: só no fechamento de uma temporada como dirigente. */
/**
 * Por que a passagem de comando em vida não está disponível agora (null: está). Só no fechamento de
 * uma temporada como dirigente; e quem acabou de assumir a família nesse mesmo fechamento ainda não
 * comandou nenhuma temporada, então não passa o comando de novo antes da próxima (Fase 6).
 */
export function handoverBlockedReason(career: CareerState): string | null {
  if (career.mode !== 'executive' || !career.executiveOffseason)
    return 'A passagem de comando é feita no fechamento de uma temporada, depois da aposentadoria das pistas.';
  const current = career.dynasty.lineage[career.dynasty.lineage.length - 1];
  if (current && current.fromSeason > career.season)
    return 'Quem acabou de assumir a família ainda não comandou nenhuma temporada: a passagem de comando fica para o próximo fechamento.';
  return null;
}

export function beginHandover(career: CareerState): CareerState {
  const blocked = handoverBlockedReason(career);
  if (blocked) throw new Error(blocked);
  return beginSuccession(career, 'handover');
}

export function cancelHandover(career: CareerState): CareerState {
  if (career.succession?.cause !== 'handover') throw new Error('Não há passagem de comando em aberto.');
  return { ...career, succession: null };
}

/* ------------------------------------------------------------------ */
/* Escolha do herdeiro                                                 */
/* ------------------------------------------------------------------ */

const NON_DRIVER_ATTRIBUTES: DriverAttributes = {
  pace: 40,
  consistency: 40,
  overtaking: 40,
  defending: 40,
  focus: 40,
  racecraft: 40,
  tyreManagement: 40,
  wetSkill: 40,
  experience: 0,
};

function academyFor(racing: ChildRacing, season: number): Academy | null {
  if (!racing.academy) return null;
  const index = F1_TEAM_NAMES.findIndex((name) => racing.academy === `Academia ${name}`);
  if (index < 0) return null;
  return { f1TeamId: f1TeamId(index), name: racing.academy, joinedSeason: season, supportShare: FAMILY.ACADEMY_SHARE, targetPosition: 6, strikes: 0 };
}

/** De onde o herdeiro piloto larga na primeira temporada (Fase 6). */
export type HeirSeat = 'current' | 'top' | 'family';

/** Uma opção de vaga para o herdeiro piloto, para a tela da sucessão e para o robô. */
export interface HeirSeatOption {
  id: HeirSeat;
  /**
   * A categoria da vaga: a do herdeiro, menos na equipe da família de um degrau vizinho (Fase 8); null
   * quando a opção não existe.
   */
  categoryId: CategoryId | null;
  /** Equipe e força dela no grid da temporada seguinte (0 = a melhor); null quando a opção não existe. */
  teamName: string | null;
  rank: number | null;
  /** O que a vaga custa na primeira temporada (na equipe da frente, paga na hora da sucessão). */
  seatCost: number | null;
  available: boolean;
  /** Por que a opção não está disponível (null: está). */
  reason: string | null;
  /**
   * A vaga é na equipe da família: a própria opção `family` ou a força da vaga atual que cai nela.
   * Correr por ela traz a pressão do favorecimento.
   */
  familyTeam: boolean;
}

/**
 * O que fica com o herdeiro: o caixa depois do imposto e da parte dos irmãos (que só existe quando o
 * herdeiro é um dos filhos; cada irmão leva ASSET_RULES.SIBLING_SHARE, até SIBLING_SHARE_MAX irmãos).
 */
function inheritanceSplit(career: CareerState, succession: Succession, option: HeirOption): { siblingsShare: number; cash: number } {
  const siblings = option.kind === 'child' ? career.family.children.filter((c) => c.id !== option.childId).length : 0;
  // Os irmãos recebem a parte deles em dinheiro: SIBLING_SHARE cada um (até SIBLING_SHARE_MAX) do que
  // a família tem de líquido depois do imposto (caixa e aplicações). A equipe, os imóveis e as empresas
  // ficam inteiros com quem herda, e a partilha nunca deixa o herdeiro devendo (Fase 6). Antes, a parte
  // era sobre o patrimônio inteiro e saía do caixa: quando o patrimônio era quase todo a equipe, o
  // herdeiro começava com dívida de milhões, ou sem dinheiro nem para a vaga no kart.
  const liquid = Math.max(0, career.finance.cash + career.finance.fixedIncome + career.finance.equityFund - succession.tax);
  const siblingsShare = Math.round(liquid * ASSET_RULES.SIBLING_SHARE * Math.min(ASSET_RULES.SIBLING_SHARE_MAX, siblings));
  return { siblingsShare, cash: career.finance.cash - succession.tax - siblingsShare };
}

/**
 * A parte dos irmãos se `heirId` assumir a sucessão aberta (para a tela da sucessão): a mesma conta
 * de `inheritanceSplit`. Zero quando quem assume não é um dos filhos ou é filho único.
 */
export function siblingsShareOf(career: CareerState, heirId: string): number {
  const succession = career.succession;
  if (!succession) throw new Error('Não há sucessão em aberto.');
  const option = succession.heirs.find((h) => h.id === heirId);
  if (!option) throw new Error('Herdeiro não encontrado.');
  return inheritanceSplit(career, succession, option).siblingsShare;
}

/**
 * Paga a parte dos irmãos: primeiro do caixa, depois da renda fixa e, por fim, do fundo de ações (a
 * partilha cabe no que é líquido; ver `inheritanceSplit`).
 */
function paySiblings(finance: Finance, season: number, round: number, share: number): Finance {
  if (share <= 0) return finance;
  const fromCash = Math.min(share, Math.max(0, finance.cash));
  const fromFixed = Math.min(share - fromCash, finance.fixedIncome);
  const fromFund = Math.min(share - fromCash - fromFixed, finance.equityFund);
  const rest = share - fromCash - fromFixed - fromFund;
  const paid = post(finance, season, round, 'inheritance', -(fromCash + rest), 'Parte dos irmãos na herança');
  return { ...paid, fixedIncome: paid.fixedIncome - fromFixed, equityFund: paid.equityFund - fromFund };
}

/**
 * O estado em que o herdeiro assume. Pelas pistas, no meio da temporada (acidente), o ano dos filhos
 * fecha antes, para o herdeiro chegar com a temporada dele concluída: ali a temporada em curso é
 * abandonada. Nos negócios, o ano segue e a família fecha o ano normalmente, no fim da temporada.
 *
 * O filho que vai herdar a carreira nas pistas não sai delas nesse fechamento (`keepRacing` de
 * `closeFamilyYear`): a sucessão já o mostrou como quem pode correr. Antes, o sorteio do filho
 * rebelde (ou a falta de dinheiro no plano da temporada seguinte) podia tirá-lo das pistas ali, e a
 * escolha terminava em erro. Os outros filhos fecham o ano como sempre.
 */
function successionStage(career: CareerState, path: 'driver' | 'executive', heir: HeirOption): CareerState {
  const state: CareerState = { ...career, succession: null };
  const midSeason = !state.offseason && !state.executiveOffseason;
  if (!midSeason || path !== 'driver') return state;
  const keepRacing = new Set(heir.childId && heir.canDrive ? [heir.childId] : []);
  return { ...state, family: closeFamilyYear(state, {}, new Set(), keepRacing).family };
}

/**
 * A temporada interrompida por um acidente, arquivada como de piloto de quem saiu: a equipe pela qual
 * correu (a das etapas), a posição, os pontos e a meta dele até ali. Até a Fase 6 ela era arquivada
 * sem equipe e em 1º lugar.
 */
function interruptedSeason(state: CareerState, driverId: string): SeasonSummary {
  const summary: SeasonSummary = { ...executiveSummary(state), mode: 'driver' };
  const team = state.teams.find((t) => t.id === lastRaceTeam(state.rounds, driverId));
  const row = summary.driverStandings.find((s) => s.driverId === driverId);
  if (!team || !row) return summary;
  return {
    ...summary,
    playerTeamId: team.id,
    playerTeamName: team.name,
    playerPosition: row.position,
    playerPoints: row.points,
    objectiveTarget: team.driverTarget,
    objectiveMet: row.position <= team.driverTarget,
  };
}

function heirCareer(state: CareerState, option: HeirOption): { child: Child | undefined; driver: Driver | null; racing: ChildRacing | null } {
  const child = option.childId ? state.family.children.find((c) => c.id === option.childId) : undefined;
  return { child, driver: child?.driver ?? option.driver, racing: child?.racing ?? option.racing };
}

interface SeatPlan {
  option: HeirSeatOption;
  /** A categoria em que o herdeiro corre a primeira temporada. */
  category: CategoryDefinition;
  /** O grid da temporada seguinte (com a equipe da família, quando é ela). */
  teams: Team[];
  drivers: Driver[];
  team: Team | null;
  rank: number;
  /** A vaga paga na hora (a da equipe da frente) e a que o contrato do primeiro ano cobra. */
  upfront: number;
  contractSeat: number;
}

const roundSeat = (value: number) => Math.round(value / 500) * 500;

/** Uma equipe da família: a que o personagem comanda como dono ou uma de que a família tem 100%. */
interface FamilyTeamRef {
  name: string;
  categoryId: CategoryId;
  teamId: string;
  /** A equipe comandada, com o carro do fim do ano acertado como na virada do ano. */
  owned: Team | null;
}

/**
 * As equipes da família: a que o personagem comanda como dono (com o carro do fim do ano e o ganho da
 * pesquisa acertado como na virada do ano: `normalizeFieldDevelopment`, a média do campo sai e a equipe
 * própria leva só parte do que passou da média) e as de que a família tem 100% (a que ficou com quem
 * passou o comando em vida), nessa ordem.
 */
function familyTeamRefs(state: CareerState): FamilyTeamRef[] {
  const m = state.management;
  const refs: FamilyTeamRef[] = [];
  const own = m?.position === 'owner' ? normalizeFieldDevelopment(state).find((t) => t.id === m.teamId) : undefined;
  if (m && own) refs.push({ name: own.name, categoryId: m.categoryId, teamId: own.id, owned: own });
  for (const stake of state.finance.stakes) {
    if (stake.share >= 1) refs.push({ name: stake.teamName, categoryId: stake.categoryId, teamId: stake.teamId, owned: null });
  }
  return refs;
}

/**
 * A equipe da família no grid da temporada seguinte da categoria dela: a comandada, com o carro do fim
 * do ano; a das participações, que ninguém da família desenvolveu, do grid novo (`field`) como as
 * rivais ou, fundada pela família e sem inscrição nele, das equipes do campeonato acompanhado; null se
 * não estiver em nenhum dos dois.
 */
function familyTeamIn(state: CareerState, ref: FamilyTeamRef, field: readonly Team[]): Team | null {
  if (ref.owned) return ref.owned;
  const followed = ref.categoryId === state.categoryId ? normalizeFieldDevelopment(state).find((t) => t.id === ref.teamId) : undefined;
  return field.find((t) => t.id === ref.teamId) ?? followed ?? null;
}

/**
 * A equipe da família que pode receber o herdeiro, e em que categoria (Fase 8): a da categoria dele
 * ou, sem ela, uma do degrau vizinho, de baixo ou de cima; a de cima só se ele cumprir os requisitos
 * de entrada dela (`racerMeetsRequirements`, a conta da promoção dos filhos). Até a Fase 7 valia só a
 * da categoria dele, e a vaga da família quase nunca aparecia: o herdeiro assume no kart, e a equipe da
 * família corre bem mais acima. Sem nenhuma ao alcance, o motivo (com a primeira equipe da família).
 */
function familySeatTarget(
  state: CareerState,
  heirDriver: Driver,
  heirRacing: ChildRacing,
): { ref: FamilyTeamRef; category: CategoryDefinition } | { reason: string; name: string | null } {
  const refs = familyTeamRefs(state);
  const first = refs[0];
  if (!first) return { reason: 'A família não é dona de uma equipe.', name: null };
  const heirCategory = getCategory(heirRacing.categoryId);
  const above = (ref: FamilyTeamRef) => getCategory(ref.categoryId).tier === heirCategory.tier + 1;
  const reach = (ref: FamilyTeamRef) => {
    const tier = getCategory(ref.categoryId).tier;
    if (tier === heirCategory.tier || tier === heirCategory.tier - 1) return true;
    return above(ref) && racerMeetsRequirements(heirDriver, heirRacing, getCategory(ref.categoryId), state.season + 1);
  };
  const ref =
    refs.find((r) => r.categoryId === heirCategory.id) ??
    refs.find((r) => getCategory(r.categoryId).tier === heirCategory.tier - 1) ??
    refs.find((r) => above(r) && reach(r));
  if (ref) return { ref, category: getCategory(ref.categoryId) };
  const near = refs.find(above);
  if (near)
    return {
      reason: `A ${near.name} corre ${categoryRef(near.categoryId, 'em')}, um degrau acima, e ${fullName(heirDriver)} ainda não cumpre os requisitos de entrada.`,
      name: near.name,
    };
  return {
    reason: `A ${first.name} corre ${categoryRef(first.categoryId, 'em')}, longe ${categoryRef(heirCategory.id, 'de')}: a vaga da família vale na categoria do herdeiro ou num degrau vizinho.`,
    name: first.name,
  };
}

/**
 * A categoria em que a equipe da família receberia um filho que corre, se ele herdasse agora (a mesma
 * conta da vaga da família na sucessão: `familySeatTarget`), ou null. Para quem decide quando passar
 * o comando (o robô do simulador).
 */
export function familySeatCategory(career: CareerState, child: Child): CategoryId | null {
  if (!child.driver || !child.racing) return null;
  const target = familySeatTarget(career, child.driver, child.racing);
  return 'ref' in target ? target.category.id : null;
}

/**
 * Onde o herdeiro corre e quanto paga, em cada opção:
 * - `current`: na força da equipe em que já corria (como sempre foi);
 * - `top`: numa equipe da frente (HEIR_START.TOP_SEAT_RANK), com ágio sobre a tabela, paga na hora com
 *   o patrimônio herdado, que tem de cobrir a vaga e uma reserva para viver. Só existe para herdeiros
 *   (a primeira geração nunca começa numa equipe boa) e onde as vagas são vendidas;
 * - `family`: pela equipe da família, se ela está ao alcance (`familySeatTarget`: a da categoria do
 *   herdeiro ou, desde a Fase 8, uma do degrau vizinho, e aí ele corre na categoria dela). A equipe
 *   entra no grid novo com o mesmo id, nome e cor e o carro acertado da virada do ano; sem inscrição
 *   nele, ocupa a da mais fraca. A meta de cada equipe segue a nova ordem de forças. A vaga custa
 *   FAMILY_TEAM.SEAT_SHARE da tabela.
 */
function seatPlan(state: CareerState, heirDriver: Driver, heirRacing: ChildRacing, seat: HeirSeat, cash: number): SeatPlan {
  const heirCategory: CategoryDefinition = getCategory(heirRacing.categoryId);
  const target = seat === 'family' ? familySeatTarget(state, heirDriver, heirRacing) : null;
  const category: CategoryDefinition = target && 'ref' in target ? target.category : heirCategory;
  const field = buildCategoryField(category.id, state.seed, state.season + 1, new Set([fullName(heirDriver)]));
  let teams = field.teams;
  let drivers = field.drivers;
  const unavailable = (reason: string, teamName: string | null = null, rank: number | null = null, seatCost: number | null = null): SeatPlan => ({
    option: { id: seat, categoryId: null, teamName, rank, seatCost, available: false, reason, familyTeam: false },
    category,
    teams,
    drivers,
    team: null,
    rank: 0,
    upfront: 0,
    contractSeat: 0,
  });

  let familyId: string | null = null;
  if (target) {
    if (!('ref' in target)) return unavailable(target.reason, target.name);
    const own = familyTeamIn(state, target.ref, teams);
    if (!own) return unavailable(`A ${target.ref.name} não tem inscrição ${categoryRef(category.id, 'em')} na próxima temporada.`, target.ref.name);
    familyId = own.id;
    if (teams.some((t) => t.id === own.id)) {
      teams = teams.map((t) => (t.id === own.id ? own : t));
    } else {
      const weakest = rankTeams(teams)[teams.length - 1];
      if (!weakest) throw new Error('Categoria sem equipes.');
      teams = teams.map((t) => (t.id === weakest.id ? own : t));
      drivers = drivers.map((d) => (d.teamId === weakest.id ? { ...d, teamId: own.id } : d));
    }
    const order = rankTeams(teams).map((t) => t.id);
    teams = teams.map((t) => ({ ...t, driverTarget: TEAM_TARGETS[order.indexOf(t.id)] ?? t.driverTarget }));
  }
  const ranked = rankTeams(teams);
  const last = ranked.length - 1;
  const rank =
    seat === 'current'
      ? Math.min(last, heirRacing.teamRank)
      : seat === 'top'
        ? Math.min(last, HEIR_START.TOP_SEAT_RANK)
        : ranked.findIndex((t) => t.id === familyId);
  const team = ranked[rank];
  if (!team) throw new Error('Categoria sem equipes.');
  // A força da vaga atual ou da equipe da frente pode ser a da própria equipe da família: aí vale a
  // vaga da família (o carro dela e o preço dela), nunca a tabela cheia nem o ágio pagos à família.
  const own = seat === 'family' ? undefined : familyTeamRefs(state).find((r) => r.categoryId === category.id);
  if (own && familyTeamIn(state, own, field.teams)?.id === team.id) {
    if (seat === 'top') return unavailable(`A equipe da frente é a da família (${team.name}): escolha a vaga da família.`, team.name, rank);
    const plan = seatPlan(state, heirDriver, heirRacing, 'family', cash);
    return { ...plan, option: { ...plan.option, id: seat } };
  }
  const table = lerp(category.economy.seatCost, rank / 9);
  const plan = (seatCost: number, upfront: number): SeatPlan => ({
    option: { id: seat, categoryId: category.id, teamName: team.name, rank, seatCost, available: true, reason: null, familyTeam: seat === 'family' },
    category,
    teams,
    drivers,
    team,
    rank,
    upfront,
    contractSeat: seatCost - upfront,
  });

  if (seat === 'current') return plan(roundSeat(table), 0);
  if (seat === 'family') return plan(roundSeat(table * FAMILY_TEAM.SEAT_SHARE), 0);
  const price = roundSeat(table * (1 + HEIR_START.TOP_SEAT_PREMIUM));
  if (category.economy.seatCost[0] <= 0)
    return unavailable(`As vagas ${categoryRef(category.id, 'de')} não são vendidas: as equipes escolhem pelo talento.`, team.name, rank);
  if (heirRacing.teamRank <= HEIR_START.TOP_SEAT_RANK) return unavailable('Já corre numa das equipes da frente.', team.name, rank, price);
  const reserve = Math.round(HEIR_START.TOP_SEAT_RESERVE * category.economy.living);
  if (cash < price + reserve)
    return unavailable(
      `O patrimônio herdado (${money(state, cash)}) não cobre a vaga de ${money(state, price)} e a reserva de ${money(state, reserve)} para viver.`,
      team.name,
      rank,
      price,
    );
  return plan(price, price);
}

/**
 * As opções de vaga de um herdeiro piloto na sucessão aberta: a equipe em que já corria, uma equipe
 * da frente paga pela família e a equipe da família. Vazio para quem não corre.
 */
export function heirSeatOptions(career: CareerState, heirId: string): HeirSeatOption[] {
  const succession = career.succession;
  if (!succession) throw new Error('Não há sucessão em aberto.');
  const option = succession.heirs.find((h) => h.id === heirId);
  if (!option) throw new Error('Herdeiro não encontrado.');
  if (!option.canDrive) return [];
  const state = successionStage(career, 'driver', option);
  const { driver, racing } = heirCareer(state, option);
  if (!driver || !racing) return [];
  const { cash } = inheritanceSplit(state, succession, option);
  return (['current', 'top', 'family'] as const).map((seat) => seatPlan(state, driver, racing, seat, cash).option);
}

/**
 * A categoria em que o herdeiro piloto larga na primeira temporada, a das vagas de `heirSeatOptions`.
 * No meio do ano, o ano dos filhos fecha antes da escolha (`successionStage`) e a temporada pode ter
 * feito o herdeiro subir: a tela mostra a categoria ao lado das vagas. null para quem não corre.
 */
export function heirStartCategory(career: CareerState, heirId: string): CategoryId | null {
  const succession = career.succession;
  if (!succession) throw new Error('Não há sucessão em aberto.');
  const option = succession.heirs.find((h) => h.id === heirId);
  if (!option) throw new Error('Herdeiro não encontrado.');
  if (!option.canDrive) return null;
  const { driver, racing } = heirCareer(successionStage(career, 'driver', option), option);
  return driver && racing ? racing.categoryId : null;
}

export function resolveSuccession(career: CareerState, heirId: string, path: 'driver' | 'executive', seat: HeirSeat = 'current'): CareerState {
  const succession = career.succession;
  if (!succession) throw new Error('Não há sucessão em aberto.');
  const option = succession.heirs.find((h) => h.id === heirId);
  if (!option) throw new Error('Herdeiro não encontrado.');
  if (path === 'driver' && !option.canDrive) throw new Error('Este herdeiro não tem carreira de piloto.');
  if (path === 'executive' && !option.canManage) throw new Error('Este herdeiro ainda não pode assumir os negócios.');
  if (path === 'executive' && seat !== 'current') throw new Error('A escolha da vaga vale só para quem segue nas pistas.');

  const former = getPlayer(career);
  const midSeason = !career.offseason && !career.executiveOffseason;
  // Num save anterior à versão 10 com a sucessão já aberta, os filhos ainda não têm os traços: eles
  // herdam do antecessor agora, como na abertura, antes que o nascimento ativo mude de dono.
  let state = successionStage(ensureHeritage(career), path, option);
  const { child, driver: heirDriver, racing: heirRacing } = heirCareer(state, option);
  const generation = state.dynasty.generation + 1;
  const heirDriverId = heirDriver?.id ?? `dyn-${option.id}-g${generation}-s${state.season}`;
  // Fase 6: o filho (nos dois caminhos) e o parente jovem piloto ganham um nascimento próprio, com os
  // talentos e defeitos que já tinham; o do antecessor fica na linhagem. Assim `activeBirth` passa a
  // valer para o herdeiro sem mudar quem lê o nascimento.
  const formerBirth = activeBirth(state);
  const birth = child || (option.kind === 'relative' && option.driver) ? heirBirth(state, option, heirDriverId) : state.birth;

  // Herança: imposto e parte dos irmãos (só quando o herdeiro é um dos filhos).
  const round = state.calendar.length;
  const { siblingsShare } = inheritanceSplit(state, succession, option);
  let finance = post(
    state.finance,
    state.season,
    round,
    'inheritance',
    -succession.tax,
    succession.cause === 'handover' ? 'Imposto sobre a doação' : 'Imposto de herança',
  );
  finance = paySiblings(finance, state.season, round, siblingsShare);
  state = { ...state, finance };

  // Linhagem: quem sai leva os traços de nascença e o nome do parceiro; quem entra, o caminho. Numa
  // sucessão no meio do ano (acidente), a temporada interrompida conta para quem saiu como as outras
  // (o degrau e as vitórias, como os pódios no placar), menos o título: ela não terminou.
  const peak = Math.max(...state.dynasty.lineage.map((l) => l.peakReputation), state.reputation);
  const closing = state.offseason ? archiveSeason(state) : state.executiveOffseason?.summary;
  const record = drivingRecord([...state.history, ...(closing ? [closing] : [])], former.id);
  const partialWins = midSeason ? (computeDriverStandings(state.rounds, state.drivers, state.adjustments).find((s) => s.driverId === former.id)?.wins ?? 0) : 0;
  const partner = state.family.partner;
  const lineage: LineageEntry[] = (midSeason ? touchLineage(state) : state).dynasty.lineage.map((entry, index, all) =>
    index === all.length - 1
      ? {
          ...entry,
          toSeason: state.season,
          endReason: succession.cause,
          titles: record.titles,
          wins: record.wins + partialWins,
          peakReputation: Math.max(entry.peakReputation, state.reputation),
          netWorthPassed: Math.round(succession.estate - succession.tax - siblingsShare),
          traits: formerBirth?.traits ?? entry.traits,
          partnerName: partner ? `${partner.firstName} ${partner.lastName}` : null,
        }
      : entry,
  );
  // Quem assume os negócios no meio do ano dirige o resto da temporada: ela já é dele.
  const newEntry = (driverId: string, name: string, age: number, year: number, fromSeason = state.season + 1): LineageEntry => ({
    generation,
    driverId,
    name,
    bornYear: year - age,
    fromSeason,
    toSeason: null,
    endReason: null,
    bestCategoryId: null,
    titles: 0,
    wins: 0,
    peakReputation: 0,
    netWorthPassed: null,
    traits: [],
    partnerName: null,
    path,
  });

  // Parentes: quando o herdeiro é um dos filhos, os outros seguem caminho próprio e ficam na árvore.
  // Com outro herdeiro (o parceiro ou um parente), os filhos continuam na família de quem os cria.
  // As idades dos filhos já são as do ano seguinte quando o ano da família fechou.
  const ageYear = midSeason && path === 'executive' ? state.year : state.year + 1;
  const newRelatives =
    option.kind === 'child' ? state.family.children.filter((c) => c.id !== option.childId).map((c) => relativeFromChild(state, c, ageYear)) : [];
  const notes: string[] = [];
  if (newRelatives.length > 0)
    notes.push(
      `Quem não herdou a carreira segue caminho próprio: ${joinList(
        newRelatives.map(
          (r) =>
            // Quem ainda tem vaga no grid (corria pela equipe que a família mantém) termina a temporada no carro.
            `${r.firstName} (${RELATIVE_PATH_INFO[r.path].label.toLowerCase()}${stillRacing(state, r) ? ', depois de deixar o carro' : ''})`,
        ),
      )}.`,
    );

  // Quem passa o comando em vida segue vivo e entra na lista dos que passaram o comando: no controle
  // da equipe, se ela vira participação porque o herdeiro vai para as pistas; senão, nas
  // participações ou longe das pistas. Quem já estava nessa lista continua nela (só sai ao morrer,
  // pela tábua de mortalidade), também quando o personagem morre.
  const m = state.management;
  const ownedTeamName = m?.position === 'owner' ? (state.teams.find((t) => t.id === m.teamId)?.name ?? 'Equipe da família') : null;
  const elder: Elder | null = succession.cause === 'handover' ? elderAfterHandover(state, former, path === 'driver' ? ownedTeamName : null) : null;
  if (elder?.role === 'investor') notes.push(`${elder.name} segue cuidando das participações da família.`);
  if (elder?.role === 'retired') notes.push(`${elder.name} deixa a linha de frente e passa a acompanhar a família de longe.`);
  const dynasty = (entry: LineageEntry) => ({
    ...state.dynasty,
    generation,
    lineage: [...lineage, entry],
    relatives: [...state.dynasty.relatives, ...newRelatives],
    elders: elder ? [...state.dynasty.elders, elder] : state.dynasty.elders,
  });

  // O herdeiro filho começa a própria família. O parceiro que assume deixa de ser parceiro de alguém, e
  // o parceiro do personagem anterior não passa a ser de um sobrinho ou de um irmão (até a Fase 6, o
  // parente que assumia ficava com ele, o que a árvore da família tornaria visível); os filhos
  // continuam com quem os cria.
  const family = option.kind === 'child' ? emptyFamily() : { ...state.family, partner: null };
  const inheritedNote = `Patrimônio recebido: ${money(career, succession.estate - succession.tax - siblingsShare)} (imposto de ${money(career, succession.tax)}${siblingsShare > 0 ? `; ${money(career, siblingsShare)} para os irmãos` : ''}).`;

  if (path === 'executive') {
    state = convertToExecutive(state);
    const base: Driver = heirDriver ?? {
      id: heirDriverId,
      firstName: option.name.split(' ')[0] ?? option.name,
      lastName: option.name.split(' ').slice(1).join(' ') || former.lastName,
      nationality: former.nationality,
      age: Math.max(10, option.age),
      teamId: null,
      role: null,
      contractEnd: 0,
      condition: { ...NEUTRAL_CONDITION },
      injury: null,
      isPlayer: false,
      attributes: { ...NON_DRIVER_ATTRIBUTES },
      potential: 40,
      trainingFocus: 'balanced',
    };
    // Um filho que corria pela equipe da família deixa o carro para assumir o comando.
    const inWorld = state.drivers.find((d) => d.id === base.id);
    // Quem correu nesta temporada fica na lista (sem equipe) até ela ser arquivada: os resultados apontam para ele.
    const raced = state.rounds.some((r) => r.race.entries.some((e) => e.driverId === former.id));
    let drivers = raced
      ? state.drivers.map((d) => (d.id === former.id ? { ...d, isPlayer: false, teamId: null, role: null, contractEnd: 0, injury: null } : d))
      : state.drivers.filter((d) => d.id !== former.id);
    if (inWorld) {
      drivers = drivers.map((d) => (d.id === base.id ? { ...d, isPlayer: true } : d));
      state = vacatePlayerSeat({ ...state, drivers, playerDriverId: base.id });
    } else {
      state = {
        ...state,
        drivers: [{ ...base, isPlayer: true, teamId: null, role: null, contractEnd: 0, age: Math.max(10, option.age) }, ...drivers],
        playerDriverId: base.id,
      };
    }
    const keepsTeam = state.management?.position === 'owner';
    const reputation = heirRacing ? Math.max(heirRacing.reputation, Math.round(peak * FAMILY.NAME_PRESTIGE)) : Math.round(state.reputation * 0.5);
    state = {
      ...state,
      reputation,
      // O cargo de chefe contratado não é herdado; ao deixá-lo, os ganhos do ano das equipes são acertados.
      teams: keepsTeam ? state.teams : normalizeFieldDevelopment(state),
      management: keepsTeam ? state.management : null,
      executiveLog: [],
      license: { history: heirRacing?.license ?? [], penaltyPoints: 0, banRounds: 0 },
      relations: { teamTrust: 50, teammate: 50, rivalries: {}, rivalryLog: [] },
      // A memória das histórias é do personagem: o herdeiro começa a dele (Fase 5); o ano de
      // transição também (Fase 6: o herdeiro tem o dele, quando parar de correr).
      story: emptyStory(base.id),
      transition: null,
      retiredSeason: null,
      family,
      birth,
      dynasty: dynasty(newEntry(base.id, option.name, option.age, state.year, midSeason ? state.season : state.season + 1)),
    };
    if (state.executiveOffseason) {
      // O fechamento é refeito para o novo personagem: propostas de cargo pelo prestígio dele e,
      // se a equipe ficou na família, a lista de pilotos sem o próprio herdeiro.
      const off = state.executiveOffseason;
      const evaluation = {
        teamPosition: off.teamPosition,
        target: off.target,
        objectiveMet: off.objectiveMet,
        prize: off.prize,
        profit: off.profit,
        dismissed: false,
        notes: off.notes,
      };
      state = keepsTeam
        ? { ...state, executiveOffseason: { ...buildExecutiveOffseason(state, off.summary, evaluation), sponsorOffers: off.sponsorOffers } }
        : { ...state, executiveOffseason: { ...off, dismissed: false, jobOffers: buildJobOffers(state), candidates: [], lineup: [], sponsorOffers: [] } };
    }
    const date = state.calendar[Math.min(state.calendar.length - 1, Math.max(0, state.nextRoundIndex - 1))]?.date ?? `${state.year}-01-01`;
    return {
      ...state,
      inbox: pushMessages(state.inbox, [
        {
          id: `s${state.season}-heir-g${generation}`,
          date,
          category: 'family',
          title: `${option.name} assume a família`,
          body: [`${option.name} passa a cuidar do patrimônio${keepsTeam ? ' e da equipe' : ''} da família ${former.lastName}.`, inheritedNote, ...notes].join(
            ' ',
          ),
        },
      ]),
    };
  }

  /* ---------------- Herdeiro piloto: nova temporada, na categoria dele ---------------- */
  if (!heirDriver || !heirRacing) throw new Error('Este herdeiro não tem carreira de piloto.');
  const plan = seatPlan(state, heirDriver, heirRacing, seat, state.finance.cash);
  const team = plan.team;
  if (!plan.option.available || !team) throw new Error(plan.option.reason ?? 'Vaga indisponível.');
  const summary: SeasonSummary = state.executiveOffseason?.summary ?? (state.offseason ? archiveSeason(state) : interruptedSeason(state, former.id));
  const nextSeason = state.season + 1;
  const nextYear = state.year + 1;
  const category = plan.category;
  notes.unshift(inheritedNote);

  // A equipe da família fica com gestores contratados: vira uma participação de 100%, que paga dividendos.
  if (m && m.position === 'owner') {
    const owned = state.teams.find((t) => t.id === m.teamId);
    const stake: TeamStake = {
      id: `stake-${m.categoryId}-${m.teamId}`,
      teamId: m.teamId,
      teamName: owned?.name ?? 'Equipe da família',
      categoryId: m.categoryId,
      share: 1,
      cost: m.purchasePrice,
      value: ownedTeamValue(state),
      lastPosition: m.previousPosition ?? m.boardTarget,
      lastDividend: 0,
    };
    state = { ...state, finance: { ...state.finance, stakes: [...state.finance.stakes.filter((s) => s.id !== stake.id), stake] } };
    notes.push(
      elder?.role === 'owner' && succession.cause === 'handover'
        ? `A ${stake.teamName} continua sob o controle de ${elder.name}, com gestores contratados no dia a dia; os dividendos seguem para a família.`
        : `A ${stake.teamName} segue com gestores contratados; a família continua dona e recebe os dividendos.`,
    );
  }
  // A vaga na equipe da frente é paga na hora, com o patrimônio herdado.
  if (plan.upfront > 0) {
    state = { ...state, finance: post(state.finance, state.season, round, 'seat', -plan.upfront, `Vaga na ${team.name}`) };
  }

  const rank = plan.rank;
  const t = rank / 9;
  const lead = category.field.driverLevel + category.field.driverSpread * (0.5 - t) + 1;
  const role: 'first' | 'second' = overallRating(heirDriver.attributes) >= lead ? 'first' : 'second';
  const player: Driver = {
    ...heirDriver,
    isPlayer: true,
    teamId: team.id,
    role,
    contractEnd: nextSeason,
    condition: { ...NEUTRAL_CONDITION },
    injury: null,
    trainingFocus: 'balanced',
    age: option.kind === 'child' ? heirDriver.age : heirDriver.age + 1,
  };
  const drivers = [player, ...plan.drivers.filter((d) => !(d.teamId === team.id && d.role === role))];
  const terms = HEIR_START.CONTRACT;
  const win = Math.round(category.economy.winBonus * (terms.WIN_BONUS[0] - terms.WIN_BONUS[1] * t));
  const salary = Math.round((lerp(category.economy.salary, t) * terms.SALARY_SHARE) / 1000) * 1000;
  const seatCost = plan.contractSeat;
  const contract: Contract = {
    teamId: team.id,
    categoryId: category.id,
    role,
    startSeason: nextSeason,
    endSeason: nextSeason,
    salary,
    seatCost,
    bonuses: {
      win,
      podium: Math.round(win * terms.PODIUM_SHARE),
      point: Math.round(win * terms.POINT_SHARE),
      title: win * terms.TITLE_MULTIPLIER,
    },
    clauses: { releaseFee: 0, performanceTarget: null },
  };
  const calendar = buildCalendar(state.seed, nextSeason, nextYear, category);
  const date = calendar[0]?.date ?? `${nextYear}-03-01`;
  const nextDynasty = dynasty(newEntry(player.id, fullName(player), player.age, nextYear));
  // Um parente nos negócios patrocina o herdeiro que corre.
  const backing = businessSponsor({ ...state, dynasty: nextDynasty }, category.id, nextSeason, nextYear);
  if (backing) notes.push(`A ${backing.name} apoia a carreira com ${money(career, backing.perSeason)} por temporada.`);
  // Legado da imagem de marca no ano de transição de quem saiu (Fase 6): a marca patrocina o herdeiro.
  const brand = ambassadorSponsor(state, category.id, nextSeason);
  if (brand)
    notes.push(`A ${brand.name} cumpre o que prometeu a ${fullName(former)} e patrocina a carreira com ${money(career, brand.perSeason)} por temporada.`);

  let next: CareerState = {
    ...state,
    status: 'active',
    mode: 'driver',
    season: nextSeason,
    year: nextYear,
    categoryId: category.id,
    playerDriverId: player.id,
    reputation: Math.max(heirRacing.reputation, Math.round(peak * FAMILY.NAME_PRESTIGE)),
    drivers,
    teams: plan.teams,
    calendar,
    nextRoundIndex: 0,
    weekend: null,
    rounds: [],
    adjustments: [],
    gridPenalties: {},
    playerSeasonStartAttributes: { ...player.attributes },
    trainingIntensity: 'normal',
    contract,
    finance: { ...state.finance, seasonTotals: {} },
    sponsors: [backing, brand].filter((sponsor): sponsor is Sponsor => sponsor !== null),
    academy: category.tier < 7 ? academyFor(heirRacing, nextSeason) : null,
    // O contrato com o investidor, a vaquinha e o trabalho paralelo eram do piloto que saiu; o herdeiro mora no polo do campeonato dele.
    hub: { id: CATEGORY_HUB[category.id], arrivedSeason: 0 },
    investor: null,
    crowdfund: null,
    sideJob: 'none',
    noDoorSeasons: 0,
    license: { history: heirRacing.license, penaltyPoints: 0, banRounds: 0 },
    relations: { teamTrust: 50, teammate: 50, rivalries: {}, rivalryLog: [] },
    // A memória das histórias é do personagem: o herdeiro começa a dele (Fase 5); o ano de transição
    // também (Fase 6: o herdeiro tem o dele, quando parar de correr).
    story: emptyStory(player.id),
    transition: null,
    retiredSeason: null,
    marketInterest: {},
    pendingEvents: [],
    offseason: null,
    executiveOffseason: null,
    executiveLog: [],
    management: null,
    history: trimHistory([...state.history, summary], familyDriverIds(state)),
    seasonTrend: recordSeasonTrend(state),
    family,
    birth,
    dynasty: nextDynasty,
  };
  next = { ...next, marketInterest: updateMarketInterest(next, 1) };
  next = addSeasonStartStoryEvents(next);
  const familySeat = plan.option.familyTeam;
  const seatNote =
    seat === 'top'
      ? `A família pagou ${money(career, plan.upfront)} pela vaga desta primeira temporada.`
      : familySeat
        ? seatCost > 0
          ? `A equipe da família cobra ${money(career, seatCost)} pela vaga.`
          : 'A equipe da família não cobra a vaga.'
        : `A vaga custa ${money(career, seatCost)} por temporada.`;
  const messages: InboxMessage[] = [
    {
      id: `s${nextSeason}-heir-g${generation}`,
      date,
      category: 'family',
      title: `${fullName(player)} continua a história`,
      body: `${fullName(player)}, ${player.age} anos, é agora o piloto da família ${former.lastName}: corre ${categoryRef(category.id, 'the')} pela ${team.name}, como ${role === 'first' ? 'primeiro' : 'segundo'} piloto. ${seatNote} ${notes.join(' ')}`,
    },
  ];
  if (familySeat)
    messages.push({
      id: `s${nextSeason}-heir-favoritism`,
      date,
      category: 'media',
      title: 'Favorecimento?',
      body: `${fullName(player)} vai correr pela ${team.name}, a equipe da família. Nos boxes e na imprensa, já se fala em favorecimento: cada resultado vai ser medido contra o do companheiro de equipe.`,
    });
  return beginSeasonFamily({ ...next, inbox: pushMessages(state.inbox, messages) });
}
