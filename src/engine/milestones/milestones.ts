/**
 * Momentos marcantes (Fase 7 da grande atualização): a primeira vitória, o primeiro título, a estreia
 * no Grand Prix Mundial, a primeira vitória e o título nele, e o primeiro título da equipe que o
 * dirigente comanda. Cada um acontece uma vez por personagem (id `tipo:personagem`) e ganha uma tela
 * própria na interface, que pode ser salva como imagem e compartilhada.
 *
 * O motor só registra (`career.milestones`, com `seen: false`); a tela marca como visto
 * (`markMilestoneSeen`). "Primeira" vale para a carreira inteira do personagem: o histórico conta,
 * então um save antigo, migrado sem momentos, não comemora uma vitória que não é a primeira.
 */
import { TOP_CATEGORY_ID } from '@/domain/categoryNames';
import { trackRef } from '@/domain/trackNames';
import type { CareerState, Milestone, MilestoneKind, RoundRecord } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { getTrack } from '@/data/tracks';
import { computeDriverStandings, computeTeamStandings } from '../championship/standings';
import { fullName, getPlayer } from '../career/selectors';

const milestoneId = (kind: MilestoneKind, driverId: string) => `${kind}:${driverId}`;

/** Vitórias do piloto antes desta etapa: as das temporadas arquivadas e as etapas anteriores desta. */
function winsBefore(career: CareerState, driverId: string, round: number, categoryId?: string): number {
  const archived = career.history
    .filter((h) => categoryId === undefined || h.categoryId === categoryId)
    .reduce((sum, h) => sum + (h.driverStandings.find((s) => s.driverId === driverId)?.wins ?? 0), 0);
  const current =
    categoryId === undefined || career.categoryId === categoryId
      ? career.rounds.filter((r) => r.round < round && r.race.entries[0]?.driverId === driverId && r.race.entries[0]?.status === 'finished').length
      : 0;
  return archived + current;
}

/** O piloto já correu no campeonato antes desta etapa (temporadas arquivadas ou etapas anteriores desta)? */
function racedBefore(career: CareerState, driverId: string, round: number, categoryId: string): boolean {
  if (career.history.some((h) => h.categoryId === categoryId && h.rounds.some((r) => r.race.entries.some((e) => e.driverId === driverId)))) return true;
  if (career.history.some((h) => h.categoryId === categoryId && h.mode === 'driver' && h.driverStandings.some((s) => s.driverId === driverId))) return true;
  return career.categoryId === categoryId && career.rounds.some((r) => r.round < round && r.race.entries.some((e) => e.driverId === driverId));
}

/** Títulos do piloto em temporadas já arquivadas (no campeonato pedido, ou em qualquer um). */
function titlesBefore(career: CareerState, driverId: string, categoryId?: string): number {
  return career.history.filter((h) => h.championDriverId === driverId && (categoryId === undefined || h.categoryId === categoryId)).length;
}

function add(career: CareerState, milestones: readonly Milestone[]): CareerState {
  const fresh = milestones.filter((m) => !career.milestones.some((x) => x.id === m.id));
  return fresh.length === 0 ? career : { ...career, milestones: [...career.milestones, ...fresh] };
}

/** Momentos de uma etapa do piloto do jogador: primeira vitória, estreia e primeira vitória no topo. */
export function recordRoundMilestones(career: CareerState, record: RoundRecord): CareerState {
  if (career.mode !== 'driver') return career;
  const player = getPlayer(career);
  const entry = record.race.entries.find((e) => e.driverId === player.id);
  if (!entry) return career;
  const team = career.teams.find((t) => t.id === entry.teamId);
  // "no Kartódromo Vale do Sol", "na Pista da Lombardia": a preposição com o artigo do nome.
  const atTrack = trackRef(getTrack(record.trackId), 'em');
  const base = {
    driverId: player.id,
    name: fullName(player),
    season: record.season,
    year: career.year,
    round: record.round,
    categoryId: career.categoryId,
    trackId: record.trackId,
    teamId: entry.teamId,
    teamName: team?.name ?? entry.teamId,
    teamColor: team?.color ?? '#626e7f',
    seen: false,
  };
  const won = entry.status === 'finished' && entry.position === 1;
  const out: Milestone[] = [];
  if (won && winsBefore(career, player.id, record.round) === 0)
    out.push({ ...base, id: milestoneId('firstWin', player.id), kind: 'firstWin', detail: `Largou em ${entry.grid}º e venceu ${atTrack}` });
  if (career.categoryId === TOP_CATEGORY_ID) {
    if (!racedBefore(career, player.id, record.round, TOP_CATEGORY_ID))
      out.push({
        ...base,
        id: milestoneId('topDebut', player.id),
        kind: 'topDebut',
        detail:
          entry.status === 'finished'
            ? `Largou em ${entry.grid}º e terminou em ${entry.position}º ${atTrack}`
            : `Largou em ${entry.grid}º ${atTrack}; a primeira bandeirada fica para a próxima`,
      });
    if (won && winsBefore(career, player.id, record.round, TOP_CATEGORY_ID) === 0)
      out.push({ ...base, id: milestoneId('topWin', player.id), kind: 'topWin', detail: `Largou em ${entry.grid}º e venceu ${atTrack}` });
  }
  return add(career, out);
}

/** Momentos do fechamento do piloto: primeiro título e título no Grand Prix Mundial. */
export function recordSeasonMilestones(career: CareerState): CareerState {
  if (career.mode !== 'driver') return career;
  const player = getPlayer(career);
  const standings = computeDriverStandings(career.rounds, career.drivers, career.adjustments);
  const me = standings[0];
  if (!me || me.driverId !== player.id) return career;
  const team = career.teams.find((t) => t.id === me.teamId);
  const runnerUp = standings[1];
  const gap = runnerUp ? me.points - runnerUp.points : me.points;
  const detail = `${counted(me.points, 'ponto', 'pontos')} e ${counted(me.wins, 'vitória', 'vitórias')}; ${counted(gap, 'ponto', 'pontos')} à frente do vice`;
  const base = {
    driverId: player.id,
    name: fullName(player),
    season: career.season,
    year: career.year,
    round: null,
    categoryId: career.categoryId,
    trackId: career.rounds[career.rounds.length - 1]?.trackId ?? null,
    teamId: me.teamId ?? '',
    teamName: team?.name ?? me.teamId ?? '',
    teamColor: team?.color ?? '#626e7f',
    detail,
    seen: false,
  };
  const out: Milestone[] = [];
  if (titlesBefore(career, player.id) === 0) out.push({ ...base, id: milestoneId('firstTitle', player.id), kind: 'firstTitle' });
  if (career.categoryId === TOP_CATEGORY_ID && titlesBefore(career, player.id, TOP_CATEGORY_ID) === 0)
    out.push({ ...base, id: milestoneId('topTitle', player.id), kind: 'topTitle' });
  return add(career, out);
}

/** Momento do fechamento do dirigente: o primeiro título da equipe que ele comanda. */
export function recordExecutiveMilestones(career: CareerState): CareerState {
  const m = career.management;
  if (career.mode !== 'executive' || !m) return career;
  const teams = computeTeamStandings(career.rounds, career.teams, career.adjustments);
  const champion = teams[0];
  if (!champion || champion.teamId !== m.teamId) return career;
  const player = getPlayer(career);
  const team = career.teams.find((t) => t.id === m.teamId);
  return add(career, [
    {
      id: milestoneId('teamTitle', player.id),
      kind: 'teamTitle',
      driverId: player.id,
      name: fullName(player),
      season: career.season,
      year: career.year,
      round: null,
      categoryId: career.categoryId,
      trackId: career.rounds[career.rounds.length - 1]?.trackId ?? null,
      teamId: m.teamId,
      teamName: team?.name ?? m.teamId,
      teamColor: team?.color ?? '#626e7f',
      detail: `${team?.name ?? 'A equipe'} campeã com ${counted(champion.points, 'ponto', 'pontos')}`,
      seen: false,
    },
  ]);
}

/** A tela do momento foi mostrada. */
export function markMilestoneSeen(career: CareerState, id: string): CareerState {
  if (!career.milestones.some((m) => m.id === id && !m.seen)) return career;
  return { ...career, milestones: career.milestones.map((m) => (m.id === id ? { ...m, seen: true } : m)) };
}

/** O próximo momento ainda não mostrado (o mais antigo primeiro). */
export function nextUnseenMilestone(career: CareerState): Milestone | null {
  return career.milestones.find((m) => !m.seen) ?? null;
}
