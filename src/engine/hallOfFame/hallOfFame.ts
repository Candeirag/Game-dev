/**
 * Hall da Fama (Fase 7): os pilotos lendários do mundo do jogo, inclusive os da família.
 *
 * Entra quem soma `HALL_OF_FAME.MIN_POINTS` em títulos (pesados pelo degrau), vitórias (idem) e
 * prêmios de fim de temporada, contando só o que o jogo viu: as temporadas acompanhadas pela família
 * (o histórico e a temporada que acabou de fechar). Um título do Grand Prix Mundial basta; só o kart
 * não leva ninguém.
 *
 * O motor só calcula (`hallOfFameCandidates`, puro). Quem guarda é a store, no aparelho e fora dos
 * saves (`src/persistence/progress.ts`): o Hall da Fama é visto entre carreiras e sobrevive a apagar
 * um save.
 */
import { HALL_OF_FAME } from '@/config/balance';
import type { AwardKind, CareerState, CategoryId, SeasonAward, StandingSnapshot } from '@/domain/schemas';
import { compareText } from '@/domain/text';
import { getCategory } from '@/data/categories';
import { computeDriverStandings } from '../championship/standings';
import { familyDriverIds, fullName } from '../career/selectors';

export interface HallOfFameTitle {
  categoryId: CategoryId;
  year: number;
}

export interface HallOfFameCandidate {
  driverId: string;
  name: string;
  /** Nacionalidade (código de país), quando o piloto ainda está no grid acompanhado. */
  nationality: string | null;
  /** Da família do jogador (um personagem ou um filho que corre). */
  family: boolean;
  titles: HallOfFameTitle[];
  wins: number;
  /** Vitórias no Grand Prix Mundial. */
  topWins: number;
  awards: { kind: AwardKind; year: number }[];
  /** Temporadas acompanhadas em que ele correu. */
  seasons: number;
  firstYear: number;
  lastYear: number;
  bestCategoryId: CategoryId;
  points: number;
}

interface SeasonView {
  year: number;
  categoryId: CategoryId;
  championDriverId: string;
  standings: readonly Pick<StandingSnapshot, 'driverId' | 'wins'>[];
  names: Readonly<Record<string, string>>;
  awards: readonly SeasonAward[];
}

/** As temporadas que contam: o histórico e, se ainda não foi arquivada, a temporada que acabou de fechar. */
function seasonsSeen(career: CareerState): SeasonView[] {
  const seasons: SeasonView[] = career.history.map((h) => ({
    year: h.year,
    categoryId: h.categoryId,
    championDriverId: h.championDriverId,
    standings: h.driverStandings,
    names: h.driverNames,
    awards: h.awards,
  }));
  const names = Object.fromEntries(career.drivers.map((d) => [d.id, fullName(d)]));
  if (career.offseason) {
    const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
    seasons.push({
      year: career.year,
      categoryId: career.categoryId,
      championDriverId: career.offseason.championDriverId,
      standings,
      names,
      awards: career.offseason.awards,
    });
  } else if (career.executiveOffseason) {
    const s = career.executiveOffseason.summary;
    seasons.push({
      year: s.year,
      categoryId: s.categoryId,
      championDriverId: s.championDriverId,
      standings: s.driverStandings,
      names: s.driverNames,
      awards: s.awards,
    });
  }
  return seasons;
}

/** Pontos do Hall da Fama de um piloto: títulos e vitórias pelo degrau, mais os prêmios. */
export function hallOfFamePoints(record: Pick<HallOfFameCandidate, 'titles' | 'awards'> & { winsByTier: readonly number[] }): number {
  const titles = record.titles.reduce((sum, t) => sum + (HALL_OF_FAME.TITLE_POINTS[getCategory(t.categoryId).tier] ?? 0), 0);
  const wins = record.winsByTier.reduce((sum, count, tier) => sum + count * (HALL_OF_FAME.WIN_POINTS[tier] ?? 0), 0);
  const awards = record.awards.reduce((sum, a) => sum + HALL_OF_FAME.AWARD_POINTS[a.kind], 0);
  return Math.round((titles + wins + awards) * 100) / 100;
}

/** Todos os pilotos que o jogo viu, com a pontuação (inclusive quem não chega ao corte). */
export function hallOfFameRecords(career: CareerState): HallOfFameCandidate[] {
  const family = new Set([...familyDriverIds(career), ...career.dynasty.lineage.map((l) => l.driverId)]);
  const records = new Map<string, Omit<HallOfFameCandidate, 'points'> & { winsByTier: number[] }>();
  for (const season of seasonsSeen(career)) {
    const tier = getCategory(season.categoryId).tier;
    for (const s of season.standings) {
      let r = records.get(s.driverId);
      if (!r) {
        r = {
          driverId: s.driverId,
          name: season.names[s.driverId] ?? s.driverId,
          nationality: null,
          family: family.has(s.driverId),
          titles: [],
          wins: 0,
          topWins: 0,
          awards: [],
          seasons: 0,
          firstYear: season.year,
          lastYear: season.year,
          bestCategoryId: season.categoryId,
          winsByTier: [0, 0, 0, 0, 0, 0, 0, 0],
        };
        records.set(s.driverId, r);
      }
      r.name = season.names[s.driverId] ?? r.name;
      r.seasons += 1;
      r.wins += s.wins;
      if (tier === 7) r.topWins += s.wins;
      r.winsByTier[tier] = (r.winsByTier[tier] ?? 0) + s.wins;
      r.firstYear = Math.min(r.firstYear, season.year);
      r.lastYear = Math.max(r.lastYear, season.year);
      if (tier > getCategory(r.bestCategoryId).tier) r.bestCategoryId = season.categoryId;
      if (season.championDriverId === s.driverId) r.titles.push({ categoryId: season.categoryId, year: season.year });
    }
    for (const award of season.awards) {
      const r = award.driverId ? records.get(award.driverId) : undefined;
      if (r) r.awards.push({ kind: award.kind, year: season.year });
    }
  }
  for (const d of career.drivers) {
    const r = records.get(d.id);
    if (r) r.nationality = d.nationality;
  }
  return [...records.values()].map(({ winsByTier, ...r }) => ({ ...r, points: hallOfFamePoints({ ...r, winsByTier }) }));
}

/** Quem entra no Hall da Fama por esta carreira, do mais pontuado ao menos. */
export function hallOfFameCandidates(career: CareerState): HallOfFameCandidate[] {
  return hallOfFameRecords(career)
    .filter((r) => r.points >= HALL_OF_FAME.MIN_POINTS)
    .sort((a, b) => b.points - a.points || compareText(a.driverId, b.driverId));
}
