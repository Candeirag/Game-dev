/**
 * Metas em três tempos para o Painel (Fase 7): esta etapa, esta temporada e longo prazo.
 *
 * Só lê a carreira e as regras que já existem: as metas da etapa vêm de `roundGoals.ts` (gravadas no
 * fim de semana, ou a prévia antes dele); as da temporada, das metas da equipe, dos patrocinadores,
 * dos requisitos do degrau de cima, do contrato, da academia e da vaquinha; as de longo prazo, do
 * histórico, do patrimônio e da dinastia. Nenhuma decide nada.
 *
 * Garantia: cada tempo tem pelo menos uma meta em qualquer momento da carreira (piloto, dirigente,
 * fechamento, ano de transição, sem equipe, sucessão em aberto). `tests/goals.test.ts` confere isso
 * em todos os saves de exemplo.
 */
import { TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import { trackRef } from '@/domain/trackNames';
import type { CareerState, RoundGoal } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { categoryByTier, getCategory } from '@/data/categories';
import { TRANSITION_ROLE_INFO } from '@/data/transition';
import { getTrack } from '@/data/tracks';
import { netWorth } from '../career/economy';
import { categoryRequirements } from '../career/license';
import { seasonPosition } from '../career/paths';
import { driverStandings, getPlayer, isSeasonComplete, money, teamStandings } from '../career/selectors';
import { commercialSponsors, missedTarget } from '../career/sponsors';
import { playerAvailability } from '../career/weekend';
import { dynastyTotals } from '../dynasty/lineage';
import { activeTransition } from '../dynasty/transition';
import { buildTeamListings, foundingCost } from '../management/executive';
import { managedTeam } from '../management/team';
import { goalPositionText, roundGoalDetail, roundGoalsFor, roundGoalTitle } from './roundGoals';

export type GoalHorizon = 'round' | 'season' | 'long';
/** open: em andamento; met: cumprida; missed: perdida. */
export type GoalStatus = 'open' | 'met' | 'missed';
export type GoalIcon =
  | 'team'
  | 'scout'
  | 'sponsor'
  | 'rival'
  | 'rest'
  | 'license'
  | 'contract'
  | 'academy'
  | 'crowd'
  | 'top'
  | 'title'
  | 'buy'
  | 'dynasty'
  | 'calendar'
  | 'mentor'
  | 'family';

export interface Goal {
  id: string;
  horizon: GoalHorizon;
  icon: GoalIcon;
  title: string;
  detail: string;
  status: GoalStatus;
  /** De 0 a 1, quando dá para medir (barra de progresso). */
  progress: number | null;
}

export interface GoalBoard {
  round: Goal[];
  season: Goal[];
  long: Goal[];
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Quanto falta para uma posição-alvo (1 = cumprida), para as barras. */
function positionProgress(position: number | null, target: number, gridSize: number): number | null {
  if (position === null) return null;
  return position <= target ? 1 : clamp01(1 - (position - target) / Math.max(1, gridSize - target));
}

function fromRoundGoal(goal: RoundGoal, status: Goal['status'], prefix = ''): Goal {
  return {
    id: `round-${goal.kind}-${goal.targetId ?? 'team'}`,
    horizon: 'round',
    icon: goal.kind,
    title: `${prefix}${roundGoalTitle(goal)}`,
    detail: roundGoalDetail(goal),
    status,
    progress: null,
  };
}

/* ------------------------------------------------------------------ */
/* Esta etapa                                                          */
/* ------------------------------------------------------------------ */

function roundHorizon(career: CareerState): Goal[] {
  if (career.succession)
    return [
      {
        id: 'round-succession',
        horizon: 'round',
        icon: 'family',
        title: 'Escolher quem assume a família',
        detail: 'A carreira continua com o herdeiro: veja o que se sabe de cada um na tela da sucessão.',
        status: 'open',
        progress: null,
      },
    ];
  const next = career.calendar[career.nextRoundIndex];
  // O nome da próxima pista já com a preposição ("no Kartódromo Vale do Sol", "na Pista da Lombardia").
  const atTrack = next ? trackRef(getTrack(next.trackId), 'em') : null;
  if (career.mode === 'driver') {
    if (career.offseason || isSeasonComplete(career)) {
      const last = career.rounds[career.rounds.length - 1];
      if (last && last.goals.length > 0) return last.goals.map((g) => fromRoundGoal(g, g.met ? 'met' : 'missed', 'Última etapa: '));
      const open = career.offseason?.offers.filter((o) => o.status === 'open').length ?? 0;
      return [
        {
          id: 'round-sign',
          horizon: 'round',
          icon: 'contract',
          title: `Escolher a equipe de ${career.year + 1}`,
          detail: `${counted(open, 'proposta aberta', 'propostas abertas')} na tela Carreira.`,
          status: 'open',
          progress: null,
        },
      ];
    }
    const availability = playerAvailability(career);
    const resting = career.weekend !== null && !career.weekend.playerParticipates;
    if (!availability.available || resting) {
      const player = getPlayer(career);
      const rounds = player.injury?.roundsRemaining ?? career.license.banRounds;
      return [
        {
          id: 'round-rest',
          horizon: 'round',
          icon: 'rest',
          title: availability.reason === 'ban' ? 'Cumprir a suspensão' : resting ? 'Descansar nesta etapa' : 'Recuperar-se da lesão',
          detail: `O reserva corre ${atTrack ?? 'no seu lugar'}${rounds > 0 ? `; você volta em ${counted(rounds, 'etapa', 'etapas')}` : ''}.`,
          status: 'open',
          progress: null,
        },
      ];
    }
    const goals = career.weekend ? career.weekend.goals : roundGoalsFor(career);
    if (goals.length > 0) return goals.map((g) => fromRoundGoal(g, 'open'));
    // Fim de semana aberto num save de antes das metas: a meta da equipe, pelas regras de sempre.
    const team = career.teams.find((t) => t.id === getPlayer(career).teamId);
    return [fromRoundGoal({ kind: 'team', position: team?.driverTarget ?? 10, targetId: null, label: team?.name ?? '', origin: null }, 'open')];
  }

  // Dirigente.
  if (career.executiveOffseason || isSeasonComplete(career))
    return [
      {
        id: 'round-decide',
        horizon: 'round',
        icon: 'calendar',
        title: `Decidir a temporada ${career.year + 1}`,
        detail: 'Pilotos, patrocinadores, propostas de cargo e equipes à venda estão na tela Carreira.',
        status: 'open',
        progress: null,
      },
    ];
  const team = managedTeam(career);
  if (team)
    return [
      {
        id: 'round-team',
        horizon: 'round',
        icon: 'team',
        title: `Um carro da ${team.name} entre os ${team.driverTarget} primeiros`,
        detail: `Meta da equipe ${atTrack ?? 'na próxima etapa'}: ${goalPositionText(team.driverTarget)}.`,
        status: 'open',
        progress: null,
      },
    ];
  const transition = activeTransition(career);
  if (transition?.protegeName)
    return [
      {
        id: 'round-mentor',
        horizon: 'round',
        icon: 'mentor',
        title: `Acompanhar ${transition.protegeName}`,
        detail: `O pupilo treina mais a cada etapa${atTrack ? `; a próxima é ${atTrack}` : ''}.`,
        status: 'open',
        progress: null,
      },
    ];
  return [
    {
      id: 'round-watch',
      horizon: 'round',
      icon: 'calendar',
      title: atTrack ? `Acompanhar a etapa ${atTrack}` : 'Acompanhar o campeonato',
      detail: transition
        ? `${TRANSITION_ROLE_INFO[transition.role].label}: o cachê cai a cada etapa.`
        : 'Sem equipe nesta temporada: o mercado olha o seu nome no fim do ano.',
      status: 'open',
      progress: null,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Esta temporada                                                      */
/* ------------------------------------------------------------------ */

function driverSeason(career: CareerState): Goal[] {
  const player = getPlayer(career);
  const team = career.teams.find((t) => t.id === player.teamId);
  const category = getCategory(career.categoryId);
  const position = seasonPosition(career);
  const grid = Math.max(2, driverStandings(career).length);
  const off = career.offseason;
  const goals: Goal[] = [];

  const target = off?.target ?? team?.driverTarget ?? 10;
  goals.push({
    id: 'season-team',
    horizon: 'season',
    icon: 'team',
    title: `Meta da equipe: ${target <= 1 ? 'o título' : `terminar entre os ${target} primeiros`}`,
    detail: position === null ? 'A classificação começa a contar depois da primeira etapa.' : `${position}º no campeonato.`,
    status: off ? (off.objectiveMet ? 'met' : 'missed') : 'open',
    progress: positionProgress(position, target, grid),
  });

  const next = category.tier < 7 ? categoryByTier(category.tier + 1) : undefined;
  if (next) {
    const requirements = categoryRequirements(career, next.id, { nextSeason: true, reputation: off?.reputationAfter ?? career.reputation });
    const missing = requirements.filter((r) => !r.met);
    const first = missing[0];
    goals.push({
      id: 'season-license',
      horizon: 'season',
      icon: 'license',
      title: `Licença para subir: ${next.shortName}`,
      detail: first ? `${first.label}: ${first.detail}.` : 'Requisitos esportivos cumpridos: falta a proposta e o dinheiro da vaga.',
      status: missing.length === 0 ? 'met' : 'open',
      progress: (requirements.length - missing.length) / Math.max(1, requirements.length),
    });
  }

  const sponsor = [...commercialSponsors(career.sponsors)].sort((a, b) => a.targetPosition - b.targetPosition)[0];
  if (sponsor) {
    const missed = position !== null && missedTarget(sponsor, position);
    goals.push({
      id: `season-sponsor-${sponsor.id}`,
      horizon: 'season',
      icon: 'sponsor',
      title: `Renovar com ${sponsor.name}`,
      detail: `A meta é terminar entre os ${sponsor.targetPosition} primeiros; abaixo disso, o patrocínio acaba no fim do ano.`,
      status: off ? (missed ? 'missed' : 'met') : 'open',
      progress: positionProgress(position, sponsor.targetPosition, grid),
    });
  }

  if (career.contract.endSeason <= career.season && team) {
    goals.push({
      id: 'season-contract',
      horizon: 'season',
      icon: 'contract',
      title: `Renovar o contrato com a ${team.name}`,
      detail: `O contrato acaba no fim do ano. Confiança da equipe em você: ${Math.round(career.relations.teamTrust)}/100.`,
      status: off ? (off.offers.some((o) => o.kind === 'renewal' || o.kind === 'continue') ? 'met' : 'missed') : 'open',
      progress: clamp01(career.relations.teamTrust / 100),
    });
  }

  if (career.academy) {
    const academyTarget = career.academy.targetPosition;
    goals.push({
      id: 'season-academy',
      horizon: 'season',
      icon: 'academy',
      title: `Meta da ${career.academy.name}: entre os ${academyTarget} primeiros`,
      detail:
        career.academy.strikes > 0
          ? 'Você já tem um aviso: mais um ano abaixo da meta e a academia dispensa você.'
          : 'Dois anos abaixo da meta encerram o vínculo.',
      status: off ? (off.playerPosition <= academyTarget ? 'met' : 'missed') : 'open',
      progress: positionProgress(position, academyTarget, grid),
    });
  }
  return goals.slice(0, 4);
}

function executiveSeason(career: CareerState): Goal[] {
  const m = career.management;
  const team = managedTeam(career);
  if (m && team) {
    const standings = teamStandings(career);
    const position = career.rounds.length > 0 ? (standings.find((s) => s.teamId === m.teamId)?.position ?? null) : null;
    const off = career.executiveOffseason;
    return [
      {
        id: 'season-board',
        horizon: 'season',
        icon: 'team',
        title: `${m.position === 'owner' ? 'Meta do ano' : 'Meta da diretoria'}: ${m.boardTarget <= 1 ? 'o título de equipes' : `entre as ${m.boardTarget} primeiras equipes`}`,
        detail:
          position === null
            ? 'A classificação das equipes começa a contar depois da primeira etapa.'
            : `A ${team.name} é a ${position}ª entre as equipes.${m.position === 'principal' && m.strikes > 0 ? ' A diretoria já deu um aviso.' : ''}`,
        status: off?.objectiveMet === true ? 'met' : off?.objectiveMet === false ? 'missed' : 'open',
        progress: positionProgress(position, m.boardTarget, Math.max(2, standings.length)),
      },
    ];
  }
  const transition = activeTransition(career);
  if (transition)
    return [
      {
        id: 'season-transition',
        horizon: 'season',
        icon: 'mentor',
        title: `Ano de transição: ${TRANSITION_ROLE_INFO[transition.role].label}`,
        detail: `Cachê recebido até agora: ${money(career, transition.earnings)}. O legado vale depois do ano.`,
        status: transition.done ? 'met' : 'open',
        progress: transition.done ? 1 : null,
      },
    ];
  return [
    {
      id: 'season-plan',
      horizon: 'season',
      icon: 'calendar',
      title: 'Escolher o rumo no fim do ano',
      detail: 'Propostas de cargo, equipes à venda ou fundar a própria: tudo no fechamento da temporada.',
      status: 'open',
      progress: null,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Longo prazo                                                         */
/* ------------------------------------------------------------------ */

/** O personagem atual já correu no Grand Prix Mundial? */
function reachedTop(career: CareerState): boolean {
  const id = career.playerDriverId;
  if (career.mode === 'driver' && career.categoryId === TOP_CATEGORY_ID) return true;
  return career.history.some((h) => h.categoryId === TOP_CATEGORY_ID && h.mode === 'driver' && h.driverStandings.some((s) => s.driverId === id));
}

function characterTitles(career: CareerState, topOnly: boolean): number {
  const id = career.playerDriverId;
  const archived = career.history.filter((h) => h.championDriverId === id && (!topOnly || h.categoryId === TOP_CATEGORY_ID)).length;
  const current = career.offseason && career.offseason.championDriverId === id && (!topOnly || career.categoryId === TOP_CATEGORY_ID) ? 1 : 0;
  return archived + current;
}

function dynastyGoal(career: CareerState): Goal {
  const totals = dynastyTotals(career);
  return {
    id: 'long-dynasty',
    horizon: 'long',
    icon: 'dynasty',
    title: `Placar da dinastia: ${counted(totals.titles, 'título', 'títulos')}`,
    detail: `${counted(totals.wins, 'vitória', 'vitórias')} e ${counted(totals.podiums, 'pódio', 'pódios')} em ${counted(totals.generations, 'geração', 'gerações')}.`,
    status: 'open',
    progress: null,
  };
}

function buyGoal(career: CareerState): Goal | null {
  const owns = career.management?.position === 'owner';
  if (owns) {
    const team = managedTeam(career);
    return {
      id: 'long-buy',
      horizon: 'long',
      icon: 'buy',
      title: 'Ter a própria equipe',
      detail: `Dono da ${team?.name ?? 'equipe'}.`,
      status: 'met',
      progress: 1,
    };
  }
  const listings = buildTeamListings(career).filter((l) => l.categoryId === career.categoryId);
  const price = Math.min(foundingCost(career.categoryId), ...listings.map((l) => l.price));
  const worth = Math.max(0, netWorth(career.finance));
  return {
    id: 'long-buy',
    horizon: 'long',
    icon: 'buy',
    title: `Comprar uma equipe ${categoryShort(career)}`,
    detail: `Patrimônio de ${money(career, worth)}; a mais barata custa cerca de ${money(career, price)}.`,
    status: 'open',
    progress: clamp01(worth / Math.max(1, price)),
  };
}

const categoryShort = (career: CareerState) => categoryRef(career.categoryId, 'de', { short: true });

function driverLong(career: CareerState): Goal[] {
  const category = getCategory(career.categoryId);
  const goals: Goal[] = [];
  const top = reachedTop(career);
  goals.push({
    id: 'long-top',
    horizon: 'long',
    icon: 'top',
    title: `Chegar ${categoryRef(TOP_CATEGORY_ID, 'a')}`,
    detail: top ? 'Você chegou ao topo da escada.' : `Degrau ${category.tier} de 7: ${category.shortName}.`,
    status: top ? 'met' : 'open',
    progress: top ? 1 : category.tier / 7,
  });
  const titles = characterTitles(career, false);
  const topTitles = characterTitles(career, true);
  goals.push({
    id: 'long-title',
    horizon: 'long',
    icon: 'title',
    title: topTitles > 0 ? 'Mais um título mundial' : titles > 0 ? `Título ${categoryRef(TOP_CATEGORY_ID, 'em')}` : 'Primeiro título',
    detail:
      topTitles > 0
        ? `${counted(topTitles, 'título', 'títulos')} ${categoryRef(TOP_CATEGORY_ID, 'de')} até agora.`
        : titles > 0
          ? `${counted(titles, 'título', 'títulos')} nas categorias de base.`
          : 'Ainda sem título na carreira.',
    status: 'open',
    progress: null,
  });
  const buy = buyGoal(career);
  if (buy) goals.push(buy);
  goals.push(dynastyGoal(career));
  return goals;
}

function executiveLong(career: CareerState): Goal[] {
  const goals: Goal[] = [];
  const m = career.management;
  const team = managedTeam(career);
  if (m && team) {
    goals.push({
      id: 'long-team-title',
      horizon: 'long',
      icon: 'title',
      title: `Levar a ${team.name} ao título`,
      detail: 'O título de equipes da categoria que ela disputa.',
      status: career.milestones.some((x) => x.kind === 'teamTitle' && x.driverId === career.playerDriverId) ? 'met' : 'open',
      progress: null,
    });
  } else {
    goals.push({
      id: 'long-command',
      horizon: 'long',
      icon: 'team',
      title: 'Comandar uma equipe',
      detail: 'Um cargo de chefe de equipe, a compra de uma equipe ou a fundação da própria.',
      status: 'open',
      progress: null,
    });
  }
  const buy = buyGoal(career);
  if (buy) goals.push(buy);
  const racing = career.family.children.filter((c) => c.stage === 'racing').length;
  if (racing > 0)
    goals.push({
      id: 'long-heir',
      horizon: 'long',
      icon: 'family',
      title: 'Passar o comando a um herdeiro',
      detail: `${counted(racing, 'filho corre', 'filhos correm')}: a passagem em vida fica na tela Família.`,
      status: 'open',
      progress: null,
    });
  goals.push(dynastyGoal(career));
  return goals;
}

/** As metas da carreira nos três tempos. Cada lista tem pelo menos uma meta. */
export function careerGoals(career: CareerState): GoalBoard {
  return {
    round: roundHorizon(career),
    season: career.mode === 'driver' ? driverSeason(career) : executiveSeason(career),
    long: career.mode === 'driver' ? driverLong(career) : executiveLong(career),
  };
}
