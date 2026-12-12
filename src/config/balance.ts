/**
 * Configuração de balanceamento: o lugar dos números que equilibram o jogo.
 *
 * Regra (vale da Fase 1 em diante): probabilidade, multiplicador, limite, custo, idade, peso de
 * fórmula, tudo o que se ajusta para equilibrar o jogo entra AQUI, numa tabela com nome e com um
 * comentário dizendo o que o número faz e de onde ele veio. No código do motor fica só a conta,
 * lendo a tabela. Assim, quem calibra o jogo mexe num arquivo, e o relatório do simulador
 * (`npm run sim`) diz o que a mudança causou.
 *
 *   export const NOME_DA_REGRA = {
 *     // Chance por etapa de …; 3% dá cerca de uma vez a cada três temporadas.
 *     CHANCE_POR_ETAPA: 0.03,
 *   } as const;
 *
 * Este arquivo não importa nada do motor (`src/engine`), para o motor poder importá-lo sem
 * formar um ciclo.
 *
 * As tabelas que já existiam antes da grande atualização continuam onde nasceram, ao lado do
 * sistema que cada uma regula, e estão mapeadas em BALANCE_TABLES. Quando uma fase mexer numa
 * dessas regras, ou numa regra cujo número ainda está solto no meio do código, traz os números
 * para cá no mesmo PR e atualiza o mapa. `tests/balance.test.ts` confere que o mapa cobre todas as
 * constantes exportadas (nome em maiúsculas) do motor e dos dados e barra constante de módulo nova
 * fora daqui; número solto no meio de uma conta ele não vê: aí vale a revisão.
 */

/**
 * Limites de registro (não mudam o jogo; só o quanto de história o save guarda).
 */
export const HISTORY_LIMITS = {
  // Temporadas guardadas para os gráficos de tendência (atributos e caixa). 60 cobre duas
  // gerações inteiras de uma dinastia e pesa menos de 20 kB no save.
  SEASON_TREND: 60,
  // Toques em lances decisivos guardados em `relations.rivalryLog` (Fase 4), para a Fase 5 usar.
  // 40 cobrem várias temporadas de um piloto brigador e pesam menos de 5 kB no save.
  RIVALRY_LOG: 40,
} as const;

/* ------------------------------------------------------------------ */
/* Nascimento (Fase 2)                                                 */
/* ------------------------------------------------------------------ */

/**
 * O sorteio do nascimento: família, corpo e mente, talentos e defeitos. Os textos (cidades,
 * profissões, nomes dos traços) ficam em `src/data/birth.ts`; aqui só os números.
 */
export const BIRTH = {
  // Sorteios refeitos de graça no começo da carreira. Os extras ficam atrás da flag premium.
  FREE_REROLLS: 3,
  // Sorteios extras da versão premium, quando ela existir. É o teto que o motor aceita.
  PREMIUM_EXTRA_REROLLS: 7,
  // Chance de nascer num bairro da capital; o resto nasce numa cidade do interior paulista.
  CAPITAL_CHANCE: 0.5,
  // Aptidões de corpo e mente: normal com média 50 e desvio 15, limitada a 15–95 e arredondada.
  // Com esse desvio, dois terços dos pilotos ficam entre 35 e 65 em cada aptidão.
  APTITUDE_MEAN: 50,
  APTITUDE_SD: 15,
  APTITUDE_MIN: 15,
  APTITUDE_MAX: 95,
  // Renda da família: a profissão da mãe e a do pai valem de 1 a 3 cada; a soma (2 a 6) escolhe a
  // linha das tabelas abaixo (índice = soma − 2). Antes da Fase 2 todo estreante começava com
  // R$ 30.000 e recebia R$ 24.000 por ano durante cinco anos; a família pobre ajuda menos e por
  // menos tempo, mas a mais bem empregada chega perto disso.
  SAVINGS_BY_INCOME: [16_000, 19_000, 22_000, 25_000, 28_000],
  // Variação das economias em torno do valor da linha (±15%), arredondada a R$ 500.
  SAVINGS_VARIATION: 0.15,
  // Ajuda por ano. Na Fase 8 cada linha subiu R$ 4 mil (eram 16 a 24 mil): com os cartões de
  // dinheiro da Fase 5, a mediana do caixa no fim da primeira temporada tinha caído de R$ 17 mil
  // para R$ 13,7 mil. Subir as economias não resolvia: com mais caixa no começo, o robô dispensa o
  // trabalho paralelo e termina o ano com menos.
  SUPPORT_PER_SEASON_BY_INCOME: [20_000, 22_000, 24_000, 26_000, 28_000],
  SUPPORT_SEASONS_BY_INCOME: [3, 3, 4, 4, 4],
  // Talentos e defeitos de cada piloto: um talento, um defeito e um terceiro de qualquer tipo.
  TALENTS: 1,
  DEFECTS: 1,
  EXTRA_TRAITS: 1,
  // Quem nasce no interior começa na equipe menor do kart regional (a única que aceita um piloto
  // que mora longe), paga viagens a cada etapa e treina num lugar com menos estrutura.
  INTERIOR_TEAM_ID: 'garagem',
  INTERIOR_TRAVEL_PER_ROUND: 500,
  INTERIOR_TRAINING_FACTOR: 0.9,
  // Categorias disputadas no Brasil: só nelas morar no interior pesa (viagens e evento da mudança).
  INTERIOR_CATEGORIES: ['kart-regional', 'kart-national'],
  // O evento da mudança para São Paulo aparece depois desta etapa (e volta a cada temporada
  // enquanto o piloto ficar no interior).
  MOVE_EVENT_ROUND: 2,
  // Mudar com a família: custa mais e a moral sente pouco. Morar com parentes: custa menos, mas a
  // saudade pesa mais.
  MOVE_WITH_FAMILY_COST: 8_000,
  MOVE_WITH_FAMILY_MORALE: -5,
  MOVE_WITH_RELATIVES_COST: 3_000,
  MOVE_WITH_RELATIVES_MORALE: -12,
} as const;

/**
 * Corpo e mente na ficha inicial: cada ponto de aptidão acima (ou abaixo) de 50 soma (ou tira)
 * esta fração de ponto nos atributos ligados. Reflexo 80 dá +3,6 de velocidade e +1,8 de
 * ultrapassagem. O carisma não mexe em atributo de pilotagem: pesa nos patrocinadores.
 */
export const APTITUDE_LINKS = {
  reflexes: { pace: 0.12, overtaking: 0.06 },
  physique: { focus: 0.08, wetSkill: 0.08 },
  intelligence: { racecraft: 0.12, tyreManagement: 0.08 },
  composure: { consistency: 0.1, defending: 0.08 },
  charisma: {},
} as const;

/**
 * Corpo e mente ao longo da carreira. `k` é a aptidão em relação a 50, de −1 (0) a +1 (100).
 */
export const APTITUDE_EFFECTS = {
  // Potencial: soma esta fração da média de reflexo, físico, inteligência e frieza acima de 50 (ou
  // tira, abaixo de 50), até POTENTIAL_BONUS_MAX pontos para cada lado. A média das quatro aptidões
  // tem desvio de 7,5: um nascimento muito bom (média 65 ou mais, um em cada quarenta) soma 5
  // pontos, o teto, e um muito ruim tira 5. Era 0,1 até a Fase 8 (um ponto, raramente dois): o
  // potencial era quase todo do perfil escolhido, e o piloto técnico (86) nunca passava de "talento
  // fraco". Com 0,3, cada perfil se espalha por duas faixas de talento (BALANCE_TARGETS.TALENT).
  POTENTIAL_PER_POINT: 0.3,
  POTENTIAL_BONUS_MAX: 5,
  // Reflexo: a dispersão da reação na largada cai até 30% (e sobe até 30% com reflexo 0).
  REFLEX_START_SPREAD: 0.3,
  // Físico: o cansaço das provas longas cai até 40%. Prova longa vai de 20 minutos (peso 0) a 60
  // minutos ou mais (peso 1): no kart não pesa; no Grand Prix Mundial pesa inteiro.
  PHYSIQUE_FATIGUE: 0.4,
  LONG_RACE_MINUTES: [20, 60],
  // Físico na chuva: até 0,08% de tempo de volta com a pista encharcada (cerca de 6 pontos de chuva).
  PHYSIQUE_WET_PACE: 0.0008,
  // Frieza: soma até 0,2 ao logit das disputas (como atacante e como defensor), mais 0,3 na última
  // volta, quando a chance de erro também cai até 35%.
  COMPOSURE_DUEL: 0.2,
  COMPOSURE_LAST_LAP_DUEL: 0.3,
  COMPOSURE_LAST_LAP_ERROR: 0.35,
  // Carisma: valor das propostas de patrocínio (até ±20%) e satisfação dos patrocinadores por etapa
  // (até ±0,5 ponto).
  CHARISMA_SPONSOR_VALUE: 0.2,
  CHARISMA_SATISFACTION: 0.5,
} as const;

/**
 * Efeito de cada talento e defeito na pista, em modificadores simples (a Fase 4 usa os mesmos
 * traços nas chances dos lances). Referência: 0,1% de tempo de volta vale cerca de 7 pontos de
 * velocidade. Campos ausentes são neutros.
 *
 * - wetPace: fração do tempo de volta por unidade de umidade (negativo = mais rápido).
 * - wetError: multiplica a chance de erro por (1 + wetError × umidade).
 * - startSpread / startGain: multiplica a dispersão da reação na largada / soma segundos à volta de largada.
 * - tyreWear: multiplica o desgaste dos pneus.
 * - training: multiplica o ganho de treino.
 * - qualifying: fração do tempo de volta na classificação.
 * - injury: multiplica a chance de lesão num acidente.
 * - collision / attack: multiplica a chance de toque numa disputa frustrada / soma ao logit do ataque.
 * - debutPace / debutError: tempo de volta e chance de erro nas estreias.
 */
export const TRAIT_EFFECTS = {
  rainMaster: { wetPace: -0.0015, wetError: -0.3 },
  rainFear: { wetPace: 0.0015, wetError: 0.5 },
  bornStarter: { startSpread: 0.7, startGain: -0.25 },
  slowStarter: { startSpread: 1.3, startGain: 0.25 },
  tyreSaver: { tyreWear: 0.88 },
  tyreEater: { tyreWear: 1.14 },
  quickLearner: { training: 1.2 },
  slowLearner: { training: 0.85 },
  qualifyingKing: { qualifying: -0.001 },
  qualifyingNerves: { qualifying: 0.001 },
  ironBody: { injury: 0.5 },
  fragile: { injury: 1.8 },
  cleanRacer: { collision: 0.7 },
  hothead: { collision: 1.4, attack: 0.1 },
  bigStage: { debutPace: -0.001, debutError: 0.85 },
  debutNerves: { debutPace: 0.002, debutError: 1.4 },
} as const;

/** Gatilhos de revelação dos traços ocultos. */
export const TRAIT_REVEAL = {
  // Posições ganhas (ou perdidas) na primeira volta que revelam o largador nato (ou a largada sonolenta).
  START_POSITIONS: 2,
  // Desgaste de pneus da pista (1 = médio) a partir do qual uma corrida completa revela o poupador
  // ou o gastador: 3 das 10 pistas do kart regional.
  HIGH_WEAR_TRACK: 1.1,
  // Dano no carro numa corrida (a soma dos toques e rodadas; um abandono por batida vale 1) a partir do
  // qual ela conta como batida e revela o corpo de ferro ou o frágil, mesmo sem abandono (Fase 8). 0,3 é
  // o teto do toque de disputa lado a lado (`RACE_MOMENTS.CONTACT.PLAYER_DAMAGE`): daí para cima foi
  // pancada. Só com o abandono, o gatilho acontecia em 30% das temporadas e 4 em cada 10 pilotos com o
  // traço chegavam à 5ª temporada sem saber dele; com o dano forte, acontece em 64% das temporadas.
  HARD_HIT_DAMAGE: 0.3,
  // Revelações por temporada, no máximo (Fase 8). Quase todos os gatilhos acontecem cedo (a estreia
  // na etapa 1, a classificação contra o companheiro nas duas primeiras, o balanço do ano na última)
  // e os três traços saíam quase todos na primeira temporada: no simulador (50 carreiras), 2,64 das 3
  // revelações eram dela e só 34% das carreiras a fechavam com algum traço oculto. Com uma por
  // temporada, o traço cujo gatilho aconteceu numa temporada já servida espera o gatilho se repetir
  // numa seguinte, e as três revelações se espalham pelas três primeiras temporadas.
  MAX_PER_SEASON: 1,
} as const;

/* ------------------------------------------------------------------ */
/* Economia, polos e portas (Fase 3)                                   */
/* ------------------------------------------------------------------ */

/**
 * Polos: o que custa e o que rende morar onde o campeonato tem base. As chaves são os ids de
 * `src/data/hubs.ts`. São Paulo é a casa do piloto: sem mudança e sem aluguel de polo (o custo de
 * vida da categoria já cobre morar com a família).
 */
export const HUB_RULES = {
  // Mudança para o polo, paga uma vez na chegada: passagens, caução do aluguel e curso do idioma.
  MOVE_COST: { 'sao-paulo': 0, italia: 45_000, inglaterra: 70_000 },
  // Aluguel de um quarto perto da equipe, por temporada (lançado em parcelas por etapa).
  RENT_PER_SEASON: { 'sao-paulo': 0, italia: 60_000, inglaterra: 95_000 },
  // A família longe pesa: moral tirada no começo de cada temporada morando fora do país.
  FAMILY_FAR_MORALE: -8,
  // Idioma novo: no primeiro ano no polo o treino rende 10% menos e a equipe começa confiando menos.
  LANGUAGE_TRAINING_FACTOR: 0.9,
  LANGUAGE_TEAM_TRUST: -5,
  // Em troca, quem mora no polo aparece: pontos de interesse a mais das equipes dos campeonatos dali.
  VISIBILITY_INTEREST: 6,
} as const;

/**
 * Custos de correr que não são a vaga, por campeonato (ids das categorias). Viagem: por etapa
 * (estrada pelo estado no regional, avião e hotel no Brasileiro, deslocamentos pela Europa nos de
 * fora). Equipamento: por temporada (capacete, macacão, pneus de treino e, no kart, a revisão do
 * motor). No Grand Prix Mundial a equipe paga tudo.
 */
export const RUNNING_COSTS = {
  TRAVEL_PER_ROUND: { 'kart-regional': 300, 'kart-national': 1_200, 'kart-international': 5_000, f4: 4_000, f3: 12_000, f2: 25_000, f1: 0 },
  EQUIPMENT_PER_SEASON: { 'kart-regional': 3_000, 'kart-national': 8_000, 'kart-international': 40_000, f4: 35_000, f3: 90_000, f2: 180_000, f1: 0 },
  // A vaga da rede de segurança deixou de ser de graça: é uma vaga de aluguel na equipe mais fraca,
  // por esta fração do preço de tabela da vaga mais barata do campeonato (1 = preço cheio: quem não
  // interessa a ninguém não ganha desconto). Pode ser paga a crédito: é o que faz terminar mal
  // custar dinheiro sem nunca deixar o piloto a pé.
  FALLBACK_SEAT_SHARE: 1,
} as const;

/**
 * Patrocinadores em escada. O porte (1 = comércio do bairro, 2 = empresa regional, 3 = marca
 * grande) continua saindo do resultado, mas cada campeonato tem um teto, e marca grande só fecha
 * com quem tem título e visibilidade (reputação).
 */
export const SPONSOR_LADDER = {
  // Maior porte que se apresenta em cada campeonato: no kart regional, só o comércio do bairro.
  MAX_TIER: { 'kart-regional': 1, 'kart-national': 2, 'kart-international': 2, f4: 2, f3: 3, f2: 3, f1: 3 },
  // Marca grande antes das fórmulas de cima: só com um título na carreira e esta reputação.
  BIG_BRAND_MIN_REPUTATION: 30,
  // Degrau até onde o valor pago por cada porte acompanha o preço do campeonato (índice = porte).
  // O comércio do bairro acompanha o piloto até o Campeonato Brasileiro de Kart (R$ 9 mil no
  // regional, R$ 22 mil no Brasileiro) e dali para cima paga o valor do Brasileiro; a empresa
  // regional e a marca grande acompanham o piloto até o topo (a regional paga 36% do valor de
  // referência do campeonato; a grande, 60%: ver SPONSOR_RULES.TIER_SHARE). Até a Fase 7 o comércio
  // do bairro pagava valor de kart regional em qualquer degrau, e só o campeão regional conseguia
  // pagar o Brasileiro: o resto ficava anos no regional e o robô ganhava o campeonato de lá.
  VALUE_CEILING_TIER: [7, 2, 7, 7],
  // Patrocínio esperado ao subir de degrau: a equipe de cima conta com esta fração do valor de um
  // patrocinador do porte que o resultado do piloto atrai no campeonato novo (se ele tiver cota
  // livre ou um patrocinador menor para trocar). É o que deixa o campeão pobre subir com
  // patrocínio e bolsa, sem precisar de investidor.
  EXPECTED_ON_PROMOTION: 1,
  // Quem sobe de degrau com o piloto dá um desconto na meta: tantas posições a mais na primeira
  // temporada no campeonato novo, até o teto. Na renovação, a meta volta à do porte.
  PROMOTION_TARGET_RELIEF: 4,
  MAX_TARGET: 15,
} as const;

/**
 * Academia como porta: além do convite por evento, uma equipe do topo chama no fim do ano quem
 * cumpre estes requisitos (todos visíveis na tela Caminhos). Ela paga a vaga; cobra exclusividade
 * e resultado.
 */
export const ACADEMY_DOOR = {
  // Do Campeonato Brasileiro de Kart (2º degrau) à Fórmula Elite (6º).
  MIN_TIER: 2,
  MAX_TIER: 6,
  // Idade máxima na temporada seguinte e pior posição final aceita. A idade era 21 até a Fase 8:
  // o piloto que começa no kart aos 14 a 17 anos chega ao Brasileiro perto dos 21, e a porta quase
  // nunca abria (o robô sem talento passou por uma academia em 1 a 4 de 200 carreiras).
  MAX_AGE: 23,
  MAX_POSITION: 3,
  // Fração da vaga que a academia paga, e a posição final que ela exige a cada temporada.
  SUPPORT_SHARE: 1,
  TARGET_POSITION: 6,
  // Exclusividade: quantos patrocinadores pessoais o piloto da academia pode ter.
  MAX_PERSONAL_SPONSORS: 1,
} as const;

/**
 * Investidor: paga a vaga de uma proposta e leva uma fatia dos ganhos para sempre. Ganho é o que o
 * piloto recebe por correr: salário, bônus e o que sobra dos patrocínios depois de pagar a parcela
 * da vaga. É a porta cara, e a Fase 8 a deixou cara de verdade. Era a pendência da Fase 3: com
 * fatias de 10% e 15% sobre ganhos que só existem no topo, ela saía quase de graça no kart e virou
 * o caminho padrão (48 de 50 carreiras do simulador terminavam com investidor). Agora as fatias são
 * maiores e crescem com a posição final, e há um mínimo por temporada, que pesa desde o kart.
 */
export const INVESTOR = {
  // Quem ele procura: até esta posição final e esta idade (na temporada seguinte).
  MAX_POSITION: 8,
  MAX_AGE: 25,
  // Fatia pela posição final: até o 3º lugar, 15%; até o 5º, 20%; até o 8º, 30% (quem aposta num
  // resultado pior cobra mais). Eram 10% até o 3º e 15% até o 8º.
  SHARE_TOP3: 0.15,
  SHARE_TOP5: 0.2,
  SHARE_TOP8: 0.3,
  // Quem já tem investidor consegue outro aporte até esta posição; cada vaga a mais soma esta fatia,
  // até o teto (eram 5 pontos por vaga, até 40%).
  KEEP_POSITION: 12,
  EXTRA_SEAT_SHARE: 0.1,
  MAX_SHARE: 0.5,
  // Mínimo por temporada: mesmo que a fatia renda menos (ou nada, enquanto o patrocínio só cobre a
  // vaga), ele leva esta fração do custo de vida anual do campeonato em que o piloto corre, em
  // parcelas por etapa: R$ 3 mil no kart regional, R$ 5 mil no Brasileiro, R$ 15 mil na Fórmula
  // Júnior, R$ 60 mil na Fórmula Elite. Acompanha o degrau sem acompanhar o preço da vaga: cobrar
  // sobre o patrocínio inteiro, que nas fórmulas mal cobre a vaga, virava espiral de dívida (Fase 3).
  MIN_PER_SEASON_LIVING_SHARE: 0.5,
  // Último recurso: depois deste número de temporadas seguidas sem nenhuma porta, um investidor
  // aparece para qualquer piloto, cobra mais caro e, se nenhuma equipe fez proposta, traz uma vaga
  // numa equipe do meio do grid (posição na ordem de forças, a partir de 0). A fatia era 25%.
  LAST_RESORT_AFTER: 2,
  LAST_RESORT_SHARE: 0.35,
  LAST_RESORT_TEAM_RANK: 6,
} as const;

/**
 * Vaquinha da cidade: só com bom resultado e carisma. O dinheiro entra uma vez; em troca, a
 * torcida local cobra o resultado da temporada seguinte.
 */
export const CROWDFUND = {
  // Do kart regional à Fórmula Júnior (4º degrau): depois disso os valores são grandes demais para uma cidade.
  MAX_TIER: 4,
  MAX_POSITION: 5,
  // Carisma de nascença mínimo (50 é o piloto comum; quem não tem nascimento sorteado conta como
  // 50). Era 55 até a Fase 8: a porta ficava fechada para dois terços dos pilotos.
  MIN_CHARISMA: 50,
  // Arrecadação de referência por degrau em que o piloto corre (índice = degrau), multiplicada
  // por (0,6 + carisma/100): carisma 50 arrecada 110% da referência; carisma 90, 150%. No
  // Brasileiro a referência subiu de R$ 80 mil para R$ 150 mil na Fase 8: é dali que se pede a
  // ajuda para a Fórmula Júnior, e R$ 90 mil não abriam vaga nenhuma lá.
  BASE_BY_TIER: [0, 20_000, 150_000, 250_000, 400_000],
  CHARISMA_BASE: 0.6,
  // Temporadas de intervalo entre duas vaquinhas.
  COOLDOWN_SEASONS: 3,
  // A torcida espera, no ano seguinte, a posição final de agora mais esta folga (no degrau de cima, vale o dobro).
  TARGET_SLACK: 4,
  // Pressão: moral tirada no começo da temporada cobrada, e o preço de decepcionar a cidade.
  PRESSURE_MORALE: -4,
  MISS_MORALE: -10,
  MISS_REPUTATION: -2,
} as const;

/**
 * Evento "A equipe pede um aporte extra": um patrocinador da equipe não pagou e ela pede dinheiro
 * ao piloto no meio do ano.
 */
export const TEAM_CASH_CALL = {
  // O pedido é esta fração do custo anual da vaga...
  SEAT_SHARE: 0.12,
  // ...mas nunca mais que esta fração do dinheiro que o piloto tem em caixa: ninguém pede a quem não tem.
  MAX_CASH_SHARE: 0.2,
  // Abaixo deste valor não vale pedir: a equipe só propõe parcelar ou segue sem o dinheiro.
  MIN_PAYMENT: 500,
  // Parcelar no contrato: o custo anual da vaga sobe esta fração.
  SPLIT_SEAT_SHARE: 0.08,
  // Recusar: chance de a equipe cortar as atualizações do equipamento.
  REFUSE_CUT_CHANCE: 0.4,
} as const;

/**
 * Trabalhos paralelos: dinheiro por etapa em troca de tempo de treino. Só até a Fórmula Júnior
 * (4º degrau): dali em diante a agenda não deixa.
 */
export const SIDE_JOBS = {
  MAX_TIER: 4,
  // Instrutor de kart: paga melhor; o treino rende 15% menos.
  instructor: { perRound: 800, training: 0.85, damageDiscount: 0 },
  // Ajudante de mecânico: paga menos, o treino rende 20% menos, mas o conserto depois de batida sai 30% mais barato.
  mechanic: { perRound: 600, training: 0.8, damageDiscount: 0.3 },
} as const;

/* ------------------------------------------------------------------ */
/* Corrida com lances e pneus (Fase 4)                                 */
/* ------------------------------------------------------------------ */

/**
 * Curva de desgaste dos pneus. O desgaste (0 = novo, 1 = na lona) continua somando um tanto por
 * volta (`SIM.TYRE_WEAR_PER_LAP`, vezes a pista, o piloto, o ritmo e o `wear` do composto em
 * `TYRES`). Esta tabela diz quanto tempo de volta o pneu perde em cada ponto da vida, em fração
 * do tempo de volta (0,01 = 1%, perto de 0,9 s numa volta de 90 s):
 *
 *   perda = fade × min(1, desgaste / FADE_BY)                      perde pouco no começo
 *         + plateau × (desgaste − FADE_BY) / (cliff − FADE_BY)     estabiliza: sobe devagar
 *         + drop × (desgaste − cliff) / (1 − cliff)                cai do penhasco
 *
 * Referência (pista de desgaste médio, piloto médio, ritmo equilibrado): o médio chega ao penhasco
 * em 25 voltas, o macio em 13 e o duro em 40. Passado o penhasco, cada volta custa perto de 1,2 s
 * a mais que a anterior com o médio, 1,6 s com o macio e 1 s com o duro (numa volta de 90 s). Antes
 * dele, a perda total fica em torno de 0,5% da volta: o pneu "estabiliza". No kart, quem anda no
 * ritmo equilibrado chega ao fim de uma corrida de 22 voltas com 70% de desgaste; no agressivo
 * desde a largada, passa do penhasco (80%) duas voltas antes da bandeirada.
 */
export const TYRE_CURVE = {
  // Desgaste até onde vai a perda do começo (o pico de aderência do pneu novo).
  FADE_BY: 0.1,
  COMPOUNDS: {
    // Kart: não há troca, mas o pneu acaba. Quem anda agressivo no começo cai do penhasco no fim.
    kart: { fade: 0.001, plateau: 0.004, cliff: 0.8, drop: 0.06 },
    // Macio: o mais rápido (ver `TYRES`), penhasco cedo e íngreme.
    soft: { fade: 0.002, plateau: 0.005, cliff: 0.72, drop: 0.09 },
    medium: { fade: 0.0015, plateau: 0.0045, cliff: 0.8, drop: 0.08 },
    // Duro: lento e durável; penhasco tarde e menos brusco.
    hard: { fade: 0.001, plateau: 0.004, cliff: 0.88, drop: 0.06 },
    intermediate: { fade: 0.0015, plateau: 0.005, cliff: 0.78, drop: 0.07 },
    wet: { fade: 0.0015, plateau: 0.005, cliff: 0.82, drop: 0.07 },
  },
  // Gestão de pneus do piloto: com 0, desgasta 30% mais que o piloto médio; com 100, 30% menos.
  MANAGEMENT_WORST: 1.3,
  MANAGEMENT_RANGE: 0.6,
  // Atrás do safety car (ou sob o virtual) o pneu quase não gasta.
  NEUTRALIZED_WEAR: 0.3,
  // Estados mostrados na tela (texto + cor): "novo" até FADE_BY; "bom" até esta fração do caminho
  // até o penhasco; "no limite" a esta distância do penhasco; "acabado" dali em diante.
  GOOD_UNTIL: 0.6,
  LIMIT_MARGIN: 0.08,
  // A IA (e o engenheiro automático) para nos boxes assim que o pneu passa do penhasco, se ainda
  // faltarem estas voltas: com menos que isso, a parada (perto de 25 s) custa mais do que arrastar o
  // pneu acabado até a bandeirada.
  PIT_PAST_CLIFF: 0,
  PIT_MIN_LAPS_LEFT: 6,
  // A IA poupa pneu (ritmo conservador) só quando poupar fecha a conta do stint (`aiSavesTyres`, em
  // `src/engine/ai/decisions.ts`), e só com mais que estas voltas de stint pela frente: nas últimas,
  // o que se economiza de pneu não volta em tempo. O número estava solto na conta e veio para cá na
  // Fase 8, com o mesmo valor.
  SAVE_MIN_STINT_LAPS: 3,
  // Janela ideal de parada: as últimas voltas antes do penhasco.
  PIT_WINDOW_LAPS: 4,
  // Estratégias que deixariam mais que esta fração da corrida depois do penhasco são descartadas.
  STRATEGY_MIN_LIFE: 0.95,
} as const;

/**
 * Toque entre dois carros: o que acontece depois do contato. Vale para as disputas de sempre e
 * para os lances decisivos. Estes números estavam soltos em `step.ts` e vieram para cá na Fase 4.
 */
export const RACE_CONTACT = {
  // Tempo perdido por quem ataca e por quem defende num toque sem abandono, em segundos.
  TIME_LOSS_ATTACKER: 2.0,
  TIME_LOSS_DEFENDER: 0.8,
  // Num toque com abandono: chance de o abandono ser de quem atacava, e o dano de quem segue.
  DNF_ATTACKER_SHARE: 0.6,
  DNF_SURVIVOR_DAMAGE: 0.2,
  // A chance de toque cai com a leitura de corrida: multiplica por (1,2 − leitura/100).
  RACECRAFT_BASE: 1.2,
} as const;

/**
 * Lances decisivos: a corrida pausa de 2 a 4 vezes e o jogador escolhe. Só o piloto do jogador tem
 * lances. Cada opção tem uma chance de dar certo, `sigmoid(logit)`, limitada a CHANCE_MIN–CHANCE_MAX.
 * O logit soma a base da opção (abaixo) com termos de atributo, equipamento, pneus, clima e do
 * perfil de nascença; `s(x) = (x − nível do grid da categoria) / SKILL_SCALE`.
 *
 * Em OPTIONS, por opção:
 * - risk: 0 = segura, 1 = moderada, 2 = arriscada (a tela vibra em alerta ao confirmar).
 * - base: logit de partida. sigmoid(0) = 50%; +1 leva a 73%; −1, a 27%.
 * - win / lose: o que acontece na volta do lance quando dá certo ou errado:
 *     time    segundos somados à volta do jogador (negativo = ganho)
 *     attack  soma ao logit das disputas em que o jogador ataca nesta volta
 *     defend  tira do logit das disputas em que o jogador defende nesta volta
 *     error   multiplica a chance de erro do jogador nesta volta
 *     wear    multiplica o desgaste do jogador nesta volta
 *     rival   segundos somados à volta do rival (ele erra ou tira o pé)
 * - crash / spin / contact (só em lose): de cada erro, a parte que vira abandono, rodada ou toque
 *   no rival; o resto é só o tempo perdido. O toque ainda passa pelos multiplicadores de sempre
 *   (leitura de corrida, rivalidade, esquentado ou piloto limpo).
 * - sure: a opção não tem como dar errado (ceder a posição); a chance é 100% e a base não conta.
 * Nas opções de parada (`rain.pit` e `pit.undercut`), `time` é o que muda no serviço dos boxes.
 */
export const RACE_MOMENTS = {
  // Uma corrida completa tem de 2 a 4 lances. A largada conta; a última volta fecha a conta
  // quando faltar lance para o mínimo.
  MIN_PER_RACE: 2,
  MAX_PER_RACE: 4,
  // Ataques e defesas somados, no máximo, e voltas de intervalo entre dois lances de disputa.
  MAX_DUELS: 2,
  // O intervalo é esta fração da corrida, com este mínimo de voltas (conta da largada também: não
  // há disputa nas primeiras voltas, com o pelotão ainda embolado). Nem na penúltima volta.
  COOLDOWN_SHARE: 0.3,
  COOLDOWN_LAPS: 4,
  // Distância (s) para o carro da frente que abre o lance de ataque, e para o de trás que abre a defesa.
  ATTACK_GAP: 0.5,
  DEFENSE_GAP: 0.5,
  // A defesa só abre se o carro de trás for mais rápido por pelo menos isto (s por volta).
  DEFENSE_PACE_EDGE: 0.05,
  // Última volta: o lance abre com um carro a até isto (s), à frente ou atrás. O "tudo ou nada" mira
  // o carro da frente se ele estiver a até LAST_LAP_REACH.
  LAST_LAP_GAP: 0.6,
  LAST_LAP_REACH: 1.2,
  // Um ataque que deu certo alcança o rival se ele estiver a até isto no fim da volta (s).
  REACH: 1.5,
  // Vantagem de ritmo levada em conta nas chances, limitada a esta faixa (s por volta).
  PACE_EDGE_RANGE: [-0.4, 0.8],
  CHANCE_MIN: 0.05,
  CHANCE_MAX: 0.97,
  // Pontos de atributo que valem 1 no logit dos termos de habilidade.
  SKILL_SCALE: 15,
  // A falta de nota de chuva, (1 − nota/100), entra multiplicada por isto: vale 1 para o piloto de
  // nota 50. Nas disputas, a forma do rival pesa esta fração da do jogador. (Estes números e os pesos
  // de forma, pneu e chuva de START, LAST_LAP e PIT estavam soltos nas contas de `moments.ts` e
  // vieram para cá na Fase 8, com os mesmos valores.)
  WET_DEFICIT: 2,
  DUEL_DEFENDER_FORM: 0.5,
  OPTIONS: {
    start: {
      // Por dentro: ganha até duas posições na primeira curva; errando, perde tempo e pode tocar.
      inside: { risk: 2, base: -0.2, win: { time: -0.45, attack: 1.5 }, lose: { time: 0.2 }, crash: 0.01, spin: 0, contact: 0.16 },
      // Por fora: ganho menor, sem toque.
      outside: { risk: 1, base: 0.5, win: { time: -0.3, attack: 0.8 }, lose: { time: 0.2 }, crash: 0, spin: 0, contact: 0 },
      // Segurar: defende a posição; no pior caso, patina um pouco.
      hold: { risk: 0, base: 2, win: { time: -0.05, defend: 1.5, error: 0.5 }, lose: { time: 0.15 }, crash: 0, spin: 0, contact: 0 },
    },
    attack: {
      // Mergulhar na freada: passa já; errando, perde a linha e pode tocar no rival.
      dive: { risk: 2, base: 0.6, win: { time: -0.2 }, lose: { time: 0.25 }, crash: 0.015, spin: 0.05, contact: 0.18 },
      // Esperar o erro: não custa nada (e poupa pneu); a chance depende do rival.
      wait: { risk: 0, base: 0, win: { rival: 1.4 }, lose: { wear: 0.85 }, crash: 0, spin: 0, contact: 0 },
      // Vácuo: depende da reta e do motor; errando, só perde um pouco de tempo.
      slipstream: { risk: 1, base: 0.3, win: {}, lose: { time: 0.3, wear: 1.15 }, crash: 0, spin: 0, contact: 0 },
    },
    defense: {
      // Fechar a porta: segura a posição; errando, perde a posição e pode haver toque e punição.
      block: { risk: 2, base: 0.3, win: { rival: 0.3 }, lose: { time: 0.2 }, crash: 0.01, spin: 0.03, contact: 0.22 },
      // Ceder: perde a posição sem perder tempo nem pneu.
      yield: { risk: 0, base: 0, sure: true, win: { time: -0.25, wear: 0.8 }, lose: {}, crash: 0, spin: 0, contact: 0 },
    },
    rain: {
      // Parar já: pneu certo antes dos outros; o risco é só a parada sair lenta.
      pit: { risk: 0, base: 2.2, win: { time: -0.5 }, lose: { time: 3.5 }, crash: 0, spin: 0, contact: 0 },
      // Ficar na pista com pneu de seco: ganha tempo e posição se segurar o carro.
      stay: { risk: 2, base: 0.3, win: { error: 0.4 }, lose: { time: 1.5 }, crash: 0.08, spin: 0.4, contact: 0 },
    },
    lastLap: {
      // Tudo ou nada: passa o rival (ou crava a volta); errando, pode rodar, tocar ou bater.
      allIn: { risk: 2, base: 0.5, win: { time: -0.35 }, lose: { time: 0.3 }, crash: 0.02, spin: 0.06, contact: 0.14 },
      // Garantir os pontos: leva o carro até a bandeirada defendendo a posição.
      secure: { risk: 0, base: 2.6, win: { time: 0.1, defend: 1.2, error: 0.3 }, lose: { time: 0.4 }, crash: 0, spin: 0, contact: 0 },
    },
    pit: {
      // Undercut: parada limpa e voltas de saída voando; errando, a parada sai lenta.
      undercut: { risk: 1, base: 0, win: { time: -0.4 }, lose: { time: 2.5 }, crash: 0, spin: 0, contact: 0 },
      // Overcut: mais voltas com pista livre; errando, o pneu cai do penhasco antes da parada.
      overcut: { risk: 1, base: -0.6, win: {}, lose: {}, crash: 0, spin: 0, contact: 0 },
    },
  },
  START: {
    // Peso da experiência + concentração (a mesma dupla da reação na largada) e da ultrapassagem.
    SKILL: 0.6,
    OVERTAKING: 0.4,
    DEFENDING: 0.3,
    // Reflexo e largador nato (perfil): 30% a menos de dispersão valem 0,45 no logit; 0,25 s de
    // ganho na largada valem 0,5.
    REACTION: 1.5,
    GAIN: 2,
    // Pista molhada atrapalha a largada de quem não sabe andar na chuva.
    WET: 1.2,
    // Peso da forma do piloto na reação; por fora conta esta fração do peso da ultrapassagem, e
    // segurar, esta fração da reação.
    FORM: 0.5,
    OUTSIDE_OVERTAKING: 0.5,
    HOLD_REACTION: 0.5,
  },
  ATTACK: {
    // Esperar o erro: chance-base e o que soma a ela.
    WAIT_BASE: 0.06,
    WAIT_PER_CONSISTENCY: 0.003,
    WAIT_PER_FOCUS: 0.002,
    WAIT_TYRE_LIMIT: 0.07,
    WAIT_TYRE_GONE: 0.15,
    WAIT_WET: 0.25,
    WAIT_PER_RACECRAFT: 0.003,
    WAIT_MAX: 0.6,
    // Vácuo: peso da sensibilidade da pista a motor (0,5 é neutro: numa pista de retas, 0,65, o vácuo
    // rende mais que o mergulho; numa travada, 0,35, bem menos) e da diferença de motor.
    SLIP_POWER: 4,
    SLIP_ENGINE: 0.04,
  },
  RAIN: {
    // Parar: cada ponto de equipe de box acima de 75 soma isto ao logit.
    PIT_PER_CREW: 0.03,
    // Ficar: pesos da nota de chuva e da leitura de corrida; quanto pesa a umidade que vem aí; e o
    // perfil de nascença (gênio na chuva: erro −30% e ritmo −0,15% por unidade de umidade).
    WET_SKILL: 0.9,
    RACECRAFT: 0.3,
    SEVERITY: 2.5,
    PROFILE_ERROR: 1.5,
    PROFILE_PACE: 300,
    // Dando certo, por estas voltas o pneu de seco perde só esta fração do que perderia na água.
    STAY_LAPS: 2,
    STAY_GRIP: 0.35,
  },
  LAST_LAP: {
    // Sem rival ao alcance, "tudo ou nada" é uma volta no limite: pesos de velocidade e consistência.
    PACE: 0.5,
    CONSISTENCY: 0.5,
    // Sem rival ao alcance, o ganho é em fração da volta (0,8%: 0,4 s num kartódromo, 0,7 s num
    // autódromo), e o piloto ataca melhor quem alcançar.
    SOLO_GAIN: 0.008,
    SOLO_ATTACK: 1,
    // Ainda sem rival: o que o pneu no limite e o acabado tiram do logit, e o peso da forma.
    TYRE_LIMIT: -0.4,
    TYRE_GONE: -1,
    FORM: 0.5,
    // Garantir: peso da consistência e do erro de última volta do perfil (frieza), que entra no
    // logaritmo com este piso.
    SECURE_CONSISTENCY: 0.5,
    SECURE_PROFILE: 2,
    SECURE_PROFILE_FLOOR: 0.2,
  },
  PIT: {
    // A pergunta aparece quando a parada planejada está a até estas voltas.
    LEAD_LAPS: 2,
    // Undercut: peso da equipe de box (acima de 75), da velocidade do piloto e do pneu gasto
    // (acima de 50% de desgaste, o pneu novo rende mais).
    CREW: 0.05,
    PACE: 0.3,
    WORN: 2,
    WORN_FROM: 0.5,
    // A parada mais rápida que um lance consegue, como fração do serviço perfeito (`RACE.PIT_SERVICE`).
    BEST_SERVICE: 0.8,
    // Dando certo: estas voltas de saída mais rápidas (fração da volta).
    OUT_LAPS: 2,
    OUT_LAP_PACE: -0.0025,
    // Overcut: voltas a mais na pista; cada volta de folga até o penhasco vale isto no logit (a folga
    // conta até este tanto de voltas, para mais ou para menos).
    STRETCH_LAPS: 3,
    MARGIN: 0.35,
    MARGIN_MAX_LAPS: 4,
    TYRE_MANAGEMENT: 0.5,
    PROFILE_WEAR: 3,
    // Dando certo: pneu poupado e pista livre. Dando errado: o pneu acaba antes da hora.
    STRETCH_WEAR: 0.75,
    STRETCH_PACE: -0.0015,
    STRETCH_FAIL_PACE: 0.005,
  },
  CONTACT: {
    // Dano do jogador e do rival num toque de lance, e o tempo que cada um perde (s). É um toque de
    // disputa lado a lado, mais leve que a batida de quem erra a freada sozinho (`RACE_CONTACT`).
    PLAYER_DAMAGE: [0.1, 0.3],
    RIVAL_DAMAGE: [0.05, 0.2],
    PLAYER_TIME: 1,
    RIVAL_TIME: 0.5,
    // De cada toque, a parte que tira alguém da corrida.
    DNF_SHARE: 0.12,
    // Chance de os comissários culparem o jogador (5 s e 1 ponto; com abandono do rival, a punição maior).
    FAULT: 0.4,
  },
  STYLE: {
    // Estilo do piloto, de 0 (cauteloso) a 100 (agressivo): 50 mais estes pesos.
    ATTACK_VS_DEFENCE: 0.4,
    PACE_VS_CONSISTENCY: 0.3,
    CONFIDENCE: 0.2,
    // Pavio curto (toque ×1,4) soma 16; pilotagem limpa (×0,7) tira 12.
    COLLISION: 40,
    // O ritmo escolhido pelo jogador também vale: agressivo soma, conservador tira.
    MODE: 12,
    // Faixas do rótulo: até aqui cauteloso; daqui em diante agressivo.
    CAUTIOUS_BELOW: 40,
    AGGRESSIVE_FROM: 60,
    // Chance mínima para o piloto aceitar uma opção arriscada [cauteloso, agressivo] e uma moderada.
    // A moderada não tem toque nem batida (errando, perde uns décimos de segundo). Até a Fase 7 o
    // limite dela era [55%, 30%], e "esperar o erro do rival" (16% de chance, em média) era a escolha
    // em 62% dos ataques, com o vácuo recusado mesmo com o dobro da chance.
    RISKY_MIN_CHANCE: [0.75, 0.45],
    MODERATE_MIN_CHANCE: [0.4, 0.15],
    // Lances com outro limite para a opção arriscada. Na chuva, ficar na pista vale a parada dos outros
    // quando dá certo, e o piloto agressivo aceita esse risco com menos chance. Até a Fase 7 valia o
    // limite geral, e só 12% dos lances de chuva ficavam na pista (dos pilotos agressivos, 7%). Com
    // [66%, 37%], ficam na pista 25% dos lances com talento 0 (200 carreiras de 20 temporadas) e 25% e
    // 37% com talento 4 e 8: quem anda melhor na chuva vê chance maior e arrisca mais.
    RISKY_MIN_CHANCE_BY_KIND: { rain: [0.66, 0.37] },
  },
} as const;

/** Rádio do engenheiro: quando ele fala (uma mensagem por volta, no máximo). */
export const ENGINEER_RADIO = {
  // Rival a até isto (s) que parou nesta volta: "dá para tentar o undercut".
  RIVAL_PIT_GAP: 3,
  // Carro de trás chegando: a até isto (s) e tirando pelo menos isto por volta.
  CLOSING_GAP: 2,
  CLOSING_RATE: 0.3,
  // Esse aviso só vale a partir desta volta e não se repete antes de passarem estas voltas.
  CLOSING_FROM_LAP: 3,
  CLOSING_REPEAT_LAPS: 4,
  // Aviso de chuva: quando faltam estas voltas para a previsão.
  RAIN_WARNING_LAPS: 2,
} as const;

/* ------------------------------------------------------------------ */
/* Eventos encadeados (Fase 5)                                         */
/* ------------------------------------------------------------------ */

/**
 * Cartões de evento: quantos saem por etapa, que categoria pesa mais, o tamanho de cada efeito e as
 * faixas que as condições dos dados citam por nome (os dados em `src/data/events` não têm número).
 * Calibrado com o simulador (`npm run sim`, seção 10).
 */
export const STORY_EVENTS = {
  // Cartões por etapa: de 1 a 3, com estes pesos (índice 0 = um cartão). Média de 1,4 por etapa:
  // umas 210 variantes em 15 temporadas, sem repetir.
  PER_ROUND: [65, 28, 7],
  // Peso de cada categoria no sorteio. O foco é a pista; a vida pessoal é rara.
  CATEGORY_WEIGHTS: { track: 40, career: 24, money: 16, health: 12, personal: 8 },
  // Peso de um evento dentro da categoria, pela frequência que os dados dão a ele.
  EVENT_WEIGHTS: { rare: 1, normal: 3, common: 6 },
  // Um evento que reage à etapa recém-disputada (condição `race`) pesa isto a mais: o toque de
  // domingo vira assunto na segunda-feira.
  REACTIVE_BOOST: 3,
  // Passos de cadeia por etapa (entram antes do sorteio e contam no total da etapa).
  MAX_CHAIN_STEPS_PER_ROUND: 1,
  // Cadeias em andamento ao mesmo tempo: mais que isso embaralha as histórias.
  MAX_ACTIVE_CHAINS: 4,
  // Etapas entre duas aparições do mesmo evento (com variantes diferentes), dentro da temporada.
  EVENT_SPACING: 5,
  // Começo de temporada: a proposta de patrocínio (se houver) e no máximo um cartão de pré-temporada.
  SEASON_START_CARDS: 1,

  // Tamanho dos efeitos (índice 0 = tamanho 1). Moral, confiança, fase, confiança da equipe e
  // relação com o companheiro, em pontos (0 a 100).
  STAT_STEPS: [3, 6, 10],
  // A reputação anda devagar (cerca de 10 pontos separam um degrau do seguinte).
  REPUTATION_STEPS: [1, 2, 4],
  // Dinheiro: fração do custo de vida anual da categoria (no kart regional, R$ 6 mil por ano:
  // R$ 300, R$ 900 e R$ 2.400; no Grand Prix Mundial, R$ 17,5 mil, R$ 52,5 mil e R$ 140 mil).
  MONEY_STEPS: [0.05, 0.15, 0.4],
  RIVALRY_STEPS: [8, 15, 25],
  // O que uma pessoa lembrada pensa do piloto (−100 a 100).
  ATTITUDE_STEPS: [15, 30, 50],
  SPONSOR_MOOD_STEPS: [5, 12, 22],
  // Interesse de uma equipe no piloto (0 a 100).
  INTEREST_STEPS: [6, 12, 20],
  GRID_PLACES: [3, 5, 10],
  PENALTY_POINTS: [1, 2, 3],
  // Atributos: um treino especial rende pouco; uma lesão mal curada tira pouco.
  ATTRIBUTE_STEPS: [0.3, 0.6, 1],
  // Rendimento do equipamento (motor e chassi, 40 a 99).
  CAR_STEPS: [0.5, 1, 1.5],
  // Custo anual da vaga e multa rescisória: fração do valor atual.
  SEAT_COST_STEPS: [0.04, 0.08, 0.15],
  RELEASE_FEE_STEPS: [0.15, 0.3, 0.5],
  // Relação com o parceiro ou parceira (0 a 100).
  RELATIONSHIP_STEPS: [4, 8, 14],
  // Etapas de uma lesão ou doença curta e longa.
  INJURY_ROUNDS: { short: 1, long: 3 },

  // Chances dos desfechos sorteados. `rest` é o que falta para 100%.
  ODDS: { sure: 1, likely: 0.75, even: 0.5, unlikely: 0.3 },
  // Prazos entre passos de cadeia, em etapas ou em temporadas (a partir da primeira etapa).
  DELAYS: {
    next: { rounds: 1, seasons: 0 },
    soon: { rounds: 3, seasons: 0 },
    later: { rounds: 6, seasons: 0 },
    nextSeason: { rounds: 0, seasons: 1 },
    twoSeasons: { rounds: 0, seasons: 2 },
    whenever: { rounds: 0, seasons: 0 },
  },

  // Faixas que as condições citam por nome.
  // Fases da vida (idade mínima de cada uma).
  AGE_STAGES: { teen: 0, young: 18, adult: 25, veteran: 35 },
  // Posição no campeonato: a pior posição de cada faixa; "metade de trás" começa depois do 10º.
  STANDING_LEVELS: { leader: 1, top3: 3, top5: 5, top10: 10, backHalf: 11 },
  // Indicadores de 0 a 100: muito baixo e baixo são "até"; alto e muito alto são "a partir de".
  STAT_LEVELS: { veryLow: 20, low: 35, high: 65, veryHigh: 80 },
  // Atitude de uma pessoa: hostil e negativa são "até"; positiva e fiel, "a partir de".
  ATTITUDE_LEVELS: { hostile: -40, negative: -1, positive: 0, loyal: 40 },
  // Caixa, em custos de vida anuais da categoria: no vermelho abaixo de 0; apertado até 0,5;
  // confortável até 4; rico daí para cima.
  CASH_LEVELS: { tight: 0.5, rich: 4 },
  // Aptidões de nascença (0 a 100): "alta" a partir de, "baixa" até.
  APTITUDE_LEVELS: { high: 65, low: 35 },
  // Rivalidade mínima para alguém ser "o rival" de um cartão.
  RIVAL_MIN: 20,
  // Interesse mínimo para uma equipe ser "a equipe interessada".
  INTERESTED_MIN: 55,
  // Posições ganhas ou perdidas do grid à bandeirada para a etapa contar como "ganhou" ou "perdeu muito".
  PLACES_SWING: 5,
  // Umidade da pista (0 a 1) a partir da qual a corrida conta como "na chuva".
  WET_RACE: 0.3,
  // Um lance decisivo vencido conta como "arriscado" se a chance mostrada era menor que isto.
  RISKY_MOMENT_CHANCE: 0.5,
  // O rival que volta ao grid (sem estar no grid de antes) ganha o nível de um piloto desta posição
  // na ordem de forças das equipes (0 = a mais forte, 9 = a mais fraca): o meio do grid.
  FOLLOWER_TEAM_RANK: 5,

  // Convite de academia: chance de passar na avaliação, pela nota do piloto em relação ao nível
  // da categoria e pelo potencial (a mesma conta dos eventos de antes da Fase 5).
  ACADEMY: { BASE: 0.4, RATING_DIVISOR: 40, POTENTIAL_PIVOT: 85, POTENTIAL_DIVISOR: 50, MIN: 0.2, MAX: 0.85 },
  // Convite de academia: quem recebe (degraus, idade, etapa e posição no campeonato).
  ACADEMY_INVITE: { MIN_TIER: 3, MAX_TIER: 6, MAX_AGE: 21, MIN_ROUND: 4, MAX_STANDING: 5 },
} as const;

/**
 * Perfis de patrocinador (Fase 5): cada um com valor, exigência e personalidade. O valor de
 * referência e a meta de cada porte continuam em SPONSOR_RULES (`src/engine/career/sponsors.ts`).
 */
export const SPONSOR_PROFILE_RULES = {
  // Multiplica o valor anual de referência do porte.
  VALUE: { low: 0.8, fair: 1, high: 1.2, premium: 1.4 },
  // Posições somadas à meta do porte: o patrocinador folgado aceita mais atrás; o exigente, menos.
  TARGET_SHIFT: { easy: 3, normal: 0, hard: -3 },
  // Quanto da queda de satisfação de cada etapa a personalidade sente (1 = normal).
  PATIENCE: { patient: 0.6, demanding: 1.4, vain: 1.1, discreet: 0.9, loyal: 0.5, impulsive: 1.6 },
  // Quanto da alta de satisfação ela sente (o vaidoso adora pódio; o discreto mal comemora).
  ENTHUSIASM: { patient: 1, demanding: 0.8, vain: 1.4, discreet: 0.8, loyal: 1.1, impulsive: 1.3 },
  // Satisfação de um patrocinador que acaba de assinar (a mesma de antes da Fase 5).
  START_SATISFACTION: 60,
  // O valor de cada proposta varia até 10% para cima ou para baixo (faixa de 20%), e metade dos
  // contratos vale por mais uma temporada (as mesmas contas de antes da Fase 5).
  VALUE_VARIATION: 0.2,
  EXTRA_SEASON_CHANCE: 0.5,
  // Pechinchar: o valor sobe isto e a meta aperta tantas posições, se o patrocinador topar.
  HAGGLE_VALUE: 1.2,
  HAGGLE_TARGET: -1,
} as const;

/* ------------------------------------------------------------------ */
/* Dinastia e aposentadoria (Fase 6)                                   */
/* ------------------------------------------------------------------ */

/**
 * Herança de talentos e defeitos. Cada filho nasce com três traços de nascença, como o fundador
 * (um talento, um defeito e um terceiro qualquer, sem os dois lados de um par): parte vem do pai ou
 * da mãe, parte é sorteada. Ficam ocultos até o teste no kart e as temporadas de carreira própria.
 * Aqui também estão os números do que se vê de um filho antes da sucessão (o teste, a avaliação dos
 * treinadores) e da evolução dele na carreira própria.
 */
export const HERITAGE = {
  // Chance de cada traço do pai ou da mãe passar para um filho. Com três traços, em média 1,2 passa:
  // o "gênio na chuva" costuma aparecer na família, e o "esquentado" também.
  INHERIT_CHANCE: 0.4,
  // Composição dos traços de um filho (a mesma do nascimento sorteado).
  TALENTS: 1,
  DEFECTS: 1,
  EXTRA_TRAITS: 1,
  // Teste no kart: a idade em que ele acontece (a adolescência, antes da carreira própria aos 14).
  KART_TEST_AGE: 12,
  // Custo do teste completo (um dia inteiro com instrutores) e do rápido (uma tarde).
  KART_TEST_COST: { full: 3_000, quick: 900 },
  // Quantos traços ocultos cada teste revela.
  KART_TEST_REVEALS: { full: 2, quick: 1 },
  // Vínculo que o filho perde quando a família não o leva ao teste.
  KART_TEST_SKIP_BOND: 4,
  // Diferença para o tempo de referência, em segundos: base, quanto cada ponto de teto abaixo do
  // teto de referência soma (acima dele, tira), quanto cada ano de formação no kart tira e o acaso
  // do dia (desvio). Um teto 90 com seis anos de kart fica a 0,1 s; um teto 70 sem kart, a uns 1,4 s.
  KART_TEST_GAP: { BASE: 0.6, REFERENCE_TALENT: 90, PER_TALENT_POINT: 0.04, PER_KART_YEAR: 0.08, SD: 0.12 },
  // Faixas da diferença para o veredito dos instrutores (até cada valor, em segundos).
  KART_TEST_VERDICTS: { outstanding: 0.2, promising: 0.45, average: 0.8 },
  // Chance de cada temporada de carreira própria (por fora ou no campeonato do jogador) revelar mais
  // um traço.
  SEASON_REVEAL_CHANCE: 0.5,
  // Evolução de um filho numa temporada de carreira própria por fora do campeonato do jogador, pelo
  // apoio da família: completo, básico ou nenhum. Os números estavam soltos em `closeChildSeason`; a
  // Fase 6 mexeu nessa conta (aprender rápido ou devagar) e os trouxe para cá, sem mudar os valores.
  SUPPORT_DEVELOPMENT: { full: 1, basic: 0.92, none: 0.85 },
  // Avaliação dos treinadores sobre o teto de um filho (`childScoutReport`, que a tela da sucessão e o
  // robô leem): o teto mínimo de cada faixa, da melhor para a pior (os rótulos estão em
  // SCOUT_BAND_LABELS, `src/data/heritage.ts`); abaixo da última, `limited`. Só existe com a carreira em
  // andamento ou depois deste tanto de anos de kart: antes, ninguém viu a criança pilotar. Valores de
  // antes da Fase 6, trazidos para cá sem mudança.
  SCOUT_BANDS: { outstanding: 90, veryPromising: 86, promising: 82, average: 76 },
  SCOUT_MIN_KART_YEARS: 0.5,
  // Aptidões de corpo e mente do herdeiro: esta parte vem do pai ou da mãe e o resto da média 50,
  // com o desvio abaixo (um herdeiro não é cópia de ninguém).
  APTITUDE_PARENT_WEIGHT: 0.5,
  APTITUDE_SD: 10,
  // Limites das aptidões (os mesmos do nascimento sorteado).
  APTITUDE_MIN: 15,
  APTITUDE_MAX: 95,
} as const;

/**
 * O ano de transição: o primeiro ano fora do carro. Cada papel paga um cachê por etapa (fração do
 * custo de vida de referência do personagem, que acompanha o prestígio dele) e deixa um legado.
 */
export const TRANSITION = {
  // Cachê por etapa, em custos de vida anuais de referência. Comentarista e embaixador também
  // ganham pela reputação (cada ponto acima de FEE_REPUTATION_FLOOR soma esta fração, por etapa).
  // Fase 8: eram 0,06 + 0,001 (TV) e 0,08 + 0,002 (marca), e um comentarista de reputação alta numa
  // temporada de 14 etapas recebia perto de dois anos de custo de vida (a marca, três): o cachê
  // decidia sozinho. Agora, com reputação 100 e 14 etapas, a mentoria paga 0,56 ano, a TV 1,09 e a
  // marca 1,62; com reputação 50, 0,56, 0,81 e 1,06. A marca segue a que mais paga, com a vida em
  // viagem; a mentoria, a que menos paga, com o legado para quem tem um filho nas pistas ou vai
  // comprar equipe; a TV fica no meio, com o prestígio para quem vai procurar cargo.
  FEE_SHARE: { mentor: 0.04, commentator: 0.05, ambassador: 0.06 },
  FEE_PER_REPUTATION: { mentor: 0, commentator: 0.0004, ambassador: 0.0008 },
  FEE_REPUTATION_FLOOR: 30,
  // Reputação mínima para cada papel (o embaixador precisa de um nome que venda).
  MIN_REPUTATION: { mentor: 0, commentator: 15, ambassador: 30 },
  // Reputação no fechamento do ano de transição: o comentarista fica em evidência, o embaixador
  // também; o mentor ganha se o pupilo terminar entre os 5 primeiros.
  SEASON_REPUTATION: { mentor: 0, commentator: 2, ambassador: 1 },
  MENTOR_TOP_REPUTATION: 2,
  MENTOR_TOP_POSITION: 5,
  // Mentor: o pupilo treina mais. Um piloto do campeonato ganha esta fração de ciclo de treino extra
  // por etapa; um filho, este multiplicador na evolução do ano.
  MENTOR_EXTRA_CYCLES: 0.5,
  MENTOR_CHILD_DEVELOPMENT: 1.12,
  // Idade máxima do pupilo que o mentor acompanha (pilotos do campeonato).
  MENTOR_MAX_AGE: 21,
  // Legado do mentor: o pupilo aceita a equipe do ex-mentor mais facilmente (pontos de atração).
  MENTOR_LOYALTY: 15,
  // Legado do comentarista: prestígio extra no mercado de dirigentes no fechamento do ano.
  COMMENTATOR_PRESTIGE: 6,
  // Legado do embaixador: a marca patrocina o herdeiro que correr (fração do custo da vaga da
  // categoria dele, por temporada) durante estas temporadas.
  AMBASSADOR_HEIR_SHARE: 0.15,
  AMBASSADOR_HEIR_SEASONS: 3,
  // A vida em viagem: relação com o parceiro e com os filhos no ano (embaixador e comentarista).
  TRAVEL_RELATIONSHIP: { mentor: 2, commentator: -2, ambassador: -4 },
  // No meio do ano, o ano de transição só começa logo depois de parar e com pelo menos esta parte do
  // calendário pela frente (o papel tem de durar). Quem para mais perto do fim faz o ano de transição
  // na temporada seguinte, inteiro, escolhido no fechamento.
  MIDSEASON_MIN_SHARE: 0.5,
  // Chance de um evento do ano de transição depois de cada etapa (cada evento sai uma vez).
  EVENT_CHANCE: 0.45,
  // Tamanho dos efeitos dos eventos (o tamanho 1, 2 ou 3 do evento escolhe a posição na lista):
  // dinheiro em custos de vida anuais; reputação e moral em pontos; relação com o parceiro e vínculo
  // dos filhos em pontos (EVENT_BOND vale para os dois).
  EVENT_MONEY: [0.05, 0.15, 0.3],
  EVENT_REPUTATION: [1, 2, 3],
  EVENT_MORALE: [3, 6, 10],
  EVENT_BOND: [3, 6, 10],
} as const;

/**
 * O peso do sobrenome. Da segunda geração em diante, o herdeiro carrega a fama da família: mais
 * reputação e mais contatos, e a imprensa compara o tempo todo (resultado ruim pesa mais). O peso é
 * a fama do antecessor mais famoso: 0 até FAME_FLOOR de reputação máxima, 1 com 100.
 */
export const SURNAME = {
  FAME_FLOOR: 30,
  // Interesse extra das equipes (contatos), com peso 1.
  CONTACTS_INTEREST: 10,
  // No fechamento, uma queda de reputação pesa até esta fração a mais (com peso 1).
  BAD_RESULT_WEIGHT: 0.6,
  // Terminar na metade de trás do campeonato custa até estes pontos de reputação a mais.
  BACK_HALF_REPUTATION: 3,
  // Por etapa: moral perdida ao terminar fora dos ROUND_TOP primeiros (ou abandonar), com peso 1.
  ROUND_MORALE: 2,
  ROUND_TOP: 10,
  // Chance de a imprensa comparar com o antecessor numa etapa (só mensagem).
  PRESS_CHANCE: 0.25,
} as const;

/**
 * Começo do herdeiro nas pistas e a equipe da família. Só da segunda geração em diante alguém
 * começa numa equipe boa: o dinheiro da família paga a vaga.
 */
export const HEIR_START = {
  // Força da equipe boa que o herdeiro pode comprar na categoria dele (0 = a melhor).
  TOP_SEAT_RANK: 1,
  // O preço da vaga na equipe boa leva este ágio sobre a tabela (a equipe cobra o sobrenome).
  TOP_SEAT_PREMIUM: 0.25,
  // A compra da vaga tem de deixar pelo menos esta reserva, em custos de vida anuais da categoria.
  TOP_SEAT_RESERVE: 1,
  // Contrato do primeiro ano do herdeiro piloto, pela força da equipe em que ele larga (t = força / 9:
  // 0 na melhor, 1 na mais fraca). Salário: esta fração da tabela da categoria naquela força. Bônus
  // por vitória: o da categoria × (WIN_BONUS[0] − WIN_BONUS[1] × t); pódio e ponto valem estas frações
  // do bônus por vitória, e o título, TITLE_MULTIPLIER vezes ele.
  CONTRACT: {
    SALARY_SHARE: 0.7,
    WIN_BONUS: [1.2, 0.7],
    PODIUM_SHARE: 0.35,
    POINT_SHARE: 0.02,
    TITLE_MULTIPLIER: 5,
  },
} as const;

export const FAMILY_TEAM = {
  // A equipe da família cobra do herdeiro esta fração da vaga de tabela (o resto é a família).
  SEAT_SHARE: 0,
  // Favorecimento: cada etapa em que o filho termina atrás do companheiro custa reputação à equipe
  // (dirigente) ou moral ao piloto (herdeiro); no fechamento, terminar atrás do companheiro custa
  // reputação ao personagem e à equipe.
  ROUND_TEAM_REPUTATION: 0.3,
  ROUND_MORALE: 1.5,
  SEASON_REPUTATION: 2,
  SEASON_TEAM_REPUTATION: 3,
  // Bater o companheiro cala a imprensa: reputação no fechamento.
  SEASON_BEAT_TEAMMATE_REPUTATION: 1,
  // Chance de a imprensa falar em favorecimento numa etapa em que o filho ficou atrás (só mensagem).
  PRESS_CHANCE: 0.3,
} as const;

/**
 * Maus investimentos: da segunda geração em diante, quem herda dinheiro atrai propostas de negócio.
 * No começo do ano, com patrimônio líquido acima do mínimo, um conhecido oferece um negócio.
 */
export const BAD_INVESTMENT = {
  CHANCE: 0.3,
  // Patrimônio mínimo, em custos de vida anuais de referência.
  MIN_WEALTH: 20,
  // Quanto do caixa o negócio pede (as aplicações contam para o patrimônio mínimo, mas a aposta sai
  // da conta).
  STAKE_SHARE: 0.15,
  // Desfechos: na maioria das vezes perde boa parte; às vezes ganha um pouco.
  LOSS_CHANCE: 0.65,
  LOSS_SHARE: 0.7,
  GAIN_SHARE: 0.3,
} as const;

/**
 * Os filhos que não herdaram a carreira e o personagem anterior. Os números de cada caminho:
 * nível no ofício, desconto quando um parente é contratado e o patrocínio da empresa de quem foi
 * para os negócios.
 */
export const RELATIVES = {
  // Nível no ofício: base + parte do teto de piloto + o acaso (desvio).
  SKILL_BASE: 35,
  SKILL_TALENT_WEIGHT: 0.4,
  SKILL_SD: 8,
  // Idade em que um parente passa a trabalhar e em que para.
  WORK_FROM_AGE: 22,
  WORK_UNTIL_AGE: 68,
  // Contratado pela equipe da família, aceita ganhar esta fração do salário de mercado (também na
  // renovação), com contrato desta duração em temporadas, e renova sempre enquanto estiver em idade
  // de trabalho.
  STAFF_SALARY_SHARE: 0.7,
  STAFF_CONTRACT_SEASONS: 2,
  // Um parente nos boxes ou na direção de outra equipe abre portas: interesse extra das equipes por
  // parente nesses caminhos, até o teto.
  CONTACT_INTEREST: 3,
  CONTACT_INTEREST_MAX: 6,
  // Um parente nos negócios patrocina o herdeiro que corre: fração do custo da vaga da categoria por
  // temporada, durante estas temporadas, se a relação estiver pelo menos neste nível.
  BUSINESS_SPONSOR_SHARE: 0.12,
  BUSINESS_SPONSOR_SEASONS: 4,
  BUSINESS_SPONSOR_MIN_BOND: 40,
  // O personagem anterior, vivo depois de passar o comando: mortalidade anual pela mesma tábua do
  // jogador (FAMILY.MORTALITY), com sorteio próprio.
} as const;

/* ------------------------------------------------------------------ */
/* Metas, prêmios, conquistas e Hall da Fama (Fase 7)                  */
/* ------------------------------------------------------------------ */

/**
 * Metas da etapa (`src/engine/goals/roundGoals.ts`). A meta da equipe sempre existe e não tem efeito
 * próprio (a confiança da equipe já anda com o resultado, em RELATION_RULES). As outras são sorteadas
 * na abertura do fim de semana (sorteio `round-goals`), no máximo `MAX_EXTRA` por etapa, nesta ordem
 * de preferência: o rival, o olheiro e o patrocinador. Os efeitos são pequenos de propósito: uma meta
 * cumprida ajuda, mas não muda uma temporada sozinha.
 */
export const ROUND_GOALS = {
  // Metas além da da equipe, por etapa.
  MAX_EXTRA: 2,
  // Rival: a rivalidade mínima (0 a 100) para virar meta. Abaixo disso o piloto é só um vizinho.
  RIVAL_MIN: 20,
  // Terminar à frente do rival: moral e confiança sobem; terminar atrás (ou abandonar), a moral cai.
  RIVAL_MET_MORALE: 4,
  RIVAL_MET_CONFIDENCE: 3,
  RIVAL_MISSED_MORALE: -3,
  // Chance, a cada etapa, de um olheiro de uma equipe do degrau de cima vir assistir (com cerca de
  // 12 etapas por ano, umas três vezes por temporada).
  SCOUT_CHANCE: 0.25,
  // O olheiro quer ver o piloto este tanto de posições acima da meta da equipe (nunca acima do 1º).
  SCOUT_POSITION_SHIFT: 2,
  // Interesse (0 a 100) que a equipe do olheiro ganha, até o fechamento do ano, a cada meta cumprida
  // diante dele (entra na conta das propostas, em `targetInterest`).
  SCOUT_INTEREST: 10,
  // Chance, a cada etapa, de um patrocinador comercial pedir um resultado.
  SPONSOR_CHANCE: 0.3,
  // Com a meta da equipe até esta posição, o patrocinador pede pódio; acima, pede os pontos (ou a
  // meta da equipe, se ela for mais exigente).
  SPONSOR_PODIUM_UP_TO_TARGET: 5,
  // Satisfação do patrocinador (0 a 100) com a meta cumprida e com a meta perdida.
  SPONSOR_MET_SATISFACTION: 8,
  SPONSOR_MISSED_SATISFACTION: -4,
} as const;

/**
 * Prêmios de fim de temporada (`src/engine/awards/awards.ts`), na categoria disputada. Ninguém sorteia:
 * cada prêmio é uma nota calculada dos resultados, com desempate pela posição no campeonato e pelo id.
 */
export const AWARDS = {
  // Piloto do ano: pontos ÷ pontos do campeão × DRIVER_POINTS + vitórias × DRIVER_WIN + posições
  // acima da força do carro × DRIVER_OVER_CAR. Com esses pesos o campeão costuma levar, mas um vice
  // que tirou muito de um carro do fundo do grid pode tomar o prêmio. (Com 0,8, o simulador da Fase 7
  // deu o prêmio ao robô em 70% das carreiras: quem sobra no meio do grid com um carro fraco levava.)
  DRIVER_POINTS: 10,
  DRIVER_WIN: 1,
  DRIVER_OVER_CAR: 0.4,
  // Revelação: o melhor no campeonato entre os titulares mais jovens do grid (este tanto).
  ROOKIE_POOL: 6,
  // Ultrapassagem do ano: a escalada que terminou até esta posição (o pódio); sem nenhuma, qualquer
  // escalada. Nota: posições ganhas na pista numa corrida × OVERTAKE_GAIN, mais os bônus da corrida
  // terminada em 1º, no pódio e na chuva (umidade a partir de OVERTAKE_RAIN_WETNESS). Desde a Fase 8,
  // "na pista" é o que o piloto subiu do grid à chegada em ultrapassagens (`trackGain`: a parada na
  // hora certa não conta), fora das disputas do piloto do jogador nas voltas de lance decisivo, que só
  // ele tem (`awardOvertakes`). O robô levava o prêmio em 74% das carreiras (50 × 15, talento 0; 90%
  // com talento 4 e 88% com talento 8); agora, em 30%, 52% e 68%. Os pesos não mudaram: a causa não
  // estava neles, e nenhuma combinação deles trazia o prêmio para menos de metade das carreiras.
  OVERTAKE_PODIUM_UP_TO: 3,
  OVERTAKE_GAIN: 1,
  OVERTAKE_WIN: 3,
  OVERTAKE_PODIUM: 1.5,
  OVERTAKE_RAIN: 2,
  OVERTAKE_RAIN_WETNESS: 0.5,
  // Equipe do ano: pontos ÷ pontos da campeã × TEAM_POINTS + posições acima da ordem de forças × TEAM_OVER_CAR.
  TEAM_POINTS: 10,
  TEAM_OVER_CAR: 1,
  // Reputação (0 a 100) que cada prêmio dá ao piloto do jogador, no fechamento, antes das propostas.
  // O de equipe vale quando a equipe premiada é a dele.
  REPUTATION: { driver: 3, rookie: 2, overtake: 1, team: 1 },
  // Interesse (0 a 100) que cada prêmio soma em todas as equipes ao alcance, antes das propostas.
  INTEREST: { driver: 8, rookie: 6, overtake: 3, team: 2 },
  // Dirigente: reputação da equipe dele quando ela é a equipe do ano.
  EXECUTIVE_TEAM_REPUTATION: 4,
} as const;

/**
 * Hall da Fama (`src/engine/hallOfFame/hallOfFame.ts`): entra quem soma `MIN_POINTS` em títulos,
 * vitórias e prêmios, contando só o que o jogo viu (as temporadas acompanhadas pela família). Um
 * título do Grand Prix Mundial basta; títulos nas fórmulas de base precisam de companhia (dois títulos
 * de fórmula com algumas vitórias); só o kart não leva ninguém.
 */
export const HALL_OF_FAME = {
  // Pontos por título, pelo degrau (índice = degrau: 1 = kart regional … 7 = Grand Prix Mundial).
  TITLE_POINTS: [0, 1, 2, 3, 5, 7, 9, 20],
  // Pontos por vitória, pelo degrau.
  WIN_POINTS: [0, 0.05, 0.1, 0.15, 0.3, 0.4, 0.5, 1.5],
  // Pontos por prêmio de fim de temporada (o de equipe é da equipe).
  AWARD_POINTS: { driver: 2, rookie: 1, overtake: 0.5, team: 0 },
  // Corte para entrar.
  MIN_POINTS: 18,
} as const;

/**
 * Números dos critérios das conquistas (`src/engine/achievements/criteria.ts`). Não mudam o jogo: só
 * dizem quando uma conquista é desbloqueada.
 */
export const ACHIEVEMENT_RULES = {
  // "Nascer pobre": renda da família (a soma das faixas da mãe e do pai, de 2 a 6) até esta.
  POOR_INCOME_MAX: 3,
  // "Na chuva, saindo do fundo": pista com pelo menos esta umidade e largada da fração de trás do grid.
  RAIN_WETNESS_MIN: 0.5,
  BACK_OF_GRID_SHARE: 0.6,
  // Vitórias de um mesmo personagem.
  WINS_MANY: 10,
  WINS_LEGEND: 25,
  // Títulos da família inteira.
  FAMILY_TITLES: 5,
  // Revelar um campeão: idade máxima do campeão pela equipe do dirigente.
  REVEAL_MAX_AGE: 23,
  // Velha guarda: largar com esta idade ou mais.
  VETERAN_AGE: 38,
  // Campeão com um equipamento do meio do grid para trás: a força do carro fora destas primeiras.
  UNDERDOG_CAR_RANK: 4,
} as const;

/* ------------------------------------------------------------------ */
/* Ritmo e metas de equilíbrio (Fase 8)                                */
/* ------------------------------------------------------------------ */

/**
 * Ritmo de uma etapa jogada: o relógio da transmissão da corrida e o tempo de cada passo do fim de
 * semana. Não é regra de jogo (o motor não lê esta tabela): é o que decide quanto tempo de relógio uma
 * etapa toma do jogador. As contas ficam em `src/ui/race/pacing.ts`, que a transmissão
 * (`useRacePlayback`), os testes (`tests/pacing.test.ts`) e o simulador (seção 13 do relatório) usam.
 *
 * Os números do relógio estavam soltos em `src/ui/race/useRacePlayback.ts` e vieram para cá na
 * Fase 8. No fim da fase o relógio foi acertado pela meta da etapa jogada (de 2 a 4 minutos,
 * `BALANCE_TARGETS.ROUND_TIME`): fora da corrida, uma etapa já toma de 1 min 50 s a 3 min 20 s (os
 * passos, de 2 a 4 lances e de 1 a 3 cartões), então a corrida em 1× tem de caber em pouco mais de
 * um minuto. Até ali ela levava 165 s (24 s e 40 s no ritmo natural, 2,4 s no mínimo por volta) e a
 * etapa mediana, 5 minutos.
 */
export const ROUND_PACING = {
  // A corrida roda sozinha e só para nos lances decisivos. Em 1×, as voltas somam no máximo isto na
  // tela: é o maior valor com que a etapa mais carregada que a meta ainda aceita (4 lances e 2
  // cartões numa categoria com estratégia de pneus: 71 + 40 + 60 s fora da corrida, mais 3,5 s de
  // luzes) fecha em 4 minutos. Uma corrida de kart de 22 voltas dá 2,95 s por volta; uma da Fórmula
  // Elite, de 40, dá 1,6 s.
  RACE_SECONDS: 65,
  // Corridas curtas não esticam além do ritmo natural da pista: o traçado percorrido a
  // LENGTH_PER_SECOND unidades do desenho por segundo, nunca menos que LAP_SECONDS por volta (um
  // kartódromo) nem mais que MAX_LAP_SECONDS (um autódromo de traçado real, mais longo no desenho).
  // Os três encolheram na mesma proporção de RACE_SECONDS (65 ÷ 165).
  LAP_SECONDS: 10,
  MAX_LAP_SECONDS: 16,
  LENGTH_PER_SECOND: 430,
  // Nenhuma volta dura menos que isto na tela, por mais voltas que a corrida tenha. Só as corridas de
  // 60 voltas ou mais (as mais longas do Grand Prix Mundial) batem neste piso e passam de
  // RACE_SECONDS: a maior, de 69 voltas, soma 76 s.
  MIN_LAP_SECONDS: 1.1,
  // Velocidades da transmissão: 2×, 4× e 8× dividem o tempo das voltas.
  SPEEDS: [1, 2, 4, 8],
  // Tempo de corrida que a imagem continua rodando depois que o último carro termina (fração da volta).
  TAIL: 0.05,
  // Largada: quantas luzes acendem, a duração de cada uma e a espera antes de apagarem, em segundos
  // reais (em 1×; nas outras velocidades, divididas pela raiz da velocidade).
  LIGHTS: 5,
  LIGHT_STEP: 0.55,
  LIGHT_HOLD: 0.75,
  // Quanto tempo o desfecho de um lance fica na tarja e uma mensagem de rádio do engenheiro fica na
  // faixa, em segundos reais. A corrida continua andando enquanto isso.
  MOMENT_RESULT_SECONDS: 4,
  RADIO_SECONDS: 5,

  // Os outros passos do fim de semana que o jogador vive, em segundos de relógio (Fase 8). São
  // estimativas para quem já conhece as telas: lê o que muda de etapa para etapa a 180 palavras por
  // minuto (3 por segundo) e gasta 1,5 s por toque (decidir e alcançar o botão, mais a troca de tela,
  // que o jogo faz em 0,1 a 0,6 s: medido com o jogo aberto em 844×390 e um robô clicando). O que se
  // repete igual em toda etapa (a descrição de cada programa de treino, por exemplo) não entra:
  // depois das primeiras etapas ninguém relê. As palavras foram contadas nas telas e nos textos que
  // 6 carreiras do robô viram em 8 temporadas: 775 cartões, 1.642 lances e 1.746 mensagens.
  // `playedRoundSeconds` (`src/ui/race/pacing.ts`) soma estes passos à corrida na tela.
  STEPS: {
    // Abrir o fim de semana: a etapa, a data, a pista, a cidade, as voltas e a previsão (17 palavras,
    // 6 s) e o toque em "Iniciar fim de semana".
    OPEN: 7,
    // Treino livre: o desgaste, a ultrapassagem e o clima da pista (17 palavras, 6 s), o programa e
    // "Disputar treino livre" (dois toques) e, na tela seguinte, rolar até o resultado e ler a
    // posição e o acerto (3 s).
    PRACTICE: 12,
    // Classificação: a abordagem e "Disputar classificação" (dois toques), rolar o grid até "Você
    // larga em Nº" e ler a posição e o clima da largada (5 s) e "Ir para a largada".
    QUALIFYING: 10,
    // Estratégia de pneus, só nas categorias com parada nos boxes: rolar até as opções, comparar duas
    // ou três (o plano e a perda estimada de cada uma: 18 palavras, 6 s), decidir e escolher.
    STRATEGY: 10,
    // Cada lance decisivo: a pergunta e as duas ou três opções, com a chance e o prejuízo de cada
    // uma. Os rótulos se repetem de corrida em corrida; o que se lê de novo são as chances (5 s),
    // mais decidir e os dois toques (a opção e "Confirmar"). O desfecho não soma tempo: a tarja dele
    // fica MOMENT_RESULT_SECONDS na tela com a corrida andando (uma corrida de 23 voltas com 4
    // lances levou 172 s de relógio, contra 169 s da conta sem lance nenhum). Quem abre o detalhe de
    // uma opção para ler o que se ganha e o que se perde (20 palavras) gasta mais 7 s: é coisa das
    // primeiras corridas.
    MOMENT: 10,
    // Resultado da corrida: a posição, os pontos e o vencedor (16 palavras, 5 s), uma passada de olho
    // nos lances, que o jogador já viu na corrida (3 s), e "Concluir etapa e salvar".
    RESULT: 10,
    // Cada cartão de evento, do título ao desfecho: título e corpo (36 palavras em média), as
    // escolhas (20) e o texto do desfecho (18) dão 74 palavras, 25 s; mais as duas linhas de "o que
    // mudou" (2 s) e dois toques (a escolha e "Continuar"). Cartão é sempre texto novo: nenhuma
    // variante se repete para o mesmo personagem.
    CARD: 30,
    // Mensagens e classificação: abrir o Painel, ver a posição e os pontos no campeonato (3 s), rolar
    // até as mensagens (3 s; são 3,7 novas por etapa, de 27 palavras cada), ler o título de todas
    // (15 palavras, 5 s) e o corpo de uma (23 palavras, 8 s) e voltar para o fim de semana (dois
    // toques ao todo).
    WRAP_UP: 22,
  },
} as const;

/**
 * Desenho da transmissão da corrida (Fase 9, regra 12): quantas vezes por segundo a tela é
 * redesenhada e quando ela descansa. Não é regra de jogo (o motor não lê esta tabela): é o que decide
 * quanto de bateria a corrida gasta. Até a Fase 8 a transmissão redesenhava a tela em todo quadro do
 * aparelho (60 ou 120 por segundo), mesmo parada, pausada ou com um lance aberto.
 */
export const BROADCAST_RENDER = {
  // Teto de desenhos por segundo com a corrida andando, igual em tela de 60, 90 ou 120 Hz (a conta
  // está em `src/ui/race/frameLoop.ts`). É o número que mais pesa na bateria: 30 é metade do trabalho
  // de uma tela de 60 Hz e um quarto do de uma de 120 Hz. O preço é a pista rolar menos lisa na
  // câmera que acompanha o carro; quem preferir mais fluidez troca aqui (60 = sem teto numa tela comum).
  MAX_FPS: 30,
  // Desenhos por segundo com a imagem parada (pausa, lance aberto, grid): zero, a tela só é
  // redesenhada quando alguma coisa muda. A chuva e as luzes do safety car ficam paradas junto com
  // a corrida. Acima de zero, elas seguem animadas nesse ritmo com a corrida parada.
  AMBIENT_FPS: 0,
  // Depois de a corrida parar, a tela ainda é desenhada até a câmera e os carros chegarem ao lugar
  // (quase sempre menos de um segundo) e, no máximo, por este tempo. O deslize mais lento da cena (a
  // fila que se forma atrás do safety car) leva uns 3 s para assentar.
  SETTLE_SECONDS: 4,
  // Intervalo mínimo entre duas atualizações dos números em volta da pista (torre, diferenças).
  HUD_REFRESH_MS: 180,
  // Densidade máxima de pixels do desenho: acima disso a imagem não melhora num celular.
  MAX_PIXEL_RATIO: 2,
} as const;

/**
 * Metas de equilíbrio da Fase 8 (Parte A): a faixa em que cada medida do simulador tem de cair. É a
 * seção 13 do relatório (`npm run sim`; as contas estão em `sim/targets.ts`). Não é regra de jogo: o
 * motor não lê esta tabela, e mexer nela não muda carreira nenhuma, só o que o relatório chama de
 * "dentro" e "fora". Quem calibra o jogo mexe nas regras até as medidas caírem nas faixas daqui; quem
 * decide que uma meta era outra muda a faixa aqui. A amostra de referência da fase é
 * `npm run sim -- --seeds 200 --seasons 20`.
 */
export const BALANCE_TARGETS = {
  // Faixas de talento, pelo potencial do piloto na criação (o do perfil escolhido mais o bônus do
  // nascimento, de 0 a 100; o bônus de talento do simulador não conta): "alto" a partir de
  // HIGH_FROM, "fraco" até LOW_UP_TO, "mediano" entre os dois. O perfil dá a base (92 no talento
  // natural, 89 no lutador, 86 no piloto técnico) e o nascimento soma ou tira até 5 pontos
  // (APTITUDE_EFFECTS.POTENTIAL_PER_POINT): com estes cortes, o talento natural fica quase todo em
  // "alto" (um em cada cinco cai para "mediano"), o lutador se divide entre as três faixas e o
  // técnico, entre "fraco" e "mediano". A seção 13 mostra quantas carreiras de cada perfil caem em
  // cada faixa.
  TALENT: { HIGH_FROM: 91, LOW_UP_TO: 86 },
  // Faixas de renda da família (a soma das faixas da mãe e do pai, de 2 a 6): "pobre" até
  // ACHIEVEMENT_RULES.POOR_INCOME_MAX, o mesmo corte da conquista de quem nasce pobre e chega ao
  // topo; "rica" a partir desta; "média" entre as duas.
  RICH_INCOME_FROM: 5,
  // Parcela das carreiras que chega ao último degrau nas temporadas da amostra (a 1ª geração; é a
  // medida da seção 4), por grupo. Faixas [de, até], com as pontas valendo.
  TOP_SHARE: {
    // Pobre com talento alto: chegar ao topo tem de ser provável, sem ser garantido.
    POOR_HIGH_TALENT: [0.5, 0.7],
    // Talento mediano, com qualquer renda: possível, mas para poucos.
    MEDIUM_TALENT: [0.1, 0.25],
    // Talento fraco, com qualquer renda: menos que isto (quase ninguém).
    LOW_TALENT_UNDER: 0.05,
  },
  // Piloto de elite: nota geral no começo da temporada a partir de RATING. Das temporadas de piloto
  // assim (das duas gerações), a parcela que termina com o título tem de cair em TITLE_SHARE [de,
  // até]: quem é muito bom ganha bastante, mas não sempre. "Nunca automático": nenhuma carreira com
  // pelo menos AUTOMATIC_MIN_SEASONS temporadas de elite pode ter levado o título em todas elas.
  ELITE: { RATING: 90, TITLE_SHARE: [0.3, 0.5], AUTOMATIC_MIN_SEASONS: 5 },
  // Cortes das faixas de nota geral no começo da temporada, para a tabela "nota × resultado" (cada
  // faixa vai do corte, inclusive, até o seguinte: abaixo de 70, de 70 a 75, …, de 95 em diante). A
  // última é "a faixa mais alta", cuja taxa de título a seção mostra à parte.
  RATING_BANDS: [70, 75, 80, 85, 90, 95],
  // Cortes das faixas de vantagem sobre o grid (a nota geral no começo da temporada menos o nível
  // médio dos pilotos da categoria, `field.driverLevel`): até −5, de −5 a 0, …, acima de 15 (cada
  // faixa vai até o corte, inclusive).
  EDGE_BANDS: [-5, 0, 5, 10, 15],
  // Atributos × resultado, "relação clara": a posição média no campeonato tem de melhorar a cada
  // faixa de vantagem sobre o grid (só contam as faixas com pelo menos MIN_SEASONS temporadas: menos
  // que isso é ruído), e a correlação de postos (Spearman) entre a vantagem e a posição final tem de
  // ser no máximo SPEARMAN_MAX (negativa: mais vantagem, posição menor).
  EDGE: { SPEARMAN_MAX: -0.5, MIN_SEASONS: 30 },
  // Maior sequência de temporadas sem nenhuma porta numa carreira (a medida da seção 8). É a regra de
  // ouro da Fase 3: o investidor de último recurso aparece depois de INVESTOR.LAST_RESORT_AFTER.
  NO_DOOR_STREAK_MAX: 2,
  // 2ª geração: tem de chegar mais longe que a 1ª (degrau mais alto, em média) sem ganhar tudo: a
  // parcela das temporadas dela com título fica abaixo de TITLE_SEASON_SHARE_UNDER e ninguém passa
  // de CAREER_TITLES_UNDER − 1 títulos numa carreira (as medidas da seção 11).
  SECOND_GENERATION: { TITLE_SEASON_SHARE_UNDER: 0.15, CAREER_TITLES_UNDER: 8 },
  // Tempo de uma etapa jogada, do "Iniciar fim de semana" às mensagens (`playedRoundSeconds`, com os
  // passos de ROUND_PACING): a mediana tem de cair em SECONDS [de, até] (de 2 a 4 minutos) e pelo
  // menos MIN_SHARE_WITHIN das etapas disputadas, também.
  ROUND_TIME: { SECONDS: [120, 240], MIN_SHARE_WITHIN: 0.8 },
} as const;

/* ------------------------------------------------------------------ */
/* Mercado de pilotos e contratos (Fase 8)                             */
/* ------------------------------------------------------------------ */

/**
 * O primeiro contrato da carreira (`createCareer`). O número era uma constante solta do módulo
 * (`ROOKIE_SEAT_DISCOUNT`) e veio para cá na Fase 8, com o mesmo valor.
 */
export const ROOKIE_CONTRACT = {
  // Desconto no custo da vaga para o estreante: as equipes de entrada apostam em jovens.
  SEAT_DISCOUNT: 0.25,
} as const;

/**
 * Mercado dos pilotos da IA entre as temporadas (`aiDepartures` e `runAiMarket`, em
 * `src/engine/career/market.ts`). Só a chance do contrato de duas temporadas é da Fase 8; os outros
 * números estavam soltos no meio da conta e vieram para cá com o mesmo valor.
 */
export const AI_MARKET = {
  // Sobem de categoria os três melhores pilotos da IA no campeonato que terminaram até o 5º lugar.
  PROMOTED: 3,
  PROMOTED_MAX_POSITION: 5,
  // Fora do topo, sai da categoria quem passou da idade máxima dela em mais de um ano.
  AGE_TOLERANCE: 1,
  // No topo, aposenta-se quem chega aos 38 anos, ou aos 34 com nota geral mais de 5 pontos abaixo do
  // nível do grid.
  RETIREMENT_AGE: 38,
  EARLY_RETIREMENT_AGE: 34,
  EARLY_RETIREMENT_GAP: 5,
  // Valor de mercado de um piloto: a nota geral, mais até 6 pontos pelos pontos no campeonato (em
  // relação ao campeão), mais 0,3 por ano abaixo dos 22.
  VALUE_POINTS: 6,
  VALUE_YOUTH_AGE: 22,
  VALUE_PER_YOUNG_YEAR: 0.3,
  // Segundo piloto insatisfeito: pede para sair quem fez mais que 1,25 vez os pontos do primeiro
  // piloto da equipe, mais 5.
  UNHAPPY_FACTOR: 1.25,
  UNHAPPY_MARGIN: 5,
  // Estreantes que chegam ao mercado: um para cada saída e mais três de margem, com o nível de uma
  // equipe da 5ª à 9ª posição na ordem de forças (índices 4 a 8), em rodízio.
  SPARE_ROOKIES: 3,
  ROOKIE_FIRST_RANK: 4,
  ROOKIE_RANKS: 5,
  // Chance de o contrato novo de um piloto valer duas temporadas (senão, uma). Sorteio
  // 'contract-years', por piloto e temporada. Até a Fase 7 a duração saía do resto da divisão de um
  // hash por 2. No papel era metade, mas a paridade do hash acompanha o último algarismo da
  // temporada: quem assinava dois anos voltava ao mercado numa temporada de mesma paridade e
  // assinava dois anos de novo. Na prática, três em cada quatro contratos eram de dois anos (76,5%
  // nas 15 primeiras temporadas de um piloto que assina sempre que fica livre). 0,75 mantém essa
  // rotatividade do mercado; com 0,5 os pilotos da IA ficariam livres em 66% das viradas de ano, e
  // não em 57%, e o simulador mostra mais títulos do jogador no kart.
  TWO_YEAR_CHANCE: 0.75,
  // Reserva de cada equipe: o piloto livre mais bem cotado que ainda está nos primeiros 60% da faixa
  // de idade da categoria.
  RESERVE_AGE_SHARE: 0.6,
  // Movimentações que entram na notícia do mercado (tamanho do texto, não regra de jogo).
  NEWS_LIMIT: 8,
} as const;

/**
 * Mercado do dirigente no fechamento do ano (`buildTeamListings` e `buildDriverCandidates`, em
 * `src/engine/management/executive.ts`). As duas chances sorteadas são da Fase 8; os outros números
 * estavam soltos no meio da conta e vieram para cá com o mesmo valor. A idade-limite dos candidatos
 * é a do mercado da IA (`AI_MARKET`), e o peso de quem já corre pela equipe continua em
 * `MANAGEMENT.CANDIDATE_ATTRACTION`.
 */
export const EXECUTIVE_MARKET = {
  // Equipes à venda em cada categoria: as duas mais fracas e uma do meio do grid (posição na ordem
  // de forças, a partir de 0).
  LISTING_RANKS: [5, 8, 9],
  // Preço pedido: o valor de tabela da posição com uma variação de −5% a +5%. Sorteio
  // 'listing-price', por equipe e temporada. Até a Fase 7 a variação saía do resto da divisão de um
  // hash por 11 (os mesmos limites, em degraus de 1 ponto percentual).
  LISTING_PRICE_RANGE: [0.95, 1.05],
  // Atração da equipe sobre os candidatos: a reputação dela, mais 0,3 por ponto do diretor esportivo
  // acima de 60.
  DIRECTOR_PIVOT: 60,
  DIRECTOR_WEIGHT: 0.3,
  // Candidatos de fora: os 8 melhores pilotos livres do campeonato e 3 estreantes, com o nível de
  // uma equipe da 3ª, da 6ª e da 9ª posição na ordem de forças (índices 2, 5 e 8).
  FREE_CANDIDATES: 8,
  ROOKIE_CANDIDATES: 3,
  ROOKIE_FIRST_RANK: 2,
  ROOKIE_RANK_STEP: 3,
  // Chance de o candidato pedir contrato de duas temporadas (senão, uma). Sorteio 'deal-years', por
  // piloto e temporada. Até a Fase 7 saía do resto da divisão de um hash por 2, como no mercado da
  // IA; a chance é a mesma (metade).
  TWO_YEAR_CHANCE: 0.5,
} as const;

/* ------------------------------------------------------------------ */
/* Eventos de gestão do modo dirigente (Fase 8)                        */
/* ------------------------------------------------------------------ */

/**
 * As condições e o tamanho dos efeitos de cada evento de gestão
 * (`src/engine/management/events.ts`). Os números estavam soltos nos construtores e vieram para cá
 * na Fase 8, com o mesmo valor; a chance por etapa continua em MANAGEMENT_EVENT_CHANCE, no módulo.
 * Os textos, em variantes, estão em `src/data/managementEvents.ts`.
 */
export const MANAGEMENT_EVENTS = {
  // Ação promocional do patrocinador principal: paga 12% da cota anual e tira 4 de moral dos
  // pilotos. Recusar custa 1 ponto de reputação da equipe e dá 2 de moral.
  ACTIVATION: { FEE_SHARE: 0.12, ACCEPT_MORALE: -4, DECLINE_REPUTATION: -1, DECLINE_MORALE: 2 },
  // Sondagem à direção técnica: só com nota 55 ou mais. Cobrir a proposta custa 30% do salário e
  // soma 1 ponto à nota; apelar ao projeto dá certo em metade das vezes (senão, −6); ignorar, −8.
  POACH: { MIN_RATING: 55, RAISE_SHARE: 0.3, RAISE_RATING: 1, TALK_CHANCE: 0.5, TALK_FAIL_RATING: -6, IGNORE_RATING: -8 },
  // Diretriz técnica: só com pelo menos 1 ponto de melhorias no ano. Adaptar a peça custa 2,5 pontos
  // de pesquisa. Defender dá certo em metade das vezes (+2 de reputação); perder custa a multa de 4%
  // do custo operacional, 3 de reputação e os mesmos 2,5 pontos de pesquisa.
  DIRECTIVE: { MIN_GAINS: 1, RESEARCH_LOSS: -2.5, PROTEST_CHANCE: 0.5, WIN_REPUTATION: 2, FINE_SHARE: 0.04, LOSE_REPUTATION: -3 },
  // Briga entre os pilotos: os dois terminam a até 2 posições um do outro. A conversa resolve em 70%
  // das vezes (+4 de moral; senão, −4); impor regras custa 3 de confiança e rende 1 de reputação;
  // deixar correr custa 3 de moral.
  CLASH: { MAX_GAP: 2, TALK_CHANCE: 0.7, TALK_MORALE: 4, TALK_FAIL_MORALE: -4, RULES_CONFIDENCE: -3, RULES_REPUTATION: 1, IGNORE_MORALE: -3 },
  // Atraso na fábrica: recuperar o prazo custa 2,5% do custo operacional; aceitar o atraso, 2 pontos
  // de pesquisa.
  FACTORY: { OVERTIME_SHARE: 0.025, DELAY_RESEARCH: -2 },
  // Bônus de pódio: um carro da equipe entre os 3 primeiros rende 3% do custo operacional, que vira
  // 2 pontos de pesquisa, ou 2 pontos na nota da chefia dos mecânicos e 5 de moral, ou caixa.
  WINDFALL: { MAX_POSITION: 3, BONUS_SHARE: 0.03, RESEARCH: 2, MECHANIC_RATING: 2, STAFF_MORALE: 5 },
} as const;

/* ------------------------------------------------------------------ */
/* Loja e monetização (Fase 9)                                         */
/* ------------------------------------------------------------------ */

/**
 * Premium "Dinastia": o que a compra soma. Nada aqui mexe em resultado de pista. Os nascimentos a
 * mais (ver outros sorteios da mesma semente e escolher um deles) estão em
 * `BIRTH.PREMIUM_EXTRA_REROLLS`. O motor não sabe quem é premium: quem confere o direito é a store,
 * antes de chamar o motor.
 */
export const PREMIUM = {
  // Slots de save a mais, além do automático e dos três manuais de sempre: os manuais passam de
  // três para seis. Um slot extra que já guarda uma carreira continua abrindo e exportando sem o
  // premium; só gravar nele pede o direito.
  EXTRA_SAVE_SLOTS: 3,
} as const;

/**
 * Pacotes de dinheiro do jogo: a única venda que mexe em resultado, por isso cara e com regras. O
 * valor de cada pacote não tem sorteio: é uma parte do preço da vaga mais cara da categoria em que o
 * piloto está (`economy.seatCost`, em `src/data/categories.ts`), e a loja mostra o valor antes da
 * compra. O dinheiro paga vaga; não substitui licença, reputação, idade, experiência nem o interesse
 * da equipe. Dinheiro comprado nunca expira. As chaves de SEAT_SHARE são os ids de `CASH_PACK_IDS`
 * (`src/domain/schemas.ts`), que ficam gravados no save.
 */
export const CASH_PACKS = {
  // Pacotes por save, somados os três tipos. É do save, não do personagem: a sucessão não abre vaga
  // nova. A trava fica no motor e na verificação de integridade do save (o schema não tem teto).
  MAX_PER_SAVE: 3,
  // Compra estornada continua contando no limite do save. Sem isso, comprar, usar o dinheiro e pedir
  // o reembolso abriria a vaga de novo: um empréstimo sem juros que se renova para sempre. O estorno
  // vira dívida comum, que o acordo com os credores da virada não perdoa (ver
  // `DEBT_SETTLEMENT.REFUNDED_PACKS_SHARE`).
  REFUNDED_COUNTS_TOWARD_LIMIT: true,
  // Quanto cada pacote vale, em vagas da equipe mais cara da categoria atual: meia temporada, uma
  // temporada inteira e duas. No kart regional (vaga mais cara de 30 mil) são 15, 30 e 60 mil; no
  // degrau abaixo do topo (12 milhões), 6, 12 e 24 milhões. O valor acompanha a escada, então o
  // mesmo pacote nunca vira troco nem fortuna fora de hora.
  SEAT_SHARE: { investimento: 0.5, 'investimento-grande': 1, 'patrocinador-da-familia': 2 },
  // Piso do valor de um pacote: a meia vaga do kart regional, o menor valor da tabela acima. Numa
  // categoria sem vaga paga (a principal, em que as equipes pagam salário), a conta usa a vaga da
  // categoria de baixo; o piso garante que um pacote nunca saia valendo zero.
  MIN_AMOUNT: 15_000,
} as const;

/**
 * Acordo com os credores na virada da temporada (`settleDebts`, chamado em `startNextSeason`): uma
 * dívida acima do teto é impagável naquele nível. Primeiro os bens são executados; o que sobrar acima
 * do teto é perdoado, por `DEBT_SETTLEMENT_REPUTATION` pontos de reputação (`offseason.ts`).
 */
export const DEBT_SETTLEMENT = {
  // O teto: esta fração da vaga mais cara da categoria em que o piloto vai correr
  // (`economy.seatCost[0]`), ou dois anos de custo de vida, o que for maior. Número antigo, que
  // morava solto em `offseason.ts` até a Fase 9.
  CEILING_SEAT_SHARE: 0.5,
  // Quanto do valor dos pacotes de dinheiro estornados entra no teto (Fase 9, decisão do dono): com
  // 1, o valor inteiro. Sem isso, comprar, gastar e pedir o reembolso deixava uma dívida que a virada
  // perdoava quase toda. O teto sobe pelo total estornado no save, então essa dívida nunca é perdoada,
  // nem na temporada do estorno nem nas seguintes; a dívida de outras origens segue a regra de sempre.
  // Um estorno feito com o caixa positivo também sobe o teto: ele não deixou dívida, e o teto mais alto
  // só pesa se outra dívida chegar perto dele.
  REFUNDED_PACKS_SHARE: 1,
} as const;

/**
 * Recompensas de anúncio: sempre por escolha do jogador e sempre com o resultado escrito antes. O
 * motor não sabe o que é anúncio: recebe "o jogador resgatou a recompensa" de quem mostrou o anúncio
 * (a store). Nenhuma vale em desafio nem no desafio semanal. O robô do simulador nunca resgata.
 */
export const AD_REWARDS = {
  // Propostas de patrocínio a mais por temporada. Uma só: é uma proposta extra na mesa (que ainda
  // pode ser recusada), não uma segunda escada de patrocinadores.
  SPONSOR_OFFERS_PER_SEASON: 1,
  // Recuperações mais rápidas de lesão por temporada.
  RECOVERIES_PER_SEASON: 1,
  // Etapas que a recuperação mais rápida tira da lesão. Só vale para lesão com 2 etapas ou mais pela
  // frente e sempre sobra pelo menos 1 (`INJURY_RULES.MIN_ROUNDS`): a lesão encurta, não some (as
  // graves duram de 2 a 5 etapas).
  RECOVERY_ROUNDS: 1,
  // Fichas de revisão de lance que o piloto pode ter guardadas. A ficha é ganha antes da corrida e
  // gasta durante: nenhum anúncio aparece com a corrida aberta.
  MOMENT_RETRY_TOKENS_MAX: 1,
  // Lances revistos por corrida (uma corrida tem de 2 a 4 lances). Um só: a revisão conserta um
  // lance que deu errado, não refaz a corrida.
  MOMENT_RETRIES_PER_RACE: 1,
  // O premium recebe a recompensa sem assistir ao anúncio? Só as de resultado certo (a proposta
  // mostrada e a etapa a menos). A revisão de lance é uma nova tentativa, com sorteio: nunca vem de
  // item pago (regra 1 da Fase 9), então o premium também assiste ao anúncio para ganhar a ficha.
  // As que o premium recebe sem anúncio valem com a flag `premium`, mesmo num build sem a `ads`
  // (`shopStore.watchRewarded`): o cartão do premium as promete (`PREMIUM_INFO`).
  PREMIUM_WITHOUT_AD: { sponsorOffer: true, recovery: true, momentRetry: false },
} as const;

/**
 * Lesões: a gravidade e a duração de uma lesão sofrida em acidente e o que a encurta. É regra antiga
 * (os números moravam soltos em `src/engine/career/condition.ts` e `roundEffects.ts`) e veio para cá
 * na Fase 9, sem mudar de valor, porque a recuperação mais rápida (`AD_REWARDS`) mexe na mesma conta.
 * A chance de se lesionar numa batida continua em `RACE.INJURY_CHANCE` (constantes da simulação).
 */
export const INJURY_RULES = {
  // Parte das lesões que é grave (o piloto fica fora); as outras são leves (corre, rendendo menos).
  SERIOUS_SHARE: 0.35,
  // Etapas de recuperação, da menor à maior duração: o sorteio dá um número inteiro da faixa.
  SERIOUS_ROUNDS: [2, 5],
  MINOR_ROUNDS: [1, 2],
  // Etapas a menos na lesão do jogador que tem um parceiro da área da saúde.
  HEALTH_PARTNER_ROUNDS: 1,
  // Nada encurta uma lesão abaixo disto: ela diminui, não some na hora (nem pelo parceiro da área
  // da saúde, nem pela recuperação mais rápida da Fase 9).
  MIN_ROUNDS: 1,
} as const;

/**
 * Origens do fundador (os cards da Fase 2, liberados pelo premium na Fase 9). A origem é escolha,
 * não sorteio: age por cima do nascimento sorteado (`applyOrigin`, em `src/engine/birth/origins.ts`)
 * e, ao longo da carreira, pelos leitores do mesmo arquivo. As chaves são os ids de `BIRTH_ORIGINS`
 * (`src/domain/schemas.ts`), que ficam gravados no save.
 *
 * Origem não é vantagem vendida: cada uma troca uma coisa por outra de peso parecido, e nenhuma pode
 * levar mais longe, em média, do que a família humilde (o caminho até o topo é grátis para todos). A
 * linha `humble` é toda neutra (fator 1, soma 0): com ela, e com o herdeiro, que tem as regras da
 * Fase 6 e nenhuma destas, o jogo fica exatamente como era. Calibrado com
 * `npm run sim -- --seeds 50 --seasons 15 --generations 1 --origin <id>` (relatórios em
 * `docs/simulador/fase-9-origem-*.txt`). Em 100 carreiras de 15 temporadas (sementes 1 a 100), o
 * robô chegou ao topo em 11 com a família humilde e em 10 a 12 com cada uma das outras; à categoria
 * logo abaixo, em 39 contra 40 a 45 (a amostra oscila uns 5 de uma rodada para outra). O que muda é o
 * caminho: a família de empresários chega ao Brasileiro de Kart quase uma temporada antes e desce
 * de degrau mais vezes; a de mecânicos fica mais no vermelho no meio do kart; quem nasceu fora
 * demora um pouco mais no kart regional.
 *
 * O que cada campo faz:
 * - SAVINGS_FACTOR: multiplica as economias do nascimento (arredondadas a R$ 500).
 * - SUPPORT_FACTOR: multiplica a ajuda da família por ano (arredondada a R$ 500).
 * - SUPPORT_SEASONS: temporadas de ajuda a mais (ou a menos, com sinal negativo; nunca abaixo de 0).
 * - REPUTATION_START: pontos somados à reputação do primeiro dia.
 * - WINDOW: quanto dura a fama da origem (o que vale só "no começo"): 'seasons' = as WINDOW_SEASONS
 *   primeiras temporadas da carreira; 'support' = enquanto a família ainda ajuda; 'none' = não tem.
 * - CONTACTS_INTEREST: pontos de interesse a mais de todas as equipes, dentro da janela.
 * - REPUTATION_GAIN: multiplica o que a reputação SOBE no fechamento do ano, dentro da janela (a
 *   queda não muda).
 * - SPONSOR_TIER_SHIFT: portes a menos na escada de patrocinadores, dentro da janela (nunca abaixo
 *   do comércio do bairro).
 * - TRAINING_FACTOR: multiplica o ganho de treino do piloto, a carreira toda.
 * - KART_EQUIPMENT_FACTOR: multiplica o equipamento por temporada nos campeonatos de kart.
 * - FOREIGN_MOVE_FACTOR: multiplica o custo da mudança para um polo de fora do país.
 * - LOCAL_SPONSOR_VALUE: multiplica o valor dos patrocinadores de porte 1 (o comércio do bairro).
 */
export const ORIGIN_RULES = {
  // Família humilde: o jogo de sempre. Nada muda.
  humble: {
    SAVINGS_FACTOR: 1,
    SUPPORT_FACTOR: 1,
    SUPPORT_SEASONS: 0,
    REPUTATION_START: 0,
    WINDOW: 'none',
    WINDOW_SEASONS: 0,
    CONTACTS_INTEREST: 0,
    REPUTATION_GAIN: 1,
    SPONSOR_TIER_SHIFT: 0,
    TRAINING_FACTOR: 1,
    KART_EQUIPMENT_FACTOR: 1,
    FOREIGN_MOVE_FACTOR: 1,
    LOCAL_SPONSOR_VALUE: 1,
  },
  // Família de piloto: o sobrenome é conhecido no paddock. Começa com mais reputação e as equipes
  // olham com mais atenção nas primeiras temporadas (contatos); em troca, a comparação com quem
  // correu antes: nesse mesmo período, um bom resultado rende menos reputação ("com esse sobrenome,
  // era o mínimo"). O fundador nunca começa numa equipe boa: os contatos pesam no interesse, não na
  // vaga de estreia.
  'racer-parent': {
    SAVINGS_FACTOR: 1,
    SUPPORT_FACTOR: 1,
    SUPPORT_SEASONS: 0,
    REPUTATION_START: 6,
    WINDOW: 'seasons',
    WINDOW_SEASONS: 5,
    CONTACTS_INTEREST: 4,
    REPUTATION_GAIN: 0.7,
    SPONSOR_TIER_SHIFT: 0,
    TRAINING_FACTOR: 1,
    KART_EQUIPMENT_FACTOR: 1,
    FOREIGN_MOVE_FACTOR: 1,
    LOCAL_SPONSOR_VALUE: 1,
  },
  // Família de empresários: mais economias e a ajuda da família por mais duas temporadas; em troca,
  // a fama de quem corre com o dinheiro da família: enquanto a ajuda durar, a reputação sobe mais
  // devagar e os patrocinadores ficam um porte abaixo do que o resultado atrairia (ninguém paga caro
  // para pôr a marca num carro que a família já banca). Com economias em dobro e ajuda 25% maior, a
  // origem chegava à categoria abaixo do topo em 50 de 100 carreiras (a humilde, em 39) e ao
  // Brasileiro de Kart mais de uma temporada antes: os números de agora deixam só o começo mais fácil.
  'business-parent': {
    SAVINGS_FACTOR: 1.5,
    SUPPORT_FACTOR: 1,
    SUPPORT_SEASONS: 2,
    REPUTATION_START: 0,
    WINDOW: 'support',
    WINDOW_SEASONS: 0,
    CONTACTS_INTEREST: 0,
    REPUTATION_GAIN: 0.7,
    SPONSOR_TIER_SHIFT: 1,
    TRAINING_FACTOR: 1,
    KART_EQUIPMENT_FACTOR: 1,
    FOREIGN_MOVE_FACTOR: 1,
    LOCAL_SPONSOR_VALUE: 1,
  },
  // Família de mecânicos: cresceu na oficina. O treino rende 2% mais a carreira toda e o equipamento
  // do kart sai pela metade (a revisão do motor é feita em casa); em troca, um quarto a menos de
  // economias e uma temporada a menos de ajuda, o que aperta o meio do kart (na 5ª temporada, 45 de
  // 100 carreiras do robô estão no vermelho; com a família humilde, 27). O treino começou em 5% e
  // desceu: é a única vantagem que dura a carreira toda, e com 3% a 5% a origem chegava ao topo e à
  // categoria de baixo um pouco mais vezes que a humilde.
  'mechanic-parent': {
    SAVINGS_FACTOR: 0.75,
    SUPPORT_FACTOR: 1,
    SUPPORT_SEASONS: -1,
    REPUTATION_START: 0,
    WINDOW: 'none',
    WINDOW_SEASONS: 0,
    CONTACTS_INTEREST: 0,
    REPUTATION_GAIN: 1,
    SPONSOR_TIER_SHIFT: 0,
    TRAINING_FACTOR: 1.02,
    KART_EQUIPMENT_FACTOR: 0.5,
    FOREIGN_MOVE_FACTOR: 1,
    LOCAL_SPONSOR_VALUE: 1,
  },
  // Nascer em outro país: nasce fora e cresce no Brasil. Já tem documentos e parentes lá fora, então
  // a mudança para um polo de fora do país custa menos; em troca, o comércio do bairro paga menos a
  // quem não é dali. A moeda segue a nacionalidade (só o símbolo: `currencyForNationality`).
  abroad: {
    SAVINGS_FACTOR: 1,
    SUPPORT_FACTOR: 1,
    SUPPORT_SEASONS: 0,
    REPUTATION_START: 0,
    WINDOW: 'none',
    WINDOW_SEASONS: 0,
    CONTACTS_INTEREST: 0,
    REPUTATION_GAIN: 1,
    SPONSOR_TIER_SHIFT: 0,
    TRAINING_FACTOR: 1,
    KART_EQUIPMENT_FACTOR: 1,
    FOREIGN_MOVE_FACTOR: 0.5,
    LOCAL_SPONSOR_VALUE: 0.8,
  },
} as const;

/**
 * Desafios (Fase 9, premium): carreiras com um objetivo e, às vezes, um prazo. As chaves são os ids
 * de `CHALLENGE_IDS` (`src/data/challenges.ts`), que ficam gravados no save. O desafio é de quem
 * começou a carreira: se o personagem deixa as pistas sem cumprir, perdeu. Cumprido ou perdido, a
 * carreira segue jogável. As regras estão em `src/engine/challenges`.
 */
export const CHALLENGES = {
  // Disputar uma etapa do topo antes de completar esta idade. Quem começa com 14 anos tem oito
  // temporadas (dos 14 aos 21) para subir os seis degraus: cabe uma temporada repetida, não duas.
  'topo-antes-dos-22': { BEFORE_AGE: 22 },
  // Nascer com pouco e levar o título, dos monopostos de entrada para cima, por uma equipe fraca.
  // INCOME_BAND: a linha das tabelas de renda de BIRTH que vale para o nascimento (0 = a menor).
  // BOTTOM_TEAMS_SHARE: a parte de baixo do campeonato, pela força das equipes, em que o título vale
  // (um terço: 3 das 10 equipes).
  'campeao-de-equipe-pequena': { INCOME_BAND: 0, BOTTOM_TEAMS_SHARE: 1 / 3 },
  // Disputar uma etapa da categoria TIERS_BELOW_TOP degrau abaixo do topo sem nunca fechar uma
  // temporada com o caixa abaixo de MIN_CASH.
  'sem-vermelho': { TIERS_BELOW_TOP: 1, MIN_CASH: 0 },
} as const;

/**
 * Desafio semanal (Fase 9, premium): uma temporada do kart regional, igual para todos. A semente, o
 * nascimento, a idade, o perfil e a equipe saem do número da semana; quem conta as semanas é a store
 * (`weekIndex`, em `src/engine/challenges/weekly.ts`), nunca o relógio dentro do motor.
 */
export const WEEKLY_CHALLENGE = {
  // Duração de um desafio, em dias.
  WEEK_DAYS: 7,
  // Quando a semana vira, em horas depois de 1º de janeiro de 1970, 0h UTC (uma quinta-feira): 4 dias
  // e 3 horas depois é segunda-feira, 0h de Brasília. O limite é o mesmo para todo mundo, em qualquer
  // fuso: senão a "mesma semana" daria desafios diferentes.
  START_OFFSET_HOURS: 99,
  // Temporadas que o desafio dura.
  SEASONS: 1,
  // Pontuação, sem sorteio, pela classificação final: PER_PLACE por piloto que ficou atrás no
  // campeonato, PER_POINT por ponto e PER_WIN por vitória. Com 20 pilotos e 10 etapas, o título vale
  // 1.900 pela posição; os pontos e as vitórias separam quem terminou na mesma posição.
  SCORE: { PER_PLACE: 100, PER_POINT: 10, PER_WIN: 50 },
} as const;

/**
 * Mapa das tabelas de balanceamento que moram fora deste arquivo: caminho do módulo → nomes
 * exportados. Dados por categoria, pista e equipe ficam em `src/data`; regras gerais de cada
 * sistema, no próprio módulo do motor.
 */
export const BALANCE_TABLES: Readonly<Record<string, readonly string[]>> = {
  // Dados por categoria, pista, equipe e piloto.
  'src/data/categories.ts': ['CATEGORIES', 'LICENSE_WINDOW_SEASONS', 'PENALTY_POINTS_BAN'],
  'src/data/tracks.ts': ['TRACKS', 'BR_KART_TRACKS', 'WORLD_KART_TRACKS', 'CIRCUITS'],
  'src/data/teams.ts': ['TEAMS', 'TEAM_TARGETS', 'ROOKIE_TEAM_IDS'],
  'src/data/drivers.ts': ['AI_DRIVERS', 'NEUTRAL_CONDITION'],
  'src/data/names.ts': ['NATIONALITY_WEIGHTS'],
  // Criação do piloto e fim de semana.
  'src/data/rules.ts': [
    'PLAYER_BACKGROUNDS',
    'PLAYER_BONUS_POINTS',
    'PLAYER_BONUS_MAX_PER_ATTRIBUTE',
    'PLAYER_MIN_AGE',
    'PLAYER_MAX_AGE',
    'STARTING_REPUTATION',
    'QUALIFYING_ATTEMPTS',
    'PRACTICE_LAPS',
  ],
  // Corrida: tempo de volta, pneus, incidentes, direção de prova.
  'src/engine/simulation/constants.ts': ['SIM', 'RACE', 'TYRES', 'CONDITION', 'RACE_MODE_EFFECTS', 'QUALIFYING_APPROACH_EFFECTS', 'PRACTICE_PROGRAM_EFFECTS'],
  // Carreira do piloto.
  'src/engine/career/economy.ts': ['ECONOMY'],
  'src/engine/career/development.ts': ['DEVELOPMENT', 'INTENSITY_GAIN', 'DECLINE_START_AGE'],
  'src/engine/career/training.ts': ['TRAINING_GROUPS'],
  'src/engine/career/condition.ts': ['CONDITION_RULES'],
  'src/engine/career/contracts.ts': ['CONTRACT_RULES'],
  'src/engine/career/market.ts': ['MARKET'],
  'src/engine/career/offseason.ts': ['REPUTATION', 'TEAM_EVOLUTION', 'DEBT_SETTLEMENT_REPUTATION'],
  'src/engine/career/sponsors.ts': ['SPONSOR_RULES'],
  'src/engine/career/roundEffects.ts': ['RELATION_RULES'],
  // Eventos: o registro guardado no save (os números dos cartões estão em STORY_EVENTS).
  'src/engine/events/engine.ts': ['EVENT_RULES'],
  // Patrimônio, família e gestão de equipe.
  'src/data/assets.ts': ['ASSET_RULES', 'LIFESTYLE_RULES', 'STOCKS', 'PROPERTIES', 'BUSINESSES'],
  'src/data/family.ts': ['FAMILY', 'TRAITS', 'PARTNER_BACKGROUND_INFO'],
  'src/data/management.ts': ['MANAGEMENT', 'TEAM_ECONOMY', 'REGULATIONS', 'DEV_EFFECTS'],
  'src/engine/management/events.ts': ['MANAGEMENT_EVENT_CHANCE'],
  'src/engine/management/team.ts': ['VACANT_RATING'],
};
