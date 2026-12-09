/**
 * Privacidade e termos mostrados dentro do jogo (Fase 9): os textos curtos da tela "Privacidade e
 * anúncios" (`src/ui/screens/PrivacyScreen.tsx`). Os textos completos, que o dono publica numa página
 * da internet, ficam em `docs/legal/` ("Privacidade em uma página" e "Termos em uma página" são a
 * fonte destes resumos); um muda, o outro acompanha.
 *
 * - Os dados de contato chegam por parâmetro: quem lê `SUPPORT` (`src/config/store.ts`) é
 *   `src/ui/support.ts`, porque os dados do jogo não importam a configuração da loja. Enquanto o dono
 *   não preencher, a tela mostra a marca `[PREENCHER]` que está lá, de propósito: o buraco aparece
 *   em vez de sumir.
 * - Os textos falam com "você" e não têm gênero (o jogo não sabe o de quem joga), nem marca de loja
 *   ou de empresa: "a loja de aplicativos", "o serviço de jogos do aparelho".
 * - Nada aqui decide nada: quais anúncios aparecem, o que a loja recebe e o que fica no aparelho são
 *   regras de `src/store/adPolicy.ts`, `src/platform/ads.ts` e `src/persistence`. Estes textos só
 *   contam o que elas fazem; se uma delas mudar, o texto muda junto.
 */
/** Um trecho do resumo: título curto e frases. `items` vira lista. */
export interface LegalSection {
  id: string;
  title: string;
  paragraphs: readonly string[];
  items?: readonly string[];
}

/** O que o jogo guarda e onde: tudo no aparelho, sem conta e sem servidor do jogo. */
export const DEVICE_DATA: readonly { title: string; detail: string }[] = [
  {
    title: 'Carreiras',
    detail:
      'Os saves ficam só neste aparelho (e na cópia de segurança do próprio sistema, se ela estiver ligada). Quem leva um save para outro lugar é você, com "Exportar carreira".',
  },
  {
    title: 'Conquistas e Hall da Fama',
    detail: 'Ficam no aparelho, separados dos saves: apagar uma carreira não apaga nada disso.',
  },
  {
    title: 'Compras',
    detail: 'A lista do que foi comprado neste aparelho e o visual escolhido. O pagamento fica na conta da loja de aplicativos, nunca no jogo.',
  },
  {
    title: 'Responsáveis e anúncios',
    detail:
      'O PIN (guardado embaralhado, nunca como os quatro números), as regras de compras e anúncios, o aceite dos anúncios e as denúncias de anúncio feitas aqui.',
  },
  {
    title: 'Ajustes',
    detail: 'Tamanho do texto, cores, movimento, vibração, avisos e volumes.',
  },
];

/** O jogo não pede nada disto, nunca. */
export const NOT_COLLECTED = 'O jogo não tem conta, não pede nome verdadeiro, e-mail, data de nascimento nem localização, não monta perfil e não tem chat.';

/** O que sai do aparelho e quando. `ranking`: o ranking da loja está ligado nesta versão. */
export function dataLeaving({ ranking }: { ranking: boolean }): readonly { title: string; detail: string }[] {
  return [
    {
      title: 'Compras',
      detail:
        'Quando você compra ou toca em "Restaurar compras", o pedido vai para a loja de aplicativos, que cuida do pagamento. Ao abrir o jogo, ele pergunta à loja os preços. Ao abrir e toda vez que você volta para ele, pergunta se alguma compra foi concluída ou estornada, mesmo que nada tenha sido comprado. O jogo não vê cartão, nome nem e-mail.',
    },
    {
      title: 'Anúncios',
      detail:
        'Só depois do seu aceite. São não personalizados para todo mundo, seja qual for a idade: sem identificador de publicidade, sem perfil e sem pedido de rastreamento. O provedor de anúncios recebe dados técnicos do aparelho, como o endereço de rede, e nada do seu jogo.',
    },
    {
      title: 'Ranking e conquistas da loja',
      detail: ranking
        ? 'Só se você entrar no serviço de jogos do aparelho: a pontuação do desafio semanal e as conquistas vão para lá.'
        : 'Só se você entrar no serviço de jogos do aparelho. Nesta versão do jogo, eles ainda estão desligados: nada sai por aí.',
    },
  ];
}

/** Como apagar os dados: o caminho de cada coisa. */
export const DELETE_STEPS: readonly string[] = [
  'Uma carreira: na tela Saves, "Apagar".',
  'Tudo de uma vez (carreiras, conquistas, compras guardadas no aparelho, ajustes e o PIN): apague os dados do aplicativo nas configurações do aparelho, ou desinstale o jogo.',
  'Depois disso, "Restaurar compras" devolve o Dinastia e os itens de visual. Um pacote de dinheiro comprado e ainda não aplicado a uma carreira não volta.',
];

/** O que muda com o consentimento de anúncios, em frases (a tela e o cartão de consentimento usam). */
export const AD_CONSENT_TEXT = {
  what: 'Os anúncios do jogo são não personalizados e iguais para todo mundo: sem identificador de publicidade, sem perfil e com conteúdo livre para todas as idades.',
  without:
    'Sem o aceite, nenhum anúncio aparece, e as recompensas de anúncio (mais uma proposta de patrocínio, recuperar mais rápido de uma lesão, rever um lance) também não. Nada que é pago depende disso.',
  noPrize: 'Aceitar não dá prêmio e recusar não tira nada: a escolha é sua.',
  change: 'Dá para mudar quando quiser, com um toque, em Ajustes > Privacidade e anúncios.',
} as const;

/**
 * "Denunciar anúncio" em Ajustes > Privacidade e anúncios. O anúncio de verdade é uma tela do
 * fornecedor, em que o jogo não põe botão; por isso a denúncia mora aqui, sempre à mão, e quem denuncia
 * diz de que tipo de anúncio se trata. Fica anotada só no aparelho (quando e de que tipo); o que houve
 * chega a quem responde pelo jogo pelo contato.
 */
export const AD_REPORT_TEXT = {
  title: 'Denunciar anúncio',
  ask: 'Viu um anúncio impróprio para a idade, enganoso ou ofensivo? Diga de que tipo ele era.',
  interstitial: 'Denunciar o anúncio entre temporadas',
  rewarded: 'Denunciar um anúncio com recompensa',
  done: (email: string) => `Denúncia registrada neste aparelho. Para contar o que houve, escreva para ${email}.`,
  where: 'em Ajustes > Privacidade e anúncios',
} as const;

/** Os contatos de quem responde pelo jogo, já escritos (o dado ou a marca `[PREENCHER]`). */
export interface ContactValues {
  email: string;
  company: string;
  taxId: string;
  address: string;
  privacyUrl: string;
  termsUrl: string;
}

/** Contato, canal de denúncia e quem responde pelo jogo, em linhas de rótulo e valor. */
export function contactLines(values: ContactValues): readonly { label: string; value: string }[] {
  return [
    { label: 'E-mail de contato e denúncias', value: values.email },
    { label: 'Quem responde pelo jogo', value: values.company },
    { label: 'CPF ou CNPJ', value: values.taxId },
    { label: 'Endereço', value: values.address },
    { label: 'Política de privacidade completa', value: values.privacyUrl },
    { label: 'Termos de uso completos', value: values.termsUrl },
  ];
}

/** O canal de denúncia, em uma frase, com o e-mail de contato. */
export function reportChannel(email: string): string {
  return `Se você achar que o jogo, uma compra ou um anúncio desrespeitou alguém, inclusive os direitos de uma criança ou de um adolescente, escreva para ${email}. Para um anúncio, use também "${AD_REPORT_TEXT.title}", ${AD_REPORT_TEXT.where}. O atendimento é gratuito.`;
}

/** A classificação indicativa, quando o dono já tiver: null enquanto não houver. */
export function ageRatingLine(rating: string | null): string | null {
  return rating === null ? null : `Classificação indicativa: ${rating}.`;
}

/** "Privacidade em uma página" (`docs/legal/politica-de-privacidade.md`), para dentro do jogo. */
export const PRIVACY_SUMMARY: readonly LegalSection[] = [
  {
    id: 'aparelho',
    title: 'O que fica no aparelho',
    paragraphs: [
      'O jogo não tem conta nem servidor próprio. Carreiras, conquistas, Hall da Fama, compras, ajustes e o PIN dos responsáveis ficam guardados só neste aparelho. Ninguém recebe esses dados.',
    ],
  },
  {
    id: 'nao-faz',
    title: 'O que o jogo não faz',
    paragraphs: [`${NOT_COLLECTED} Não tem caixas de recompensa: nada que se compra tem resultado aleatório.`],
  },
  {
    id: 'menores',
    title: 'Crianças e adolescentes',
    paragraphs: [
      'As compras nascem restritas e pedem o PIN de uma pessoa adulta responsável. A faixa de idade que a loja informa serve só para proteger: não escolhe anúncio e não vai para o save.',
    ],
  },
  {
    id: 'escolhas',
    title: 'Suas escolhas',
    paragraphs: [],
    items: [
      'Anúncios: aceite ou recuse nesta tela, quando quiser. Um toque basta.',
      'Responsáveis: em Ajustes > Responsáveis, o PIN controla compras e anúncios.',
      'Levar seus dados: na tela Saves, "Exportar carreira".',
    ],
  },
  {
    id: 'reembolso',
    title: 'Reembolso',
    paragraphs: [
      'Você pode desistir de uma compra em até 7 dias. Peça pelo reembolso da loja de aplicativos ou pelo contato desta tela. Os termos de uso explicam o que acontece no jogo.',
    ],
  },
];

/** "Termos em uma página" (`docs/legal/termos-de-uso.md`), para dentro do jogo. */
export const TERMS_SUMMARY: readonly LegalSection[] = [
  {
    id: 'jogo',
    title: 'O jogo',
    paragraphs: ['É grátis. Dá para chegar ao topo sem pagar nada. As categorias, equipes e pilotos são inventados.'],
  },
  {
    id: 'compras',
    title: 'O que se compra',
    paragraphs: [
      'O Dinastia (a versão completa), itens de visual e pacotes de dinheiro do jogo. Tudo tem conteúdo fixo, mostrado antes. O jogo não tem caixas de recompensa: nada pago é sorteado.',
    ],
  },
  {
    id: 'como',
    title: 'Como se compra',
    paragraphs: ['Só pela loja de aplicativos, com a sua conta nela. O preço é o que a loja mostra. Não há assinatura.'],
  },
  {
    id: 'dinheiro',
    title: 'Dinheiro do jogo',
    paragraphs: [
      'Não é dinheiro de verdade e vale só neste jogo. Não expira. Cada carreira aceita no máximo 3 pacotes. Ele paga a vaga, mas não compra licença, reputação, idade nem o interesse de uma equipe.',
    ],
  },
  {
    id: 'desistir',
    title: 'Desistir',
    paragraphs: [
      'Você pode desistir de qualquer compra em até 7 dias. Peça o reembolso pela loja de aplicativos ou pelo contato desta tela. Com o estorno, o item ou o dinheiro do jogo sai, e a carreira continua funcionando.',
    ],
  },
  {
    id: 'menores',
    title: 'Menores de 18 anos',
    paragraphs: ['As compras pedem o PIN de uma pessoa adulta responsável. O controle fica em Ajustes > Responsáveis.'],
  },
  {
    id: 'anuncios',
    title: 'Anúncios',
    paragraphs: [
      `Só depois do seu aceite. São não personalizados. Os que dão recompensa só aparecem se você pedir. Viu algo impróprio? Toque em "${AD_REPORT_TEXT.title}", ${AD_REPORT_TEXT.where}.`,
    ],
  },
  {
    id: 'saves',
    title: 'Saves',
    paragraphs: ['Ficam só neste aparelho. Guarde cópias com "Exportar carreira", na tela Saves. "Restaurar compras" devolve o Dinastia e os itens de visual.'],
  },
];
