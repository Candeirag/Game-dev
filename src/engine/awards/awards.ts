/**
 * Prêmios de fim de temporada (Fase 7 da grande atualização): piloto do ano, revelação, ultrapassagem
 * do ano e equipe do ano, na categoria disputada.
 *
 * Ninguém sorteia: cada prêmio é uma nota calculada dos resultados da temporada, com os pesos em
 * `AWARDS` (`src/config/balance.ts`), e o desempate é pela posição no campeonato e pelo id.
 *
 * - **Piloto do ano**: pontos (em relação ao campeão), vitórias e o que o piloto tirou acima do
 *   carro (a posição que a força da equipe prometia menos a que ele conseguiu).
 * - **Revelação**: o melhor no campeonato entre os titulares mais jovens do grid.
 * - **Ultrapassagem do ano**: a escalada até o pódio mais bonita do ano (posições ganhas, com bônus
 *   para quem terminou em 1º e para a chuva); sem nenhuma até o pódio, a maior escalada; sem nenhuma
 *   escalada, quem mais ultrapassou no ano.
 * - **Equipe do ano**: pontos (em relação à campeã) e o que a equipe tirou acima da força do carro.
 *
 * `seasonAwards` roda no fechamento (piloto e dirigente), antes de a temporada ser arquivada. Os
 * prêmios ficam no fechamento (`offseason.awards`, para a cerimônia) e no resumo arquivado; os do
 * piloto do jogador rendem reputação e interesse das equipes (`playerAwardKinds`, `awardReputation`,
 * `awardInterest`).
 */
import { AWARDS } from '@/config/balance';
import type { AwardKind, CareerState, CategoryId, SeasonAward } from '@/domain/schemas';
import { compareText, counted } from '@/domain/text';
import { trackRef } from '@/domain/trackNames';
import { getTrack } from '@/data/tracks';
import { computeDriverStandings, computeTeamStandings } from '../championship/standings';
import { rankTeams } from '../world/generation';
import { familyDriverIds, fullName } from '../career/selectors';

interface Scored<T> {
  item: T;
  score: number;
  /** Desempate: a posição no campeonato (menor é melhor) e o id. */
  position: number;
  id: string;
}

function best<T>(list: readonly Scored<T>[]): Scored<T> | undefined {
  return [...list].sort((a, b) => b.score - a.score || a.position - b.position || compareText(a.id, b.id))[0];
}

/** Os prêmios da temporada em curso (vazio antes da primeira etapa). */
export function seasonAwards(career: CareerState): SeasonAward[] {
  if (career.rounds.length === 0) return [];
  const drivers = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const teams = computeTeamStandings(career.rounds, career.teams, career.adjustments);
  const ranked = rankTeams(career.teams).map((t) => t.id);
  const teamById = new Map(career.teams.map((t) => [t.id, t]));
  const driverById = new Map(career.drivers.map((d) => [d.id, d]));
  const carRank = (teamId: string | null) => (teamId ? ranked.indexOf(teamId) + 1 : ranked.length);
  const nameOf = (driverId: string) => {
    const driver = driverById.get(driverId);
    return driver ? fullName(driver) : driverId;
  };
  const award = (kind: AwardKind, driverId: string | null, teamId: string, name: string, detail: string): SeasonAward => {
    const team = teamById.get(teamId);
    return { kind, driverId, teamId, name, teamName: team?.name ?? teamId, teamColor: team?.color ?? '#626e7f', detail };
  };
  const out: SeasonAward[] = [];

  // Piloto do ano.
  const leaderPoints = Math.max(1, drivers[0]?.points ?? 1);
  const driverOfYear = best(
    drivers
      .filter((s) => s.teamId !== null)
      .map((s) => {
        // O piloto da frente da k-ésima equipe mais forte "deveria" terminar em 2k − 1.
        const expected = carRank(s.teamId) * 2 - 1;
        const overCar = Math.max(0, expected - s.position);
        return {
          item: { standing: s, overCar },
          score: (s.points / leaderPoints) * AWARDS.DRIVER_POINTS + s.wins * AWARDS.DRIVER_WIN + overCar * AWARDS.DRIVER_OVER_CAR,
          position: s.position,
          id: s.driverId,
        };
      }),
  );
  if (driverOfYear) {
    const { standing, overCar } = driverOfYear.item;
    const rank = carRank(standing.teamId);
    const wins = counted(standing.wins, 'vitória', 'vitórias');
    const result = standing.position === 1 ? `Título com ${wins}` : `${standing.position}º no campeonato, ${wins}`;
    const detail = `${result}${overCar > 0 ? `, com o ${rank}º carro do grid` : ''}`;
    out.push(award('driver', standing.driverId, standing.teamId ?? '', nameOf(standing.driverId), detail));
  }

  // Revelação: os titulares mais jovens, e entre eles o melhor no campeonato.
  const young = career.drivers
    .filter((d) => d.teamId !== null && d.role !== 'reserve')
    .sort((a, b) => a.age - b.age || compareText(a.id, b.id))
    .slice(0, AWARDS.ROOKIE_POOL);
  const rookie = best(
    young.flatMap((d) => {
      const s = drivers.find((x) => x.driverId === d.id);
      return s ? [{ item: { driver: d, standing: s }, score: -s.position, position: s.position, id: d.id }] : [];
    }),
  );
  if (rookie) {
    const { driver, standing } = rookie.item;
    out.push(award('rookie', driver.id, standing.teamId ?? driver.teamId ?? '', fullName(driver), `${driver.age} anos, ${standing.position}º no campeonato`));
  }

  // Ultrapassagem do ano: a melhor corrida de recuperação.
  const comebacks: Scored<{ driverId: string; teamId: string; grid: number; finish: number; trackId: string; wet: boolean }>[] = [];
  for (const round of career.rounds) {
    const wet = round.race.weather.wetness >= AWARDS.OVERTAKE_RAIN_WETNESS;
    for (const e of round.race.entries) {
      const gained = e.grid - e.position;
      if (e.status !== 'finished' || gained <= 0) continue;
      const finishBonus = e.position === 1 ? AWARDS.OVERTAKE_WIN : e.position <= 3 ? AWARDS.OVERTAKE_PODIUM : 0;
      comebacks.push({
        item: { driverId: e.driverId, teamId: e.teamId, grid: e.grid, finish: e.position, trackId: round.trackId, wet },
        score: gained * AWARDS.OVERTAKE_GAIN + finishBonus + (wet ? AWARDS.OVERTAKE_RAIN : 0),
        position: drivers.find((s) => s.driverId === e.driverId)?.position ?? drivers.length + 1,
        // Desempate final pela etapa (a mais antiga leva) e pelo piloto.
        id: `${String(round.round).padStart(3, '0')}-${e.driverId}`,
      });
    }
  }
  // Vale a escalada que terminou no pódio; sem nenhuma, a maior de todas.
  const podium = comebacks.filter((c) => c.item.finish <= AWARDS.OVERTAKE_PODIUM_UP_TO);
  const comeback = best(podium.length > 0 ? podium : comebacks);
  if (comeback) {
    const { driverId, teamId, grid, finish, trackId, wet } = comeback.item;
    out.push(award('overtake', driverId, teamId, nameOf(driverId), `De ${grid}º a ${finish}º ${trackRef(getTrack(trackId), 'em')}${wet ? ', na chuva' : ''}`));
  } else {
    // Sem nenhuma corrida de recuperação, quem mais ultrapassou no ano.
    const totals = new Map<string, { overtakes: number; teamId: string }>();
    for (const round of career.rounds)
      for (const e of round.race.entries) {
        const current = totals.get(e.driverId);
        totals.set(e.driverId, { overtakes: (current?.overtakes ?? 0) + e.overtakes, teamId: e.teamId });
      }
    const most = best(
      [...totals.entries()].map(([driverId, t]) => ({
        item: { driverId, ...t },
        score: t.overtakes,
        position: drivers.find((s) => s.driverId === driverId)?.position ?? drivers.length + 1,
        id: driverId,
      })),
    );
    if (most)
      out.push(
        award(
          'overtake',
          most.item.driverId,
          most.item.teamId,
          nameOf(most.item.driverId),
          `${counted(most.item.overtakes, 'ultrapassagem', 'ultrapassagens')} no ano`,
        ),
      );
  }

  // Equipe do ano.
  const teamLeader = Math.max(1, teams[0]?.points ?? 1);
  const teamOfYear = best(
    teams.map((s) => {
      const overCar = Math.max(0, carRank(s.teamId) - s.position);
      return {
        item: { standing: s, overCar },
        score: (s.points / teamLeader) * AWARDS.TEAM_POINTS + overCar * AWARDS.TEAM_OVER_CAR,
        position: s.position,
        id: s.teamId,
      };
    }),
  );
  if (teamOfYear) {
    const { standing, overCar } = teamOfYear.item;
    const team = teamById.get(standing.teamId);
    const result = standing.position === 1 ? 'Título de equipes' : `${standing.position}ª entre as equipes`;
    out.push(
      award(
        'team',
        null,
        standing.teamId,
        team?.name ?? standing.teamId,
        `${result}${overCar > 0 ? `, com o ${carRank(standing.teamId)}º carro do grid` : ''}`,
      ),
    );
  }
  return out;
}

/** Prêmios que o piloto do jogador ganhou (o de equipe vale quando a equipe premiada é a dele). */
export function playerAwardKinds(awards: readonly SeasonAward[], playerId: string, playerTeamId: string | null): AwardKind[] {
  return awards.filter((a) => (a.kind === 'team' ? a.teamId === playerTeamId : a.driverId === playerId)).map((a) => a.kind);
}

/** Reputação que os prêmios dão ao piloto do jogador. */
export function awardReputation(kinds: readonly AwardKind[]): number {
  return kinds.reduce((sum, kind) => sum + AWARDS.REPUTATION[kind], 0);
}

/** Interesse que os prêmios somam em todas as equipes ao alcance, nas propostas do fechamento. */
export function awardInterest(kinds: readonly AwardKind[]): number {
  return kinds.reduce((sum, kind) => sum + AWARDS.INTEREST[kind], 0);
}

/** Um prêmio da família no currículo, com a temporada. */
export interface FamilyAward extends SeasonAward {
  season: number;
  year: number;
  categoryId: CategoryId;
}

/**
 * Currículo de prêmios da família: os de piloto de qualquer personagem ou filho que corre e os de
 * equipe da equipe em que a família estava (correndo ou no comando), do mais recente ao mais antigo.
 */
export function familyAwards(career: CareerState): FamilyAward[] {
  const family = familyDriverIds(career);
  const seasons = career.history.map((h) => ({ season: h.season, year: h.year, categoryId: h.categoryId, awards: h.awards, teamId: h.playerTeamId }));
  if (career.offseason) {
    const player = career.drivers.find((d) => d.id === career.playerDriverId);
    seasons.push({ season: career.season, year: career.year, categoryId: career.categoryId, awards: career.offseason.awards, teamId: player?.teamId ?? '' });
  } else if (career.executiveOffseason) {
    const s = career.executiveOffseason.summary;
    seasons.push({ season: s.season, year: s.year, categoryId: s.categoryId, awards: s.awards, teamId: s.playerTeamId });
  }
  return seasons
    .flatMap((s) =>
      s.awards
        .filter((a) => (a.kind === 'team' ? s.teamId !== '' && a.teamId === s.teamId : a.driverId !== null && family.has(a.driverId)))
        .map((a) => ({ ...a, season: s.season, year: s.year, categoryId: s.categoryId })),
    )
    .reverse();
}
