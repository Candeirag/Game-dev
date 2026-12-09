/**
 * Mercado: interesse das equipes no jogador e movimentação dos pilotos da IA
 * entre as temporadas.
 */
import { AI_MARKET, HUB_RULES } from '@/config/balance';
import type { CareerState, CategoryId, Driver, Team } from '@/domain/schemas';
import { compareText } from '@/domain/text';
import { categoryByTier, getCategory, type CategoryDefinition } from '@/data/categories';
import { CATEGORY_HUB, getHub } from '@/data/hubs';
import { initialTeams } from '@/data/teams';
import { computeDriverStandings } from '../championship/standings';
import { chance, createRng, hashSeed } from '../rng';
import { overallRating } from '../simulation/performance';
import { generateDriver, rankTeams } from '../world/generation';
import { driverStandings, fullName, getPlayer, teamKey } from './selectors';
import { familyContactsInterest } from '../dynasty/surname';
import { originContactsInterest } from '../birth/origins';
import { scoutInterest } from '../goals/scoutInterest';

const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));

export const MARKET = {
  /** O interesse anda 35% do caminho até o alvo a cada etapa. */
  INTEREST_SPEED: 0.35,
  /**
   * Equivalência entre categorias: uma posição no campeonato vale seis posições
   * a menos no degrau de cima (ser 1º equivale a ser 7º) e seis a mais no de baixo.
   */
  TIER_POSITION_SHIFT: 6,
  /** Equipes ligadas à academia do piloto olham para ele com mais atenção. */
  ACADEMY_BONUS: 15,
} as const;

/** Equipes de uma categoria: as do save, se for a atual; senão, as iniciais da categoria. */
export function teamsOfCategory(career: CareerState, categoryId: CategoryId): Team[] {
  return categoryId === career.categoryId ? career.teams : initialTeams(categoryId);
}

/**
 * Categorias em que o jogador pode correr na próxima temporada: um degrau
 * abaixo, o atual e um acima. Há um atalho, como na vida real: do kart
 * nacional já se pode ir direto para a Fórmula Júnior, sem passar pelo kart
 * internacional, desde que os requisitos dela sejam cumpridos.
 */
export function reachableCategories(career: CareerState): CategoryDefinition[] {
  const tier = getCategory(career.categoryId).tier;
  const tiers = [tier - 1, tier, tier + 1];
  if (career.categoryId === 'kart-national') tiers.push(tier + 2);
  return tiers.map(categoryByTier).filter((c): c is CategoryDefinition => c !== undefined);
}

/**
 * Interesse-alvo de uma equipe no jogador (0 a 100). Cada equipe avalia o
 * piloto em relação ao que ela mesma espera:
 * - 45% desempenho: posição no campeonato comparada à meta da equipe (estar
 *   duas posições abaixo da meta vale 50%; cada posição soma ou tira 10%);
 * - 30% nível: nota geral comparada ao nível dos pilotos daquela equipe;
 * - 15% reputação e 10% juventude.
 * Somam-se a academia, a vitrine do polo e, da segunda geração em diante, os contatos da família
 * (sobrenome e parentes nos boxes, Fase 6). Da Fase 7, os olheiros desta temporada que viram uma meta
 * cumprida e, no fechamento, os prêmios do ano (`recognition`). A equipe atual pondera também a
 * confiança que tem no piloto.
 */
export function targetInterest(
  career: CareerState,
  category: CategoryDefinition,
  team: Team,
  rank: number,
  reputation = career.reputation,
  recognition = 0,
): number {
  const player = getPlayer(career);
  const current = getCategory(career.categoryId);
  const me = driverStandings(career).find((s) => s.driverId === player.id);
  // No atalho do kart nacional para a Fórmula Júnior, o salto conta como um degrau só.
  const steps = Math.max(-1, Math.min(1, category.tier - current.tier));
  const equivalentPosition = (me?.position ?? 12) + steps * MARKET.TIER_POSITION_SHIFT;
  const performance = career.rounds.length >= 2 ? clamp(0.5 + (team.driverTarget + 2 - equivalentPosition) / 10, 0, 1) : 0.4;
  const teamLevel = category.field.driverLevel + category.field.driverSpread * (0.5 - rank / 9);
  const fit = clamp(0.5 + (overallRating(player.attributes) - teamLevel) / 12, 0, 1);
  const youth = clamp((category.field.maxAge - player.age) / Math.max(1, category.field.maxAge - category.field.minAge), 0, 1);
  let value = 100 * (0.45 * performance + 0.3 * fit + 0.15 * (reputation / 100) + 0.1 * youth);
  if (career.academy && team.affiliation === career.academy.f1TeamId) value += MARKET.ACADEMY_BONUS;
  // Quem mora num polo de fora aparece para as equipes dos campeonatos dali.
  if (getHub(career.hub.id).foreign && CATEGORY_HUB[category.id] === career.hub.id) value += HUB_RULES.VISIBILITY_INTEREST;
  // Fase 6: o sobrenome e os parentes nos boxes abrem portas (zero na primeira geração).
  const contacts = familyContactsInterest(career);
  if (contacts > 0) value += contacts;
  // Fase 9: os contatos de quem escolheu a família de piloto, nas primeiras temporadas (zero nas outras origens).
  const originContacts = originContactsInterest(career);
  if (originContacts > 0) value += originContacts;
  // Fase 7: o olheiro que gostou do que viu nesta temporada e os prêmios do fechamento (`recognition`).
  value += scoutInterest(career, teamKey(category.id, team.id)) + recognition;
  if (category.id === career.categoryId && team.id === player.teamId) value = 0.6 * value + 0.4 * career.relations.teamTrust;
  return clamp(value);
}

/** Atualiza o interesse de todas as equipes alcançáveis. `speed` = 1 recalcula do zero. */
export function updateMarketInterest(career: CareerState, speed: number = MARKET.INTEREST_SPEED): Record<string, number> {
  const interest: Record<string, number> = {};
  for (const category of reachableCategories(career)) {
    rankTeams(teamsOfCategory(career, category.id)).forEach((team, rank) => {
      const key = teamKey(category.id, team.id);
      const target = targetInterest(career, category, team, rank);
      const previous = career.marketInterest[key];
      interest[key] = Math.round((previous === undefined ? target * 0.85 : previous + (target - previous) * speed) * 10) / 10;
    });
  }
  return interest;
}

/* ------------------------------------------------------------------ */
/* Mercado de pilotos da IA                                            */
/* ------------------------------------------------------------------ */

export interface MarketResult {
  drivers: Driver[];
  /** Movimentações mais relevantes, para o noticiário. */
  news: string[];
}

/**
 * Quem deixa a categoria na virada do ano (o passo 1 de `runAiMarket`), na ordem das notícias:
 * os três melhores da IA no campeonato sobem de categoria, se terminaram até o 5º (exceto no Grand
 * Prix Mundial); depois, quem passou da idade da categoria sai e, no Grand Prix Mundial, aposenta-se
 * quem tem 38 anos ou mais, ou 34 e nível abaixo do grid (os números estão em `AI_MARKET`).
 * `position` só vem para quem sobe. `ai` são os pilotos da IA que entram no mercado; a classificação
 * é a da temporada que termina.
 */
export function aiDepartures(career: CareerState, ai: readonly Driver[]): { driver: Driver; position: number | null }[] {
  const category = getCategory(career.categoryId);
  const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const departures: { driver: Driver; position: number | null }[] = [];
  const leaving = new Set<string>();
  if (category.tier < 7) {
    for (const s of standings.filter((x) => x.driverId !== career.playerDriverId).slice(0, AI_MARKET.PROMOTED)) {
      const d = ai.find((x) => x.id === s.driverId);
      if (d?.teamId && s.position <= AI_MARKET.PROMOTED_MAX_POSITION) {
        leaving.add(d.id);
        departures.push({ driver: d, position: s.position });
      }
    }
  }
  for (const d of ai) {
    if (leaving.has(d.id)) continue;
    const tooOld =
      category.tier < 7
        ? d.age > category.field.maxAge + AI_MARKET.AGE_TOLERANCE
        : d.age >= AI_MARKET.RETIREMENT_AGE ||
          (d.age >= AI_MARKET.EARLY_RETIREMENT_AGE && overallRating(d.attributes) < category.field.driverLevel - AI_MARKET.EARLY_RETIREMENT_GAP);
    if (tooOld) departures.push({ driver: d, position: null });
  }
  return departures;
}

/**
 * Movimentação da IA dentro da categoria, entre duas temporadas.
 *
 * 1. Saídas: os três melhores da IA no campeonato sobem de categoria (exceto
 *    no Grand Prix Mundial); quem passou da idade da categoria sai; no Grand Prix Mundial, aposenta-se quem
 *    tem 38 anos ou mais, ou 34 e nível abaixo do grid.
 * 2. Ficam livres: quem saiu de contrato, os reservas e o segundo piloto que
 *    superou o primeiro da própria equipe (insatisfeito, pede para sair).
 * 3. Chegadas: estreantes gerados para repor as saídas.
 * 4. As equipes escolhem, da mais forte para a mais fraca, o melhor piloto
 *    livre (nível + pontos da temporada). A vaga do jogador já está definida.
 *    O contrato novo vale uma ou duas temporadas, pelo sorteio 'contract-years'
 *    (por piloto e temporada).
 * 5. Em cada equipe, o piloto de maior valor de mercado é o primeiro piloto,
 *    salvo quando o contrato do jogador diz o contrário.
 *
 * Os números (quem sobe, idades, valor de mercado, estreantes, duração do
 * contrato) estão em `AI_MARKET`, em `src/config/balance.ts`.
 */
export function runAiMarket(
  career: CareerState,
  drivers: readonly Driver[],
  teams: readonly Team[],
  player: { teamId: string; role: 'first' | 'second' },
  nextSeason: number,
  /** Equipe cuja dupla já foi definida (a que o jogador dirige): [primeiro piloto, segundo piloto]. */
  reserved?: { teamId: string; drivers: readonly Driver[] },
): MarketResult {
  const category = getCategory(career.categoryId);
  const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const pointsOf = new Map(standings.map((s) => [s.driverId, s.points]));
  const maxPoints = Math.max(1, ...standings.map((s) => s.points));
  const value = (d: Driver) =>
    overallRating(d.attributes) +
    AI_MARKET.VALUE_POINTS * ((pointsOf.get(d.id) ?? 0) / maxPoints) +
    Math.max(0, AI_MARKET.VALUE_YOUTH_AGE - d.age) * AI_MARKET.VALUE_PER_YOUNG_YEAR;
  const news: string[] = [];
  const reservedIds = new Set(reserved?.drivers.map((d) => d.id) ?? []);
  const ai = drivers.filter((d) => !d.isPlayer && !reservedIds.has(d.id));
  const usedNames = new Set([...drivers, ...(reserved?.drivers ?? [])].map(fullName));
  const capacity = (teamId: string | null) => (teamId === reserved?.teamId ? 0 : teamId === player.teamId ? 1 : 2);

  // 1. Saídas.
  const departures = aiDepartures(career, ai);
  const leaving = new Set(departures.map((x) => x.driver.id));
  for (const { driver: d, position } of departures) {
    if (position !== null) news.push(`${fullName(d)} (${position}º) sobe de categoria.`);
    else if (d.role !== 'reserve' && d.teamId) news.push(category.tier < 7 ? `${fullName(d)} deixa a categoria.` : `${fullName(d)} anuncia a aposentadoria.`);
  }
  const staying = ai.filter((d) => !leaving.has(d.id));

  // 2. Quem fica livre.
  const unhappy = new Set<string>();
  for (const team of teams) {
    const first = staying.find((d) => d.teamId === team.id && d.role === 'first');
    const second = staying.find((d) => d.teamId === team.id && d.role === 'second');
    if (first && second && (pointsOf.get(second.id) ?? 0) > (pointsOf.get(first.id) ?? 0) * AI_MARKET.UNHAPPY_FACTOR + AI_MARKET.UNHAPPY_MARGIN)
      unhappy.add(second.id);
  }
  const seats = new Map<string, Driver[]>(teams.map((t) => [t.id, []]));
  const free: Driver[] = [];
  for (const d of staying) {
    const displacedByPlayer = d.teamId === player.teamId && d.role === player.role;
    const keeps = d.teamId !== null && d.role !== 'reserve' && d.contractEnd >= nextSeason && !unhappy.has(d.id) && !displacedByPlayer;
    if (keeps && (seats.get(d.teamId ?? '')?.length ?? 2) < capacity(d.teamId)) seats.get(d.teamId ?? '')?.push(d);
    else free.push({ ...d, teamId: null, role: null });
  }

  // 3. Estreantes: um para cada saída, mais os de margem.
  const ranked = rankTeams(teams);
  for (let i = 0; i < leaving.size + AI_MARKET.SPARE_ROOKIES; i++) {
    const id = `${category.id}-s${nextSeason}-rookie-${i}`;
    free.push(
      generateDriver({
        id,
        seed: hashSeed(career.seed, 'driver', id),
        category,
        teamRank: AI_MARKET.ROOKIE_FIRST_RANK + (i % AI_MARKET.ROOKIE_RANKS),
        teamId: null,
        role: 'second',
        season: nextSeason,
        usedNames,
        rookie: true,
      }),
    );
  }

  // 4. Preenchimento das vagas, da equipe mais forte para a mais fraca.
  free.sort((a, b) => value(b) - value(a) || compareText(a.id, b.id));
  const previousTeam = new Map(drivers.map((d) => [d.id, d.teamId]));
  for (const team of ranked) {
    const list = seats.get(team.id) ?? [];
    while (list.length < capacity(team.id) && free.length > 0) {
      const pick = free.shift();
      if (!pick) break;
      // Duração do contrato: sorteio próprio por piloto e temporada (Fase 8). Antes saía do resto da
      // divisão de um hash por 2, que alternava de um ano para o outro quase como relógio.
      const twoYears = chance(createRng(hashSeed(career.seed, nextSeason, 'contract-years', pick.id)), AI_MARKET.TWO_YEAR_CHANCE);
      list.push({ ...pick, teamId: team.id, contractEnd: twoYears ? nextSeason + 1 : nextSeason });
      const from = previousTeam.get(pick.id);
      if (from !== team.id && news.length < AI_MARKET.NEWS_LIMIT) {
        const origin = teams.find((t) => t.id === from);
        news.push(origin ? `${fullName(pick)} troca a ${origin.name} pela ${team.name}.` : `${fullName(pick)} assina com a ${team.name}.`);
      }
    }
    seats.set(team.id, list);
  }

  // 5. Papéis e reservas.
  const result: Driver[] = [];
  for (const team of ranked) {
    const list = [...(seats.get(team.id) ?? [])].sort((a, b) => value(b) - value(a));
    if (team.id === reserved?.teamId) {
      reserved.drivers.slice(0, 2).forEach((d, i) => {
        result.push({ ...d, teamId: team.id, role: i === 0 ? 'first' : 'second', contractEnd: Math.max(nextSeason, d.contractEnd) });
      });
    } else if (team.id === player.teamId) {
      const mate = list[0];
      if (mate) result.push({ ...mate, role: player.role === 'first' ? 'second' : 'first' });
    } else {
      list.forEach((d, i) => {
        result.push({ ...d, role: i === 0 ? 'first' : 'second' });
      });
    }
    // Reserva: o piloto livre mais jovem entre os melhores que sobraram.
    const reserveIndex = free.findIndex(
      (d) => d.age <= category.field.minAge + Math.ceil((category.field.maxAge - category.field.minAge) * AI_MARKET.RESERVE_AGE_SHARE),
    );
    const reserve = free.splice(Math.max(reserveIndex, 0), 1)[0];
    if (reserve) result.push({ ...reserve, teamId: team.id, role: 'reserve', contractEnd: nextSeason });
  }
  return { drivers: result, news: news.slice(0, AI_MARKET.NEWS_LIMIT) };
}

/** Os melhores pilotos da IA que acompanham o jogador quando ele sobe de categoria. */
export function promotedRivals(career: CareerState, next: CategoryDefinition, limit = 4): Driver[] {
  const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const rivals: Driver[] = [];
  for (const s of standings) {
    if (rivals.length >= limit || s.position > 6) break;
    const d = career.drivers.find((x) => x.id === s.driverId);
    if (d && !d.isPlayer && d.age + 1 <= next.field.maxAge) rivals.push(d);
  }
  return rivals;
}
