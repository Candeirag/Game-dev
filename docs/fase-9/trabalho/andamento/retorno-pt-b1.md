# Retorno do pacote PT-B1

PT-B1 (pacotes de dinheiro do jogo e estorno) está completo e testado. Não fiz commit. O ponto de salvamento do coordenador (`39c0a30`) já pegou o motor e a integridade; ainda estão fora do git o arquivo de teste e dois ajustes pequenos (lista abaixo).

## O que fiz

- **`src/engine/shop/cashPacks.ts`** com a API da seção 6, exportada por `src/engine/index.ts`:
  - `cashPackAmount`: parte da vaga mais cara da categoria (`CASH_PACKS.SEAT_SHARE`), com piso `MIN_AMOUNT`. A categoria é `career.categoryId`, que vale para o piloto e para o dirigente (coincide com `management.categoryId` de quem comanda equipe). Categoria sem vaga paga desce a escada por `categoryByTier(tier - 1)`.
  - `cashPacksUsed`: conta conforme `REFUNDED_COUNTS_TOWARD_LIMIT`.
  - `cashPackAvailability`: devolve `{ allowed, left, reason }`. Em desafio e no semanal, `left` é 0.
  - `applyCashPack`: lança por `post(..., 'store-investment', ...)` e registra em `career.shop.cashPacks`. É idempotente por `transactionId`, inclusive para compra já estornada e com o limite já atingido. Lança erro em português no limite e fora do modo carreira.
  - `refundCashPacks`: lança o valor negativo com o rótulo "Estorno de compra" e marca `refunded: true`. É idempotente, ignora ids desconhecidos e deixa o caixa ficar negativo.
- **`src/persistence/integrity.ts`**: recusa mais pacotes que `CASH_PACKS.MAX_PER_SAVE`, contando pelo `cashPacksUsed` do motor, e recusa pacote em save de desafio.
- **`tests/cashPacks.test.ts`**: 33 testes, cobrindo todos os da seção 6 e os dois critérios de aceite do dono.
  - "Limite de 3": a 4ª compra lança; o limite não reabre na temporada seguinte nem depois da sucessão; a estornada conta; a integridade recusa 4 pacotes (inclusive JSON editado com checksum refeito) e ids repetidos.
  - "Requisitos continuam valendo": `generateOffers`, `updateMarketInterest`, `reachableCategories` e `targetInterest` de todas as equipes saem iguais com e sem os três pacotes. Licença, idade, reputação e experiência continuam barrando, com o mesmo texto, mesmo com caixa de 500 milhões. Em `financeProjection` só `projected` muda, e muda exatamente o valor comprado.

O campo do modo de jogo no save é `career.gameMode`, não `career.mode` como está escrito na seção 6 da especificação e no enunciado. `career.mode` é piloto ou dirigente. Quem escrever a store precisa usar `gameMode`.

## Arquivos

- Criados: `src/engine/shop/cashPacks.ts`, `tests/cashPacks.test.ts`, `docs/fase-9/trabalho/andamento/pt-b1.md`.
- Alterados: `src/engine/index.ts` (uma linha de exportação), `src/persistence/integrity.ts` (dois imports e duas conferências no bloco da loja).
- Ainda fora do git: `tests/cashPacks.test.ts` (não rastreado), `src/engine/shop/cashPacks.ts` (uma linha reformatada pelo Biome) e `docs/fase-9/trabalho/andamento/pt-b1.md` (atualizado).
- Não precisei mexer em `src/config/balance.ts`: a tabela `CASH_PACKS` bastou.

## Testes rodados

- `npx vitest run tests/cashPacks.test.ts`: 33 de 33.
- `npx vitest run tests/cashPacks.test.ts tests/save.test.ts tests/balance.test.ts tests/determinism.test.ts tests/names.test.ts tests/fixtures.test.ts`: 280 passaram, 1 pulado, 1 falha em `tests/balance.test.ts`, por constantes de `src/data/shop.ts` (PT-A1b). Na suíte inteira, logo depois, o `balance` já passou.
- `tests/regression.test.ts`: passa, sem golden novo.
- `npx tsc -b --noEmit`: limpo.
- `npx biome check` nos quatro arquivos do pacote: limpo.
- Suíte inteira (`npx vitest run`): 1428 passaram, 1 pulado, 5 falharam; nenhuma falha é deste pacote.
  - `tests/sim.test.ts` (2 falhas): a saída `--json` ganhou `"origin": "humble"`. É do PT-B2.
  - `tests/storeConfig.test.ts` (1 falha, comemorações): é do PT-A1b.
  - `tests/broadcast.test.ts` e `tests/dynasty.test.ts` (1 falha cada): estouro do tempo de 5 s, com a máquina em carga 17 em 4 núcleos. Os dois arquivos passam inteiros (66 de 66) com `--testTimeout 60000`.
- Não rodei `npm run check:fast` inteiro, por causa das falhas dos outros pacotes em andamento.

## Simulador

`npm run sim -- --seeds 50 --seasons 15` saiu idêntico a `docs/simulador/fase-8.txt` (diff vazio). A rodada foi feita com o motor e a integridade já prontos; depois dela só houve a reformatação de uma linha. O redirecionamento pega 4 linhas de cabeçalho do npm no topo, então comparei a cópia sem elas:

- `(pasta temporária) sim-pt-b1.txt` (com o cabeçalho do npm)
- `(pasta temporária) sim-pt-b1.limpo.txt` (sem o cabeçalho; é a que bate com a referência)

## Decisões fora da especificação

1. **Id de transação**: `applyCashPack` recusa id vazio ou com espaço, `€`, `$` ou parênteses ("Compra sem identificação válida da loja."). Ao abrir, o save reescreve símbolos de moeda e plurais antigos em todo texto gravado; um id assim deixaria de bater com o da loja e creditaria duas vezes. Os formatos da Apple (número), do Google (`GPA.1234-…`) e `teste-000001` passam. A loja simulada do PT-C2 precisa gerar ids sem esses sinais.
2. **Integridade em desafio**: além do limite e dos ids únicos, recusa save de desafio ou semanal com pacote registrado. A especificação só pedia o veto no motor.
3. **Rótulo do pacote do meio**: segui a especificação e o extrato mostra "Investimento" para `investimento` e `investimento-grande`. O catálogo do PT-A1b (`CASH_PACK_INFO`) chama o do meio de "Investimento grande". Se quiser o extrato igual ao catálogo, é uma linha em `packLabel`.
4. **Pacote com corrida aberta**: `applyCashPack` não recusa com fim de semana em andamento, porque é só um lançamento e a especificação não pede. A regra de "só com carreira aberta" fica com a store.

## Pendências para os outros pacotes

- O estorno não põe mensagem na caixa de entrada; fica só o lançamento "Estorno de compra" no extrato. O aviso "Conta no vermelho" não dispara fora da etapa. Se o dono quiser aviso, a store (PT-D1) mostra ao aplicar `refundCashPacks`.
- Dívida criada por estorno segue as regras de sempre: juros no fechamento e, na virada, `settleDebts` pode perdoar o que passar do teto, ao custo de reputação. Um estorno grande pode ser perdoado em parte; não criei regra especial.
- `ARCHITECTURE.md` e `CLAUDE.md` não descrevem os pacotes de dinheiro. Não há sorteio novo, então a lista de nomes de sorteio não muda.
- As frases de recusa do motor citam "pacotes de dinheiro". Elas só devem aparecer na Loja; um teste estático de "o pacote fica quieto" que varra `src/engine` precisa isentar `src/engine/shop/`.
