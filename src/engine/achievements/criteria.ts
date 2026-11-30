/**
 * Conquistas (Fase 7): um critério por conquista, puro, lido da carreira. Os textos ficam em
 * `src/data/achievements.ts`; os números, em ACHIEVEMENT_RULES (`src/config/balance.ts`).
 *
 * As conquistas são do aparelho, não do save: a store pergunta `achievementsMet` depois de cada passo
 * e grava o que é novo (`src/persistence/progress.ts`). Valem os personagens da família (a linhagem
 * inteira, do fundador ao atual), em qualquer carreira.
 *
 * O que entra na conta:
 * - as corridas dos personagens: as das temporadas arquivadas (o histórico guarda os resultados da
 *   família por inteiro, mesmo nas temporadas antigas) e as da temporada em curso;
 * - vitórias, títulos e degraus pela classificação de cada temporada arquivada e pela da temporada
 *   em curso (o título, só depois do fechamento);
 * - o que só existe na temporada em curso (a força de cada equipe, os toques volta a volta, a idade
 *   na corrida): as conquistas que dependem disso são conferidas a cada etapa, enquanto valem.
 */
import { ACHIEVEMENT_RULES } from '@/config/balance';
import { TOP_CATEGORY_ID } from '@/domain/categoryNames';
import type { AwardKind, CareerState, CategoryId, RaceEntryResult, RaceResult, SeasonSummary } from '@/domain/schemas';
import { ACHIEVEMENT_IDS, type AchievementId } from '@/data/achievements';
import { BIRTH_TRAITS, FATHER_PROFESSIONS, MOTHER_PROFESSIONS } from '@/data/birth';
import { getCategory } from '@/data/categories';
import { initialTeams } from '@/data/teams';
import { computeDriverStandings } from '../championship/standings';
import { hallOfFameCandidates } from '../hallOfFame/hallOfFame';
import { rankTeams } from '../world/generation';

/** Uma corrida de um personagem da família. */
interface FamilyRace {
  driverId: string;
  categoryId: CategoryId;
  entry: RaceEntryResult;
  race: RaceResult;
  /** Corrida da temporada em curso. */
  current: boolean;
}

/** Uma temporada fechada, com a classificação e o campeão. */
interface ClosedSeason {
  categoryId: CategoryId;
  mode: SeasonSummary['mode'];
  championDriverId: string;
  championTeamId: string;
  playerTeamId: string;
  standings: readonly { driverId: string; teamId: string | null; points: number; wins: number }[];
  awards: readonly { kind: AwardKind; driverId: string | null }[];
}

interface Character {
  id: string;
  generation: number;
  wins: number;
  topWins: number;
  titles: CategoryId[];
  /** Campeonatos em que correu. */
  raced: Set<CategoryId>;
}

export interface AchievementFacts {
  characters: Character[];
  races: FamilyRace[];
  seasons: ClosedSeason[];
}

/** Grid completo de um campeonato (duas vagas por equipe). */
const gridSize = (categoryId: CategoryId) => initialTeams(categoryId).length * 2;

function closedSeasons(career: CareerState): ClosedSeason[] {
  const seasons: ClosedSeason[] = career.history.map((h) => ({
    categoryId: h.categoryId,
    mode: h.mode,
    championDriverId: h.championDriverId,
    championTeamId: h.championTeamId,
    playerTeamId: h.playerTeamId,
    standings: h.driverStandings,
    awards: h.awards,
  }));
  if (career.offseason) {
    const player = career.drivers.find((d) => d.id === career.playerDriverId);
    seasons.push({
      categoryId: career.categoryId,
      mode: 'driver',
      championDriverId: career.offseason.championDriverId,
      championTeamId: career.offseason.championTeamId,
      playerTeamId: player?.teamId ?? '',
      standings: computeDriverStandings(career.rounds, career.drivers, career.adjustments),
      awards: career.offseason.awards,
    });
  } else if (career.executiveOffseason) {
    const s = career.executiveOffseason.summary;
    seasons.push({
      categoryId: s.categoryId,
      mode: s.mode,
      championDriverId: s.championDriverId,
      championTeamId: s.championTeamId,
      playerTeamId: s.playerTeamId,
      standings: s.driverStandings,
      awards: s.awards,
    });
  }
  return seasons;
}

/** Os fatos que os critérios leem, calculados uma vez por avaliação. */
export function achievementFacts(career: CareerState): AchievementFacts {
  const lineage = career.dynasty.lineage;
  const ids = new Set([...lineage.map((l) => l.driverId), career.playerDriverId]);
  const races: FamilyRace[] = [];
  for (const h of career.history)
    for (const r of h.rounds)
      for (const entry of r.race.entries)
        if (ids.has(entry.driverId)) races.push({ driverId: entry.driverId, categoryId: h.categoryId, entry, race: r.race, current: false });
  for (const r of career.rounds)
    for (const entry of r.race.entries)
      if (ids.has(entry.driverId)) races.push({ driverId: entry.driverId, categoryId: career.categoryId, entry, race: r.race, current: true });

  const seasons = closedSeasons(career);
  // Vitórias da temporada em curso que ainda não estão num fechamento.
  const openWins = new Map<string, number>();
  if (!career.offseason && !career.executiveOffseason)
    for (const s of computeDriverStandings(career.rounds, career.drivers, career.adjustments)) if (ids.has(s.driverId)) openWins.set(s.driverId, s.wins);

  const characters: Character[] = [...ids].map((id) => {
    const generation = lineage.find((l) => l.driverId === id)?.generation ?? career.dynasty.generation;
    let wins = openWins.get(id) ?? 0;
    let topWins = career.categoryId === TOP_CATEGORY_ID ? wins : 0;
    const titles: CategoryId[] = [];
    const raced = new Set<CategoryId>();
    for (const season of seasons) {
      const standing = season.standings.find((s) => s.driverId === id);
      if (standing) {
        wins += standing.wins;
        if (season.categoryId === TOP_CATEGORY_ID) topWins += standing.wins;
      }
      if (season.championDriverId === id) titles.push(season.categoryId);
    }
    for (const race of races) if (race.driverId === id) raced.add(race.categoryId);
    return { id, generation, wins, topWins, titles, raced };
  });
  return { characters, races, seasons };
}

const income = (mother: string, father: string) =>
  (MOTHER_PROFESSIONS.find((p) => p.id === mother)?.income ?? 3) + (FATHER_PROFESSIONS.find((p) => p.id === father)?.income ?? 3);

const won = (race: FamilyRace) => race.entry.status === 'finished' && race.entry.position === 1;

function hasAward(facts: AchievementFacts, kind: AwardKind): boolean {
  const ids = new Set(facts.characters.map((c) => c.id));
  return facts.seasons.some((s) => s.awards.some((a) => a.kind === kind && a.driverId !== null && ids.has(a.driverId)));
}

/** A temporada fechada em que a equipe do dirigente foi campeã de equipes (`filter` restringe a equipe). */
function executiveTitle(facts: AchievementFacts, filter: (teamId: string) => boolean): boolean {
  return facts.seasons.some((s) => s.mode === 'executive' && s.playerTeamId !== '' && s.championTeamId === s.playerTeamId && filter(s.playerTeamId));
}

type Criterion = (career: CareerState, facts: AchievementFacts) => boolean;

/** Um critério por conquista. */
export const achievementCriteria: Readonly<Record<AchievementId, Criterion>> = {
  'primeira-largada': (_, f) => f.races.length > 0,
  'primeiro-podio': (_, f) => f.races.some((r) => r.entry.status === 'finished' && r.entry.position <= 3) || f.characters.some((c) => c.wins > 0),
  'primeira-vitoria': (_, f) => f.characters.some((c) => c.wins > 0),
  'primeira-pole': (_, f) => f.races.some((r) => r.entry.grid === 1),
  'primeiro-titulo': (_, f) => f.characters.some((c) => c.titles.length > 0),
  monopostos: (_, f) => f.characters.some((c) => [...c.raced].some((id) => getCategory(id).tier >= 4)),
  'estreia-topo': (_, f) => f.characters.some((c) => c.raced.has(TOP_CATEGORY_ID)),
  'vitoria-topo': (_, f) => f.characters.some((c) => c.topWins > 0),
  'titulo-mundial': (_, f) => f.characters.some((c) => c.titles.includes(TOP_CATEGORY_ID)),
  'dez-vitorias': (_, f) => f.characters.some((c) => c.wins >= ACHIEVEMENT_RULES.WINS_MANY),
  'tres-degraus': (_, f) => f.characters.some((c) => new Set(c.titles).size >= 3),
  'piloto-do-ano': (_, f) => hasAward(f, 'driver'),
  revelacao: (_, f) => hasAward(f, 'rookie'),
  'ultrapassagem-do-ano': (_, f) => hasAward(f, 'overtake'),
  'hall-da-fama': (career) => hallOfFameCandidates(career).some((c) => c.family),

  'topo-nascendo-pobre': (career, f) => {
    const birth = career.birth;
    if (birth?.origin !== 'humble' || income(birth.parents.mother, birth.parents.father) > ACHIEVEMENT_RULES.POOR_INCOME_MAX) return false;
    return f.characters.some((c) => c.id === birth.driverId && c.raced.has(TOP_CATEGORY_ID));
  },
  'topo-do-interior': (career, f) => {
    const birth = career.birth;
    return birth !== null && birth.region === 'interior' && f.characters.some((c) => c.id === birth.driverId && c.raced.has(TOP_CATEGORY_ID));
  },
  'pior-kart': (career, f) => {
    // A força das equipes só é conhecida na temporada em curso.
    const weakest = rankTeams(career.teams).at(-1)?.id;
    return weakest !== undefined && f.races.some((r) => r.current && r.driverId === career.playerDriverId && won(r) && r.entry.teamId === weakest);
  },
  'chuva-do-fundo': (_, f) =>
    f.races.some(
      (r) =>
        won(r) &&
        r.race.weather.wetness >= ACHIEVEMENT_RULES.RAIN_WETNESS_MIN &&
        r.entry.grid >= Math.ceil(gridSize(r.categoryId) * ACHIEVEMENT_RULES.BACK_OF_GRID_SHARE),
    ),
  'ultimo-ao-podio': (_, f) =>
    f.races.some((r) => r.entry.status === 'finished' && r.entry.position <= 3 && r.entry.grid >= Math.max(gridSize(r.categoryId), r.race.entries.length)),
  'mais-piloto-que-carro': (career) => {
    const off = career.offseason;
    if (!off || off.championDriverId !== career.playerDriverId) return false;
    const teamId = career.drivers.find((d) => d.id === career.playerDriverId)?.teamId;
    const rank = rankTeams(career.teams).findIndex((t) => t.id === teamId) + 1;
    return rank > ACHIEVEMENT_RULES.UNDERDOG_CAR_RANK;
  },
  'dois-defeitos': (career, f) => {
    const birth = career.birth;
    if (!birth || birth.traits.filter((t) => BIRTH_TRAITS[t.id].kind === 'defect').length < 2) return false;
    return f.characters.some((c) => c.id === birth.driverId && c.titles.length > 0);
  },

  'primeiro-filho': (career) => career.family.children.length > 0 || career.dynasty.relatives.length > 0 || career.dynasty.generation >= 2,
  'teste-no-kart': (career) => career.family.children.some((c) => c.kartTest !== null),
  sucessao: (career) => career.dynasty.generation >= 2,
  'herdeiro-vence': (_, f) => f.characters.some((c) => c.generation >= 2 && c.wins > 0),
  'pai-e-filho-campeoes': (_, f) => {
    const champions = new Set(f.characters.filter((c) => c.titles.length > 0).map((c) => c.generation));
    return [...champions].some((g) => champions.has(g + 1));
  },
  'tres-geracoes-no-topo': (_, f) => new Set(f.characters.filter((c) => c.raced.has(TOP_CATEGORY_ID)).map((c) => c.generation)).size >= 3,
  'familia-de-campeoes': (_, f) => f.characters.reduce((sum, c) => sum + c.titles.length, 0) >= ACHIEVEMENT_RULES.FAMILY_TITLES,

  'chefe-de-equipe': (career) => career.management !== null || career.executiveLog.length > 0,
  'dono-de-equipe': (career) => career.management?.position === 'owner' || career.finance.stakes.some((s) => s.share >= 1),
  'titulo-de-dirigente': (career, f) => executiveTitle(f, () => true) || career.milestones.some((m) => m.kind === 'teamTitle'),
  'fundada-campea': (_, f) => executiveTitle(f, (teamId) => teamId.startsWith('own-')),
  'revelar-campeao': (career) => {
    const s = career.executiveOffseason?.summary;
    const champion = s?.driverStandings[0];
    if (s?.mode !== 'executive' || !champion || s.playerTeamId === '' || champion.teamId !== s.playerTeamId) return false;
    const age = career.drivers.find((d) => d.id === champion.driverId)?.age;
    return age !== undefined && age <= ACHIEVEMENT_RULES.REVEAL_MAX_AGE;
  },
  'filho-na-equipe': (career) => {
    const m = career.management;
    if (!m) return false;
    const children = new Set(career.family.children.flatMap((c) => (c.driver ? [c.driver.id] : [])));
    return career.drivers.some((d) => d.teamId === m.teamId && children.has(d.id));
  },

  'titulo-sem-vitoria': (_, f) => {
    const ids = new Set(f.characters.map((c) => c.id));
    return f.seasons.some((s) => ids.has(s.championDriverId) && (s.standings.find((x) => x.driverId === s.championDriverId)?.wins ?? 1) === 0);
  },
  'por-um-ponto': (_, f) => {
    const ids = new Set(f.characters.map((c) => c.id));
    return f.seasons.some((s) => {
      const [first, second] = s.standings;
      return first !== undefined && second !== undefined && ids.has(second.driverId) && first.points - second.points === 1;
    });
  },
  // Passar o rival no tudo ou nada da última volta e vencer (o lance garante a ultrapassagem).
  'ultima-volta': (_, f) =>
    f.races.some((r) => won(r) && r.race.moments.some((m) => m.kind === 'lastLap' && m.option === 'allIn' && m.success && m.rivalId !== undefined)),
  'velha-guarda': (career, f) => {
    const player = career.drivers.find((d) => d.id === career.playerDriverId);
    return (
      career.mode === 'driver' &&
      player !== undefined &&
      player.age >= ACHIEVEMENT_RULES.VETERAN_AGE &&
      f.races.some((r) => r.current && r.driverId === player.id)
    );
  },
  'fogo-amigo': (career) => {
    const id = career.playerDriverId;
    return career.rounds.some((r) => {
      const mine = r.race.entries.find((e) => e.driverId === id);
      if (!mine) return false;
      return r.race.events.some((e) => {
        if (e.type !== 'collision' || !e.otherDriverId) return false;
        const other = e.driverId === id ? e.otherDriverId : e.otherDriverId === id ? e.driverId : null;
        return other !== null && r.race.entries.find((x) => x.driverId === other)?.teamId === mine.teamId;
      });
    });
  },
};

/** As conquistas que a carreira cumpre agora, na ordem do catálogo. */
export function achievementsMet(career: CareerState): AchievementId[] {
  const facts = achievementFacts(career);
  return ACHIEVEMENT_IDS.filter((id) => achievementCriteria[id](career, facts));
}

/** As que a carreira cumpre e ainda não estão desbloqueadas no aparelho. */
export function newAchievements(career: CareerState, unlocked: ReadonlySet<string>): AchievementId[] {
  return achievementsMet(career).filter((id) => !unlocked.has(id));
}
