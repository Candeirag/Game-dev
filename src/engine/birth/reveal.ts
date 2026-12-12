/**
 * Revelação dos talentos e defeitos ocultos.
 *
 * Cada traço fica como "?" na ficha até o jogo mostrar, na pista, que ele existe: "gênio na chuva"
 * numa corrida molhada, "esquentado" num toque. Os dois lados de um par têm o mesmo tipo de gatilho,
 * então o jogador não sabe qual dos dois tem até acontecer. Depois de cada etapa, `revealTraits`
 * confere os gatilhos dos traços ainda ocultos; revelar não muda o efeito (o traço já agia desde a
 * primeira corrida), só o mostra.
 *
 * As revelações vêm espaçadas (Fase 8): no máximo TRAIT_REVEAL.MAX_PER_SEASON por temporada. Um
 * gatilho que acontece numa temporada que já teve a sua revelação não se perde: o traço continua
 * oculto e sai na próxima vez que a situação se repetir, numa temporada seguinte. Quando a mesma etapa
 * aciona mais gatilhos do que cabe, um sorteio próprio ('trait-reveal') escolhe quais saem agora; ele
 * só existe nesse caso e não consome número de nenhum outro sorteio.
 */
import { TRAIT_REVEAL } from '@/config/balance';
import type { CareerState, InboxMessage, RaceEntryResult, RoundRecord, TraitId } from '@/domain/schemas';
import { BIRTH_TRAITS } from '@/data/birth';
import { getTrack } from '@/data/tracks';
import { pushMessages } from '../career/inbox';
import { createRng, hashSeed } from '../rng';
import { activeBirth, isDebutRound } from './effects';

export interface RevealContext {
  career: CareerState;
  record: RoundRecord;
  /** Resultado do jogador na corrida (null se ele não correu). */
  entry: RaceEntryResult | null;
  playerId: string;
  /** A etapa foi a última da temporada (balanço do ano). */
  seasonEnded: boolean;
}

/** Posições ganhas (positivo) ou perdidas na primeira volta, pelas ultrapassagens registradas nela. */
export function startPositionChange(record: RoundRecord, playerId: string): number {
  let change = 0;
  for (const e of record.race.events) {
    if (e.lap !== 1 || e.type !== 'overtake') continue;
    if (e.driverId === playerId) change++;
    else if (e.otherDriverId === playerId) change--;
  }
  return change;
}

/** Diferença da melhor volta de classificação do jogador para a do companheiro (negativa = mais rápido). */
function qualifyingGapToTeammate(record: RoundRecord, playerId: string): number | null {
  const mine = record.qualifying.entries.find((e) => e.driverId === playerId);
  const mate = mine ? record.qualifying.entries.find((e) => e.teamId === mine.teamId && e.driverId !== playerId) : undefined;
  if (!mine || !mate) return null;
  const own = mine.bestLap ?? Number.POSITIVE_INFINITY;
  const other = mate.bestLap ?? Number.POSITIVE_INFINITY;
  if (own === other) return null;
  return own - other;
}

// Corrida que larga molhada, ou em que a chuva chegou no meio (o lance "chuva começando" da Fase 4).
const wetRace = (c: RevealContext) => c.entry !== null && (c.record.race.weather.condition !== 'dry' || c.record.race.moments.some((m) => m.kind === 'rain'));
const highWearFinish = (c: RevealContext) => c.entry?.status === 'finished' && getTrack(c.record.trackId).tyreWear >= TRAIT_REVEAL.HIGH_WEAR_TRACK;
// Batida: o abandono por batida ou colisão, ou a corrida que deixou dano forte no carro (Fase 8: só o
// abandono acontecia em 30% das temporadas, e o traço ficava anos sem aparecer).
const crash = (c: RevealContext) =>
  c.entry !== null &&
  ((c.entry.status === 'dnf' && (c.entry.dnfReason === 'crash' || c.entry.dnfReason === 'collision')) || c.entry.damage >= TRAIT_REVEAL.HARD_HIT_DAMAGE);
const contact = (c: RevealContext) =>
  c.record.race.events.some(
    (e) => (e.type === 'collision' || (e.type === 'dnf' && e.otherDriverId !== undefined)) && (e.driverId === c.playerId || e.otherDriverId === c.playerId),
  );
const debut = (c: RevealContext) => c.entry !== null && isDebutRound(c.career, c.record.round);
const startGain = (c: RevealContext) => c.entry !== null && startPositionChange(c.record, c.playerId) >= TRAIT_REVEAL.START_POSITIONS;
const startLoss = (c: RevealContext) => c.entry !== null && startPositionChange(c.record, c.playerId) <= -TRAIT_REVEAL.START_POSITIONS;
const aheadOfMate = (c: RevealContext) => (qualifyingGapToTeammate(c.record, c.playerId) ?? 0) < 0;
const behindMate = (c: RevealContext) => (qualifyingGapToTeammate(c.record, c.playerId) ?? 0) > 0;

/** O gatilho de cada traço: verdadeiro quando a etapa recém-disputada o revela. */
export const revealTriggers: Readonly<Record<TraitId, (c: RevealContext) => boolean>> = {
  rainMaster: wetRace,
  rainFear: wetRace,
  bornStarter: startGain,
  slowStarter: startLoss,
  tyreSaver: highWearFinish,
  tyreEater: highWearFinish,
  quickLearner: (c) => c.seasonEnded,
  slowLearner: (c) => c.seasonEnded,
  qualifyingKing: aheadOfMate,
  qualifyingNerves: behindMate,
  ironBody: crash,
  fragile: crash,
  cleanRacer: contact,
  hothead: contact,
  bigStage: debut,
  debutNerves: debut,
};

/**
 * Quantas revelações ainda cabem na temporada: TRAIT_REVEAL.MAX_PER_SEASON menos as que o personagem
 * já teve nela, na pista. As marcas de antes de ele assumir o carro (o teste no kart e a carreira
 * própria de um herdeiro) são de temporadas anteriores e não entram na conta.
 */
export function revealsLeftThisSeason(career: CareerState, season: number = career.season): number {
  const birth = activeBirth(career);
  if (!birth) return 0;
  const done = birth.traits.filter((t) => t.revealedSeason === season).length;
  return Math.max(0, TRAIT_REVEAL.MAX_PER_SEASON - done);
}

/**
 * Revela os traços cujos gatilhos a etapa acionou, até o que ainda cabe na temporada
 * (`revealsLeftThisSeason`), e avisa o jogador por mensagem. Com mais gatilhos do que vagas, o sorteio
 * 'trait-reveal' da etapa escolhe; os outros continuam ocultos até o gatilho deles se repetir.
 */
export function revealTraits(career: CareerState, record: RoundRecord): CareerState {
  const birth = activeBirth(career);
  if (!birth || birth.traits.every((t) => t.revealedSeason !== null)) return career;
  const room = revealsLeftThisSeason(career, record.season);
  if (room <= 0) return career;
  const playerId = career.playerDriverId;
  const context: RevealContext = {
    career,
    record,
    entry: record.race.entries.find((e) => e.driverId === playerId) ?? null,
    playerId,
    seasonEnded: record.round >= career.calendar.length,
  };
  const triggered = birth.traits.filter((t) => t.revealedSeason === null && revealTriggers[t.id](context)).map((t) => t.id);
  if (triggered.length === 0) return career;
  let revealed: TraitId[] = triggered;
  if (triggered.length > room) {
    // Mais gatilhos do que cabe: o sorteio tira um por vez da lista (na ordem dos traços do nascimento).
    const rng = createRng(hashSeed(career.seed, record.season, record.round, 'trait-reveal'));
    const pool = [...triggered];
    revealed = [];
    for (let i = 0; i < room; i++) revealed.push(...pool.splice(Math.floor(rng.next() * pool.length), 1));
  }
  const traits = birth.traits.map((trait) => (revealed.includes(trait.id) ? { ...trait, revealedSeason: record.season, revealedRound: record.round } : trait));
  const messages: InboxMessage[] = revealed.map((id) => {
    const info = BIRTH_TRAITS[id];
    return {
      id: `s${record.season}-r${record.round}-trait-${id}`,
      date: record.date,
      category: 'race',
      title: `${info.kind === 'talent' ? 'Talento descoberto' : 'Defeito descoberto'}: ${info.name}`,
      body: `${info.description} Ficou claro ${info.reveal}. A ficha do piloto já mostra.`,
    };
  });
  return { ...career, birth: { ...birth, traits }, inbox: pushMessages(career.inbox, messages) };
}
