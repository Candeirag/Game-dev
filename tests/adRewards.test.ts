/**
 * Recompensas que o jogador resgata por escolha (Fase 9): mais uma proposta de patrocínio, recuperação
 * mais rápida de lesão e a ficha de revisão de lance. O motor não sabe o que é anúncio: recebe "o
 * jogador resgatou". O que estes testes travam:
 *
 * - a prévia é exatamente o que o resgate entrega, e a proposta extra não tem sorteio (sem pechincha);
 * - os limites por temporada, que viram zero quando a temporada muda, sem gancho na virada do ano;
 * - nada vale em desafio, no desafio semanal nem para o dirigente;
 * - sem `momentRetry` a corrida é a de sempre; com ele, o desfecho do lance sai de outro sorteio, com
 *   a mesma chance que a tela mostrou, e a sorte dos outros carros não muda;
 * - rever um lance que acabou em batida desfaz o abandono, a lesão e a rivalidade: a corrida é refeita
 *   com os mesmos comandos, e a carreira só recebe o resultado da corrida refeita;
 * - sem ficha não se revê, e o limite por corrida sai dos próprios comandos;
 * - o robô do simulador nunca resgata (o relatório não muda).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AD_REWARDS, INJURY_RULES } from '@/config/balance';
import { CareerStateSchema, type CareerMode, type CareerState, type Injury, type Sponsor } from '@/domain/schemas';
import { validateCareerIntegrity } from '@/persistence/integrity';
import { importCareer } from '@/persistence/saveService';
import { botMomentChoice } from '../sim/policy';
import {
  SPONSOR_PROFILES,
  adRewardsUsed,
  buildRaceContext,
  claimExtraSponsorOffer,
  claimFasterRecovery,
  completeWeekend,
  createRng,
  createWeekendRace,
  extraSponsorOfferPreview,
  fasterRecoveryPreview,
  getPlayer,
  grantMomentRetryToken,
  isRaceFinished,
  momentRetriesUsed,
  momentRetryCheck,
  momentRetryTokenAvailability,
  resolveEvent,
  rollInjury,
  runPractice,
  runQualifying,
  shortenInjury,
  spendMomentRetryToken,
  startNextSeason,
  startWeekend,
  stepRaceLap,
  type PlayerRaceInput,
  type RaceMoment,
  type RaceSimState,
} from './engineApi';
import { botOffseason, newCareer, playRound, playSeason, resolvePending } from './helpers';
import { DRY, raceSetup } from './raceSetup';

const fixture = (name: string): CareerState => importCareer(readFileSync(`tests/fixtures/v13/${name}.json`, 'utf8'));

/** Guarda o resultado de uma conta cara para os testes que a compartilham. */
function memo<T>(build: () => T): () => T {
  let cached: { value: T } | null = null;
  return () => {
    cached ??= { value: build() };
    return cached.value;
  };
}

/** Piloto estreante no kart, no começo da temporada, sem decisão pendente. */
const rookie = memo(() => resolvePending(newCareer(42)));

const SERIOUS: Injury = { description: 'Fratura no punho', severity: 'serious', roundsRemaining: 3 };
const withInjury = (career: CareerState, injury: Injury | null): CareerState => ({
  ...career,
  drivers: career.drivers.map((d) => (d.id === career.playerDriverId ? { ...d, injury } : d)),
});
const withTokens = (career: CareerState, momentRetryTokens: number): CareerState => ({ ...career, shop: { ...career.shop, momentRetryTokens } });
/** Zera os contadores da temporada, para os testes que precisam de mais de um resgate seguido. */
const withCountersCleared = (career: CareerState): CareerState => ({
  ...career,
  shop: { ...career.shop, adRewards: { season: career.season, sponsorOffers: 0, recoveries: 0 } },
});

const OTHER_MODES: Exclude<CareerMode, { kind: 'career' }>[] = [
  { kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'active', endedSeason: null },
  { kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'won', endedSeason: 1 },
  { kind: 'challenge', challengeId: 'topo-antes-dos-22', status: 'failed', endedSeason: 1 },
  { kind: 'weekly', week: 7, status: 'active', score: null },
  { kind: 'weekly', week: 7, status: 'finished', score: 120 },
];

/** O save continua válido: passa no schema sem perder nada e na verificação de integridade. */
function expectValidSave(career: CareerState): void {
  expect(CareerStateSchema.parse(career)).toEqual(career);
  expect(validateCareerIntegrity(career)).toEqual([]);
}

/* ------------------------------------------------------------------ */
/* Mais uma proposta de patrocínio                                     */
/* ------------------------------------------------------------------ */

describe('mais uma proposta de patrocínio', () => {
  it('a prévia é a proposta que vai para a mesa: mesmo cartão, mesmo patrocinador, mesmo valor', () => {
    const career = rookie();
    const preview = extraSponsorOfferPreview(career)!;
    expect(preview).not.toBeNull();
    expect(preview.sponsor.perSeason).toBeGreaterThan(0);
    expect(preview.replaces).toBeNull();

    const claimed = claimExtraSponsorOffer(career);
    expect(claimed.pendingEvents).toHaveLength(career.pendingEvents.length + 1);
    const card = claimed.pendingEvents.at(-1)!;
    expect(card.id).toBe(preview.eventId);
    expect(card.title.length).toBeGreaterThan(0);
    expect(card.definitionId).toBe(`story:sponsor:${preview.sponsor.profileId}`);
    expectValidSave(claimed);

    // Assinar entrega exatamente o patrocinador mostrado.
    const signed = resolveEvent(claimed, card.id, 'sign').career;
    expect(signed.sponsors).toEqual([...career.sponsors, preview.sponsor]);
    expect(signed.pendingEvents).toEqual(career.pendingEvents);
    expectValidSave(signed);
    // E a proposta pode ser recusada, como qualquer outra: nada muda nos patrocinadores.
    const refused = resolveEvent(claimed, card.id, 'refuse').career;
    expect(refused.sponsors).toEqual(career.sponsors);
    // A carreira segue jogável com o patrocinador novo, que paga como os outros.
    const played = playRound(signed);
    expect(played.rounds).toHaveLength(1);
    expect(played.finance.transactions.some((t) => t.key === 'sponsors' && t.label === preview.sponsor.name && t.amount > 0)).toBe(true);
  });

  it('a proposta extra não tem sorteio: assinar ou recusar, sem pechincha', () => {
    const claimed = claimExtraSponsorOffer(rookie());
    const card = claimed.pendingEvents.at(-1)!;
    expect(card.choices.map((c) => c.id)).toEqual(['sign', 'refuse']);
    for (const choice of card.choices) {
      expect(choice.outcomes, choice.id).toHaveLength(1);
      expect(choice.outcomes[0]!.probability, choice.id).toBe(1);
    }
    // A primeira escolha continua sendo a natural (é a que o robô e os testes escolhem).
    expect(card.choices[0]!.outcomes[0]!.effects.some((e) => e.type === 'addSponsor')).toBe(true);
  });

  it('é determinística: a mesma carreira mostra sempre a mesma proposta, e olhar não muda nada', () => {
    const career = rookie();
    const before = structuredClone(career);
    const first = extraSponsorOfferPreview(career);
    for (let i = 0; i < 5; i++) expect(extraSponsorOfferPreview(career)).toEqual(first);
    expect(career).toEqual(before);
    expect(claimExtraSponsorOffer(career)).toEqual(claimExtraSponsorOffer(career));
    // Outra carreira (outra semente), outra sorte: nem todas dão o mesmo patrocinador.
    const names = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => extraSponsorOfferPreview({ ...career, seed })?.sponsor.name));
    expect(names.size).toBeGreaterThan(1);
  });

  it('uma por temporada: depois do resgate não há outra, e o contador fica gravado', () => {
    const career = rookie();
    expect(adRewardsUsed(career)).toEqual({ sponsorOffers: 0, recoveries: 0 });
    const claimed = claimExtraSponsorOffer(career);
    expect(claimed.shop.adRewards).toEqual({ season: career.season, sponsorOffers: 1, recoveries: 0 });
    expect(adRewardsUsed(claimed).sponsorOffers).toBe(AD_REWARDS.SPONSOR_OFFERS_PER_SEASON);
    const answered = resolvePending(claimed, 1);
    expect(extraSponsorOfferPreview(answered)).toBeNull();
    expect(() => claimExtraSponsorOffer(answered)).toThrow('Não há proposta de patrocínio a mais');
    // A recuperação de lesão tem o contador dela: um resgate não gasta o outro.
    expect(fasterRecoveryPreview(withInjury(answered, SERIOUS))).not.toBeNull();
  });

  it('uma proposta de cada vez: com outra ainda sem resposta, a extra espera', () => {
    const claimed = withCountersCleared(claimExtraSponsorOffer(rookie()));
    expect(claimed.pendingEvents.some((e) => e.definitionId.startsWith('story:sponsor:'))).toBe(true);
    expect(extraSponsorOfferPreview(claimed)).toBeNull();
    expect(() => claimExtraSponsorOffer(claimed)).toThrow();
    // Respondida a primeira, a seguinte é de outro patrocinador.
    expect(extraSponsorOfferPreview(resolvePending(claimed, 1))).not.toBeNull();
  });

  it('cada patrocinador aparece uma vez por personagem: as propostas extras nunca repetem texto', () => {
    let career = rookie();
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      const preview = extraSponsorOfferPreview(career);
      if (!preview) break;
      seen.push(preview.sponsor.profileId ?? '');
      // Recusa (a segunda escolha) e zera o contador, para pedir outra na mesma temporada.
      career = withCountersCleared(resolvePending(claimExtraSponsorOffer(career), 1));
      expect(career.story.seen.some((s) => s.key === `sponsor:${preview.sponsor.profileId}`)).toBe(true);
    }
    expect(seen.length).toBeGreaterThan(3);
    expect(new Set(seen).size).toBe(seen.length);
    // O estreante do kart atrai o comércio do bairro: as propostas acabam quando os perfis acabam.
    const tier1 = SPONSOR_PROFILES.filter((p) => p.tier === 1 && !p.chainOnly).length;
    expect(seen.length).toBeLessThanOrEqual(tier1);
    expect(extraSponsorOfferPreview(career)).toBeNull();
  });

  it('com as cotas cheias, a prévia diz quem sai para o patrocinador maior entrar', () => {
    // Nos monopostos de entrada o piloto bem colocado atrai uma empresa regional (porte 2).
    const free: CareerState = { ...withCountersCleared(resolvePending(fixture('historia-rival-do-kart-nas-formulas'))), sponsors: [] };
    const sample = extraSponsorOfferPreview(free)!;
    expect(sample.sponsor.tier).toBe(2);
    expect(sample.replaces).toBeNull();
    const small = (n: number): Sponsor => ({
      id: `pequeno-${n}`,
      name: `Mercadinho ${n}`,
      tier: 1,
      perSeason: 1000 * n,
      podiumBonus: 0,
      endSeason: free.season,
      satisfaction: 60,
      targetPosition: 15,
    });
    const full: CareerState = { ...free, sponsors: [small(3), small(1), small(2)] };
    const preview = extraSponsorOfferPreview(full)!;
    expect(preview.sponsor.tier).toBe(2);
    expect(preview.replaces).toBe('Mercadinho 1');
    const claimed = claimExtraSponsorOffer(full);
    const signed = resolveEvent(claimed, preview.eventId, 'sign').career;
    expect(signed.sponsors).toEqual([small(3), small(2), preview.sponsor]);
    // Com as cotas cheias de patrocinadores do mesmo porte, ninguém sai: não há proposta.
    const equal: CareerState = { ...free, sponsors: [1, 2, 3].map((n) => ({ ...small(n), tier: 2 })) };
    expect(extraSponsorOfferPreview(equal)).toBeNull();
  });

  it('só entre etapas, com a temporada aberta', () => {
    const career = rookie();
    const weekend = startWeekend(career);
    expect(extraSponsorOfferPreview(weekend)).toBeNull();
    expect(() => claimExtraSponsorOffer(weekend)).toThrow();
    // Fechamento da temporada: a proposta extra é da temporada em curso, não do inverno.
    const closed = withCountersCleared(resolvePending(fixture('monoposto-fim-de-temporada')));
    expect(closed.offseason).not.toBeNull();
    expect(extraSponsorOfferPreview(closed)).toBeNull();
  });

  it('resgatar não mexe na sorte da corrida seguinte', () => {
    const career = rookie();
    const plain = playRound(career);
    const refused = playRound(resolvePending(claimExtraSponsorOffer(career), 1));
    expect(refused.rounds.at(-1)!.race).toEqual(plain.rounds.at(-1)!.race);
    expect(refused.rounds.at(-1)!.qualifying).toEqual(plain.rounds.at(-1)!.qualifying);
  });
});

/* ------------------------------------------------------------------ */
/* Recuperar mais rápido de lesão                                      */
/* ------------------------------------------------------------------ */

describe('recuperação mais rápida de lesão', () => {
  it('a prévia diz quantas etapas faltam e quantas ficam, e o resgate entrega isso', () => {
    const career = withInjury(rookie(), SERIOUS);
    const preview = fasterRecoveryPreview(career);
    expect(preview).toEqual({ roundsNow: 3, roundsAfter: 3 - AD_REWARDS.RECOVERY_ROUNDS });
    const claimed = claimFasterRecovery(career);
    expect(getPlayer(claimed).injury).toEqual({ ...SERIOUS, roundsRemaining: preview!.roundsAfter });
    expect(claimed.shop.adRewards).toEqual({ season: career.season, sponsorOffers: 0, recoveries: 1 });
    // Só a lesão do jogador muda.
    expect(claimed.drivers.filter((d) => !d.isPlayer)).toEqual(career.drivers.filter((d) => !d.isPlayer));
    expect(claimed.finance).toEqual(career.finance);
    expectValidSave(claimed);
  });

  it('só com lesão de 2 etapas ou mais, e sempre sobra pelo menos 1', () => {
    const career = rookie();
    expect(fasterRecoveryPreview(career)).toBeNull();
    expect(() => claimFasterRecovery(career)).toThrow('Não há recuperação mais rápida');
    const oneLeft = withInjury(career, { description: 'Dor cervical', severity: 'minor', roundsRemaining: 1 });
    expect(fasterRecoveryPreview(oneLeft)).toBeNull();
    expect(() => claimFasterRecovery(oneLeft)).toThrow();
    for (let rounds = 2; rounds <= 5; rounds++) {
      const hurt = withInjury(career, { ...SERIOUS, roundsRemaining: rounds });
      const after = getPlayer(claimFasterRecovery(hurt)).injury!;
      expect(after.roundsRemaining, `${rounds} etapas`).toBe(Math.max(INJURY_RULES.MIN_ROUNDS, rounds - AD_REWARDS.RECOVERY_ROUNDS));
      expect(after.roundsRemaining).toBeGreaterThanOrEqual(1);
      expect(fasterRecoveryPreview(hurt)).toEqual({ roundsNow: rounds, roundsAfter: after.roundsRemaining });
    }
  });

  it('uma por temporada', () => {
    const claimed = claimFasterRecovery(withInjury(rookie(), { ...SERIOUS, roundsRemaining: 5 }));
    expect(getPlayer(claimed).injury!.roundsRemaining).toBe(4);
    expect(adRewardsUsed(claimed).recoveries).toBe(AD_REWARDS.RECOVERIES_PER_SEASON);
    expect(fasterRecoveryPreview(claimed)).toBeNull();
    expect(() => claimFasterRecovery(claimed)).toThrow();
    // A proposta de patrocínio tem o contador dela.
    expect(extraSponsorOfferPreview(claimed)).not.toBeNull();
  });

  it('o piloto volta uma etapa antes: a lesão grave de 2 etapas vira 1 e ele corre a etapa seguinte à do descanso', () => {
    const hurt = withInjury(rookie(), { ...SERIOUS, roundsRemaining: 2 });
    // Sem a recompensa: fora por duas etapas.
    const slow = playRound(playRound(hurt));
    expect(slow.rounds.every((r) => !r.race.entries.some((e) => e.driverId === hurt.playerDriverId))).toBe(true);
    // Com ela: fora por uma, corre a segunda.
    const fast = playRound(playRound(claimFasterRecovery(hurt)));
    const raced = fast.rounds.map((r) => r.race.entries.some((e) => e.driverId === hurt.playerDriverId));
    expect(raced).toEqual([false, true]);
  });

  it('só entre etapas, com a temporada aberta (no inverno toda lesão cura sozinha)', () => {
    const hurt = withInjury(rookie(), SERIOUS);
    expect(fasterRecoveryPreview(startWeekend(hurt))).toBeNull();
    const closed = withInjury(withCountersCleared(fixture('monoposto-fim-de-temporada')), SERIOUS);
    expect(closed.offseason).not.toBeNull();
    expect(fasterRecoveryPreview(closed)).toBeNull();
    expect(() => claimFasterRecovery(closed)).toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Contadores, modos e o robô                                          */
/* ------------------------------------------------------------------ */

describe('limites por temporada e modos', () => {
  it('os contadores de uma temporada que já passou contam zero, sem ninguém zerar na virada', () => {
    const career = rookie();
    const stale: CareerState = { ...career, shop: { ...career.shop, adRewards: { season: career.season - 1, sponsorOffers: 9, recoveries: 9 } } };
    expect(adRewardsUsed(stale)).toEqual({ sponsorOffers: 0, recoveries: 0 });
    expect(extraSponsorOfferPreview(stale)).toEqual(extraSponsorOfferPreview(career));
    // O primeiro resgate da temporada nova regrava os dois contadores com a temporada certa.
    expect(claimFasterRecovery(withInjury(stale, SERIOUS)).shop.adRewards).toEqual({ season: career.season, sponsorOffers: 0, recoveries: 1 });
    expect(claimExtraSponsorOffer(stale).shop.adRewards).toEqual({ season: career.season, sponsorOffers: 1, recoveries: 0 });
  });

  it('numa carreira de verdade, o que foi gasto num ano volta no ano seguinte', () => {
    let career = claimFasterRecovery(withInjury(rookie(), { ...SERIOUS, roundsRemaining: 2 }));
    career = resolvePending(claimExtraSponsorOffer(career));
    expect(adRewardsUsed(career)).toEqual({ sponsorOffers: 1, recoveries: 1 });
    const choice = botOffseason(playSeason(career));
    const next = startNextSeason(choice.career, choice.offerId);
    expect(next.season).toBe(career.season + 1);
    // Ninguém mexeu no registro: ele ainda traz a temporada passada, e por isso vale zero.
    expect(next.shop.adRewards).toEqual({ season: career.season, sponsorOffers: 1, recoveries: 1 });
    expect(adRewardsUsed(next)).toEqual({ sponsorOffers: 0, recoveries: 0 });
    expect(fasterRecoveryPreview(withInjury(resolvePending(next), SERIOUS))).toEqual({ roundsNow: 3, roundsAfter: 2 });
    expectValidSave(next);
  });

  it('nada vale em desafio nem no desafio semanal', () => {
    for (const gameMode of OTHER_MODES) {
      const career: CareerState = withTokens(withInjury({ ...rookie(), gameMode }, SERIOUS), 0);
      const label = `${gameMode.kind}/${gameMode.status}`;
      expect(extraSponsorOfferPreview(career), label).toBeNull();
      expect(fasterRecoveryPreview(career), label).toBeNull();
      expect(() => claimExtraSponsorOffer(career), label).toThrow();
      expect(() => claimFasterRecovery(career), label).toThrow();
      const availability = momentRetryTokenAvailability(career);
      expect(availability.allowed, label).toBe(false);
      expect(availability.reason, label).toContain('desafio');
      expect(() => grantMomentRetryToken(career), label).toThrow('desafio');
    }
  });

  it('nem para o dirigente, nem com a carreira encerrada ou a sucessão por resolver', () => {
    const executive = withCountersCleared(resolvePending(fixture('dirigente-no-meio-da-temporada')));
    expect(executive.mode).toBe('executive');
    const retired: CareerState = { ...rookie(), status: 'retired' };
    for (const career of [executive, retired]) {
      expect(extraSponsorOfferPreview(career)).toBeNull();
      expect(fasterRecoveryPreview(withInjury(career, SERIOUS))).toBeNull();
      expect(momentRetryTokenAvailability(career).allowed).toBe(false);
    }
    // Sucessão por resolver, ainda no carro: o motivo é a sucessão.
    const succession: CareerState = { ...rookie(), succession: fixture('sucessao-com-varios-filhos').succession };
    expect(succession.succession).not.toBeNull();
    expect(extraSponsorOfferPreview(succession)).toBeNull();
    expect(fasterRecoveryPreview(withInjury(succession, SERIOUS))).toBeNull();
    expect(momentRetryTokenAvailability(succession).reason).toContain('herdeiro');
  });

  it('o robô do simulador nunca resgata, e o motor não sabe o que é anúncio nem premium', () => {
    for (const file of readdirSync('sim').filter((name) => name.endsWith('.ts'))) {
      const source = readFileSync(`sim/${file}`, 'utf8');
      expect(source, file).not.toMatch(/claimExtraSponsorOffer|claimFasterRecovery|grantMomentRetryToken|spendMomentRetryToken|momentRetry/);
    }
    const engine = readFileSync('src/engine/shop/adRewards.ts', 'utf8');
    expect(engine).not.toMatch(/config\/store|featureFlags|entitlements|platform\//);
    expect(engine).not.toMatch(/PREMIUM_WITHOUT_AD/);
  });
});

/* ------------------------------------------------------------------ */
/* Lesões: os números mudaram de lugar, não de valor                   */
/* ------------------------------------------------------------------ */

describe('números da lesão em INJURY_RULES', () => {
  it('a tabela guarda os valores de sempre', () => {
    expect(INJURY_RULES).toEqual({ SERIOUS_SHARE: 0.35, SERIOUS_ROUNDS: [2, 5], MINOR_ROUNDS: [1, 2], HEALTH_PARTNER_ROUNDS: 1, MIN_ROUNDS: 1 });
  });

  it('o sorteio da lesão dá as mesmas gravidades e durações', () => {
    const drawn = Array.from({ length: 4000 }, (_, i) => rollInjury(i + 1));
    const serious = drawn.filter((i) => i.severity === 'serious');
    const minor = drawn.filter((i) => i.severity === 'minor');
    expect(serious.length / drawn.length).toBeGreaterThan(0.32);
    expect(serious.length / drawn.length).toBeLessThan(0.38);
    expect([...new Set(serious.map((i) => i.roundsRemaining))].sort()).toEqual([2, 3, 4, 5]);
    expect([...new Set(minor.map((i) => i.roundsRemaining))].sort()).toEqual([1, 2]);
  });

  it('semente a semente, a lesão é a que a conta antiga (com os números soltos) dava', () => {
    // A conta de antes de os números irem para a tabela, copiada como estava.
    const before = (seed: number) => {
      const rng = createRng(seed);
      const serious = rng.next() < 0.35;
      rng.next(); // o sorteio da descrição
      return { severity: serious ? 'serious' : 'minor', roundsRemaining: serious ? 2 + Math.floor(rng.next() * 4) : 1 + Math.floor(rng.next() * 2) };
    };
    for (let seed = 1; seed <= 4000; seed++) {
      const { severity, roundsRemaining } = rollInjury(seed);
      expect({ severity, roundsRemaining }, `semente ${seed}`).toEqual(before(seed));
    }
  });

  it('encurtar nunca cura na hora', () => {
    expect(shortenInjury(SERIOUS, 1).roundsRemaining).toBe(2);
    expect(shortenInjury(SERIOUS, 9).roundsRemaining).toBe(INJURY_RULES.MIN_ROUNDS);
    expect(shortenInjury({ ...SERIOUS, roundsRemaining: 1 }, 1)).toEqual({ ...SERIOUS, roundsRemaining: 1 });
  });
});

/* ------------------------------------------------------------------ */
/* Ficha de revisão                                                    */
/* ------------------------------------------------------------------ */

describe('ficha de revisão de lance', () => {
  it('ganha antes da corrida, até o máximo; gasta uma de cada vez', () => {
    const career = rookie();
    expect(career.shop.momentRetryTokens).toBe(0);
    expect(momentRetryTokenAvailability(career)).toEqual({ allowed: true, tokens: 0, reason: null });
    let held = career;
    for (let i = 1; i <= AD_REWARDS.MOMENT_RETRY_TOKENS_MAX; i++) {
      held = grantMomentRetryToken(held);
      expect(held.shop.momentRetryTokens).toBe(i);
    }
    expectValidSave(held);
    const full = momentRetryTokenAvailability(held);
    expect(full.allowed).toBe(false);
    expect(full.reason).toContain('já está guardada');
    expect(() => grantMomentRetryToken(held)).toThrow('já está guardada');

    const spent = spendMomentRetryToken(held);
    expect(spent.shop.momentRetryTokens).toBe(AD_REWARDS.MOMENT_RETRY_TOKENS_MAX - 1);
    expect(() => spendMomentRetryToken(career)).toThrow('Sem ficha');
    // Só a ficha muda.
    expect({ ...held, shop: career.shop }).toEqual(career);
  });

  it('a ficha fica guardada de uma etapa para a outra (não expira)', () => {
    const held = grantMomentRetryToken(rookie());
    expect(playRound(held).shop.momentRetryTokens).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* O sorteio do lance revisto                                          */
/* ------------------------------------------------------------------ */

const kart = raceSetup('kart-regional');
const carOf = (state: RaceSimState, driverId: string) => state.cars.find((c) => c.driverId === driverId)!;

describe('lance revisto: outro sorteio, mesma chance', () => {
  it('sem o campo, a corrida é byte a byte a de sempre', () => {
    for (const seed of [1, 2, 3]) {
      const start = kart.start(seed);
      const input: PlayerRaceInput = { mode: 'balanced', moment: { option: 'inside' } };
      const plain = stepRaceLap(start, kart.ctx, input);
      // Valores que não são um número de revisão valem como ausência do campo.
      for (const momentRetry of [undefined, 0, -1, 1.5, Number.NaN]) {
        expect(stepRaceLap(start, kart.ctx, { ...input, ...(momentRetry === undefined ? {} : { momentRetry }) }), `semente ${seed}, ${momentRetry}`).toEqual(
          plain,
        );
      }
    }
  });

  it('numa volta sem lance, o campo não faz nada', () => {
    let state = kart.start(5);
    state = stepRaceLap(state, kart.ctx, { mode: 'balanced', auto: true });
    while (state.pendingMoment) state = stepRaceLap(state, kart.ctx, { mode: 'balanced', auto: true });
    const plain = stepRaceLap(state, kart.ctx, { mode: 'balanced', auto: true });
    expect(stepRaceLap(state, kart.ctx, { mode: 'balanced', auto: true, momentRetry: 1 })).toEqual(plain);
  });

  it('a revisão é determinística pelo número, e cada número tem a sua sorte', () => {
    const start = kart.start(3);
    const retried = (momentRetry: number) => stepRaceLap(start, kart.ctx, { mode: 'balanced', moment: { option: 'inside' }, momentRetry });
    expect(retried(1)).toEqual(retried(1));
    expect(retried(2)).toEqual(retried(2));
    const outcomes = Array.from({ length: 30 }, (_, i) => retried(i + 1).moments[0]!.success);
    expect(new Set(outcomes).size).toBe(2);
  });

  it('a chance mostrada é a que resolve: a revisão acerta na proporção da chance da opção', () => {
    const start = kart.start(3);
    const moment = start.pendingMoment!;
    expect(moment.kind).toBe('start');
    const TRIES = 600;
    for (const option of moment.options) {
      let wins = 0;
      for (let n = 1; n <= TRIES; n++) {
        const record = stepRaceLap(start, kart.ctx, { mode: 'balanced', moment: { option: option.id }, momentRetry: n }).moments[0]!;
        // O registro guarda a chance que a tela mostrou, e ela não muda com a revisão.
        expect(record.chance).toBe(option.chance);
        expect(record.option).toBe(option.id);
        expect(record.auto).toBe(false);
        wins += record.success ? 1 : 0;
      }
      // Três desvios-padrão de uma proporção em 600 tentativas, com folga.
      const tolerance = 3 * Math.sqrt((option.chance * (1 - option.chance)) / TRIES) + 0.01;
      expect(Math.abs(wins / TRIES - option.chance), `${option.id}: ${wins}/${TRIES} com chance ${option.chance}`).toBeLessThan(tolerance);
    }
  });

  it('o sorteio da revisão é o mesmo para qualquer opção: se a mais difícil dá certo, as mais fáceis também dão', () => {
    const start = kart.start(4);
    const options = [...start.pendingMoment!.options].sort((a, b) => a.chance - b.chance);
    let checked = 0;
    for (let n = 1; n <= 60; n++) {
      const won = options.map((o) => stepRaceLap(start, kart.ctx, { mode: 'balanced', moment: { option: o.id }, momentRetry: n }).moments[0]!.success);
      for (let i = 1; i < won.length; i++) {
        if (won[i - 1]) {
          expect(won[i], `revisão ${n}`).toBe(true);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('a revisão não mexe na sorte dos outros carros', () => {
    // O jogador larga em último: o lance dele não alcança a metade da frente do grid.
    const order = [...kart.drivers.map((d) => d.id).filter((id) => id !== kart.playerId), kart.playerId];
    for (const seed of [1, 2, 3, 4]) {
      const start = kart.start(seed, DRY, undefined, order);
      const input: PlayerRaceInput = { mode: 'balanced', moment: { option: 'inside' } };
      const first = stepRaceLap(start, kart.ctx, input);
      let changed = 0;
      for (let n = 1; n <= 12; n++) {
        const again = stepRaceLap(start, kart.ctx, { ...input, momentRetry: n });
        for (const car of first.cars.filter((c) => c.grid <= 10))
          expect(carOf(again, car.driverId), `semente ${seed}, revisão ${n}, ${car.driverId}`).toEqual(car);
        if (again.moments[0]!.success !== first.moments[0]!.success) changed++;
      }
      // E mesmo assim o desfecho do lance do jogador muda de uma revisão para outra.
      expect(changed, `semente ${seed}`).toBeGreaterThan(0);
    }
  });

  it('momentRetriesUsed soma as revisões guardadas nos comandos', () => {
    expect(momentRetriesUsed([])).toBe(0);
    expect(momentRetriesUsed([{ mode: 'balanced' }, { mode: 'aggressive', moment: null }])).toBe(0);
    expect(momentRetriesUsed([{ mode: 'balanced', momentRetry: 1 }, { mode: 'balanced' }, { mode: 'balanced', momentRetry: 2 }])).toBe(3);
    expect(
      momentRetriesUsed([
        { mode: 'balanced', momentRetry: 0 },
        { mode: 'balanced', momentRetry: -3 },
        { mode: 'balanced', momentRetry: 0.5 },
      ]),
    ).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* Rever um lance na carreira                                          */
/* ------------------------------------------------------------------ */

/** Como a store joga: um comando por volta, guardados na ordem. */
interface Drive {
  race: RaceSimState;
  steps: PlayerRaceInput[];
  /** O lance que estava aberto antes de cada comando (null nas voltas sem lance). */
  asked: (RaceMoment | null)[];
}

/** Sempre a opção mais arriscada de cada lance, com o engenheiro automático. */
function boldInput(race: RaceSimState): PlayerRaceInput {
  return { mode: 'balanced', auto: true, pit: null, moment: race.pendingMoment ? botMomentChoice(race.pendingMoment, 'bold') : null };
}

/** Corre a etapa aberta até a bandeirada. Com `replay`, repete esses comandos antes de seguir com a política arriscada. */
function drive(career: CareerState, replay: readonly PlayerRaceInput[] = []): Drive {
  const ctx = buildRaceContext(career);
  let race = createWeekendRace(career);
  const steps: PlayerRaceInput[] = [];
  const asked: (RaceMoment | null)[] = [];
  while (!isRaceFinished(race)) {
    const input = replay[steps.length] ?? boldInput(race);
    asked.push(race.pendingMoment);
    race = stepRaceLap(race, ctx, input);
    steps.push(input);
  }
  return { race, steps, asked };
}

/** Refaz a corrida com os primeiros `keep` comandos e para na decisão do lance, como a store faz ao rever. */
function rewind(career: CareerState, steps: readonly PlayerRaceInput[], keep: number): RaceSimState {
  const ctx = buildRaceContext(career);
  let race = createWeekendRace(career);
  for (const input of steps.slice(0, keep)) race = stepRaceLap(race, ctx, input);
  return race;
}

function atRace(career: CareerState): CareerState {
  return runQualifying(runPractice(startWeekend(career), 'setup'), 'balanced');
}

/** Título da mensagem que avisa de uma rivalidade nova com este piloto. */
function rivalryTitle(career: CareerState, driverId: string): string {
  const rival = career.drivers.find((d) => d.id === driverId)!;
  return `Rivalidade nova: ${rival.firstName} ${rival.lastName}`;
}

const playerEntry = (career: CareerState) => career.rounds.at(-1)!.race.entries.find((e) => e.driverId === career.playerDriverId)!;

/**
 * Procura uma etapa em que o último lance do jogador acaba em batida com toque num rival, com lesão,
 * e em que a primeira revisão do mesmo lance não acaba em abandono nem em toque. Trocar a semente da
 * carreira troca a sorte da corrida sem precisar criar outra carreira.
 */
const crashStory = memo(() => {
  const base = withTokens(rookie(), 1);
  for (let seed = 1; seed <= 600; seed++) {
    const career = atRace({ ...base, seed });
    const crashed = drive(career);
    const moment = crashed.race.moments.at(-1);
    const me = crashed.race.cars.find((c) => c.driverId === career.playerDriverId)!;
    if (moment?.outcome !== 'retired' || !moment.contact || !me.injured) continue;
    const check = momentRetryCheck(career, crashed.race, crashed.steps);
    if (!check.allowed) continue;
    const answer: PlayerRaceInput = { ...crashed.steps[check.keepSteps]!, momentRetry: check.retry };
    const revised = drive(career, [...crashed.steps.slice(0, check.keepSteps), answer]);
    const again = revised.race.moments.find((m) => m.lap === moment.lap)!;
    if (again.outcome === 'retired' || again.contact) continue;
    // Na corrida refeita, nenhum outro lance toca no mesmo rival: o que sobrar de rivalidade seria dele.
    if (revised.race.moments.some((m) => m.contact && m.rivalId === moment.rivalId)) continue;
    if (revised.race.cars.find((c) => c.driverId === career.playerDriverId)!.status !== 'running') continue;
    return { career, crashed, moment, check, answer, revised, again };
  }
  throw new Error('Nenhuma batida com lesão e toque em 600 sementes: a busca precisa de mais sementes.');
});

describe('rever um lance que acabou em batida', () => {
  it('a batida, sem revisão, deixa abandono, lesão e rivalidade na carreira', () => {
    const { career, crashed, moment } = crashStory();
    const after = completeWeekend(career, crashed.race);
    expect(playerEntry(after).status).toBe('dnf');
    expect(playerEntry(after).injured).toBe(true);
    expect(getPlayer(after).injury).not.toBeNull();
    expect(after.relations.rivalryLog.some((r) => r.driverId === moment.rivalId && r.lap === moment.lap)).toBe(true);
    expect(after.relations.rivalries[moment.rivalId!] ?? 0).toBeGreaterThan(career.relations.rivalries[moment.rivalId!] ?? 0);
    expect(after.inbox.some((m) => m.title === rivalryTitle(career, moment.rivalId!))).toBe(true);
  });

  it('pode ser revisto: é o último lance, deu errado, há ficha e o limite da corrida não foi usado', () => {
    const { career, crashed, moment, check } = crashStory();
    expect(check).toEqual({ allowed: true, reason: null, moment, keepSteps: moment.lap - 1, retry: 1 });
    expect(moment.success).toBe(false);
    expect(momentRetriesUsed(crashed.steps)).toBe(0);
    expect(career.shop.momentRetryTokens).toBe(1);
  });

  it('a corrida refeita para na mesma decisão, com as mesmas opções e as mesmas chances', () => {
    const { career, crashed, moment, check } = crashStory();
    const reopened = rewind(career, crashed.steps, check.keepSteps);
    expect(reopened.currentLap).toBe(moment.lap - 1);
    // O lance reaberto é o mesmo de antes: a chance que a tela mostra na revisão é a da primeira vez.
    const original = crashed.asked[check.keepSteps]!;
    expect(original).not.toBeNull();
    expect(reopened.pendingMoment).toEqual(original);
    expect(reopened.pendingMoment!.lap).toBe(moment.lap);
    expect(reopened.pendingMoment!.kind).toBe(moment.kind);
    expect(reopened.pendingMoment!.options.find((o) => o.id === moment.option)!.chance).toBe(moment.chance);
    // Sem o número da revisão, a mesma resposta daria a mesma batida (o sorteio da primeira tentativa).
    const ctx = buildRaceContext(career);
    const same = stepRaceLap(reopened, ctx, crashed.steps[check.keepSteps]!);
    expect(same.moments.at(-1)).toEqual(moment);
  });

  it('a revisão desfaz tudo o que a batida causou: abandono, lesão e rivalidade', () => {
    const { career, moment, answer, revised, again, check } = crashStory();
    // Mesmo lance, mesma opção, mesma chance; outro desfecho.
    expect(answer.momentRetry).toBe(1);
    expect(again).toMatchObject({ lap: moment.lap, kind: moment.kind, option: moment.option, chance: moment.chance, auto: moment.auto });
    expect(again.outcome).not.toBe('retired');
    // Os comandos de antes do lance são os mesmos.
    expect(revised.steps.slice(0, check.keepSteps)).toEqual(crashStory().crashed.steps.slice(0, check.keepSteps));

    // A store gasta a ficha antes de refazer; a carreira só recebe a corrida refeita.
    const spent = spendMomentRetryToken(career);
    const after = completeWeekend(spent, revised.race);
    expect(after.shop.momentRetryTokens).toBe(0);
    expect(playerEntry(after).status).toBe('finished');
    expect(playerEntry(after).injured).toBe(false);
    expect(getPlayer(after).injury).toBeNull();
    expect(after.succession).toBeNull();
    expect(after.status).toBe('active');
    // A rivalidade do toque nunca foi gravada: nem o registro, nem a mensagem, nem os pontos.
    expect(after.relations.rivalryLog.some((r) => r.lap === moment.lap && r.driverId === moment.rivalId)).toBe(false);
    expect(after.relations.rivalryLog.some((r) => r.driverId === moment.rivalId)).toBe(false);
    expect(after.relations.rivalries[moment.rivalId!] ?? 0).toBeLessThanOrEqual(career.relations.rivalries[moment.rivalId!] ?? 0);
    expect(after.inbox.some((m) => m.title === rivalryTitle(career, moment.rivalId!))).toBe(false);
    // O resultado gravado é o da corrida refeita, com o lance revisto no lugar do que bateu.
    expect(after.rounds.at(-1)!.race.moments.find((m) => m.lap === moment.lap)).toEqual(again);
    expectValidSave(after);
    // E a carreira segue jogável.
    expect(playRound(after).rounds).toHaveLength(2);
  });

  it('refazer com os mesmos comandos e o mesmo número dá sempre a mesma corrida', () => {
    const { career, revised } = crashStory();
    expect(drive(career, revised.steps).race).toEqual(revised.race);
  });

  it('um lance por corrida: depois da revisão, nem com outra ficha', () => {
    const { career, revised, check } = crashStory();
    expect(momentRetriesUsed(revised.steps)).toBe(AD_REWARDS.MOMENT_RETRIES_PER_RACE);
    // Para na volta do lance revisto (que deu errado de novo ou não): a resposta é a mesma.
    const ctx = buildRaceContext(career);
    const justAfter = stepRaceLap(rewind(career, revised.steps, check.keepSteps), ctx, revised.steps[check.keepSteps]!);
    for (const [race, steps] of [
      [justAfter, revised.steps.slice(0, check.keepSteps + 1)],
      [revised.race, revised.steps],
    ] as const) {
      const second = momentRetryCheck(withTokens(career, 5), race, steps);
      expect(second.allowed).toBe(false);
      if (!race.moments.at(-1)!.success) expect(second.reason).toContain('por corrida');
    }
  });
});

describe('quando o lance não pode ser revisto', () => {
  it('sem ficha não se revê', () => {
    const { career, crashed, moment } = crashStory();
    const check = momentRetryCheck(withTokens(career, 0), crashed.race, crashed.steps);
    expect(check).toEqual({ allowed: false, reason: 'Sem ficha de revisão de lance.', moment, keepSteps: 0, retry: 0 });
  });

  it('lance que deu certo não se revê, nem corrida sem lance', () => {
    const base = withTokens(rookie(), 1);
    let won = 0;
    for (let seed = 1; seed <= 40 && won < 3; seed++) {
      const career = atRace({ ...base, seed });
      const fresh = createWeekendRace(career);
      const none = momentRetryCheck(career, fresh, []);
      expect(none.allowed).toBe(false);
      expect(none.moment).toBeNull();
      const ctx = buildRaceContext(career);
      // A opção mais segura da largada: acerta quase sempre.
      const input: PlayerRaceInput = { mode: 'balanced', moment: botMomentChoice(fresh.pendingMoment!, 'safe') };
      const lap1 = stepRaceLap(fresh, ctx, input);
      const record = lap1.moments.at(-1)!;
      const check = momentRetryCheck(career, lap1, [input]);
      expect(check.allowed, `semente ${seed}`).toBe(!record.success);
      if (record.success) {
        expect(check.reason).toContain('deu certo');
        won++;
      }
    }
    expect(won).toBe(3);
  });

  it('só vale para a corrida aberta desta etapa', () => {
    const { career, crashed } = crashStory();
    // Corrida de outra etapa (outra semente de sessão).
    const other = atRace({ ...withTokens(rookie(), 1), seed: career.seed + 1 });
    expect(momentRetryCheck(other, crashed.race, crashed.steps).allowed).toBe(false);
    // Etapa já encerrada: o resultado está na carreira e não há o que refazer.
    const done = completeWeekend(career, crashed.race);
    const late = momentRetryCheck(withTokens(done, 1), crashed.race, crashed.steps);
    expect(late.allowed).toBe(false);
    expect(late.reason).toContain('em andamento');
    // Antes da corrida (treino) também não.
    expect(momentRetryCheck(startWeekend(withTokens(rookie(), 1)), crashed.race, crashed.steps).allowed).toBe(false);
    // Comandos que não chegam à volta do lance.
    expect(momentRetryCheck(career, crashed.race, crashed.steps.slice(0, crashStory().moment.lap - 1)).allowed).toBe(false);
  });

  it('nem em desafio, nem no desafio semanal', () => {
    const { career, crashed } = crashStory();
    for (const gameMode of OTHER_MODES) {
      const check = momentRetryCheck({ ...career, gameMode }, crashed.race, crashed.steps);
      expect(check.allowed, gameMode.kind).toBe(false);
      expect(check.reason, gameMode.kind).toContain('desafio');
    }
  });
});
