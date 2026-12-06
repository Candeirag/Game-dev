# PT-C2: pontes de plataforma (andamento)

## Pronto e testado
- (nada ainda)

## Pela metade
- Instalação dos plugins (`package.json`).

## Falta
- `src/platform/purchases.ts`, `ads.ts`, `ageSignal.ts`, ranking em `gameServices.ts`.
- `cap sync` e os arquivos nativos (manifest, `strings.xml`, `Info.plist`, `PrivacyInfo.xcprivacy`, `.storekit`, pbxproj).
- `tests/platformStore.test.ts`, `describe` novo em `tests/device.test.ts`, regex de `tests/offline.test.ts`.
- Textos "nada vem da rede" (`capacitor.config.ts`, `README.md`, `ASSETS.md`).
- `docs/fase-9/plataforma.md`.
- `npm run build` (plugins em pedaços sob demanda) e `npm run check:fast`.
