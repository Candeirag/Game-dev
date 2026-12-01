/**
 * O nome de uma pista dentro de uma frase.
 *
 * Os nomes das pistas têm gênero ("o Kartódromo Vale do Sol", "a Pista da Lombardia") e, como os
 * das categorias, nunca são colados à mão depois de "em", "de" ou "para": quem acerta a contração
 * é `trackRef`, do mesmo jeito que `categoryRef` faz com os campeonatos. Um nome sem artigo
 * (`gender: null`, como o de um lugar: "Interlagos") fica só com a preposição ("em Interlagos").
 * O gênero de cada pista está nos dados (`src/data/tracks.ts`).
 */
import { type CategoryLink, type Gender, LINKS } from './categoryNames';

/** Como o nome entra na frase: sozinho com o artigo ('the') ou depois de uma preposição. */
export type TrackLink = CategoryLink;

/** O que a frase precisa saber da pista (o `Track` dos dados serve). */
export interface TrackNaming {
  name: string;
  gender: Gender | null;
}

/** A preposição sozinha, para o nome que não leva artigo. */
const BARE: Readonly<Record<TrackLink, string>> = { the: '', de: 'de', em: 'em', a: 'a', para: 'para', por: 'por' };

/**
 * O nome da pista pronto para entrar numa frase: `trackRef(pista, 'em')` = "no Kartódromo Vale do
 * Sol" ou "na Pista da Lombardia"; `trackRef(pista, 'de')` = "do Circuito do Lago";
 * `trackRef(pista, 'para')` = "para a Arena da Baviera"; `trackRef(pista, 'the')` = "o Anel do
 * Danúbio". Sem artigo: "em Interlagos", "de Interlagos", "Interlagos".
 */
export function trackRef(track: TrackNaming, link: TrackLink): string {
  const word = track.gender ? LINKS[link][track.gender] : BARE[link];
  return word ? `${word} ${track.name}` : track.name;
}
