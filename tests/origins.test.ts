/**
 * Origens do fundador (Fase 9): família humilde, de piloto, de empresários, de mecânicos e nascer
 * em outro país. A origem é escolha (liberada pelo premium), não sorteio, e não é vantagem vendida:
 * cada uma troca uma coisa por outra. Com a família humilde, e com o herdeiro, nada muda.
 */
import { describe, expect, it } from 'vitest';
import { BIRTH, HUB_RULES, ORIGIN_RULES, RUNNING_COSTS } from '@/config/balance';
import { BIRTH_ORIGINS, CareerStateSchema, type Birth, type BirthOrigin, type CareerState, type RaceEntryResult, type Sponsor } from '@/domain/schemas';
import { BIRTH_ORIGIN_INFO, BIRTH_ORIGIN_ORDER } from '@/data/birth';
import { NATIONALITIES, STARTING_REPUTATION } from '@/data/rules';
import { ROOKIE_TEAM_IDS } from '@/data/teams';
import { settleRound } from '@/engine/career/economy';
import { moveCost } from '@/engine/career/hubs';
import { expectedSponsorship, familySupport, isFamilySupport } from '@/engine/career/sponsors';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { formatReport } from '../sim/report';
import { SIM_ABROAD_NATIONALITY, createSimCareer, runSimulation } from '../sim/run';
import * as engine from './engineApi';
import { DEFAULT_INPUT, NOW, newCareer, playRound } from './helpers';

const PREMIUM_ORIGINS = BIRTH_ORIGINS.filter((o) => o !== 'humble');
const SEEDS = [1, 7, 42, 2026, 12345, 987654];
/** O país que os testes usam para "Nascer em outro país". */
const ABROAD = 'PT';

/** Carreira nova com a origem pedida ("Nascer em outro país" pede um país que não seja o Brasil). */
function careerOf(origin: BirthOrigin, seed = 12345, input: Partial<engine.NewCareerInput> = {}): CareerState {
  return newCareer(seed, { origin, ...(origin === 'abroad' ? { nationality: ABROAD } : {}), ...input });
}

/** A mesma carreira, adiantada para outra temporada (só o número: basta para as janelas das regras). */
const atSeason = (career: CareerState, season: number): CareerState => ({ ...career, season });

/** A mesma carreira sem o apoio da família (como fica depois que ele acaba). */
const withoutSupport = (career: CareerState): CareerState => ({ ...career, sponsors: career.sponsors.filter((s) => !isFamilySupport(s)) });

/** O nascimento de um herdeiro (Fase 6): a origem é `racer-parent` e os pais são a dinastia. */
const asHeir = (career: CareerState): CareerState => ({
  ...career,
  birth: { ...(career.birth as Birth), origin: 'racer-parent', parents: { mother: 'dinastia', father: 'dinastia' } },
});

function entry(position: number): RaceEntryResult {
  return {
    driverId: 'player',
    teamId: 'cerrado',
    position,
    grid: 10,
    status: 'finished',
    lapsCompleted: 20,
    totalTime: 1000,
    bestLap: 50,
    overtakes: 0,
    errors: 0,
    points: 0,
    pitStops: 0,
    penaltySeconds: 0,
    penaltyPoints: 0,
    damage: 0,
    injured: false,
  };
}

describe('tabela das origens', () => {
  it('tem uma linha completa para cada origem do save, com os mesmos campos da família humilde', () => {
    expect(Object.keys(ORIGIN_RULES).sort()).toEqual([...BIRTH_ORIGINS].sort());
    const fields = Object.keys(ORIGIN_RULES.humble).sort();
    for (const origin of BIRTH_ORIGINS) expect(Object.keys(ORIGIN_RULES[origin]).sort(), origin).toEqual(fields);
  });

  it('a família humilde é toda neutra: fator 1, soma 0, sem janela', () => {
    expect(ORIGIN_RULES.humble).toEqual({
      SAVINGS_FACTOR: 1,
      SUPPORT_FACTOR: 1,
      SUPPORT_SEASONS: 0,
      REPUTATION_START: 0,
      WINDOW: 'none',
      WINDOW_SEASONS: 0,
      CONTACTS_INTEREST: 0,
      REPUTATION_GAIN: 1,
      SPONSOR_TIER_SHIFT: 0,
      TRAINING_FACTOR: 1,
      KART_EQUIPMENT_FACTOR: 1,
      FOREIGN_MOVE_FACTOR: 1,
      LOCAL_SPONSOR_VALUE: 1,
    });
  });

  it('origem não é vantagem vendida: cada origem premium dá alguma coisa e cobra alguma coisa', () => {
    // Para cada campo, o que conta como ganho em relação à família humilde.
    const gains = (origin: BirthOrigin): number[] => {
      const r = ORIGIN_RULES[origin];
      return [
        r.SAVINGS_FACTOR - 1,
        r.SUPPORT_FACTOR - 1,
        r.SUPPORT_SEASONS,
        r.REPUTATION_START,
        r.CONTACTS_INTEREST,
        r.REPUTATION_GAIN - 1,
        -r.SPONSOR_TIER_SHIFT,
        r.TRAINING_FACTOR - 1,
        1 - r.KART_EQUIPMENT_FACTOR,
        1 - r.FOREIGN_MOVE_FACTOR,
        r.LOCAL_SPONSOR_VALUE - 1,
      ];
    };
    for (const origin of PREMIUM_ORIGINS) {
      const values = gains(origin);
      expect(
        values.some((v) => v > 0),
        `${origin} não dá nada`,
      ).toBe(true);
      expect(
        values.some((v) => v < 0),
        `${origin} não cobra nada`,
      ).toBe(true);
    }
  });

  it('quem tem contatos, comparação ou desconfiança dos patrocinadores tem uma janela; quem não tem, não precisa', () => {
    for (const origin of BIRTH_ORIGINS) {
      const r = ORIGIN_RULES[origin];
      const windowed = r.CONTACTS_INTEREST !== 0 || r.REPUTATION_GAIN !== 1 || r.SPONSOR_TIER_SHIFT !== 0;
      expect(r.WINDOW !== 'none', origin).toBe(windowed);
      if (r.WINDOW === 'seasons') expect(r.WINDOW_SEASONS, origin).toBeGreaterThan(0);
      else expect(r.WINDOW_SEASONS, origin).toBe(0);
    }
  });

  it('os cards dizem o que cada origem dá e cobra; só a família humilde é do jogo grátis', () => {
    expect([...BIRTH_ORIGIN_ORDER].sort()).toEqual([...BIRTH_ORIGINS].sort());
    for (const origin of BIRTH_ORIGINS) {
      const info = BIRTH_ORIGIN_INFO[origin];
      expect(info.premium, origin).toBe(origin !== 'humble');
      expect(info.perks.length, origin).toBeGreaterThan(0);
      expect(info.drawbacks.length, origin).toBeGreaterThan(0);
    }
    // O texto antigo prometia o que a regra não faz.
    const abroad = [BIRTH_ORIGIN_INFO.abroad.summary, ...BIRTH_ORIGIN_INFO.abroad.perks, ...BIRTH_ORIGIN_INFO.abroad.drawbacks].join(' ');
    expect(abroad).not.toMatch(/outra escada/i);
    expect(abroad).toMatch(/kart regional/);
  });
});

describe('caminho padrão: sem origem, ou com a família humilde, a carreira nasce como sempre nasceu', () => {
  it('createCareer dá a mesma carreira com e sem `origin: humble`', () => {
    for (const seed of SEEDS) {
      for (const birthAttempt of [0, 2]) {
        const plain = engine.createCareer({ ...DEFAULT_INPUT, birthAttempt }, seed, NOW);
        const humble = engine.createCareer({ ...DEFAULT_INPUT, birthAttempt, origin: 'humble' }, seed, NOW);
        expect(humble).toEqual(plain);
        expect(JSON.stringify(humble)).toBe(JSON.stringify(plain));
        expect(plain.birth?.origin).toBe('humble');
        expect(plain.reputation).toBe(STARTING_REPUTATION);
      }
    }
  });

  it('applyOrigin com a família humilde devolve o próprio nascimento, e nunca altera o que recebeu', () => {
    const birth = engine.drawBirth(42, 0, 'player');
    expect(engine.applyOrigin(birth, 'humble')).toBe(birth);
    const frozen = JSON.stringify(birth);
    for (const origin of PREMIUM_ORIGINS) engine.applyOrigin(birth, origin);
    expect(JSON.stringify(birth)).toBe(frozen);
  });

  it('os leitores devolvem o valor de entrada intacto para a família humilde', () => {
    const c = newCareer();
    expect(engine.originRules(c)).toBe(engine.originRule('humble'));
    expect(engine.originWindowOpen(c)).toBe(false);
    expect(engine.originContactsInterest(c)).toBe(0);
    expect(engine.originSeasonReputation(c, 10, 31)).toBe(31);
    expect(engine.originSeasonReputation(c, 31, 10)).toBe(10);
    for (const tier of [1, 2, 3] as const) {
      expect(engine.originSponsorTier(c, tier)).toBe(tier);
      expect(engine.originSponsorValueFactor(c, tier)).toBe(1);
      expect(engine.sponsorValueFactor(c, tier)).toBe(engine.sponsorValueFactor(c));
    }
    expect(engine.originTrainingFactor(c)).toBe(1);
    for (const category of engine.CATEGORIES) expect(engine.originEquipmentFactor(c, category.id)).toBe(1);
    expect(engine.originMoveFactor(c, 'italia')).toBe(1);
    expect(moveCost(c, 'kart-international')).toBe(HUB_RULES.MOVE_COST.italia);
  });
});

describe('a origem é escolha, não sorteio', () => {
  it('o sorteio do nascimento não sabe da origem: a mesma semente e a mesma tentativa dão o mesmo sorteio', () => {
    for (const seed of SEEDS) {
      for (let attempt = 0; attempt <= engine.maxBirthRerolls(); attempt++) {
        const drawn = engine.drawBirth(seed, attempt, 'player');
        expect(drawn.origin).toBe('humble');
        for (const origin of PREMIUM_ORIGINS) {
          const birth = careerOf(origin, seed, { birthAttempt: attempt }).birth as Birth;
          // A origem age por cima do sorteio: o que o gerador decidiu fica igual.
          expect(birth).toEqual(engine.applyOrigin(drawn, origin));
          expect(birth.origin).toBe(origin);
          const { origin: _o, savings: _s, support: _p, ...rest } = birth;
          const { origin: _do, savings: _ds, support: _dp, ...drawnRest } = drawn;
          expect(rest, `${origin} ${seed}/${attempt}`).toEqual(drawnRest);
        }
      }
    }
  });

  it('nenhuma origem mexe no resto do mundo: pilotos, equipes, calendário, clima e vaga de estreia são os da família humilde', () => {
    for (const seed of SEEDS) {
      const humble = careerOf('humble', seed);
      for (const origin of PREMIUM_ORIGINS) {
        const c = careerOf(origin, seed);
        expect(c.teams).toEqual(humble.teams);
        expect(c.calendar).toEqual(humble.calendar);
        expect(c.contract).toEqual(humble.contract);
        expect(c.categoryId).toBe('kart-regional');
        expect(c.hub).toEqual(humble.hub);
        // Os pilotos são os mesmos; só a nacionalidade do jogador muda em "Nascer em outro país".
        expect(c.drivers.map((d) => ({ ...d, nationality: d.isPlayer ? 'BR' : d.nationality }))).toEqual(humble.drivers);
        // O fundador nunca começa numa equipe boa: a vaga de estreia é a mesma de qualquer estreante.
        expect(ROOKIE_TEAM_IDS).toContain(c.contract.teamId);
      }
    }
  });

  it('a mesma semente e a mesma origem dão sempre a mesma carreira', () => {
    for (const origin of BIRTH_ORIGINS) expect(careerOf(origin, 77)).toEqual(careerOf(origin, 77));
  });
});

describe('validação da origem e do país', () => {
  const problems = (input: Partial<engine.NewCareerInput>) => engine.validateNewCareerInput({ ...DEFAULT_INPUT, ...input });

  it('aceita as cinco origens; "Nascer em outro país" com qualquer país da lista que não seja o Brasil', () => {
    for (const origin of BIRTH_ORIGINS.filter((o) => o !== 'abroad')) expect(problems({ origin }), origin).toEqual([]);
    for (const { code } of NATIONALITIES.filter((n) => n.code !== 'BR')) expect(problems({ origin: 'abroad', nationality: code }), code).toEqual([]);
    expect(NATIONALITIES.some((n) => n.code === SIM_ABROAD_NATIONALITY && n.code !== 'BR')).toBe(true);
  });

  it('recusa origem fora da lista', () => {
    expect(problems({ origin: 'nobre' as BirthOrigin })).toEqual(['Origem inválida.']);
    expect(problems({ origin: '' as BirthOrigin })).toEqual(['Origem inválida.']);
    expect(() => newCareer(1, { origin: 'nobre' as BirthOrigin })).toThrow(/Origem inválida/);
  });

  it('recusa "Nascer em outro país" com o Brasil ou com um país fora da lista', () => {
    expect(problems({ origin: 'abroad', nationality: 'BR' })).toEqual(['Para nascer em outro país, escolha um país que não seja o Brasil.']);
    expect(problems({ origin: 'abroad', nationality: 'XX' })).toEqual(['Nacionalidade inválida.', 'Escolha o país de nascimento.']);
    expect(() => newCareer(1, { origin: 'abroad' })).toThrow(/escolha um país que não seja o Brasil/);
  });

  it('país fora da lista continua recusado em qualquer origem, e o país das outras origens segue livre como antes', () => {
    expect(problems({ nationality: 'XX' })).toEqual(['Nacionalidade inválida.']);
    expect(problems({ origin: 'mechanic-parent', nationality: 'XX' })).toEqual(['Nacionalidade inválida.']);
    expect(problems({ nationality: 'IT' })).toEqual([]);
  });

  it('a origem só se aplica ao nascimento sorteado de um fundador', () => {
    const heir = asHeir(newCareer()).birth as Birth;
    expect(() => engine.applyOrigin(heir, 'business-parent')).toThrow(/fundador/);
  });
});

describe('o que a origem muda no primeiro dia', () => {
  it('economias e ajuda da família seguem a tabela, arredondadas a R$ 500, sem nunca ficar abaixo de zero', () => {
    for (const seed of SEEDS) {
      const drawn = engine.drawBirth(seed, 0, 'player');
      for (const origin of PREMIUM_ORIGINS) {
        const rule = ORIGIN_RULES[origin];
        const c = careerOf(origin, seed);
        const birth = c.birth as Birth;
        expect(birth.savings).toBe(Math.round((drawn.savings * rule.SAVINGS_FACTOR) / 500) * 500);
        expect(birth.support.perSeason).toBe(Math.round((drawn.support.perSeason * rule.SUPPORT_FACTOR) / 500) * 500);
        expect(birth.support.seasons).toBe(Math.max(0, drawn.support.seasons + rule.SUPPORT_SEASONS));
        // O caixa e o apoio da carreira são os do nascimento.
        expect(c.finance.cash).toBe(birth.savings);
        const support = c.sponsors.find(isFamilySupport);
        if (birth.support.seasons > 0) expect(support).toMatchObject({ perSeason: birth.support.perSeason, endSeason: birth.support.seasons });
        else expect(support).toBeUndefined();
      }
    }
  });

  it('a reputação do primeiro dia soma o que a origem dá, e a linhagem registra a mesma', () => {
    for (const origin of BIRTH_ORIGINS) {
      const c = careerOf(origin);
      expect(c.reputation, origin).toBe(STARTING_REPUTATION + ORIGIN_RULES[origin].REPUTATION_START);
      expect(c.dynasty.lineage[0]?.peakReputation, origin).toBe(c.reputation);
    }
    expect(ORIGIN_RULES['racer-parent'].REPUTATION_START).toBeGreaterThan(0);
  });

  it('a mensagem de boas-vindas fala da ajuda que a família dá de verdade, na moeda do piloto', () => {
    const business = careerOf('business-parent');
    const birth = business.birth as Birth;
    expect(business.inbox[0]?.body).toContain(engine.money(business, birth.support.perSeason));
    expect(business.inbox[0]?.body).toContain(`nas ${birth.support.seasons} primeiras temporadas`);
    const abroad = careerOf('abroad');
    expect(engine.getPlayer(abroad).nationality).toBe(ABROAD);
    expect(abroad.inbox[0]?.body).toContain('€');
    expect(abroad.inbox[0]?.body).not.toContain('R$');
  });

  it('toda origem dá um save válido, íntegro e jogável', () => {
    for (const origin of BIRTH_ORIGINS) {
      const c = careerOf(origin, 2026);
      expect(CareerStateSchema.safeParse(c).success, origin).toBe(true);
      expect(validateCareerIntegrity(c), origin).toEqual([]);
      const played = playRound(c);
      expect(played.rounds.length, origin).toBe(1);
      expect(CareerStateSchema.safeParse(played).success, origin).toBe(true);
      expect(validateCareerIntegrity(played), origin).toEqual([]);
    }
  });
});

describe('família de piloto: contatos e reputação no começo, comparação em troca', () => {
  const rule = ORIGIN_RULES['racer-parent'];
  const racer = careerOf('racer-parent');
  // A mesma carreira com a família humilde e a mesma reputação, para isolar cada efeito.
  const humble: CareerState = { ...racer, birth: { ...(racer.birth as Birth), origin: 'humble' } };

  it('nas primeiras temporadas as equipes olham com mais interesse; depois, não', () => {
    const category = engine.getCategory('kart-regional');
    const team = racer.teams.find((t) => t.id !== racer.contract.teamId);
    if (!team) throw new Error('sem equipe');
    for (let season = 1; season <= rule.WINDOW_SEASONS; season++) {
      const extra = engine.targetInterest(atSeason(racer, season), category, team, 5) - engine.targetInterest(atSeason(humble, season), category, team, 5);
      expect(extra, `temporada ${season}`).toBeCloseTo(rule.CONTACTS_INTEREST, 6);
      expect(engine.originContactsInterest(atSeason(racer, season))).toBe(rule.CONTACTS_INTEREST);
    }
    const later = atSeason(racer, rule.WINDOW_SEASONS + 1);
    expect(engine.originWindowOpen(later)).toBe(false);
    expect(engine.originContactsInterest(later)).toBe(0);
    expect(engine.targetInterest(later, category, team, 5)).toBe(engine.targetInterest(atSeason(humble, rule.WINDOW_SEASONS + 1), category, team, 5));
  });

  it('a comparação: enquanto a janela vale, o que a reputação sobe rende menos; a queda pesa igual', () => {
    expect(rule.REPUTATION_GAIN).toBeLessThan(1);
    expect(engine.originSeasonReputation(racer, 20, 40)).toBe(Math.round(20 + 20 * rule.REPUTATION_GAIN));
    expect(engine.originSeasonReputation(racer, 40, 20)).toBe(20);
    expect(engine.originSeasonReputation(racer, 30, 30)).toBe(30);
    const later = atSeason(racer, rule.WINDOW_SEASONS + 1);
    expect(engine.originSeasonReputation(later, 20, 40)).toBe(40);
  });

  it('o fechamento do ano usa a regra: a mesma temporada rende menos reputação do que renderia à família humilde', () => {
    // Campeão com folga no primeiro ano: a reputação sobe nos dois casos, menos para quem carrega o sobrenome.
    const close = (c: CareerState) => {
      let played = c;
      while (played.nextRoundIndex < played.calendar.length) played = playRound(played);
      return engine.closeSeason(played).offseason;
    };
    const mine = close(racer);
    const theirs = close(humble);
    if (!mine || !theirs) throw new Error('sem fechamento');
    expect(mine.reputationBefore).toBe(theirs.reputationBefore);
    if (theirs.reputationAfter > theirs.reputationBefore) expect(mine.reputationAfter).toBeLessThanOrEqual(theirs.reputationAfter);
    else expect(mine.reputationAfter).toBe(theirs.reputationAfter);
  });

  it('não mexe em dinheiro, treino, equipamento, mudança nem patrocinadores', () => {
    expect(racer.finance.cash).toBe(engine.drawBirth(12345, 0, 'player').savings);
    expect(engine.originTrainingFactor(racer)).toBe(1);
    expect(engine.originSponsorTier(racer, 3)).toBe(3);
    expect(engine.originSponsorValueFactor(racer, 1)).toBe(1);
    expect(moveCost(racer, 'kart-international')).toBe(HUB_RULES.MOVE_COST.italia);
  });
});

describe('família de empresários: mais dinheiro da família, e a fama de quem corre com ele', () => {
  const rule = ORIGIN_RULES['business-parent'];
  // A semente 12345 dá uma família com ajuda; a regra vale enquanto ela durar.
  const business = careerOf('business-parent');

  it('começa com mais economias e uma ajuda maior e mais longa do que a família humilde da mesma semente', () => {
    const humble = careerOf('humble');
    expect(rule.SAVINGS_FACTOR).toBeGreaterThan(1);
    expect(business.finance.cash).toBeGreaterThan(humble.finance.cash);
    const [mine, theirs] = [business.sponsors.find(isFamilySupport), humble.sponsors.find(isFamilySupport)];
    expect(mine?.perSeason ?? 0).toBeGreaterThanOrEqual(theirs?.perSeason ?? 0);
    expect(mine?.endSeason ?? 0).toBe((theirs?.endSeason ?? 0) + rule.SUPPORT_SEASONS);
  });

  it('enquanto a família ajudar, a reputação sobe mais devagar e os patrocinadores ficam um porte abaixo', () => {
    expect(engine.originWindowOpen(business)).toBe(true);
    expect(engine.originSeasonReputation(business, 20, 40)).toBe(Math.round(20 + 20 * rule.REPUTATION_GAIN));
    expect(engine.originSeasonReputation(business, 40, 20)).toBe(20);
    expect(engine.originSponsorTier(business, 3)).toBe(3 - rule.SPONSOR_TIER_SHIFT);
    expect(engine.originSponsorTier(business, 2)).toBe(Math.max(1, 2 - rule.SPONSOR_TIER_SHIFT));
    // Nunca abaixo do comércio do bairro.
    expect(engine.originSponsorTier(business, 1)).toBe(1);
  });

  it('quando a ajuda acaba, a fama acaba junto', () => {
    const free = withoutSupport(business);
    expect(engine.originWindowOpen(free)).toBe(false);
    expect(engine.originSeasonReputation(free, 20, 40)).toBe(40);
    for (const tier of [1, 2, 3] as const) expect(engine.originSponsorTier(free, tier)).toBe(tier);
  });

  it('o patrocínio que a equipe de cima espera também fica um porte abaixo enquanto a ajuda durar', () => {
    // Vice-campeão do Brasileiro de Kart subindo para a Fórmula Júnior: o resultado atrairia uma empresa regional.
    const base: CareerState = { ...business, categoryId: 'kart-national', reputation: 30 };
    const next = engine.getCategory('f4');
    const supported = expectedSponsorship(base, [], next, 2, 30);
    const free = expectedSponsorship(withoutSupport(base), [], next, 2, 30);
    expect(free).toBeGreaterThan(0);
    expect(supported).toBeLessThan(free);
  });

  it('não mexe em treino, equipamento nem mudança', () => {
    expect(engine.originTrainingFactor(business)).toBe(1);
    expect(engine.originEquipmentFactor(business, 'kart-regional')).toBe(1);
    expect(moveCost(business, 'kart-international')).toBe(HUB_RULES.MOVE_COST.italia);
  });
});

describe('família de mecânicos: treino e equipamento do kart, menos dinheiro em troca', () => {
  const rule = ORIGIN_RULES['mechanic-parent'];
  const mechanic = careerOf('mechanic-parent');
  const humble = careerOf('humble');

  it('o treino rende mais, a carreira toda', () => {
    expect(rule.TRAINING_FACTOR).toBeGreaterThan(1);
    expect(engine.birthTrainingFactor(mechanic)).toBeCloseTo(engine.birthTrainingFactor(humble) * rule.TRAINING_FACTOR, 10);
    expect(engine.birthTrainingFactor(atSeason(mechanic, 12))).toBeCloseTo(engine.birthTrainingFactor(atSeason(humble, 12)) * rule.TRAINING_FACTOR, 10);
  });

  it('o equipamento custa menos no kart, e só no kart', () => {
    expect(rule.KART_EQUIPMENT_FACTOR).toBeLessThan(1);
    for (const category of engine.CATEGORIES) {
      expect(engine.originEquipmentFactor(mechanic, category.id), category.id).toBe(category.vehicle === 'kart' ? rule.KART_EQUIPMENT_FACTOR : 1);
    }
    const table = RUNNING_COSTS.EQUIPMENT_PER_SEASON['kart-regional'];
    expect(engine.seasonRunningCosts('kart-regional', 'sao-paulo', engine.originEquipmentFactor(mechanic, 'kart-regional')).equipment).toBe(
      table * rule.KART_EQUIPMENT_FACTOR,
    );
    // A etapa cobra o que a conta mostra.
    const totals = settleRound(mechanic, 1, entry(12)).finance.seasonTotals;
    expect(totals.equipment).toBe(-Math.round((table * rule.KART_EQUIPMENT_FACTOR) / mechanic.calendar.length));
    expect(settleRound(humble, 1, entry(12)).finance.seasonTotals.equipment).toBe(-Math.round(table / humble.calendar.length));
  });

  it('em troca, menos economias e ajuda mais curta', () => {
    expect(rule.SAVINGS_FACTOR).toBeLessThan(1);
    expect(rule.SUPPORT_SEASONS).toBeLessThan(0);
    expect(mechanic.finance.cash).toBeLessThan(humble.finance.cash);
    expect((mechanic.birth as Birth).support.seasons).toBe((humble.birth as Birth).support.seasons + rule.SUPPORT_SEASONS);
  });

  it('não tem janela: nada de contatos, comparação nem desconfiança dos patrocinadores', () => {
    expect(engine.originWindowOpen(mechanic)).toBe(false);
    expect(engine.originContactsInterest(mechanic)).toBe(0);
    expect(engine.originSeasonReputation(mechanic, 20, 40)).toBe(40);
    expect(engine.originSponsorTier(mechanic, 3)).toBe(3);
  });
});

describe('nascer em outro país: a mudança para fora custa menos, o comércio do bairro paga menos', () => {
  const rule = ORIGIN_RULES.abroad;
  const abroad = careerOf('abroad');
  const humble = careerOf('humble');

  it('nasce fora e cresce no Brasil: a cidade, a região e o começo são os do sorteio', () => {
    const [mine, theirs] = [abroad.birth as Birth, humble.birth as Birth];
    expect(mine.hometownId).toBe(theirs.hometownId);
    expect(mine.region).toBe(theirs.region);
    expect(abroad.hub.id).toBe('sao-paulo');
    expect(abroad.categoryId).toBe('kart-regional');
    expect(engine.getPlayer(abroad).nationality).toBe(ABROAD);
  });

  it('a mudança para um polo de fora do país custa menos; dentro do país, nada muda', () => {
    expect(rule.FOREIGN_MOVE_FACTOR).toBeLessThan(1);
    expect(moveCost(abroad, 'kart-international')).toBe(Math.round(HUB_RULES.MOVE_COST.italia * rule.FOREIGN_MOVE_FACTOR));
    expect(moveCost(abroad, 'f3')).toBe(Math.round(HUB_RULES.MOVE_COST.inglaterra * rule.FOREIGN_MOVE_FACTOR));
    expect(moveCost(abroad, 'kart-national')).toBe(0);
    expect(engine.originMoveFactor(abroad, 'sao-paulo')).toBe(1);
  });

  it('o comércio do bairro (porte 1) paga menos; os portes de cima pagam igual', () => {
    expect(rule.LOCAL_SPONSOR_VALUE).toBeLessThan(1);
    const charisma = engine.sponsorValueFactor(abroad);
    expect(charisma).toBe(engine.sponsorValueFactor(humble));
    expect(engine.sponsorValueFactor(abroad, 1)).toBeCloseTo(charisma * rule.LOCAL_SPONSOR_VALUE, 10);
    expect(engine.sponsorValueFactor(abroad, 2)).toBe(charisma);
    expect(engine.sponsorValueFactor(abroad, 3)).toBe(charisma);
    // A proposta montada sai com o valor menor.
    const seed = 99;
    const [mine, theirs] = [engine.buildSponsor(abroad, 1, seed), engine.buildSponsor(humble, 1, seed)];
    expect(mine.name).toBe(theirs.name);
    expect(mine.perSeason).toBeLessThan(theirs.perSeason);
    expect(engine.buildSponsor(abroad, 2, seed).perSeason).toBe(engine.buildSponsor(humble, 2, seed).perSeason);
  });

  it('não mexe em dinheiro da família, reputação, treino nem equipamento', () => {
    expect(abroad.finance.cash).toBe(humble.finance.cash);
    expect(abroad.reputation).toBe(humble.reputation);
    expect(engine.birthTrainingFactor(abroad)).toBe(engine.birthTrainingFactor(humble));
    expect(engine.originEquipmentFactor(abroad, 'kart-regional')).toBe(1);
  });
});

describe('o herdeiro é imune: as regras de origem são só do fundador', () => {
  // O herdeiro tem `origin: racer-parent` desde a Fase 6; um fundador com a mesma origem não é herdeiro.
  const founder = careerOf('racer-parent');
  const heir = asHeir(founder);
  const humble: CareerState = { ...founder, birth: { ...(founder.birth as Birth), origin: 'humble' } };

  it('para o herdeiro, todo leitor responde como para a família humilde', () => {
    expect(engine.isHeirBirth(heir.birth as Birth)).toBe(true);
    expect(engine.isHeirBirth(founder.birth as Birth)).toBe(false);
    expect(engine.originRules(founder)).toBe(engine.originRule('racer-parent'));
    expect(engine.originRules(heir)).toBe(engine.originRule('humble'));
    expect(engine.originWindowOpen(heir)).toBe(false);
    expect(engine.originContactsInterest(heir)).toBe(0);
    expect(engine.originSeasonReputation(heir, 20, 40)).toBe(40);
    expect(engine.originStartingReputation(heir.birth as Birth)).toBe(STARTING_REPUTATION);
  });

  it('e os sistemas que leem a origem dão ao herdeiro o mesmo que à família humilde', () => {
    const category = engine.getCategory('kart-regional');
    for (const team of heir.teams) expect(engine.targetInterest(heir, category, team, 4)).toBe(engine.targetInterest(humble, category, team, 4));
    expect(engine.updateMarketInterest(heir, 1)).toEqual(engine.updateMarketInterest(humble, 1));
    expect(engine.birthTrainingFactor(heir)).toBe(engine.birthTrainingFactor(humble));
    expect(settleRound(heir, 1, entry(5)).finance).toEqual(settleRound(humble, 1, entry(5)).finance);
    expect(moveCost(heir, 'kart-international')).toBe(moveCost(humble, 'kart-international'));
  });

  it('nenhuma origem vale depois da sucessão, nem numa carreira sem nascimento sorteado', () => {
    for (const origin of PREMIUM_ORIGINS) {
      const c = careerOf(origin);
      // Outro personagem assumiu: o nascimento guardado é de quem saiu (`activeBirth` devolve null).
      const successor: CareerState = { ...c, birth: { ...(c.birth as Birth), driverId: 'quem-saiu' } };
      expect(engine.originRules(successor), origin).toBe(engine.originRule('humble'));
      expect(engine.originRules({ ...c, birth: null }), origin).toBe(engine.originRule('humble'));
    }
  });

  it('o apoio de um parente nos negócios (Fase 6) não abre a janela de quem não é da família de empresários', () => {
    const relative: Sponsor = familySupport(10_000, 3, { id: 'family-business-tio', name: 'Empresa do tio' });
    const c: CareerState = { ...humble, sponsors: [...humble.sponsors, relative] };
    expect(engine.originWindowOpen(c)).toBe(false);
    expect(engine.originWindowOpen({ ...heir, sponsors: [...heir.sponsors, relative] })).toBe(false);
  });
});

describe('simulador: --origin', () => {
  it('sem a opção, a carreira e o relatório são os de sempre; com ela, a amostra nasce com a origem pedida', () => {
    expect(createSimCareer(11)).toEqual(createSimCareer(11, 0, 'humble'));
    expect(createSimCareer(11).birth?.origin).toBe('humble');
    const abroad = createSimCareer(11, 0, 'abroad');
    expect(abroad.birth?.origin).toBe('abroad');
    expect(engine.getPlayer(abroad).nationality).toBe(SIM_ABROAD_NATIONALITY);
    for (const origin of PREMIUM_ORIGINS) expect(createSimCareer(11, 0, origin).birth?.origin, origin).toBe(origin);
  });

  it('o cabeçalho do relatório só fala da origem quando ela foi pedida', () => {
    const options = { seeds: 1, seasons: 1, firstSeed: 11, talent: 0 };
    const plain = formatReport(runSimulation(options).summary);
    const humble = formatReport(runSimulation({ ...options, origin: 'humble' }).summary);
    const mechanic = formatReport(runSimulation({ ...options, origin: 'mechanic-parent' }).summary);
    expect(humble).toBe(plain);
    expect(plain).not.toMatch(/origem:/);
    expect(mechanic).toMatch(/· origem: Família de mecânicos\n/);
    // Nenhuma linha a mais: só o fim da linha da política muda.
    expect(mechanic.split('\n').length).toBe(plain.split('\n').length);
  }, 120_000);

  it('a regra do interior continua valendo para todas as origens', () => {
    // A origem não tira ninguém do interior nem muda a equipe de quem nasce lá.
    for (const seed of SEEDS) {
      const humble = careerOf('humble', seed);
      for (const origin of PREMIUM_ORIGINS) {
        const c = careerOf(origin, seed);
        expect(engine.livesInInterior(c)).toBe(engine.livesInInterior(humble));
        if (c.birth?.region === 'interior') expect(c.contract.teamId).toBe(BIRTH.INTERIOR_TEAM_ID);
      }
    }
  });
});
