/**
 * Textos das recompensas de anúncio e do aviso do anúncio entre temporadas (Fase 9). Funções puras,
 * sem React: os números vêm das tabelas (`AD_REWARDS`) e da prévia do motor, e o dinheiro chega já
 * formatado por quem chama (`formatMoney`).
 *
 * As regras que mandam nestes textos (seção 16 da especificação da fase):
 * - o botão diz só o que o jogador faz e o que recebe ("Assistir a um anúncio: voltar 1 etapa
 *   antes"), com "Agora não" do mesmo peso; nenhuma frase de apelo, pressa ou sorte;
 * - a recompensa escrita antes é a que chega (a prévia do motor é a entrega);
 * - o premium recebe sem anúncio só o que tem resultado certo; a ficha de revisão (uma nova tentativa)
 *   sempre vem de um anúncio;
 * - dinheiro do jogo vem rotulado como dinheiro do jogo;
 * - texto sem gênero para "você".
 */
import { AD_REWARDS } from '@/config/balance';
import { MOMENT_TEXTS } from '@/data/raceMoments';
import { MOMENT_KIND_LABELS } from '@/domain/labels';
import type { MomentRecord } from '@/domain/schemas';
import { capitalize, counted } from '@/domain/text';
import { AD_BLOCK_TEXT } from '@/store/adPolicy';
import type { RewardedResult } from '@/store/shopStore';

/** Os dois botões de uma recompensa: aceitar (assistir) e recusar, sempre lado a lado e do mesmo tamanho. */
export const NOT_NOW = 'Agora não';

/* ---------------- Ficha de revisão (antes da corrida) ---------------- */

export const MOMENT_RETRY_TOKEN_TEXT = {
  title: 'Ficha de revisão',
  what: 'Uma nova tentativa de um lance que der errado numa corrida: a corrida volta ao lance e você decide de novo, com as mesmas chances.',
  /** O anúncio só aparece aqui, entre uma etapa e outra: com a corrida aberta, nenhum anúncio aparece. */
  when: 'O anúncio é agora, antes do fim de semana. Durante a corrida não aparece anúncio nenhum.',
  watch: 'Assistir a um anúncio: receber 1 ficha de revisão',
  held: 'Ficha de revisão guardada: numa corrida, um lance que der errado pode ser revisto uma vez.',
  granted: 'Ficha de revisão recebida. Ela fica guardada até ser usada numa corrida.',
} as const;

/** Os limites da ficha, das tabelas: quantas se guardam e quantos lances por corrida. */
export function momentRetryLimits(): string {
  return `Guarda ${counted(AD_REWARDS.MOMENT_RETRY_TOKENS_MAX, 'ficha', 'fichas')} de cada vez e revê ${counted(AD_REWARDS.MOMENT_RETRIES_PER_RACE, 'lance', 'lances')} por corrida.`;
}

/** No grid, a lembrança de que a ficha está guardada (sem anúncio nenhum). */
export function heldTokensLine(tokens: number): string {
  return `${counted(tokens, 'ficha de revisão guardada', 'fichas de revisão guardadas')}: um lance que der errado nesta corrida pode ser revisto.`;
}

/* ---------------- Rever o lance (durante a corrida, sem anúncio) ---------------- */

/** O nome da opção escolhida no lance, como a tarja do lance mostra. */
export function momentOptionLabel(moment: Pick<MomentRecord, 'kind' | 'option'>): string {
  return MOMENT_TEXTS[moment.kind].options[moment.option]?.label ?? moment.option;
}

/** A chance em porcentagem inteira, como a tarja do lance (`ChanceOption`) mostra. */
export function chancePercent(chance: number): number {
  return Math.round(chance * 100);
}

export const MOMENT_RETRY_OFFER_TEXT = {
  title: 'Rever o lance',
  confirm: 'Rever o lance',
  skip: 'Seguir sem rever',
  /** Na tarja do lance reaberto: a revisão já gastou a ficha. */
  kicker: 'Revisão',
} as const;

/** O que a revisão faz, com a chance (a mesma que resolve o lance) e o aviso de que a ficha é gasta. */
export function momentRetryOfferDetail(moment: Pick<MomentRecord, 'kind' | 'option' | 'chance'>, tokens: number): string {
  return (
    `${MOMENT_KIND_LABELS[moment.kind]}: "${momentOptionLabel(moment)}" tinha ${chancePercent(moment.chance)}% de chance e deu errado. ` +
    'Revendo, a corrida volta a esse lance e você decide de novo, com as mesmas chances de antes. ' +
    `Rever gasta a ficha de revisão (${counted(tokens, 'guardada', 'guardadas')} agora).`
  );
}

/* ---------------- Mais uma proposta de patrocínio ---------------- */

/**
 * O botão da proposta extra. `money` é o valor por temporada já formatado. No premium, sem anúncio
 * (`AD_REWARDS.PREMIUM_WITHOUT_AD.sponsorOffer`), o botão diz só o que se recebe.
 */
export function sponsorOfferLabel(name: string, money: string, withoutAd: boolean): string {
  const what = `receber a proposta de ${name}, ${money} por temporada`;
  return withoutAd ? capitalize(what) : `Assistir a um anúncio: ${what}`;
}

/** As condições da proposta, escritas antes: dinheiro do jogo, recusar continua valendo, quem sai com as cotas cheias. */
export function sponsorOfferDetail(replaces: string | null): string {
  const swap = replaces ? ` Com as cotas cheias, entra no lugar de ${replaces} se você assinar.` : '';
  return `Valor em dinheiro do jogo. A proposta chega como uma decisão: assinar ou recusar, como qualquer outra.${swap} ${sponsorOfferLimit()}`;
}

export function sponsorOfferLimit(): string {
  return `Vale ${counted(AD_REWARDS.SPONSOR_OFFERS_PER_SEASON, 'proposta a mais', 'propostas a mais')} por temporada.`;
}

export const SPONSOR_OFFER_TEXT = {
  title: 'Mais uma proposta de patrocínio',
  granted: 'A proposta chegou: está nas decisões, para assinar ou recusar.',
} as const;

/* ---------------- Recuperar mais rápido de lesão ---------------- */

/** O botão da recuperação, com as etapas da prévia do motor. */
export function recoveryLabel(roundsNow: number, roundsAfter: number, withoutAd: boolean): string {
  const what = `voltar ${counted(roundsNow - roundsAfter, 'etapa', 'etapas')} antes`;
  return withoutAd ? capitalize(what) : `Assistir a um anúncio: ${what}`;
}

export function recoveryDetail(roundsNow: number, roundsAfter: number): string {
  return `A recuperação passa de ${counted(roundsNow, 'etapa', 'etapas')} para ${counted(roundsAfter, 'etapa', 'etapas')}. ${recoveryLimit()}`;
}

export function recoveryLimit(): string {
  return `Vale ${counted(AD_REWARDS.RECOVERIES_PER_SEASON, 'vez', 'vezes')} por temporada.`;
}

export const RECOVERY_TEXT = {
  granted: 'Recuperação encurtada.',
} as const;

/* ---------------- Resultado do pedido ---------------- */

/** O que dizer depois de um pedido que não entregou nada (anúncio fechado antes, sem anúncio, recusado). */
export const REWARD_RESULT_TEXT = {
  dismissed: 'O anúncio foi fechado antes do fim: nada foi entregue. Dá para pedir de novo.',
  noAd: 'Nenhum anúncio disponível agora: nada foi entregue. Tente mais tarde.',
  declined: 'Sem o aceite dos anúncios, nada aparece. Dá para mudar em Ajustes > Privacidade e anúncios.',
  failed: 'Não foi possível entregar a recompensa.',
} as const;

/**
 * A linha que fica na tela depois do pedido: o que chegou (`granted`, o texto da recompensa) ou por que
 * nada chegou. null quando não há o que dizer (outro anúncio já estava aberto).
 */
export function rewardResultMessage(result: RewardedResult, granted: string): string | null {
  switch (result.status) {
    case 'granted':
      return granted;
    case 'dismissed':
      return REWARD_RESULT_TEXT.dismissed;
    case 'no-ad':
      return REWARD_RESULT_TEXT.noAd;
    case 'blocked':
      return result.reason === 'no-consent' ? REWARD_RESULT_TEXT.declined : AD_BLOCK_TEXT[result.reason];
    case 'unavailable':
    case 'failed':
      return result.message || REWARD_RESULT_TEXT.failed;
    case 'busy':
      return null;
  }
}

/* ---------------- Anúncio entre temporadas ---------------- */

/** Perto do botão que fecha o ano, para quem vai ver o anúncio: ele nunca chega de surpresa. */
export const SEASON_AD_NOTICE = 'Antes da próxima temporada aparece um anúncio curto.';
