/**
 * Política de anúncios (Fase 9): quando um anúncio pode aparecer, e por que não pode. Funções puras:
 * recebem os fatos (flag do build, responsáveis, premium, o que está aberto na carreira) e respondem.
 * Quem junta os fatos e mostra o anúncio é a store da loja (`shopStore.ts`); nenhuma tela decide isso.
 *
 * As regras, na ordem em que são conferidas:
 * 1. a flag `ads` do build;
 * 2. tem de haver uma carreira aberta;
 * 3. NUNCA com corrida ao vivo, corrida interrompida à espera de retomada, fim de semana aberto
 *    (treino, classificação, grid, corrida e resultado, até a etapa ser concluída), sucessão a
 *    resolver ou momento marcante por ver. Vale pelo estado, não pela tela: com o fim de semana
 *    aberto o jogador ainda navega, e mesmo assim nada aparece. É a trava de "nenhum anúncio durante
 *    a corrida" (`tests/adPolicy.test.ts`);
 * 4. o modo de jogo: no desafio semanal não há anúncio nenhum, e nenhum anúncio com recompensa
 *    aparece onde a recompensa não vale (desafios e desafio semanal);
 * 5. os responsáveis (`adsGate`): anúncios bloqueados com o PIN;
 * 6. o premium não vê o anúncio entre temporadas (o anúncio com recompensa continua existindo para
 *    ele: a revisão de lance nunca sai sem anúncio);
 * 7. o consentimento, conforme `AD_POLICY.CONSENT_MODEL`;
 * 8. a frequência do anúncio entre temporadas (`AD_POLICY`).
 *
 * A idade de quem joga não entra em nenhuma regra: o anúncio é o mesmo para todos (`AD_PRIVACY`).
 */
import { AD_POLICY } from '@/config/store';
import type { CareerMode, CareerState } from '@/domain/schemas';
import { nextUnseenMilestone } from '@/engine';
import { adsGate, type GuardianState } from '@/persistence/guardian';

/** As recompensas que um anúncio pedido pelo jogador pode dar (cada uma tem a sua regra no motor). */
export const REWARDED_KINDS = ['sponsorOffer', 'recovery', 'momentRetry'] as const;
export type RewardedKind = (typeof REWARDED_KINDS)[number];

/** O anúncio entre temporadas, ou o anúncio com uma das recompensas. */
export type AdKind = 'interstitial' | RewardedKind;

export const AD_BLOCK_REASONS = [
  'flag-off',
  'no-career',
  'live-race',
  'race-resume',
  'weekend-open',
  'succession',
  'milestone',
  'mode',
  'guardian-blocked',
  'premium',
  'no-consent',
  'too-soon',
] as const;
export type AdBlockReason = (typeof AD_BLOCK_REASONS)[number];

/** O motivo em palavras, para a tela que precisar explicar (a maioria só esconde o botão). */
export const AD_BLOCK_TEXT: Readonly<Record<AdBlockReason, string>> = {
  'flag-off': 'Esta versão do jogo não tem anúncios.',
  'no-career': 'Não há carreira aberta.',
  'live-race': 'Nenhum anúncio aparece durante a corrida.',
  'race-resume': 'Há uma corrida interrompida à espera de retomada.',
  'weekend-open': 'Nenhum anúncio aparece com o fim de semana de corrida aberto.',
  succession: 'Antes, escolha quem assume a família.',
  milestone: 'Há um momento marcante da carreira por ver.',
  mode: 'Neste modo de jogo não há anúncio.',
  'guardian-blocked': 'Os anúncios estão bloqueados pelos responsáveis.',
  premium: 'Com o premium não há anúncio entre temporadas.',
  'no-consent': 'Os anúncios ainda não foram aceitos neste aparelho.',
  'too-soon': 'Ainda não é hora de um anúncio entre temporadas.',
};

/** O que a regra lê da carreira aberta. */
export interface AdCareerFacts {
  id: string;
  season: number;
  /** `career.weekend !== null`: do começo do fim de semana até a etapa ser concluída. */
  weekendOpen: boolean;
  succession: boolean;
  /** Há um momento marcante que o jogador ainda não viu (a tela dele toma o lugar das outras). */
  pendingMilestone: boolean;
  mode: CareerMode['kind'];
}

export function adCareerFacts(career: CareerState): AdCareerFacts {
  return {
    id: career.id,
    season: career.season,
    weekendOpen: career.weekend !== null,
    succession: Boolean(career.succession),
    pendingMilestone: nextUnseenMilestone(career) !== null,
    mode: career.gameMode.kind,
  };
}

/** O último anúncio entre temporadas mostrado neste aparelho: de que carreira e ao entrar em que temporada. */
export interface InterstitialMark {
  careerId: string;
  season: number;
}

export interface AdContext {
  /** A flag `ads` do build. */
  adsEnabled: boolean;
  /** O controle dos responsáveis e o consentimento, como estão no aparelho. */
  guardian: GuardianState;
  /** Premium de verdade: a flag do build e o direito no aparelho. */
  premium: boolean;
  /** A carreira aberta; null no menu principal. */
  career: AdCareerFacts | null;
  /** Há uma corrida ao vivo na store (`liveRace !== null`). */
  liveRace: boolean;
  /** Há uma corrida interrompida à espera da decisão do jogador (`raceResume !== null`). */
  raceResume: boolean;
  lastInterstitial: InterstitialMark | null;
  /** Só para os testes: sem ele, vale `AD_POLICY.CONSENT_MODEL`. */
  consentModel?: 'opt-in' | 'notice';
}

export interface AdDecision {
  allowed: boolean;
  /** Por que não pode; null quando pode. */
  reason: AdBlockReason | null;
}

const no = (reason: AdBlockReason): AdDecision => ({ allowed: false, reason });
const yes: AdDecision = { allowed: true, reason: null };

/**
 * O consentimento basta? No modelo 'opt-in', só com o aceite no cartão (é o que `adsGate` confere).
 * No 'notice' (só aviso), o anúncio aparece para quem ainda não respondeu, e quem recusou continua
 * sem anúncio: retirar o consentimento vale nos dois modelos.
 */
function consentAllows(guardian: GuardianState, model: 'opt-in' | 'notice'): boolean {
  return model === 'opt-in' ? adsGate(guardian) === 'allowed' : guardian.adConsent !== 'denied';
}

/**
 * A virada para a temporada em que a carreira está pode ter anúncio? As primeiras viradas da
 * carreira não têm nenhum, e depois há no máximo um a cada `INTERSTITIAL_EVERY_SEASONS` viradas. A
 * marca do último anúncio só conta para a carreira em que ele apareceu.
 */
export function interstitialDue(career: Pick<AdCareerFacts, 'id' | 'season'>, last: InterstitialMark | null): boolean {
  // A temporada 1 é a de estreia: chegar à temporada N é a virada de número N - 1.
  const turns = career.season - 1;
  if (turns <= AD_POLICY.INTERSTITIAL_SKIP_FIRST_SEASONS) return false;
  if (!last || last.careerId !== career.id) return true;
  // Marca de uma temporada à frente (outro slot da mesma carreira, mais adiantado): não segura o anúncio para sempre.
  if (last.season > career.season) return true;
  return career.season - last.season >= AD_POLICY.INTERSTITIAL_EVERY_SEASONS;
}

/** Um anúncio deste tipo pode aparecer agora? Com o motivo, quando não pode. */
export function canShowAd(kind: AdKind, ctx: AdContext): AdDecision {
  if (!ctx.adsEnabled) return no('flag-off');
  const career = ctx.career;
  if (!career) return no('no-career');

  if (ctx.liveRace) return no('live-race');
  if (ctx.raceResume) return no('race-resume');
  if (career.weekendOpen) return no('weekend-open');
  if (career.succession) return no('succession');
  if (career.pendingMilestone) return no('milestone');

  // O desafio semanal é igual para todos e dura uma temporada: nenhum anúncio. Nos desafios, a
  // recompensa não vale (o motor a recusa), então o anúncio que a daria também não aparece.
  if (career.mode === 'weekly' || (kind !== 'interstitial' && career.mode !== 'career')) return no('mode');

  if (adsGate(ctx.guardian) === 'blocked') return no('guardian-blocked');
  if (kind === 'interstitial' && ctx.premium) return no('premium');
  if (!consentAllows(ctx.guardian, ctx.consentModel ?? AD_POLICY.CONSENT_MODEL)) return no('no-consent');
  if (kind === 'interstitial' && !interstitialDue(career, ctx.lastInterstitial)) return no('too-soon');
  return yes;
}

/**
 * Fechando esta temporada, vai aparecer um anúncio antes da próxima? É o que a tela do fechamento
 * usa para avisar antes ("Antes da próxima temporada aparece um anúncio curto"): o anúncio nunca
 * chega de surpresa. Confere as mesmas regras de `canShowAd`, como elas estarão logo depois da
 * virada (temporada seguinte, sem fim de semana aberto); sucessão e momento marcante que surgirem
 * na virada ainda podem cancelar o anúncio, nunca o contrário.
 */
export function interstitialExpectedNextSeason(ctx: AdContext): boolean {
  if (!ctx.career) return false;
  const next: AdCareerFacts = { ...ctx.career, season: ctx.career.season + 1, weekendOpen: false, pendingMilestone: false };
  return canShowAd('interstitial', { ...ctx, career: next, liveRace: false, raceResume: false }).allowed;
}
