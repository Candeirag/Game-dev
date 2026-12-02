/**
 * Textos dos prêmios de fim de temporada e dos momentos marcantes (Fase 7). Só palavras: as notas de
 * cada prêmio estão em AWARDS (`src/config/balance.ts`) e a conta, em `src/engine/awards`.
 */
import { TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import type { AwardKind, MilestoneKind } from '@/domain/schemas';

export const AWARD_INFO: Readonly<Record<AwardKind, { name: string; description: string }>> = {
  driver: {
    name: 'Piloto do ano',
    description: 'Pontos, vitórias e o que o piloto tirou acima do carro que tinha.',
  },
  rookie: {
    name: 'Revelação',
    description: 'O melhor no campeonato entre os pilotos mais jovens do grid.',
  },
  overtake: {
    name: 'Ultrapassagem do ano',
    description: 'A corrida de recuperação mais bonita da temporada: posições ganhas na pista, em ultrapassagens fora dos lances decisivos.',
  },
  team: {
    name: 'Equipe do ano',
    description: 'Pontos e o que a equipe tirou acima da força do carro.',
  },
};

/** A ordem da cerimônia: do prêmio menor ao maior. */
export const AWARD_ORDER: readonly AwardKind[] = ['overtake', 'rookie', 'team', 'driver'];

export const MILESTONE_INFO: Readonly<Record<MilestoneKind, { title: string; eyebrow: string }>> = {
  firstWin: { title: 'Primeira vitória', eyebrow: 'Momento marcante' },
  firstTitle: { title: 'Primeiro título', eyebrow: 'Momento marcante' },
  topDebut: { title: `Estreia ${categoryRef(TOP_CATEGORY_ID, 'em')}`, eyebrow: 'Momento marcante' },
  topWin: { title: `Primeira vitória ${categoryRef(TOP_CATEGORY_ID, 'em')}`, eyebrow: 'Momento marcante' },
  topTitle: { title: `Título ${categoryRef(TOP_CATEGORY_ID, 'de')}`, eyebrow: 'Título mundial' },
  teamTitle: { title: 'Equipe campeã', eyebrow: 'Dirigente' },
};
