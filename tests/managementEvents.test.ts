/**
 * Eventos de gestão do modo dirigente (Fase 8, pendência 17): cada tipo tem variantes de texto
 * inteiro, e cada variante sai no máximo uma vez por personagem, pela mesma memória dos cartões da
 * Fase 5 (`career.story.seen`). Acabadas as variantes de um tipo, ele deixa de aparecer.
 *
 * Até a Fase 7 cada tipo tinha um texto só: da segunda temporada em diante, o dirigente relia os
 * mesmos seis eventos todo ano.
 */
import { describe, expect, it } from 'vitest';
import { MANAGEMENT_EVENTS } from '@/config/balance';
import type { CareerState, PendingEvent } from '@/domain/schemas';
import { MANAGEMENT_EVENT_TEXTS, MANAGEMENT_EVENT_TYPES, type ManagementEventType } from '@/data/managementEvents';
import { managementRoundEvent } from '@/engine/management/events';
import { markSeen, storyOf } from '@/engine/story/memory';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { exportCareer, importCareer } from '@/persistence/saveService';
import * as engine from './engineApi';
import { NOW, botExecutiveOffseason, newCareer, playExecutiveRound, playSeason, resolvePending } from './helpers';

const LONG = 120_000;

const isManagement = (e: PendingEvent) => e.definitionId.startsWith('management-');
/** Os textos que o jogador lê num evento: título, corpo, rótulos, descrições e desfechos. */
const textsOf = (e: PendingEvent) => [e.title, e.body, ...e.choices.flatMap((c) => [c.label, c.description, ...c.outcomes.map((o) => o.text)])];

/** O dono de uma equipe do kart brasileiro, no começo do primeiro ano dele. */
function owner(seed = 77): CareerState {
  const rich = { ...resolvePending(playSeason(newCareer(seed))), reputation: 60 };
  const retired = engine.retireFromDriving({ ...rich, finance: { ...rich.finance, cash: 400_000_000 } });
  const listing = retired.executiveOffseason!.listings.find((l) => l.categoryId === 'kart-national' && l.rank === 8)!;
  return engine.startExecutiveSeason(retired, { kind: 'buy', listingId: listing.id });
}

/** Joga temporadas como dirigente e devolve a carreira, as temporadas completas e os eventos de gestão que apareceram, na ordem. */
function playSeasons(career: CareerState, seasons: number): { career: CareerState; played: number; events: PendingEvent[] } {
  const events: PendingEvent[] = [];
  const seen = new Set<string>();
  let played = 0;
  const collect = (c: CareerState) => {
    for (const e of c.pendingEvents) {
      if (!isManagement(e) || seen.has(e.id)) continue;
      seen.add(e.id);
      events.push(e);
    }
  };
  let c = career;
  for (let s = 0; s < seasons && c.management && !c.succession; s++) {
    while (c.nextRoundIndex < c.calendar.length && !c.succession) {
      c = playExecutiveRound(c);
      collect(c);
    }
    if (c.succession) break;
    played++;
    c = botExecutiveOffseason(c);
  }
  return { career: c, played, events };
}

describe('nenhum texto de evento de gestão se repete para o mesmo dirigente', () => {
  it(
    'doze temporadas como dono: títulos, corpos, rótulos, descrições e desfechos, todos diferentes',
    () => {
      // Antes da correção, a mesma carreira relia os mesmos textos todo ano (dezenas de repetições).
      const { career, played, events } = playSeasons(owner(31), 12);
      expect(played).toBe(12);
      expect(events.length).toBeGreaterThan(20);
      // Nenhum tipo passa do número de variantes que tem.
      for (const type of MANAGEMENT_EVENT_TYPES)
        expect(events.filter((e) => e.definitionId === `management-${type}`).length, type).toBeLessThanOrEqual(MANAGEMENT_EVENT_TEXTS[type].length);
      const all = events.flatMap(textsOf);
      const repeated = [...new Set(all.filter((text, i) => all.indexOf(text) !== i))];
      expect(repeated).toEqual([]);
      // Cada evento tem a chave da variante, e ela está na memória do personagem.
      const keys = events.map((e) => e.storyKey);
      expect(keys.every((k) => k !== undefined)).toBe(true);
      expect(new Set(keys).size).toBe(keys.length);
      const memory = new Set(storyOf(career).seen.map((s) => s.key));
      for (const key of keys) expect(memory.has(key!), key).toBe(true);
      expect(validateCareerIntegrity(career)).toEqual([]);
      // A memória vai e volta do save.
      expect(importCareer(exportCareer(career, NOW)).story).toEqual(career.story);
    },
    LONG,
  );

  it(
    'cada tipo continua no máximo uma vez por temporada',
    () => {
      const { events } = playSeasons(owner(5), 6);
      const perSeason = new Map<string, number>();
      for (const e of events) perSeason.set(`${e.season}:${e.definitionId}`, (perSeason.get(`${e.season}:${e.definitionId}`) ?? 0) + 1);
      expect([...perSeason.values()].every((n) => n === 1)).toBe(true);
    },
    LONG,
  );
});

describe('variantes e memória', () => {
  /** A primeira etapa da temporada em que sai um evento do tipo pedido (o sorteio depende da etapa). */
  function eventOf(career: CareerState, type: ManagementEventType): { career: CareerState; event: PendingEvent } {
    let c = career;
    for (let guard = 0; guard < 400 && c.management; guard++) {
      if (c.nextRoundIndex >= c.calendar.length) c = botExecutiveOffseason(c);
      c = playExecutiveRound(c);
      const event = c.pendingEvents.find((e) => e.definitionId === `management-${type}`);
      if (event) return { career: c, event };
    }
    throw new Error(`Nenhum evento do tipo ${type}.`);
  }

  it('a variante que sai é a primeira que o personagem ainda não viu', () => {
    const start = owner();
    const first = eventOf(start, 'factory');
    expect(first.event.storyKey).toBe('management-factory#0');
    // Com a primeira já na memória desde o começo, a mesma etapa traz a segunda, com outro texto.
    const again = eventOf(markSeen(start, ['management-factory#0'], 0), 'factory');
    expect(again.event.storyKey).toBe('management-factory#1');
    expect(again.event.id).toBe(first.event.id);
    expect(again.event.title).not.toBe(first.event.title);
    expect(again.event.choices.map((c) => c.label)).not.toEqual(first.event.choices.map((c) => c.label));
    // Os efeitos são os mesmos: só as palavras mudam.
    expect(again.event.choices.map((c) => c.outcomes.map((o) => [o.probability, o.effects]))).toEqual(
      first.event.choices.map((c) => c.outcomes.map((o) => [o.probability, o.effects])),
    );
  });

  it('acabadas as variantes de um tipo, ele não aparece mais', () => {
    const start = owner();
    const all = MANAGEMENT_EVENT_TYPES.flatMap((type) => MANAGEMENT_EVENT_TEXTS[type].map((_t, i) => `management-${type}#${i}`));
    const exhausted = markSeen(start, all, 0);
    const { events } = playSeasons(exhausted, 2);
    expect(events).toEqual([]);
    // Só um tipo esgotado: os outros seguem saindo.
    const noFactory = markSeen(
      start,
      MANAGEMENT_EVENT_TEXTS.factory.map((_t, i) => `management-factory#${i}`),
      0,
    );
    const rest = playSeasons(noFactory, 3).events;
    expect(rest.length).toBeGreaterThan(0);
    expect(rest.some((e) => e.definitionId === 'management-factory')).toBe(false);
  });

  it('a memória é do personagem: quem herda o comando começa do primeiro texto', () => {
    const start = owner();
    const seen = markSeen(start, ['management-factory#0', 'management-factory#1'], 0);
    // Outro personagem no comando (a memória guardada é de outro piloto): a contagem recomeça.
    const heir: CareerState = { ...seen, story: { ...seen.story, driverId: 'outro' } };
    expect(storyOf(heir).seen).toEqual([]);
    const record = eventOf(start, 'factory').career.rounds.at(-1)!;
    const event = [...Array(40).keys()]
      .map((round) => managementRoundEvent({ ...heir, pendingEvents: [], eventLog: [] }, { ...record, round: round + 1 }))
      .find((e) => e?.definitionId === 'management-factory');
    expect(event?.storyKey).toBe('management-factory#0');
  });
});

describe('catálogo dos textos de gestão', () => {
  const params = {
    activation: { sponsor: 'Marca', fee: 'R$ 1' },
    poach: { director: 'Pessoa Teste', rating: 70, raise: 'R$ 2' },
    directive: { fine: 'R$ 3' },
    clash: {},
    factory: { overtime: 'R$ 4' },
    windfall: { position: 2, bonus: 'R$ 5' },
  };
  /** Todos os textos de uma variante, em qualquer profundidade. */
  const strings = (value: unknown): string[] =>
    typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
  const catalog = MANAGEMENT_EVENT_TYPES.flatMap((type) =>
    MANAGEMENT_EVENT_TEXTS[type].map((build, index) => ({ type, index, texts: strings((build as (p: unknown) => unknown)(params[type])) })),
  );

  it('pelo menos seis variantes por tipo', () => {
    for (const type of MANAGEMENT_EVENT_TYPES) expect(MANAGEMENT_EVENT_TEXTS[type].length, type).toBeGreaterThanOrEqual(6);
  });

  it('nenhum texto repetido no catálogo inteiro, nem vazio', () => {
    const all = catalog.flatMap((v) => v.texts);
    expect(all.length).toBeGreaterThan(300);
    for (const text of all) expect(text.trim().length, text).toBeGreaterThan(0);
    const repeated = [...new Set(all.filter((text, i) => all.indexOf(text) !== i))];
    expect(repeated).toEqual([]);
  });

  it('os valores entram pelos parâmetros: o texto cita o dinheiro e os nomes que recebe', () => {
    for (const v of catalog) {
      const joined = v.texts.join(' ');
      const label = `${v.type}#${v.index}`;
      if (v.type === 'activation') expect(joined, label).toContain('Marca');
      if (v.type === 'activation') expect(joined, label).toContain('R$ 1');
      if (v.type === 'poach') expect(joined, label).toContain('Pessoa Teste');
      if (v.type === 'poach') expect(joined, label).toContain('R$ 2');
      if (v.type === 'directive') expect(joined, label).toContain('R$ 3');
      if (v.type === 'factory') expect(joined, label).toContain('R$ 4');
      if (v.type === 'windfall') expect(joined, label).toContain('R$ 5');
      if (v.type === 'windfall') expect(joined, label).toContain('2º');
    }
  });

  it('sem gênero para a direção técnica nem para "você", e sem siglas de marcas reais', () => {
    for (const v of catalog) {
      for (const text of v.texts) {
        // Quem comanda a área técnica pode ser a Helena ou o Marco: nada de "ele", "o diretor", "motivado".
        if (v.type === 'poach') expect(text, text).not.toMatch(/\b(ele|ela|dele|dela|o diretor|a diretora|motivad[oa]|contrariad[oa]|desvalorizad[oa])\b/i);
        expect(text, text).not.toMatch(/\b(obrigad[oa]|sozinh[oa]|cansad[oa] de você|FIA|F[1-4])\b/);
      }
    }
  });

  it('os números dos eventos são os de antes (saíram dos construtores sem mudar de valor)', () => {
    expect(MANAGEMENT_EVENTS).toEqual({
      ACTIVATION: { FEE_SHARE: 0.12, ACCEPT_MORALE: -4, DECLINE_REPUTATION: -1, DECLINE_MORALE: 2 },
      POACH: { MIN_RATING: 55, RAISE_SHARE: 0.3, RAISE_RATING: 1, TALK_CHANCE: 0.5, TALK_FAIL_RATING: -6, IGNORE_RATING: -8 },
      DIRECTIVE: { MIN_GAINS: 1, RESEARCH_LOSS: -2.5, PROTEST_CHANCE: 0.5, WIN_REPUTATION: 2, FINE_SHARE: 0.04, LOSE_REPUTATION: -3 },
      CLASH: { MAX_GAP: 2, TALK_CHANCE: 0.7, TALK_MORALE: 4, TALK_FAIL_MORALE: -4, RULES_CONFIDENCE: -3, RULES_REPUTATION: 1, IGNORE_MORALE: -3 },
      FACTORY: { OVERTIME_SHARE: 0.025, DELAY_RESEARCH: -2 },
      WINDFALL: { MAX_POSITION: 3, BONUS_SHARE: 0.03, RESEARCH: 2, MECHANIC_RATING: 2, STAFF_MORALE: 5 },
    });
  });
});
