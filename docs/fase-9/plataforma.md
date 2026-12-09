# Fase 9: compras, anúncios, sinal de idade e ranking no aplicativo

O que foi ligado aos projetos nativos, como sair do modo de teste e o que ainda depende do dono.
Hoje o jogo é entregue com `STORE_MODE = 'sandbox'` (`src/config/store.ts`): a loja e os anúncios
são telas do próprio jogo, nada é cobrado, nenhum anúncio de verdade aparece e nenhum plugin de loja
é carregado, nem dentro do aplicativo.

## Quem faz o quê

| Assunto | Ponte (`src/platform`) | Plugin (versão fixa) | Bibliotecas nativas que ele traz |
| --- | --- | --- | --- |
| Compras | `purchases.ts` | `@capgo/native-purchases` 8.11.2 | StoreKit 2 (iOS 15+); Play Billing 9.1.0 |
| Anúncios | `ads.ts` | `@capacitor-community/admob` 8.5.1 | Google Mobile Ads 13.11.0 (iOS) e 25.4.x (Android); consentimento (UMP) |
| Sinal de idade | `ageSignal.ts` | `@capawesome/capacitor-age-signals` 0.5.2 | Declared Age Range (iOS 26+); Play Age Signals 0.0.6 (beta) |
| Ranking | `gameServices.ts` | nenhum (só a interface) | nenhuma |

- `storeBackend.ts` decide quem atende: `sandbox` (o que vale hoje, também dentro do aplicativo),
  `native` (`'live'` no aparelho) ou `none` (`'live'` no navegador: os substitutos de navegador dos
  plugins mentem, com compra "aprovada" e rastreamento "autorizado", então nunca são carregados).
- Os plugins só entram por `import()` dentro de `src/platform`, na primeira vez em que são usados:
  não fazem parte do pacote inicial (`tests/platformStore.test.ts` e `tests/offline.test.ts` conferem).
- As versões estão fixas de propósito. A etiqueta `latest` dos três plugins já é da linha 9, que
  exige o Capacitor 9: atualizar é uma decisão junto com o Capacitor, não um `npm update`.
- Compras: a conclusão automática fica desligada (`autoFinishTransactions: false` em
  `capacitor.config.ts`). O jogo grava a compra no aparelho e só então a conclui na loja
  (`finish()`; no Android, reconhece o item ou consome o pacote). Se o aplicativo fechar entre a
  confirmação e a gravação, a compra continua por concluir e volta por `recovered()` na abertura
  seguinte, que também traz o que foi aprovado fora do fluxo (aprovação pendente). A entrega é
  conferida pelo id da transação, então nada é concedido duas vezes. `restore()` recusa quando a loja não responde: sem
  resposta, nenhum direito é retirado.
- Anúncios: `adRequestOptions()` não recebe idade. Para todo mundo vale anúncio não personalizado,
  tratamento de público infantil, classificação livre e nenhum pedido de rastreamento.
- Sinal de idade: serve só para proteger (compras). Nunca vai para os anúncios; os termos do Google
  proíbem.

## O que mudou nos projetos nativos

Android (`android/app/src/main`):
- `AndroidManifest.xml`: permissão de cobrança (`com.android.vending.BILLING`); o id de aplicativo
  de anúncios (`APPLICATION_ID`, que aponta para `@string/admob_app_id`); a permissão do
  identificador de publicidade retirada do manifesto final (`AD_ID` com `tools:node="remove"`).
- `res/values/strings.xml`: `admob_app_id` com o id de demonstração do Google.

iPhone (`ios/App/App`):
- `Info.plist`: `GADApplicationIdentifier` com o id de demonstração do Google e `SKAdNetworkItems`
  só com o identificador do próprio Google. Sem `NSUserTrackingUsageDescription`: o jogo não rastreia
  e, sem esse texto, o sistema nem deixa o pedido aparecer.
- `PrivacyInfo.xcprivacy` (novo, referenciado no `project.pbxproj`): sem rastreamento; declara o
  uso das anotações do aparelho (CA92.1) e da data dos arquivos de save (C617.1).
- `LojaDeTeste.storekit` (novo): os 21 produtos de `PRODUCTS`, com os ids da App Store e os preços
  de referência. Aparece no Xcode, mas não vai dentro do aplicativo. Para regravar depois de mudar
  um produto: `UPDATE_STOREKIT=1 npx vitest run tests/device.test.ts`.

Gerados por `npx cap sync` (não se editam à mão): `android/app/capacitor.build.gradle`,
`android/capacitor.settings.gradle` e `ios/App/CapApp-SPM/Package.swift`, agora com os três plugins.

Duas linhas a mais, que não estavam na pesquisa da fase e que o dono deve conferir na documentação
do Google ao compilar: `com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT` (Android) e
`GADDelayAppMeasurementInit` (iPhone). Elas pedem à biblioteca de anúncios que só comece a medir
depois de inicializada, o que o jogo só faz com os anúncios ligados e o consentimento dado. Se uma
delas atrapalhar, basta apagar a linha (e a conferência dela em `tests/device.test.ts`).

`tests/device.test.ts` lê esses arquivos e falha se uma permissão sumir, se aparecer um id de anúncio
que não seja o de demonstração (`ca-app-pub-3940256099942544`), se a chave de rastreamento entrar
ou se um plugin do `package.json` faltar nos projetos.

## O que não foi compilado

Nesta máquina não há Android SDK nem Xcode: **nenhum dos dois aplicativos foi compilado nem aberto
num aparelho com os plugins novos.** O que foi conferido: `npm run build`, `npx cap sync` (9 plugins
nos dois sistemas, todos com `Package.swift`), a forma dos arquivos editados e os testes. O dono
precisa conferir, na primeira compilação:

1. Android: o projeto compila (Play Billing 9.1.0, Google Mobile Ads 25.4.x, Play Age Signals 0.0.6;
   mínimo API 24, alvo 36). A biblioteca do sinal de idade não pôde ser baixada daqui para inspeção.
2. Android: o manifesto final (aba "Merged Manifest" do Android Studio) sai **sem** a permissão
   `com.google.android.gms.permission.AD_ID` e com a de cobrança.
3. Os dois: o aplicativo abre com os anúncios desligados (sem o id de aplicativo de anúncios, a
   biblioteca do Google fecha o aplicativo na abertura; é o que o id de demonstração evita).
4. iPhone: o Xcode resolve os pacotes (os três plugins, Google Mobile Ads 13.11.0, UMP e o pacote
   `webview-native-ui/engine`, que o plugin de anúncios traz) e o projeto abre sem reclamar do
   `project.pbxproj`, editado à mão.
5. iPhone: `PrivacyInfo.xcprivacy` aparece em "Copy Bundle Resources" e o relatório de privacidade
   do arquivo de envio (Archive) não aponta API sem motivo.
6. iPhone: `LojaDeTeste.storekit` abre no editor do Xcode (o formato foi escrito à mão, versão 3.0;
   se o Xcode recusar, crie um arquivo novo pelo Xcode com os mesmos ids). Para usar: Product >
   Scheme > Edit Scheme > Run > Options > StoreKit Configuration.
7. iPhone: a capacidade "In-App Purchase" está ligada no alvo App (Signing & Capabilities).

## Do modo de teste para a loja de verdade

1. **Contas.** Apple Developer e Google Play Console (com perfil de pagamentos) e a conta de
   anúncios do Google. Feche antes o identificador definitivo do aplicativo (`appId`).
2. **Produtos.** Cadastre os 21 produtos nas duas lojas com os ids de `PRODUCTS` (`appleId` e
   `googleId`: o id do jogo com sublinhado). 18 não consumíveis e 3 consumíveis (os pacotes de
   dinheiro). O preço é o do cadastro; o de `referencePriceBRL` só vale no modo de teste.
3. **Anúncios.** Crie os dois aplicativos e os blocos (com recompensa e entre temporadas) na conta
   de anúncios, marcados como público infantil e classificação livre. Preencha `AD_UNITS.live` e
   troque o id de aplicativo em `strings.xml` (`admob_app_id`) e em `Info.plist`
   (`GADApplicationIdentifier`). Copie a lista completa de `SKAdNetworkItems` da página oficial do
   Google no dia (cerca de 50 identificadores; ela muda).
4. **Ranking** (se for usar): crie o ranking semanal nas duas lojas, preencha `LEADERBOARDS` e
   escolha o plugin (ver pendências).
5. **Dados do dono.** `pendingStoreFields()` tem de voltar vazio (`tests/storeConfig.test.ts`).
6. **Virar a chave.** `STORE_MODE = 'live'` e as flags de `src/config/featureFlags.ts` que forem
   entrar. `tests/device.test.ts` passa a exigir que os ids dos projetos sejam os de
   `AD_UNITS.live` e que nenhum id de demonstração siga para a loja.
7. **Testar antes de publicar.**
   - iPhone: primeiro o `LojaDeTeste.storekit` no Xcode (compra, restauração, reembolso e compra
     pendente, sem conta); depois Sandbox e TestFlight com os produtos reais.
   - Android: envie para a faixa de teste interno, cadastre as contas como testadoras de licença e
     teste compra aprovada, recusada, pendente e reembolso. Para testadoras, a compra não
     reconhecida é devolvida em 3 minutos (3 dias para o público): é assim que se vê se o jogo
     está fechando as compras.
   - Anúncios: com os blocos de verdade, cadastre os aparelhos de teste na conta de anúncios.
     Clicar em anúncio de verdade durante o teste pode suspender a conta.
8. **Formulários das lojas.** Segurança dos dados (Google) e privacidade (Apple) têm de bater com o
   que as bibliotecas de anúncios e de compras coletam quando ligadas. Revise também
   `NSPrivacyCollectedDataTypes` no `PrivacyInfo.xcprivacy`, hoje vazio porque o jogo não coleta nada.

## Licenças de terceiros

| Pacote | Licença | Observação |
| --- | --- | --- |
| `@capgo/native-purchases` | MPL-2.0 | Copyleft por arquivo: usar sem modificar não obriga a abrir o código do jogo; quem alterar um arquivo do plugin publica essa alteração. |
| `@capacitor-community/admob` | MIT | Traz `@webview-native-ui/engine` (MIT) e `@rdlabo/capacitor-docgen` (MIT). |
| `@capawesome/capacitor-age-signals` | Apache-2.0 | |
| Google Mobile Ads, UMP, Play Billing, Play Age Signals | Termos do Google | Não são código aberto: valem os termos de cada serviço. |

Os textos das licenças MIT, MPL e Apache pedem o aviso de autoria: incluir na tela de créditos ou
de licenças do aplicativo antes de publicar.

## Pendências

- **Tratamento por idade nos anúncios.** O Google trocou as duas marcações que o jogo usa (público
  infantil e menor de idade) pelo "tratamento por idade". As antigas seguem aceitas e o plugin da
  linha 8 não oferece a nova. Acompanhar; a troca é em `adRequestOptions()` e na ponte.
- **Biblioteca de anúncios do Android.** A 25.x agora se chama "Legacy" (manutenção): descontinuada
  em 30/06/2027 e encerrada em 30/06/2028. A nova só vem com a linha 9 do plugin (Capacitor 9, API 26).
- **Reembolso de pacote de dinheiro no Android.** Sem servidor não dá para saber: a compra já
  consumida não aparece mais na consulta da loja. No iPhone o reembolso aparece (data de revogação)
  e o jogo desfaz. Premium e itens de visual são desfeitos nos dois sistemas.
- **Sinal de idade.** No iPhone falta a permissão especial `com.apple.developer.declared-age-range`
  (pedir à Apple e criar o arquivo de entitlements) e só existe do iOS 26 em diante; ali a consulta
  silenciosa não existe, então só a tela Responsáveis pergunta (`readAgeSignal('ask')`). No Android a
  biblioteca é beta. Não está confirmado que as duas lojas respondem para contas do Brasil. Sem
  sinal, vale o caminho protetivo (`unavailable`).
- **Ranking.** Só a interface (`submitScore`, `showLeaderboard`, `reportScores`,
  `openWeeklyLeaderboard`): falta escolher o plugin de Game Center e Play Games, que é o mesmo das
  conquistas da loja, e preencher `LEADERBOARDS`.
- **Anúncio entre temporadas.** A ponte responde `shown` quando o anúncio abre, não quando fecha.
  Se a tela precisar esperar o fechamento, falta ouvir o evento de fechamento do plugin.
- **`npm audit`.** Três avisos que já existiam antes desta fase (`cross-spawn`, `minimatch`, `tar`),
  em ferramentas de desenvolvimento; nenhum veio dos plugins novos.
