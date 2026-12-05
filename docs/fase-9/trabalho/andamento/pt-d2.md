# PT-D2: componentes novos do kit e o piloto desenhado (seção 13, primeira parte)

Sem telas e sem store. Os componentes recebem tudo por propriedades.

## Pronto e testado

- (nada ainda)

## Pela metade

- `src/ui/tokens.css`: token de camada `--layer-dialog`.
- `src/ui/kit/Dialog.tsx`: modal (em escrita).

## Falta

- `PinPad`, `PriceTag`, `ShopCard`, `SandboxBanner`, `PilotFigure` (com as prévias de pintura).
- Seções no catálogo (`src/ui/dev/CatalogScreen.tsx`).
- `tests/shopKit.test.ts`.
- Prints do catálogo em 844×390 e 390×844 e ajustes.
- `npx tsc -b --noEmit`, Biome nos arquivos do pacote e `npm run check:fast`.
