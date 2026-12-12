# PT-C2: pontes de plataforma (andamento)

## Pronto e testado
- Plugins instalados com versão fixa (`package.json`, lock): `@capgo/native-purchases@8.11.2`,
  `@capacitor-community/admob@8.5.1`, `@capawesome/capacitor-age-signals@0.5.2`.
- Pontes: `src/platform/storeBackend.ts`, `purchases.ts`, `ads.ts`, `ageSignal.ts`, ranking em
  `gameServices.ts`, `nativePlatform()` em `native.ts`, `AGE_SIGNAL` em `src/config/store.ts`.
- `tests/platformStore.test.ts` (56 testes); `capacitor.config.ts` (`autoFinishTransactions: false`).
- `npm run build` + `npx cap sync` (9 plugins nos dois sistemas; os 3 arquivos gerados conferidos).
- Nativo: `AndroidManifest.xml`, `strings.xml`, `Info.plist`, `PrivacyInfo.xcprivacy`,
  `LojaDeTeste.storekit` (gerado por `UPDATE_STOREKIT=1 npx vitest run tests/device.test.ts`) e as
  referências no `project.pbxproj`.
- `tests/device.test.ts`: `describe` novo (7 testes) lendo os arquivos nativos.
- `tests/offline.test.ts`: a regra dos plugins vale para as quatro famílias e para `import()`.
- Textos da rede em `README.md`, `ASSETS.md` e `capacitor.config.ts`.
- `docs/fase-9/plataforma.md`.
- Pedaços do build: os três plugins só aparecem em pedaços sob demanda (build de conferência fora
  do repositório); o `dist/` de hoje nem os contém, porque nenhuma tela usa as pontes ainda.

## Pela metade
- (nada)

## Falta
- Nada no código. `npm run check:fast` passou (58 arquivos, 1766 testes, 1 pulado).
- Não compilado: Android e iPhone (sem SDK nem Xcode nesta máquina). Lista do que conferir em
  `docs/fase-9/plataforma.md`.
