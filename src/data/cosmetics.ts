/**
 * Itens de visual (Fase 7): capacetes que as conquistas liberam. O jogador escolhe um na tela de
 * conquistas e ele é pintado no carro do piloto do jogador na corrida e nas telas que mostram o carro
 * (`src/ui/race/liveries.ts`). Fica no aparelho, como as conquistas: vale para todas as carreiras.
 *
 * As cores são de pintura (como as das equipes, em `teams.ts`), não da interface: não passam pelos
 * tokens. O capacete de sempre usa a cor que o jogo já dava ao piloto.
 */
import { TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';

export const COSMETIC_IDS = [
  'capacete-padrao',
  'capacete-dourado',
  'capacete-topo',
  'capacete-chuva',
  'capacete-familia',
  'capacete-lenda',
  'capacete-oficina',
] as const;
export type CosmeticId = (typeof COSMETIC_IDS)[number];

/** Desenho do capacete visto de cima: a casca, a faixa e o enfeite. */
export type HelmetPattern = 'stripe' | 'star' | 'drops' | 'chevron';

export interface HelmetDesign {
  id: CosmeticId;
  name: string;
  description: string;
  /** null: a cor de sempre do piloto (o capacete padrão). */
  shell: string | null;
  stripe: string | null;
  pattern: HelmetPattern;
}

export const HELMET_DESIGNS: readonly HelmetDesign[] = [
  {
    id: 'capacete-padrao',
    name: 'Capacete de sempre',
    description: 'A cor que acompanha o piloto desde o kart.',
    shell: null,
    stripe: null,
    pattern: 'stripe',
  },
  { id: 'capacete-dourado', name: 'Capacete dourado', description: 'Pelo primeiro título.', shell: '#d9a821', stripe: '#1b1f27', pattern: 'stripe' },
  {
    id: 'capacete-topo',
    name: 'Capacete do topo',
    description: `Pelo título ${categoryRef(TOP_CATEGORY_ID, 'de')}.`,
    shell: '#14171c',
    stripe: '#e3b23c',
    pattern: 'star',
  },
  {
    id: 'capacete-chuva',
    name: 'Capacete de chuva',
    description: 'Pela vitória na chuva saindo do fundo.',
    shell: '#2a6fd6',
    stripe: '#eef3fb',
    pattern: 'drops',
  },
  {
    id: 'capacete-familia',
    name: 'Capacete da família',
    description: 'Pelos títulos em duas gerações seguidas.',
    shell: '#7d1f2e',
    stripe: '#f1f2f4',
    pattern: 'chevron',
  },
  {
    id: 'capacete-lenda',
    name: 'Capacete de lenda',
    description: 'Pela entrada da família no Hall da Fama.',
    shell: '#f3f4f6',
    stripe: '#d63a2f',
    pattern: 'star',
  },
  {
    id: 'capacete-oficina',
    name: 'Capacete da oficina',
    description: 'Pela vitória com o pior equipamento do grid.',
    shell: '#59636f',
    stripe: '#f2b33d',
    pattern: 'chevron',
  },
];

export function helmetDesign(id: CosmeticId): HelmetDesign {
  return HELMET_DESIGNS.find((h) => h.id === id) ?? (HELMET_DESIGNS[0] as HelmetDesign);
}
