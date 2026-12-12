/**
 * Campeonato fechado não muda (Fase 8, pendência 14).
 *
 * `closeSeason` roda logo depois da última etapa e registra a posição final, os pontos, o campeão,
 * os prêmios e as propostas. Os cartões da última etapa só são respondidos depois disso: até a
 * Fase 7, uma vistoria que tirasse os pontos da etapa mudava a tabela arquivada sem mudar o que já
 * estava registrado (visto pelo simulador: 3º lugar registrado e 4º na tabela final).
 *
 * Duas regras fecham a porta: a vistoria que pode tirar pontos não sai na última etapa, e um ajuste
 * de pontos que chegue com o ano já fechado (cartão de save antigo) não vale.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CareerState, PendingEvent, RoundRecord } from '@/domain/schemas';
import { STORY_CHAINS } from '@/data/events';
import { applyEffects } from '@/engine/events/effects';
import { resolveEvent } from '@/engine/events/engine';
import { describeEffects } from '@/engine/story/outcome';
import { addRoundStoryEvents, storyCardFor } from '@/engine/story/select';
import { importCareer } from '@/persistence/saveService';
import { createSimCareer } from '../sim/run';
import { archiveSeason, driverStandings, getPlayer, startNextSeason } from './engineApi';
import { botOffseason, botTraining, newCareer, pickBestOffer, playRound, playSeason, resolvePending } from './helpers';

const LONG = 120_000;

/** A etapa com o jogador nos pontos (o cartão da vistoria só reage a uma corrida pontuada). */
function scoring(career: CareerState, record: RoundRecord, round: number, points = 12): RoundRecord {
  const entries = record.race.entries.map((e) =>
    e.driverId === career.playerDriverId ? { ...e, status: 'finished' as const, dnfReason: undefined, position: 4, points } : e,
  );
  return { ...record, round, race: { ...record.race, entries } };
}

/** Um cartão antigo, de um save gravado com o ano já fechado: o desfecho tira os pontos da última etapa. */
function inspectionCard(career: CareerState, points: number): PendingEvent {
  const round = career.calendar.length;
  return {
    id: `s${career.season}-r${round}-vistoria-pos-corrida-pontos`,
    definitionId: 'story:vistoria-pos-corrida-pontos',
    category: 'track',
    season: career.season,
    round,
    title: 'Seu carro foi lacrado para vistoria',
    body: 'Os fiscais lacram o seu carro para a vistoria técnica.',
    storyKey: 'vistoria-pos-corrida-pontos#0',
    choices: [
      {
        id: 'acompanhar',
        label: 'Acompanhar a vistoria ao lado do fiscal',
        description: '',
        outcomes: [
          {
            probability: 1,
            text: 'Uma peça passa do limite por um fio. Os pontos vão embora.',
            effects: [
              { type: 'pointsAdjustment', driverId: career.playerDriverId, points: -points, reason: `Irregularidade técnica na etapa ${round}` },
              { type: 'stat', stat: 'morale', value: -3 },
            ],
          },
        ],
      },
      { id: 'contestar', label: 'Contestar a medição', description: '', outcomes: [{ probability: 1, text: 'O recurso é negado.', effects: [] }] },
    ],
  };
}

describe('a vistoria que tira pontos não sai na última etapa', () => {
  const base = resolvePending(playRound(newCareer(7)));
  const record = base.rounds[base.rounds.length - 1]!;
  const last = base.calendar.length;

  it('o cartão avulso sai no meio do campeonato e não sai depois da última corrida', () => {
    const middle = storyCardFor(base, scoring(base, record, 3), 3, 'vistoria-pos-corrida-pontos');
    expect(middle).not.toBeNull();
    expect(middle!.choices.some((c) => c.outcomes.some((o) => o.effects.some((e) => e.type === 'pointsAdjustment')))).toBe(true);
    expect(storyCardFor(base, scoring(base, record, last - 1), last - 1, 'vistoria-pos-corrida-pontos')).not.toBeNull();
    expect(storyCardFor(base, scoring(base, record, last), last, 'vistoria-pos-corrida-pontos')).toBeNull();
  });

  it('o passo de cadeia com vistoria espera a temporada seguinte em vez de sair na última etapa', () => {
    // A cadeia da peça fora da medida só começa nos monopostos: um save de Fórmula Elite no meio do ano.
    const formula = importCareer(readFileSync('tests/fixtures/v2/formula-mid-season.json', 'utf8'));
    const raced = formula.rounds[formula.rounds.length - 1]!;
    const end = formula.calendar.length;
    const chain = STORY_CHAINS.find((c) => c.id === 'peca-fora-da-medida')!;
    const key = `chain:${chain.id}:vistoria-da-peca`;
    // O boato (primeiro passo), respondido, agenda a vistoria.
    const rumor = storyCardFor(formula, scoring(formula, raced, end - 3), end - 3, `chain:${chain.id}:${chain.start}`);
    expect(rumor).not.toBeNull();
    const told = resolveEvent({ ...formula, pendingEvents: [rumor!] }, rumor!.id, rumor!.choices[0]!.id).career;
    expect(told.story.chains.find((c) => c.id === chain.id)?.next).toBe('vistoria-da-peca');
    // Com o prazo vencido, ela sai depois de uma corrida pontuada, menos depois da última.
    expect(storyCardFor(told, scoring(told, raced, end - 1), end - 1, key)).not.toBeNull();
    expect(storyCardFor(told, scoring(told, raced, end), end, key)).toBeNull();
    const closing = addRoundStoryEvents({ ...told, pendingEvents: [] }, scoring(told, raced, end), end);
    expect(closing.pendingEvents.map((e) => e.definitionId)).not.toContain(`story:${chain.id}:vistoria-da-peca`);
    expect(closing.story.chains.find((c) => c.id === chain.id)).toMatchObject({ status: 'active', next: 'vistoria-da-peca' });
    // Na temporada seguinte, o passo vencido entra primeiro, depois da primeira corrida pontuada.
    const nextYear: CareerState = { ...closing, season: closing.season + 1, pendingEvents: [] };
    const second = addRoundStoryEvents(nextYear, scoring(nextYear, raced, 2), 2);
    expect(second.pendingEvents.map((e) => e.definitionId)).toContain(`story:${chain.id}:vistoria-da-peca`);
  });

  it('nenhum cartão gerado depois da última etapa mexe nos pontos do campeonato', () => {
    // Todas as sementes: o sorteio da última etapa nunca traz um efeito de pontos, mesmo com o
    // jogador nos pontos e a vistoria ainda não vista.
    for (let seed = 1; seed <= 40; seed++) {
      const career = { ...base, seed, pendingEvents: [] };
      const after = addRoundStoryEvents(career, scoring(career, record, last), last);
      const effects = after.pendingEvents.flatMap((e) => e.choices.flatMap((c) => c.outcomes.flatMap((o) => o.effects)));
      expect(
        effects.filter((e) => e.type === 'pointsAdjustment'),
        `semente ${seed}`,
      ).toEqual([]);
    }
  });
});

describe('ajuste de pontos com o ano já fechado', () => {
  /** Primeira temporada jogada até o fechamento, com as decisões da última etapa respondidas. */
  const closed = resolvePending(playSeason(botTraining(newCareer(11))));

  it('o cenário: o fechamento já registrou a posição e os pontos', () => {
    expect(closed.offseason).not.toBeNull();
    const me = driverStandings(closed).find((s) => s.driverId === closed.playerDriverId)!;
    expect(me.position).toBe(closed.offseason!.playerPosition);
    expect(me.points).toBe(closed.offseason!.playerPoints);
    expect(me.points).toBeGreaterThan(0);
  });

  it('não muda a tabela nem o que foi registrado, e a tela não mostra pontos perdidos', () => {
    const points = closed.offseason!.playerPoints;
    const card = inspectionCard(closed, points);
    const before: CareerState = { ...closed, pendingEvents: [card] };
    const result = resolveEvent(before, card.id, 'acompanhar');
    const after = result.career;
    // A classificação é a do fechamento: nenhum ajuste entrou.
    expect(after.adjustments).toEqual(closed.adjustments);
    const me = driverStandings(after).find((s) => s.driverId === after.playerDriverId)!;
    expect(me.points).toBe(points);
    expect(me.position).toBe(closed.offseason!.playerPosition);
    // O resto do desfecho vale (a moral cai), e a tela lista só o que mudou de fato.
    expect(getPlayer(after).condition.morale).toBeLessThan(getPlayer(before).condition.morale);
    const views = describeEffects(before, after, result.effects);
    expect(views.some((v) => v.kind === 'points')).toBe(false);
    expect(views.some((v) => v.kind === 'stat' && v.stat === 'morale')).toBe(true);
    // O jogador fica sabendo por que os pontos não saíram.
    expect(result.outcome).toMatch(/campeonato já estava encerrado/);
    expect(after.inbox[0]?.body).toContain(result.outcome);
  });

  it('o arquivo da temporada sai de acordo: posição e pontos registrados são os da tabela final', () => {
    const card = inspectionCard(closed, closed.offseason!.playerPoints);
    const after = resolveEvent({ ...closed, pendingEvents: [card] }, card.id, 'acompanhar').career;
    const summary = archiveSeason(after);
    const row = summary.driverStandings.find((s) => s.driverId === after.playerDriverId)!;
    expect(row.position).toBe(summary.playerPosition);
    expect(row.points).toBe(summary.playerPoints);
    expect(summary.driverStandings[0]?.driverId).toBe(summary.championDriverId);
    const next = startNextSeason(after, pickBestOffer(after));
    const archived = next.history[next.history.length - 1]!;
    expect(archived.driverStandings.find((s) => s.driverId === next.playerDriverId)?.position).toBe(archived.playerPosition);
  });

  it('no meio do campeonato o ajuste de pontos continua valendo', () => {
    const mid = resolvePending(playRound(newCareer(11)));
    expect(mid.offseason).toBeNull();
    const after = applyEffects(mid, [{ type: 'pointsAdjustment', driverId: mid.playerDriverId, points: -5, reason: 'teste' }], 1);
    expect(after.adjustments).toHaveLength(mid.adjustments.length + 1);
    const views = describeEffects(mid, after, [{ type: 'pointsAdjustment', driverId: mid.playerDriverId, points: -5, reason: 'teste' }]);
    expect(views).toContainEqual({ kind: 'points', value: -5 });
  });
});

describe('carreiras do robô: o registrado no fechamento bate com a tabela final', () => {
  /**
   * As sementes e as temporadas em que o simulador viu o defeito antes da correção (robô padrão):
   * semente 50, 4ª temporada (6º registrado, 8º na tabela), e semente 36, 8ª temporada (3º
   * registrado, 4º na tabela). Cada fechamento da carreira é conferido.
   */
  it.each([
    [50, 4],
    [36, 8],
  ])(
    'semente %i, até a temporada %i',
    (seed, seasons) => {
      let c = createSimCareer(seed, 0);
      for (let season = 1; season <= seasons; season++) {
        c = botTraining(c);
        while (c.nextRoundIndex < c.calendar.length && !c.succession) c = playRound(c, { eventChoice: 0 });
        if (!c.offseason || c.succession) break;
        const adjustments = c.adjustments;
        c = resolvePending(c, 0);
        const label = `semente ${seed}, temporada ${season}`;
        expect(c.adjustments, label).toEqual(adjustments);
        const table = driverStandings(c);
        const me = table.find((s) => s.driverId === c.playerDriverId)!;
        expect(me.position, label).toBe(c.offseason!.playerPosition);
        expect(me.points, label).toBe(c.offseason!.playerPoints);
        expect(table[0]?.driverId, label).toBe(c.offseason!.championDriverId);
        const next = botOffseason(c);
        c = startNextSeason(next.career, next.offerId);
        const archived = c.history[c.history.length - 1]!;
        const row = archived.driverStandings.find((s) => s.driverId === c.playerDriverId)!;
        expect(row.position, label).toBe(archived.playerPosition);
        expect(row.points, label).toBe(archived.playerPoints);
      }
    },
    LONG,
  );
});

it('a vistoria barrada na última etapa não entra na memória: pode sair no ano seguinte', () => {
  const base = resolvePending(playRound(newCareer(7)));
  const record = base.rounds[base.rounds.length - 1]!;
  const last = base.calendar.length;
  const after = addRoundStoryEvents({ ...base, pendingEvents: [] }, scoring(base, record, last), last);
  expect(after.story.seen.some((s) => s.key.startsWith('vistoria-pos-corrida-pontos#'))).toBe(false);
  const nextYear: CareerState = { ...after, season: after.season + 1, pendingEvents: [] };
  expect(storyCardFor(nextYear, scoring(nextYear, record, 2), 2, 'vistoria-pos-corrida-pontos')).not.toBeNull();
});
