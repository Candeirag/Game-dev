/**
 * Nascimento premium e modos de jogo na interface (Fase 9). Quem decide é o motor e a store; aqui se
 * confere que a interface segue o que eles dizem:
 *
 * - o plano da carreira nova (origem, país, desafio, semana) vai e volta pela URL, e o que não se
 *   entende cai na carreira de sempre (o endereço do jogo grátis fica como era);
 * - o nascimento que a tela mostra é o mesmo que `createCareer` grava, em todos os planos;
 * - o aviso de fim do desafio só aparece na virada, dentro da carreira aberta;
 * - o botão principal leva ao resultado da semana quando o desafio semanal fecha;
 * - os textos novos falam com "você" sem gênero e não têm pressa nem apelo.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BIRTH_ORIGIN_ORDER } from '@/data/birth';
import { CHALLENGE_IDS } from '@/data/challenges';
import type { CareerState } from '@/domain/schemas';
import { challengeMode, createCareer, weekIndex, weeklyChallengeInput, weeklyChallengeSeed } from '@/engine';
import { birthsSeen, noteBirthSeen } from '@/ui/birth/birthSeen';
import { careerBarInfo, primaryAction } from '@/ui/layout/chrome';
import { type ModeMark, isWeeklyFinished, modeMark, modeOutcome, offersOpen } from '@/ui/modes/modeOutcome';
import {
  type BirthPlan,
  DEFAULT_PLAN,
  abroadCountries,
  birthPlanFrom,
  birthSearch,
  planBirth,
  planCountryName,
  planNationality,
  planNeedsPremium,
  planReady,
} from '@/ui/modes/modeRoutes';
import { autosaveGuardBody, autosaveGuardSubject, autosaveKeepAction, autosaveSummaryLine } from '@/ui/modes/AutosaveGuard';
import { AUTOSAVE_GUARD_TEXTS, BIRTH_PREMIUM_TEXTS, MODES_TEXTS, MODE_CARD_TEXTS } from '@/ui/modes/modeTexts';
import { weekDays, weekRange } from '@/ui/modes/weekDates';
import { DEFAULT_INPUT, NOW, newCareer } from './helpers';

const parse = (search: string) => birthPlanFrom(new URLSearchParams(search));
const WEEK = 2970;

/** Todos os planos que a tela pode montar. */
function allPlans(): BirthPlan[] {
  const careers: BirthPlan[] = BIRTH_ORIGIN_ORDER.filter((origin) => origin !== 'abroad').map((origin) => ({ kind: 'career', origin, country: null }));
  const abroad: BirthPlan[] = abroadCountries().map((c) => ({ kind: 'career', origin: 'abroad', country: c.code }));
  const challenges: BirthPlan[] = CHALLENGE_IDS.map((challengeId) => ({ kind: 'challenge', challengeId }));
  return [...careers, ...abroad, { kind: 'career', origin: 'abroad', country: null }, ...challenges, { kind: 'weekly', week: WEEK }];
}

describe('o plano da carreira nova na URL', () => {
  it('sem nada na URL vale a carreira de sempre, e ela não escreve nada no endereço', () => {
    expect(parse('')).toEqual(DEFAULT_PLAN);
    expect(birthSearch(DEFAULT_PLAN)).toBe('');
    expect(planNeedsPremium(DEFAULT_PLAN)).toBe(false);
    expect(planReady(DEFAULT_PLAN)).toBe(true);
    expect(planNationality(DEFAULT_PLAN)).toBe('BR');
  });

  it('todo plano vai e volta pela URL sem perder nada', () => {
    for (const plan of allPlans()) expect(parse(birthSearch(plan)), JSON.stringify(plan)).toEqual(plan);
  });

  it('o que não se entende volta à carreira de sempre', () => {
    for (const bad of ['?origem=nobreza', '?origem=humble', '?desafio=desafio-inexistente', '?semanal=-1', '?semanal=1.5', '?semanal=', '?semanal=abc']) {
      expect(parse(bad), bad).toEqual(DEFAULT_PLAN);
    }
    // País que não existe na lista, ou o próprio Brasil, em "Nascer em outro país": a origem fica, o país não.
    expect(parse('?origem=abroad&pais=XX')).toEqual({ kind: 'career', origin: 'abroad', country: null });
    expect(parse('?origem=abroad&pais=BR')).toEqual({ kind: 'career', origin: 'abroad', country: null });
    // País fora de "Nascer em outro país" é ignorado.
    expect(parse('?origem=mechanic-parent&pais=PT')).toEqual({ kind: 'career', origin: 'mechanic-parent', country: null });
  });

  it('origem, desafio e semana pedem o premium; "Nascer em outro país" só segue com o país escolhido', () => {
    for (const plan of allPlans()) {
      const premium = !(plan.kind === 'career' && plan.origin === 'humble');
      expect(planNeedsPremium(plan), JSON.stringify(plan)).toBe(premium);
    }
    expect(planReady({ kind: 'career', origin: 'abroad', country: null })).toBe(false);
    expect(planReady({ kind: 'career', origin: 'abroad', country: 'PT' })).toBe(true);
    expect(planNationality({ kind: 'career', origin: 'abroad', country: 'PT' })).toBe('PT');
    expect(planCountryName({ kind: 'career', origin: 'abroad', country: 'PT' })).toBe('Portugal');
    expect(planCountryName({ kind: 'career', origin: 'abroad', country: null })).toBeNull();
    expect(planCountryName({ kind: 'challenge', challengeId: 'sem-vermelho' })).toBe('Brasil');
    expect(planNationality({ kind: 'challenge', challengeId: 'sem-vermelho' })).toBe('BR');
    expect(abroadCountries().some((c) => c.code === 'BR')).toBe(false);
  });
});

describe('o nascimento da tela é o que a carreira grava', () => {
  const SEED = 424242;

  it('com cada origem e em cada nascimento já visto', () => {
    for (const origin of BIRTH_ORIGIN_ORDER) {
      const plan: BirthPlan = { kind: 'career', origin, country: origin === 'abroad' ? 'PT' : null };
      for (const attempt of [0, 2, 7]) {
        const career = createCareer(
          { ...DEFAULT_INPUT, nationality: planNationality(plan), birthAttempt: attempt, ...(origin === 'humble' ? {} : { origin }) },
          SEED,
          NOW,
        );
        expect(career.birth, `${origin} ${attempt}`).toEqual(planBirth(plan, SEED, attempt));
      }
    }
  });

  it('nos desafios (o de nascer com pouco muda a família)', () => {
    for (const challengeId of CHALLENGE_IDS) {
      const career = createCareer({ ...DEFAULT_INPUT, mode: challengeMode(challengeId), birthAttempt: 1 }, SEED, NOW);
      expect(career.birth, challengeId).toEqual(planBirth({ kind: 'challenge', challengeId }, SEED, 1));
    }
  });

  it('no desafio semanal, o da semana, qualquer que seja a semente do rascunho', () => {
    const career = createCareer(weeklyChallengeInput(WEEK, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(WEEK), NOW);
    expect(career.birth).toEqual(planBirth({ kind: 'weekly', week: WEEK }, 1, 5));
  });
});

/** localStorage de mentira, para as anotações do navegador funcionarem no Node. */
function installLocalStorage(): void {
  const data = new Map<string, string>();
  const storage = {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
}

describe('nascimentos já vistos', () => {
  beforeEach(() => installLocalStorage());

  it('a lista cresce, não encolhe ao voltar, e recomeça com outra semente', () => {
    expect(birthsSeen(10, 0)).toBe(0);
    noteBirthSeen(10, 4);
    expect(birthsSeen(10, 1)).toBe(4);
    noteBirthSeen(10, 2);
    expect(birthsSeen(10, 2)).toBe(4);
    expect(birthsSeen(11, 0)).toBe(0);
  });
});

describe('aviso de fim do desafio', () => {
  const challenge = (status: 'active' | 'won' | 'failed'): CareerState => {
    const base = newCareer(77, { mode: challengeMode('sem-vermelho') });
    return { ...base, gameMode: { kind: 'challenge', challengeId: 'sem-vermelho', status, endedSeason: status === 'active' ? null : 1 } };
  };
  const weekly = (status: 'active' | 'finished'): CareerState => {
    const base = createCareer(weeklyChallengeInput(WEEK, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(WEEK), NOW);
    return { ...base, gameMode: { kind: 'weekly', week: WEEK, status, score: status === 'finished' ? 1234 : null } };
  };

  it('avisa a virada de em andamento para cumprido ou perdido, na mesma carreira', () => {
    const before = modeMark(challenge('active'));
    expect(modeOutcome(before, challenge('won'))).toMatchObject({ kind: 'challenge', status: 'won', name: 'Sem entrar no vermelho' });
    expect(modeOutcome(before, challenge('failed'))).toMatchObject({ kind: 'challenge', status: 'failed' });
    expect(modeOutcome(before, challenge('active'))).toBeNull();
  });

  it('avisa o fim do desafio semanal com a pontuação gravada', () => {
    expect(modeOutcome(modeMark(weekly('active')), weekly('finished'))).toMatchObject({ kind: 'weekly', week: WEEK, score: 1234 });
  });

  it('abrir um save, trocar de carreira ou voltar a um save mais antigo não avisa', () => {
    expect(modeOutcome(null, challenge('won'))).toBeNull();
    expect(modeOutcome(modeMark(challenge('won')), challenge('won'))).toBeNull();
    expect(modeOutcome(modeMark(weekly('active')), challenge('won'))).toBeNull();
    // Um save mais adiantado da mesma carreira (mais etapas na marca de antes) não avisa ao voltar.
    const ahead: ModeMark = { ...modeMark(challenge('active')), rounds: 5 };
    expect(modeOutcome(ahead, challenge('won'))).toBeNull();
    // A carreira de sempre nunca avisa.
    const normal = newCareer(77);
    expect(modeOutcome(modeMark(normal), normal)).toBeNull();
  });
});

describe('o botão principal do desafio semanal', () => {
  it('com a semana fechada, leva ao resultado no Painel', () => {
    const base = createCareer(weeklyChallengeInput(WEEK, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(WEEK), NOW);
    const finished: CareerState = { ...base, pendingEvents: [], gameMode: { kind: 'weekly', week: WEEK, status: 'finished', score: 10 } };
    expect(primaryAction(finished)).toEqual({ label: 'Resultado da semana', to: '/dashboard', tone: 'accent', anchor: 'desafio' });
    // Em andamento, nada muda.
    expect(primaryAction({ ...base, pendingEvents: [] })?.label).toBe('Ir para o fim de semana');
  });
});

describe('o desafio semanal fechado não leva às propostas (K1, K2, K4)', () => {
  const base = createCareer(weeklyChallengeInput(WEEK, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }), weeklyChallengeSeed(WEEK), NOW);
  const event = (id: string) => ({ id, eventId: 'qualquer', season: 1, round: 10, title: 'Uma decisão', body: '', choices: [] });
  /** O fechamento de verdade: a temporada acabou, as propostas do motor existem e sobrou uma decisão. */
  const closed = (mode: CareerState['gameMode'], pending: number): CareerState =>
    ({
      ...base,
      offseason: { offers: [] } as unknown as CareerState['offseason'],
      pendingEvents: Array.from({ length: pending }, (_, i) => event(`e${i}`)) as unknown as CareerState['pendingEvents'],
      gameMode: mode,
    }) as CareerState;
  const finished = { kind: 'weekly', week: WEEK, status: 'finished', score: 570 } as const;

  it('sem propostas abertas: nada de aviso na navegação nem de som de proposta', () => {
    expect(isWeeklyFinished(closed(finished, 0))).toBe(true);
    expect(offersOpen(closed(finished, 0))).toBe(false);
    // Na carreira de sempre, o fechamento abre as propostas.
    expect(offersOpen(closed({ kind: 'career' }, 0))).toBe(true);
    expect(offersOpen({ ...base, offseason: null, executiveOffseason: null })).toBe(false);
  });

  it('com uma decisão que sobrou do fechamento, o botão e a linha da barra falam do resultado da semana', () => {
    const career = closed(finished, 1);
    expect(primaryAction(career)?.label).toBe(MODE_CARD_TEXTS.resultStep);
    expect(primaryAction(career)?.anchor).toBe('desafio');
    expect(careerBarInfo(career, 'Temporada encerrada', 'Temporada encerrada')).toBe(MODE_CARD_TEXTS.barInfo);
    expect(careerBarInfo(closed(finished, 0), 'Temporada encerrada', 'Temporada encerrada')).toBe(MODE_CARD_TEXTS.barInfo);
  });

  it('na carreira de sempre, a linha continua a de antes: a decisão e depois as propostas', () => {
    expect(primaryAction(closed({ kind: 'career' }, 1))?.label).toBe('Resolver decisão');
    expect(careerBarInfo(closed({ kind: 'career' }, 1), 'Temporada encerrada', 'Temporada encerrada')).toBe('Uma decisão espera por você no Painel');
    expect(careerBarInfo(closed({ kind: 'career' }, 2), 'Temporada encerrada', 'Temporada encerrada')).toBe('2 decisões esperam por você no Painel');
    expect(careerBarInfo(closed({ kind: 'career' }, 0), 'Temporada encerrada', 'Temporada encerrada')).toBe(
      `Temporada ${base.year} encerrada: escolha a equipe de ${base.year + 1}`,
    );
    // Durante a temporada, vale a próxima pista.
    expect(careerBarInfo(base, 'Etapa 1 de 10', 'Próxima: Pista')).toBe('Próxima: Pista');
  });
});

describe('as datas da semana do desafio (K3)', () => {
  const at = (iso: string) => weekIndex(Date.parse(iso));

  it('a semana vai de segunda, 0h de Brasília, a domingo, 23h59', () => {
    const week = at('2026-12-09T12:00:00Z');
    expect(weekRange(week)).toBe('7 a 13 de dezembro');
    // Segunda à 0h de Brasília (3h em UTC) já é esta semana; um minuto antes, ainda a anterior.
    expect(at('2026-12-07T03:00:00Z')).toBe(week);
    expect(at('2026-12-07T02:59:00Z')).toBe(week - 1);
    // Domingo às 23h59 de Brasília (segunda, 2h59, em UTC) ainda é esta semana.
    expect(at('2026-12-14T02:59:00Z')).toBe(week);
    expect(at('2026-12-14T03:00:00Z')).toBe(week + 1);
  });

  it('o número que o save guarda vira as datas: a semana nº 2970 é a de 7 a 13 de dezembro de 2026', () => {
    expect(weekDays(WEEK)).toEqual({ first: { day: 7, month: 12, year: 2026 }, last: { day: 13, month: 12, year: 2026 } });
    expect(MODES_TEXTS.weeklyName(weekRange(WEEK))).toBe('Semana de 7 a 13 de dezembro');
    expect(MODE_CARD_TEXTS.weeklyTitle(weekRange(WEEK))).toBe('Desafio semanal de 7 a 13 de dezembro');
    expect(MODE_CARD_TEXTS.weeklyDoneTitle(weekRange(WEEK))).toBe('Desafio semanal de 7 a 13 de dezembro: resultado');
  });

  it('a semana que cruza o mês ou o ano escreve os dois meses', () => {
    expect(weekRange(at('2026-12-30T12:00:00Z'))).toBe('28 de dezembro a 3 de janeiro');
    expect(weekRange(at('2027-03-01T12:00:00Z'))).toBe('1 a 7 de março');
    expect(weekRange(at('2028-02-29T12:00:00Z'))).toBe('28 de fevereiro a 5 de março');
  });

  it('em qualquer semana, o primeiro dia é segunda e o último é domingo, seis dias depois', () => {
    for (let week = 0; week < 3200; week += 37) {
      const { first, last } = weekDays(week);
      const monday = Date.UTC(first.year, first.month - 1, first.day);
      const sunday = Date.UTC(last.year, last.month - 1, last.day);
      expect(new Date(monday).getUTCDay(), String(week)).toBe(1);
      expect(new Date(sunday).getUTCDay(), String(week)).toBe(0);
      expect(sunday - monday).toBe(6 * 86_400_000);
    }
  });

  it('nenhum texto da tela mostra o número absoluto da semana', () => {
    expect(MODES_TEXTS.weeklyName(weekRange(WEEK))).not.toMatch(/\d{3,}/);
    expect(MODE_CARD_TEXTS.weeklyTitle(weekRange(WEEK))).not.toMatch(/nº/);
  });
});

describe('textos do nascimento premium e dos modos', () => {
  const texts = (): string[] => {
    const out: string[] = [];
    for (const group of [BIRTH_PREMIUM_TEXTS, MODES_TEXTS, MODE_CARD_TEXTS, AUTOSAVE_GUARD_TEXTS]) {
      for (const value of Object.values(group)) {
        if (typeof value === 'string') out.push(value);
        else if (typeof value === 'function') out.push(String((value as (...args: number[]) => string)(3, 20, 1500)));
        else out.push(...Object.values(value as Record<string, string>));
      }
    }
    // O cartão do salvamento automático muda de texto entre a carreira nova e o desafio: os dois.
    for (const subject of ['career', 'challenge'] as const) {
      const t = AUTOSAVE_GUARD_TEXTS;
      out.push(t.title(subject), t.body(subject, 'Ana Teste'), t.bodyDamaged(subject), t.bodyNewer(subject));
    }
    return out;
  };

  it('falam com "você" sem gênero', () => {
    const gendered =
      /\b(bem-vind[oa]|obrigad[oa]|pront[oa]|sozinh[oa]|preparad[oa]|campe(ão|ã)|vencedor[a]?|nascid[oa]|sortud[oa]|o jogador|a jogadora|dele|dela)\b/i;
    expect(texts().filter((t) => gendered.test(t))).toEqual([]);
  });

  it('sem pressa nem apelo: nada de contagem, "última chance", oferta ou desconto', () => {
    const banned =
      /última chance|ultima chance|só hoje|apenas hoje|corra|agora ou nunca|não perca|imperdível|oferta|promoç|desconto|tempo limitado|acaba em|termina em|restam apenas/i;
    expect(texts().filter((t) => banned.test(t))).toEqual([]);
  });

  it('o nascimento premium diz que ver mais não vende sorte', () => {
    expect(BIRTH_PREMIUM_TEXTS.birthsHint).toMatch(/não muda a sorte/);
    expect(BIRTH_PREMIUM_TEXTS.lockedLine).toMatch(/^Faz parte do Dinastia/);
    expect(MODES_TEXTS.notCounted).toMatch(/pacote de dinheiro/);
    expect(MODES_TEXTS.notCounted).toMatch(/recompensa de anúncio/);
    expect(MODES_TEXTS.noPrize).toMatch(/Sem prêmio/);
  });
});

describe('o cartão do salvamento automático antes de começar (codigo-1 e decisão 8 do dono)', () => {
  const summary = {
    playerName: 'Ana Teste',
    teamName: 'Equipe Cerrado',
    categoryName: 'Kart Regional',
    season: 3,
    year: 2027,
    roundsCompleted: 4,
    totalRounds: 10,
    championshipPosition: 2,
    points: 80,
  };
  const occupied = (freeSlot: 'slot1' | 'slot3' | null) => ({ occupant: { slot: 'auto' as const, status: 'ok' as const, summary }, freeSlot });

  it('diz de quem é a carreira que sai do salvamento automático, com o resumo do menu', () => {
    expect(autosaveGuardBody(occupied('slot1'), 'challenge')).toBe('O desafio usa o salvamento automático: a carreira de Ana Teste sai de lá.');
    expect(autosaveSummaryLine(summary)).toBe('Ana Teste · Kart Regional 2027 · 4/10 etapas · Equipe Cerrado');
    // Save danificado ou de versão mais nova: sem nome, mas o aviso continua.
    const damaged = { occupant: { slot: 'auto' as const, status: 'corrupted' as const }, freeSlot: 'slot1' as const };
    const newer = { occupant: { slot: 'auto' as const, status: 'newer' as const }, freeSlot: 'slot1' as const };
    expect(autosaveGuardBody(damaged, 'challenge')).toBe(AUTOSAVE_GUARD_TEXTS.bodyDamaged('challenge'));
    expect(autosaveGuardBody(newer, 'challenge')).toBe(AUTOSAVE_GUARD_TEXTS.bodyNewer('challenge'));
  });

  it('a "Nova carreira" de sempre também avisa, com o texto dela (decisão 8 do dono)', () => {
    expect(autosaveGuardSubject(DEFAULT_INPUT)).toBe('career');
    expect(autosaveGuardSubject({ ...DEFAULT_INPUT, mode: { kind: 'career' } })).toBe('career');
    expect(autosaveGuardSubject({ ...DEFAULT_INPUT, mode: challengeMode('sem-vermelho') })).toBe('challenge');
    expect(autosaveGuardSubject(weeklyChallengeInput(WEEK, { firstName: 'Ana', lastName: 'Teste', nationality: 'BR' }))).toBe('challenge');
    expect(AUTOSAVE_GUARD_TEXTS.title('career')).toBe('Antes de começar a carreira nova');
    expect(AUTOSAVE_GUARD_TEXTS.title('challenge')).toBe('Antes de começar o desafio');
    expect(autosaveGuardBody(occupied('slot1'), 'career')).toBe('A carreira nova usa o salvamento automático: a carreira de Ana Teste sai de lá.');
    expect(autosaveGuardBody({ occupant: { slot: 'auto', status: 'corrupted' }, freeSlot: null }, 'career')).toMatch(/^A carreira nova usa/);
  });

  it('o primeiro botão guarda no primeiro slot livre; sem slot livre, abre a carreira em Saves', () => {
    expect(autosaveKeepAction(occupied('slot3'))).toEqual({ kind: 'keep', slot: 'Slot 3' });
    expect(AUTOSAVE_GUARD_TEXTS.keep('Slot 3')).toBe('Guardar no Slot 3 e começar');
    expect(autosaveKeepAction(occupied(null))).toEqual({ kind: 'saves' });
    // Um save de versão mais nova não abre aqui: nada a guardar nem a abrir, sobram os outros dois botões.
    expect(autosaveKeepAction({ occupant: { slot: 'auto', status: 'newer' }, freeSlot: 'slot1' })).toBeNull();
    expect([AUTOSAVE_GUARD_TEXTS.startAnyway, AUTOSAVE_GUARD_TEXTS.back]).toEqual(['Começar mesmo assim', 'Voltar']);
  });
});
