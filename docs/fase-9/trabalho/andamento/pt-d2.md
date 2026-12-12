# PT-D2: componentes novos do kit e o piloto desenhado (seção 13, primeira parte)

Sem telas e sem store. Os componentes recebem tudo por propriedades.

## Pronto e testado

- `src/ui/tokens.css`: token de camada `--layer-dialog` (60, acima de todas as barras e gavetas).
- `src/ui/kit/Dialog.tsx`: `Dialog` (modal, tela cheia, `dismissable`, `closable`, diálogos empilhados) e `dialogTabTarget`.
- `src/ui/kit/PinPad.tsx`: `PinPad`, `pinAfterKey`, `pinKeyFromKeyboard`.
- `src/ui/kit/Shop.tsx`: `PriceTag`, `ShopCard`, `SandboxBanner`.
- `src/ui/kit/PilotFigure.tsx`: `PilotFigure`, `LiveryPreview`, `CelebrationPreview`, `helmetPaint`, padrões `DEFAULT_*_PAINT`.
- `src/ui/kit/index.ts`: exporta tudo.
- Catálogo: cinco seções novas em `src/ui/dev/CatalogScreen.tsx`, com as demonstrações em `src/ui/dev/ShopKitDemos.tsx`.
- `tests/shopKit.test.ts` (27 testes passando).
- Conferência no navegador, no catálogo do servidor de desenvolvimento (roteiros na pasta temporária, fora do
  repositório): 81 conferências de comportamento (foco preso, Esc, toque fora, inerte, diálogos empilhados,
  teclado físico do PIN, 44/8 px, tela cheia; com e sem "reduzir movimento") e as medidas de
  `conferirTela` (`e2e/apoio.ts`) nas seções novas e nos quatro diálogos, nos quatro formatos: sem achados.
- Prints olhados em 844×390 e 390×844 (e 1180×820).
- `npx tsc -b --noEmit`, Biome e `npm run check:fast` (58 arquivos, 1766 testes) passando.

## Pela metade

- (nada)

## Falta

- (nada do pacote). Para as telas: o texto só para leitor de tela do `LockedCard` (`Secret.tsx`) ainda diz
  "ainda sem compra"; quem ligar a compra do premium no nascimento troca.
