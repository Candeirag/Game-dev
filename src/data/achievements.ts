/**
 * Conquistas (Fase 7): os textos, os grupos, a recompensa de visual e os ids nas lojas. Os critérios
 * ficam em `src/engine/achievements/criteria.ts` (uma função pura por conquista) e os números deles em
 * ACHIEVEMENT_RULES (`src/config/balance.ts`).
 *
 * Os textos falam com o jogador sem gênero ("vença", "chegue"), porque o jogo não sabe o gênero do
 * piloto. As secretas só mostram o texto depois de desbloqueadas.
 *
 * Ids nas lojas: no Game Center o id é escolhido por quem cadastra (aqui, o id do aplicativo + o da
 * conquista); no Google Play Games o console gera o id, que entra em `playGames` quando a conquista
 * for cadastrada (null: ainda não cadastrada, a camada das lojas pula). Tudo isso só vale com a flag
 * `storeAchievements` ligada (ver `src/platform/gameServices.ts`).
 */
import { FIRST_FORMULA_CATEGORY_ID, TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import type { CosmeticId } from './cosmetics';

export const ACHIEVEMENT_GROUPS = ['career', 'overcoming', 'dynasty', 'executive', 'secret'] as const;
export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number];

export const ACHIEVEMENT_GROUP_INFO: Readonly<Record<AchievementGroup, { name: string; description: string }>> = {
  career: { name: 'Carreira', description: 'Os degraus de quem corre.' },
  overcoming: { name: 'Superação', description: 'Contra o dinheiro, o carro e a chuva.' },
  dynasty: { name: 'Dinastia', description: 'A família nas pistas, geração após geração.' },
  executive: { name: 'Dirigente', description: 'Do muro dos boxes.' },
  secret: { name: 'Secretas', description: 'Só aparecem depois de desbloqueadas.' },
};

export const ACHIEVEMENT_IDS = [
  // Carreira
  'primeira-largada',
  'primeiro-podio',
  'primeira-vitoria',
  'primeira-pole',
  'primeiro-titulo',
  'monopostos',
  'estreia-topo',
  'vitoria-topo',
  'titulo-mundial',
  'dez-vitorias',
  'tres-degraus',
  'piloto-do-ano',
  'revelacao',
  'ultrapassagem-do-ano',
  'hall-da-fama',
  // Superação
  'topo-nascendo-pobre',
  'topo-do-interior',
  'pior-kart',
  'chuva-do-fundo',
  'ultimo-ao-podio',
  'mais-piloto-que-carro',
  'dois-defeitos',
  // Dinastia
  'primeiro-filho',
  'teste-no-kart',
  'sucessao',
  'herdeiro-vence',
  'pai-e-filho-campeoes',
  'tres-geracoes-no-topo',
  'familia-de-campeoes',
  // Dirigente
  'chefe-de-equipe',
  'dono-de-equipe',
  'titulo-de-dirigente',
  'fundada-campea',
  'revelar-campeao',
  'filho-na-equipe',
  // Secretas
  'titulo-sem-vitoria',
  'por-um-ponto',
  'ultima-volta',
  'velha-guarda',
  'fogo-amigo',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export interface AchievementInfo {
  id: AchievementId;
  group: AchievementGroup;
  title: string;
  description: string;
  /** Item de visual que a conquista libera (null: nenhum). */
  reward: CosmeticId | null;
  /** Ids nas lojas. `playGames` null: ainda não cadastrada no Play Console. */
  store: { gameCenter: string; playGames: string | null };
}

const STORE_PREFIX = 'com.apexmotorsportdynasty.app';

function achievement(id: AchievementId, group: AchievementGroup, title: string, description: string, reward: CosmeticId | null = null): AchievementInfo {
  return { id, group, title, description, reward, store: { gameCenter: `${STORE_PREFIX}.${id.replaceAll('-', '_')}`, playGames: null } };
}

export const ACHIEVEMENTS: readonly AchievementInfo[] = [
  achievement('primeira-largada', 'career', 'Luzes apagadas', 'Dispute a primeira corrida.'),
  achievement('primeiro-podio', 'career', 'No pódio', 'Termine uma corrida entre os três primeiros.'),
  achievement('primeira-vitoria', 'career', 'Primeira vitória', 'Vença uma corrida.'),
  achievement('primeira-pole', 'career', 'Pole position', 'Largue em primeiro.'),
  achievement('primeiro-titulo', 'career', 'Primeiro título', 'Vença um campeonato. Libera o capacete dourado.', 'capacete-dourado'),
  achievement('monopostos', 'career', 'Adeus, kart', `Corra ${categoryRef(FIRST_FORMULA_CATEGORY_ID, 'em')}.`),
  achievement('estreia-topo', 'career', 'No topo da escada', `Estreie ${categoryRef(TOP_CATEGORY_ID, 'em')}.`),
  achievement('vitoria-topo', 'career', 'Hino no pódio', `Vença uma corrida ${categoryRef(TOP_CATEGORY_ID, 'de')}.`),
  achievement(
    'titulo-mundial',
    'career',
    'Título mundial',
    `Vença o campeonato ${categoryRef(TOP_CATEGORY_ID, 'de')}. Libera o capacete do topo.`,
    'capacete-topo',
  ),
  achievement('dez-vitorias', 'career', 'Colecionador', 'Chegue a 10 vitórias com o mesmo piloto.'),
  achievement('tres-degraus', 'career', 'Escada de títulos', 'Vença três campeonatos diferentes com o mesmo piloto.'),
  achievement('piloto-do-ano', 'career', 'Piloto do ano', 'Ganhe o prêmio de piloto do ano.'),
  achievement('revelacao', 'career', 'Revelação', 'Ganhe o prêmio de revelação do ano.'),
  achievement('ultrapassagem-do-ano', 'career', 'Ultrapassagem do ano', 'Ganhe o prêmio de ultrapassagem do ano.'),
  achievement('hall-da-fama', 'career', 'Imortal', 'Leve um piloto da família ao Hall da Fama. Libera o capacete de lenda.', 'capacete-lenda'),

  achievement('topo-nascendo-pobre', 'overcoming', 'De baixo para cima', `Chegue ${categoryRef(TOP_CATEGORY_ID, 'a')} nascendo numa família de renda baixa.`),
  achievement('topo-do-interior', 'overcoming', 'Do interior para o mundo', `Chegue ${categoryRef(TOP_CATEGORY_ID, 'a')} nascendo numa cidade do interior.`),
  achievement('pior-kart', 'overcoming', 'Milagre na oficina', 'Vença com o pior equipamento do grid. Libera o capacete da oficina.', 'capacete-oficina'),
  achievement('chuva-do-fundo', 'overcoming', 'Dono da chuva', 'Vença na chuva largando do fundo do grid. Libera o capacete de chuva.', 'capacete-chuva'),
  achievement('ultimo-ao-podio', 'overcoming', 'Do último ao pódio', 'Largue em último e termine no pódio.'),
  achievement('mais-piloto-que-carro', 'overcoming', 'Mais piloto que carro', 'Vença um campeonato sem estar numa das quatro equipes mais fortes.'),
  achievement('dois-defeitos', 'overcoming', 'Contra a própria natureza', 'Vença um campeonato com um piloto que nasceu com dois defeitos.'),

  achievement('primeiro-filho', 'dynasty', 'A família cresce', 'Tenha o primeiro filho.'),
  achievement('teste-no-kart', 'dynasty', 'O teste', 'Leve um filho ao teste no kart.'),
  achievement('sucessao', 'dynasty', 'Passagem de bastão', 'Continue a carreira com um herdeiro.'),
  achievement('herdeiro-vence', 'dynasty', 'Sangue de piloto', 'Vença uma corrida com um herdeiro.'),
  achievement('pai-e-filho-campeoes', 'dynasty', 'Pais e filhos', 'Tenha títulos em duas gerações seguidas. Libera o capacete da família.', 'capacete-familia'),
  achievement('tres-geracoes-no-topo', 'dynasty', 'Três gerações no topo', `Leve três gerações da família ${categoryRef(TOP_CATEGORY_ID, 'a')}.`),
  achievement('familia-de-campeoes', 'dynasty', 'Família de campeões', 'Some cinco títulos na família.'),

  achievement('chefe-de-equipe', 'executive', 'No muro dos boxes', 'Comande uma equipe.'),
  achievement('dono-de-equipe', 'executive', 'A equipe é sua', 'Compre ou funde uma equipe.'),
  achievement('titulo-de-dirigente', 'executive', 'Título no comando', 'Vença o campeonato de equipes com a equipe que você comanda.'),
  achievement('fundada-campea', 'executive', 'Sonho de garagem', 'Vença o campeonato de equipes com uma equipe fundada por você.'),
  achievement('revelar-campeao', 'executive', 'Olho clínico', 'Leve um piloto de até 23 anos ao título pela equipe que você comanda.'),
  achievement('filho-na-equipe', 'executive', 'Negócio de família', 'Escale um filho na equipe que você comanda.'),

  achievement('titulo-sem-vitoria', 'secret', 'Regularidade', 'Vença um campeonato sem vencer nenhuma corrida.'),
  achievement('por-um-ponto', 'secret', 'Por um ponto', 'Termine um campeonato em 2º, a um ponto do título.'),
  achievement('ultima-volta', 'secret', 'Na última volta', 'Vença uma corrida passando o rival no tudo ou nada da última volta.'),
  achievement('velha-guarda', 'secret', 'Velha guarda', 'Dispute uma corrida com 38 anos ou mais.'),
  achievement('fogo-amigo', 'secret', 'Fogo amigo', 'Toque no seu companheiro de equipe numa corrida.'),
];

export function achievementInfo(id: AchievementId): AchievementInfo {
  const info = ACHIEVEMENTS.find((a) => a.id === id);
  if (!info) throw new Error(`Conquista desconhecida: ${id}`);
  return info;
}
