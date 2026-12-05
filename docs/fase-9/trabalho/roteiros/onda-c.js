export const meta = {
  name: 'fase9-onda-c',
  description: 'Fase 9, onda C: compras do aparelho e responsáveis; pontes de compras, anúncios, idade e ranking',
  phases: [{ title: 'Aparelho e plataforma', detail: 'persistência fora do save e pontes nativas' }],
}

const BASE = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": React + TypeScript + Capacitor; todo texto, comentário e teste em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32), implementada em pacotes de trabalho (PT) por vários agentes na MESMA árvore de trabalho. A fundação já está pronta: save v13 (\`career.shop\`, \`career.mode\`), tabelas em \`src/config/balance.ts\`, \`src/config/store.ts\` (modo da loja, produtos, política de anúncios, regras do PIN, contatos), \`src/data/shop.ts\` (itens de visual) e a flag \`shop\` com o build de teste.

ANTES DE TUDO, leia por inteiro:
1. /home/user/Game-dev/CLAUDE.md (as regras do projeto valem todas);
2. docs/fase-9/trabalho/especificacao.md (a especificação da fase: é o contrato entre os pacotes; a seção 0 tem as regras de convivência: NÃO faça commit, não mexa em arquivo de outro pacote, formate só os seus arquivos; a seção 16 traz os achados da pesquisa).

Trabalhe com cuidado de engenharia: leia o código que vai tocar antes de mudar, siga os padrões que já existem ao lado (\`src/persistence/progress.ts\`, \`src/platform/gameServices.ts\`, \`src/platform/notifications.ts\`), escreva os testes no mesmo passo, rode-os e só termine com tudo o que é seu passando. Não invente API: confira assinaturas no código e nos tipos dos pacotes instalados. Comentários de código explicam o porquê, em português. Sem \`any\`. Nada de nome de modelo de IA em lugar nenhum. Travas que valem aqui: nada de relógio, \`Math.random\` nem \`crypto\` em \`src/persistence\` e \`src/config\` (\`tests/determinism.test.ts\`); nada de \`fetch(\` nem URL remota em \`src\` (\`tests/offline.test.ts\`); plugin nativo só em \`src/platform\`.

Outros agentes mexem no motor (\`src/engine\`, \`sim/\`, \`src/config/balance.ts\`) ao mesmo tempo: não toque nesses arquivos; se o typecheck ou um teste falhar só neles, espere alguns minutos e rode de novo.

Seu retorno final (texto, em português) é lido pelo coordenador, que não vai reler os arquivos: diga o que fez, liste TODOS os arquivos criados e alterados, os comandos de teste que rodou com o resultado (números), o que ficou pendente ou em dúvida e qualquer decisão sua que fuja da especificação. Se algo não deu certo, diga com clareza: não esconda falha.

SEU PACOTE: `

const C1 = `PT-C1 — COMPRAS DO APARELHO, VISUAL EQUIPADO, RESPONSÁVEIS E SLOTS (seção 10 da especificação).

Leia também docs/fase-9/trabalho/mapas/mapa-saves-schema.md (o que fica fora do save, as travas de \`tests/autosave.test.ts\`, \`tests/hallOfFame.test.ts\`, \`tests/designSystem.test.ts\`) e \`src/persistence/preferences.ts\`.

Faça:
1. \`src/persistence/entitlements.ts\` com o formato e as funções puras da seção 10, mais \`loadEntitlements(storage)\` (nunca trava: ilegível vira vazio) e \`saveEntitlements(storage, ent)\`. Use \`PRODUCTS\` de \`src/config/store.ts\` e \`src/data/shop.ts\` para saber o que cada produto concede. Regras: o que a loja devolve em "Restaurar compras" manda nos não consumíveis; estorno tira o direito e o visual equipado volta ao padrão; premium estornado deixa de valer; crédito de pacote comprado e ainda não aplicado nunca some; a mesma transação nunca é registrada duas vezes.
2. \`src/persistence/guardian.ts\` (seção 10): estado, PIN com \`cyrb53\` e sal, tentativas e bloqueio temporário, redefinição com prazo, \`purchaseGate\`, \`adsGate\`, consentimento de anúncios; leitura e gravação pela preferência do aparelho (chave própria, com o espelho que \`preferences.ts\` já faz). As datas chegam por parâmetro. Tipo \`AgeBand = 'child' | 'teen' | 'adult' | 'unknown'\` exportado daqui.
3. Slots: \`SAVE_SLOTS\` com \`slot4\`, \`slot5\`, \`slot6\` no fim, \`PREMIUM_SAVE_SLOTS\` exportado, \`SLOT_LABELS\` num lugar só (hoje duplicado em \`src/ui/screens/MainMenuScreen.tsx\` e \`SavesScreen.tsx\`; nessas duas telas mude só o import e, na de saves, não mostre os slots extras vazios a quem não tem o direito: por enquanto um parâmetro/const que a onda de interface vai ligar ao premium; slot extra com carreira aparece sempre e continua carregável e exportável).
4. Testes: \`tests/entitlements.test.ts\` e \`tests/guardian.test.ts\` com o que a seção 10 lista (inclui: compras sobrevivem a \`deleteSave\`; ajuste de propósito o filtro de \`tests/autosave.test.ts\` para a chave nova). Confira \`tests/save.test.ts\`, \`tests/autosave.test.ts\`, \`tests/device.test.ts\`, \`tests/designSystem.test.ts\` e os e2e que tocam a tela de saves (\`npx playwright test e2e/telas.spec.ts --grep saves --trace off\`, se houver; o Chromium já está instalado, NÃO rode \`playwright install\`).
5. No fim, \`npm run check:fast\`.`

const C2 = `PT-C2 — PONTES DE PLATAFORMA: COMPRAS, ANÚNCIOS, SINAL DE IDADE, RANKING E CONFIGURAÇÃO NATIVA (seções 11 e 16 da especificação).

Leia por inteiro docs/fase-9/trabalho/mapas/mapa-nativo-capacitor.md (estado dos projetos nativos, como o \`cap sync\` roda aqui, as armadilhas dos falsos de navegador dos plugins, os testes que travam a área) e docs/fase-9/trabalho/mapas/tecnico.txt (a pesquisa dos plugins: API, opções de anúncio, estorno sem servidor, ids de teste).

Faça tudo o que a seção 11 pede:
1. Instale com versão fixa \`@capgo/native-purchases@8.11.2\` e \`@capacitor-community/admob@8.5.1\` (o \`npm install\` sem versão traz a linha 9, que não serve). Confira os \`peerDependencies\` e os tipos em \`node_modules\` antes de escrever a ponte. Avalie \`@capawesome/capacitor-age-signals\` (linha 0.5): instale só se aceitar o Capacitor 8, tiver \`Package.swift\` e o \`cap sync\` passar; se não, deixe a ponte do sinal de idade devolvendo \`unavailable\` e diga o porquê. Não instale plugin de ranking (o projeto do Play Games não tem id de teste): só a interface.
2. \`src/platform/purchases.ts\`, \`src/platform/ads.ts\`, \`src/platform/ageSignal.ts\` e os acréscimos de \`src/platform/gameServices.ts\` (métodos de ranking OPCIONAIS na ponte, para não quebrar \`tests/achievements.test.ts\`). Plugins só por \`import()\` dinâmico dentro de \`src/platform\`, só no aparelho (\`isNativeApp()\`) e só com \`STORE_MODE === 'live'\`; no navegador e no modo de teste valem a loja simulada e o anúncio de teste, que a interface registra (\`connectSandboxPurchases\`, \`connectSandboxAds\`). A loja simulada guarda os recibos numa chave própria do armazenamento (passe o \`StorageAdapter\` por parâmetro) e nunca usa relógio nem acaso (ids por contador). Opções de anúncio: função pura \`adRequestOptions()\` sempre não personalizada e com tratamento infantil, seja qual for a idade (ajuste os nomes de \`AD_PRIVACY\` em \`src/config/store.ts\` se a pesquisa pedir, por exemplo separando a marcação do pedido de consentimento da do pedido de anúncio). O pedido de rastreamento do iPhone fica preparado e nunca é chamado com \`AD_PRIVACY.REQUEST_TRACKING === false\`.
3. Nativo: rode \`npx cap sync\` (precisa de \`npm run build\` antes) e confira o diff dos três arquivos gerados; edite o \`AndroidManifest.xml\` (\`xmlns:tools\`, permissão de cobrança, meta-data do id de aplicativo de anúncios apontando para \`strings.xml\` com o id de TESTE do Google, remoção da permissão do identificador de publicidade com \`tools:node="remove"\`), o \`Info.plist\` (\`GADApplicationIdentifier\` de teste e \`SKAdNetworkItems\`; sem \`NSUserTrackingUsageDescription\`), crie \`ios/App/App/PrivacyInfo.xcprivacy\` (e referencie no \`project.pbxproj\` com cuidado, seguindo o formato das outras referências de arquivo do alvo App) e um arquivo \`.storekit\` de teste com os produtos de \`src/config/store.ts\`. Os ids de teste do Google estão em tecnico.txt (seção B.3 do JSON em docs/fase-9/trabalho/mapas/pesquisa-tecnico.json): use só eles. Nenhuma compilação nativa é possível aqui: diga isso no retorno e liste o que o dono precisa conferir ao compilar.
4. Testes: \`tests/platformStore.test.ts\` e o \`describe\` novo em \`tests/device.test.ts\` (seção 11), e a regex ampliada de \`tests/offline.test.ts\`. Atualize os textos "nada vem da rede" (\`capacitor.config.ts\`, \`README.md\`, \`ASSETS.md\`).
5. Escreva \`docs/fase-9/plataforma.md\` (curto): que plugin faz o quê, como passar do modo de teste para a loja de verdade (passo a passo: ids, \`STORE_MODE\`, contas, testadores), o que não foi compilado, as licenças de terceiros que entraram e as pendências (tratamento por idade nos anúncios, estorno de consumível no Android sem servidor, sinal de idade, ranking).
6. \`npm run build\` continua passando e o pacote web não cresce no início por causa dos plugins (confira que eles ficam em pedaços carregados sob demanda). No fim, \`npm run check:fast\`.`

phase('Aparelho e plataforma')
const out = await parallel([
  () => agent(BASE + C1, { label: 'pt-c1:compras-do-aparelho', phase: 'Aparelho e plataforma' }).then(text => ({ key: 'c1', text })),
  () => agent(BASE + C2, { label: 'pt-c2:pontes', phase: 'Aparelho e plataforma' }).then(text => ({ key: 'c2', text })),
])
return out.filter(Boolean)
