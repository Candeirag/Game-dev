/**
 * Textos das telas corrigidos depois do teste completo (Fase 9.1): porcentagem sem o erro de ponto
 * flutuante ("14.000000000000002%"), o selo de bolsa só quando a vaga custa algo, a etapa do
 * "Continuar" contada como o jogo conta, a temperatura dizendo que é da pista e a fila dos avisos
 * passageiros na tela baixa.
 *
 * As telas são desenhadas como HTML (sem navegador); o que depende do navegador está em `e2e/`.
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { StateCreator } from 'zustand/vanilla';
import type { CareerState } from '@/domain/schemas';
import { ECONOMY } from '@/engine';
import { importCareer, summarize } from '@/persistence/saveService';
import { useGameStore } from '@/store/gameStore';
import { CompactNotices, SHORT_SCREEN_QUERY, compactNoticeText, noticeQueue } from '@/ui/components/TransientNotices';
import { formatPercent } from '@/ui/format';
import { WeatherTag } from '@/ui/kit';
import { scholarshipBadge } from '@/ui/screens/CareerScreen';
import { FinanceScreen } from '@/ui/screens/FinanceScreen';
import { nextRoundLabel } from '@/ui/screens/MainMenuScreen';

/**
 * Sem navegador, o React desenha pelo "retrato do servidor", e o do zustand é o estado inicial da
 * store (sem carreira). Aqui as stores do jogo leem o estado de agora, para a tela ver a carreira que
 * o teste põe nela.
 */
vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  const { useSyncExternalStore } = await import('react');
  const { createStore } = await import('zustand/vanilla');
  const create = <T>(init: StateCreator<T>) => {
    const api = createStore<T>()(init);
    const hook = <U = T>(selector: (state: T) => U = (state) => state as unknown as U) =>
      useSyncExternalStore(
        api.subscribe,
        () => selector(api.getState()),
        () => selector(api.getState()),
      );
    return Object.assign(hook, api);
  };
  return { ...actual, create };
});

const fixture = (name: string): CareerState => importCareer(readFileSync(`tests/fixtures/v13/${name}.json`, 'utf8'));

/** O texto que a tela mostra: o HTML sem as marcas. */
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;| /g, ' ')
    .replace(/\s+/g, ' ');

/**
 * Número com mais de duas casas decimais. Milhar ("R$ 8.400", "1.250.000") tem grupos de três
 * dígitos: o que passa disso depois de um ponto ou vírgula é erro de arredondamento, e numa
 * porcentagem três casas ou mais já são demais.
 */
const TOO_MANY_DECIMALS = /\d[.,]\d{4,}|\d[.,]\d{3,}\s*%/;

describe('porcentagem na tela (formatPercent)', () => {
  it('escreve a fração sem o erro de ponto flutuante, com vírgula e sem zeros sobrando', () => {
    expect(formatPercent(ECONOMY.LOAN_INTEREST)).toBe('14%');
    expect(formatPercent(0.35)).toBe('35%');
    expect(formatPercent(0.001, 1)).toBe('0,1%');
    expect(formatPercent(0.015, 1)).toBe('1,5%');
    expect(formatPercent(0.05, 1)).toBe('5%');
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(-0.001)).toBe('0%');
  });

  it('o jeito antigo deixava escapar casas decimais (e é isso que a conferência das telas pega)', () => {
    expect(`${ECONOMY.LOAN_INTEREST * 100}%`).toMatch(TOO_MANY_DECIMALS);
    expect(formatPercent(ECONOMY.LOAN_INTEREST)).not.toMatch(TOO_MANY_DECIMALS);
  });
});

describe('Finanças com o caixa negativo', () => {
  const career = fixture('kart-na-largada');
  const broke: CareerState = { ...career, finance: { ...career.finance, cash: -8_400 } };
  const TABS = ['summary', 'sponsors', 'invest', 'property', 'stakes', 'credit'] as const;

  afterAll(() => useGameStore.setState({ career: null }));

  const render = (tab: (typeof TABS)[number]) => {
    useGameStore.setState({ career: broke });
    return textOf(renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/finance?tab=${tab}`] }, createElement(FinanceScreen))));
  };

  it('o aviso dos juros mostra a taxa arredondada', () => {
    expect(render('summary')).toContain('Juros de 14% no fim do ano');
  });

  it.each(TABS)('nenhum número com mais de duas casas decimais na aba %s', (tab) => {
    const text = render(tab);
    expect(text.length).toBeGreaterThan(100);
    expect(text.match(TOO_MANY_DECIMALS)?.[0] ?? null).toBeNull();
  });
});

describe('selo de bolsa nas propostas', () => {
  it('só aparece quando a vaga custa algo', () => {
    expect(scholarshipBadge({ scholarship: 0.6, seatCost: 322_500 })).toBe('Bolsa de 60%');
    expect(scholarshipBadge({ scholarship: 0.6, seatCost: 0 })).toBeNull();
    expect(scholarshipBadge({ scholarship: 0, seatCost: 322_500 })).toBeNull();
  });

  it('a proposta do Grand Prix Mundial que paga salário não mostra bolsa, mesmo para quem foi campeão', () => {
    const offers = fixture('herdeiro-com-equipe-da-familia').offseason?.offers ?? [];
    const salaried = offers.filter((o) => o.categoryId === 'f1' && o.seatCost === 0 && o.salary > 0);
    expect(salaried.length).toBeGreaterThan(0);
    for (const offer of salaried) expect(scholarshipBadge({ ...offer, scholarship: 0.6 })).toBeNull();
  });
});

describe('a etapa do "Continuar" do menu', () => {
  it('conta a próxima etapa, como o topo e o fim de semana', () => {
    expect(nextRoundLabel({ roundsCompleted: 3, totalRounds: 10 })).toBe('Próxima: etapa 4 de 10');
    expect(nextRoundLabel({ roundsCompleted: 0, totalRounds: 12 })).toBe('Próxima: etapa 1 de 12');
    expect(nextRoundLabel({ roundsCompleted: 10, totalRounds: 10 })).toBe('Temporada encerrada');
  });

  it('é a mesma etapa que o jogo mostra ao abrir o save', () => {
    const career = fixture('kart-na-largada');
    const next = career.calendar[career.rounds.length];
    expect(next).toBeDefined();
    expect(nextRoundLabel(summarize(career))).toBe(`Próxima: etapa ${next?.round} de ${career.calendar.length}`);
  });
});

describe('previsão do tempo', () => {
  it('a temperatura diz que é a da pista', () => {
    const text = textOf(renderToStaticMarkup(createElement(WeatherTag, { weather: { condition: 'dry', wetness: 0, trackTemp: 49 } })));
    expect(text).toContain('pista 49°C');
  });

  it('a versão compacta continua só com a condição', () => {
    const text = textOf(renderToStaticMarkup(createElement(WeatherTag, { weather: { condition: 'wet', wetness: 0.8, trackTemp: 22 }, compact: true })));
    expect(text).not.toContain('°C');
  });
});

describe('avisos passageiros na tela baixa (um de cada vez)', () => {
  it('vale até 430 px de altura: o celular deitado, a referência 844×390 inclusive', () => {
    expect(SHORT_SCREEN_QUERY).toBe('(max-height: 430px)');
  });

  it('a fila: primeiro o aviso da ação, depois as conquistas, por fim o Hall da Fama', () => {
    expect(noticeQueue(null, [], [])).toEqual([]);
    expect(noticeQueue('Carreira importada com sucesso.', ['primeira-largada', 'primeiro-podio'], ['Ana Teste']).map((n) => n.kind)).toEqual([
      'notice',
      'achievements',
      'legends',
    ]);
    expect(noticeQueue(null, [], ['Ana Teste'])).toEqual([{ kind: 'legends', names: ['Ana Teste'] }]);
  });

  it('o texto compacto mostra um nome só e quantos mais', () => {
    expect(compactNoticeText({ kind: 'notice', text: 'Carreira importada com sucesso.' })).toEqual({ lead: null, rest: 'Carreira importada com sucesso.' });
    expect(compactNoticeText({ kind: 'achievements', ids: ['primeira-largada'] })).toEqual({ lead: 'Conquista desbloqueada:', rest: 'Luzes apagadas' });
    expect(compactNoticeText({ kind: 'achievements', ids: ['primeira-largada', 'primeiro-podio', 'primeira-vitoria'] })).toEqual({
      lead: '3 conquistas desbloqueadas:',
      rest: 'Luzes apagadas e mais 2',
    });
    expect(compactNoticeText({ kind: 'legends', names: ['Ana Teste', 'Lachlan Mackay'] })).toEqual({
      lead: 'Ana Teste e mais 1',
      rest: 'entraram no Hall da Fama',
    });
  });

  it('desenha só o primeiro da fila, com o botão de fechar no aviso da ação', () => {
    useGameStore.setState({ notice: 'Carreira importada com sucesso.', achievementToasts: ['primeira-largada'], hallOfFameToasts: ['Ana Teste'] });
    const first = renderToStaticMarkup(createElement(CompactNotices));
    expect(textOf(first).trim()).toBe('Carreira importada com sucesso.');
    expect(first).toContain('aria-label="Fechar aviso"');
    expect(first.match(/data-transient/g)).toHaveLength(1);
    useGameStore.setState({ notice: null });
    const second = renderToStaticMarkup(createElement(CompactNotices));
    expect(textOf(second).trim()).toBe('Conquista desbloqueada: Luzes apagadas');
    expect(second).not.toContain('Fechar aviso');
    useGameStore.setState({ achievementToasts: [], hallOfFameToasts: [] });
    expect(renderToStaticMarkup(createElement(CompactNotices))).toBe('');
  });
});
