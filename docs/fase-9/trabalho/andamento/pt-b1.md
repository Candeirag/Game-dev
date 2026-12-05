# PT-B1: pacotes de dinheiro do jogo e estorno

## Pronto e testado

- `src/engine/shop/cashPacks.ts`: `cashPackAmount`, `cashPacksUsed`, `cashPackAvailability`,
  `applyCashPack`, `refundCashPacks`; exportado por `src/engine/index.ts`.
- `src/persistence/integrity.ts`: limite por save (conta pelo `cashPacksUsed` do motor) e veto de
  pacote em save de desafio.
- `tests/cashPacks.test.ts`: 33 testes passando (`npx vitest run tests/cashPacks.test.ts`).
- Também passam: `tests/save.test.ts`, `tests/fixtures.test.ts`, `tests/regression.test.ts` (sem golden
  novo), `tests/determinism.test.ts`, `tests/names.test.ts`, `tests/balance.test.ts`, o Biome nos quatro
  arquivos do pacote e o `npx tsc -b --noEmit`.
- Simulador `--seeds 50 --seasons 15`: idêntico a `docs/simulador/fase-8.txt`.

## Pela metade

- (nada)

## Falta

- Nada neste pacote. Para quem vem depois (fora do PT-B1):
  - a store (PT-D1) chama `applyCashPack` e `refundCashPacks`; o estorno não põe mensagem na caixa de
    entrada (só o lançamento "Estorno de compra" no extrato): se quiser aviso, é a store que mostra;
  - `ARCHITECTURE.md` e `CLAUDE.md` ainda não descrevem os pacotes de dinheiro (sem sorteio novo: a
    lista de nomes de sorteio não muda).
