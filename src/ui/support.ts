/**
 * Os contatos de quem responde pelo jogo (`SUPPORT`, em `src/config/store.ts`) para as telas da Fase 9
 * (Privacidade e anúncios, o anúncio de teste). Os textos ficam em `src/data/legal.ts`, que não importa
 * a configuração da loja; aqui os dois se juntam. Enquanto o dono não preencher um dado, a tela mostra
 * a marca `[PREENCHER]`, de propósito: o buraco aparece em vez de sumir.
 */
import { PLACEHOLDER, SUPPORT, type SupportInfo, isFilled } from '@/config/store';
import { type ContactValues, ageRatingLine, contactLines, reportChannel } from '@/data/legal';

/** O dado de `SUPPORT`, ou a marca `[PREENCHER]` dele enquanto o dono não preencher. */
export function supportValue(value: string | null): string {
  return isFilled(value) ? value : (value ?? PLACEHOLDER);
}

function contactValues(support: SupportInfo): ContactValues {
  return {
    email: supportValue(support.email),
    company: supportValue(support.company),
    taxId: supportValue(support.taxId),
    address: supportValue(support.address),
    privacyUrl: supportValue(support.privacyUrl),
    termsUrl: supportValue(support.termsUrl),
  };
}

/** Contato, canal de denúncia e quem responde pelo jogo, em linhas de rótulo e valor. */
export function supportContactLines(support: SupportInfo = SUPPORT): readonly { label: string; value: string }[] {
  return contactLines(contactValues(support));
}

/** O canal de denúncia, em uma frase, com o e-mail de `SUPPORT`. */
export function supportReportChannel(support: SupportInfo = SUPPORT): string {
  return reportChannel(supportValue(support.email));
}

/** A classificação indicativa, quando o dono já tiver: null enquanto não houver. */
export function supportAgeRating(support: SupportInfo = SUPPORT): string | null {
  return ageRatingLine(isFilled(support.ageRating) ? support.ageRating : null);
}
