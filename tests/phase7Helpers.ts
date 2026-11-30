/**
 * Apoio aos testes da Fase 7: etapas, temporadas arquivadas e fechamentos montados à mão, para cada
 * critério de conquista e do Hall da Fama ser testado sozinho, sem depender da sorte de uma carreira.
 */
import type { AwardKind, CareerState, CategoryId, MomentRecord, RaceEntryResult, RaceEvent, RoundRecord, SeasonAward, SeasonSummary } from '@/domain/schemas';

export function entry(driverId: string, teamId: string, position: number, grid: number, extra: Partial<RaceEntryResult> = {}): RaceEntryResult {
  return {
    driverId,
    teamId,
    position,
    grid,
    status: 'finished',
    lapsCompleted: 20,
    totalTime: 1200 + position,
    bestLap: 60,
    overtakes: Math.max(0, grid - position),
    errors: 0,
    points: Math.max(0, 11 - position),
    pitStops: 0,
    penaltySeconds: 0,
    penaltyPoints: 0,
    damage: 0,
    injured: false,
    ...extra,
  };
}

export function roundRecord(
  season: number,
  round: number,
  entries: RaceEntryResult[],
  options: { wetness?: number; moments?: MomentRecord[]; events?: RaceEvent[]; trackId?: string } = {},
): RoundRecord {
  const wetness = options.wetness ?? 0;
  const weather = { condition: wetness >= 0.5 ? ('wet' as const) : ('dry' as const), wetness, trackTemp: 30 };
  return {
    season,
    round,
    trackId: options.trackId ?? 'vale-do-sol',
    date: '2027-03-08',
    practice: { weather, entries: [] },
    qualifying: { weather, entries: [] },
    race: {
      weather,
      totalLaps: 20,
      entries: [...entries].sort((a, b) => a.position - b.position),
      fastestLap: null,
      events: options.events ?? [],
      safetyCars: 0,
      virtualSafetyCars: 0,
      redFlags: 0,
      teamOrders: [],
      moments: options.moments ?? [],
    },
    goals: [],
  };
}

export function award(kind: AwardKind, driverId: string | null, teamId = 'equipe'): SeasonAward {
  return { kind, driverId, teamId, name: driverId ?? teamId, teamName: teamId, teamColor: '#336699', detail: 'teste' };
}

/** Uma temporada arquivada com a classificação dada (em ordem). */
export function archived(
  season: number,
  categoryId: CategoryId,
  standings: { driverId: string; teamId?: string; points: number; wins: number }[],
  options: {
    mode?: 'driver' | 'executive';
    playerTeamId?: string;
    championTeamId?: string;
    awards?: SeasonAward[];
    rounds?: RoundRecord[];
    year?: number;
  } = {},
): SeasonSummary {
  const rows = standings.map((s, i) => ({ driverId: s.driverId, teamId: s.teamId ?? `t-${s.driverId}`, position: i + 1, points: s.points, wins: s.wins }));
  return {
    season,
    year: options.year ?? 2026 + season,
    categoryId,
    championDriverId: rows[0]?.driverId ?? '',
    championTeamId: options.championTeamId ?? rows[0]?.teamId ?? '',
    playerTeamId: options.playerTeamId ?? '',
    playerTeamName: 'Equipe',
    playerPosition: 1,
    playerPoints: rows[0]?.points ?? 0,
    objectiveTarget: 5,
    objectiveMet: true,
    driverStandings: rows,
    driverNames: Object.fromEntries(rows.map((r) => [r.driverId, `Piloto ${r.driverId}`])),
    teamColors: {},
    rounds: options.rounds ?? [],
    mode: options.mode ?? 'driver',
    awards: options.awards ?? [],
  };
}

/** A carreira com o histórico dado (as temporadas renumeradas a partir de 1). */
export function withHistory(career: CareerState, history: SeasonSummary[]): CareerState {
  return { ...career, history: history.map((h, i) => ({ ...h, season: i + 1 })) };
}

/** A carreira com uma etapa da temporada em curso acrescentada. */
export function withRound(career: CareerState, record: Omit<RoundRecord, 'season' | 'round'> & Partial<Pick<RoundRecord, 'season' | 'round'>>): CareerState {
  return { ...career, rounds: [...career.rounds, { ...record, season: career.season, round: career.rounds.length + 1 }] };
}
