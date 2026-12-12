# Revisão adversarial da Fase 9: anúncios, responsáveis, privacidade e transmissão

Área revisada: regras 2, 3, 5, 9, 10, 11 e 12 do dono. Base: `origin/fase-8-equilibrio...HEAD`, mais o
que ainda não foi gravado. Revisão só de leitura. Rodei apenas testes pontuais:
`adPolicy`, `guardian`, `platformStore`, `privacyGuardian`, `monetizationUi` e `frameLoop`
(6 arquivos, 186 testes, todos passaram).

O que conferi e está certo (não entra como achado):

- a ordem das checagens em `canShowAd`;
- `npa`, público infantil e classificação "livre" em todo pedido;
- nenhum pedido de rastreamento e nenhuma leitura do identificador de anúncio (AD_ID removido no
  Android, sem chave de rastreamento no iOS);
- o consentimento muda com um toque e sem PIN;
- o PIN guardado com sal e embaralhado, e cinco erros dão espera;
- "Esqueci o PIN" espera 24 h e nunca solta as restrições;
- a recompensa só sai com `earned` e é entregue uma vez, contra o comprovante;
- o laço de quadros da transmissão para quando está ocioso, pausado, num lance, com a aba escondida
  ou depois da bandeirada;
- as rotas da loja só existem com as flags.

## anuncios-1 (alta): a política do anúncio é conferida antes de carregar e não de novo antes de mostrar

- **Onde:** `src/store/shopStore.ts`: `maybeShowInterstitial` (linhas 798 a 816) e `watchRewarded`
  (linhas 756 a 796). Também `src/platform/ads.ts`: `nativeAds`, `showRewarded` e
  `showInterstitial` (linhas 201 a 226).
- **Regra:** o anúncio só pode aparecer entre temporadas e nunca de surpresa, nem no começo de uma
  etapa, nem com o fim de semana ou a corrida abertos (regras 11 e 12, especificação §10 e §11). Na
  recompensa, nada se perde depois de o anúncio ser visto.
- **O defeito:** `canShowAd` (e, na recompensa, `rewardedOfferOf`) é conferido uma vez só. Depois
  disso o código espera a ponte nativa.
  - Na primeira vez, essa espera inclui:
    1. o `import()` do plugin;
    2. `requestConsentInfo` (que usa a rede);
    3. `initialize`;
    4. `prepareInterstitial` ou `prepareRewardVideoAd`, que baixa o anúncio.
  - Somando, são alguns segundos, e mais numa rede ruim.
  - Entre carregar e mostrar, nada confere de novo a política.
  - Nada segura a interface nesse tempo:
    - `busy` é só um campo da loja, que a store do jogo e as telas ignoram;
    - só os botões da loja e da recompensa olham para ele;
    - nenhum aviso de "carregando anúncio" cobre a tela.
  - Retirar o consentimento nesse meio-tempo também não cancela o anúncio.
  - O anúncio de teste (`sandboxAds`) abre a tela na hora, por isso o problema não aparece no build
    de teste. Só aparece com o plugin de verdade.
- **Cenário 1 (anúncio entre temporadas):**
  1. No aplicativo de verdade, o jogador assina para a temporada seguinte.
  2. `afterSeasonStart` grava e chama `maybeShowInterstitial`, que começa a carregar o anúncio.
  3. O jogador toca em "Começar fim de semana" na barra do pé da tela. O botão só fica desligado
     quando há decisões pendentes.
  4. O anúncio termina de carregar e cobre a abertura da etapa ou o treino, já com o fim de semana
     aberto.
- **Cenário 2 (anúncio com recompensa):**
  1. Na tela do fim de semana, entre etapas, o jogador toca em "Assistir a um anúncio" para a
     proposta extra de patrocínio ou a ficha. `BetweenRoundsRewards` fica na mesma tela que o
     "Começar fim de semana", em `WeekendScreen.tsx`, linhas 71 e 112.
  2. Enquanto o anúncio carrega, o jogador toca em "Começar fim de semana".
  3. O anúncio aparece, e o jogador o assiste até o fim (`earned`).
  4. O motor recusa a entrega, porque `isBetweenRounds` pede `weekend === null`
     (`src/engine/shop/adRewards.ts`, linha 51).
  5. O jogador vê "failed": assistiu ao anúncio e perdeu a recompensa.
- **Correção sugerida:**
  - Separar a ponte em "carregar" e "mostrar", ou passar a ela uma função `stillAllowed()`.
  - Logo antes de `showInterstitial` ou `showRewardVideoAd`, conferir de novo:
    - `canShowAd(kind, adContext())`;
    - no caso da recompensa, também `rewardedOfferOf`.
  - Se o anúncio já não for permitido, descartá-lo sem mostrar.
  - Enquanto `busy.kind === 'ad'`, mostrar um aviso modal "Carregando anúncio…" com "Cancelar", ou
    desligar as ações que fazem a carreira andar.
  - Teste novo com uma ponte falsa que demora: abrir o fim de semana durante a espera e conferir
    que nada é mostrado e nada se perde.

## anuncios-2 (media): com os anúncios de verdade, o jogo não tem "Denunciar anúncio"

- **Onde:**
  - `src/ui/screens/PrivacyScreen.tsx`, `AdConsentCard` (linhas 81 a 124);
  - `src/ui/ads/TestAdDialog.tsx`;
  - `src/data/legal.ts`, linhas 116 e 206;
  - `docs/legal/politica-de-privacidade.md`, linhas 92, 328 e 454.
- **Regra:** regra 10 (canal de denúncia acessível e amplamente divulgado) e a verdade dos textos
  legais.
- **O defeito:** o botão "Denunciar anúncio" só existe em `TestAdDialog`, a tela do anúncio de teste.
  - O anúncio de verdade é uma tela do plugin, e o jogo não põe botão nenhum nela.
  - Em Ajustes > Privacidade e anúncios, o cartão só mostra quantas denúncias foram feitas. Não há
    botão para denunciar.
  - Mesmo assim, três textos prometem o botão:
    - a política (linha 328): "Use 'Denunciar anúncio', na tela do anúncio ou em Ajustes >
      Privacidade e anúncios";
    - `reportChannel` (`legal.ts`, linha 116): "Num anúncio, use também o botão 'Denunciar
      anúncio'";
    - o resumo em `legal.ts`, linha 206.
  - `pendencias.md` §2.6 diz que o jogo "tem" o botão, sem avisar que ele só existe no anúncio de
    teste.
- **Cenário:** no build publicado, um responsável vê um anúncio impróprio. Fecha o anúncio, abre
  Privacidade e anúncios como a política manda e não encontra botão nenhum. O contador continua em
  "Nenhuma denúncia de anúncio feita neste aparelho".
- **Correção sugerida:**
  - Pôr em `AdConsentCard` um botão "Denunciar o último anúncio". Ele chama `reportAd`, sabendo qual
    foi o último anúncio, e mostra o contato.
  - Opcionalmente, mostrar uma linha curta depois de cada anúncio de verdade, com o mesmo botão.
  - Ajustar os textos para o que o build de verdade oferece.

## anuncios-3 (media): a política diz que a loja só é consultada depois de uma compra

- **Onde:**
  - `docs/legal/politica-de-privacidade.md`, linha 108;
  - `docs/legal/formularios-das-lojas.md`, linha 64;
  - o comportamento em `src/store/shopStore.ts`: `init` (linhas 613 a 634) e `listenForReturn`
    (linhas 593 a 603).
- **Regra:** a verdade da política de privacidade e dos formulários de dados das lojas (regra 10 e
  as regras das lojas sobre declarar o que sai do aparelho).
- **O defeito:** os documentos dizem que a loja é consultada:
  - a política: "quando o jogo é aberto ou volta para a tela, **se você já comprou algo**";
  - os formulários: "Quando o jogador compra, restaura ou a loja informa um estorno".
- **O que o código faz:** com `premium` ou `shop` ligados, `init()` chama, toda vez que o jogo abre:
  - `refreshProducts`, que usa `getProducts`;
  - `syncRefunds`, que usa `getUnfinishedTransactions` e, no iPhone, `getPurchases`.

  `listenForReturn` chama `syncRefunds` de novo toda vez que o jogo volta para a tela. Isso acontece
  em todo aparelho, com ou sem compra. (`legal.ts`, linha 60, já está certo.)
- **Cenário:** um jogador que nunca comprou nada abre o jogo. O aparelho consulta a loja na abertura
  e a cada volta ao jogo. A política diz que isso não acontece com ele.
- **Correção sugerida:**
  - Corrigir as duas frases, por exemplo: "ao abrir o jogo e ao voltar para ele, o jogo pergunta à
    loja os preços e se alguma compra foi estornada".
  - Ou limitar as consultas: preços só ao abrir a Loja, e estornos só se o aparelho já tiver compras
    anotadas.

## anuncios-4 (baixa): abrir um save da mesma carreira um ano à frente faz aparecer o cartão de consentimento

- **Onde:** `src/ui/ads/AdHost.tsx`, linhas 70 a 84.
- **Regra:** defeito. O cartão de consentimento deveria aparecer na virada da temporada, como diz o
  comentário, e um anúncio nunca vem de surpresa nem ao abrir um save.
- **O defeito:** a assinatura da store do jogo considera "virada" qualquer troca para a mesma carreira
  (`id` igual) com `season` uma a mais. `loadSlot` e `importJson` trocam a carreira direto, sem
  passar por `null`.
- **Cenário:**
  1. O jogador tem dois slots da mesma carreira: um da temporada 3 e outro da temporada 4.
  2. Ainda sem responder ao consentimento, com a temporada 3 aberta, volta ao menu e carrega a
     temporada 4. Ou importa um arquivo exportado depois.
  3. O cartão "Aceitar ou recusar anúncios" aparece ao abrir o save, sem nenhuma virada.
- **Correção sugerida:** perguntar a partir de `afterSeasonStart`, a virada de verdade, que já sabe
  quando houve virada. Por exemplo, a store do jogo emite um sinal "virada" ou chama
  `askAdConsent`. Também dá para fazer `loadSlot` e `importJson` passarem um marcador que a
  assinatura ignora.
