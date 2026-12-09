# PT-A1b: configuração da loja e catálogo de visual (seção 15)

## Pronto e testado

- `src/data/shop.ts`: 15 itens de visual (4 capacetes, 3 macacões, 4 pinturas, o número à escolha,
  3 comemorações), 2 coleções (Maré e Brasa), os textos do premium (`PREMIUM_INFO`) e dos pacotes de
  dinheiro (`CASH_PACK_INFO`), `shopItem` e `shopCollection`.
- `src/config/store.ts`: `STORE_MODE` (`'sandbox'`), `PRODUCT_IDS`, `PRODUCTS` (21 produtos, preços de
  referência provisórios), `ProductGrant`, `storeProductId`, `productName`, `isProductId`,
  `AD_PRIVACY`, `AD_POLICY`, `AD_UNITS` (ids de demonstração do Google; os reais `[PREENCHER]`),
  `adUnits`, `GUARDIAN_RULES`, `LEADERBOARDS`, `SUPPORT`, `pendingStoreFields`, `isFilled`.
- `tests/storeConfig.test.ts`: 39 testes passando (trava da regra 1 no catálogo e o resto da seção 15).
- `tests/balance.test.ts`: as constantes de `src/data/shop.ts` registradas em `NOT_BALANCE`, com a
  explicação.
- `npx tsc -b --noEmit` e Biome limpos nos arquivos do pacote; `tests/balance`, `names`,
  `determinism`, `offline` e `featureFlags` passando.

- `npm run check:fast`: Biome (381 arquivos) e tipos limpos; 1432 testes passando, 1 pulado e 1 falha
  por tempo esgotado em `tests/broadcast.test.ts` (máquina carregada pelos outros pacotes; sozinho, passa).

## Pela metade

- (nada)

## Falta

- (nada neste pacote)
