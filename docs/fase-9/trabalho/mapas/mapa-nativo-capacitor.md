# Projetos nativos e Capacitor: mapa para a Fase 9

Só leitura: nada foi editado, `cap sync` e a suíte não foram rodados. Os tarballs dos plugins foram lidos fora do repositório.

## 1. Estado atual

- **Capacitor 8.6.2** (`core`, `cli`, `android`, `ios`: `package.json:29-47`, instalado igual). Plugins: filesystem 8.1.5, haptics 8.0.2, local-notifications 8.3.1, preferences 8.0.1, share 8.0.3, splash-screen 8.0.2. No npm, `latest` de `@capacitor/core` já é **9.1.0** (9.0.0 saiu em 2026-11-30); `latest-8` é 8.6.3.
- **Id:** `com.apexmotorsportdynasty.app`, marcado como provisório (`capacitor.config.ts:6-7,10`). Repetido em `android/app/build.gradle:4,7`, `res/values/strings.xml`, `project.pbxproj:312,333` e `src/data/achievements.ts:88` (`STORE_PREFIX`).
- **Android:** `minSdkVersion = 24`, `compileSdkVersion = 36`, `targetSdkVersion = 36` (`android/variables.gradle:2-4`); AGP 8.13.0 (`android/build.gradle:10`); Gradle 8.14.3; Java 21; `versionCode 1`, `versionName "0.8.0"`, `minifyEnabled false` (`app/build.gradle:10-11,21`).
- **AndroidManifest** (`android/app/src/main/AndroidManifest.xml`): só `INTERNET` (l.41); `allowBackup="true"` (l.5); `sensorLandscape` (l.18); `<manifest>` **sem `xmlns:tools`** (l.2). `MainActivity` é um `BridgeActivity` vazio.
- **iOS:** Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`, `.iOS(.v15)` l.7); não há Podfile. `IPHONEOS_DEPLOYMENT_TARGET = 15.0` (`project.pbxproj:237,288,305,327`), `MARKETING_VERSION = 0.8.0`, `CODE_SIGN_STYLE = Automatic` sem `DEVELOPMENT_TEAM`, `TARGETED_DEVICE_FAMILY = "1,2"`.
- **Não existem:** `.entitlements`, `PrivacyInfo.xcprivacy` do app, `.storekit`, `.xcscheme` compartilhado. `Info.plist` (71 linhas) não tem `GAD*`, `SKAdNetworkItems` nem `NSUserTrackingUsageDescription`.
- O `project.pbxproj` usa referências explícitas de arquivo (`objectVersion = 60`): arquivo novo no projeto do Xcode exige editar o pbxproj.

## 2. `cap sync` neste Linux e o que as fases anteriores fizeram

- `npm run app:sync` = `npm run build && cap sync` (`package.json:22`).
- **Android:** só cópia e geração de arquivos; deve rodar aqui. Compilar não: `ANDROID_HOME` está vazio (há `java` e `gradle`).
- **iOS:** com SPM o CLI só escreve o `Package.swift` (`node_modules/@capacitor/cli/dist/util/spm.js:34-45`); a checagem de CocoaPods só vale no modo Cocoapods (`ios/common.js:28-41,65`). Pela leitura do código, o sync roda no Linux; compilar exige macOS e Xcode (`README.md:112`).
- **Fase 7 (`d66c12d`):** mudaram só `android/app/capacitor.build.gradle` (+1), `android/capacitor.settings.gradle` (+3), `ios/App/CapApp-SPM/Package.swift` (+2), `package.json` e o lock. Os três são gerados ("DO NOT EDIT": `capacitor.build.gradle:1`, `capacitor.settings.gradle:1`, `Package.swift:4`).
- Nada foi editado à mão na Fase 7: as permissões de notificação vêm do manifest do próprio plugin, por fusão.
- **PR #6 (`196291e`)** criou tudo. Parecem edições à mão (inferido pelo conteúdo): `screenOrientation`, o comentário em português de `styles.xml`, e as orientações, `UIRequiresFullScreen` e `UIStatusBarHidden` do `Info.plist`. Os ícones saem de `scripts/gerar-icones-do-app.mjs:83-108`.
- Ficam fora do git (`android/.gitignore`, `ios/.gitignore`): `assets/public`, `capacitor.config.json`, `capacitor.plugins.json`, `capacitor-cordova-android-plugins/`, `App/App/public`. O Gradle depende dessa pasta ignorada (`app/build.gradle:29,42`): sem sync, não compila.

## 3. `src/platform`: assinaturas

```ts
// native.ts
export function isNativeApp(): boolean
// boot.ts (chamado em src/main.tsx:18, antes das telas)
export async function prepareApp(): Promise<void>
// gameServices.ts
export type StorePlatform = 'gameCenter' | 'playGames';
export interface GameServicesBridge { signIn(): Promise<boolean>; unlock(storeId: string): Promise<void>; }
export function connectGameServices(next: GameServicesBridge | null): void
export function storePlatform(): StorePlatform | null
export function storeAchievementId(id: AchievementId, platform: StorePlatform): string | null
export function pendingStoreReports(unlocked: readonly string[], reported: readonly string[], platform: StorePlatform): AchievementId[]
export interface StoreReportOptions { enabled: boolean; platform: StorePlatform | null; bridge: GameServicesBridge | null; }
export async function reportToStore(unlocked: readonly string[], reported: readonly string[], options?: StoreReportOptions): Promise<AchievementId[]>
export function connectedGameServices(): GameServicesBridge | null
// notifications.ts
export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';
export function canNotify(): boolean
export async function notificationPermission(): Promise<NotificationPermission>
export async function requestNotificationPermission(): Promise<NotificationPermission>
export async function scheduleReminder(reminder: { title: string; body: string; at: Date }): Promise<boolean>
export async function cancelReminder(): Promise<void>
// haptics.ts
export const HAPTIC_PATTERNS = ['success', 'error', 'warning', 'selection'] as const;
export function hapticsAvailable(): boolean
export function vibrate(pattern: HapticPattern): void
// exportFile.ts / shareImage.ts
export async function deliverTextFile(name: string, text: string, type = 'application/json'): Promise<ExportOutcome>
export async function deliverImage(name: string, blob: Blob, mode: 'save' | 'share', text: string): Promise<ImageOutcome>
// deviceFiles.ts / devicePreferences.ts
export function capacitorFiles(): DeviceFiles
export function capacitorPreferences(): PreferenceMirror
```

- O padrão da casa: um módulo por plugin, guarda `isNativeApp()`, falha em silêncio e responde "indisponível" no navegador.
- Hoje não há plugin de serviços de jogos ligado: `connectGameServices` nunca é chamado. A store lê a ponte em `src/store/gameStore.ts:310-314`.
- O passo a passo para ligar está em `gameServices.ts:9-15`.

## 4. Testes e travas

- **`tests/device.test.ts` não lê nenhum arquivo nativo.** Cobre `DeviceFileStorage`, `migrateStorage`, o espelho de anotações, `isNativeApp() === false` e a vibração. Nenhum teste lê `AndroidManifest`, `Info.plist`, Gradle ou `Package.swift`.
- `tests/device.test.ts:300-310`: `@capacitor/haptics` só em `platform/haptics.ts`; `vibrate(` só em `platform/haptics.ts` e `ui/feedback/feedback.ts`.
- `tests/offline.test.ts:32`: falha com `fetch(`, `XMLHttpRequest`, `new WebSocket` ou URL remota em `src/` e `index.html` (exceção: `crashReporting.ts`).
- `tests/offline.test.ts:51`: só `src/platform` importa `from '@capacitor/`. **A regex não pega `@capacitor-community/`, `@capgo/` nem `@revenuecat/`.**
- `tests/featureFlags.test.ts:6,11`: as flags são exatamente `ads`, `premium`, `storeAchievements`, todas `false`. Flag nova ou ligada exige mudar o teste de propósito.
- `tests/achievements.test.ts:280-305`: monta um literal `GameServicesBridge` e testa `reportToStore`. Método obrigatório novo na interface quebra a tipagem ali.
- `e2e/apoio.ts:74-80` (`vigiarErros`): junta todo `console.error` da página.
- `src/platform/notifications.ts` não tem teste.

**Como estender:** um `describe` novo em `tests/device.test.ts` lendo os arquivos com `readFileSync` (já importado, l.5), que confira:
- os plugins `@capacitor*` e `@capgo*` de `package.json` contra `capacitor.settings.gradle`, `capacitor.build.gradle` e `Package.swift` (pega sync esquecido);
- o mesmo id em `capacitor.config.ts`, `build.gradle`, `strings.xml` e pbxproj;
- `versionName` e `MARKETING_VERSION` iguais à versão do `package.json`;
- manifest com `com.android.vending.BILLING`, a meta-data `APPLICATION_ID` e `AD_ID` com `tools:node="remove"`;
- `Info.plist` com `GADApplicationIdentifier`, e a tela deitada continua travada;
- nenhum id de anúncio real versionado (`/ca-app-pub-(?!3940256099942544)/`).

Vale também ampliar a regex de `offline.test.ts:54`.

## 5. Compatibilidade no npm (consultado em 2026-12-05)

| Pacote | Última versão (data) | peerDependencies | Com Capacitor 8 |
| --- | --- | --- | --- |
| `@capgo/native-purchases` | 9.0.0 (2026-12-01) | `@capacitor/core ^9.0.0` | Usar **8.11.2** (2026-11-30), peer `>=8.0.0`. MPL-2.0. Tem `Package.swift` (iOS 15), StoreKit 2; Android `billing:9.1.0`, minSdk 24, manifest próprio vazio. |
| `cordova-plugin-purchase` | 13.20.0 (2026-10-27) | nenhuma | Plugin Cordova, sem `Package.swift`. iOS em Objective-C com `SKPaymentQueue` (StoreKit 1); Android `billing:9.0.0`. MIT. |
| `@revenuecat/purchases-capacitor` | 15.1.0 (2026-12-03) | `@capacitor/core >=8.0.0` | Compatível, com SPM. Exige chave de API e o serviço da RevenueCat (`README:50-64`): conta de terceiro e rede. |
| `@capacitor-community/admob` | 9.0.0 (2026-12-02) | `@capacitor/core >=9.0.0`, Node ≥24 | Usar **8.5.1** (2026-11-28): sem peer; `dependencies` com `@capacitor/core ^8.0.0`, `@rdlabo/capacitor-docgen`, `@webview-native-ui/engine ^1.0.10`; Node ≥22; pede Capacitor 8.5+, iOS 15, API 24. SDK de anúncios 25.4.+ (Android) e 13.11.0 (iOS); traz `PrivacyInfo.xcprivacy`. MIT. |
| `@idleflowgames/capacitor-play-games` | 0.3.4 (2026-12-05) | `@capacitor/core ^8.5.1` | Play Games v2 e GameKit, com SPM. API: `signIn`, `unlockAchievement`, `submitScore({ leaderboardId, score })`, `showLeaderboard`, `showAllLeaderboards`. MIT, um mantenedor, criado em 2026-06. |
| `@modbender/capacitor-play-games` | 0.5.1 (2026-11-21) | `^8.0.0` | Só Android. |
| `@bavrk/capacitor-game-center` | 0.1.0 (2026-10-05) | `>=7.0.0 <9.0.0` | Só iOS. |
| `@openforge/capacitor-game-connect` | 5.0.2 (2023-12-04) | `^5.0.0` | Incompatível. |
| `capacitor-play-games-services` | 2.0.1 (2023-07-04) | `^5.0.0` | Incompatível. |

Não existem no npm (404): `capacitor-game-connect`, `@capgo/capacitor-game-services`, `@capacitor-community/game-services`, `@capawesome/capacitor-game-services`.

`npm install` sem versão traz a 9.x: é preciso fixar `@^8`. O CI usa Node 22 (`.github/workflows/check.yml`).

## 6. O que os plugins exigem

**Dá para versionar agora, do Linux:**
- `package.json` e lock, mais os três arquivos gerados pelo sync. Se for à mão, o diff da Fase 7 é o modelo (ordem alfabética).
- **Manifest:**
  - `xmlns:tools` no `<manifest>`;
  - `<uses-permission android:name="com.android.vending.BILLING" />` (README do native-purchases, l.111);
  - dentro de `<application>`, `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="@string/admob_app_id"/>`, com o id de teste em `strings.xml`;
  - `<uses-permission android:name="com.google.android.gms.permission.AD_ID" tools:node="remove"/>`.
  O plugin de anúncios já funde `INTERNET` e `ACCESS_NETWORK_STATE`.
- **`Info.plist`:** `GADApplicationIdentifier` (id de teste) e `SKAdNetworkItems` (`cstr6suwn9.skadnetwork` mais a lista do Google). `NSUserTrackingUsageDescription` só se o jogo for pedir rastreamento: é decisão de desenho, e com perfil infantil ou anúncio não personalizado o melhor é não pedir.
- Um `.storekit` em `ios/App/App/` com os produtos, como arquivo. Ligá-lo ao esquema exige um `.xcscheme` (não há) ou o Xcode.
- Módulos em `src/platform` (compras, anúncios, ranking) com interface de ponte e um falso para testes, no padrão do `GameServicesBridge`, mais os testes da seção 4.

**Só o dono, com as contas:**
- time e assinatura da Apple, e a capability In-App Purchase (Xcode, Signing & Capabilities);
- produtos, preços e contratos no App Store Connect e no Play Console; testadores de licença e um AAB assinado na faixa interna (a cobrança só funciona instalada pela loja);
- conta de anúncios: ids reais de app e de bloco, `app-ads.txt`, mensagem de consentimento;
- id do projeto do Play Games (`com.google.android.gms.games.APP_ID`; não existe id de teste) e os rankings nas duas lojas;
- Game Center: entitlement `com.apple.developer.game-center` em `App.entitlements` e `CODE_SIGN_ENTITLEMENTS` no pbxproj;
- o id definitivo do app, formulários de privacidade e a compilação no Mac.

## 7. Armadilhas

1. **O falso de navegador do `@capgo/native-purchases` devolve compra "aprovada":** `purchaseProduct` resolve `{ transactionId: 'transactionId' }` e os métodos chamam `console.error` (`dist/esm/web.js`). Sem a guarda `isNativeApp()`, o navegador concederia o premium e o e2e acusaria erro.
2. O falso do plugin de anúncios resolve `showRewardVideoAd` com `{ type: '', amount: 0 }` e dá rastreamento como `'authorized'`. A recompensa só pode sair do evento `Rewarded` no aparelho.
3. Com o plugin de anúncios instalado e sem `APPLICATION_ID` / `GADApplicationIdentifier`, o app cai ao abrir, mesmo com a flag `ads` desligada (comportamento conhecido do SDK, não testado aqui). Instalar o plugin obriga a versionar os ids de teste junto.
4. `@capacitor-community/admob` importa `@webview-native-ui/engine` ao carregar (`dist/esm/native-ads/*.js`): entra no pacote web. Um `import()` dinâmico dentro de `src/platform` evita peso no início; medir com `npm run perf`.
5. Plugin sem `Package.swift` fica fora do iOS só com um aviso (`spm.js:300-305`).
6. "Nada vem da rede" está escrito em `capacitor.config.ts:4-5`, `README.md:106` e `ASSETS.md:3`. Compras, anúncios e ranking mudam isso: atualizar os textos. `tests/offline.test.ts` só olha o JS do jogo.
7. Ranking pede métodos novos em `GameServicesBridge`: opcionais, ou atualizar `tests/achievements.test.ts:280`.
8. `allowBackup="true"` e `Directory.Data` entram no backup do aparelho: contadores guardados fora do save (pacotes, PIN) viajam para outro aparelho.
9. Versão 0.8.0 em três lugares desde o PR #6, sem teste de coerência.

## 8. Não confirmado

- `cap sync` não foi executado: o comportamento no Linux vem da leitura do CLI. O git não diz se a Fase 7 gerou os três arquivos por sync ou à mão.
- Nenhuma compilação Android ou iOS com esses plugins (sem SDK e sem Xcode).
- Ids de teste do Google, de memória, a conferir na documentação: app Android `ca-app-pub-3940256099942544~3347511713`, app iOS `~1458002511`; recompensa `/5224354917` (Android) e `/1712485313` (iOS); intervalo `/1033173712` e `/4411468910`. O README do plugin só mostra os de faixa.
- Se a biblioteca de cobrança já funde a permissão `BILLING`, e se a capability In-App Purchase altera o pbxproj.
- `cordova-plugin-purchase` sob Capacitor 8 com SPM.
- O conteúdo de `@webview-native-ui/engine` e a qualidade dos plugins de jogos 0.x.
- O texto do PR #29: o conector do GitHub não conectou; só o histórico do git foi lido.
- `@mpgd/capacitor-game-services` e `platform-achievements` apareceram na busca e não foram inspecionados.

Os tarballs inspecionados estão em `(pasta temporária da sessão) ` (pastas `x-*`).