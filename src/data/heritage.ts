/**
 * Textos da herança (Fase 6): o veredito dos instrutores no teste no kart e a avaliação dos
 * treinadores. Só palavras; as faixas de cada veredito (em segundos) estão em
 * HERITAGE.KART_TEST_VERDICTS, as da avaliação em HERITAGE.SCOUT_BANDS (`src/config/balance.ts`), e
 * a regra em `src/engine/dynasty/heritage.ts`. Os rótulos valem para filhos e filhas: nada de
 * adjetivo com gênero ("promissor", "limitado").
 */

/** A avaliação dos treinadores sobre o teto de um filho, da melhor para a pior. */
export const SCOUT_BAND_IDS = ['outstanding', 'veryPromising', 'promising', 'average', 'limited'] as const;
export type ScoutBand = (typeof SCOUT_BAND_IDS)[number];

/** Rótulo curto da avaliação, para a ficha do filho e a tela da sucessão. */
export const SCOUT_BAND_LABELS: Readonly<Record<ScoutBand, string>> = {
  outstanding: 'Fora de série',
  veryPromising: 'Grande promessa',
  promising: 'Promessa',
  average: 'Sem destaque',
  limited: 'Pouco potencial',
};

/** O veredito dos instrutores, do melhor para o pior. */
export const KART_TEST_VERDICT_IDS = ['outstanding', 'promising', 'average', 'limited'] as const;
export type KartTestVerdict = (typeof KART_TEST_VERDICT_IDS)[number];

export interface KartTestVerdictInfo {
  /** Rótulo curto, para a ficha do filho e a tela da sucessão. */
  label: string;
  /** O que os instrutores disseram, para a mensagem do teste. */
  comment: string;
}

export const KART_TEST_VERDICT_INFO: Readonly<Record<KartTestVerdict, KartTestVerdictInfo>> = {
  outstanding: {
    label: 'Impressionante',
    comment: 'Os instrutores conferiram o cronômetro duas vezes e pediram o telefone da família.',
  },
  // "Bom ritmo", não "Promessa": essa palavra é da avaliação dos treinadores (SCOUT_BAND_LABELS),
  // cujas faixas são outras, e as duas aparecem lado a lado para o mesmo filho.
  promising: {
    label: 'Bom ritmo',
    comment: 'Os instrutores gostaram do que viram: com treino, dá para pensar em carreira.',
  },
  average: {
    label: 'Dentro da média',
    comment: 'Os instrutores viram uma criança como tantas outras no kartódromo: vai depender de muito treino.',
  },
  limited: {
    label: 'Ainda longe',
    comment: 'Os instrutores foram sinceros: o ritmo ainda está longe do de quem segue carreira.',
  },
};
