# PT-B1: pacotes de dinheiro do jogo e estorno

## Pronto e testado

- (nada ainda testado)

## Pela metade

- `src/engine/shop/cashPacks.ts`: escrito (valor, limite, crédito, estorno), exportado por
  `src/engine/index.ts`; falta testar.
- `src/persistence/integrity.ts`: limite por save e veto em desafio escritos; falta testar.

## Falta

- `tests/cashPacks.test.ts` (todos os testes da seção 6 da especificação).
- Rodar `tests/save.test.ts`, `tests/fixtures.test.ts`, `tests/regression.test.ts`, `tests/balance.test.ts`,
  `tests/determinism.test.ts`, o Biome nos arquivos do pacote e o simulador (diff com `docs/simulador/fase-8.txt`).
