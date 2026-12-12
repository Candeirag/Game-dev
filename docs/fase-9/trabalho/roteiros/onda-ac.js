export const meta = {
  name: 'fase9-onda-ac',
  description: 'Fase 9: configuração da loja e regra 12 da transmissão; depois compras do aparelho, responsáveis e pontes de plataforma',
  phases: [
    { title: 'Fundação (resto)', detail: 'configuração da loja e catálogo; laço de desenho da transmissão' },
    { title: 'Aparelho e plataforma', detail: 'persistência fora do save e pontes nativas' },
  ],
}

const BASE_A = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": React + TypeScript + Capacitor; todo texto, comentário e teste em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32), implementada em pacotes de trabalho (PT) por vários agentes na MESMA árvore de trabalho.

ANTES DE TUDO, leia por inteiro:
1. /home/user/Game-dev/CLAUDE.md (as regras do projeto valem todas);
2. /tmp/claude-0/s/765227279595/scratchpad/fase9-spec.md (a especificação da fase: é o contrato entre os pacotes; a seção 0 tem as regras de convivência: NÃO faça commit, não mexa em arquivo de outro pacote, formate só os seus arquivos).

Trabalhe com cuidado de engenharia: leia o código que vai tocar antes de mudar, siga os padrões que já existem ao lado, escreva os testes no mesmo passo, rode-os e só termine com tudo o que é seu passando. Não invente API: confira assinaturas no código. Comentários de código explicam o porquê, em português. Sem \`any\`. Nada de nome de modelo de IA em lugar nenhum.

Seu retorno final (texto, em português) é lido pelo coordenador, que não vai reler os arquivos: diga o que fez, liste TODOS os arquivos criados e alterados, os comandos de teste que rodou com o resultado (números), o que ficou pendente ou em dúvida e qualquer decisão sua que fuja da especificação. Se algo não deu certo, diga com clareza: não esconda falha.

O TRABALHO PODE SER INTERROMPIDO A QUALQUER MOMENTO (limite de uso da sessão). Por isso: avance em passos pequenos que deixem a árvore compilando (\`npx tsc -b --noEmit\`) e, a cada passo concluído, atualize o arquivo \`docs/fase-9/trabalho/andamento/<seu-pt>.md\` (por exemplo \`pt-b1.md\`) com três listas curtas: o que já está pronto e testado, o que está pela metade (com o arquivo), o que falta. Se esse arquivo já existir quando você começar, outro agente foi interrompido no mesmo pacote: leia-o, confira o que ele diz contra o código e continue de onde parou, sem refazer o que está pronto. Um coordenador grava pontos de salvamento no git de tempos em tempos: você continua SEM fazer commit.

JÁ ESTÁ PRONTO E COMMITADO: o save v13 (\`career.shop\`, \`career.mode\`, \`emptyShop\`, migração, saves de exemplo), as tabelas \`PREMIUM\`, \`CASH_PACKS\`, \`AD_REWARDS\` e \`BROADCAST_RENDER\` em \`src/config/balance.ts\`, a flag \`shop\`, o build de teste (\`npm run build:teste\`, \`.env.sandbox\`) e o projeto \`loja\` do Playwright (\`e2e/loja/abertura.spec.ts\`).

SEU PACOTE: `

const A1B = `PT-A1b (continuação) — CONFIGURAÇÃO DA LOJA E CATÁLOGO DE VISUAL (seção 15 da especificação).

As flags, o build de teste, os scripts e o projeto \`loja\` do Playwright JÁ ESTÃO PRONTOS (leia \`src/config/featureFlags.ts\`, \`playwright.config.ts\`, \`.env.sandbox\` e \`e2e/loja/abertura.spec.ts\` para ver como ficaram; não refaça). Falta:

Leia também os mapas /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-visual-conquistas-sim.md (cosméticos que já existem) e \`src/data/cosmetics.ts\` para seguir o estilo dos dados de visual.

1. \`src/config/store.ts\` e \`src/data/shop.ts\` exatamente como na seção 15: produtos (premium, cada item de visual, as coleções, os três pacotes de dinheiro, com \`CashPackId\` de \`@/domain/schemas\`), preços de referência PROVISÓRIOS com o aviso de que o dono define, política e privacidade dos anúncios, regras do PIN, ids de TESTE de anúncio do Google (estão na pesquisa: /tmp/claude-0/s/765227279595/scratchpad/mapas/tecnico.txt e pesquisa-tecnico.json; use só os \`ca-app-pub-3940256099942544/...\` que ela lista, por plataforma e formato), rankings e contatos com \`[PREENCHER]\`. Nomes dos itens e das coleções: originais, sem marcas, sem nomes reais, sem gênero. Confira o que \`tests/balance.test.ts\`, \`tests/names.test.ts\`, \`tests/determinism.test.ts\` e \`tests/offline.test.ts\` exigem de arquivo novo em \`src/config\` e \`src/data\` (os dados de visual e a configuração da loja não são número de equilíbrio do jogo: registre onde o teste pedir, com a explicação).
2. \`tests/storeConfig.test.ts\`: a trava da regra 1 no catálogo e as demais conferências da seção 15.
3. Rode \`npx tsc -b --noEmit\`, \`npx biome check\` nos seus arquivos e os seus testes; no fim, \`npm run check:fast\`.

Ao mesmo tempo, outros agentes mexem no motor (\`src/engine\`, \`sim/\`, \`src/config/balance.ts\`, \`src/data/birth.ts\`) e em \`src/ui/race\`: não toque nesses arquivos; se o typecheck ou os testes falharem só neles, espere e rode de novo.`

const A2 = `PT-A2 — REGRA 12: A TRANSMISSÃO DA CORRIDA NÃO REDESENHA A TELA SEM NECESSIDADE (seção 14 da especificação).

O dono pediu: "A transmissão da corrida redesenha a tela o tempo todo, mesmo sem mudança. Limite isso para poupar bateria e não esquentar o celular."

Leia por inteiro o mapa /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-transmissao-desempenho.md (tem o diagnóstico, o plano, as armadilhas e os testes que travam a área) e depois o código: \`src/ui/race/useRacePlayback.ts\`, \`RaceCanvas.tsx\`, \`raceScene.ts\`, \`pacing.ts\`, \`src/ui/motion.ts\`, \`e2e/ritmo.spec.ts\`, \`scripts/medir-desempenho.mjs\`.

Faça:
1. MEÇA ANTES de mudar: quantos desenhos por segundo a tela da corrida faz (a) com a corrida andando em 1×, (b) pausada, (c) com um lance decisivo aberto, (d) depois da bandeirada, (e) com a página oculta. Use um script Playwright próprio no scratchpad (/tmp/claude-0/s/765227279595/scratchpad/) contra \`npm run build\` + \`npx vite preview\`, embrulhando \`CanvasRenderingContext2D.prototype.clearRect\` (ou o que o desenho chame uma vez por quadro) para contar; \`require('playwright')\` funciona de qualquer pasta e \`chromium.launch()\` não precisa de opções. Rode também \`npm run perf -- --rodadas 1 --etapas 1 --sem-fechamento\` (ou as opções que o script aceitar) e guarde a saída.
2. Implemente: \`src/ui/race/frameLoop.ts\` puro e testável (sem React, com o "host" de quadros injetado), teto de quadros com acumulador (tem de dar o mesmo ritmo em telas de 50, 60 e 120 Hz), estado sujo com janela de assentamento, parada com a página oculta (\`visibilitychange\`) e retomada sem salto, o relógio da corrida só existindo enquanto ela toca, e o que mais o mapa indicar que valha a pena (cache da pista com a câmera parada, não reatribuir o tamanho do canvas quando não mudou, \`React.memo\`). Os números saem de \`BROADCAST_RENDER\` em \`src/config/balance.ts\` (já existe: ajuste os valores e os comentários se a medição pedir; se algum número equivalente estiver solto no código, leve para lá). Invalide o desenho quando chegar o que muda a imagem sem o relógio andar (imagens carregadas, fonte, capacete escolhido, tamanho da tela, ajustes de movimento). "Reduzir movimento" continua valendo (câmera parada, só esmaece).
3. Testes: \`tests/frameLoop.test.ts\` com relógio falso (teto em 50/60/120 Hz, parado não desenha, invalida e desenha uma vez, oculto não desenha, retomada, assentamento). \`e2e/ritmo.spec.ts\` e os demais e2e da corrida têm de continuar passando (rode \`npx playwright test e2e/ritmo.spec.ts e2e/movimento.spec.ts --trace off\` e os specs que abrem a corrida; o Chromium já está instalado, NÃO rode \`playwright install\`). Um e2e novo (pode ser em \`e2e/ritmo.spec.ts\`) que falha se a tela pausada ou com lance aberto continuar sendo redesenhada sem parar, e se o ritmo andando passar do teto com folga.
4. MEÇA DEPOIS, com o mesmo script, e escreva \`docs/fase-9/desempenho-transmissao.md\` (curto): tabela antes × depois dos desenhos por segundo em cada estado, o que mudou e como repetir a medição.
5. Rode \`npx tsc -b --noEmit\`, \`npx biome check\` nos seus arquivos, os testes da área (\`npx vitest run tests/frameLoop.test.ts tests/pacing.test.ts\` e os que tocarem \`src/ui/race\`) e, no fim, \`npm run check:fast\`.

A corrida tem de continuar igual para o jogador: mesma duração, mesmos lances, mesma fluidez percebida. Não mexa no motor da corrida (\`src/engine\`). Ao mesmo tempo, outros agentes mexem em \`src/domain/schemas.ts\`, \`src/config/balance.ts\` (outras tabelas), \`src/engine\`, \`src/persistence\`, \`src/config/featureFlags.ts\`, \`package.json\` e \`playwright.config.ts\`: não toque nesses arquivos (em \`balance.ts\`, só a tabela \`BROADCAST_RENDER\`); se o typecheck falhar só neles, espere e rode de novo. Se o servidor do Playwright estiver ocupado por outro agente (porta 4317), espere e tente de novo.`

const BASE_C = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": React + TypeScript + Capacitor; todo texto, comentário e teste em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32), implementada em pacotes de trabalho (PT) por vários agentes na MESMA árvore de trabalho. A fundação já está pronta: save v13 (\`career.shop\`, \`career.mode\`), tabelas em \`src/config/balance.ts\`, \`src/config/store.ts\` (modo da loja, produtos, política de anúncios, regras do PIN, contatos), \`src/data/shop.ts\` (itens de visual) e a flag \`shop\` com o build de teste.

ANTES DE TUDO, leia por inteiro:
1. /home/user/Game-dev/CLAUDE.md (as regras do projeto valem todas);
2. /tmp/claude-0/s/765227279595/scratchpad/fase9-spec.md (a especificação da fase: é o contrato entre os pacotes; a seção 0 tem as regras de convivência: NÃO faça commit, não mexa em arquivo de outro pacote, formate só os seus arquivos; a seção 16 traz os achados da pesquisa).

Trabalhe com cuidado de engenharia: leia o código que vai tocar antes de mudar, siga os padrões que já existem ao lado (\`src/persistence/progress.ts\`, \`src/platform/gameServices.ts\`, \`src/platform/notifications.ts\`), escreva os testes no mesmo passo, rode-os e só termine com tudo o que é seu passando. Não invente API: confira assinaturas no código e nos tipos dos pacotes instalados. Comentários de código explicam o porquê, em português. Sem \`any\`. Nada de nome de modelo de IA em lugar nenhum. Travas que valem aqui: nada de relógio, \`Math.random\` nem \`crypto\` em \`src/persistence\` e \`src/config\` (\`tests/determinism.test.ts\`); nada de \`fetch(\` nem URL remota em \`src\` (\`tests/offline.test.ts\`); plugin nativo só em \`src/platform\`.

Outros agentes mexem no motor (\`src/engine\`, \`sim/\`, \`src/config/balance.ts\`) ao mesmo tempo: não toque nesses arquivos; se o typecheck ou um teste falhar só neles, espere alguns minutos e rode de novo.

O TRABALHO PODE SER INTERROMPIDO A QUALQUER MOMENTO (limite de uso da sessão). Por isso: avance em passos pequenos que deixem a árvore compilando (\`npx tsc -b --noEmit\`) e, a cada passo concluído, atualize o arquivo \`docs/fase-9/trabalho/andamento/<seu-pt>.md\` (por exemplo \`pt-b1.md\`) com três listas curtas: o que já está pronto e testado, o que está pela metade (com o arquivo), o que falta. Se esse arquivo já existir quando você começar, outro agente foi interrompido no mesmo pacote: leia-o, confira o que ele diz contra o código e continue de onde parou, sem refazer o que está pronto. Um coordenador grava pontos de salvamento no git de tempos em tempos: você continua SEM fazer commit.

Seu retorno final (texto, em português) é lido pelo coordenador, que não vai reler os arquivos: diga o que fez, liste TODOS os arquivos criados e alterados, os comandos de teste que rodou com o resultado (números), o que ficou pendente ou em dúvida e qualquer decisão sua que fuja da especificação. Se algo não deu certo, diga com clareza: não esconda falha.

SEU PACOTE: `

const C1 = `PT-C1 — COMPRAS DO APARELHO, VISUAL EQUIPADO, RESPONSÁVEIS E SLOTS (seção 10 da especificação).

Leia também /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-saves-schema.md (o que fica fora do save, as travas de \`tests/autosave.test.ts\`, \`tests/hallOfFame.test.ts\`, \`tests/designSystem.test.ts\`) e \`src/persistence/preferences.ts\`.

Faça:
1. \`src/persistence/entitlements.ts\` com o formato e as funções puras da seção 10, mais \`loadEntitlements(storage)\` (nunca trava: ilegível vira vazio) e \`saveEntitlements(storage, ent)\`. Use \`PRODUCTS\` de \`src/config/store.ts\` e \`src/data/shop.ts\` para saber o que cada produto concede. Regras: o que a loja devolve em "Restaurar compras" manda nos não consumíveis; estorno tira o direito e o visual equipado volta ao padrão; premium estornado deixa de valer; crédito de pacote comprado e ainda não aplicado nunca some; a mesma transação nunca é registrada duas vezes.
2. \`src/persistence/guardian.ts\` (seção 10): estado, PIN com \`cyrb53\` e sal, tentativas e bloqueio temporário, redefinição com prazo, \`purchaseGate\`, \`adsGate\`, consentimento de anúncios; leitura e gravação pela preferência do aparelho (chave própria, com o espelho que \`preferences.ts\` já faz). As datas chegam por parâmetro. Tipo \`AgeBand = 'child' | 'teen' | 'adult' | 'unknown'\` exportado daqui.
3. Slots: \`SAVE_SLOTS\` com \`slot4\`, \`slot5\`, \`slot6\` no fim, \`PREMIUM_SAVE_SLOTS\` exportado, \`SLOT_LABELS\` num lugar só (hoje duplicado em \`src/ui/screens/MainMenuScreen.tsx\` e \`SavesScreen.tsx\`; nessas duas telas mude só o import e, na de saves, não mostre os slots extras vazios a quem não tem o direito: por enquanto um parâmetro/const que a onda de interface vai ligar ao premium; slot extra com carreira aparece sempre e continua carregável e exportável).
4. Testes: \`tests/entitlements.test.ts\` e \`tests/guardian.test.ts\` com o que a seção 10 lista (inclui: compras sobrevivem a \`deleteSave\`; ajuste de propósito o filtro de \`tests/autosave.test.ts\` para a chave nova). Confira \`tests/save.test.ts\`, \`tests/autosave.test.ts\`, \`tests/device.test.ts\`, \`tests/designSystem.test.ts\` e os e2e que tocam a tela de saves (\`npx playwright test e2e/telas.spec.ts --grep saves --trace off\`, se houver; o Chromium já está instalado, NÃO rode \`playwright install\`).
5. No fim, \`npm run check:fast\`.`

const C2 = `PT-C2 — PONTES DE PLATAFORMA: COMPRAS, ANÚNCIOS, SINAL DE IDADE, RANKING E CONFIGURAÇÃO NATIVA (seções 11 e 16 da especificação).

Leia por inteiro /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-nativo-capacitor.md (estado dos projetos nativos, como o \`cap sync\` roda aqui, as armadilhas dos falsos de navegador dos plugins, os testes que travam a área) e /tmp/claude-0/s/765227279595/scratchpad/mapas/tecnico.txt (a pesquisa dos plugins: API, opções de anúncio, estorno sem servidor, ids de teste).

Faça tudo o que a seção 11 pede:
1. Instale com versão fixa \`@capgo/native-purchases@8.11.2\` e \`@capacitor-community/admob@8.5.1\` (o \`npm install\` sem versão traz a linha 9, que não serve). Confira os \`peerDependencies\` e os tipos em \`node_modules\` antes de escrever a ponte. Avalie \`@capawesome/capacitor-age-signals\` (linha 0.5): instale só se aceitar o Capacitor 8, tiver \`Package.swift\` e o \`cap sync\` passar; se não, deixe a ponte do sinal de idade devolvendo \`unavailable\` e diga o porquê. Não instale plugin de ranking (o projeto do Play Games não tem id de teste): só a interface.
2. \`src/platform/purchases.ts\`, \`src/platform/ads.ts\`, \`src/platform/ageSignal.ts\` e os acréscimos de \`src/platform/gameServices.ts\` (métodos de ranking OPCIONAIS na ponte, para não quebrar \`tests/achievements.test.ts\`). Plugins só por \`import()\` dinâmico dentro de \`src/platform\`, só no aparelho (\`isNativeApp()\`) e só com \`STORE_MODE === 'live'\`; no navegador e no modo de teste valem a loja simulada e o anúncio de teste, que a interface registra (\`connectSandboxPurchases\`, \`connectSandboxAds\`). A loja simulada guarda os recibos numa chave própria do armazenamento (passe o \`StorageAdapter\` por parâmetro) e nunca usa relógio nem acaso (ids por contador). Opções de anúncio: função pura \`adRequestOptions()\` sempre não personalizada e com tratamento infantil, seja qual for a idade (ajuste os nomes de \`AD_PRIVACY\` em \`src/config/store.ts\` se a pesquisa pedir, por exemplo separando a marcação do pedido de consentimento da do pedido de anúncio). O pedido de rastreamento do iPhone fica preparado e nunca é chamado com \`AD_PRIVACY.REQUEST_TRACKING === false\`.
3. Nativo: rode \`npx cap sync\` (precisa de \`npm run build\` antes) e confira o diff dos três arquivos gerados; edite o \`AndroidManifest.xml\` (\`xmlns:tools\`, permissão de cobrança, meta-data do id de aplicativo de anúncios apontando para \`strings.xml\` com o id de TESTE do Google, remoção da permissão do identificador de publicidade com \`tools:node="remove"\`), o \`Info.plist\` (\`GADApplicationIdentifier\` de teste e \`SKAdNetworkItems\`; sem \`NSUserTrackingUsageDescription\`), crie \`ios/App/App/PrivacyInfo.xcprivacy\` (e referencie no \`project.pbxproj\` com cuidado, seguindo o formato das outras referências de arquivo do alvo App) e um arquivo \`.storekit\` de teste com os produtos de \`src/config/store.ts\`. Os ids de teste do Google estão em tecnico.txt (seção B.3 do JSON em /tmp/claude-0/s/765227279595/scratchpad/mapas/pesquisa-tecnico.json): use só eles. Nenhuma compilação nativa é possível aqui: diga isso no retorno e liste o que o dono precisa conferir ao compilar.
4. Testes: \`tests/platformStore.test.ts\` e o \`describe\` novo em \`tests/device.test.ts\` (seção 11), e a regex ampliada de \`tests/offline.test.ts\`. Atualize os textos "nada vem da rede" (\`capacitor.config.ts\`, \`README.md\`, \`ASSETS.md\`).
5. Escreva \`docs/fase-9/plataforma.md\` (curto): que plugin faz o quê, como passar do modo de teste para a loja de verdade (passo a passo: ids, \`STORE_MODE\`, contas, testadores), o que não foi compilado, as licenças de terceiros que entraram e as pendências (tratamento por idade nos anúncios, estorno de consumível no Android sem servidor, sinal de idade, ranking).
6. \`npm run build\` continua passando e o pacote web não cresce no início por causa dos plugins (confira que eles ficam em pedaços carregados sob demanda). No fim, \`npm run check:fast\`.`

phase('Fundação (resto)')
const r1 = await parallel([
  () => agent(BASE_A + A1B, { label: 'pt-a1b:config-loja', phase: 'Fundação (resto)' }).then(text => ({ key: 'a1b', text })),
  () => agent(BASE_A + A2, { label: 'pt-a2:transmissao', phase: 'Fundação (resto)' }).then(text => ({ key: 'a2', text })),
])
phase('Aparelho e plataforma')
const r2 = await parallel([
  () => agent(BASE_C + C1, { label: 'pt-c1:compras-do-aparelho', phase: 'Aparelho e plataforma' }).then(text => ({ key: 'c1', text })),
  () => agent(BASE_C + C2, { label: 'pt-c2:pontes', phase: 'Aparelho e plataforma' }).then(text => ({ key: 'c2', text })),
])
return [...r1, ...r2].filter(Boolean)
