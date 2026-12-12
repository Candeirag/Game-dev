# Retorno do pacote PT-C2

PT-C2 (pontes de plataforma: compras, anúncios, sinal de idade, ranking e configuração nativa) está concluído no código e nos testes. Nenhum dos dois aplicativos foi compilado: não há Android SDK nem Xcode nesta máquina. Não fiz commit, stash, checkout nem reset.

## Verificação
- `npm run check:fast`: passou. Biome sem erro (1 aviso informativo em `src/ui/kit/Dialog.tsx`, que não é deste pacote), `tsc -b --noEmit` limpo, Vitest com 58 arquivos, 1766 testes passando e 1 pulado, em 92,7 s.
- `npx vitest run tests/platformStore.test.ts`: 56/56.
- `npx vitest run tests/device.test.ts`: 27/27 (7 novos).
- `npx vitest run tests/offline.test.ts`: passa com a regra alargada.
- `npm run build`: passa. O `dist/` de hoje não contém nenhum dos três plugins, porque nenhuma tela ou store importa as pontes ainda.
- **Pedaços sob demanda:** num build de conferência fora do repositório, com uma entrada que usa as três pontes, o registro dos plugins só aparece em três pedaços separados (`esm-*.js`), carregados por `import()`. O pedaço de entrada não contém nenhum.
- `npx cap sync`: passa, com 9 plugins nos dois sistemas e "All Capacitor plugins have a Package.swift file". Rodar de novo não altera as edições manuais.
- `npm run check` (Playwright) não foi rodado; o pedido era `check:fast`.

## O que foi feito
1. **Plugins com versão fixa:** `@capgo/native-purchases@8.11.2`, `@capacitor-community/admob@8.5.1` e `@capawesome/capacitor-age-signals@0.5.2`. O de sinal de idade passou nos três critérios (aceita Capacitor 8, tem `Package.swift`, `cap sync` passa), por isso ficou instalado. Nenhum plugin de ranking.
2. **Pontes em `src/platform`:**
   - `storeBackend.ts` decide quem atende: `sandbox`, `native` (`'live'` no aparelho) ou `none` (`'live'` no navegador).
   - `purchases.ts` traz a loja simulada, com recibos na chave própria `loja-de-teste`, ids por contador (`teste-000001`) e `StorageAdapter` por parâmetro. Traz também a ponte sobre o plugin.
   - `ads.ts` traz `adRequestOptions()` sem parâmetro de idade, o anúncio de teste e a ponte sobre o plugin. O pedido de rastreamento do iPhone está preparado e nunca é chamado com `AD_PRIVACY.REQUEST_TRACKING === false`.
   - `ageSignal.ts` lê o sinal de idade das lojas.
   - `gameServices.ts` ganhou os métodos opcionais de ranking.
   - Os plugins só entram por `import()` dentro de `src/platform`, só com `STORE_MODE === 'live'` e no aparelho.
3. **Nativo:**
   - `npx cap sync` atualizou os três arquivos gerados.
   - `AndroidManifest.xml`: `xmlns:tools`, permissão `BILLING`, meta-data `APPLICATION_ID` apontando para `@string/admob_app_id`, e `AD_ID` com `tools:node="remove"`.
   - `strings.xml`: id de demonstração do Google para Android.
   - `Info.plist`: `GADApplicationIdentifier` de demonstração e `SKAdNetworkItems` só com `cstr6suwn9.skadnetwork`. Sem `NSUserTrackingUsageDescription`.
   - `PrivacyInfo.xcprivacy`: sem rastreamento, UserDefaults CA92.1 e FileTimestamp C617.1. Está referenciado no `project.pbxproj` (referência, grupo App e Resources).
   - `LojaDeTeste.storekit`: os 21 produtos (18 não consumíveis, 3 consumíveis), com `appleId` e preço de referência. Está no grupo App, fora de Resources.
4. **Testes:** `tests/platformStore.test.ts` (novo), um `describe` novo em `tests/device.test.ts` e a regra de `tests/offline.test.ts` alargada para `@capacitor-community/`, `@capgo/` e `@capawesome/`, valendo também para `import()`.
5. **Textos e documento:** "nada vem da rede" atualizado em `capacitor.config.ts`, `README.md` e `ASSETS.md`; `docs/fase-9/plataforma.md` escrito.

## Arquivos
**Criados:**
- `src/platform/storeBackend.ts`
- `src/platform/purchases.ts`
- `src/platform/ads.ts`
- `src/platform/ageSignal.ts`
- `tests/platformStore.test.ts`
- `ios/App/App/PrivacyInfo.xcprivacy`
- `ios/App/App/LojaDeTeste.storekit`
- `docs/fase-9/plataforma.md`
- `docs/fase-9/trabalho/andamento/pt-c2.md`

**Alterados:**
- `package.json` e `package-lock.json` (já estão no ponto de salvamento `1c61884`)
- `src/platform/native.ts` (`NativePlatform`, `nativePlatform()`)
- `src/platform/gameServices.ts`
- `src/config/store.ts` (só a tabela `AGE_SIGNAL`)
- `capacitor.config.ts`
- `tests/device.test.ts`
- `tests/offline.test.ts`
- `README.md`
- `ASSETS.md`
- `android/app/src/main/AndroidManifest.xml`
- `android/app/src/main/res/values/strings.xml`
- `android/app/capacitor.build.gradle` (gerado)
- `android/capacitor.settings.gradle` (gerado)
- `ios/App/CapApp-SPM/Package.swift` (gerado)
- `ios/App/App/Info.plist`
- `ios/App/App.xcodeproj/project.pbxproj`

## O que o dono precisa conferir ao compilar
A lista completa está em `docs/fase-9/plataforma.md`.
1. O Android compila com Play Billing 9.1.0, Google Mobile Ads 25.4.x e Play Age Signals 0.0.6. A biblioteca do sinal de idade não pôde ser baixada para inspeção (dl.google.com bloqueado pelo proxy).
2. O manifesto final do Android sai sem `AD_ID` e com `BILLING`.
3. O aplicativo abre nos dois sistemas com os anúncios desligados. Sem o id de aplicativo de anúncios, a biblioteca do Google fecha o aplicativo na abertura.
4. O Xcode resolve os pacotes e aceita o `project.pbxproj` editado à mão.
5. `PrivacyInfo.xcprivacy` aparece em "Copy Bundle Resources".
6. `LojaDeTeste.storekit` abre no Xcode. O formato (versão 3.0) foi escrito de memória e não pôde ser validado; o arquivo precisa ser ligado ao esquema à mão.
7. A capacidade "In-App Purchase" está ligada no alvo App.

## Desvios da especificação
- **Linhas nativas fora da pesquisa da fase:** acrescentei `com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT=true` no manifesto e `GADDelayAppMeasurementInit` no `Info.plist`, para a biblioteca de anúncios só medir depois de inicializada. Vieram de conhecimento geral, não da pesquisa; estão sinalizadas no documento e são fáceis de retirar (cada uma tem uma conferência em `tests/device.test.ts`).
- **Plugin de sinal de idade instalado.** A especificação previa a ponte devolvendo `unavailable`. Ele só é chamado em `'live'` no aparelho.
- **`readAgeSignal(mode)`** aceita `'silent'` ou `'ask'`. No iPhone o modo silencioso nunca pergunta, então a tela Responsáveis precisa chamar `'ask'`.
- **`purchasesBridge(storage, …)`** recebe o armazenamento por parâmetro.
- **Interface de compras:** `refunded(known?)` ganhou parâmetro opcional (no Android, o reembolso de não consumível se detecta pela ausência); `recovered?()` é opcional, para compras concluídas fora do fluxo; `restore()` rejeita quando a loja não responde.
- **Fechamento manual das transações:** `autoFinishTransactions: false` em `capacitor.config.ts`; a ponte fecha logo depois de confirmar.
- **Loja simulada:** o apresentador responde `'confirm' | 'cancel' | 'pending' | 'fail'`. Há auxiliares `sandboxReceipts`, `sandboxRefund`, `sandboxApprovePending` e `resetSandboxStore`.
- **`AGE_SIGNAL`** entrou em `src/config/store.ts`. `AD_PRIVACY` não foi renomeado, porque `tests/storeConfig.test.ts` espera o objeto exato.
- **Ranking:** `reportScores` exige `week` e descarta pontuações de semanas passadas; acrescentei `openWeeklyLeaderboard`.
- **`.storekit` regravável:** `UPDATE_STOREKIT=1 npx vitest run tests/device.test.ts` o gera a partir de `PRODUCTS`. O teste compara só id, tipo e preço, para um ajuste de texto do catálogo não o derrubar.
- **`tests/device.test.ts` com a loja de verdade:** os ids dos projetos nativos passam a ter de ser iguais a `adUnits(plataforma).appId`. Enquanto `AD_UNITS.live` estiver como `[PREENCHER]`, o teste falha de propósito ao virar `STORE_MODE`.

## Notas para o pacote da store (D1)
- Na abertura e na volta ao primeiro plano, usar `refunded(known)` e `recovered()`, não `restore()`: no iPhone, `restore()` pode pedir login.
- Deduplicar por `transactionId`.
- A loja simulada se comporta como o iPhone: o reembolso de consumível é visível.

## Pendências e dúvidas
- **`CLAUDE.md`** ainda diz "nada vem da rede" no item do aplicativo. Não mexi, por ser arquivo compartilhado; sugiro o mesmo ajuste feito no README.
- **Tratamento por idade nos anúncios:** as marcações de público infantil e menor de idade foram descontinuadas pelo Google; o plugin da linha 8 não oferece a opção nova.
- **Reembolso de pacote de dinheiro no Android:** indetectável sem servidor.
- **Sinal de idade:** falta o entitlement `com.apple.developer.declared-age-range` (só existe do iOS 26 em diante); a biblioteca do Android é beta; não está confirmado que as lojas respondem para contas do Brasil.
- **Ranking:** falta escolher o plugin e preencher `LEADERBOARDS`.
- **`SKAdNetworkItems`:** a lista completa (cerca de 50 identificadores) deve ser copiada da página do Google no dia de configurar.
- **Anúncio entre temporadas:** a ponte responde `shown` quando o anúncio abre, não quando fecha.
- **`PrivacyInfo.xcprivacy`:** `NSPrivacyCollectedDataTypes` está vazio e precisa de revisão quando os anúncios forem ligados.
- **Licenças:** MPL-2.0 (compras), MIT (anúncios e as duas dependências dele) e Apache-2.0 (sinal de idade) pedem aviso de autoria no aplicativo.
- **`npm audit`:** 3 avisos anteriores a esta fase (`cross-spawn`, `minimatch`, `tar`), todos via `@capacitor/cli`, que é ferramenta de desenvolvimento.
