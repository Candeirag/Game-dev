# Verificação independente: anúncios, responsáveis, privacidade e transmissão

O verificador tentou refutar cada achado de `anuncios.md`. Leu o código citado e o que está em volta e
procurou guardas em outros lugares (store do jogo, motor, política, telas, testes). Só leitura: o
repositório não foi editado, e não rodei Playwright nem build. Os cenários 1 e 4 foram reproduzidos
num teste pontual fora do repositório
(`/tmp/claude-0/s/765227279595/scratchpad/revisao/anuncios.verif.test.ts`, rodado com o Vitest do
projeto e as pontes falsas, no mesmo molde de `tests/shopStore.test.ts`). Os 4 casos passaram, ou seja,
os defeitos se confirmaram.

| Achado | Veredito |
| --- | --- |
| anuncios-1 | confirmado |
| anuncios-2 | confirmado |
| anuncios-3 | confirmado (só texto) |
| anuncios-4 | confirmado (baixa; a parte do `importJson` é refutada) |

## anuncios-1: confirmado

- **Guardas que procurei e não existem:** `startWeekend` (gameStore.ts, linha 829) não olha para a
  store da loja. `ScreenAction` e `ActionBar` não olham para `busy`. Fora da loja, só três lugares
  leem `busy`: `listenForReturn`, `purchaseCheck` e a assinatura do `AdHost`. Nenhum aviso modal
  aparece durante o carregamento. Com a ponte de teste, a tela do anúncio abre na hora e cobre o jogo.
  Com o plugin, `nativeAds` espera `prepareInterstitial` ou `prepareRewardVideoAd`, que baixam o
  anúncio pela rede, e só depois chama `show…`, sem conferir nada de novo. `init()` já deixa pronto o
  consentimento e a inicialização (`prepare()`), mas o download do anúncio continua acontecendo a
  cada vez. Essa espera não aparece em `docs/fase-9/plataforma.md` nem nos retornos.
- **Reprodução:** a ponte falsa demora para "carregar". Durante a espera, o teste chama
  `game().startWeekend()`:
  - entre temporadas: `maybeShowInterstitial` devolve `{ shown: true }`, e o anúncio "aparece" com
    `career.weekend !== null`;
  - proposta de patrocínio: o anúncio é visto até o fim (`earned`), e a entrega falha com "Não há
    proposta de patrocínio a mais para receber agora." Quem assistiu fica sem a recompensa;
  - ficha de revisão: o motor (`momentRetryTokenAvailability`) não exige estar entre etapas, então a
    ficha é entregue. Nada se perde, mas o anúncio também aparece com o fim de semana aberto.
- **Peso:** o problema só existe com o plugin de verdade, e só se o jogador agir nos segundos do
  carregamento. Mesmo assim ele quebra a trava de "nenhum anúncio com o fim de semana aberto". Ele
  também cai na proibição do Google (política de Famílias) de anúncio de tela cheia no começo de uma
  etapa (issue #32, item b). E a recompensa se perde depois de o anúncio ser visto.
- **Correção:**
  1. Dar a `showRewarded` e `showInterstitial`, em `AdsBridge`, um parâmetro
     `stillAllowed: () => boolean`. `nativeAds` o chama depois de `prepare…` e antes de `show…`;
     `sandboxAds` o chama antes de abrir a tela. Se ele responder falso, o anúncio é descartado sem
     ser mostrado (`unavailable`, ou um resultado novo, `cancelled`).
  2. Na store, `stillAllowed` confere de novo `canShowAd(kind, adContext())`. Na recompensa, confere
     também `rewardedOfferOf(...)` e se `game().career?.id` ainda é o mesmo. No anúncio entre
     temporadas, confere se carreira e temporada ainda são as da marca.
  3. Opcional: enquanto `busy.kind === 'ad'`, mostrar "Carregando anúncio…" com "Cancelar", ou
     desligar o passo que faz a carreira andar.
  4. Teste com um `NativeAdsApi` falso cujo `prepareInterstitial` e `prepareRewardVideoAd` esperam
     uma promessa: abrir o fim de semana durante a espera e conferir que `showInterstitial` e
     `showRewardVideoAd` nunca são chamados e que nada se perde.

## anuncios-2: confirmado

- No código, "Denunciar anúncio" só existe em `TestAdDialog.tsx` (e na demo do catálogo). Em
  Ajustes > Privacidade e anúncios, o `AdConsentCard` só mostra o contador, e a aba "Contato e
  denúncia" só traz o texto de `reportChannel` e o e-mail. Nenhuma das duas tem o botão.
- Isso já não bate com os textos **no build de teste**: "na tela do anúncio **ou em Ajustes >
  Privacidade e anúncios**" (política, linha 328; termos, §13.3). No build de verdade (plugin), não
  há botão em lugar nenhum. Mesmo assim, `reportChannel` ("Num anúncio, use também o botão…"), o
  resumo de `legal.ts`, a política (linhas 92 e 454), os termos (§22 e o resumo) e `pendencias.md`
  §2.6 ("o jogo tem") prometem o botão. Só `formularios-das-lojas.md` (linha 298) deixa
  `[PREENCHER: onde a opção fica no build final]`. Ou seja, o dono sabe que o lugar não está
  decidido, mas os outros textos afirmam que o botão existe. A issue registra que a fase decidiu manter
  o botão próprio (a Apple o exige).
- **Correção:**
  1. Pôr "Denunciar anúncio" no `AdConsentCard` ou na aba "Contato e denúncia", com o mesmo
     comportamento do anúncio de teste: chama `reportAd` e mostra o contato.
  2. Atenção a um detalhe da sugestão do revisor: `adLog` não guarda o último anúncio. Guarda só
     `lastInterstitial` (carreira e temporada) e as denúncias. Para `reportAd(format)` saber o
     formato, a store tem de anotar o formato do último anúncio mostrado, ou a tela pergunta "entre
     temporadas" ou "com recompensa".
  3. Depois, alinhar política (linhas 92, 328, 454), termos (§13.3, §22, resumo), `reportChannel`, o
     resumo de `legal.ts` e `pendencias.md` §2.6 ao que o build de verdade oferece.

## anuncios-3: confirmado (texto)

- Com `premium` ou `shop` ligados, `init()` roda a cada abertura do jogo (gameStore.ts, linha 668).
  Ele chama `refreshProducts`, que usa `getProducts` (uma consulta de preços à loja, pela rede), e
  `syncRefunds`, que usa `getUnfinishedTransactions` sempre e, no iPhone, `getPurchases` também.
  `listenForReturn` chama `syncRefunds` a cada volta ao jogo. Nada disso depende de haver compra. No
  Android, `refunded` só consulta com item permanente ativo, mas `recovered` consulta sempre.
- A política (linha 108) diz "Você abre a Loja…" e "…se você já comprou algo". O formulário (linha 64)
  diz "Quando o jogador compra, restaura ou a loja informa um estorno". Os dois estão errados: os
  preços são consultados a cada abertura, e os estornos e as compras pendentes, a cada abertura e a
  cada volta, para todo aparelho. O aviso geral do rascunho ("confira cada frase") não aponta este
  erro.
- Detalhe: o texto de `legal.ts` (linha 60) acerta a consulta dos estornos, mas também não fala da
  consulta de preços na abertura.
- **Correção:** corrigir o texto, e não o comportamento. A consulta na abertura é necessária para
  desfazer estornos (regra 4) e entregar compras aprovadas depois, inclusive em aparelho sem nenhuma
  compra anotada (pagamento pendente, aparelho novo). Sugestão para a política, o formulário e
  `dataLeaving`: "Ao abrir o jogo e ao voltar para ele, o jogo pergunta à loja os preços e se alguma
  compra foi concluída ou estornada." Limitar `getProducts` à abertura da Loja é opcional.

## anuncios-4: confirmado (baixa); a parte do `importJson` é refutada

- **Reprodução:** a mesma carreira foi jogada até as temporadas 3 e 4 (mesmo id). A da temporada 4 foi
  gravada em `slot1`, e a da 3 ficou aberta. Com a assinatura copiada literalmente de `AdHost.tsx` e
  um cartão falso, `loadSlot('slot1')` pediu o cartão `interstitial` uma vez. Na tela Saves,
  "Carregar" chama `loadSlot` com a carreira aberta (`SavesScreen.tsx`, linha 144), sem passar por
  `exitToMenu`.
- **Refutado no `importJson`:** ele grava o aviso "Carreira importada com sucesso.", e a assinatura
  sai quando há aviso. O teste confirmou: nenhum cartão.
- **Peso:** aparece o cartão de consentimento, não um anúncio. Só acontece com o consentimento ainda
  sem resposta, por exemplo quando o jogador fechou o cartão sem responder na virada de verdade.
- **Correção:** a pergunta deve sair da virada de verdade. A store não pode importar `askAdConsent`,
  que mora em `src/ui`. Então `maybeShowInterstitial`, chamado por `afterSeasonStart`, publica um
  sinal na store da loja quando o motivo é `no-consent` e `interstitialWaitsForConsent` vale (por
  exemplo, um contador `consentPrompt`). O `AdHost` assina esse sinal em vez de comparar temporadas.
  Outra saída: um marcador que `loadSlot` e `importJson` gravam e que a assinatura ignora.
