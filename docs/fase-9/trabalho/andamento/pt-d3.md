# PT-D3: a Loja e o visual dentro do jogo (seções 13 e 16)

Começado em 09/12. Portas dos e2e: `E2E_PORT=4327 E2E_DIST=dist-e2e-d3 E2E_LOJA_PORT=4328 E2E_LOJA_DIST=dist-e2e-d3-loja`.

## Pronto e testado

- (nada ainda)

## Pela metade

- Leitura do código (store, kit, plataforma, rotas, onde o piloto e o carro são desenhados).

## Falta

- `src/ui/screens/ShopScreen.tsx` (`/loja`, abas Dinastia, Visual, Investimento).
- Fluxo de compra (confirmação, PIN, folha de compra de teste na raiz), `feedback('purchase')`.
- Visual comprado no jogo (`playerLook()`).
- Entradas: menu principal e "Mais" (só com as flags).
- e2e: `e2e/loja/telas.spec.ts`, `e2e/loja/loja.spec.ts`, caso do build normal no projeto `jogo`.
