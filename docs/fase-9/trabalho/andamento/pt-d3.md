# PT-D3: a loja e o visual dentro do jogo

Portas dos e2e: `E2E_PORT=4327 E2E_DIST=dist-e2e-d3 E2E_LOJA_PORT=4328 E2E_LOJA_DIST=dist-e2e-d3-loja`.

## Pronto e testado

- Visual no jogo: capacete e pintura da loja na transmissão e no desenho do carro
  (`src/ui/race/liveries.ts`, `raceScene.ts`, `components/CarSprite.tsx`), número escolhido no lugar do
  número do jogo (`displayCarNumber`, `withChosenNumber` em `useCareerView`), gancho na raiz
  (`App.tsx`: `setPlayerShopLook(shopLookFor(...))`), `feedback('purchase')` (só som).
- Textos da loja (`src/ui/shop/shopTexts.ts`), fluxo de compra (`src/ui/shop/PurchaseFlow.tsx`), folha
  da loja simulada (`src/ui/shop/SandboxPurchaseSheet.tsx`), abas e rota por flag (`shopAccess.ts`):
  `tests/shopScreen.test.ts` (19 testes) passa, com a varredura do "pacote quieto".
- `src/ui/screens/ShopScreen.tsx` (Dinastia, Visual, Investimento), rotas `/loja` e `/menu/loja`, folha
  na raiz, entradas no menu principal e no "Mais"; piloto desenhado na tela do piloto
  (`src/ui/shop/PlayerFigure.tsx`) e no pódio do resultado (`PodiumLook`).
- e2e do projeto `loja`: `e2e/loja/loja.spec.ts` (7 testes) e o teste da Loja em
  `e2e/loja/telas.spec.ts` nos 4 formatos passam; prints conferidos (menu, três abas, confirmação,
  convite do PIN, PIN, folha de teste, compra concluída, investimento numa carreira, piloto, pódio).
- e2e do projeto `jogo`: "a Loja não existe no build de produção" (`e2e/telas.spec.ts`) passa; a rodada
  inteira de `e2e/telas.spec.ts` e `e2e/fluxo-principal.spec.ts` no `jogo` dá 116 de 116 (sem as flags,
  a tela do piloto, o resultado, o menu e o "Mais" não mudaram).
- Projeto `loja` inteiro (com os specs da PT-D4: anúncios, responsáveis, telas): 38 de 38.
- `npx tsc -b --noEmit` e Biome (repositório inteiro, 442 arquivos) limpos.
- `npm run check:fast`: lint e tipos passam; no Vitest, 1862 testes passam e 2 falham, os dois por causa
  de `src/data/legal.ts` (PT-D4), não da loja: `tests/balance.test.ts` (TERMS_SUMMARY tratado como
  número de equilíbrio fora da configuração) e `tests/storeConfig.test.ts` (`src/data` importando a
  configuração da loja).

## Pela metade

- Nada.

## Falta

- Nada da loja. O que ficou de fora vai no relatório (arte do momento marcante sem a pintura, torre
  sem número, macacão fora da transmissão vista de cima, pódio só com item da loja em uso).
