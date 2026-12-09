/**
 * Política de anúncios (Fase 9): quando um anúncio pode aparecer. É a trava de "nenhum anúncio
 * durante a corrida": cada motivo de recusa tem o seu teste, e a varredura do fim confere que não
 * existe combinação de carreira aberta em que um anúncio passe com a corrida ou o fim de semana em
 * andamento.
 */
import { describe, expect, it } from 'vitest';
import { AD_POLICY } from '@/config/store';
import type { CareerState } from '@/domain/schemas';
import { defaultGuardian, setAdConsent, type GuardianState } from '@/persistence/guardian';
import {
  AD_BLOCK_REASONS,
  AD_BLOCK_TEXT,
  REWARDED_KINDS,
  adCareerFacts,
  canShowAd,
  interstitialDue,
  interstitialExpectedNextSeason,
  type AdCareerFacts,
  type AdContext,
  type AdKind,
} from '@/store/adPolicy';
import { challengeMode, runPractice, runQualifying, startWeekend, weeklyMode } from './engineApi';
import { newCareer, resolvePending } from './helpers';

const KINDS: readonly AdKind[] = ['interstitial', ...REWARDED_KINDS];

const consented: GuardianState = setAdConsent(defaultGuardian(), 'granted');

/** Uma carreira entre etapas, numa temporada em que o anúncio entre temporadas já cabe. */
const openCareer: AdCareerFacts = {
  id: 'career-1',
  season: AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS + 2,
  weekendOpen: false,
  succession: false,
  pendingMilestone: false,
  mode: 'career',
};

/** Tudo liberado: a flag ligada, o consentimento dado, sem premium, carreira entre etapas. */
function ctx(change: Partial<AdContext> = {}, career: Partial<AdCareerFacts> = {}): AdContext {
  return {
    adsEnabled: true,
    guardian: consented,
    premium: false,
    career: { ...openCareer, ...career },
    liveRace: false,
    raceResume: false,
    lastInterstitial: null,
    ...change,
  };
}

describe('quando um anúncio pode aparecer', () => {
  it('com tudo liberado, os quatro tipos passam', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx()), kind).toEqual({ allowed: true, reason: null });
  });

  it('todo motivo de recusa tem um texto, sem gênero e sem apelo', () => {
    expect(Object.keys(AD_BLOCK_TEXT).sort()).toEqual([...AD_BLOCK_REASONS].sort());
    for (const reason of AD_BLOCK_REASONS) expect(AD_BLOCK_TEXT[reason].length, reason).toBeGreaterThan(10);
  });
});

describe('cada motivo de recusa', () => {
  it('flag-off: sem a flag `ads` do build, nenhum anúncio', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({ adsEnabled: false })).reason, kind).toBe('flag-off');
  });

  it('no-career: no menu principal não há anúncio (nunca ao abrir o jogo)', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({ career: null })).reason, kind).toBe('no-career');
  });

  it('live-race: nenhum anúncio com a corrida ao vivo', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({ liveRace: true })).reason, kind).toBe('live-race');
  });

  it('race-resume: nenhum anúncio com uma corrida interrompida à espera de retomada', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({ raceResume: true })).reason, kind).toBe('race-resume');
  });

  it('weekend-open: nenhum anúncio do começo do fim de semana até a etapa ser concluída', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({}, { weekendOpen: true })).reason, kind).toBe('weekend-open');
  });

  it('succession: nenhum anúncio com a sucessão a resolver', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({}, { succession: true })).reason, kind).toBe('succession');
  });

  it('milestone: nenhum anúncio com um momento marcante por ver', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({}, { pendingMilestone: true })).reason, kind).toBe('milestone');
  });

  it('mode: no desafio semanal não há anúncio nenhum; nos desafios, nenhum anúncio com recompensa (ela não vale lá)', () => {
    for (const kind of KINDS) expect(canShowAd(kind, ctx({}, { mode: 'weekly' })).reason, kind).toBe('mode');
    for (const kind of REWARDED_KINDS) expect(canShowAd(kind, ctx({}, { mode: 'challenge' })).reason, kind).toBe('mode');
    // O anúncio entre temporadas de um desafio segue as regras de sempre.
    expect(canShowAd('interstitial', ctx({}, { mode: 'challenge' })).allowed).toBe(true);
  });

  it('guardian-blocked: os responsáveis bloquearam os anúncios, com ou sem consentimento', () => {
    for (const adConsent of ['unasked', 'granted', 'denied'] as const) {
      const guardian: GuardianState = { ...defaultGuardian(), ads: 'blocked', adConsent };
      for (const kind of KINDS) expect(canShowAd(kind, ctx({ guardian })).reason, `${kind} ${adConsent}`).toBe('guardian-blocked');
    }
  });

  it('premium: o premium não vê o anúncio entre temporadas, e o anúncio com recompensa continua existindo para ele', () => {
    expect(canShowAd('interstitial', ctx({ premium: true })).reason).toBe('premium');
    for (const kind of REWARDED_KINDS) expect(canShowAd(kind, ctx({ premium: true })).allowed, kind).toBe(true);
    // Para o premium não importa o consentimento: o anúncio entre temporadas nem chega a ser cogitado.
    expect(canShowAd('interstitial', ctx({ premium: true, guardian: defaultGuardian() })).reason).toBe('premium');
  });

  it('no-consent: no modelo de aceite, sem o aceite não há anúncio', () => {
    expect(AD_POLICY.CONSENT_MODEL).toBe('opt-in');
    for (const adConsent of ['unasked', 'denied'] as const) {
      const guardian: GuardianState = { ...defaultGuardian(), adConsent };
      for (const kind of KINDS) expect(canShowAd(kind, ctx({ guardian })).reason, `${kind} ${adConsent}`).toBe('no-consent');
    }
  });

  it('no-consent: no modelo de aviso, só quem recusou fica sem anúncio (retirar o consentimento vale sempre)', () => {
    const notice = (adConsent: GuardianState['adConsent']) =>
      canShowAd('interstitial', ctx({ consentModel: 'notice', guardian: { ...defaultGuardian(), adConsent } }));
    expect(notice('unasked').allowed).toBe(true);
    expect(notice('granted').allowed).toBe(true);
    expect(notice('denied').reason).toBe('no-consent');
  });

  it('too-soon: as primeiras viradas da carreira não têm anúncio, e depois há no máximo um por intervalo', () => {
    const skip = AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS;
    const every = AD_POLICY.INTERSTITIAL_EVERY_SEASONS;
    // Chegar à temporada N é a virada N - 1: as `skip` primeiras ficam sem anúncio.
    for (let season = 1; season <= skip + 1; season++) expect(canShowAd('interstitial', ctx({}, { season })).reason, `temporada ${season}`).toBe('too-soon');
    expect(canShowAd('interstitial', ctx({}, { season: skip + 2 })).allowed).toBe(true);
    // Depois de um anúncio nesta carreira, o seguinte espera o intervalo.
    const shown = { careerId: openCareer.id, season: 10 };
    for (let season = 10; season < 10 + every; season++) {
      expect(canShowAd('interstitial', ctx({ lastInterstitial: shown }, { season })).reason, `temporada ${season}`).toBe('too-soon');
    }
    expect(canShowAd('interstitial', ctx({ lastInterstitial: shown }, { season: 10 + every })).allowed).toBe(true);
    // A marca é da carreira em que o anúncio apareceu: outra carreira não herda a espera.
    expect(canShowAd('interstitial', ctx({ lastInterstitial: { careerId: 'career-2', season: 10 } }, { season: 10 })).allowed).toBe(true);
    // Uma marca de temporada à frente (outra cópia da carreira, mais adiantada) não segura o anúncio para sempre.
    expect(interstitialDue({ id: 'career-1', season: 5 }, { careerId: 'career-1', season: 9 })).toBe(true);
    // A frequência é só do anúncio entre temporadas.
    for (const kind of REWARDED_KINDS) expect(canShowAd(kind, ctx({ lastInterstitial: shown }, { season: 10 })).allowed, kind).toBe(true);
  });
});

describe('nenhum anúncio durante a corrida (a trava)', () => {
  it('em nenhuma combinação um anúncio passa com corrida ao vivo, corrida a retomar, fim de semana aberto, sucessão ou momento marcante', () => {
    const bools = [false, true];
    let checked = 0;
    for (const kind of KINDS)
      for (const premium of bools)
        for (const adConsent of ['unasked', 'granted', 'denied'] as const)
          for (const ads of ['allowed', 'blocked'] as const)
            for (const mode of ['career', 'challenge', 'weekly'] as const)
              for (const model of ['opt-in', 'notice'] as const)
                for (const liveRace of bools)
                  for (const raceResume of bools)
                    for (const weekendOpen of bools)
                      for (const succession of bools)
                        for (const pendingMilestone of bools) {
                          const guardian: GuardianState = { ...defaultGuardian(), ads, adConsent };
                          const decision = canShowAd(
                            kind,
                            ctx({ premium, guardian, liveRace, raceResume, consentModel: model }, { mode, weekendOpen, succession, pendingMilestone }),
                          );
                          checked++;
                          if (liveRace || raceResume || weekendOpen || succession || pendingMilestone) expect(decision.allowed).toBe(false);
                          // Quem recusou ou teve os anúncios bloqueados nunca vê anúncio, em nenhum modelo.
                          if (ads === 'blocked' || adConsent === 'denied') expect(decision.allowed).toBe(false);
                          expect(decision.allowed).toBe(decision.reason === null);
                        }
    expect(checked).toBeGreaterThan(4000);
  });

  it('os fatos saem da carreira de verdade: o fim de semana aberto fecha a porta do treino até a etapa ser concluída', () => {
    const between = resolvePending(newCareer(2026));
    const facts = (career: CareerState): AdContext => ctx({ career: { ...adCareerFacts(career), season: openCareer.season } });
    expect(adCareerFacts(between)).toMatchObject({ id: between.id, season: 1, weekendOpen: false, succession: false, mode: 'career' });
    expect(canShowAd('recovery', facts(between)).allowed).toBe(true);

    const practice = startWeekend(between);
    const qualifying = runPractice(practice, 'setup');
    const grid = runQualifying(qualifying, 'balanced');
    for (const [name, career] of Object.entries({ practice, qualifying, grid })) {
      expect(adCareerFacts(career).weekendOpen, name).toBe(true);
      for (const kind of KINDS) expect(canShowAd(kind, facts(career)).reason, `${name} ${kind}`).toBe('weekend-open');
    }
  });

  it('os fatos leem o modo de jogo, a sucessão e o momento marcante da carreira', () => {
    const base = resolvePending(newCareer(77));
    expect(adCareerFacts({ ...base, gameMode: weeklyMode(3) }).mode).toBe('weekly');
    expect(adCareerFacts({ ...base, gameMode: challengeMode('sem-vermelho') }).mode).toBe('challenge');
    const heirless = { ...base, succession: { reason: 'death' } } as unknown as CareerState;
    expect(adCareerFacts(heirless).succession).toBe(true);
    const milestone = { id: 'm1', kind: 'first-win', season: 1, round: 1, title: 'Primeira vitória', text: 'Texto.', seen: false };
    const marked = { ...base, milestones: [milestone] } as unknown as CareerState;
    expect(adCareerFacts(marked).pendingMilestone).toBe(true);
    expect(adCareerFacts({ ...marked, milestones: [{ ...milestone, seen: true }] } as unknown as CareerState).pendingMilestone).toBe(false);
  });
});

describe('aviso do anúncio entre temporadas', () => {
  it('diz antes se a próxima virada terá anúncio, com as mesmas regras', () => {
    const skip = AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS;
    // No fechamento da temporada em que a virada seguinte já tem anúncio.
    const closing = ctx({}, { season: skip + 1, weekendOpen: false });
    expect(interstitialExpectedNextSeason(closing)).toBe(true);
    expect(interstitialExpectedNextSeason(ctx({}, { season: skip }))).toBe(false);
    expect(interstitialExpectedNextSeason({ ...closing, premium: true })).toBe(false);
    expect(interstitialExpectedNextSeason({ ...closing, adsEnabled: false })).toBe(false);
    expect(interstitialExpectedNextSeason({ ...closing, guardian: defaultGuardian() })).toBe(false);
    expect(interstitialExpectedNextSeason({ ...closing, career: null })).toBe(false);
    // Sucessão aberta agora continua aberta depois da virada: sem anúncio.
    expect(interstitialExpectedNextSeason(ctx({}, { season: skip + 1, succession: true }))).toBe(false);
  });
});
