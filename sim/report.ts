/**
 * Relatório do simulador, em texto puro. Não tem data, hora, duração nem número de versão: duas
 * execuções com os mesmos argumentos dão o mesmo texto, letra por letra, enquanto nenhuma regra
 * do jogo mudar, e dá para comparar o relatório de uma fase com o da anterior num diff.
 */
import { ACHIEVEMENT_RULES, BALANCE_TARGETS } from '@/config/balance';
import { categoryRef } from '@/domain/categoryNames';
import { EVENT_CATEGORY_LABELS, MOMENT_KIND_LABELS, MOMENT_RISK_LABELS } from '@/domain/labels';
import { formatMoney } from '@/domain/money';
import { RELATIVE_PATHS, TRANSITION_ROLES } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { APTITUDE_INFO, APTITUDE_ORDER, BIRTH_ORIGIN_INFO, BIRTH_TRAITS } from '@/data/birth';
import { CATEGORIES, getCategory } from '@/data/categories';
import { FAMILY } from '@/data/family';
import { RELATIVE_PATH_INFO } from '@/data/dynasty';
import { PLAYER_BACKGROUNDS } from '@/data/rules';
import { MOMENT_TEXTS } from '@/data/raceMoments';
import { TRANSITION_ROLE_INFO } from '@/data/transition';
import { type DynastyStats, type GenerationStats, type InheritanceStats, PAIRED_MEASURES, type PairedMeasure, SIM_DYNASTY } from './dynasty';
import { BOT_FAMILY_WAIT_AGE, BOT_TRANSITION_ORDER, type MomentPolicy } from './policy';
import type { BirthGroupStats, EventCountStats, MomentCountStats, MomentEdgeStats, SimSummary, UnlockSample } from './run';
import type { ProgressStats } from './progress';
import type { BandStats, GridCell, IncomeBand, RoundTimeStats, TalentBand, TargetId, TargetStats, TargetStatus } from './targets';
import { achievementInfo } from '@/data/achievements';
import { AWARD_INFO, MILESTONE_INFO } from '@/data/awards';

const GROUP_LABELS: Readonly<Record<BirthGroupStats['group'], string>> = {
  low: 'Nascença baixa',
  mid: 'Nascença média',
  high: 'Nascença alta',
  capital: 'Capital',
  interior: 'Interior',
  talents: 'Dois talentos',
  defects: 'Dois defeitos',
};

const EDGE_LABELS: Readonly<Record<MomentEdgeStats['group'], string>> = { low: 'Baixa', mid: 'Média', high: 'Alta' };

/** A opção que o robô escolhe em todo lance quando a política de lances não é a padrão. */
const MOMENT_POLICY_LABELS: Readonly<Record<Exclude<MomentPolicy, 'style'>, string>> = { safe: 'mais segura', bold: 'mais arriscada' };

const decimal = (value: number, digits = 1) => value.toFixed(digits).replace('.', ',');
const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;
/** Número com sinal (o de menos tipográfico, como no dinheiro); o que arredonda para zero sai sem sinal. */
const signed = (value: number, digits = 1) => {
  const text = decimal(Math.abs(value), digits);
  return /[1-9]/.test(text) ? `${value < 0 ? '−' : '+'}${text}` : text;
};
/** Quantos textos repetidos o relatório mostra como exemplo. */
const REPEAT_EXAMPLES = 5;

/** Nome e tipo (talento, defeito ou aptidão) de quem libera uma escolha; um id desconhecido sai como veio. */
function unlockLabel(unlock: UnlockSample): { name: string; kind: string } {
  if (unlock.kind === 'trait') {
    const trait = Object.values(BIRTH_TRAITS).find((t) => t.id === unlock.id);
    return { name: trait?.name ?? unlock.id, kind: trait?.kind === 'defect' ? 'Defeito' : 'Talento' };
  }
  const aptitude = APTITUDE_ORDER.find((key) => key === unlock.id);
  const name = aptitude ? APTITUDE_INFO[aptitude].label : unlock.id;
  return { name: unlock.level === 'low' ? `${name} (baixa)` : name, kind: 'Aptidão' };
}

/** O simulador cria pilotos brasileiros; a moeda é só apresentação e não muda os números. */
/** Primeira letra minúscula, para o nome do momento no meio da frase (o nome da categoria continua como é). */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const cash = (value: number) => formatMoney(value, 'BRL', { compact: true });

/** Quebra um parágrafo em linhas da largura do relatório. */
function paragraph(text: string, width = 120): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return line ? [...lines, line] : lines;
}

type Align = 'left' | 'right';

/** Tabela de colunas alinhadas: a primeira à esquerda, as demais à direita (salvo indicação). */
function table(headers: readonly string[], rows: readonly (readonly string[])[], align: readonly Align[] = []): string[] {
  const widths = headers.map((header, i) => Math.max(header.length, ...rows.map((row) => (row[i] ?? '').length)));
  const line = (cells: readonly string[]) =>
    cells
      .map((cell, i) => ((align[i] ?? (i === 0 ? 'left' : 'right')) === 'left' ? cell.padEnd(widths[i] ?? 0) : cell.padStart(widths[i] ?? 0)))
      .join('  ')
      .trimEnd();
  return [line(headers), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)];
}

export function formatReport(summary: SimSummary): string {
  const { options } = summary;
  const lastSeed = options.firstSeed + options.seeds - 1;
  const out: string[] = [];
  const section = (title: string) => out.push('', title.toUpperCase(), '');
  const careers = counted(summary.careers, 'carreira', 'carreiras');
  const policy = options.moments ?? 'style';
  // A origem só aparece quando foi pedida (Fase 9): sem `--origin`, o cabeçalho é o de sempre.
  const origin = options.origin ?? 'humble';

  out.push(
    'APEX MOTORSPORT DYNASTY · SIMULADOR DE CARREIRAS',
    `${counted(summary.careers, 'carreira', 'carreiras')} (${options.seeds === 1 ? `semente ${lastSeed}` : `sementes ${options.firstSeed} a ${lastSeed}`}), ${counted(options.seasons, 'temporada', 'temporadas')} cada: ${counted(summary.seasonsPlayed, 'temporada disputada', 'temporadas disputadas')}`,
    `Política: robô padrão (treino de acerto, classificação e corrida equilibradas, melhor proposta aceitável) · talento ${options.talent}${policy === 'style' ? '' : ` · lances: sempre a opção ${MOMENT_POLICY_LABELS[policy]}`}${origin === 'humble' ? '' : ` · origem: ${BIRTH_ORIGIN_INFO[origin].name}`}`,
    `Idade média na estreia: ${decimal(summary.averageStartAge)} anos`,
  );
  if (summary.dynasty)
    out.push(
      `Dinastia: depois das ${counted(options.seasons, 'temporada', 'temporadas')}, cada carreira segue até a 2ª geração (seção 11); as seções 1 a 10 medem só as temporadas pedidas.`,
    );

  section('1. Posição final por categoria');
  out.push(
    ...table(
      ['Categoria', 'Temporadas', 'Carreiras', 'Posição média', 'Mediana', 'Melhor', 'Entre os 3', 'Títulos'],
      summary.byCategory.map((c) => [
        getCategory(c.categoryId).name,
        String(c.seasons),
        String(c.careers),
        decimal(c.averagePosition),
        `${c.medianPosition}º`,
        `${c.bestPosition}º`,
        percent(c.top3Share),
        String(c.titles),
      ]),
    ),
  );

  section('2. Caixa no fim de cada temporada');
  out.push(
    ...table(
      ['Temporada', 'Carreiras', '10% piores', 'Mediana', '10% melhores', 'No vermelho', 'Patrimônio (mediana)'],
      summary.cashBySeason.map((s) => [
        String(s.season),
        String(s.careers),
        cash(s.p10),
        cash(s.median),
        cash(s.p90),
        percent(s.negativeShare),
        cash(s.medianNetWorth),
      ]),
    ),
    '',
    'Caixa: dinheiro na conta depois do fechamento do ano (impostos, juros e rendimentos já lançados).',
    '"10% piores" e "10% melhores" são os percentis 10 e 90; "no vermelho" é a parcela das carreiras com caixa negativo.',
  );

  section('3. Idade ao chegar a cada degrau');
  out.push(
    ...table(
      ['Degrau', 'Categoria', 'Chegaram', 'Das carreiras', 'Idade média', 'Mais novo', 'Mais velho', 'Temporada média'],
      summary.arrivals.map((a) => [
        String(a.tier),
        getCategory(a.categoryId).name,
        String(a.careers),
        percent(a.share),
        decimal(a.averageAge),
        String(a.minAge),
        String(a.maxAge),
        decimal(a.averageSeason),
      ]),
      ['right', 'left'],
    ),
    '',
    'Chegar é subir: conta a primeira temporada no degrau vindo de um degrau mais baixo (ou a estreia). Quem pula um',
    'degrau por um atalho e depois cai nele não entra na linha desse degrau.',
  );

  section('4. Carreiras que chegam ao topo');
  out.push(
    `Chegaram ${categoryRef(summary.top.categoryId, 'a')}: ${summary.top.careers} de ${careers} (${percent(summary.top.share)}).`,
    `Degrau mais alto alcançado: ${CATEGORIES.map((c, i) => `${c.tier}º ${summary.highestTier[i] ?? 0}`).join(' · ')}.`,
  );

  section('5. Títulos por carreira');
  out.push(
    `Média de ${decimal(summary.titles.perCareer, 2)} por carreira (${counted(summary.titles.total, 'título', 'títulos')} no total; o máximo numa carreira foi ${summary.titles.max}).`,
    `Carreiras sem título: ${summary.titles.none} · com um: ${summary.titles.one} · com dois: ${summary.titles.two} · com três ou mais: ${summary.titles.threeOrMore}.`,
  );

  section('6. Temporadas paradas, sem vaga');
  out.push(
    `Sem vaga: ${counted(summary.noSeat.seasons, 'temporada', 'temporadas')} (${decimal(summary.noSeat.perCareer, 2)} por carreira), em ${summary.noSeat.careers} de ${careers} (${percent(summary.noSeat.share)}).`,
    `  Por quê: em ${summary.noSeat.noOffer}, nenhuma equipe fez proposta; em ${summary.noSeat.money}, havia proposta e faltou dinheiro para a vaga; em ${summary.noSeat.requirements}, faltou outro requisito.`,
    `Desceu de degrau: ${counted(summary.demotions.seasons, 'temporada', 'temporadas')} (${decimal(summary.demotions.perCareer, 2)} por carreira), em ${summary.demotions.careers} de ${careers}.`,
    `Maior sequência no mesmo degrau: ${counted(decimal(summary.longestStay), 'temporada', 'temporadas')}, em média.`,
    `Etapas sem correr (lesão ou suspensão): ${decimal(summary.roundsMissedPerSeason, 2)} por temporada.`,
    `Carreiras interrompidas por sucessão (morte ou acidente): ${summary.interrupted}.`,
    '',
    '"Sem vaga" é a temporada em que o piloto não tinha nenhuma proposta que pudesse aceitar e só correu pela rede de',
    'segurança: a vaga de aluguel na equipe mais fraca do degrau de baixo (ou do próprio degrau, para quem já está no',
    'primeiro). O jogo sempre oferece essa vaga: ninguém fica um ano inteiro sem correr. Desde a Fase 3 ela custa dinheiro.',
  );

  section('7. Nascimento');
  const birthRows = (rows: readonly BirthGroupStats[]) =>
    rows.map((g) => [
      GROUP_LABELS[g.group],
      String(g.careers),
      `${decimal(g.averageScore)} (${decimal(g.minScore)} a ${decimal(g.maxScore)})`,
      decimal(g.debutPosition),
      decimal(g.averageHighestTier, 2),
      percent(g.formulaShare),
      percent(g.topShare),
      decimal(g.titlesPerCareer, 2),
      decimal(g.noSeatPerCareer, 2),
    ]);
  const birthHeaders = ['Grupo', 'Carreiras', 'Nota de nascença', 'Posição na estreia', 'Degrau mais alto', 'Monopostos', 'Topo', 'Títulos', 'Sem vaga'];
  const reveals = summary.reveals;
  out.push(
    ...table(birthHeaders, birthRows(summary.byBirth)),
    '',
    ...table(birthHeaders, birthRows(summary.byOrigin)),
    '',
    ...table(
      ['Revelações por temporada', 'Carreiras', 'Por carreira', 'Nenhuma', 'Uma', 'Duas ou mais', 'Ocultos no fim'],
      reveals.bySeason.map((r) => [
        `${r.season}ª temporada`,
        String(r.careers),
        decimal(r.perCareer, 2),
        String(r.none),
        String(r.one),
        String(r.more),
        decimal(r.hiddenAfter, 2),
      ]),
    ),
    '',
    `Talentos e defeitos ocultos (${reveals.traits} por piloto): no fim da 1ª temporada, ${reveals.hiddenAfterFirst} de ${counted(reveals.firstSeasonCareers, 'carreira', 'carreiras')} ainda tinham pelo menos um oculto${reveals.firstSeasonCareers ? ` (${percent(reveals.hiddenAfterFirst / reveals.firstSeasonCareers)})` : ''}. Revelaram todos na amostra: ${reveals.complete} de ${careers}${reveals.complete ? ` (o último, na temporada ${decimal(reveals.averageLastSeason)} em média)` : ''}.`,
    '',
    'Nota de nascença: a média das cinco aptidões de corpo e mente (reflexo, físico, inteligência, frieza e carisma; 50 é o',
    'piloto comum). As carreiras ficam em três grupos do mesmo tamanho pela nota. "Posição na estreia" é a posição média no',
    'campeonato da primeira temporada; "degrau mais alto", a média do degrau mais alto alcançado; "monopostos" e "topo", a',
    'parcela das carreiras que chegou ao 4º degrau e ao último; "títulos" e "sem vaga", por carreira. A segunda tabela separa',
    'quem nasceu na capital de quem nasceu no interior e quem nasceu com dois talentos de quem nasceu com dois defeitos. A',
    'terceira conta, em cada uma das primeiras temporadas da carreira, quantos dos talentos e defeitos ocultos a pista revelou',
    '(por carreira, em média, e quantas carreiras tiveram nenhuma, uma ou mais de uma revelação) e quantos continuavam',
    'ocultos no fechamento: as descobertas têm de vir espaçadas, cerca de uma por temporada nas três primeiras.',
  );

  section('8. Economia e portas');
  const doors = summary.doors;
  const entryRow = (label: string, e: (typeof doors.juniorEntry)[number]['stats']) => [
    label,
    String(e.careers),
    percent(e.share),
    e.careers ? decimal(e.averageSeason) : '-',
    String(e.own),
    String(e.academy),
    String(e.crowdfund),
    String(e.investor),
  ];
  out.push(
    `Sem nenhuma porta: ${counted(doors.noDoorSeasons, 'temporada', 'temporadas')}, em ${doors.noDoorCareers} de ${careers}. Maior sequência numa carreira: ${counted(doors.longestNoDoorStreak, 'temporada', 'temporadas')} (o limite é 2).`,
    `Investidor de último recurso: apareceu em ${counted(doors.lastResortSeasons, 'fechamento', 'fechamentos')}.`,
    `Vagas por porta: ${doors.used.own} com dinheiro próprio, patrocínio e bolsa · ${doors.used.academy} pela academia · ${doors.used.crowdfund} com a vaquinha · ${doors.used.investor} com investidor · ${doors.used.none} de aluguel.`,
    `Carreiras que terminam com investidor: ${doors.investorCareers} de ${careers} (fatia média de ${percent(doors.investorAverageShare)}; a maior, ${percent(doors.investorMaxShare)}).`,
    `Carreiras que passaram por uma academia: ${doors.academyCareers} de ${careers}. Temporadas com trabalho paralelo: ${doors.sideJobSeasons}.`,
    `Patrocinadores que romperam por meta não cumprida: ${decimal(doors.sponsorsBrokenPerCareer, 2)} por carreira.`,
    '',
    ...table(
      ['Posição final no kart', 'Temporadas', 'Resultado do ano (mediana)'],
      doors.yearResultByPosition.map((b) => [b.label, String(b.seasons), b.seasons ? cash(b.median) : '-']),
      ['left'],
    ),
    '',
    ...table(
      ['Resultado do ano por degrau', 'Temporadas', 'Do 1º ao 10º (mediana)', 'Do 11º em diante (mediana)'],
      doors.yearResultByTier.map((t) => [getCategory(t.categoryId).name, String(t.seasons), cash(t.topHalf), cash(t.bottomHalf)]),
      ['left'],
    ),
    '',
    ...table(
      [`Entrada ${categoryRef('f4', 'em')}`, 'Chegaram', 'Das carreiras', 'Temporada média', 'Patrocínio e bolsa', 'Academia', 'Vaquinha', 'Investidor'],
      doors.juniorEntry.map((row) => entryRow(row.label, row.stats)),
      ['left'],
    ),
    '',
    '"Porta" é uma vaga, fora a de aluguel, que o piloto consegue aceitar de algum jeito: com o que tem (dinheiro, patrocínio',
    'e bolsa), pela academia, com a vaquinha da cidade ou com um investidor. Para quem terminou no pódio do campeonato e tem',
    'proposta de um degrau acima com os requisitos esportivos cumpridos, só uma vaga de cima conta (Fase 8). Depois de duas',
    'temporadas seguidas sem nenhuma, o investidor de último recurso aparece (e traz uma vaga, se nenhuma equipe fez',
    'proposta). "Resultado do ano" é a soma de tudo o que entrou e saiu na temporada (vaga, viagens, equipamento, aluguel,',
    'treino, patrocínios, apoio da família, impostos e juros; aportes de investidor e vaquinha entram no ano seguinte ao da',
    'assinatura): terminar mal tem de custar dinheiro. A última tabela mostra como cada grupo pagou a primeira temporada na',
    'Fórmula Júnior.',
  );

  section('9. Lances decisivos');
  const moments = summary.moments;
  const share = (count: number, total: number) => (total ? percent(count / total) : '-');
  const countRow = (label: string, c: MomentCountStats) => [
    label,
    String(c.races),
    String(c.completeRaces),
    c.completeRaces ? decimal(c.perRace, 2) : '-',
    share(c.two, c.completeRaces),
    share(c.three, c.completeRaces),
    share(c.four, c.completeRaces),
  ];
  out.push(
    `Lances: ${moments.moments} em ${counted(moments.all.races, 'corrida', 'corridas')} (${counted(moments.all.completeRaces, 'completa', 'completas')}). Corridas completas fora da faixa de 2 a 4 lances: ${moments.all.other}.`,
    `Rivalidades novas: ${moments.freshRivalries} (${decimal(moments.freshRivalriesPerCareer, 2)} por carreira). Toques em lances: ${decimal(moments.contactsPer100)} a cada 100 lances.`,
    '',
    ...table(
      ['Lances por corrida completa', 'Corridas', 'Completas', 'Média', 'Com 2', 'Com 3', 'Com 4'],
      [countRow('Todas as categorias', moments.all), ...moments.byCategory.map((c) => countRow(getCategory(c.categoryId).name, c))],
    ),
    '',
    ...table(
      ['Lance', 'Opção', 'Risco', 'Vezes', 'Deu certo', 'Chance mostrada', 'Rodou', 'Tocou', 'Abandonou', 'Punido'],
      moments.byOption.map((o) => [
        MOMENT_KIND_LABELS[o.kind],
        MOMENT_TEXTS[o.kind].options[o.option]?.label ?? o.option,
        MOMENT_RISK_LABELS[o.risk],
        String(o.times),
        o.times ? percent(o.successShare) : '-',
        o.times ? percent(o.averageChance) : '-',
        String(o.spins),
        String(o.contacts),
        String(o.retired),
        String(o.penalized),
      ]),
      ['left', 'left', 'left'],
    ),
    '',
    ...table(
      [
        'Vantagem sobre o grid',
        'Corridas',
        'Pontos de vantagem',
        'Lances',
        'Chance na opção arriscada',
        'Arriscou',
        'Acerto geral',
        'Arriscados vencidos',
        'Saldo',
      ],
      moments.byEdge.map((g) => [
        EDGE_LABELS[g.group],
        String(g.races),
        `${signed(g.averageEdge)} (${signed(g.minEdge)} a ${signed(g.maxEdge)})`,
        String(g.moments),
        g.riskyOffered ? percent(g.riskyChance) : '-',
        g.riskyOffered ? percent(g.riskyTakenShare) : '-',
        g.moments ? percent(g.successShare) : '-',
        decimal(g.riskyWonPerRace, 2),
        signed(g.balancePerRace, 2),
      ]),
    ),
    '',
    ...paragraph(
      [
        'Só o piloto do jogador tem lances.',
        policy === 'style'
          ? 'O robô não responde a nenhum: quem escolhe a opção é o estilo do piloto, como em "simular até o fim".'
          : `Nesta execução o robô responde a todos, sempre com a opção ${MOMENT_POLICY_LABELS[policy]} (no relatório padrão, quem escolhe é o estilo do piloto).`,
        '"Corrida completa" é a que o piloto termina sem a prova ser encerrada antes por bandeira vermelha: a regra é de 2 a 4',
        'lances por corrida completa, e a largada sempre é um deles (a primeira linha diz quantas ficaram fora da faixa).',
        'Na segunda tabela, "deu certo" é a parcela das vezes em que a opção funcionou e "chance mostrada", a média da chance',
        'que a tela exibia nela: as duas têm de andar juntas. "Rodou", "tocou", "abandonou" e "punido" contam os lances errados',
        'que terminaram assim (o toque que tira o piloto da corrida conta em "tocou" e em "abandonou").',
        'A terceira tabela separa as corridas em três grupos do mesmo tamanho pela vantagem do piloto sobre o grid na hora da',
        'corrida: a nota geral dele menos o nível médio dos pilotos da categoria. "Chance na opção arriscada" é a média da',
        'chance mostrada na opção arriscada dos lances que tinham uma, escolhida ou não; "arriscou", a parcela desses lances em',
        'que o piloto foi nela; "acerto geral", a parcela de todos os lances que deram certo; "arriscados vencidos", os lances',
        'arriscados que deram certo, por corrida; "saldo", os lances vencidos menos os perdidos, por corrida (o registro não diz',
        'quantas posições cada lance valeu). Piloto melhor tem de ver chances maiores e vencer mais lances arriscados.',
        '"Rivalidade nova" é o toque num lance com um piloto que ainda não era rival.',
      ].join(' '),
    ),
  );

  section('10. Eventos');
  const events = summary.events;
  const eventRow = (label: string, c: EventCountStats) => [
    label,
    String(c.rounds),
    c.rounds ? decimal(c.perRound, 2) : '-',
    share(c.zero, c.rounds),
    share(c.one, c.rounds),
    share(c.two, c.rounds),
    share(c.three, c.rounds),
    share(c.more, c.rounds),
    c.starts ? decimal(c.perStart, 2) : '-',
  ];
  const repeatLine = (scope: string, texts: number, withRepeats: number) =>
    `Textos repetidos na mesma carreira, ${scope}: ${texts} (em ${withRepeats} de ${careers}).`;
  out.push(
    `Cartões da Fase 5: ${events.cards} (${events.all.rounds ? decimal(events.all.perRound, 2) : '-'} por etapa; ${events.all.starts ? decimal(events.all.perStart, 2) : '-'} no começo de cada temporada, da segunda em diante). Eventos de família e mudança: ${events.others}.`,
    `Etapas (com e sem o piloto na pista): ${events.all.rounds}. Sem nenhum cartão: ${events.all.zero}. Com mais de 3: ${events.all.more}.`,
    '',
    ...table(
      ['Cartões por etapa', 'Etapas', 'Média', 'Com 0', 'Com 1', 'Com 2', 'Com 3', 'Mais de 3', 'No começo do ano'],
      [eventRow('Todas as temporadas', events.all), ...events.bySeason.map((s) => eventRow(`Temporada ${s.season}`, s))],
    ),
    '',
    ...table(
      ['Categoria', 'Cartões', 'Parcela'],
      events.byCategory.map((c) => [EVENT_CATEGORY_LABELS[c.category], String(c.cards), events.cards ? percent(c.share) : '-']),
    ),
    '',
    `Cadeias por carreira: ${decimal(events.chainsStartedPerCareer, 2)} começadas e ${decimal(events.chainsDonePerCareer, 2)} concluídas, em média.`,
    '',
    ...table(
      ['Cadeia', 'Id', 'Começaram', 'Concluíram'],
      events.chains.map((c) => [c.title, c.id, String(c.started), String(c.done)]),
      ['left', 'left'],
    ),
    '',
    `Escolhas de traço ou aptidão oferecidas: ${events.unlocks} (${decimal(events.unlocksPerCareer, 2)} por carreira), em ${events.unlockCareers} de ${careers}.`,
    '',
    ...table(
      ['Traço ou aptidão', 'Tipo', 'Escolhas no catálogo', 'Oferecidas', 'Carreiras'],
      events.byUnlock.map((u) => {
        const label = unlockLabel(u);
        return [label.name, label.kind, String(u.inCatalog), String(u.times), String(u.careers)];
      }),
      ['left', 'left'],
    ),
    '',
    `Propostas de patrocínio: ${events.sponsorOffers} (${decimal(events.sponsorOffersPerCareer, 2)} por carreira), de ${counted(events.sponsorProfiles, 'perfil diferente', 'perfis diferentes')} (o catálogo tem ${events.sponsorCatalog}). Perfil repetido na mesma carreira: ${events.sponsorRepeated}.`,
    '',
    repeatLine('só nos cartões da Fase 5', events.repeats.story, events.repeats.storyCareers),
    repeatLine('em todos os eventos (com família e mudança)', events.repeats.all, events.repeats.allCareers),
    ...events.repeats.examples
      .slice(0, REPEAT_EXAMPLES)
      .map((r) => `  "${r.text}" (${r.events.join(', ')}): ${counted(r.times, 'vez', 'vezes')}, em ${counted(r.careers, 'carreira', 'carreiras')}.`),
    '',
    ...paragraph(
      [
        'Os cartões da Fase 5 são os eventos encadeados com memória: avulsos, passos de cadeia e propostas de patrocínio; os',
        'de família e a mudança ficam de fora das contas, menos na última linha de textos repetidos. Cada cartão conta quando',
        'aparece, antes da resposta do robô (que fica sempre com a primeira escolha). A regra é de 1 a 3 cartões por etapa:',
        'etapa sem cartão é catálogo sem texto novo para o momento, e uma temporada que perde cartões com o tempo mostra o',
        'catálogo se esgotando. "No começo do ano" é a média de cartões antes da primeira etapa, da segunda temporada em diante.',
        'Uma cadeia começa com o primeiro cartão dela e termina quando um desfecho a encerra. "Escolhas no catálogo" conta as',
        'escolhas que o traço ou a aptidão libera nos dados; "oferecidas", as vezes em que uma delas apareceu num cartão.',
        '"Texto repetido" é um título, corpo, rótulo de escolha ou desfecho que a mesma carreira viu mais de uma vez: o',
        'critério de aceite da fase é zero nos cartões da Fase 5, em 15 temporadas. Os exemplos mostram o começo do texto e de',
        'que eventos ele veio.',
      ].join(' '),
    ),
  );

  if (summary.dynasty) {
    section('11. Dinastia');
    out.push(...dynastySection(summary.dynasty));
  }

  section('12. Metas, prêmios, conquistas e Hall da Fama');
  out.push(...progressSection(summary.progress, summary.careers));

  section('13. Metas de equilíbrio');
  out.push(...targetsSection(summary.targets, summary));

  return `${out.join('\n')}\n`;
}

const TALENT_LABELS: Readonly<Record<TalentBand, string>> = { low: 'Fraco', medium: 'Mediano', high: 'Alto' };
const INCOME_LABELS: Readonly<Record<IncomeBand | 'any', string>> = { poor: 'Pobre', middle: 'Média', rich: 'Rica', any: 'Qualquer renda' };
/** A situação de uma meta, sempre por escrito. */
const STATUS_LABELS: Readonly<Record<TargetStatus, string>> = { inside: 'dentro', outside: 'fora', noData: 'sem dados' };

/** Porcentagem com uma casa: as metas são faixas, e 49,6% não é 50%. */
const percent1 = (fraction: number) => `${decimal(fraction * 100)}%`;
/** Número inteiro ou com uma casa, com o sinal de menos tipográfico (os cortes das faixas). */
const plain = (value: number) => `${value < 0 ? '−' : ''}${Number.isInteger(value) ? Math.abs(value) : decimal(Math.abs(value))}`;
/** Tempo de relógio em minutos e segundos ("4 min 07 s"). */
function duration(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')} s`;
}

/** O nome de uma faixa de nota (do corte, inclusive, até o seguinte). */
const ratingBandLabel = (band: BandStats) =>
  band.from === null ? `Abaixo de ${plain(band.to ?? 0)}` : band.to === null ? `${plain(band.from)} ou mais` : `De ${plain(band.from)} a ${plain(band.to)}`;
/** O nome de uma faixa de vantagem sobre o grid (até o corte, inclusive). */
const edgeBandLabel = (band: BandStats) =>
  band.from === null ? `Até ${plain(band.to ?? 0)}` : band.to === null ? `Acima de ${plain(band.from)}` : `De ${plain(band.from)} a ${plain(band.to)}`;

/** A seção 13 (Fase 8): cada meta de BALANCE_TARGETS com a faixa, o que a amostra mediu e a situação, e as tabelas de apoio. */
function targetsSection(t: TargetStats, summary: SimSummary): string[] {
  const targets = BALANCE_TARGETS;
  const top = categoryRef(summary.top.categoryId, 'a');
  const eliteLabel = `${targets.ELITE.RATING}+`;
  const cell = (income: GridCell['income'], talent: TalentBand) => t.grid.find((c) => c.income === income && c.talent === talent)?.stats;
  const reach = (income: GridCell['income'], talent: TalentBand) => {
    const stats = cell(income, talent);
    return stats && stats.careers > 0
      ? `${percent1(stats.topShare)} (${stats.reachedTop} de ${counted(stats.careers, 'carreira', 'carreiras')})`
      : 'nenhuma carreira no grupo';
  };
  const range = ([from, to]: readonly [number, number]) => `${percent(from)} a ${percent(to)}`;
  const [minSeconds, maxSeconds] = targets.ROUND_TIME.SECONDS;
  const minutes = (seconds: number) => plain(seconds / 60);
  const second = t.secondGeneration;
  const longCareers = counted(t.elite.longCareers, 'carreira', 'carreiras');

  const rows: Readonly<Record<TargetId, readonly [string, string, string]>> = {
    poorHighTalent: [`Pobre com talento alto chega ${top}`, range(targets.TOP_SHARE.POOR_HIGH_TALENT), reach('poor', 'high')],
    mediumTalent: [`Talento mediano chega ${top}`, range(targets.TOP_SHARE.MEDIUM_TALENT), reach('any', 'medium')],
    lowTalent: [`Talento fraco chega ${top}`, `menos de ${percent(targets.TOP_SHARE.LOW_TALENT_UNDER)}`, reach('any', 'low')],
    eliteTitles: [
      `Nota ${eliteLabel}: temporadas com título`,
      range(targets.ELITE.TITLE_SHARE),
      t.elite.all.seasons > 0
        ? `${percent1(t.elite.all.titleShare)} (${t.elite.all.titles} de ${counted(t.elite.all.seasons, 'temporada', 'temporadas')})`
        : `nenhuma temporada ${eliteLabel}`,
    ],
    neverAutomatic: [
      `Nunca automático (${targets.ELITE.AUTOMATIC_MIN_SEASONS} ou mais temporadas ${eliteLabel})`,
      'nenhuma carreira com título em todas',
      t.elite.longCareers > 0 ? `${t.elite.automaticCareers} de ${longCareers}` : 'nenhuma carreira assim',
    ],
    attributes: [
      'Atributos × posição média',
      `melhora a cada faixa; correlação até ${signed(targets.EDGE.SPEARMAN_MAX, 2)}`,
      t.edgeMonotonic === null || t.edgeSpearman === null
        ? 'temporadas de menos'
        : `${t.edgeMonotonic ? 'melhora a cada faixa' : 'não melhora a cada faixa'}; correlação ${signed(t.edgeSpearman, 2)}`,
    ],
    noDoor: ['Temporadas seguidas sem porta', `no máximo ${targets.NO_DOOR_STREAK_MAX}`, summary.careers > 0 ? String(t.noDoorStreak) : 'nenhuma carreira'],
    secondGeneration: [
      '2ª geração mais longe, sem ganhar tudo',
      `acima do degrau da 1ª; título em menos de ${percent(targets.SECOND_GENERATION.TITLE_SEASON_SHARE_UNDER)} das temporadas; menos de ${targets.SECOND_GENERATION.CAREER_TITLES_UNDER} por carreira`,
      second
        ? `${decimal(second.gen2Tier, 2)} contra ${decimal(second.gen1Tier, 2)}; título em ${percent1(second.titleSeasonShare)}; máximo de ${second.maxTitles}`
        : 'sem 2ª geração na amostra',
    ],
    roundTime: [
      'Tempo de uma etapa jogada',
      `mediana de ${minutes(minSeconds)} a ${minutes(maxSeconds)} minutos; ${percent(targets.ROUND_TIME.MIN_SHARE_WITHIN)} das etapas na faixa`,
      t.roundTime.all.rounds > 0
        ? `mediana de ${duration(t.roundTime.all.median)}; ${percent1(t.roundTime.all.withinShare)} na faixa`
        : 'nenhuma etapa disputada',
    ],
  };

  const reachRow = (c: GridCell) => [
    INCOME_LABELS[c.income],
    TALENT_LABELS[c.talent],
    String(c.stats.careers),
    c.stats.careers ? `${c.stats.reachedTop} (${percent1(c.stats.topShare)})` : '-',
    c.stats.careers ? decimal(c.stats.averageHighestTier, 2) : '-',
    c.stats.careers ? decimal(c.stats.titlesPerCareer, 2) : '-',
  ];
  const bandRow = (label: string, band: BandStats) => [
    label,
    String(band.seasons),
    band.seasons ? decimal(band.averagePosition) : '-',
    band.seasons ? percent1(band.top3Share) : '-',
    band.seasons ? percent1(band.titleShare) : '-',
  ];
  const timeRow = (label: string, time: RoundTimeStats) => [
    label,
    String(time.rounds),
    duration(time.p10),
    duration(time.median),
    duration(time.p90),
    percent1(time.withinShare),
    `${Math.round(time.steps)} s`,
    `${Math.round(time.race)} s`,
    `${Math.round(time.moments)} s`,
    `${Math.round(time.cards)} s`,
  ];
  const generations = t.drivingSeasons.length;
  const drivingSeasons = t.drivingSeasons.reduce((total, seasons) => total + seasons, 0);
  const topBand = t.ratingBands[t.ratingBands.length - 1];
  const eliteByGeneration = t.elite.byGeneration
    .map((e, g) => `${g + 1}ª geração: ${counted(e.seasons, 'temporada', 'temporadas')}${e.seasons ? `, ${percent1(e.titleShare)} com título` : ''}`)
    .join(' · ');

  return [
    ...table(
      ['Meta', 'Faixa', 'Medido', 'Situação'],
      t.checks.map((check) => [...rows[check.id], STATUS_LABELS[check.status]]),
      ['left', 'left', 'left', 'left'],
    ),
    '',
    `Metas dentro da faixa: ${t.inside} de ${t.checks.length}${t.outside ? ` · fora: ${t.outside}` : ''}${t.noData ? ` · sem dados nesta amostra: ${t.noData}` : ''}.`,
    '',
    ...table(['Renda da família', 'Talento', 'Carreiras', `Chegaram ${top}`, 'Degrau mais alto', 'Títulos por carreira'], t.grid.map(reachRow), [
      'left',
      'left',
    ]),
    '',
    `Potencial na criação: mínimo ${plain(t.potential.min)} · 1º quartil ${plain(t.potential.q1)} · mediana ${plain(t.potential.median)} · 3º quartil ${plain(t.potential.q3)} · máximo ${plain(t.potential.max)}.`,
    `Carreiras por potencial: ${t.potential.counts.map((c) => `${plain(c.potential)}: ${c.careers}`).join(' · ') || 'nenhuma'}.`,
    `Faixas de talento: fraco até ${plain(targets.TALENT.LOW_UP_TO)} · alto a partir de ${plain(targets.TALENT.HIGH_FROM)} · mediano entre os dois. Faixas de renda (de 2 a 6): pobre até ${ACHIEVEMENT_RULES.POOR_INCOME_MAX} · rica a partir de ${targets.RICH_INCOME_FROM} · média entre as duas.`,
    '',
    ...table(
      ['Perfil do piloto', 'Carreiras', 'Potencial', 'Fraco', 'Mediano', 'Alto'],
      t.profiles.map((profile) => [
        PLAYER_BACKGROUNDS.find((b) => b.id === profile.background)?.name ?? profile.background,
        String(profile.careers),
        profile.minPotential === profile.maxPotential ? plain(profile.minPotential) : `${plain(profile.minPotential)} a ${plain(profile.maxPotential)}`,
        String(profile.low),
        String(profile.medium),
        String(profile.high),
      ]),
    ),
    '',
    `Temporadas de piloto na nota × resultado: ${drivingSeasons}${
      generations >= 2 ? ` (${t.drivingSeasons.map((seasons, g) => `${g + 1}ª geração: ${seasons}`).join(' · ')})` : ' (só as da amostra: uma geração)'
    }.`,
    '',
    ...table(
      ['Nota no começo da temporada', 'Temporadas', 'Posição média', 'Entre os 3', 'Com título'],
      t.ratingBands.map((band) => bandRow(ratingBandLabel(band), band)),
    ),
    '',
    ...table(
      ['Vantagem sobre o grid', 'Temporadas', 'Posição média', 'Entre os 3', 'Com título'],
      t.edgeBands.map((band) => bandRow(edgeBandLabel(band), band)),
    ),
    '',
    `Correlação de postos (Spearman) entre a vantagem sobre o grid e a posição final: ${t.edgeSpearman === null ? 'não dá para medir' : signed(t.edgeSpearman, 2)}. A posição média melhora a cada faixa de vantagem com pelo menos ${counted(targets.EDGE.MIN_SEASONS, 'temporada', 'temporadas')}: ${t.edgeMonotonic === null ? 'faixas de menos para dizer' : t.edgeMonotonic ? 'sim' : 'não'}.`,
    `Nota ${eliteLabel}: ${counted(t.elite.all.seasons, 'temporada', 'temporadas')}, ${t.elite.all.titles} com título${eliteByGeneration ? ` (${eliteByGeneration})` : ''}.`,
    `Nunca automático: ${longCareers} com ${targets.ELITE.AUTOMATIC_MIN_SEASONS} ou mais temporadas ${eliteLabel}; com título em todas elas: ${t.elite.automaticCareers}. Maior sequência de títulos seguidos numa carreira: ${t.elite.longestTitleStreak}. Na faixa mais alta (${topBand ? ratingBandLabel(topBand).toLowerCase() : '-'}): ${counted(topBand?.seasons ?? 0, 'temporada', 'temporadas')}${topBand?.seasons ? `, ${percent1(topBand.titleShare)} com título` : ''}.`,
    '',
    ...table(
      ['Tempo de uma etapa jogada', 'Etapas', '10% mais curtas', 'Mediana', '10% mais longas', 'Na faixa', 'Passos', 'Corrida', 'Lances', 'Cartões'],
      [timeRow('Todas as categorias', t.roundTime.all), ...t.roundTime.byCategory.map((c) => timeRow(getCategory(c.categoryId).name, c))],
    ),
    '',
    ...paragraph(
      [
        'As faixas e os cortes desta seção estão em BALANCE_TARGETS (src/config/balance.ts): mexer lá muda o que conta como',
        '"dentro" e "fora", não o jogo. "Sem dados" é a meta que esta amostra não tem como medir (nenhuma carreira no grupo, uma',
        `geração só). As três primeiras metas e a grade de renda e talento contam as carreiras da 1ª geração nas temporadas da`,
        `amostra, como a seção 4: chegar ${top} é disputar uma temporada lá. "Talento" é o potencial do piloto na criação (o do`,
        'perfil mais o bônus do nascimento, sem o bônus de talento do simulador); "renda", a soma das faixas de renda da mãe e do',
        'pai. O perfil dá a base do potencial e o nascimento soma ou tira até 5 pontos: a tabela dos perfis mostra quantas carreiras de cada um caem em cada faixa.',
        'A nota × resultado conta as temporadas de piloto das duas gerações, a 1ª com a vida de piloto inteira (com',
        '--generations 1, só as temporadas da amostra): a nota é a geral no começo da temporada, e a vantagem sobre o grid é ela',
        'menos o nível médio dos pilotos da categoria (a nota sozinha se confunde com a categoria, porque quem melhora sobe de',
        'degrau; por isso a meta de atributos olha a vantagem). "Entre os 3" e "com título" são as parcelas das temporadas',
        'terminadas no pódio do campeonato e em 1º. "Nunca automático" olha cada geração de cada carreira como uma carreira de',
        'piloto. As temporadas sem porta e a 2ª geração repetem as medidas das seções 8 e 11.',
        'O tempo de uma etapa jogada é uma estimativa para cada etapa disputada nas temporadas da amostra (etapa sem o piloto,',
        'por lesão ou suspensão, fica de fora): os passos do fim de semana (abrir, treino, classificação, estratégia de pneus onde',
        'há parada, resultado, mensagens e classificação), a corrida na tela em 1× com as voltas que ela teve, a decisão de cada',
        'lance e a leitura de cada cartão que a etapa deixou; os segundos de cada passo estão em ROUND_PACING, no mesmo arquivo.',
        'Quem abandona assiste até a volta do abandono e pula para o resultado. As quatro últimas colunas são as médias de cada',
        'parcela: é por elas que se vê onde cortar quando a etapa passa da faixa.',
      ].join(' '),
    ),
  ];
}

const GOAL_LABELS: Readonly<Record<ProgressStats['goals'][number]['kind'], string>> = {
  team: 'Meta da equipe',
  scout: 'Olheiro de uma equipe de cima',
  sponsor: 'Patrocinador pedindo resultado',
  rival: 'Vencer o rival',
};

/** A seção 12: metas da etapa, prêmios do jogador, momentos, conquistas e Hall da Fama (Fase 7). */
function progressSection(p: ProgressStats, careers: number): string[] {
  const out: string[] = [];
  const share = (n: number) => (careers ? percent(n / careers) : '0%');
  out.push(
    ...table(
      ['Meta da etapa', 'Oferecidas', 'Cumpridas', 'Taxa'],
      p.goals.map((g) => [GOAL_LABELS[g.kind], String(g.offered), String(g.met), g.offered ? percent(g.met / g.offered) : '-']),
      ['left', 'right', 'right', 'right'],
    ),
    '',
    `Metas por etapa disputada: ${decimal(p.goalsPerRound, 2)} (a da equipe sempre, mais até duas).`,
    '',
    ...table(
      ['Prêmio do jogador', 'Ganhos', 'Carreiras'],
      p.awards.map((a) => [AWARD_INFO[a.kind].name, String(a.won), `${a.careers} (${share(a.careers)})`]),
      ['left', 'right', 'right'],
    ),
    '',
    `Carreiras com pelo menos um prêmio: ${p.careersWithAward} de ${careers} (${share(p.careersWithAward)}).`,
    `Momentos marcantes: ${
      p.milestones
        .filter((m) => m.careers > 0)
        .map((m) => `${lowerFirst(MILESTONE_INFO[m.kind].title)} em ${m.careers}`)
        .join('; ') || 'nenhum'
    }.`,
    `Hall da Fama: a família entrou em ${p.hallOfFame.familyCareers} de ${counted(careers, 'carreira', 'carreiras')}; pilotos do mundo por carreira: ${decimal(p.hallOfFame.worldMean)}.`,
    `Conquistas por carreira (das 40): ${decimal(p.achievements.mean)} em média (de ${p.achievements.min} a ${p.achievements.max})${p.achievements.dynastyMean !== null ? `; com a dinastia, ${decimal(p.achievements.dynastyMean)}` : ''}.`,
    '',
    ...table(
      ['Conquista', 'Carreiras', ...(p.achievements.dynastyMean !== null ? ['Com a dinastia'] : [])],
      p.byAchievement.map((a) => [achievementInfo(a.id).title, String(a.careers), ...(a.dynastyCareers !== null ? [String(a.dynastyCareers)] : [])]),
      ['left', 'right', 'right'],
    ),
    '',
    ...paragraph(
      [
        'As metas da etapa são sorteadas na abertura de cada fim de semana: a da equipe sempre; o rival, quando há rivalidade de',
        'verdade; o olheiro e o patrocinador, por chance. "Cumpridas" conta pela posição de chegada (o rival, terminando à frente',
        'dele). Os prêmios são os do piloto do jogador no fechamento de cada temporada da amostra (o de equipe, quando a equipe',
        'dele leva). As conquistas e o Hall da Fama são conferidos no fechamento de cada temporada; com a dinastia, também a cada',
        'passo da vida de dirigente e da 2ª geração. O robô não escolhe nada para conquistar: as que dependem de escolhas do',
        'jogador (fundar uma equipe, escalar um filho) quase não aparecem.',
      ].join(' '),
    ),
  );
  return out;
}

/** Os degraus mais altos de uma geração, no formato da seção 4. */
const tierSpread = (g: GenerationStats) => CATEGORIES.map((c, i) => `${c.tier}º ${g.highestTier[i] ?? 0}`).join(' · ');

const PAIRED_LABELS: Readonly<Record<PairedMeasure, string>> = {
  tier: 'Degrau mais alto',
  titles: 'Títulos',
  wins: 'Vitórias',
  topSeasons: 'Temporadas no topo',
};

/** As medianas da herança de um grupo de sucessões, numa linha. */
function inheritanceLine(label: string, i: InheritanceStats, note = ''): string {
  if (i.successions === 0) return `Herança (medianas), ${label}: nenhuma sucessão.`;
  return `Herança (medianas), ${label} (${counted(i.successions, 'sucessão', 'sucessões')}): patrimônio deixado ${cash(i.estate)} · imposto ${cash(i.tax)} · parte dos irmãos ${cash(i.siblingsShare)}${note} · com o herdeiro ${cash(i.inherited)}.`;
}

/** A seção 11 (Fase 6): as duas gerações de cada carreira, a sucessão e a família. */
function dynastySection(d: DynastyStats): string[] {
  const careers = counted(d.careers, 'carreira', 'carreiras');
  const heirs = d.childHeir + d.relativeHeir;
  const generationRow = (label: string, g: GenerationStats) => {
    const any = g.careers > 0;
    return [
      label,
      String(g.careers),
      any ? decimal(g.seasonsPerCareer) : '-',
      any ? decimal(g.averageStartAge) : '-',
      any ? decimal(g.averageStartTier) : '-',
      any ? decimal(g.averageHighestTier, 2) : '-',
      any ? percent(g.formulaShare) : '-',
      any ? percent(g.topShare) : '-',
      decimal(g.titlesPerCareer, 2),
      decimal(g.winsPerCareer),
      String(g.maxTitles),
      percent(g.titleSeasonShare),
    ];
  };
  const transitionOrder = [...BOT_TRANSITION_ORDER, ...TRANSITION_ROLES.filter((role) => !BOT_TRANSITION_ORDER.some((r) => r === role))];
  const share = (count: number, total: number) => (total ? ` (${percent(count / total)})` : '');
  const childCurrent = d.seats.current - d.seats.relativeCurrent;
  return [
    `Chegaram à 2ª geração: ${d.reached} de ${careers}. Herdeiro piloto: um filho ou uma filha que já corria em ${d.childHeir}; sem filho piloto, o parente jovem em ${d.relativeHeir}${d.relativeOverRacingChild ? ` (com um filho piloto preterido: ${d.relativeOverRacingChild})` : ''}.`,
    `Como a 1ª geração passou a família adiante: em vida, ${d.causes.handover} · por morte, ${d.causes.death} · por acidente, ${d.causes.accident}${heirs ? ` (aos ${decimal(d.averageFormerAge)} anos, em média)` : ''}.`,
    `Mortes antes dos ${FAMILY.ADULT_AGE} anos, de idade ou em acidente (tem de dar zero): 1ª geração, ${d.minorDeaths.gen1} · 2ª geração, ${d.minorDeaths.gen2}.`,
    '',
    ...table(
      [
        'Geração',
        'Carreiras',
        'Temporadas',
        'Idade de estreia',
        'Degrau de estreia',
        'Degrau mais alto',
        'Monopostos',
        'Topo',
        'Títulos',
        'Vitórias',
        'Máximo de títulos',
        'Temporadas com título',
      ],
      [
        generationRow('1ª geração', d.gen1),
        generationRow('2ª geração', d.gen2),
        generationRow('2ª: filho herdeiro', d.gen2ByHeir.child),
        generationRow('2ª: parente jovem', d.gen2ByHeir.relative),
      ],
    ),
    '',
    `Degrau mais alto, 1ª geração: ${tierSpread(d.gen1)}.`,
    `Degrau mais alto, 2ª geração: ${tierSpread(d.gen2)}.`,
    '',
    ...table(
      ['Pela semente (2ª contra a 1ª)', 'Mais', 'Igual', 'Menos', 'Filho herdeiro: mais', 'Igual', 'Menos'],
      PAIRED_MEASURES.map((m) => [
        PAIRED_LABELS[m],
        String(d.paired[m].more),
        String(d.paired[m].same),
        String(d.paired[m].less),
        String(d.pairedChild[m].more),
        String(d.pairedChild[m].same),
        String(d.pairedChild[m].less),
      ]),
    ),
    '',
    `Não ganha tudo: a 2ª geração foi campeã em ${percent(d.gen2.titleSeasonShare)} das temporadas; o máximo numa carreira foi ${counted(d.gen2.maxTitles, 'título', 'títulos')}.`,
    '',
    inheritanceLine('filho herdeiro', d.inheritance.child),
    inheritanceLine('parente jovem', d.inheritance.relative, ' (os filhos não recebem parte quando o parente herda)'),
    `Vaga do herdeiro: a equipe em que já corria em ${childCurrent} · uma equipe do kart regional (o parente jovem, que não corria) em ${d.seats.relativeCurrent} · uma equipe da frente, paga pela família, em ${d.seats.top} · a equipe da família em ${d.seats.family}. A da frente estava ao alcance em ${counted(d.seats.topAvailable, 'sucessão', 'sucessões')}; a da família, em ${d.seats.familyAvailable}.`,
    `Filho herdeiro na escolha (médias): ${decimal(d.heir.age)} anos, degrau ${decimal(d.heir.tier)}, ${counted(decimal(d.heir.ownSeasons), 'temporada', 'temporadas')} de carreira própria; ${decimal(d.heir.revealed)} traços de nascença revelados e ${decimal(d.heir.hidden)} ocultos. Fez o teste no kart: ${d.heir.kartTested} de ${d.heir.heirs}.`,
    `Família na sucessão: ${decimal(d.family.childrenPerFamily)} filhos por família (sem filhos: ${d.family.childless}); com carreira de piloto, ${decimal(d.family.racingChildrenPerFamily)} por família. Fizeram o teste no kart: ${d.family.kartTests} de ${counted(d.family.children, 'filho', 'filhos')}. Traços de nascença dos filhos já revelados na escolha: ${d.family.traitsRevealed} de ${d.family.traits}${share(d.family.traitsRevealed, d.family.traits)}.`,
    `Parentes por caminho (os filhos que não herdaram): ${RELATIVE_PATHS.map((path) => `${RELATIVE_PATH_INFO[path].label}: ${d.relatives[path]}`).join(' · ')}.`,
    `Ano de transição da 1ª geração: ${transitionOrder.map((role) => `${TRANSITION_ROLE_INFO[role].label}: ${d.transition[role]}`).join(' · ')} · sem ano de transição: ${d.transition.none}.`,
    `Depois de parar de correr (1ª geração, temporadas por carreira): ano de transição: ${decimal(d.afterDriving.transition, 2)} · equipe própria: ${decimal(d.afterDriving.owner, 2)} · cargo de chefe de equipe: ${decimal(d.afterDriving.principal, 2)} · sem equipe: ${decimal(d.afterDriving.none, 2)}.`,
    `Eventos de gestão do dirigente (1ª geração): ${d.managementEvents.events}, em ${d.managementEvents.careers} de ${careers}${d.managementEvents.careers ? ` (${decimal(d.managementEvents.events / d.managementEvents.careers)} por carreira com evento)` : ''}. Textos repetidos para o mesmo dirigente: ${d.managementEvents.repeatedTexts} (em ${d.managementEvents.careersWithRepeats} de ${careers}).`,
    `Equipe da família: a 2ª geração correu por ela em ${counted(d.familyTeam.seasons, 'temporada', 'temporadas')}, em ${d.familyTeam.careers} de ${counted(d.gen2.careers, 'carreira', 'carreiras')}.`,
    '',
    ...paragraph(
      [
        'Cada carreira continua depois das temporadas da amostra, com o mesmo robô.',
        `A 1ª geração corre até os ${SIM_DYNASTY.RETIRE_AGE} anos, faz o ano de transição no papel que mais rende para o robô (o cachê do ano, que pesa`,
        'menos com o caixa folgado, e o legado que serve ao que vem depois: a mentoria de um filho que corre, ou de um jovem do grid',
        'para quem vai comprar equipe; a TV para quem vai procurar cargo; a marca, que paga mais, com um filho que corre ou quer correr),',
        'vira dirigente (compra uma equipe se o preço couber no caixa com folga, senão aceita um cargo, senão acompanha de fora) e',
        `passa o comando em vida quando um filho com carreira de piloto chega aos ${SIM_DYNASTY.HEIR_RACING_AGE} anos, mas espera enquanto um filho`,
        'mais novo, que já corre ou quer correr, parecer mais promissor (pela avaliação dos treinadores, pelo teste no kart e pelos',
        `talentos e defeitos revelados) e, até os ${BOT_FAMILY_WAIT_AGE} anos do herdeiro, enquanto ele não alcança a equipe da família (a`,
        'categoria dela ou um degrau vizinho), se ela corre acima dele.',
        `Aos ${SIM_DYNASTY.HANDOVER_AGE} anos, a espera acaba: passa o comando ao filho piloto ou, sem filho`,
        'piloto, ao parente jovem. Morrer antes também abre a sucessão. O robô escolhe o herdeiro entre os filhos que já correm,',
        'sobretudo pela avaliação dos treinadores e pelo teste no kart (o degrau em que corre, os talentos e defeitos revelados e a',
        'idade também contam); o parente jovem só herda quando nenhum filho corre. A vaga: a da família, quando está ao alcance;',
        'senão, uma equipe da frente, se o patrimônio herdado cobrir; senão, a equipe em que o herdeiro já corria. A 2ª geração corre até os',
        `${SIM_DYNASTY.RETIRE_AGE} anos ou ${SIM_DYNASTY.GEN2_MAX_SEASONS} temporadas e, no fim de cada uma, fica com a proposta da equipe da família quando ela está`,
        'no degrau mais alto ao alcance (senão, a equipe mais forte, como sempre). Aqui a 1ª geração conta a vida de piloto',
        'inteira: as temporadas da amostra e as que vieram até parar (as seções 1 a 10 contam só as da amostra). "Temporadas"',
        'são as completas como piloto da família, em média; "idade de estreia" e "degrau de estreia", os da primeira temporada',
        'como piloto da família (o herdeiro já vinha de uma carreira própria, que aparece na linha do filho herdeiro na',
        'escolha); "degrau mais alto" conta o da estreia; "monopostos" e "topo", a parcela que chegou ao 4º degrau e ao último.',
        'As linhas "filho herdeiro" e "parente jovem" separam a 2ª geração por quem herdou: o parente jovem nasce na sucessão,',
        'com potencial próprio, sem herança de traços nem teste no kart, e só os filhos medem as regras da dinastia. A tabela',
        'pela semente põe lado a lado as duas gerações da mesma carreira em quatro medidas (com o talento alto, quase todas as',
        'carreiras chegam ao topo e o degrau mais alto empata: aí valem os títulos, as vitórias e as temporadas no topo); as',
        'três últimas colunas contam só as carreiras em que um filho herdou. A herança é o patrimônio de quem passou a família',
        'adiante (com a equipe própria, se houver), o imposto, a parte dos irmãos e o que ficou com o herdeiro. O bônus de',
        'talento vale para o piloto de cada geração: o da semente o recebe na criação; o herdeiro, ao assumir o carro, só a parte',
        'que dura a carreira, a do potencial (desde a Fase 8: nos atributos, perto do topo, o bônus eram anos de treino de graça).',
      ].join(' '),
    ),
  ];
}
