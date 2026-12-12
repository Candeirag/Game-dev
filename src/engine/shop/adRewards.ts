/**
 * Recompensas que o jogador resgata por escolha (Fase 9): mais uma proposta de patrocínio, uma
 * recuperação mais rápida de lesão e a ficha que deixa rever um lance que deu errado.
 *
 * O motor não sabe o que é anúncio nem premium: recebe "o jogador resgatou" de quem conferiu o
 * direito (a store). O que ele garante:
 *
 * - **A prévia é o que se recebe.** `extraSponsorOfferPreview` e `fasterRecoveryPreview` dizem,
 *   antes do resgate, exatamente o que `claimExtraSponsorOffer` e `claimFasterRecovery` entregam. A
 *   proposta extra sai de um sorteio de nome próprio (`'ad-sponsor-offer'`), que não mexe em nenhum
 *   outro, e chega sem a opção de pechinchar: o que a tela mostrou é o que se assina ou se recusa.
 * - **Limites por temporada**, contados em `career.shop.adRewards`. Os contadores trazem a temporada
 *   em que valem: os de uma temporada que já passou contam zero, sem gancho na virada do ano.
 * - **A revisão de lance é uma nova tentativa, com a mesma chance.** A ficha é ganha antes da corrida
 *   (`grantMomentRetryToken`) e gasta durante (`spendMomentRetryToken`). A corrida é refeita com os
 *   mesmos comandos até a volta do lance, e a resposta leva `PlayerRaceInput.momentRetry`: o desfecho
 *   sai de outro sorteio (`'moment-retry'`, em `race/moments.ts`). Como nada da corrida chega à
 *   carreira antes de `completeWeekend`, um lance revisto que tinha acabado em batida leva junto o
 *   abandono, a lesão e a rivalidade: eles nunca foram gravados.
 * - **Só na carreira normal.** Em desafio e no desafio semanal todos partem do mesmo ponto, e nada
 *   daqui vale. O robô do simulador nunca resgata.
 */
import { AD_REWARDS } from '@/config/balance';
import type { CareerState, Injury, MomentRecord, PendingEvent, Sponsor } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { shortenInjury } from '../career/condition';
import { getPlayer } from '../career/selectors';
import { sessionSeed } from '../career/weekend';
import { hashSeed } from '../rng';
import type { PlayerRaceInput, RaceSimState } from '../simulation/race/types';
import { buildContext } from '../story/context';
import { markSeen } from '../story/memory';
import { sponsorOfferCard } from '../story/sponsorOffer';

/* ---------------- O que vale para as três ---------------- */

/**
 * Por que esta carreira não recebe recompensa nenhuma agora, ou null. As três são do piloto: o
 * dirigente não tem patrocínio pessoal, lesão nem lances.
 */
function careerBlock(career: CareerState): string | null {
  if (career.gameMode.kind !== 'career') return 'As recompensas não valem em desafios nem no desafio semanal.';
  if (career.status !== 'active') return 'A carreira está encerrada.';
  if (career.succession) return 'Escolha o herdeiro antes de continuar.';
  if (career.mode !== 'driver') return 'As recompensas são de quem está no carro.';
  return null;
}

/** Entre uma etapa e outra, com a temporada aberta e pelo menos uma etapa pela frente. */
function betweenRounds(career: CareerState): boolean {
  return career.weekend === null && career.offseason === null && career.nextRoundIndex < career.calendar.length;
}

/** Recompensas já resgatadas na temporada em curso (as de uma temporada anterior contam zero). */
export function adRewardsUsed(career: CareerState): { sponsorOffers: number; recoveries: number } {
  const { season, sponsorOffers, recoveries } = career.shop.adRewards;
  return season === career.season ? { sponsorOffers, recoveries } : { sponsorOffers: 0, recoveries: 0 };
}

/** A carreira com mais um resgate contado na temporada em curso. */
function withRewardCounted(career: CareerState, reward: 'sponsorOffers' | 'recoveries'): CareerState {
  const used = adRewardsUsed(career);
  return { ...career, shop: { ...career.shop, adRewards: { season: career.season, ...used, [reward]: used[reward] + 1 } } };
}

/* ---------------- Mais uma proposta de patrocínio ---------------- */

/** A proposta extra, como a tela a mostra antes de o jogador decidir resgatar. */
export interface ExtraSponsorOffer {
  /** Id do cartão que vai para a mesa no resgate. */
  eventId: string;
  /** O patrocinador como ele entra se o jogador assinar: nome, valor por temporada, bônus, meta e prazo. */
  sponsor: Sponsor;
  /** Com as cotas cheias, o patrocinador menor que sai para este entrar (o nome dele); senão, null. */
  replaces: string | null;
}

const isSponsorProposal = (event: PendingEvent) => event.definitionId.startsWith('story:sponsor:');

/**
 * Monta a proposta extra de agora: o cartão e o que ele entrega. Devolve null quando não há o que
 * oferecer. É pura e não tem acaso além da semente: a mesma carreira dá sempre a mesma proposta.
 */
function buildExtraSponsorOffer(career: CareerState): { offer: ExtraSponsorOffer; event: PendingEvent; key: string } | null {
  if (careerBlock(career) || !betweenRounds(career)) return null;
  const used = adRewardsUsed(career).sponsorOffers;
  if (used >= AD_REWARDS.SPONSOR_OFFERS_PER_SEASON) return null;
  // Uma proposta de cada vez: as duas disputariam a mesma cota, e a que fosse assinada por último
  // poderia não entrar, contra o que a prévia prometeu.
  if (career.pendingEvents.some(isSponsorProposal)) return null;

  // A última etapa disputada (0 no começo da temporada), como nas propostas de sempre.
  const round = career.nextRoundIndex;
  const built = sponsorOfferCard(buildContext(career, null, round), hashSeed(career.seed, career.season, round, 'ad-sponsor-offer', used));
  if (!built || career.pendingEvents.some((event) => event.id === built.event.id)) return null;

  // O que a recompensa entrega tem de estar escrito antes: fica a proposta como ela é (assinar ou
  // recusar). A pechincha é um sorteio, e nada que possa vir de um item pago dá sorteio (o premium
  // recebe esta proposta sem anúncio).
  const choices = built.event.choices.filter((choice) => choice.outcomes.every((outcome) => outcome.probability >= 1));
  const effects = choices.flatMap((choice) => choice.outcomes.flatMap((outcome) => outcome.effects));
  const signed = effects.find((effect) => effect.type === 'addSponsor');
  if (signed?.type !== 'addSponsor') return null;
  const removed = effects.find((effect) => effect.type === 'removeSponsor');
  const replaced = removed?.type === 'removeSponsor' ? career.sponsors.find((sponsor) => sponsor.id === removed.sponsorId) : undefined;
  const event: PendingEvent = { ...built.event, choices };
  return { offer: { eventId: event.id, sponsor: signed.sponsor, replaces: replaced?.name ?? null }, event, key: built.key };
}

/**
 * A proposta de patrocínio a mais que o jogador pode pôr na mesa agora, ou null: sem patrocinador
 * novo para este piloto (cotas cheias sem um maior interessado, fora da meta, perfis esgotados),
 * limite da temporada atingido, outra proposta ainda sem resposta, fora do intervalo entre etapas
 * ou modo que não permite.
 */
export function extraSponsorOfferPreview(career: CareerState): ExtraSponsorOffer | null {
  return buildExtraSponsorOffer(career)?.offer ?? null;
}

/**
 * Põe na mesa a proposta mostrada por `extraSponsorOfferPreview` e conta o resgate na temporada. O
 * cartão é uma decisão pendente como as outras: o jogador assina ou recusa, e o patrocinador entra
 * na memória do personagem (não volta a aparecer).
 */
export function claimExtraSponsorOffer(career: CareerState): CareerState {
  const built = buildExtraSponsorOffer(career);
  if (!built) throw new Error('Não há proposta de patrocínio a mais para receber agora.');
  const withCard = markSeen({ ...career, pendingEvents: [...career.pendingEvents, built.event] }, [built.key], built.event.round);
  return withRewardCounted(withCard, 'sponsorOffers');
}

/* ---------------- Recuperar mais rápido de lesão ---------------- */

/** A lesão do jogador depois da recuperação mais rápida, ou null se ela não pode ser encurtada agora. */
function fasterRecovery(career: CareerState): { now: Injury; after: Injury } | null {
  if (careerBlock(career) || !betweenRounds(career)) return null;
  if (adRewardsUsed(career).recoveries >= AD_REWARDS.RECOVERIES_PER_SEASON) return null;
  const now = getPlayer(career).injury;
  if (!now) return null;
  const after = shortenInjury(now, AD_REWARDS.RECOVERY_ROUNDS);
  // Uma lesão que já está no mínimo não tem o que encurtar.
  return after.roundsRemaining < now.roundsRemaining ? { now, after } : null;
}

/**
 * Quantas etapas de recuperação faltam e quantas ficam com a recompensa, ou null: sem lesão, lesão
 * que já está na última etapa, limite da temporada atingido, fora do intervalo entre etapas (no
 * inverno toda lesão cura sozinha) ou modo que não permite.
 */
export function fasterRecoveryPreview(career: CareerState): { roundsNow: number; roundsAfter: number } | null {
  const recovery = fasterRecovery(career);
  return recovery ? { roundsNow: recovery.now.roundsRemaining, roundsAfter: recovery.after.roundsRemaining } : null;
}

/** Encurta a lesão do jogador como `fasterRecoveryPreview` mostrou e conta o resgate na temporada. */
export function claimFasterRecovery(career: CareerState): CareerState {
  const recovery = fasterRecovery(career);
  if (!recovery) throw new Error('Não há recuperação mais rápida para receber agora.');
  const drivers = career.drivers.map((driver) => (driver.id === career.playerDriverId ? { ...driver, injury: recovery.after } : driver));
  return withRewardCounted({ ...career, drivers }, 'recoveries');
}

/* ---------------- Rever um lance que deu errado ---------------- */

/**
 * O piloto pode guardar mais uma ficha de revisão? O motor não vê se há corrida aberta (ela não está
 * no save): quem garante que a ficha é pedida antes da largada, nunca durante, é a store.
 */
export function momentRetryTokenAvailability(career: CareerState): { allowed: boolean; tokens: number; reason: string | null } {
  const tokens = career.shop.momentRetryTokens;
  const blocked = careerBlock(career);
  if (blocked) return { allowed: false, tokens, reason: blocked };
  if (tokens >= AD_REWARDS.MOMENT_RETRY_TOKENS_MAX)
    return { allowed: false, tokens, reason: 'A ficha de revisão já está guardada: use-a numa corrida antes de pedir outra.' };
  return { allowed: true, tokens, reason: null };
}

/** Guarda uma ficha de revisão de lance (ganha antes da corrida). */
export function grantMomentRetryToken(career: CareerState): CareerState {
  const availability = momentRetryTokenAvailability(career);
  if (!availability.allowed) throw new Error(availability.reason ?? 'Não é possível guardar uma ficha de revisão agora.');
  return { ...career, shop: { ...career.shop, momentRetryTokens: availability.tokens + 1 } };
}

/** Gasta uma ficha de revisão. A store chama junto com `momentRetryCheck`, antes de refazer a corrida. */
export function spendMomentRetryToken(career: CareerState): CareerState {
  if (career.shop.momentRetryTokens < 1) throw new Error('Sem ficha de revisão de lance.');
  return { ...career, shop: { ...career.shop, momentRetryTokens: career.shop.momentRetryTokens - 1 } };
}

/** Número da revisão que um comando da corrida carrega (0 quando o lance foi resolvido uma vez só). */
function retryOf(step: PlayerRaceInput | undefined): number {
  const retry = step?.momentRetry;
  return retry !== undefined && Number.isInteger(retry) && retry > 0 ? retry : 0;
}

/**
 * Lances revistos numa corrida, pela lista dos comandos dados até aqui. Cada comando guarda quantas
 * vezes o lance dele foi revisto, então a conta sobrevive a fechar e reabrir o jogo no meio da
 * corrida (os comandos são o que a retomada guarda).
 */
export function momentRetriesUsed(steps: readonly PlayerRaceInput[]): number {
  return steps.reduce((total, step) => total + retryOf(step), 0);
}

/** O que `momentRetryCheck` responde. */
export interface MomentRetryCheck {
  allowed: boolean;
  /** Por que não pode (texto para a tela), ou null quando pode. */
  reason: string | null;
  /** O lance que seria revisto: o último da corrida. Null se a corrida ainda não teve lance. */
  moment: MomentRecord | null;
  /**
   * Quantos comandos do começo de `steps` ficam como estão. A corrida refeita com eles para na
   * decisão do lance, com as mesmas opções e as mesmas chances de antes.
   */
  keepSteps: number;
  /** Valor de `PlayerRaceInput.momentRetry` para o comando que responde ao lance reaberto. */
  retry: number;
}

/**
 * O último lance do jogador nesta corrida pode ser revisto? Só um lance que deu errado, com ficha
 * guardada, dentro do limite por corrida e numa carreira normal. `race` é a corrida aberta desta
 * etapa e `steps`, os comandos que levaram a ela (um por volta, na ordem).
 *
 * Para rever, a store gasta a ficha (`spendMomentRetryToken`), refaz a corrida com os primeiros
 * `keepSteps` comandos e, na resposta ao lance reaberto, manda `momentRetry: retry`. Entre refazer e
 * responder, ela precisa lembrar que a resposta é uma revisão (também ao retomar uma corrida
 * interrompida): sem o número, o lance sairia do sorteio da primeira tentativa.
 */
export function momentRetryCheck(career: CareerState, race: RaceSimState, steps: readonly PlayerRaceInput[]): MomentRetryCheck {
  const moment = race.moments[race.moments.length - 1] ?? null;
  const no = (reason: string): MomentRetryCheck => ({ allowed: false, reason, moment, keepSteps: 0, retry: 0 });
  const blocked = careerBlock(career);
  if (blocked) return no(blocked);
  const weekend = career.weekend;
  // Depois de `completeWeekend` o resultado já está na carreira: não há mais o que refazer.
  if (weekend?.phase !== 'race' || race.seed !== sessionSeed(career, weekend.round, 'race')) return no('Não há corrida desta etapa em andamento.');
  if (!moment) return no('Esta corrida ainda não teve um lance.');
  if (moment.success) return no('O último lance deu certo: não há o que rever.');
  // O comando da volta do lance tem de estar na lista (um por volta, desde a largada): é ele que será refeito.
  const answered = steps[moment.lap - 1];
  if (!answered) return no('Os comandos desta corrida não correspondem a ela.');
  if (momentRetriesUsed(steps) >= AD_REWARDS.MOMENT_RETRIES_PER_RACE)
    return no(`Limite de ${counted(AD_REWARDS.MOMENT_RETRIES_PER_RACE, 'lance revisto', 'lances revistos')} por corrida.`);
  if (career.shop.momentRetryTokens < 1) return no('Sem ficha de revisão de lance.');
  return { allowed: true, reason: null, moment, keepSteps: moment.lap - 1, retry: retryOf(answered) + 1 };
}
