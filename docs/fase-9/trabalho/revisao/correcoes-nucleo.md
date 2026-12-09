# Correções do núcleo (tudo o que não é tela)

Registro das correções da revisão da Fase 9, na parte do núcleo: `src/engine`, `src/domain`,
`src/config`, `src/data`, `src/persistence`, `src/platform`, `src/store`, `sim`, `tests`, arquivos
nativos e documentos. Cada item diz o id do achado, o que mudou e o teste. Se este arquivo existir
quando outro agente começar, a correção foi interrompida: confira cada item contra o código e
continue dos que faltam.

## Andamento

| Id | Situação |
| --- | --- |
| compras-5 | corrigido |
| interface-1 | corrigido |
| interface-5 | corrigido |
| anuncios-3 | corrigido |
| K5 | corrigido (falta a linha da tela) |
| K7 | corrigido |
| K6 | testado (não havia defeito) |
| anuncios-1 | corrigido (aviso de carregamento fica para a tela) |
| compras-3 | pela metade (ver nota do coordenador) |
| codigo-1 | a fazer |
| compras-1 | a fazer |

## Itens

### compras-5: "preço" da vaga no cartão do pacote (corrigido)

- `src/data/shop.ts` (`seatShareText`): "metade do custo", "o custo" e "2 vezes o custo da vaga mais
  cara…". "Preço" fica só para o dinheiro de verdade (a etiqueta da loja no mesmo cartão).
- `docs/legal/termos-de-uso.md` (§ dos pacotes): a mesma troca na tabela e na frase de cima.
- Teste: `tests/storeConfig.test.ts` ("o texto dos pacotes de dinheiro sai da tabela de equilíbrio")
  passa a exigir "custo" e a recusar "preço" na descrição de cada pacote.
- Para a parte das telas: `NO_CAREER_TEXTS.body` (`src/ui/shop/shopTexts.ts:173`) ainda diz "uma parte
  do preço das vagas"; trocar por "uma parte do custo das vagas".

### interface-1: comemorações prometiam animação numa tela que não existe (corrigido)

- `src/data/shop.ts`: as três descrições dizem o que aparece de fato ("… ao lado do piloto, no
  resultado da corrida, quando você sobe ao pódio."). Ids, nomes e preços iguais. O comentário de
  `SHOP_CELEBRATION_EFFECTS` diz que é um desenho parado no `PodiumLook`.
- Teste novo em `tests/shopKit.test.ts`: a descrição de cada comemoração não casa com
  `/tela de comemoração|caindo|subindo|tremulando|anima/` e cita "pódio" e "resultado da corrida". O
  comentário do teste do SVG parado também deixou de citar a tela de comemoração.
- Para a parte das telas: o comentário de `src/ui/kit/PilotFigure.tsx:7` ainda fala em "tela de
  comemoração" (só comentário).

### interface-5: "recuperar antes de uma lesão" no consentimento (corrigido)

- `src/data/legal.ts` (`AD_CONSENT_TEXT.without`): "recuperar mais rápido de uma lesão".
- Teste: `tests/privacyGuardian.test.ts` ("o consentimento não promete prêmio…") recusa "antes de uma
  lesão" e exige o termo novo.

### anuncios-3: os documentos diziam que a loja só é consultada depois de uma compra (corrigido)

O comportamento ficou (a consulta na abertura e na volta é o que desfaz estornos e entrega compra
aprovada depois); o texto passou a dizer a verdade.

- `docs/legal/politica-de-privacidade.md` (§4, linha da loja): consulta na abertura (preços e compras)
  e a cada volta ao jogo (compras), mesmo sem compra; a finalidade ganhou "entregar uma compra
  aprovada depois".
- `docs/legal/formularios-das-lojas.md` (tabela do que sai do aparelho): o "Quando" das compras diz o
  mesmo, em todo aparelho, com ou sem compra.
- `src/data/legal.ts` (`dataLeaving`, "Compras"): "Ao abrir o jogo, ele pergunta à loja os preços. Ao
  abrir e toda vez que você volta para ele, pergunta se alguma compra foi concluída ou estornada, mesmo
  que nada tenha sido comprado."
- Teste novo em `tests/privacyGuardian.test.ts` ("o que sai do aparelho diz quando a loja é
  consultada…").

### K5: as recompensas do premium sem anúncio pediam a flag `ads` (corrigido na store)

- `src/store/shopStore.ts`:
  - `watchRewarded`: sem a flag `ads`, só segue quem tem a flag `premium` e uma recompensa que o
    premium recebe sem anúncio; depois de ler as compras, confere o direito (`hasPremium`). Sem o
    direito, ou na revisão de lance, volta `flag-off` como antes. O build normal (nenhuma flag) não lê
    nada.
  - `rewardedViewOf`: `visible` = há oferta E (sem anúncio OU (flag `ads` E (pode mostrar OU falta o
    aceite))). A revisão de lance continua sumindo sem a flag `ads`.
  - Comentários do cabeçalho e de `RewardedView.visible` atualizados.
- `src/config/balance.ts` (comentário de `PREMIUM_WITHOUT_AD`) e `ARCHITECTURE.md` (bullet da store)
  dizem que essas duas valem com a flag `premium`, mesmo sem a `ads`.
- Testes novos em `tests/shopStore.test.ts` ("recompensas que o premium recebe sem anúncio"): com
  `premium` + `shop` e o premium comprado, a proposta a mais e a etapa a menos de lesão saem com
  `withAd: false`, sem abrir anúncio e sem chamar a ponte de anúncios; a revisão de lance fica
  `flag-off`; só a flag, sem o direito, não dá nada; com o fim de semana aberto, nada sai.
- Para a parte das telas (sem isso a promessa ainda não aparece na interface):
  `BetweenRoundsRewards` e `RecoveryReward` (`src/ui/rewards/RewardCards.tsx:40` e `:127`) só
  aparecem com `monetizationUi().ads`. Precisam aparecer com `ads || premium` (o cartão da ficha de
  revisão já some sozinho, porque `useRewarded('momentRetry').visible` é falso sem a flag `ads`;
  `HeldTokenLine` e `MomentRetryOffer` continuam só com `ads`).

### K7: o painel de teste gravava os responsáveis direto (corrigido)

- `src/persistence/guardian.ts`: `resetAdConsent(state)` (pura; volta a "sem resposta", mesmo objeto
  se já estava assim).
- `src/store/shopStore.ts`: ação `sandboxResetAdConsent()`, só com a loja simulada
  (`isSandboxStore()`), pelo `putGuardian` de sempre (grava a anotação e atualiza a store).
- `src/ui/screens/settings/SandboxPanel.tsx`: usa a ação no lugar de `writeGuardian` +
  `useShopStore.setState` (troca obrigatória da tarefa K7; nada mais mudou na tela).
- Testes: `tests/guardian.test.ts` ("zerar a resposta (só o painel de teste)…") e
  `tests/shopStore.test.ts` ("o painel de teste zera o consentimento pela store…": volta a
  `no-consent`, fica gravado, o botão pede o cartão de novo, e o painel não grava os responsáveis
  por conta própria).

### K6: o gancho do anúncio entre temporadas só tinha teste em `startNextSeason` (testado; não havia defeito)

- Os três caminhos chamam `afterSeasonStart` e pedem o anúncio. Não foi preciso mudar código.
- Teste novo em `tests/shopStore.test.ts` ("as outras viradas também chamam o anúncio…"), com as
  fixtures v13: `startExecutiveSeason({ kind: 'continue' })` em `dirigente-fechamento-com-patrimonio`,
  `foundTeam('f4', …)` em `fechamento-com-ano-de-transicao` e `resolveSuccession('relative-driver',
  'driver')` em `sucessao-pendente` pedem uma vez (`season-start`) e passam a temporada; o herdeiro
  dirigente (`resolveSuccession('relative-adult', 'executive')`) fica no mesmo ano e não pede nada.
  `beginTransition` é no meio do ano (sem virada) e por isso não chama, como deve.

### anuncios-1: a política era conferida antes de carregar e não antes de mostrar (corrigido)

- `src/platform/ads.ts`: `AdsBridge.showRewarded(stillAllowed)` e `showInterstitial(stillAllowed)`
  (parâmetro obrigatório, tipo `StillAllowed`). O plugin (`nativeAds`) confere antes de baixar e de
  novo depois de baixar, logo antes de mostrar; o anúncio de teste (`sandboxAds`), antes de abrir a
  tela. Falso: resultado novo `cancelled`, e nada aparece. `lazyNativeAds` repassa o parâmetro.
- `src/store/shopStore.ts`:
  - `watchRewarded`: `stillAllowed` = a política ainda deixa (`canShowAd` com o contexto de agora), a
    carreira é a mesma e a recompensa é a mesma que o botão mostrou (`sameOffer`, nova, exportada).
    `cancelled` vira `blocked` com o motivo de agora (por exemplo `weekend-open`, `no-consent`) ou,
    se a política ainda deixa, `unavailable` com "A recompensa mudou enquanto o anúncio carregava…".
  - `maybeShowInterstitial`: `stillAllowed` = a política ainda deixa e a carreira e a temporada são as
    da marca. `cancelled` não grava a marca do anúncio (a próxima virada pode ter o seu) e volta o
    motivo de agora.
  - `offerNow(kind)` (interna) junta a leitura da prévia; `rewardedView` passou a usá-la.
- `ARCHITECTURE.md` (regra "Nenhum anúncio com o fim de semana aberto"): a conferência dupla.
- Testes:
  - `tests/platformStore.test.ts`: "confere de novo logo antes de mostrar…" (o plugin baixa e não
    mostra; sem lugar antes de pedir, nem baixa) e "a tela de teste também confere antes de abrir…".
    As chamadas antigas passam `always` (nada mudou desde o pedido).
  - `tests/shopStore.test.ts`: "o anúncio que ainda carrega quando o fim de semana abre é
    descartado…", com um plugin falso cujo download espera: abrir o fim de semana durante o download
    do anúncio entre temporadas e do anúncio com recompensa, e retirar o consentimento durante o
    download, nunca chamam `show…`, não gravam a marca nem a recompensa; sem mudança no meio, o
    anúncio aparece e a recompensa sai.
- Para a parte das telas (opcional no achado): enquanto `shopStore.busy.kind === 'ad'`, mostrar
  "Carregando anúncio…" com Cancelar, ou desligar o passo que faz a carreira andar. Não é preciso para
  a regra (a store já descarta), só evita o pedido perdido.

## Nota do coordenador (retomada às 20:30 UTC)

O agente anterior foi cortado pelo limite de uso no meio de compras-3. No disco já estão, em
`src/persistence/entitlements.ts`: `ENTITLEMENTS_BACKUP_KEY` (`compras-do-aparelho.anterior`),
`readDeviceEntitlements` (lê a principal e a anterior e mescla), `mergeEntitlements` e
`saveEntitlements(..., { backup })`. Confira se a `shopStore` já usa isso (ler de novo e mesclar
antes de gravar; tentar de novo quando a leitura falhou) e se há teste com um armazenamento que
falha na primeira leitura. A árvore compila (`npx tsc -b --noEmit` limpo) neste ponto.
