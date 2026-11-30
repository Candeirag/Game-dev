/**
 * O que merece um aviso quando o jogador sai do jogo (Fase 7): só o que está parado esperando uma
 * decisão dele. Nada de lembrete para "voltar a jogar" nem recompensa por abrir o jogo.
 *
 * O jogo é por turnos e nada vence com o relógio: o aviso diz o que espera resposta, não que algo
 * "vence amanhã". A interface agenda um aviso só (`src/ui/notifications`), quando o jogo vai para o
 * fundo, e cancela na volta.
 */
import { categoryRef } from '@/domain/categoryNames';
import type { CareerState } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { getCategory } from '@/data/categories';
import { CATEGORY_HUB, getHub } from '@/data/hubs';

export interface Reminder {
  /** O que o aviso trata: sucessão, proposta, decisões do dirigente ou cartão de cadeia. */
  kind: 'succession' | 'offer' | 'executive' | 'chain';
  title: string;
  body: string;
}

/** O aviso que vale agora, ou null quando nada espera uma decisão que importe. */
export function pendingReminder(career: CareerState): Reminder | null {
  if (career.succession)
    return { kind: 'succession', title: 'A família espera a sua escolha', body: 'A carreira continua com um herdeiro: escolha quem assume.' };

  const offers = career.offseason?.offers.filter((o) => o.status === 'open' && o.kind !== 'fallback') ?? [];
  const best = [...offers].sort((a, b) => getCategory(b.categoryId).tier - getCategory(a.categoryId).tier || b.interest - a.interest)[0];
  if (best) {
    const hub = getHub(CATEGORY_HUB[best.categoryId]);
    const where = hub.foreign ? ` (${hub.country})` : '';
    return {
      kind: 'offer',
      title: offers.length > 1 ? `${counted(offers.length, 'proposta espera', 'propostas esperam')} resposta` : 'Uma proposta espera resposta',
      body: `A ${best.teamName}${where} quer você ${categoryRef(best.categoryId, 'em')} em ${career.year + 1}.`,
    };
  }

  const exec = career.executiveOffseason;
  if (exec && (exec.jobOffers.length > 0 || exec.candidates.length > 0))
    return {
      kind: 'executive',
      title: `A temporada ${career.year + 1} espera as suas decisões`,
      body:
        exec.jobOffers.length > 0
          ? `${counted(exec.jobOffers.length, 'proposta de cargo', 'propostas de cargo')} na mesa.`
          : 'Pilotos e patrocinadores para escolher.',
    };

  const chain = career.pendingEvents.find((e) => e.chain);
  if (chain) return { kind: 'chain', title: chain.chain?.title ?? chain.title, body: `"${chain.title}" espera a sua decisão.` };
  return null;
}
