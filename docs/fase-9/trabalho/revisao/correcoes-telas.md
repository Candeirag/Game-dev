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
