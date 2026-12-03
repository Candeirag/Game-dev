/**
 * Mercado de pilotos (Fase 8, pendências 15 e 16): a duração dos contratos da IA e dos candidatos
 * do dirigente e o preço das equipes à venda saem do gerador com semente, cada um com sorteio
 * próprio, e os números da conta moram em tabela (`AI_MARKET`, `EXECUTIVE_MARKET`).
 *
 * Até a Fase 7 a duração era `1 + hash % 2`: a paridade do hash acompanha o último algarismo da
 * temporada, então o mesmo piloto alternava um e dois anos em cerca de 90% das viradas. Como quem
 * assinava dois anos voltava ao mercado numa temporada de mesma paridade, três em cada quatro
 * contratos saíam de dois anos: é essa a chance do sorteio novo (`AI_MARKET.TWO_YEAR_CHANCE`).
 */
import { describe, expect, it } from 'vitest';
import { AI_MARKET, EXECUTIVE_MARKET, ROOKIE_CONTRACT } from '@/config/balance';
import type { CareerState, Offer } from '@/domain/schemas';
import { getCategory } from '@/data/categories';
import { TEAM_ECONOMY, MANAGEMENT, teamValue } from '@/data/management';
import { runAiMarket } from '@/engine/career/market';
import { hashSeed } from '@/engine/rng';
import * as engine from './engineApi';
import { newCareer, playExecutiveRound, playSeason, resolvePending } from './helpers';

/** Fechamento da primeira temporada de um piloto. */
const closed = resolvePending(playSeason(newCareer(77)));

/** Quem assinou contrato novo num mercado da IA: id do piloto → temporadas de contrato. */
function signedYears(career: CareerState, nextSeason: number): Map<string, number> {
  const player = engine.getPlayer(career);
  const market = runAiMarket(career, career.drivers, career.teams, { teamId: player.teamId ?? '', role: 'first' }, nextSeason);
  const years = new Map<string, number>();
  for (const d of market.drivers) if (d.role !== 'reserve') years.set(d.id, d.contractEnd - nextSeason + 1);
  return years;
}

/** O dono de uma equipe no fechamento do primeiro ano dele. */
function ownerAtClose(seed = 77): CareerState {
  const rich = { ...resolvePending(playSeason(newCareer(seed))), reputation: 60 };
  const retired = engine.retireFromDriving({ ...rich, finance: { ...rich.finance, cash: 400_000_000 } });
  const listing = retired.executiveOffseason!.listings.find((l) => l.categoryId === 'kart-national' && l.rank === 8)!;
  let c = engine.startExecutiveSeason(retired, { kind: 'buy', listingId: listing.id });
  while (c.nextRoundIndex < c.calendar.length) c = playExecutiveRound(c);
  return c;
}

describe('contratos da IA entre as temporadas', () => {
  // Com a temporada bem adiante, todo contrato venceu: o grid inteiro assina de novo a cada ano.
  const seasons = Array.from({ length: 40 }, (_, i) => 20 + i);
  const byYear = seasons.map((season) => signedYears(closed, season));

  it('valem uma ou duas temporadas, na proporção da tabela (três em cada quatro são de duas)', () => {
    const all = byYear.flatMap((years) => [...years.values()]);
    expect(new Set(all)).toEqual(new Set([1, 2]));
    expect(all.length).toBeGreaterThan(500);
    const twoYears = all.filter((y) => y === 2).length / all.length;
    expect(twoYears).toBeGreaterThan(AI_MARKET.TWO_YEAR_CHANCE - 0.07);
    expect(twoYears).toBeLessThan(AI_MARKET.TWO_YEAR_CHANCE + 0.07);
  });

  it('o mesmo piloto não alterna um e dois anos como relógio de uma virada para a outra', () => {
    let pairs = 0;
    let flips = 0;
    for (let i = 0; i + 1 < byYear.length; i++) {
      for (const [id, years] of byYear[i]!) {
        const next = byYear[i + 1]!.get(id);
        if (next === undefined) continue;
        pairs++;
        if (next !== years) flips++;
      }
    }
    expect(pairs).toBeGreaterThan(400);
    // Dois sorteios independentes com chance p dão durações diferentes em 2p(1 − p) das vezes
    // (37,5% com p = 0,75); a conta antiga trocava em cerca de 90%.
    const p = AI_MARKET.TWO_YEAR_CHANCE;
    const independent = 2 * p * (1 - p);
    expect(flips / pairs).toBeGreaterThan(independent - 0.08);
    expect(flips / pairs).toBeLessThan(independent + 0.08);
    expect(flips / pairs).toBeLessThan(0.6);
  });

  it('a chance é a que a conta antiga dava na prática para quem assina sempre que fica livre', () => {
    // A conta de antes da Fase 8, seguida ao longo das 15 primeiras temporadas de um piloto que
    // assina de novo sempre que o contrato vence: no papel era metade, na prática, três quartos.
    const oldYears = (seed: number, id: string, season: number) => 1 + (hashSeed(seed, 'contract', id, season) % 2);
    let signings = 0;
    let twoYears = 0;
    for (let seed = 1; seed <= 100; seed++)
      for (let d = 0; d < 20; d++) {
        const id = `kart-national-driver-${d}`;
        for (let season = 2 + (hashSeed(seed, 'start', id) % 2); season <= 16; ) {
          const years = oldYears(seed, id, season);
          signings++;
          if (years === 2) twoYears++;
          season += years;
        }
      }
    expect(twoYears / signings).toBeGreaterThan(0.72);
    expect(twoYears / signings).toBeLessThan(0.8);
    expect(Math.abs(twoYears / signings - AI_MARKET.TWO_YEAR_CHANCE)).toBeLessThan(0.05);
  });

  it('a mesma carreira e a mesma temporada dão sempre o mesmo mercado; outra semente, outro', () => {
    expect([...signedYears(closed, 25)]).toEqual([...signedYears(closed, 25)]);
    const other = { ...closed, seed: closed.seed + 1 };
    const same = [...signedYears(closed, 25)].filter(([id, years]) => signedYears(other, 25).get(id) === years).length;
    expect(same).toBeLessThan(signedYears(closed, 25).size);
  });
});

describe('mercado do dirigente', () => {
  const owner = ownerAtClose();

  it('os candidatos pedem uma ou duas temporadas, sem alternar de um ano para o outro', () => {
    const yearsAt = (season: number) => new Map(engine.buildDriverCandidates({ ...owner, season }).map((c) => [c.driverId, c.years]));
    const seasons = Array.from({ length: 60 }, (_, i) => owner.season + i);
    const byYear = seasons.map(yearsAt);
    const all = byYear.flatMap((years) => [...years.values()]);
    expect(new Set(all)).toEqual(new Set([1, 2]));
    const twoYears = all.filter((y) => y === 2).length / all.length;
    expect(twoYears).toBeGreaterThan(EXECUTIVE_MARKET.TWO_YEAR_CHANCE - 0.1);
    expect(twoYears).toBeLessThan(EXECUTIVE_MARKET.TWO_YEAR_CHANCE + 0.1);
    let pairs = 0;
    let flips = 0;
    for (let i = 0; i + 1 < byYear.length; i++)
      for (const [id, years] of byYear[i]!) {
        const next = byYear[i + 1]!.get(id);
        if (next === undefined) continue;
        pairs++;
        if (next !== years) flips++;
      }
    expect(pairs).toBeGreaterThan(200);
    expect(flips / pairs).toBeGreaterThan(0.35);
    expect(flips / pairs).toBeLessThan(0.65);
    // O que o fechamento gravou é o que a função devolve: recarregar não muda o pedido.
    expect(owner.executiveOffseason!.candidates.map((c) => [c.driverId, c.years])).toEqual(
      engine.buildDriverCandidates(owner).map((c) => [c.driverId, c.years]),
    );
  });

  it('os candidatos de fora são os melhores livres e os estreantes da tabela', () => {
    const candidates = engine.buildDriverCandidates(owner);
    expect(candidates.filter((c) => c.origin === 'market').length).toBeLessThanOrEqual(EXECUTIVE_MARKET.FREE_CANDIDATES);
    expect(candidates.filter((c) => c.origin === 'rookie')).toHaveLength(EXECUTIVE_MARKET.ROOKIE_CANDIDATES);
  });

  it('equipes à venda: três por categoria, com o preço dentro da faixa e mudando de um ano para o outro', () => {
    const [low, high] = EXECUTIVE_MARKET.LISTING_PRICE_RANGE;
    const ratios: number[] = [];
    const prices = new Map<string, Set<number>>();
    for (let season = 1; season <= 30; season++) {
      const listings = engine.buildTeamListings({ ...closed, season });
      for (const l of listings) {
        expect([...EXECUTIVE_MARKET.LISTING_RANKS]).toContain(l.rank);
        const cashOnHand = TEAM_ECONOMY[l.categoryId].operations * MANAGEMENT.STARTING_BUDGET;
        const ratio = (l.price - cashOnHand) / teamValue(l.categoryId, l.rank);
        // O preço é arredondado ao milhar: a folga cobre o arredondamento.
        const slack = 600 / teamValue(l.categoryId, l.rank);
        expect(ratio).toBeGreaterThanOrEqual(low - slack);
        expect(ratio).toBeLessThanOrEqual(high + slack);
        ratios.push(ratio);
        const key = `${l.categoryId}:${l.teamId}`;
        prices.set(key, (prices.get(key) ?? new Set()).add(l.price));
      }
    }
    // A variação usa a faixa inteira, e a mesma equipe não tem sempre o mesmo preço.
    expect(Math.min(...ratios)).toBeLessThan(low + 0.02);
    expect(Math.max(...ratios)).toBeGreaterThan(high - 0.02);
    const mean = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
    expect(mean).toBeGreaterThan(0.99);
    expect(mean).toBeLessThan(1.01);
    // (No kart, o preço arredondado ao milhar tem poucos valores possíveis; nas fórmulas, dezenas.)
    expect([...prices.values()].every((set) => set.size > 1)).toBe(true);
    expect([...prices.values()].some((set) => set.size > 20)).toBe(true);
    // Mesma carreira, mesma temporada: mesma vitrine.
    expect(engine.buildTeamListings(closed)).toEqual(engine.buildTeamListings(closed));
  });
});

describe('os números do mercado continuam os de antes', () => {
  it('os valores que saíram do meio da conta não mudaram', () => {
    expect(AI_MARKET).toMatchObject({
      PROMOTED: 3,
      PROMOTED_MAX_POSITION: 5,
      AGE_TOLERANCE: 1,
      RETIREMENT_AGE: 38,
      EARLY_RETIREMENT_AGE: 34,
      EARLY_RETIREMENT_GAP: 5,
      VALUE_POINTS: 6,
      VALUE_YOUTH_AGE: 22,
      VALUE_PER_YOUNG_YEAR: 0.3,
      UNHAPPY_FACTOR: 1.25,
      UNHAPPY_MARGIN: 5,
      SPARE_ROOKIES: 3,
      ROOKIE_FIRST_RANK: 4,
      ROOKIE_RANKS: 5,
      RESERVE_AGE_SHARE: 0.6,
    });
    // A chance de dois anos é a que a conta antiga dava na prática (ver o teste da chance, acima).
    expect(AI_MARKET.TWO_YEAR_CHANCE).toBe(0.75);
    expect(EXECUTIVE_MARKET).toMatchObject({
      LISTING_RANKS: [5, 8, 9],
      LISTING_PRICE_RANGE: [0.95, 1.05],
      DIRECTOR_PIVOT: 60,
      DIRECTOR_WEIGHT: 0.3,
      FREE_CANDIDATES: 8,
      ROOKIE_CANDIDATES: 3,
      ROOKIE_FIRST_RANK: 2,
      ROOKIE_RANK_STEP: 3,
      TWO_YEAR_CHANCE: 0.5,
    });
  });

  it('segundo piloto insatisfeito: sai quem fez mais que 1,25 vez os pontos do primeiro, mais 5', () => {
    // A equipe da IA de pior campanha (ninguém dela sobe de categoria), com contrato longo para os
    // dois pilotos: só a insatisfação solta o segundo.
    const nextSeason = closed.season + 1;
    const table = engine.driverStandings(closed);
    const pointsOf = (id: string) => table.find((s) => s.driverId === id)?.points ?? 0;
    const pair = (teamId: string) => ({
      first: closed.drivers.find((d) => d.teamId === teamId && d.role === 'first'),
      second: closed.drivers.find((d) => d.teamId === teamId && d.role === 'second'),
    });
    const team = closed.teams
      .filter((t) => t.id !== engine.getPlayer(closed).teamId && pair(t.id).first && pair(t.id).second)
      .sort((a, b) => pointsOf(pair(a.id).first!.id) - pointsOf(pair(b.id).first!.id))[0]!;
    const first = pair(team.id).first!;
    const second = pair(team.id).second!;
    const kept = nextSeason + 5;
    const drivers = closed.drivers.map((d) => (d.id === first.id || d.id === second.id ? { ...d, contractEnd: kept, age: 16 } : d));
    const limit = pointsOf(first.id) * AI_MARKET.UNHAPPY_FACTOR + AI_MARKET.UNHAPPY_MARGIN;
    const stays = (points: number) => {
      const adjustment = { driverId: second.id, teamId: team.id, points: points - pointsOf(second.id), reason: 'teste', round: 1 };
      const career: CareerState = { ...closed, drivers, adjustments: [adjustment] };
      // O ajuste não muda os pontos do primeiro piloto nem põe o segundo entre os que sobem.
      const row = engine.driverStandings(career).find((x) => x.driverId === second.id)!;
      expect(row.points).toBe(points);
      expect(row.position).toBeGreaterThan(AI_MARKET.PROMOTED_MAX_POSITION);
      const market = runAiMarket(career, drivers, career.teams, { teamId: engine.getPlayer(closed).teamId ?? '', role: 'first' }, nextSeason);
      // Quem fica segue com o contrato que tinha; quem pediu para sair assina um novo, de um ou dois anos.
      return market.drivers.find((d) => d.id === second.id)?.contractEnd === kept;
    };
    // Até o limite ele fica (a regra é "mais que"); com o primeiro ponto acima, pede para sair.
    expect(stays(Math.floor(limit))).toBe(true);
    expect(stays(Math.floor(limit) + 1)).toBe(false);
  });
});

describe('números de contrato que estavam soltos (pendência 16)', () => {
  const offer: Offer = {
    id: 'o',
    teamId: 't',
    teamName: 'Equipe',
    categoryId: 'f3',
    kind: 'transfer',
    role: 'second',
    years: 2,
    salary: 100_000,
    seatCost: 400_000,
    bonuses: { win: 1000, podium: 400, point: 20, title: 5000 },
    clauses: { releaseFee: 50_000, performanceTarget: 12 },
    interest: 90,
    conceded: 0,
    patience: 3,
    status: 'open',
    firstDriverPossible: true,
    scholarship: 0,
  };

  it('melhorar os bônus soma BONUS_STEP (25%) a cada um dos quatro', () => {
    expect(engine.CONTRACT_RULES.BONUS_STEP).toBe(0.25);
    const better = engine.negotiate(offer, 'bonus');
    expect(better.accepted).toBe(true);
    expect(better.offer.bonuses).toEqual({ win: 1250, podium: 500, point: 25, title: 6250 });
    expect(better.offer.conceded).toBe(engine.CONTRACT_RULES.DEMAND_COST.bonus);
    // De novo: 25% sobre o valor já melhorado, arredondado ao inteiro.
    expect(engine.negotiate(better.offer, 'bonus').offer.bonuses).toEqual({ win: 1563, podium: 625, point: 31, title: 7813 });
  });

  it('contrato mais longo: até MAX_YEARS temporadas, e só com interesse a partir de LONGER_MIN_INTEREST', () => {
    expect(engine.CONTRACT_RULES).toMatchObject({ MAX_YEARS: 3, LONGER_MIN_INTEREST: 60 });
    const three = engine.negotiate(offer, 'longer');
    expect(three.accepted).toBe(true);
    expect(three.offer.years).toBe(3);
    expect(engine.negotiate(three.offer, 'longer').accepted).toBe(false);
    expect(engine.negotiate({ ...offer, interest: 60 }, 'longer').accepted).toBe(true);
    expect(engine.negotiate({ ...offer, interest: 59 }, 'longer').accepted).toBe(false);
  });

  it('o estreante paga a vaga com o desconto de ROOKIE_CONTRACT (25% do preço de tabela)', () => {
    expect(ROOKIE_CONTRACT.SEAT_DISCOUNT).toBe(0.25);
    const career = newCareer(5, { teamId: 'cerrado' });
    const [top, bottom] = getCategory('kart-regional').economy.seatCost;
    const team = engine.getPlayer(career).teamId;
    const rank = engine.rankTeams(career.teams).findIndex((t) => t.id === team);
    const listPrice = top + (bottom - top) * (rank / 9);
    expect(career.contract.seatCost).toBe(Math.round((listPrice * 0.75) / 500) * 500);
    expect(career.contract.seatCost).toBeLessThan(listPrice);
  });
});
