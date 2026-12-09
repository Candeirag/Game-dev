# Verificação independente: compras, dinheiro do jogo e estorno

Achados conferidos: os cinco de `compras.md`. Base: `origin/fase-8-equilibrio...HEAD`, mais o que
estava sem commit. Só leitura: não editei o repositório, salvo este arquivo. Os testes pontuais ficam
no scratchpad, em `/tmp/claude-0/s/765227279595/scratchpad/revisao/verif/`, e rodam com
`npx vitest run --config /tmp/claude-0/s/765227279595/scratchpad/revisao/vitest.verif.config.mjs --silent=false`.

| Id | Veredito | Resumo |
| --- | --- | --- |
| compras-1 | confirmado | O estorno vira dívida, e a virada perdoa quase toda ela. Também acontece no fluxo real (temporada inteira na f3 paga com dinheiro estornado). |
| compras-2 | confirmado | O crédito guardado não mostra o valor antes de "Aplicar nesta carreira", e o valor depende da carreira e da categoria em que for aplicado. |
| compras-3 | confirmado | Reproduzido na store: uma leitura que falha uma vez, e a compra seguinte apaga o crédito não aplicado para sempre. |
| compras-4 | refutado | A folha da loja (Apple e Google) mostra o preço antes de cobrar, e o jogo não mostra preço errado. A correção sugerida travaria a compra pela sessão inteira. |
| compras-5 | confirmado (nit) | "Preço" aparece no mesmo cartão para o custo da vaga (dinheiro do jogo) e para o dinheiro de verdade, contra a convenção da própria loja. |

---

## compras-1: confirmado

**O que conferi**

- `refundCashPacks` (`src/engine/shop/cashPacks.ts`) lança `-pack.amount`, e o caixa pode ficar
  negativo. `startNextSeason` (`src/engine/career/offseason.ts:510`) chama
  `settleDebts(finance, …, max(next.seatCost[0] * 0,5, next.living * 2))`.
  `settleDebts` (`src/engine/economy/assets.ts:444`) perdoa tudo o que passar do teto e não sabe de
  onde a dívida veio. Não há guarda em outro lugar: nem na store, nem na integridade, nem nos testes.
  O teste `tests/cashPacks.test.ts:324` só confere juros e que a carreira segue. Ele não confere o
  perdão.
- O cenário do revisor (`perdao.test.ts`) se reproduz com os mesmos números. São +180.000
  creditados e -158.000 depois do estorno. A temporada fecha em -170.521, e a nova começa em
  -15.000. A reputação vai de 7 para 3, e R$ 155.521 são perdoados.
- **O fluxo real também falha**
  (`/tmp/claude-0/s/765227279595/scratchpad/revisao/verif/estorno-real.test.ts`). Parti do piloto
  da f4 de `tests/cashPacks.test.ts` (`juniorSixth`, que só esbarra no dinheiro).
  1. Ele compra os três pacotes (3,5 mi) e aceita uma vaga da f3 de 3,9 mi, que sem os pacotes não
     poderia aceitar.
  2. Corre 3 etapas, e os três pacotes são estornados. O caixa vai de +2,2 mi para -1,3 mi.
  3. A temporada fecha em -4,18 mi. Na virada, R$ 3.676.452 são perdoados, mais que os 3,5 mi
     estornados. O caixa fica em -500 mil, e a reputação cai 4 pontos.

  O jogador fez uma temporada inteira na f3 com o dinheiro estornado e não devolveu nada dele.
- A tabela de tetos do revisor confere (`ceil.test.ts`).
- O comentário de `CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT` (`src/config/balance.ts:1491`) parte do
  princípio de que o estorno vira "um empréstimo sem juros" a pagar. Com o perdão, nem empréstimo
  é. `pendencias.md` 2.13 ("dívida comum do jogo, com juros") e os termos, §11 ("tem juros e pode
  ser paga com o que o piloto ganhar"), não falam do perdão. O PT-B1 anotou "perdoado em parte" só
  no retorno dele, e isso não chegou ao dono.

**O que pesa a favor de baixar a gravidade, mas não refuta**

- Tudo está em modo de teste.
- No Android o estorno de pacote já consumido nem chega ao jogo. O dono já sabe disso
  (pendências, 1.1). Por isso o perdão só faz diferença no iPhone, onde o StoreKit 2 informa o
  estorno.
- Fechar o perdão esbarra na pergunta que já está com o advogado (2.13: o caixa negativo pode ser
  visto como punição a quem desiste, CDC arts. 49 e 51). Com juros de 14% ao ano
  (`ECONOMY.LOAN_INTEREST`), uma dívida de 66 mi na f2 que nunca é perdoada pesaria muito na
  carreira.

**Correção certa**

1. **Obrigatório, sem mudar o jogo.** Dizer o que o jogo faz em `pendencias.md` 2.13 e na §11 dos
   termos. Corrigir também o comentário de `REFUNDED_COUNTS_TOWARD_LIMIT`. Levar ao dono e ao
   advogado a decisão, com os números: o estorno vira dívida, e a virada perdoa o que passar de
   metade da vaga mais cara da próxima categoria, ao custo de 4 pontos de reputação. Na prática,
   isso é quase todo o valor estornado.
2. **Se o dono quiser fechar.** Na virada, o teto de `startNextSeason` recebe a soma de `amount` dos
   `career.shop.cashPacks` com `refunded: true`. A dívida que vem do estorno deixa de ser perdoada,
   e o resto da regra continua como está.
   - Não precisa de campo novo nem de versão nova do save. A soma tem limite: são no máximo 3
     pacotes por save.
   - Efeito colateral: um estorno feito com o caixa positivo também sobe o teto, então dívidas
     futuras de outra origem passam a ter menos perdão.
   - Para nunca haver perdão, mas também sem juros sobre essa parte, seria preciso um saldo de
     estorno separado, e aí entram versão nova e migração (regra 5).
   - Em qualquer opção, somar um teste em `tests/cashPacks.test.ts`: estorno grande, virada, e o
     caixa continua devendo o valor estornado. A vaga de aluguel tem de continuar aceitável e a
     carreira tem de continuar jogável. O simulador e o golden não mudam, porque o robô nunca compra.

---

## compras-2: confirmado

**O que conferi**

- `PendingCredits` (`src/ui/screens/ShopScreen.tsx:456`) mostra só
  `pendingCreditLine(packId, data)`, ou seja, "Patrocinador da família, comprado em …", e o botão.
- O valor (`offers.packs[…].amount`) já é calculado ali, mas só entra na mensagem depois do toque
  (`RESULT_TEXTS.cashCredited`).
- `applyCashCredit` (`src/store/shopStore.ts:735`) chama `creditCashPack`, e `applyCashPack` usa
  `cashPackAmount(career, packId)` da carreira aberta naquela hora.
- O crédito nasce de três jeitos:
  - compra pendente que a loja confirma depois (`deliverRecovered`, na abertura ou na volta ao
    aplicativo);
  - compra concluída com outra carreira aberta (`buy`, com a conferência de `careerId`);
  - aplicação que falhou.

  Nos três casos, a categoria e até a carreira podem não ser mais as da confirmação.
- `RESULT_TEXTS.cashPending` e `PURCHASE_TEXT.pending` não avisam que o valor muda.
  `tests/shopScreen.test.ts` não confere valor no crédito.
- Detalhe do texto do revisor: pelo menu não dá para comprar um pacote. Sem carreira, `PackCard`
  fica sem ação. Mas a compra pendente confirmada com o jogo no menu aparece sem valor, do mesmo
  jeito.

**Correção certa**

- Em `PendingCredits`, com carreira aberta, mostrar em cada crédito, antes do botão,
  `cashPackLine(formatMoney(valor))`. O valor sai de `offers.packs` para aquele `packId`.
- Sem carreira, mostrar `CASH_PACK_INFO[packId].description` e dizer que o valor sai da categoria
  da carreira em que o crédito entrar.
- Pôr a mesma frase em `RESULT_TEXTS.cashPending` e no texto de compra pendente.
- Opcional: gravar no registro do aparelho o valor e a carreira mostrados na confirmação, e avisar
  quando o valor de agora for diferente. Isso muda o formato de `compras-do-aparelho`, que tem
  versão própria (`version: 1`).
- Somar um teste em `tests/shopScreen.test.ts`: crédito pendente com carreira aberta mostra o valor
  antes do botão.

---

## compras-3: confirmado

**O que conferi**

- `loadEntitlements` (`src/persistence/entitlements.ts:113`) devolve `emptyEntitlements()` no
  `catch`. `parseEntitlements` também devolve vazio quando a raiz não confere.
- `ensureLoaded` (`src/store/shopStore.ts:520`) marca `loadedFrom = target` e não tenta de novo
  na sessão.
- `commit` (linha 540) grava o objeto inteiro com `setMany`. Não existe cópia de segurança, ao
  contrário dos saves.
- No aplicativo é pior. `capacitorFiles().read` (`src/platform/deviceFiles.ts:12`) engole qualquer
  erro e devolve `null`. Uma falha passageira do Filesystem vira "arquivo ausente", sem nem passar
  pelo `catch`.
- **Reproduzido** (`/tmp/claude-0/s/765227279595/scratchpad/revisao/verif/leitura-falha.test.ts`).
  1. O armazenamento tem um premium e um crédito de "patrocinador da família" não aplicado.
  2. A primeira leitura de `compras-do-aparelho` falha. Depois da abertura, a store fica com 0
     compras.
  3. O jogador compra um capacete, e o arquivo é regravado só com ele. "Restaurar compras" não traz
     o crédito de volta, porque a loja não devolve consumível. O crédito pago se perdeu para
     sempre, contra a regra 8.
- Correção ao texto do revisor: um estorno já acertado **não** é acertado de novo.
  `refundCashPacks` é idempotente pela marca `refunded` do próprio save. O que se perde com as
  marcas `careerId` é outra coisa. Um estorno que chegue depois de um pacote **já aplicado** não é
  mais reconhecido (`markRefunded` ignora id desconhecido) e nunca sai da carreira. Isso favorece o
  jogador, mas desfaz a regra 4.

**Correção certa**

- Antes de gravar, ler o arquivo de novo e mesclar as compras por `transactionId`. Valem a união
  das listas, o estado `refunded` sobre `active`, e `careerId` e `settled` já preenchidos sobre os
  vazios. Isso cobre o erro passageiro dos dois caminhos: o `catch` e o `null` do aplicativo.
- Para o arquivo estragado de fato, guardar uma cópia anterior (`compras-do-aparelho.anterior`) e
  usá-la na leitura quando a principal faltar ou não abrir, como `saveService` faz com os saves.
- `loadEntitlements` também passa a dizer se a leitura falhou. Com falha, `ensureLoaded` tenta de
  novo na próxima ação, em vez de dar a lista por lida.
- Somar um teste em `tests/entitlements.test.ts` ou `tests/shopStore.test.ts`, com um armazenamento
  que falha na primeira leitura: depois de uma compra, o crédito anterior continua guardado.

---

## compras-4: refutado

**Por quê**

- O botão "Comprar" segue ativo sem preço (`buyAction` só olha `check.status`). A confirmação
  (`PurchaseFlow`) abre com "Indisponível agora" no lugar do preço. Mas o cenário não dá errado.
- Na ponte de verdade, `purchase` chama `plugin.purchaseProduct` (`src/platform/purchases.ts:423`),
  e quem cobra é a folha do sistema. Ela mostra o nome e o preço da loja antes de o jogador
  confirmar, tanto na App Store quanto no Google Play. A loja não conclui a compra sem o jogador ver
  o preço.
- Sem rede, ou com o produto não aprovado, a compra simplesmente falha na loja.
- A exigência citada (o preço mostrado no jogo é o que a loja informa) continua cumprida. O jogo
  nunca mostra preço fixo ou diferente do da loja. Quando não tem o da loja, não mostra nenhum.
- A correção sugerida pioraria o caso real. `refreshProducts` só roda na abertura
  (`src/store/shopStore.ts:624`). Quem abre o jogo sem rede ficaria sem poder comprar a sessão
  inteira, mesmo depois de a rede voltar.

**Melhoria opcional (nit, não defeito)**

- Buscar os preços de novo ao abrir a Loja ou a confirmação quando faltarem.
- Se ainda faltarem, trocar "Indisponível agora" por uma frase que não pareça produto fora de venda,
  por exemplo "O preço aparece na tela da loja antes de pagar".

---

## compras-5: confirmado (nit)

**O que conferi**

- `seatShareText` (`src/data/shop.ts:261`) gera "Dinheiro do jogo: metade do preço / o preço /
  2 vezes o preço da vaga mais cara…". `NO_CAREER_TEXTS.body` (`src/ui/shop/shopTexts.ts:173`) diz
  "uma parte do preço das vagas".
- Os dois aparecem no mesmo cartão, ou na mesma aba, que a etiqueta "Preço" do `PriceTag`, que é
  dinheiro de verdade.
- O cabeçalho de `shopTexts.ts` fixa a convenção de que "preço" é o dinheiro de verdade, na
  etiqueta. O resto do jogo chama a vaga de "custo da vaga" ("A vaga custa…", "reduzir o custo da
  vaga").
- O texto diz "Dinheiro do jogo:" no começo, então a confusão é pequena. Mas é a mesma palavra para
  as duas moedas no mesmo cartão, que é o que a exigência (d) do Google pede para evitar.

**Correção certa**

- Trocar por "metade do custo", "o custo" e "2 vezes o custo da vaga mais cara…", e o texto sem
  carreira por "uma parte do custo das vagas…".
- Atualizar as três asserções de `tests/storeConfig.test.ts:321-324`, que hoje travam a palavra
  "preço".
