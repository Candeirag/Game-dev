/**
 * Metas da etapa (Fase 7 da grande atualização).
 *
 * Toda etapa em que o jogador corre tem a meta da equipe (terminar até a posição que a equipe espera)
 * e, conforme a situação, até `ROUND_GOALS.MAX_EXTRA` metas a mais, nesta ordem de preferência:
 *
 * - **rival**: terminar à frente do piloto com quem a rivalidade é maior (a partir de `RIVAL_MIN`);
 * - **olheiro**: uma equipe do degrau de cima do caminho principal manda alguém assistir (chance
 *   `SCOUT_CHANCE`) e quer ver o piloto `SCOUT_POSITION_SHIFT` posições acima da meta da equipe;
 * - **patrocinador**: um patrocinador comercial pede pódio ou pontos (chance `SPONSOR_CHANCE`).
 *
 * As metas são sorteadas quando o fim de semana abre (`startWeekend`) e ficam gravadas nele; antes
 * disso, o painel mostra a prévia com a mesma conta (`roundGoalsFor`), que só lê o estado. O sorteio
 * tem nome próprio (`round-goals`) e consome sempre os mesmos números, então não mexe na sorte de
 * nada que já existia. Depois da corrida, `evaluateRoundGoals` diz o que foi cumprido (fica no
 * registro da etapa) e `applyRoundGoalEffects` aplica os efeitos, pequenos de propósito.
 */
import { ROUND_GOALS } from '@/config/balance';
import type { CareerState, RaceResult, RoundGoal, RoundGoalResult, RoundRecord } from '@/domain/schemas';
import { compareText, joinList } from '@/domain/text';
import { getCategory } from '@/data/categories';
import { CATEGORY_HUB, getHub } from '@/data/hubs';
import { createRng, hashSeed } from '../rng';
import { rankTeams } from '../world/generation';
import { isUnavailable } from '../career/condition';
import { reachableCategories, teamsOfCategory } from '../career/market';
import { fullName, getPlayer, getTeam, teamKey } from '../career/selectors';
import { commercialSponsors } from '../career/sponsors';

const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;

/** A posição que o patrocinador pede: pódio para quem corre na frente; senão, os pontos (ou a meta da equipe, se for mais exigente). */
function sponsorPosition(teamTarget: number, pointsPositions: number): number {
  if (teamTarget <= ROUND_GOALS.SPONSOR_PODIUM_UP_TO_TARGET) return 3;
  return Math.max(1, Math.min(teamTarget, pointsPositions));
}

/** O rival que vira meta: a maior rivalidade (a partir do mínimo) com um titular que vai correr. */
function rivalGoal(career: CareerState): RoundGoal | null {
  const candidates = Object.entries(career.relations.rivalries)
    .filter(([, value]) => value >= ROUND_GOALS.RIVAL_MIN)
    .map(([id, value]) => ({ driver: career.drivers.find((d) => d.id === id), value }))
    .filter((c) => c.driver && !c.driver.isPlayer && c.driver.teamId !== null && c.driver.role !== 'reserve' && !isUnavailable(c.driver))
    .sort((a, b) => b.value - a.value || compareText(a.driver?.id ?? '', b.driver?.id ?? ''));
  const rival = candidates[0]?.driver;
  return rival ? { kind: 'rival', position: null, targetId: rival.id, label: fullName(rival), origin: null } : null;
}

/**
 * As metas da próxima etapa do piloto do jogador (vazio no modo dirigente). Só lê o estado: a mesma
 * carreira dá sempre as mesmas metas, e é o que `startWeekend` grava no fim de semana.
 */
export function roundGoalsFor(career: CareerState): RoundGoal[] {
  if (career.mode !== 'driver') return [];
  const event = career.calendar[career.nextRoundIndex];
  if (!event) return [];
  const player = getPlayer(career);
  if (!player.teamId) return [];
  const team = getTeam(career, player.teamId);
  const category = getCategory(career.categoryId);
  const goals: RoundGoal[] = [{ kind: 'team', position: team.driverTarget, targetId: null, label: team.name, origin: null }];

  // Os sorteios saem sempre na mesma ordem e na mesma quantidade, haja ou não olheiro e patrocinador.
  const rng = createRng(hashSeed(career.seed, career.season, event.round, 'round-goals'));
  const scoutRoll = rng.next();
  const scoutTeamPick = rng.next();
  const sponsorRoll = rng.next();
  const sponsorPick = rng.next();

  const extras: RoundGoal[] = [];
  const rival = rivalGoal(career);
  if (rival) extras.push(rival);

  // O olheiro vem do degrau de cima do caminho principal: o mais alto ao alcance (do Brasileiro, a
  // Fórmula Júnior, pelo atalho; o kart internacional, na Itália, é o caminho alternativo).
  const scoutCategory = reachableCategories(career)
    .filter((c) => c.tier > category.tier)
    .sort((a, b) => b.tier - a.tier)[0];
  if (scoutCategory && scoutRoll < ROUND_GOALS.SCOUT_CHANCE) {
    const teams = rankTeams(teamsOfCategory(career, scoutCategory.id));
    const scoutTeam = teams[Math.floor(scoutTeamPick * teams.length)];
    if (scoutTeam)
      extras.push({
        kind: 'scout',
        position: Math.max(1, team.driverTarget - ROUND_GOALS.SCOUT_POSITION_SHIFT),
        targetId: teamKey(scoutCategory.id, scoutTeam.id),
        label: scoutTeam.name,
        origin: getHub(CATEGORY_HUB[scoutCategory.id]).country,
      });
  }

  const sponsors = commercialSponsors(career.sponsors);
  if (sponsors.length > 0 && sponsorRoll < ROUND_GOALS.SPONSOR_CHANCE) {
    const sponsor = sponsors[Math.floor(sponsorPick * sponsors.length)] ?? sponsors[0];
    if (sponsor)
      extras.push({
        kind: 'sponsor',
        position: sponsorPosition(team.driverTarget, category.points.length),
        targetId: sponsor.id,
        label: sponsor.name,
        origin: null,
      });
  }
  return [...goals, ...extras.slice(0, ROUND_GOALS.MAX_EXTRA)];
}

/** O que foi cumprido, pela corrida do jogador. Sem resultado do jogador (não correu), nada foi cumprido. */
export function evaluateRoundGoals(goals: readonly RoundGoal[], race: RaceResult, playerId: string): RoundGoalResult[] {
  const entry = race.entries.find((e) => e.driverId === playerId);
  return goals.map((goal) => {
    if (entry?.status !== 'finished') return { ...goal, met: false };
    if (goal.kind === 'rival') {
      const rival = race.entries.find((e) => e.driverId === goal.targetId);
      return { ...goal, met: rival?.status !== 'finished' || entry.position < rival.position };
    }
    return { ...goal, met: goal.position !== null && entry.position <= goal.position };
  });
}

/** Lugar pedido, em palavras: "vencer", "terminar no pódio", "terminar até o 6º lugar". */
export function goalPositionText(position: number): string {
  if (position <= 1) return 'vencer';
  if (position === 3) return 'terminar no pódio';
  return `terminar até o ${position}º lugar`;
}

/** Título curto de uma meta da etapa, para o painel e as mensagens. */
export function roundGoalTitle(goal: RoundGoal): string {
  switch (goal.kind) {
    case 'team':
      return goal.position !== null && goal.position <= 1 ? 'A equipe quer a vitória' : `A equipe quer você entre os ${goal.position} primeiros`;
    case 'scout':
      return `Um olheiro da ${goal.label}${goal.origin ? ` (${goal.origin})` : ''} está assistindo`;
    case 'sponsor':
      if (goal.position === 3) return `${goal.label} quer pódio`;
      return goal.position !== null && goal.position <= 1 ? `${goal.label} quer a vitória` : `${goal.label} quer você entre os ${goal.position} primeiros`;
    case 'rival':
      return `Vença o seu rival: ${goal.label}`;
  }
}

/** O que a meta pede e o que ela vale, em uma frase. */
export function roundGoalDetail(goal: RoundGoal): string {
  const ask = goal.position !== null ? goalPositionText(goal.position) : '';
  switch (goal.kind) {
    case 'team':
      return `Meta da equipe para a corrida: ${ask}. A confiança dela segue o resultado.`;
    case 'scout':
      return `Para impressionar: ${ask}. Cumprida, o interesse da equipe por você sobe.`;
    case 'sponsor':
      return `Pedido para esta etapa: ${ask}. Cumprida, a satisfação sobe; perdida, cai um pouco.`;
    case 'rival':
      return `Terminar à frente de ${goal.label}. Cumprida, a moral e a confiança sobem; perdida, a moral cai.`;
  }
}

/**
 * Efeitos das metas da etapa já avaliadas (`record.goals`): moral e confiança pelo rival, satisfação
 * do patrocinador e interesse da equipe do olheiro. Chamado depois da atualização do mercado, para o
 * olheiro somar inteiro nesta etapa. Devolve a carreira e a linha da mensagem (null sem metas extras).
 */
export function applyRoundGoalEffects(career: CareerState, record: RoundRecord): { career: CareerState; summary: string | null } {
  const extras = record.goals.filter((g) => g.kind !== 'team');
  if (record.goals.length === 0) return { career, summary: null };
  let next = career;
  const lines: string[] = [];
  for (const goal of record.goals) {
    if (goal.kind === 'team') {
      lines.push(`meta da equipe ${goal.met ? 'cumprida' : 'não cumprida'}`);
    } else if (goal.kind === 'rival') {
      const morale = goal.met ? ROUND_GOALS.RIVAL_MET_MORALE : ROUND_GOALS.RIVAL_MISSED_MORALE;
      const confidence = goal.met ? ROUND_GOALS.RIVAL_MET_CONFIDENCE : 0;
      next = {
        ...next,
        drivers: next.drivers.map((d) =>
          d.isPlayer
            ? { ...d, condition: { ...d.condition, morale: clamp(d.condition.morale + morale), confidence: clamp(d.condition.confidence + confidence) } }
            : d,
        ),
      };
      lines.push(goal.met ? `à frente de ${goal.label} (moral e confiança em alta)` : `atrás de ${goal.label} (a moral sentiu)`);
    } else if (goal.kind === 'sponsor') {
      const delta = goal.met ? ROUND_GOALS.SPONSOR_MET_SATISFACTION : ROUND_GOALS.SPONSOR_MISSED_SATISFACTION;
      next = { ...next, sponsors: next.sponsors.map((s) => (s.id === goal.targetId ? { ...s, satisfaction: clamp(s.satisfaction + delta) } : s)) };
      lines.push(goal.met ? `${goal.label} satisfeito com o resultado` : `${goal.label} esperava mais`);
    } else if (goal.kind === 'scout') {
      // O interesse da equipe do olheiro já subiu na conta do mercado (`scoutInterest`), até o fechamento.
      lines.push(goal.met ? `o olheiro da ${goal.label} gostou do que viu` : `o olheiro da ${goal.label} foi embora sem anotar o seu nome`);
    }
  }
  const met = record.goals.filter((g) => g.met).length;
  const summary = extras.length === 0 && lines.length === 1 ? null : `Metas da etapa: ${met} de ${record.goals.length} cumpridas (${joinList(lines)}).`;
  return { career: next, summary };
}
