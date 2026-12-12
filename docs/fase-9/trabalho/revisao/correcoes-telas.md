# Correções da revisão da Fase 9: telas (src/ui) e testes no navegador (e2e)

Registro de quem corrige a parte das telas. Cada item diz o achado, o que mudou e o teste. Se o
trabalho for interrompido, quem continuar confere estes itens contra o código e segue do primeiro
que não estiver marcado como feito.

## Desafio semanal e menu (pendências K dos pacotes)

### K3: "Semana nº 2970" — feito
- Função pura nova `src/ui/modes/weekDates.ts`: `weekDays(week)` (segunda e domingo, no calendário
  de Brasília, a partir de `weekWindow` do motor, sem ler relógio nem fuso do aparelho) e
  `weekRange(week)` ("7 a 13 de dezembro"; "28 de dezembro a 3 de janeiro" quando cruza o mês).
- Textos em `src/ui/modes/modeTexts.ts` passam a receber as datas: `weeklyName` ("Semana de 7 a 13 de
  dezembro"), `weeklyTitle` ("Desafio semanal de …") e `weeklyDoneTitle`. Usados em
  `ModesScreen.tsx`, `ModeCards.tsx` (cartão, resultado e aviso de fim) e `PremiumBirth.tsx` (linha
  do nascimento do semanal). O número continua no save e nas sementes.
- Testes: `tests/modes.test.ts`, bloco "as datas da semana do desafio (K3)" (virada à 0h de
  Brasília, semana 2970 = 7 a 13 de dezembro de 2026, mês e ano cruzados, segunda a domingo em 87
  semanas, nenhum número absoluto no texto). E2e: `e2e/loja/premium.spec.ts` (tela de modos e
  Painel do save fechado; o aviso de fim do semanal jogado até o fim procura o título pelas datas).
- Fica para o núcleo: as mensagens da caixa de entrada que o motor grava
  (`WEEKLY_CHALLENGE_TEXTS.startTitle`/`finishedTitle`, em `src/data/challenges.ts`) ainda dizem
  "Desafio semanal nº 2970". A função de datas está pronta para reaproveitar, mas o texto é do
  motor (`src/data` não importa `src/engine`): o motor teria de passar as datas montadas.

### K1: propostas com "Assinar" no semanal encerrado — feito
- `src/ui/modes/modeOutcome.ts`: `isWeeklyFinished` (movida de `ModeCards.tsx`, que a reexporta) e
  `offersOpen(career)` (propostas abertas, nunca no semanal fechado).
- `CareerScreen.tsx`: no semanal fechado não há a aba Propostas nem "Assinar" (nem o aviso do
  anúncio entre temporadas, que mora na proposta); a primeira aba mostra o resultado da semana
  (`WeeklyResultPanel`) com a volta ao menu na barra.
- `CareerLayout.tsx`: o ponto "Há propostas" da navegação e o som de proposta usam `offersOpen`.
- `PathsScreen.tsx`: some o atalho "Propostas na tela Carreira" e o "Ver as propostas" das portas.
- `AwardsScreen.tsx`: no fechamento do semanal, o passo é "Resultado da semana" (para o Painel), não
  "Ir para a próxima temporada".
- Testes: `tests/modes.test.ts`, bloco "o desafio semanal fechado não leva às propostas"; e2e novo
  em `e2e/loja/premium.spec.ts` ("o desafio semanal fechado não oferece propostas…").

### K2: "Todas as etapas foram disputadas… Ver propostas" no semanal — feito
- `WeekendScreen.tsx`: no semanal fechado, "Desafio semanal encerrado", a frase de que ele dura uma
  temporada e o botão "Resultado da semana" (para o Painel).
- Teste: o mesmo e2e de K1 (texto, ausência de "Ver propostas", o botão leva ao Painel).

### K4: "Voltar ao menu principal" com "Uma decisão espera por você no Painel" — feito
- `src/ui/layout/chrome.tsx`: `primaryAction` põe o semanal fechado antes das decisões (uma decisão
  que sobrou do fechamento não muda a pontuação e continua no Painel para quem quiser responder);
  função pura nova `careerBarInfo` (a linha da barra, tirada de `CareerLayout.tsx`), que no semanal
  fechado diz "Desafio semanal encerrado: não há próxima temporada".
- `ModeCards.tsx`: o "Voltar ao menu principal" do resultado leva a mesma linha (`title`).
- Testes: `tests/modes.test.ts` (botão e linha com uma decisão pendente; a carreira de sempre como
  antes) e o e2e de K1 (a barra do Painel, da Carreira e do Fim de semana).

### K8: "Loja" como terceiro botão na grade do menu — feito
- Nos prints atuais do build de teste (premium, anúncios e loja) a grade já tem quatro atalhos (2×2).
  O desequilíbrio sobra no build só com a loja: três atalhos. `MainMenuScreen.tsx`: o último atalho,
  quando fica sozinho na linha, ocupa as duas colunas (`last:odd:col-span-2`).
- Teste: `e2e/loja/telas.spec.ts` (nos quatro formatos: dois por linha, mesma largura; tirando
  "Modos de jogo" da página, a Loja ocupa a linha inteira).

## Achados confirmados da revisão

### compras-2: o crédito guardado não diz quanto vale antes de aplicar — feito
- `ShopScreen.tsx` (`PendingCredits`): cada crédito mostra o valor que entraria na carreira aberta
  (`pendingCreditValue`, com `formatMoneyFull`; sem carreira, a descrição do pacote) e a introdução diz
  que o valor sai da categoria da carreira em que o crédito entrar (`CREDIT_VALUE_NOTE`).
- `src/ui/shop/shopTexts.ts`: `CREDIT_VALUE_NOTE`, `pendingCreditValue`; `RESULT_TEXTS.cashPending`
  termina com a mesma nota. `PurchaseFlow.tsx`: a compra de pacote que fica pendente na loja também
  avisa (`purchaseOutcome` recebe o produto).
- Testes: `tests/shopScreen.test.ts` (valor e nota do crédito pendente); e2e `e2e/loja/loja.spec.ts`,
  "o crédito guardado mostra quanto vale antes de aplicar…" (print `loja-credito-guardado`).

### interface-2: o bloqueio do PIN na compra não conta os segundos — feito
- Componente novo `src/ui/guardian/LockCountdown.tsx`: relê o relógio a cada segundo (`useNow`) e
  escreve `lockedText(secondsUntil(...))`, como a tela Responsáveis. `PurchaseFlow.tsx` passa o
  componente ao `PinPad` em vez de uma frase calculada uma vez dentro do `useMemo`. Saiu
  `PIN_TEXTS.locked`, que ninguém mais usa.
- Testes: `tests/shopScreen.test.ts`, bloco "o bloqueio do PIN na compra" (relógio falso: a frase muda
  com o tempo); e2e `e2e/loja/loja.spec.ts`, "cinco PINs errados na compra: o bloqueio conta os
  segundos…".

### interface-3: "Tudo fica neste aparelho" ao lado de "O que sai do aparelho" — feito
- `PrivacyScreen.tsx`: o eyebrow passou a "O jogo não tem conta: o que fica e o que sai do aparelho".
- Testes: `tests/privacyGuardian.test.ts` (a página não diz "Tudo fica"); e2e
  `e2e/loja/anuncios.spec.ts` (o teste da denúncia confere o eyebrow).

### anuncios-2: "Denunciar anúncio" só existia no anúncio de teste — feito
- O anúncio de verdade é uma tela do provedor, sem botão do jogo. A denúncia agora fica em Ajustes >
  Privacidade e anúncios (`AdReport`, dentro do cartão do consentimento, em `PrivacyScreen.tsx`): dois
  botões do mesmo peso, "Denunciar o anúncio entre temporadas" e "Denunciar um anúncio com
  recompensa", que registram no aparelho (`reportAd`, já existente) e mostram o contato.
- Textos: `AD_REPORT_TEXT` em `src/data/legal.ts`; o canal de denúncia e o resumo dos termos
  (`TERMS_SUMMARY`, seção de anúncios) dizem onde o botão fica.
- Documentos alinhados ao que o jogo faz: `docs/legal/politica-de-privacidade.md` (tabela do que fica
  no aparelho, com o que a anotação guarda: data e tipo, as 20 mais recentes; seção dos anúncios; canal
  de denúncia), `docs/legal/termos-de-uso.md` (13.3, canal de denúncia e resumo),
  `docs/legal/formularios-das-lojas.md` (o `[PREENCHER]` de onde a opção fica) e
  `docs/fase-9/pendencias.md` (2.6). Só o anúncio simulado do build de teste tem o botão próprio.
- Testes: `tests/privacyGuardian.test.ts` (botões, textos e o resumo dos termos); e2e
  `e2e/loja/anuncios.spec.ts`, '"Denunciar anúncio" fica em Privacidade e anúncios…' (os dois botões, o
  contato e a contagem no registro do aparelho).

### anuncios-4: abrir a mesma carreira um ano à frente mostrava o cartão de consentimento — feito
- A pergunta sai da virada de verdade. `src/store/shopStore.ts`: contador `seasonStartChecks`, que
  `maybeShowInterstitial` sobe antes de tudo (só a store do jogo o chama, em `afterSeasonStart`, que já
  ignora troca de carreira e aviso na tela). `src/ui/ads/AdHost.tsx` assina esse contador em vez de
  comparar a temporada da carreira da store do jogo; `loadSlot` e `importJson` não passam por ele.
- Testes: `tests/shopStore.test.ts`, "a virada de verdade fica contada para o cartão de
  consentimento; abrir a mesma carreira um ano à frente, não"; e2e `e2e/loja/anuncios.spec.ts`, "abrir
  um save da mesma carreira um ano à frente não pergunta pelos anúncios…" (vira a temporada, fecha o
  cartão sem responder, salva no Slot 1, reabre o fechamento e carrega o Slot 1). Conferido que o e2e
  falha com a assinatura antiga.

## Sobras do núcleo

### NO_CAREER_TEXTS: "preço" — feito
- `src/ui/shop/shopTexts.ts`: "custo" no lugar de "preço" (o preço é dinheiro de verdade; o valor do
  pacote no jogo, não). Coberto pelos testes de texto de `tests/shopScreen.test.ts`.

### Comentário de `PilotFigure.tsx` — feito
- Dizia que o movimento da comemoração ficava "para a tela de comemoração", que não existe. Agora diz
  que o mesmo desenho parado aparece no pódio do fim da corrida (`PodiumLook`), que só entra com a
  transição de entrada do jogo.

### Cartões das recompensas do premium num build sem anúncios — feito
- `src/ui/monetization.ts`: campo novo `rewards` (`ads || premium`). `RewardCards.tsx`:
  `BetweenRoundsRewards` e `RecoveryReward` aparecem com `rewards` (quem decide cada cartão continua
  sendo `useRewarded`); a ficha de revisão (`MomentRetryTokenCard`) e `HeldTokenLine` continuam só com
  `ads`. `MomentRetryOffer` não mudou.
- Testes: `tests/shopStore.test.ts`, "os cartões dessas recompensas aparecem num build com o premium e
  sem anúncios; a ficha de revisão, não"; `tests/privacyGuardian.test.ts` (o build normal continua sem
  nada). O build de teste do e2e tem as três flags, então não há e2e para o build só com o premium.

### codigo-1: o cartão do salvamento automático antes de um desafio — feito
- Componente novo `src/ui/modes/AutosaveGuard.tsx` (`Dialog` do kit). `NewCareerScreen.tsx`: quando a
  store recusa o desafio (`AutosaveInUseError`), pede `autosaveInUse()` e abre o cartão no lugar do
  erro. O cartão diz "O desafio usa o salvamento automático: a carreira de X sai de lá." (com "sai de
  lá" e não "sai dele": o teste de textos sem gênero barra "dele"), mostra o resumo do menu e tem três
  botões do mesmo peso: "Guardar no Slot N e começar" (`keepAutosaveInSlot`, depois `newCareer` com
  `replaceAutosave`), "Começar mesmo assim" e "Voltar".
- Sem slot livre, o primeiro botão vira "Abrir essa carreira em Saves" (`loadSlot('auto')` e a tela
  Saves, que só existe com uma carreira aberta: lá dá para exportar ou gravar por cima de outro slot).
  Save de versão mais nova no salvamento automático: não abre aqui, então sobram os outros dois botões.
- Textos: `AUTOSAVE_GUARD_TEXTS` em `src/ui/modes/modeTexts.ts` (entram no teste de gênero e de pressa).
- Testes: `tests/modes.test.ts`, "o cartão do salvamento automático antes de um desafio (codigo-1)";
  e2e `e2e/loja/premium.spec.ts`, "um desafio com o salvamento automático ocupado…" (texto, três botões
  com a mesma altura e largura, print `loja-desafio-salvamento-automatico`, "Voltar" não muda nada,
  "Guardar no Slot 1 e começar" leva a carreira antiga para o Slot 1 e começa o desafio).
- A "Nova carreira" de sempre ficou sem o cartão até a decisão do dono (abaixo), que o estendeu a ela.

### Opcional: "Carregando anúncio…" com Cancelar — não feito
- Pede uma ação nova na store da loja (cancelar o anúncio que carrega, pelo `stillAllowed` da ponte),
  que é da parte do núcleo e de anuncios-1. Fica registrado para depois.

## Pendências do pacote d6

### A recuperação da lesão sem e2e — feito
- Save novo `e2e/loja/saves/piloto-lesionado.json`, gerado pelo motor (`newCareer(42)`, uma etapa
  jogada e uma fratura de 3 etapas no piloto, gravada por `exportCareer`).
- E2e `e2e/loja/recompensas.spec.ts`, "lesão de 3 etapas: a recuperação mais rápida…": a conta escrita
  antes, os dois botões do mesmo peso, o anúncio até o fim, "Recuperação encurtada." e a lesão com uma
  etapa a menos; print `loja-recuperacao-da-lesao`.

### O aviso "Carreira importada com sucesso" por cima dos cartões nos prints — não era defeito da tela
- É o aviso passageiro de sempre (`data-transient`, sai sozinho em 6 s). Ele espera os momentos
  marcantes e só aparece depois deles; `abrirSave` procura o aviso logo depois de importar, antes dos
  momentos, e não o encontra. Corrigido nos ajudantes dos e2e: `abrirSaveDoFechamento`
  (`e2e/loja/apoio-responsaveis.ts`) e `abrirSemMomentos` (`e2e/loja/recompensas.spec.ts`) fecham o
  aviso depois de passar pelos momentos.

## Decisões do dono (repassadas do núcleo)

- **compras-1, o perdão da dívida do estorno na virada:** (a) deixar como está (é a regra de dívida de
  sempre); (b) somar ao teto da virada o valor dos pacotes estornados do save, sem versão nova de save;
  (c) um saldo de estorno separado, nunca perdoado, com versão nova do save e migração. Detalhes em
  `docs/fase-9/pendencias.md` (2.13) e na seção 11 dos termos.
- **"Nova carreira" de sempre por cima do salvamento automático:** (a) deixar como está (a "Nova
  carreira" sempre gravou por cima do salvamento automático, e o menu já mostra o que há nele); (b)
  usar o mesmo cartão dos desafios também na carreira de sempre (o componente já está pronto; a store
  teria de recusar também sem `mode`).

Decididas em 12/12/2026: compras-1 pela opção (b) (`DEBT_SETTLEMENT`, em `src/config/balance.ts`); a
"Nova carreira" pede confirmação, com o mesmo cartão e o texto da carreira ("Antes de começar a
carreira nova"), e a store recusa toda carreira nova com o salvamento automático ocupado sem
`replaceAutosave`.

## Verificação final (parte das telas)

- `npx tsc -b --noEmit`: sem erro. `npx biome check .`: 466 arquivos, sem erro.
- `npx vitest run`: 64 arquivos, 1939 testes passando e 1 pulado.
- E2e `--project=loja --workers=2`: 65 de 66. A falha foi "nascimento premium, modos de jogo…" em
  1180×820 (o botão do semanal não apareceu em 10 s depois da compra de teste); sozinho, o teste
  passa nos quatro formatos. É um teste que não mudou nesta rodada; ficou como falha sob carga.
- E2e `--project=jogo --workers=2`: 127 passando, 28 pulados, nenhuma falha.
