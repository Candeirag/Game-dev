/**
 * O que a carreira nova vai ser (Fase 9), lido e escrito no endereço das duas telas da criação
 * (`/new` e `/new/piloto`): a origem e o país do premium, um desafio ou o desafio semanal. Fica na
 * URL para recarregar a página, voltar do formulário do piloto ao nascimento e seguir de uma tela
 * para a outra sem gravar nada fora do rascunho do nascimento.
 *
 * Sem nada na URL vale a carreira de sempre (família humilde, Brasil): o endereço e as telas do jogo
 * grátis ficam como eram. A URL só diz o que o jogador pediu; quem confere o direito (o premium) é a
 * store, logo antes de a carreira nascer (`premiumRequirement`).
 */
import type { ChallengeId } from '@/data/challenges';
import { NATIONALITIES } from '@/data/rules';
import type { Birth, BirthOrigin } from '@/domain/schemas';
import { PLAYER_DRIVER_ID, applyOrigin, challengeBirth, challengeMode, drawBirth, isBirthOrigin, isChallengeId, weeklyChallengeSeed } from '@/engine';

/** O país de quem não nasce fora: o da carreira de sempre. */
export const HOME_COUNTRY = 'BR';

/** O plano da carreira nova. */
export type BirthPlan =
  | {
      kind: 'career';
      origin: BirthOrigin;
      /** O país de nascimento: só em "Nascer em outro país" (null enquanto nenhum foi escolhido). */
      country: string | null;
    }
  | { kind: 'challenge'; challengeId: ChallengeId }
  | { kind: 'weekly'; week: number };

/** A carreira de sempre: o plano de quem não pediu nada. */
export const DEFAULT_PLAN: BirthPlan = { kind: 'career', origin: 'humble', country: null };

/** Os países em que se pode nascer fora do Brasil, na ordem da lista de nacionalidades. */
export function abroadCountries(): readonly { code: string; name: string }[] {
  return NATIONALITIES.filter((n) => n.code !== HOME_COUNTRY);
}

function abroadCountry(value: string | null): string | null {
  return value !== null && abroadCountries().some((n) => n.code === value) ? value : null;
}

/** Lê o plano do endereço. O que não se entende (origem, país, desafio ou semana inválidos) volta ao padrão. */
export function birthPlanFrom(params: URLSearchParams): BirthPlan {
  const week = params.get('semanal');
  if (week !== null) {
    const parsed = Number(week);
    return Number.isInteger(parsed) && parsed >= 0 && week.trim() !== '' ? { kind: 'weekly', week: parsed } : DEFAULT_PLAN;
  }
  const challenge = params.get('desafio');
  if (challenge !== null) return isChallengeId(challenge) ? { kind: 'challenge', challengeId: challenge } : DEFAULT_PLAN;
  const origin = params.get('origem');
  if (origin === null || !isBirthOrigin(origin) || origin === 'humble') return DEFAULT_PLAN;
  return { kind: 'career', origin, country: origin === 'abroad' ? abroadCountry(params.get('pais')) : null };
}

/** O trecho `?…` do endereço que guarda o plano ('' para a carreira de sempre). */
export function birthSearch(plan: BirthPlan): string {
  if (plan.kind === 'weekly') return `?semanal=${plan.week}`;
  if (plan.kind === 'challenge') return `?desafio=${plan.challengeId}`;
  if (plan.origin === 'humble') return '';
  return plan.origin === 'abroad' && plan.country ? `?origem=abroad&pais=${plan.country}` : `?origem=${plan.origin}`;
}

/** A nacionalidade com que a carreira nasce neste plano. */
export function planNationality(plan: BirthPlan): string {
  return plan.kind === 'career' && plan.origin === 'abroad' && plan.country ? plan.country : HOME_COUNTRY;
}

/** O plano pede o premium? (A store confere de novo, com o direito de verdade, ao criar a carreira.) */
export function planNeedsPremium(plan: BirthPlan): boolean {
  return plan.kind !== 'career' || plan.origin !== 'humble';
}

/** O plano está pronto para seguir ao formulário do piloto? Só falta algo em "Nascer em outro país" sem país. */
export function planReady(plan: BirthPlan): boolean {
  return !(plan.kind === 'career' && plan.origin === 'abroad' && plan.country === null);
}

/**
 * O nascimento que a carreira deste plano vai ter, como a tela o mostra: o sorteado com a origem
 * escolhida por cima, o do desafio (o de nascer com pouco muda a família) ou o da semana. É a mesma
 * conta que `createCareer` faz; com a família humilde, o próprio nascimento sorteado.
 */
export function planBirth(plan: BirthPlan, seed: number, attempt: number): Birth {
  if (plan.kind === 'weekly') return drawBirth(weeklyChallengeSeed(plan.week), 0, PLAYER_DRIVER_ID);
  const drawn = drawBirth(seed, attempt, PLAYER_DRIVER_ID);
  if (plan.kind === 'challenge') return challengeBirth(drawn, challengeMode(plan.challengeId));
  return applyOrigin(drawn, plan.origin);
}

/** O nome do país de nascimento deste plano ("Brasil" fora de "Nascer em outro país"). */
export function planCountryName(plan: BirthPlan): string | null {
  const code = plan.kind === 'career' && plan.origin === 'abroad' ? plan.country : HOME_COUNTRY;
  return code === null ? null : (NATIONALITIES.find((n) => n.code === code)?.name ?? code);
}
