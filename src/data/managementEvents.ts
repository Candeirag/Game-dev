/**
 * Textos dos eventos de gestão do modo dirigente, em variantes (Fase 8).
 *
 * Cada tipo de evento (a ação promocional de um patrocinador, a sondagem de uma rival à direção
 * técnica, a diretriz técnica, a briga entre os dois pilotos, o atraso na fábrica e o bônus de um
 * pódio) tem várias variantes de texto inteiro. A cada vez que o tipo aparece para o mesmo
 * personagem, sai a variante seguinte (a memória das histórias guarda quais já saíram): nenhum
 * texto se repete para o mesmo dirigente. Quando as variantes de um tipo acabam, ele deixa de
 * aparecer para aquele personagem. É a mesma regra dos eventos de família (`familyTexts.ts`).
 *
 * Só palavras: os valores (cachê, aumento, multa, horas extras, bônus) chegam prontos nos
 * parâmetros, e os números de equilíbrio estão em MANAGEMENT_EVENTS (`src/config/balance.ts`).
 * Acrescente variantes no fim de cada lista: mudar a ordem troca o texto de carreiras em andamento.
 *
 * Cuidados ao escrever uma variante:
 * - nenhum texto pode repetir outro do catálogo (título, corpo, rótulo, descrição ou desfecho),
 *   nem de outro tipo: `tests/managementEvents.test.ts` confere;
 * - o jogo não sabe o gênero de quem joga nem de quem comanda a área técnica (o nome é sorteado):
 *   nada de adjetivo ou pronome com gênero para "você" nem para essa pessoa;
 * - as peças têm de servir do kart ao topo: "peça", "componente", "carenagem", nada de asa ou de
 *   túnel de vento;
 * - a primeira escolha de cada evento é a natural (é a que o robô do simulador faz).
 */

/** Os tipos de evento de gestão, na ordem em que entram no sorteio (não mude a ordem: ela define a sorte). */
export const MANAGEMENT_EVENT_TYPES = ['activation', 'poach', 'directive', 'clash', 'factory', 'windfall'] as const;
export type ManagementEventType = (typeof MANAGEMENT_EVENT_TYPES)[number];

/** Chave de uma variante na memória das histórias: `management-factory#2`. */
export const managementVariantKey = (type: ManagementEventType, variant: number) => `management-${type}#${variant}`;

export interface ManagementChoiceText {
  label: string;
  description: string;
}

/** Ação promocional pedida por um patrocinador da equipe. */
export interface ActivationParams {
  sponsor: string;
  /** O cachê, por extenso. */
  fee: string;
}
export interface ActivationText {
  title: string;
  body: string;
  accept: ManagementChoiceText & { text: string };
  decline: ManagementChoiceText & { text: string };
}

/** Uma rival sonda quem comanda a área técnica. */
export interface PoachParams {
  /** Nome completo de quem comanda a área técnica. */
  director: string;
  rating: number;
  /** O aumento que cobre a proposta, por extenso. */
  raise: string;
}
export interface PoachText {
  title: string;
  body: string;
  raise: ManagementChoiceText & { text: string };
  talk: ManagementChoiceText & { stays: string; upset: string };
  ignore: ManagementChoiceText & { text: string };
}

/** A federação questiona uma solução do carro. */
export interface DirectiveParams {
  /** A multa em caso de derrota, por extenso. */
  fine: string;
}
export interface DirectiveText {
  title: string;
  body: string;
  comply: ManagementChoiceText & { text: string };
  protest: ManagementChoiceText & { won: string; lost: string };
}

/** Os dois pilotos da equipe disputaram posição até a bandeirada. */
export type ClashParams = Record<string, never>;
export interface ClashText {
  title: string;
  body: string;
  talk: ManagementChoiceText & { cleared: string; worse: string };
  rules: ManagementChoiceText & { text: string };
  ignore: ManagementChoiceText & { text: string };
}

/** Atraso na produção de peças. */
export interface FactoryParams {
  /** O custo de recuperar o prazo, por extenso. */
  overtime: string;
}
export interface FactoryText {
  title: string;
  body: string;
  overtime: ManagementChoiceText & { text: string };
  delay: ManagementChoiceText & { text: string };
}

/** Um pódio da equipe rende um bônus dos patrocinadores. */
export interface WindfallParams {
  position: number;
  /** O bônus, por extenso. */
  bonus: string;
}
export interface WindfallText {
  title: string;
  body: string;
  research: ManagementChoiceText & { text: string };
  staff: ManagementChoiceText & { text: string };
  keep: ManagementChoiceText & { text: string };
}

export const MANAGEMENT_EVENT_TEXTS: {
  readonly activation: readonly ((p: ActivationParams) => ActivationText)[];
  readonly poach: readonly ((p: PoachParams) => PoachText)[];
  readonly directive: readonly ((p: DirectiveParams) => DirectiveText)[];
  readonly clash: readonly ((p: ClashParams) => ClashText)[];
  readonly factory: readonly ((p: FactoryParams) => FactoryText)[];
  readonly windfall: readonly ((p: WindfallParams) => WindfallText)[];
} = {
  activation: [
    (p) => ({
      title: `${p.sponsor} pede uma ação promocional`,
      body: `O patrocinador ${p.sponsor} quer os dois pilotos em um evento no meio da semana. Paga ${p.fee} a mais, mas tira os pilotos da preparação.`,
      accept: {
        label: 'Aceitar',
        description: 'Entra dinheiro; os pilotos chegam cansados à próxima etapa.',
        text: 'O evento foi um sucesso comercial.',
      },
      decline: { label: 'Recusar', description: 'Os pilotos agradecem; o patrocinador, não.', text: 'O patrocinador registrou a recusa.' },
    }),
    (p) => ({
      title: `${p.sponsor} quer os pilotos numa feira`,
      body: `${p.sponsor} montou um estande numa feira do setor e pede os dois pilotos lá por um dia inteiro, de macacão e sorriso. O cachê é de ${p.fee}; o dia de simulador fica para depois.`,
      accept: {
        label: 'Mandar os dois para a feira',
        description: 'O cachê entra no caixa; a moral dos pilotos cai um pouco.',
        text: 'Fotos, autógrafos e contrato feliz: o estande lotou o dia todo.',
      },
      decline: {
        label: 'Manter os pilotos no simulador',
        description: 'A preparação segue intacta; a equipe perde um pouco de prestígio com a marca.',
        text: `${p.sponsor} levou a negativa para a próxima reunião de diretoria.`,
      },
    }),
    (p) => ({
      title: `Gravação de comercial para ${p.sponsor}`,
      body: `A agência de ${p.sponsor} reservou um estúdio por dois dias para gravar um comercial com a dupla da equipe. Oferece ${p.fee} pelas diárias, justo na semana de preparação.`,
      accept: {
        label: 'Liberar a dupla para a gravação',
        description: 'Dinheiro extra agora; dois dias de luzes e repetições cobram da disposição dos pilotos.',
        text: 'O comercial ficou bom, e os pilotos voltaram bocejando para a oficina.',
      },
      decline: {
        label: 'Dizer que o calendário não permite',
        description: 'Os pilotos descansam; a marca não gosta de ouvir não.',
        text: 'A agência gravou com dublês de capacete fechado. Ninguém ficou contente.',
      },
    }),
    (p) => ({
      title: `${p.sponsor} convida para um dia com clientes`,
      body: `${p.sponsor} quer levar os melhores clientes a um kartódromo e pôr os seus dois pilotos para dar voltas com eles. São ${p.fee} por uma tarde de sorrisos, a poucos dias da etapa.`,
      accept: {
        label: 'Topar a tarde com os clientes',
        description: 'Reforça o caixa; os pilotos perdem uma tarde de descanso.',
        text: 'Os clientes saíram encantados, e os pilotos, com o braço dolorido de tanto acenar.',
      },
      decline: {
        label: 'Propor outra data, depois da etapa',
        description: 'Poupa a dupla; o patrocinador entende como má vontade.',
        text: `A outra data nunca foi marcada, e ${p.sponsor} anotou.`,
      },
    }),
    (p) => ({
      title: `Sessão de autógrafos pedida por ${p.sponsor}`,
      body: `Uma loja de ${p.sponsor} inaugura nesta semana, e a marca quer a dupla de pilotos assinando bonés até a fila acabar. Paga ${p.fee}. O engenheiro de pista torce o nariz.`,
      accept: {
        label: 'Confirmar presença na inauguração',
        description: 'Vale o dinheiro; a fila longa desgasta o ânimo dos pilotos.',
        text: 'A fila deu a volta no quarteirão. Bom para a marca, puxado para a dupla.',
      },
      decline: {
        label: 'Mandar só os bonés autografados',
        description: 'Os pilotos ficam com a equipe; a marca esperava mais.',
        text: 'Os bonés chegaram a tempo, mas a inauguração ficou sem estrelas.',
      },
    }),
    (p) => ({
      title: `${p.sponsor} quer um vídeo nos boxes`,
      body: `O pessoal de redes sociais de ${p.sponsor} pede um dia de filmagem dentro dos boxes, com os dois pilotos repetindo cenas até a direção gostar. Em troca, ${p.fee} no caixa da equipe.`,
      accept: {
        label: 'Abrir os boxes para a filmagem',
        description: 'O dinheiro ajuda; a garagem vira estúdio e os pilotos se irritam.',
        text: 'O vídeo rendeu muita audiência e uma dupla sem paciência.',
      },
      decline: {
        label: 'Fechar os boxes para quem é de fora',
        description: 'A semana segue no ritmo normal; a relação com a marca esfria.',
        text: 'O pessoal das redes foi embora sem ligar a câmera.',
      },
    }),
  ],
  poach: [
    (p) => ({
      title: `Rival sonda ${p.director}`,
      body: `Uma equipe rival fez uma proposta a ${p.director}, que comanda a sua direção técnica (nota ${p.rating}). A resposta não pode demorar.`,
      raise: { label: 'Cobrir a proposta', description: `Custa ${p.raise} agora.`, text: `${p.director} fica, com ânimo renovado.` },
      talk: {
        label: 'Apelar ao projeto',
        description: 'Sem custo, mas pode não convencer.',
        stays: `${p.director} acreditou no projeto e fica.`,
        upset: `${p.director} fica, mas a contragosto: o trabalho perde rendimento.`,
      },
      ignore: {
        label: 'Não responder',
        description: 'Quem fica sem resposta perde o gosto pelo trabalho.',
        text: `${p.director} ficou, mas o clima piorou.`,
      },
    }),
    (p) => ({
      title: `${p.director} recebeu um convite`,
      body: `Chegou aos seus ouvidos que ${p.director}, responsável pelo projeto do carro (nota ${p.rating}), almoçou com gente de outra equipe. Na volta, veio pedir uma conversa a portas fechadas.`,
      raise: {
        label: 'Oferecer um aumento na hora',
        description: `São ${p.raise} do caixa da equipe.`,
        text: `Com o salário novo, ${p.director} rasga o convite e volta para a prancheta.`,
      },
      talk: {
        label: 'Mostrar os planos dos próximos anos',
        description: 'Não custa nada; os planos podem convencer ou não.',
        stays: `Os planos animam ${p.director}, que decide continuar.`,
        upset: `${p.director} continua, mas sai da sala sem brilho nos olhos, e o projeto sente.`,
      },
      ignore: {
        label: 'Adiar a conversa sem prazo',
        description: 'A espera corrói a motivação.',
        text: `A conversa nunca aconteceu. ${p.director} segue na equipe, de cabeça baixa.`,
      },
    }),
    (p) => ({
      title: `Oferta de fora para ${p.director}`,
      body: `Um e-mail com a proposta de uma concorrente circula entre os engenheiros: querem levar ${p.director} (nota ${p.rating}), cabeça da sua área técnica. O departamento inteiro espera para ver o que você faz.`,
      raise: {
        label: 'Igualar o valor oferecido',
        description: `Sai por ${p.raise}, pagos já.`,
        text: `${p.director} agradece na frente do departamento e renova o compromisso.`,
      },
      talk: {
        label: 'Lembrar o que já construíram juntos',
        description: 'De graça; às vezes a lembrança não basta.',
        stays: `A conversa toca ${p.director}, que recusa a oferta.`,
        upset: `${p.director} recusa a oferta, mas guarda a mágoa de não ter ganhado nada com isso.`,
      },
      ignore: {
        label: 'Fingir que não viu o e-mail',
        description: 'O silêncio da chefia pesa em quem recebeu a oferta.',
        text: `Sem uma palavra sua, ${p.director} decide ficar e passa a entregar o mínimo.`,
      },
    }),
    (p) => ({
      title: `Querem tirar ${p.director} da sua equipe`,
      body: `Um agente ligou em nome de uma equipe adversária: há um contrato pronto para ${p.director}, que assina os projetos técnicos da casa (nota ${p.rating}). A decisão sai até o fim da semana.`,
      raise: {
        label: 'Melhorar o contrato atual',
        description: `Pesa ${p.raise} no orçamento deste mês.`,
        text: `Contrato melhorado, assunto encerrado: ${p.director} nem retorna a ligação do agente.`,
      },
      talk: {
        label: 'Prometer mais autonomia no projeto',
        description: 'Promessa não custa dinheiro, mas nem sempre segura.',
        stays: `A autonomia prometida vale mais que o dinheiro: ${p.director} permanece.`,
        upset: `${p.director} permanece, desconfiando da promessa, e rende menos que antes.`,
      },
      ignore: {
        label: 'Deixar o agente sem retorno',
        description: 'Quem não é disputado pela própria equipe desanima.',
        text: `O prazo venceu sem resposta. ${p.director} continua na casa, sem a mesma vontade.`,
      },
    }),
    (p) => ({
      title: `Investida de uma rival sobre ${p.director}`,
      body: `No paddock, todo mundo comenta: uma equipe mais rica pôs dinheiro na mesa por ${p.director}, que dirige a engenharia do seu carro (nota ${p.rating}). Hoje cedo veio a pergunta: vale a pena ficar?`,
      raise: {
        label: 'Responder com um reajuste',
        description: `O reajuste custa ${p.raise} de uma vez.`,
        text: `${p.director} sorri, aperta a sua mão e volta ao trabalho no mesmo dia.`,
      },
      talk: {
        label: 'Convencer com a ambição da equipe',
        description: 'Só conversa; nem sempre a ambição basta.',
        stays: `${p.director} compra a ideia e avisa à rival que não sai.`,
        upset: `${p.director} não sai, mas passa a olhar o relógio no fim do expediente.`,
      },
      ignore: {
        label: 'Mudar de assunto',
        description: 'Fugir da pergunta custa caro em motivação.',
        text: `Sem resposta para a pergunta, ${p.director} fica por falta de opção, e o trabalho mostra.`,
      },
    }),
    (p) => ({
      title: `Proposta na mesa de ${p.director}`,
      body: `${p.director}, o nome por trás das soluções técnicas da equipe (nota ${p.rating}), mostrou a você a carta de uma concorrente, com valores no papel. Não pediu nada; só deixou a carta em cima da sua mesa.`,
      raise: {
        label: 'Cobrir os valores da carta',
        description: `A conta é de ${p.raise}.`,
        text: `A carta vai para o lixo, e ${p.director} mergulha no trabalho com gás novo.`,
      },
      talk: {
        label: 'Falar do carro do ano que vem',
        description: 'Nenhum custo; o resultado depende da conversa.',
        stays: `O carro do ano que vem fala mais alto: ${p.director} decide ver o projeto pronto.`,
        upset: `${p.director} aceita ficar, mas a carta continua na gaveta, e a cabeça, longe.`,
      },
      ignore: {
        label: 'Devolver a carta sem comentar',
        description: 'A indiferença derruba o rendimento.',
        text: `${p.director} recolhe a carta em silêncio. Fica na equipe, com a motivação no chão.`,
      },
    }),
  ],
  directive: [
    (p) => ({
      title: 'Diretriz técnica da federação',
      body: 'Os comissários técnicos questionam uma solução usada na última atualização do seu carro. Você pode adaptar a peça ou defender a legalidade dela.',
      comply: { label: 'Adaptar a peça', description: 'Parte da pesquisa em andamento é refeita.', text: 'A equipe redesenhou a peça.' },
      protest: {
        label: 'Defender a solução',
        description: `Se perder, multa de ${p.fine} e arranhão na reputação.`,
        won: 'A federação aceitou os argumentos. A equipe ganhou respeito no paddock.',
        lost: 'A federação manteve a diretriz e multou a equipe.',
      },
    }),
    (p) => ({
      title: 'Fiscais pedem explicações sobre a carenagem',
      body: 'Depois da vistoria da etapa, os fiscais técnicos mandaram um ofício: a leitura que a sua equipe fez da regra da carenagem está "no limite do texto". Querem a peça alterada ou uma defesa por escrito.',
      comply: {
        label: 'Refazer a carenagem por conta própria',
        description: 'Custa pesquisa: parte do desenvolvimento volta para a prancheta.',
        text: 'A carenagem voltou à forma antiga, e o ofício foi arquivado.',
      },
      protest: {
        label: 'Mandar a defesa por escrito',
        description: `Em caso de derrota: ${p.fine} de multa, reputação arranhada e a peça refeita.`,
        won: 'A defesa convenceu os fiscais, e as rivais passaram a copiar a ideia.',
        lost: 'Os fiscais não aceitaram a defesa: multa, peça refeita e fama de quem força a regra.',
      },
    }),
    (p) => ({
      title: 'Esclarecimento técnico atinge a sua equipe',
      body: 'A federação publicou um esclarecimento sobre a fixação de peças, e o texto parece escrito de olho no seu carro. Dá para trocar o suporte agora ou sustentar que ele sempre foi legal.',
      comply: {
        label: 'Trocar o suporte questionado',
        description: 'Perde-se uma fatia da pesquisa em curso.',
        text: 'Suporte novo, mais rígido. O carro perdeu um pouco, e a polêmica acabou.',
      },
      protest: {
        label: 'Sustentar que o suporte é legal',
        description: `Arriscado: se o recurso cair, são ${p.fine}, menos reputação e pesquisa refeita.`,
        won: 'O recurso passou: o suporte fica, e o paddock tira o chapéu para os seus engenheiros.',
        lost: 'O recurso caiu. A equipe paga a multa e refaz o suporte às pressas.',
      },
    }),
    (p) => ({
      title: 'Rival protesta contra uma peça sua',
      body: 'Uma equipe adversária entrou com uma consulta formal sobre um componente que os seus engenheiros estrearam há pouco. A federação deu prazo: ou a peça sai do carro, ou a equipe prova que ela cabe no regulamento.',
      comply: {
        label: 'Tirar o componente do carro',
        description: 'O trabalho de desenvolvimento dele se perde em parte.',
        text: 'O componente saiu, e a consulta perdeu o objeto.',
      },
      protest: {
        label: 'Provar que cabe no regulamento',
        description: `Perdendo, vêm ${p.fine} de multa, desgaste de imagem e retrabalho.`,
        won: 'A prova foi aceita, e a rival saiu da audiência de cara amarrada.',
        lost: 'A prova não bastou: a peça foi proibida, e a multa veio junto.',
      },
    }),
    (p) => ({
      title: 'Vistoria implica com uma solução da equipe',
      body: 'Na vistoria de rotina, um comissário mediu várias vezes a mesma peça do seu carro e levou as fotos para a federação. O recado veio no dia seguinte: a solução precisa mudar, a não ser que a equipe queira discutir.',
      comply: {
        label: 'Mudar a solução sem discutir',
        description: 'Parte do que foi pesquisado precisa ser refeita.',
        text: 'A solução mudou antes da etapa seguinte. Ninguém mais tocou no assunto.',
      },
      protest: {
        label: 'Discutir com a federação',
        description: `Se a discussão for perdida: multa de ${p.fine}, reputação menor e a mudança do mesmo jeito.`,
        won: 'Na discussão, os seus engenheiros levaram a melhor, e o comissário guardou a trena.',
        lost: 'A federação não cedeu um milímetro: multa aplicada e peça redesenhada.',
      },
    }),
    (p) => ({
      title: 'Carta da comissão técnica',
      body: 'A comissão técnica do campeonato escreveu às equipes sobre "interpretações criativas" do regulamento, e citou o desenho de uma peça que só o seu carro usa. Cabe a você recuar ou comprar a briga.',
      comply: {
        label: 'Recuar e redesenhar',
        description: 'Um pedaço da pesquisa do ano volta ao começo.',
        text: 'Os engenheiros redesenharam a peça resmungando, e a comissão deu o caso por encerrado.',
      },
      protest: {
        label: 'Comprar a briga',
        description: `Uma derrota custa ${p.fine}, um arranhão na imagem e o redesenho.`,
        won: 'A comissão reconheceu que a peça é legal. A criatividade da equipe virou assunto, no bom sentido.',
        lost: 'A comissão venceu a briga: multa, redesenho e a equipe marcada como encrenqueira.',
      },
    }),
  ],
  clash: [
    () => ({
      title: 'Pilotos se estranham depois da corrida',
      body: 'Os seus dois pilotos disputaram posição até a bandeirada e trocaram acusações no rádio. O clima nos boxes está pesado.',
      talk: {
        label: 'Reunião franca',
        description: 'Costuma resolver; às vezes piora.',
        cleared: 'A conversa limpou o ambiente.',
        worse: 'A reunião virou discussão.',
      },
      rules: {
        label: 'Impor regras de disputa',
        description: 'Ordem na casa; os pilotos perdem um pouco de confiança.',
        text: 'As regras ficaram claras.',
      },
      ignore: { label: 'Deixar correr', description: 'Sem intervenção.', text: 'O assunto ficou no ar.' },
    }),
    () => ({
      title: 'Dupla quase se toca na última volta',
      body: 'Os dois carros da equipe cruzaram a linha roda com roda, depois de voltas espremendo um ao outro. No parque fechado, nenhum dos dois pilotos olhou para o lado.',
      talk: {
        label: 'Chamar os dois para um café',
        description: 'Quase sempre acalma; uma vez ou outra, azeda de vez.',
        cleared: 'No segundo café já havia risada: assunto resolvido.',
        worse: 'O café esfriou na mesa enquanto um culpava o outro.',
      },
      rules: {
        label: 'Proibir disputa entre os dois nas voltas finais',
        description: 'A regra protege os carros; os pilotos se sentem de mãos atadas.',
        text: 'A regra foi para o quadro do box, assinada pelos dois.',
      },
      ignore: {
        label: 'Tratar como coisa de corrida',
        description: 'Você não interfere; o mal-estar fica.',
        text: 'Ninguém falou nada, e os dois seguem sem se cumprimentar.',
      },
    }),
    () => ({
      title: 'Bate-boca no rádio da equipe',
      body: 'Durante a corrida, um piloto pediu passagem, o outro fechou a porta, e o rádio da equipe virou tribuna. Os mecânicos ouviram tudo e agora evitam tomar partido.',
      talk: {
        label: 'Sentar com os dois e a gravação do rádio',
        description: 'Ouvir tudo juntos em geral resolve; pode também reabrir a ferida.',
        cleared: 'Ouvindo a gravação, os dois acabaram pedindo desculpas.',
        worse: 'A gravação só serviu para cada um provar que tinha razão.',
      },
      rules: {
        label: 'Definir quem tem prioridade na pista',
        description: 'Acaba a dúvida; a confiança da dupla sofre um pouco.',
        text: 'Prioridade definida no papel. No rádio, daqui em diante, só o necessário.',
      },
      ignore: {
        label: 'Esperar a poeira baixar',
        description: 'Nenhuma atitude; o clima pesado continua.',
        text: 'A poeira não baixou: os dois lados da garagem mal se falam.',
      },
    }),
    () => ({
      title: 'Companheiros brigam por posição até o fim',
      body: 'A briga interna custou tempo aos dois carros, e os pilotos desceram deles apontando o dedo um para o outro. A chefia de engenharia pede que você resolva antes da próxima etapa.',
      talk: {
        label: 'Mediar uma conversa na sala de reuniões',
        description: 'Dá certo na maioria das vezes; quando não dá, piora.',
        cleared: 'Uma hora de sala fechada, e os dois saíram apertando as mãos.',
        worse: 'A mediação fracassou: saíram um por cada porta.',
      },
      rules: {
        label: 'Estabelecer ordens de equipe',
        description: 'Disciplina para fora, menos confiança para dentro do capacete.',
        text: 'As ordens de equipe passam a valer. A imprensa elogia o pulso firme.',
      },
      ignore: {
        label: 'Não se meter',
        description: 'Fica como está, e o ambiente sente.',
        text: 'Sem ninguém para arbitrar, o ressentimento ficou guardado.',
      },
    }),
    () => ({
      title: 'Clima azedo entre os dois lados do box',
      body: 'Depois da bandeirada, um dos seus pilotos disse à televisão que foi "atrapalhado por quem deveria ajudar". O outro respondeu na mesma moeda. A assessoria quer saber o que fazer.',
      talk: {
        label: 'Reunir os dois longe das câmeras',
        description: 'Normalmente funciona; há o risco de a conversa desandar.',
        cleared: 'Longe das câmeras, os dois se entenderam e gravaram um vídeo juntos.',
        worse: 'A reunião vazou para a imprensa, com direito a frases fortes.',
      },
      rules: {
        label: 'Baixar um código de conduta',
        description: 'Imagem de equipe séria; os pilotos correm mais contidos.',
        text: 'O código de conduta saiu no mesmo dia, e as entrevistas ficaram mornas.',
      },
      ignore: {
        label: 'Dizer à assessoria que isso passa',
        description: 'Nada é feito, e a moral cai.',
        text: 'Não passou: as declarações atravessadas continuaram a semana toda.',
      },
    }),
    () => ({
      title: 'Disputa interna termina em caras fechadas',
      body: 'Os seus pilotos trocaram de posição várias vezes nas últimas voltas e quase jogaram fora os pontos da equipe. Na reunião depois da corrida, cada um contou uma versão diferente.',
      talk: {
        label: 'Pôr as duas versões na mesa',
        description: 'Com boa vontade, encerra o caso; sem ela, cria outro.',
        cleared: 'Com as versões lado a lado, os dois riram do exagero e viraram a página.',
        worse: 'Cada um defendeu a sua versão até o fim, e a reunião acabou mal.',
      },
      rules: {
        label: 'Combinar limites para as disputas',
        description: 'Menos risco de toque; menos liberdade para atacar.',
        text: 'Os limites foram combinados, com a chefia dos mecânicos de testemunha.',
      },
      ignore: {
        label: 'Encerrar a reunião sem decidir nada',
        description: 'A falta de decisão custa moral.',
        text: 'A reunião terminou sem conclusão, e o silêncio no box diz tudo.',
      },
    }),
  ],
  factory: [
    (p) => ({
      title: 'Atraso na fábrica',
      body: 'Um lote de peças saiu com defeito. Refazê-lo no prazo exige horas extras; sem elas, o desenvolvimento atrasa.',
      overtime: { label: 'Pagar horas extras', description: `Custa ${p.overtime}.`, text: 'As peças ficaram prontas a tempo.' },
      delay: { label: 'Aceitar o atraso', description: 'A pesquisa perde parte do progresso.', text: 'O cronograma escorregou.' },
    }),
    (p) => ({
      title: 'Máquina parada na oficina',
      body: 'A máquina principal da oficina quebrou no meio de uma encomenda, e o conserto só chega na semana que vem. Dá para terceirizar o serviço às pressas ou esperar a máquina voltar.',
      overtime: {
        label: 'Terceirizar o serviço',
        description: `O serviço de fora sai por ${p.overtime}.`,
        text: 'As peças chegaram de caminhão, na véspera, dentro da medida.',
      },
      delay: {
        label: 'Esperar o conserto',
        description: 'O desenvolvimento perde ritmo enquanto a máquina não volta.',
        text: 'A máquina voltou a funcionar, e a encomenda ficou uma semana para trás.',
      },
    }),
    (p) => ({
      title: 'Fornecedor entrega material errado',
      body: 'O material que chegou para as peças novas não é o que foi pedido. O fornecedor admite o erro, mas a reposição normal demora; a expressa tem preço.',
      overtime: {
        label: 'Pagar a reposição expressa',
        description: `A pressa custa ${p.overtime}.`,
        text: 'O material certo chegou em dois dias, e a produção nem sentiu.',
      },
      delay: {
        label: 'Aguardar a reposição normal',
        description: 'Parte do avanço da pesquisa fica pelo caminho.',
        text: 'Enquanto o material não vinha, os projetistas ficaram parados.',
      },
    }),
    (p) => ({
      title: 'Gripe derruba metade da fábrica',
      body: 'Uma virose tirou do trabalho boa parte do pessoal da produção, bem na semana das peças novas. Quem ficou topa dobrar o turno, se for pago por isso.',
      overtime: {
        label: 'Pagar o turno dobrado',
        description: `A folha extra soma ${p.overtime}.`,
        text: 'Com o turno dobrado, a produção fechou a semana em dia.',
      },
      delay: {
        label: 'Reduzir o ritmo até o pessoal voltar',
        description: 'O programa de desenvolvimento recua um pouco.',
        text: 'O pessoal voltou recuperado, e as peças novas, atrasadas.',
      },
    }),
    (p) => ({
      title: 'Peças reprovadas no controle de qualidade',
      body: 'O controle de qualidade reprovou as peças da atualização: trincas pequenas, invisíveis a olho nu. Refazer tudo no prazo exige a oficina funcionando noite e dia.',
      overtime: {
        label: 'Manter a oficina funcionando noite e dia',
        description: `A conta de energia e de pessoal chega a ${p.overtime}.`,
        text: 'Na segunda fornada, todas as peças passaram na inspeção.',
      },
      delay: {
        label: 'Refazer no ritmo normal',
        description: 'A atualização sai mais tarde, e a pesquisa perde terreno.',
        text: 'As peças novas só ficaram prontas depois da data combinada.',
      },
    }),
    (p) => ({
      title: 'Queda de energia interrompe a produção',
      body: 'Um temporal deixou a sede sem energia por mais de um dia, e a programação da produção foi para o espaço. Um gerador alugado e um fim de semana de trabalho recuperam o tempo perdido.',
      overtime: {
        label: 'Alugar o gerador e trabalhar no fim de semana',
        description: `Gerador e hora extra: ${p.overtime}.`,
        text: 'No domingo à noite, a programação estava de novo em dia.',
      },
      delay: {
        label: 'Remarcar as entregas',
        description: 'O atraso come uma parte do desenvolvimento.',
        text: 'As entregas foram remarcadas, e o departamento técnico refez o calendário.',
      },
    }),
  ],
  windfall: [
    (p) => ({
      title: 'Pódio rende bônus',
      body: `O ${p.position}º lugar nesta etapa rendeu um bônus de ${p.bonus} dos patrocinadores. Como usar o dinheiro?`,
      research: {
        label: 'Investir em pesquisa',
        description: 'Acelera o desenvolvimento em curso.',
        text: 'O dinheiro foi para o departamento técnico.',
      },
      staff: { label: 'Premiar a equipe', description: 'Mecânicos e pilotos mais motivados.', text: 'A equipe comemorou o prêmio.' },
      keep: { label: 'Reforçar o caixa', description: 'O dinheiro fica na equipe.', text: 'O bônus entrou no caixa.' },
    }),
    (p) => ({
      title: 'Prêmio extra pelo pódio',
      body: `Com o ${p.position}º lugar, uma cláusula de desempenho dos contratos de patrocínio foi acionada: ${p.bonus} a mais para a equipe. O financeiro pergunta para onde vai o valor.`,
      research: {
        label: 'Mandar para o departamento técnico',
        description: 'O projeto em andamento ganha fôlego.',
        text: 'Os engenheiros receberam a verba e adiantaram os testes da próxima peça.',
      },
      staff: {
        label: 'Dividir com mecânicos e pilotos',
        description: 'A garagem trabalha com mais vontade.',
        text: 'O prêmio dividido virou churrasco na oficina e sorrisos na segunda-feira.',
      },
      keep: {
        label: 'Guardar para os meses difíceis',
        description: 'O valor engorda o caixa.',
        text: 'O financeiro registrou a entrada e agradeceu a prudência.',
      },
    }),
    (p) => ({
      title: 'Patrocinadores festejam o resultado',
      body: `O troféu do ${p.position}º lugar ainda estava no box quando os patrocinadores ligaram: vão pagar ${p.bonus} de gratificação. A decisão sobre o destino é sua.`,
      research: {
        label: 'Comprar tempo de bancada de testes',
        description: 'A pesquisa do ano anda mais rápido.',
        text: 'A bancada de testes ficou reservada para a equipe por mais uma semana.',
      },
      staff: {
        label: 'Dar uma gratificação a todos',
        description: 'Moral em alta entre os pilotos e na garagem.',
        text: 'Cada um recebeu a sua parte, e o ambiente na garagem nunca foi tão bom.',
      },
      keep: {
        label: 'Deixar na conta da equipe',
        description: 'Mais folga no orçamento.',
        text: 'A gratificação ficou na conta, à espera de uma necessidade.',
      },
    }),
    (p) => ({
      title: 'Bônus de desempenho liberado',
      body: `O ${p.position}º lugar na etapa destravou um bônus de ${p.bonus} previsto em contrato. O dinheiro já caiu, e três departamentos têm ideias para ele.`,
      research: {
        label: 'Atender ao pedido dos projetistas',
        description: 'Dá um empurrão no desenvolvimento.',
        text: 'Os projetistas ganharam o que pediram e prometem novidades em breve.',
      },
      staff: {
        label: 'Atender ao pedido da garagem',
        description: 'Quem aperta os parafusos e quem pilota ficam mais animados.',
        text: 'A garagem ganhou equipamento novo e um dia de folga. O ânimo subiu.',
      },
      keep: {
        label: 'Atender ao pedido do financeiro',
        description: 'O bônus vira reserva.',
        text: 'O financeiro guardou o bônus na reserva da equipe.',
      },
    }),
    (p) => ({
      title: 'Champanhe e dinheiro no caixa',
      body: `A festa do pódio pelo ${p.position}º lugar veio com um extra: ${p.bonus} pagos pelos parceiros comerciais. Falta decidir o que a equipe faz com a quantia.`,
      research: {
        label: 'Acelerar a próxima atualização',
        description: 'Mais horas de engenharia no projeto atual.',
        text: 'A próxima atualização ganhou prioridade e mais gente trabalhando nela.',
      },
      staff: {
        label: 'Fazer uma festa para a equipe inteira',
        description: 'O grupo se sente valorizado e rende mais.',
        text: 'A festa entrou pela noite, e o grupo voltou ao trabalho de bem com a vida.',
      },
      keep: {
        label: 'Usar para equilibrar as contas',
        description: 'A quantia vai direto para o saldo.',
        text: 'As contas do mês fecharam com sobra, graças ao extra.',
      },
    }),
    (p) => ({
      title: 'Resultado na pista vira verba',
      body: `Subir ao pódio em ${p.position}º lugar rendeu ${p.bonus} em prêmios dos patrocinadores. A verba não estava no orçamento, e você decide onde ela entra.`,
      research: {
        label: 'Reforçar o orçamento de desenvolvimento',
        description: 'O trabalho técnico avança mais nesta fase.',
        text: 'Com o reforço, o desenvolvimento ganhou semanas de dianteira.',
      },
      staff: {
        label: 'Reconhecer o trabalho de quem fez o resultado',
        description: 'Mecânicos e pilotos sentem o reconhecimento.',
        text: 'O reconhecimento veio em dinheiro e em aplausos na reunião geral.',
      },
      keep: {
        label: 'Lançar como receita extraordinária',
        description: 'A verba fica disponível no caixa.',
        text: 'A verba entrou como receita extraordinária, sem destino certo por enquanto.',
      },
    }),
  ],
};
