# Revisão da Fase 9: compras, dinheiro do jogo e estorno

Área: compras, dinheiro do jogo e estorno (regras 1, 4, 6, 7, 8 e as regras dos pacotes de dinheiro).
Base: `origin/fase-8-equilibrio...HEAD`, mais o que estava sem commit. Só leitura: rodei testes
pontuais e scripts de conferência no scratchpad, sem editar o repositório.

Testes pontuais rodados (todos passaram, 153 testes): `tests/cashPacks.test.ts`,
`tests/shopStore.test.ts`, `tests/shopScreen.test.ts`, `tests/storeConfig.test.ts`,
`tests/entitlements.test.ts`.

Achados, do mais grave para o menos grave.

---

## compras-1 (alta): o estorno de pacote vira dívida, e a virada de temporada perdoa quase toda ela

- **Arquivos:** `src/engine/career/offseason.ts:510` (teto e `settleDebts`) e
  `src/engine/shop/cashPacks.ts:112` (`refundCashPacks` lança `-pack.amount`).
- **Regra:** regra 4 (o estorno retira o dinheiro) e a regra dos pacotes que quer evitar o ciclo
  "comprar, gastar, estornar" (por isso o estorno continua contando no limite de 3).
- **O que está errado:** o estorno lança o valor negativo no extrato, e o caixa pode ficar negativo.
  Na virada, `settleDebts` vende os bens e perdoa tudo o que passar do teto
  `max(seatCost[0] * 0,5, living * 2)` da próxima categoria, por só 4 pontos de reputação. Esse teto
  é muito menor que o valor dos pacotes, então quase todo o dinheiro estornado nunca sai da carreira.
  O retorno do PT-B1 diz que "um estorno grande pode ser perdoado em parte". Na prática passa de 86%,
  e no topo chega a 99%. Já `docs/fase-9/pendencias.md` (2.13) diz ao dono que o estorno "vira dívida
  comum do jogo, com juros", sem falar do perdão. `docs/legal/termos-de-uso.md` (§11) também não fala.
- **Cenário conferido** (`/tmp/claude-0/s/765227279595/scratchpad/revisao/perdao.test.ts`):
  1. `newCareer` com semente 42, no kart regional. O jogador compra 3 "patrocinador da família"
     (+180.000) e gasta o dinheiro na carreira.
  2. Os 3 são estornados. O caixa vai a -158.000 e fecha a temporada em -170.521. Sem compra, o
     controle fecha em +21.280.
  3. Na virada (`startNextSeason`), o caixa fica em -15.000 e a reputação vai de 7 para 3. A notícia
     diz: "Acordo com credores: R$ 155.521 da sua dívida foram perdoados, ao custo de 4 pontos de
     reputação."
- **Quanto pode ser perdoado:** teto contra 3 pacotes "patrocinador da família"
  (`/tmp/claude-0/s/765227279595/scratchpad/revisao/ceil.test.ts`).

  | Categoria | Teto | 3 × patrocinador | Perdoável |
  | --- | --- | --- | --- |
  | kart regional | 15 mil | 180 mil | 165 mil |
  | kart nacional | 50 mil | 600 mil | 550 mil |
  | kart internacional | 240 mil | 2,88 mi | 2,64 mi |
  | f4 | 500 mil | 6 mi | 5,5 mi |
  | f3 | 2,25 mi | 27 mi | 24,75 mi |
  | f2 | 6 mi | 72 mi | 66 mi |
  | f1 (vaga de referência da f2) | 700 mil | 72 mi | cerca de 71,3 mi |

  O jogador compra, gasta numa vaga que não teria como pagar e pede o reembolso. Fica com a vaga e
  perde só 4 pontos de reputação. O limite de 3 por save não impede nada, porque o ganho acontece
  logo na primeira rodada.
- **Correção sugerida:** o perdão de `settleDebts` não pode alcançar a dívida que veio de estorno.
  Por exemplo:
  - somar ao teto da virada o valor estornado que ainda falta pagar, calculado pelos
    `shop.cashPacks` com status `refunded` ou guardado num campo próprio;
  - ou acertar a dívida de estorno fora de `settleDebts`, cobrada aos poucos e sem perdão.

  Mais um teste em `tests/cashPacks.test.ts`: estorno grande, virada, e o caixa continua devendo o
  valor estornado. A frase de `pendencias.md` (2.13) e a dos termos (§11) têm de dizer o que o jogo
  faz. Se o perdão for proposital, a pergunta ao advogado e ao dono tem de mostrar esses números.

---

## compras-2 (média): o crédito guardado não mostra quanto vale antes de aplicar, e o valor muda com a carreira

- **Arquivos:** `src/ui/screens/ShopScreen.tsx:485` (`PendingCredits`: só nome e data) e
  `src/store/shopStore.ts` (`applyCashCredit`, valor calculado na hora da aplicação).
- **Regra:** regra 1 ("mostra antes exatamente o que entrega").
- **O que está errado:** o crédito pendente guarda só `packId`, o que vale como "metade, uma vez ou
  duas vezes a vaga mais cara da categoria em que a carreira está". A linha da lista mostra
  "Patrocinador da família, comprado em …" e o botão "Aplicar nesta carreira". O valor só aparece
  depois, em `RESULT_TEXTS.cashCredited`, quando já entrou.
- **Cenário:** o jogador está na f2 e compra o patrocinador da família. A confirmação mostra o valor
  nesta carreira, 24 milhões. A compra fica pendente, por aprovação do responsável ou por pagamento
  que demora, então vira crédito. Dias depois, com outra carreira aberta no kart, o jogador toca em
  "Aplicar nesta carreira". Entram 60 mil, e o valor só aparece depois do toque. O mesmo acontece
  com a compra feita fora de uma carreira, que nunca mostra valor algum antes de aplicar.
- **Correção sugerida:** em cada crédito, antes do botão, mostrar
  `cashPackLine(valor nesta carreira)` com o valor que `cashPackOffers(career)` já calcula na tela.
  Se o valor mudou desde a compra, avisar. Opcional: gravar no registro do aparelho o valor e a
  carreira mostrados na compra.

---

## compras-3 (média): uma falha de leitura das compras do aparelho vira lista vazia, e a próxima gravação apaga os créditos

- **Arquivos:** `src/persistence/entitlements.ts:113-119` (`loadEntitlements`: `catch` devolve
  vazio; `parseEntitlements` também devolve vazio quando a raiz não confere) e
  `src/store/shopStore.ts:540` (`commit` grava o objeto inteiro por cima).
- **Regra:** regra 8 (crédito comprado e ainda não aplicado não expira).
- **O que está errado:** `loadEntitlements` não distingue "não há arquivo" de "não consegui ler".
  Os dois viram `emptyEntitlements()`. A store passa a trabalhar com a lista vazia, e o primeiro
  `commit` grava essa lista por cima do arquivo real. Commits possíveis: uma compra, a entrega de uma
  compra recuperada, a marca de um estorno ou a nota do desafio semanal.
- **Cenário:** a leitura do arquivo falha uma vez (erro passageiro do armazenamento nativo, ou
  conteúdo truncado que `deviceStorage` devolve como ilegível). O jogador faz uma compra qualquer, e
  o arquivo é regravado só com ela. Somem:
  - o crédito de pacote pago e ainda não aplicado. A loja não devolve consumível em "Restaurar
    compras", então ele não volta;
  - as marcas `careerId` e `settled` dos estornos. Por isso um estorno já acertado pode ser
    acertado de novo, ou um pendente pode nunca ser acertado.

  Premium e visual voltam com "Restaurar compras". O pacote de dinheiro, não.
- **Correção sugerida:**
  - fazer `loadEntitlements` dizer se a leitura falhou;
  - depois de uma falha, não gravar por cima: tentar ler de novo antes do `commit` e mesclar por
    `transactionId`, ou guardar uma cópia do arquivo anterior, como `saveService` faz com os saves;
  - teste com um armazenamento que falha na primeira leitura.

---

## compras-4 (baixa): o botão Comprar continua ativo quando a loja não informou o preço

- **Arquivos:** `src/ui/screens/ShopScreen.tsx:89-90` (`buyAction`: só `check.status === 'blocked'`
  desliga o botão) e a confirmação em `src/ui/shop/PurchaseFlow.tsx`.
- **Regra:** a exigência do Google Play conferida na issue #32 (o preço mostrado no jogo é o que a
  loja informa).
- **Cenário:** na ponte de verdade, `products` volta vazio, por falta de rede ou por produto ainda não
  aprovado. `PriceTag` mostra "Indisponível agora", mas o cartão continua com "Comprar" ativo, e a
  confirmação abre sem preço. Se a loja responder na compra, o jogador confirma sem ter visto o
  preço no jogo.
- **Correção sugerida:** desligar a compra (e não abrir a confirmação) quando o preço do produto for
  `null`, com a nota "Preço indisponível agora". Mais um teste em `tests/shopScreen.test.ts`.

---

## compras-5 (baixa): a descrição do pacote chama de "preço" o dinheiro do jogo

- **Arquivo:** `src/data/shop.ts:260-266` (`"metade do preço"`, `"o preço"`, `"2 vezes o preço"` da
  vaga), ao lado da etiqueta "Preço" do kit (`PriceTag`), que é dinheiro de verdade.
- **Regra:** a exigência do Google Play conferida na issue #32 (dinheiro de verdade bem separado do
  dinheiro do jogo; a carreira usa "R$" para os dois).
- **Cenário:** o cartão do pacote diz "Dinheiro do jogo: metade do preço da vaga mais cara da
  categoria…" e, logo abaixo, "Preço R$ 19,90". A mesma palavra aparece para as duas moedas no
  mesmo cartão.
- **Correção sugerida:** trocar por "metade do custo da vaga" (ou "do valor da vaga") e deixar
  "preço" só para o dinheiro de verdade.

---

## Conferido e sem defeito

- Pacote idempotente pelo `transactionId`. A integridade do save confere ids únicos, o limite e a
  ausência de pacote em desafio.
- Pacote comprado com a corrida aberta não se perde (`completeWeekend` usa a carreira atual), e o
  contexto da corrida não lê o caixa.
- Ids do Android consistentes (purchaseToken em todos os caminhos). Consumível estornado no iPhone
  aparece em `Transaction.all`.
- Imposto e sucessão preservam o pacote, e a sucessão usa o caixa atual.
- Coleções entregam o que dizem. A revisão de lance nunca sai do premium. Não há texto de renúncia a
  reembolso.
- Não há preço nem id de produto soltos fora de `src/config/store.ts` (só as demonstrações do
  catálogo de desenvolvimento).
- Nenhuma tela de aperto cita a loja ou os pacotes.
