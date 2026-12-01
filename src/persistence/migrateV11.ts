/**
 * Migração do save da versão 11 para a 12 (Fase 8 da grande atualização): correções e limpeza.
 *
 * A versão 12 não muda a estrutura do save. Muda o que ele traz escrito e acerta duas pontas
 * soltas das versões anteriores:
 *
 * 1. Um nome por categoria de kart (issue #9). O rótulo curto do Campeonato Brasileiro de Kart era
 *    "Kart Nacional" e o do Mundial, "Kart Internacional"; as licenças, "Licença Nacional de Kart" e
 *    "Licença Internacional de Kart". Hoje são "Kart Brasileiro", "Kart Mundial", "Licença de Kart
 *    Brasileiro" e "Licença de Kart Mundial". Os nomes antigos ficaram gravados por extenso em
 *    mensagens, notícias e resumos de filhos e herdeiros, e são trocados aqui. O gênero não muda
 *    ("o Kart…", "a Licença…"), então o artigo de antes continua certo.
 * 2. O nome da pista na frase. As versões anteriores colavam a preposição à mão ("venceu em
 *    Kartódromo Vale do Sol", "depois de Circuito do Lago", "embarque para Pista da Lombardia"). A
 *    preposição passa a se contrair com o artigo do nome: "no Kartódromo…", "do Circuito…", "para a
 *    Pista…". Só depois de "em", "de" e "para" e só com o nome inteiro de uma pista do jogo.
 * 3. Eventos de gestão do dirigente. Cada tipo tinha um texto só, que hoje é a variante 0 de seis.
 *    Os tipos que o registro de eventos (ou a fila) mostra que o personagem atual já viu, desde que
 *    assumiu a família, entram na memória das histórias, para o texto antigo não voltar; o evento
 *    ainda na fila ganha a chave da variante. (O registro guarda os 80 eventos mais recentes: um tipo
 *    visto há mais tempo que isso pode voltar uma vez com o texto antigo.)
 * 4. Campeonato fechado não muda. Até a versão 11, um cartão da última etapa, respondido depois do
 *    fechamento do ano, podia tirar pontos e deixar a tabela diferente da posição já registrada. Num
 *    save parado no fechamento, os ajustes de pontos da última etapa (só podem ter chegado depois
 *    dele) saem da tabela, que volta a bater com o que foi registrado.
 *
 * O que o jogador digitou não é tocado: o nome do piloto, o sobrenome da família e o nome de uma
 * equipe fundada por ele ficam como estão, inclusive dentro das frases que os citam. Campos de nome
 * (de equipe, de pessoa, de academia) não passam pelas regras de texto.
 *
 * As listas de nomes e de pistas são cópias congeladas: a migração não lê os dados de hoje, não
 * chama o motor do jogo e pode rodar duas vezes sem mudar nada na segunda.
 */
type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(isObject) : []);

/* ------------------------------------------------------------------ */
/* 1 e 2. Textos gravados                                              */
/* ------------------------------------------------------------------ */

/** Nome antigo → nome novo. As licenças vêm antes dos rótulos curtos. */
const RENAMED: readonly (readonly [from: string, to: string])[] = [
  ['Licença Nacional de Kart', 'Licença de Kart Brasileiro'],
  ['Licença Internacional de Kart', 'Licença de Kart Mundial'],
  ['Kart Nacional', 'Kart Brasileiro'],
  ['Kart Internacional', 'Kart Mundial'],
];

/** As pistas do jogo na versão 12, pelo gênero do nome. */
const MASCULINE_TRACKS: readonly string[] = [
  'Kartódromo Vale do Sol',
  'Circuito Lagoa Azul',
  'Kartódromo Vale dos Sinos',
  'Autódromo de Kart do Planalto',
  'Kartódromo das Represas',
  'Circuito Litoral Norte',
  'Kartódromo do Triângulo',
  'Circuito dos Pampas',
  'Kartódromo Cerrado Paulista',
  'Kartódromo Guanabara',
  'Kartódromo de Limburgo',
  'Circuito de Kart do Sarthe',
  'Circuito de Aragão',
  'Circuito de Lincolnshire',
  'Kartódromo do Algarve',
  'Circuito do Oásis',
  'Autódromo Paulista',
  'Circuito do Lago',
  'Autódromo da Emília',
  'Circuito da Catalunha',
  'Circuito do Principado',
  'Circuito da Ilha',
  'Circuito do Aeródromo',
  'Circuito das Ardenas',
  'Anel do Danúbio',
  'Autódromo do Parque Real',
  'Circuito da Marina',
  'Circuito do Oito',
  'Circuito do Texas',
  'Circuito do Golfo',
];
const FEMININE_TRACKS: readonly string[] = ['Pista do Lago de Garda', 'Arena da Baviera', 'Pista da Escânia', 'Pista da Lombardia'];

/** Início do texto ou um caractere que não continua uma palavra, um número ou um id. */
const BEFORE = '(^|[^\\p{L}\\p{N}_-])';
const AFTER = '(?![\\p{L}\\p{N}_-])';

type Rule = (value: string) => string;

const renameRule = ([from, to]: readonly [string, string]): Rule => {
  const pattern = new RegExp(`${BEFORE}${from}${AFTER}`, 'gu');
  return (value) => value.replace(pattern, (_match, before: string) => `${before}${to}`);
};

/** A preposição colada à mão e a forma contraída com o artigo, por gênero. */
const CONTRACTIONS: Readonly<Record<string, readonly [masculine: string, feminine: string]>> = {
  em: ['no', 'na'],
  Em: ['No', 'Na'],
  de: ['do', 'da'],
  De: ['Do', 'Da'],
  para: ['para o', 'para a'],
  Para: ['Para o', 'Para a'],
};

/** "em Kartódromo Vale do Sol" → "no Kartódromo Vale do Sol"; "de Pista da Lombardia" → "da Pista da Lombardia". */
const trackRule = (names: readonly string[], feminine: boolean): Rule => {
  // Do nome mais longo para o mais curto, para um nome não ser confundido com o começo de outro.
  const options = [...names].sort((a, b) => b.length - a.length).join('|');
  const pattern = new RegExp(`${BEFORE}(${Object.keys(CONTRACTIONS).join('|')}) (${options})${AFTER}`, 'gu');
  return (value) =>
    value.replace(pattern, (_match, before: string, word: string, name: string) => `${before}${CONTRACTIONS[word]?.[feminine ? 1 : 0] ?? word} ${name}`);
};

const RULES: readonly Rule[] = [...RENAMED.map(renameRule), trackRule(MASCULINE_TRACKS, false), trackRule(FEMININE_TRACKS, true)];
const applyRules = (value: string): string => RULES.reduce((work, rule) => rule(work), value);

/** Só os textos que podem citar um nome antigo ou uma pista passam pelas regras: a imensa maioria sai intocada. */
const MAY_NEED_REWRITE =
  /Kart (?:Nacional|Internacional)|Licença (?:Nacional|Internacional) de Kart|(?:em|Em|de|De|para|Para) (?:Kartódromo|Circuito|Autódromo|Anel|Pista|Arena) /;

/**
 * Reescreve um texto gravado. `typed` são os nomes digitados pelo jogador: cada ocorrência deles é
 * posta de lado antes das regras e devolvida depois, intacta.
 */
export function rewriteStoredText(value: string, typed: readonly string[] = []): string {
  if (!MAY_NEED_REWRITE.test(value)) return value;
  const held: string[] = [];
  let work = value;
  for (const name of typed) {
    if (!name || !work.includes(name)) continue;
    // O marcador usa caracteres de controle, que não aparecem em nenhum texto do jogo.
    work = work.split(name).join(`\u0001${held.length}\u0002`);
    held.push(name);
  }
  return held.reduce((result, name, index) => result.split(`\u0001${index}\u0002`).join(name), applyRules(work));
}

/** Campos que guardam um NOME (de equipe, de pessoa, de academia, a sigla) e não uma frase: ficam como estão. */
const NAME_KEYS: ReadonlySet<string> = new Set([
  'name',
  'shortName',
  'teamName',
  'playerTeamName',
  'academy',
  'firstName',
  'lastName',
  'surname',
  'formerName',
  'partnerName',
  'protegeName',
]);
const TEAM_ID_KEYS = ['id', 'teamId', 'playerTeamId'] as const;
const TEAM_NAME_KEYS = ['name', 'teamName', 'playerTeamName'] as const;
const ownedByPlayer = (holder: Loose): boolean => TEAM_ID_KEYS.some((key) => text(holder[key]).startsWith('own-'));

/**
 * Nomes que o jogador digitou e que as frases gravadas citam: o piloto (e os personagens anteriores
 * da família), o sobrenome da dinastia e as equipes fundadas por ele. Só entram os que as regras
 * mudariam (uma equipe "Kart Nacional Racing", por exemplo), do mais longo para o mais curto.
 */
function typedNames(data: Loose): string[] {
  const names = new Set<string>();
  const add = (value: unknown) => {
    const name = text(value).trim();
    if (name.length >= 2) names.add(name);
  };
  for (const driver of list(data.drivers)) {
    if (driver.isPlayer !== true && driver.id !== data.playerDriverId) continue;
    add(driver.firstName);
    add(driver.lastName);
    add(`${text(driver.firstName)} ${text(driver.lastName)}`);
  }
  const dynasty = isObject(data.dynasty) ? data.dynasty : {};
  add(dynasty.surname);
  for (const entry of list(dynasty.lineage)) add(entry.name);
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (isObject(value)) {
      if (ownedByPlayer(value)) for (const key of TEAM_NAME_KEYS) add(value[key]);
      Object.values(value).forEach(visit);
    }
  };
  visit(data);
  // O lançamento da fundação guarda o nome mesmo depois de a equipe sair de todo o resto.
  for (const entry of list(isObject(data.finance) ? data.finance.transactions : [])) add(/^Fundação da equipe (.+)$/.exec(text(entry.label))?.[1]);
  return [...names].filter((name) => applyRules(`em ${name}`) !== `em ${name}`).sort((a, b) => b.length - a.length);
}

function rewriteTexts(data: Loose): Loose {
  const typed = typedNames(data);
  const walk = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') return NAME_KEYS.has(key) ? value : rewriteStoredText(value, typed);
    // Os itens de uma lista são do mesmo campo que a lista (as notas de `notes`, por exemplo).
    if (Array.isArray(value)) return value.map((inner) => walk(inner, key));
    if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([innerKey, inner]): [string, unknown] => [innerKey, walk(inner, innerKey)]));
    return value;
  };
  return walk(data, '') as Loose;
}

/* ------------------------------------------------------------------ */
/* 3. Eventos de gestão já vistos                                      */
/* ------------------------------------------------------------------ */

/** Os tipos de evento de gestão que existiam até a versão 11: cada um tinha um texto só, hoje a variante 0. */
const MANAGEMENT_DEFINITIONS: ReadonlySet<string> = new Set(
  ['activation', 'poach', 'directive', 'clash', 'factory', 'windfall'].map((type) => `management-${type}`),
);
const isManagementEvent = (event: Loose): boolean => MANAGEMENT_DEFINITIONS.has(text(event.definitionId));
const wholeNumber = (value: unknown, minimum: number): number => (typeof value === 'number' && Number.isInteger(value) ? Math.max(minimum, value) : minimum);

function rememberManagementEvents(data: Loose): Loose {
  const story = data.story;
  // Sem memória (não deveria acontecer da versão 9 em diante) ou com a memória de outro personagem
  // (sucessão em aberto): nada a marcar.
  if (!isObject(story) || !Array.isArray(story.seen) || story.driverId !== data.playerDriverId) return data;
  const known = new Set(list(story.seen).map((entry) => text(entry.key)));
  // O registro de eventos atravessa a sucessão: só conta o que aconteceu desde que o personagem atual
  // assumiu a família (a memória é dele, e quem herdou o comando ainda não leu nada).
  const lineage = list(isObject(data.dynasty) ? data.dynasty.lineage : []);
  const since = wholeNumber(lineage[lineage.length - 1]?.fromSeason, 1);
  const fresh: Loose[] = [];
  for (const event of [...list(data.pendingEvents), ...list(data.eventLog)]) {
    if (!isManagementEvent(event) || wholeNumber(event.season, 1) < since) continue;
    const key = `${text(event.definitionId)}#0`;
    if (known.has(key)) continue;
    known.add(key);
    fresh.push({ key, season: wholeNumber(event.season, 1), round: wholeNumber(event.round, 0) });
  }
  const pending = Array.isArray(data.pendingEvents)
    ? data.pendingEvents.map((event: unknown) =>
        isObject(event) && isManagementEvent(event) && event.storyKey === undefined ? { ...event, storyKey: `${text(event.definitionId)}#0` } : event,
      )
    : data.pendingEvents;
  return { ...data, pendingEvents: pending, story: fresh.length > 0 ? { ...story, seen: [...story.seen, ...fresh] } : story };
}

/* ------------------------------------------------------------------ */
/* 4. Ajustes de pontos depois do fechamento                           */
/* ------------------------------------------------------------------ */

/**
 * Num save parado no fechamento do ano de um piloto, um ajuste de pontos da última etapa só pode ter
 * entrado depois do fechamento (os cartões dela nascem logo antes dele e são respondidos depois).
 */
function dropLateAdjustments(data: Loose): Loose {
  if (!isObject(data.offseason) || !Array.isArray(data.adjustments) || !Array.isArray(data.calendar)) return data;
  const lastRound = data.calendar.length;
  const kept = data.adjustments.filter((entry: unknown) => !(isObject(entry) && typeof entry.round === 'number' && entry.round >= lastRound));
  return kept.length === data.adjustments.length ? data : { ...data, adjustments: kept };
}

export function migrateV11(data: Loose): Loose {
  return dropLateAdjustments(rememberManagementEvents(rewriteTexts(data)));
}
