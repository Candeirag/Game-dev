/**
 * Resumo da vida fora das pistas: os números que a tela "Vida" mostra em cada linha.
 * Só leitura: soma e conta o que já está no estado da carreira, com as mesmas contas que o
 * motor faz a cada etapa (aluguel, manutenção, parcelas). Não decide nada.
 */
import { SIDE_JOBS } from '@/config/balance';
import type { CareerState } from '@/domain/schemas';
import { getCategory } from '@/data/categories';
import { ECONOMY, netWorth, seasonRunningCosts, stocksValue } from '../career/economy';
import { originEquipmentFactor } from '../birth/origins';
import { commercialSponsors, isFamilySupport } from '../career/sponsors';
import { familyAnnualCost, getPropertyDefinition, loansBalance } from './assets';

export interface LifeSummary {
  finance: {
    cash: number;
    netWorth: number;
    /** Resultado previsto de uma etapa, só para quem corre (salário e patrocínios menos vaga, custo de vida e treino). */
    perRound: number | null;
    debt: number;
  };
  sponsors: {
    count: number;
    perSeason: number;
    /** Apoio da família por temporada: o dos pais e o da empresa de um parente, somados. */
    familySupport: number;
    /** Os apoios de porte 0 que não são da família (a marca do legado da imagem de marca), com o nome. */
    otherSupport: { name: string; perSeason: number }[];
    lowestSatisfaction: number | null;
  };
  property: { count: number; rented: number; value: number; perRound: number };
  business: { count: number; value: number; lastProfit: number };
  investments: { fixedIncome: number; equityFund: number; stocks: number; total: number; holdings: number };
  stakes: { count: number; value: number; lastDividend: number };
  family: { partner: string | null; married: boolean; children: number; racing: number; annualCost: number };
}

/** Resultado previsto de uma etapa para o piloto: o que entra menos o que sai, sem prêmios nem imprevistos. */
export function expectedRoundResult(career: CareerState): number {
  const category = getCategory(career.categoryId);
  const rounds = Math.max(1, career.calendar.length);
  const income =
    career.contract.salary +
    career.sponsors.reduce((sum, s) => sum + s.perSeason, 0) +
    (career.academy ? career.contract.seatCost * career.academy.supportShare : 0);
  // Viagens, equipamento e aluguel do polo entram na conta, e o trabalho paralelo também.
  const costs =
    career.contract.seatCost + category.economy.living + seasonRunningCosts(category.id, career.hub.id, originEquipmentFactor(career, category.id)).total;
  const job = career.sideJob === 'none' ? 0 : SIDE_JOBS[career.sideJob].perRound;
  return (income - costs) / rounds + job - category.economy.trainingCost * ECONOMY.TRAINING_COST[career.trainingIntensity];
}

export function lifeSummary(career: CareerState): LifeSummary {
  const f = career.finance;
  const rounds = Math.max(1, career.calendar.length);
  const commercial = commercialSponsors(career.sponsors);
  const support = career.sponsors.filter((s) => s.tier === 0);
  const rent = f.properties.reduce((sum, p) => {
    const def = getPropertyDefinition(p.catalogId);
    return sum + (p.use === 'rented' ? p.value * def.rentYield : 0) - p.value * def.upkeep;
  }, 0);
  const stocks = stocksValue(f);
  return {
    finance: {
      cash: f.cash,
      netWorth: netWorth(f),
      perRound: career.mode === 'driver' ? expectedRoundResult(career) : null,
      debt: loansBalance(f),
    },
    sponsors: {
      count: commercial.length,
      perSeason: commercial.reduce((sum, s) => sum + s.perSeason, 0),
      familySupport: support.filter(isFamilySupport).reduce((sum, s) => sum + s.perSeason, 0),
      otherSupport: support.filter((s) => !isFamilySupport(s)).map((s) => ({ name: s.name, perSeason: s.perSeason })),
      lowestSatisfaction: commercial.length > 0 ? Math.min(...commercial.map((s) => s.satisfaction)) : null,
    },
    property: {
      count: f.properties.length,
      rented: f.properties.filter((p) => p.use === 'rented').length,
      value: f.properties.reduce((sum, p) => sum + p.value, 0),
      perRound: rent / rounds,
    },
    business: {
      count: f.businesses.length,
      value: f.businesses.reduce((sum, b) => sum + b.value, 0),
      lastProfit: f.businesses.reduce((sum, b) => sum + b.lastProfit, 0),
    },
    investments: { fixedIncome: f.fixedIncome, equityFund: f.equityFund, stocks, total: f.fixedIncome + f.equityFund + stocks, holdings: f.stocks.length },
    stakes: {
      count: f.stakes.length,
      value: f.stakes.reduce((sum, s) => sum + s.value, 0),
      lastDividend: f.stakes.reduce((sum, s) => sum + s.lastDividend, 0),
    },
    family: {
      partner: career.family.partner ? career.family.partner.firstName : null,
      married: career.family.partner?.married ?? false,
      children: career.family.children.length,
      racing: career.family.children.filter((c) => c.stage === 'racing').length,
      annualCost: familyAnnualCost(career),
    },
  };
}
