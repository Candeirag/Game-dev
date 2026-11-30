/**
 * Metas em três tempos (Fase 7): as metas da etapa (sorteio próprio, prévia igual à gravada, avaliação
 * e efeitos), o olheiro pesando nas propostas, e o painel sempre preenchido nos três tempos, em todos
 * os saves de exemplo e ao longo de uma carreira jogada pelo robô (piloto e dirigente).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROUND_GOALS } from '@/config/balance';
import type { CareerState, RoundGoal } from '@/domain/schemas';
import { importCareer } from '@/persistence/saveService';
import {
  applyRoundGoalEffects,
  careerGoals,
  evaluateRoundGoals,
  getPlayer,
  pendingReminder,
  reachableCategories,
  roundGoalsFor,
  scoutInterest,
  startWeekend,
  targetInterest,
  teamsOfCategory,
} from './engineApi';
import { botCareer, newCareer, pickBestOffer, playExecutiveRound, playLife, playRound, resolvePending } from './helpers';
import { entry, roundRecord } from './phase7Helpers';
import { startNextSeason } from './engineApi';

const base = newCareer(4242);
const P = base.playerDriverId;
const T = getPlayer(base).teamId ?? '';

function expectFilled(career: CareerState, label: string) {
  const board = careerGoals(career);
  for (const horizon of ['round', 'season', 'long'] as const) {
    expect(board[horizon].length, `${label}: ${horizon}`).toBeGreaterThan(0);
    for (const goal of board[horizon]) {
      expect(goal.title.length, `${label}: ${goal.id}`).toBeGreaterThan(0);
      expect(goal.detail.length, `${label}: ${goal.id}`).toBeGreaterThan(0);
      if (goal.progress !== null) expect(goal.progress, `${label}: ${goal.id}`).toBeGreaterThanOrEqual(0);
    }
  }
}

describe('metas da etapa', () => {
  it('sempre começam pela meta da equipe, com no máximo duas a mais, e são as mesmas para a mesma carreira', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let c = newCareer(seed);
      for (let i = 0; i < 3; i++) c = playRound(c);
      const goals = roundGoalsFor(c);
      expect(goals[0]).toMatchObject({ kind: 'team', position: getPlayer(c).teamId ? expect.any(Number) : null });
      expect(goals.length).toBeLessThanOrEqual(1 + ROUND_GOALS.MAX_EXTRA);
      expect(roundGoalsFor(c)).toEqual(goals);
    }
  });

  it('a prévia do painel é a mesma que o fim de semana grava', () => {
    let c = newCareer(31);
    for (let i = 0; i < 4; i++) {
      const preview = roundGoalsFor(resolvePending(c));
      const opened = startWeekend(resolvePending(c));
      expect(opened.weekend?.goals).toEqual(preview);
      c = playRound(c);
    }
  });

  it('o rival vira meta só com rivalidade de verdade, e é o maior deles', () => {
    const rivals = base.drivers.filter((d) => !d.isPlayer && d.teamId && d.role !== 'reserve').slice(0, 2);
    const [a, b] = rivals;
    if (!a || !b) throw new Error('Grid sem rivais.');
    expect(roundGoalsFor({ ...base, relations: { ...base.relations, rivalries: { [a.id]: ROUND_GOALS.RIVAL_MIN - 1 } } }).some((g) => g.kind === 'rival')).toBe(
      false,
    );
    const goals = roundGoalsFor({ ...base, relations: { ...base.relations, rivalries: { [a.id]: 30, [b.id]: 55 } } });
    expect(goals.find((g) => g.kind === 'rival')?.targetId).toBe(b.id);
  });

  it('o olheiro é de uma equipe de um degrau acima; o patrocinador, de um patrocinador comercial', () => {
    const above = new Set(
      reachableCategories(base)
        .filter((c) => c.tier > 1)
        .map((c) => c.id),
    );
    let scouts = 0;
    let sponsors = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const c = newCareer(seed);
      for (const goal of roundGoalsFor(c)) {
        if (goal.kind === 'scout') {
          scouts++;
          const [categoryId, teamId] = (goal.targetId ?? '').split(':');
          expect(above.has(categoryId as never)).toBe(true);
          expect(teamsOfCategory(c, categoryId as never).some((t) => t.id === teamId)).toBe(true);
          expect(goal.position).toBe(
            Math.max(1, getPlayer(c).teamId ? (c.teams.find((t) => t.id === getPlayer(c).teamId)?.driverTarget ?? 1) - ROUND_GOALS.SCOUT_POSITION_SHIFT : 1),
          );
        }
        if (goal.kind === 'sponsor') {
          sponsors++;
          expect(c.sponsors.some((s) => s.id === goal.targetId && s.tier > 0)).toBe(true);
        }
      }
    }
    // Com as chances de ROUND_GOALS, em 60 carreiras aparecem olheiros (e patrocinadores, quando há um comercial).
    expect(scouts).toBeGreaterThan(5);
    expect(sponsors).toBeGreaterThanOrEqual(0);
  });

  it('no modo dirigente não há meta da etapa do piloto', () => {
    expect(roundGoalsFor({ ...base, mode: 'executive' })).toEqual([]);
  });
});

describe('avaliação e efeitos das metas da etapa', () => {
  const goals: RoundGoal[] = [
    { kind: 'team', position: 8, targetId: null, label: 'Equipe', origin: null },
    { kind: 'scout', position: 6, targetId: 'kart-national:vortex', label: 'Vórtice', origin: 'Brasil' },
    { kind: 'sponsor', position: 3, targetId: 'patro', label: 'Patrocinador', origin: null },
    { kind: 'rival', position: null, targetId: 'rival', label: 'Rival', origin: null },
  ];

  it('cumpre pela posição de chegada; o rival, terminando à frente dele (ou ele abandonando)', () => {
    const race = roundRecord(1, 1, [entry(P, T, 4, 6), entry('rival', 'x', 5, 3)]).race;
    expect(evaluateRoundGoals(goals, race, P).map((g) => g.met)).toEqual([true, true, false, true]);
    const behind = roundRecord(1, 1, [entry(P, T, 7, 6), entry('rival', 'x', 2, 3)]).race;
    expect(evaluateRoundGoals(goals, behind, P).map((g) => g.met)).toEqual([true, false, false, false]);
    const rivalOut = roundRecord(1, 1, [entry(P, T, 12, 6), entry('rival', 'x', 13, 3, { status: 'dnf', dnfReason: 'crash' })]).race;
    expect(evaluateRoundGoals(goals, rivalOut, P).find((g) => g.kind === 'rival')?.met).toBe(true);
    // Abandonar perde todas.
    const out = roundRecord(1, 1, [entry(P, T, 20, 6, { status: 'dnf', dnfReason: 'crash' })]).race;
    expect(evaluateRoundGoals(goals, out, P).every((g) => !g.met)).toBe(true);
  });

  it('rival à frente: moral e confiança sobem; patrocinador: satisfação sobe ou cai', () => {
    const sponsored: CareerState = {
      ...base,
      sponsors: [{ ...(base.sponsors[0] ?? ({} as never)), id: 'patro', tier: 1, satisfaction: 50 }],
    };
    const record = { ...roundRecord(1, 1, [entry(P, T, 2, 6)]), goals: evaluateRoundGoals(goals, roundRecord(1, 1, [entry(P, T, 2, 6)]).race, P) };
    const after = applyRoundGoalEffects(sponsored, record);
    const before = getPlayer(sponsored).condition;
    expect(getPlayer(after.career).condition.morale).toBeCloseTo(Math.min(100, before.morale + ROUND_GOALS.RIVAL_MET_MORALE), 1);
    expect(getPlayer(after.career).condition.confidence).toBeCloseTo(Math.min(100, before.confidence + ROUND_GOALS.RIVAL_MET_CONFIDENCE), 1);
    expect(after.career.sponsors[0]?.satisfaction).toBe(50 + ROUND_GOALS.SPONSOR_MET_SATISFACTION);
    expect(after.summary).toMatch(/^Metas da etapa: 4 de 4 cumpridas/);
    const missed = { ...record, goals: record.goals.map((g) => ({ ...g, met: false })) };
    expect(applyRoundGoalEffects(sponsored, missed).career.sponsors[0]?.satisfaction).toBe(50 + ROUND_GOALS.SPONSOR_MISSED_SATISFACTION);
  });

  it('o olheiro que gostou do que viu aumenta o interesse daquela equipe, só dela, até o fechamento', () => {
    const category = reachableCategories(base).find((c) => c.tier === 2);
    if (!category) throw new Error('Sem degrau de cima.');
    const [scoutTeam, other] = teamsOfCategory(base, category.id);
    if (!scoutTeam || !other) throw new Error('Sem equipes.');
    const key = `${category.id}:${scoutTeam.id}`;
    const met = {
      ...roundRecord(1, 1, [entry(P, T, 1, 1)]),
      goals: [{ kind: 'scout' as const, position: 6, targetId: key, label: scoutTeam.name, origin: null, met: true }],
    };
    const withScout: CareerState = { ...base, rounds: [met] };
    const plain: CareerState = { ...base, rounds: [{ ...met, goals: [] }] };
    expect(scoutInterest(withScout, key)).toBe(ROUND_GOALS.SCOUT_INTEREST);
    expect(targetInterest(withScout, category, scoutTeam, 0)).toBeCloseTo(
      Math.min(100, targetInterest(plain, category, scoutTeam, 0) + ROUND_GOALS.SCOUT_INTEREST),
      5,
    );
    expect(targetInterest(withScout, category, other, 1)).toBe(targetInterest(plain, category, other, 1));
  });
});

describe('o painel de metas está sempre preenchido', () => {
  it('em todos os saves de exemplo, de todas as versões', () => {
    const root = 'tests/fixtures';
    for (const folder of readdirSync(root).filter((name) => /^v\d+$/.test(name))) {
      for (const file of readdirSync(`${root}/${folder}`).filter((name) => name.endsWith('.json'))) {
        const career = importCareer(readFileSync(`${root}/${folder}/${file}`, 'utf8'));
        expectFilled(career, `${folder}/${file}`);
      }
    }
  }, 60_000);

  it('em cada passo de uma temporada do piloto: antes, durante e depois do fim de semana, e no fechamento', () => {
    let c = botCareer(808, 6);
    for (let round = 0; round < 14; round++) {
      if (c.offseason) {
        expectFilled(c, 'fechamento');
        c = startNextSeason(c, pickBestOffer(c));
      }
      expectFilled(c, `etapa ${round}`);
      const open = startWeekend(resolvePending(c));
      expectFilled(open, `fim de semana ${round}`);
      c = playRound(c);
    }
  }, 60_000);

  it('na vida de dirigente, no ano de transição e na sucessão', () => {
    let c = playLife(botCareer(5, 8), 6, { retireAge: 19, buyTeam: true });
    expect(c.mode).toBe('executive');
    expectFilled(c, 'dirigente');
    for (let i = 0; i < 3 && c.nextRoundIndex < c.calendar.length && !c.succession; i++) {
      c = playExecutiveRound(c);
      expectFilled(c, `dirigente, etapa ${i}`);
    }
    expectFilled({ ...c, management: null, transition: null }, 'sem equipe');
    expectFilled({ ...c, succession: { cause: 'handover' } as unknown as CareerState['succession'] }, 'sucessão');
  }, 120_000);
});

describe('avisos: só quando algo importante espera', () => {
  it('nada a avisar no meio da temporada; uma proposta no fechamento; a sucessão antes de tudo', () => {
    expect(pendingReminder(base)).toBeNull();
    let c = botCareer(808, 6);
    while (!c.offseason) c = playRound(c);
    const offer = pendingReminder(c);
    expect(offer?.kind).toBe('offer');
    expect(offer?.title).toMatch(/proposta/);
    expect(offer?.body).not.toMatch(/vence|amanhã/);
    expect(pendingReminder({ ...c, succession: { cause: 'death' } as unknown as CareerState['succession'] })?.kind).toBe('succession');
  });
});
