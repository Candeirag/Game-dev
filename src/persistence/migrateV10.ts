/**
 * Migração do save da versão 10 para a 11 (Fase 7 da grande atualização): metas, prêmios e momentos.
 *
 * A versão 11 acrescenta:
 * - `goals` no fim de semana em andamento: as metas da etapa. Um fim de semana aberto num save antigo
 *   fica sem metas (elas são sorteadas só na abertura do fim de semana, e o painel mostra a meta da
 *   equipe, que sai das regras de sempre);
 * - `goals` em cada etapa registrada, onde quer que ela esteja guardada (etapas da temporada,
 *   histórico das temporadas e o balanço do dirigente), vazio: as corridas antigas não tiveram metas;
 * - `awards` no fechamento do piloto, nos resumos do histórico e no balanço do dirigente: os prêmios
 *   de fim de temporada, vazios (não há cerimônia retroativa);
 * - `milestones`, os momentos marcantes da carreira, vazio: os momentos de antes da versão 11 não
 *   ganham tela.
 *
 * Conquistas e Hall da Fama não estão no save: ficam no aparelho (`progress.ts`) e são calculados da
 * carreira, então um save antigo desbloqueia o que já tinha feito na primeira vez que for aberto.
 *
 * É só de dados e pode rodar duas vezes sem mudar nada na segunda.
 */
type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value);

function migrateRound(round: unknown): unknown {
  if (!isObject(round)) return round;
  return Array.isArray(round.goals) ? round : { ...round, goals: [] };
}

const migrateRounds = (rounds: unknown): unknown => (Array.isArray(rounds) ? rounds.map(migrateRound) : rounds);

function migrateSummary(summary: unknown): unknown {
  if (!isObject(summary)) return summary;
  return { ...summary, rounds: migrateRounds(summary.rounds), awards: Array.isArray(summary.awards) ? summary.awards : [] };
}

export function migrateV10(data: Loose): Loose {
  const weekend = isObject(data.weekend) ? { ...data.weekend, goals: Array.isArray(data.weekend.goals) ? data.weekend.goals : [] } : data.weekend;
  const offseason = isObject(data.offseason)
    ? { ...data.offseason, awards: Array.isArray(data.offseason.awards) ? data.offseason.awards : [] }
    : data.offseason;
  const executive = data.executiveOffseason;
  const executiveOffseason = isObject(executive) ? { ...executive, summary: migrateSummary(executive.summary) } : executive;
  return {
    ...data,
    weekend,
    rounds: migrateRounds(data.rounds),
    history: Array.isArray(data.history) ? data.history.map(migrateSummary) : data.history,
    offseason,
    executiveOffseason,
    milestones: Array.isArray(data.milestones) ? data.milestones : [],
  };
}
