## Correções da revisão da Fase 9: telas (src/ui) e testes no navegador (e2e)

Não fiz commit. Todos os itens foram corrigidos, com uma exceção registrada como "não era defeito da tela" e um opcional que não foi feito. Tipos, Biome e Vitest passam. O e2e jogo passa. O e2e loja teve 1 falha na rodada completa, que passa quando roda sozinho (detalhe na seção Verificação). O registro completo está em `docs/fase-9/trabalho/revisao/correcoes-telas.md`.

Os pontos de salvamento do coordenador (até `90a6381`) já levaram a primeira parte: K1 a K4, K3, K8, compras-2, interface-2, interface-3 e a parte de tela de anuncios-2. A lista "Arquivos" abaixo traz só o que ainda está fora de commit.

### Achados

**Desafio semanal e menu: corrigidos**
- **K3:** a semana aparece pelas datas ("Semana de 7 a 13 de dezembro"). A conta é uma função pura nova, `src/ui/modes/weekDates.ts`.
- **K1:** com o semanal fechado, não aparecem propostas nem "Assinar". Isso vale em Carreira, Caminhos e Prêmios, e também para o ponto "Há propostas" da navegação.
- **K2:** o Fim de semana mostra "Desafio semanal encerrado", com o botão "Resultado da semana".
- **K4:** o botão da barra e a linha ao lado dele agora falam do resultado da semana. A decisão que sobrou continua no Painel.
- **K8:** no build só com a loja, o último atalho do menu, quando fica sozinho na linha, ocupa a linha inteira.
- Os testes estão em `tests/modes.test.ts`, `e2e/loja/premium.spec.ts` e `e2e/loja/telas.spec.ts`.

**Achados confirmados: corrigidos**
- **compras-2:** o crédito guardado mostra quanto vale antes de aplicar, com a nota de que o valor sai da carreira em que ele entrar.
- **interface-2:** o bloqueio do PIN na compra conta os segundos na tela (componente novo `LockCountdown.tsx`).
- **interface-3:** o eyebrow virou "O jogo não tem conta: o que fica e o que sai do aparelho".
- **anuncios-2:** "Denunciar anúncio" agora fica em Ajustes > Privacidade e anúncios, com dois botões (anúncio entre temporadas e anúncio com recompensa). Política, termos, formulários das lojas e `pendencias.md` 2.6 foram alinhados ao que o jogo faz.
- **anuncios-4:** o cartão de consentimento só aparece numa virada de temporada de verdade.
  - A store da loja ganhou o contador `seasonStartChecks`, que `maybeShowInterstitial` sobe a cada virada. O `AdHost` assina esse contador em vez de comparar temporadas.
  - Teste novo em `tests/shopStore.test.ts` e e2e novo em `anuncios.spec.ts`. Conferi que o e2e falha com o código antigo.

**Sobras do núcleo: corrigidas**
- **NO_CAREER_TEXTS:** "preço" virou "custo".
- **Comentário de `PilotFigure.tsx`:** não fala mais de "tela de comemoração".
- **Cartões de recompensa:** `BetweenRoundsRewards` e `RecoveryReward` aparecem com `ads || premium`, pelo campo novo `rewards` de `monetizationUi`. A ficha de revisão e `HeldTokenLine` continuam só com `ads`. O teste está em `tests/shopStore.test.ts`; não há e2e, porque o build de teste liga as três flags.
- **codigo-1:** cartão novo `src/ui/modes/AutosaveGuard.tsx`, aberto pela tela do piloto quando a store lança `AutosaveInUseError`.
  - Texto: "O desafio usa o salvamento automático: a carreira de X sai de lá." Usei "sai de lá" em vez de "sai dele" porque o teste de textos sem gênero barra a palavra "dele".
  - Três botões do mesmo peso: "Guardar no Slot N e começar", "Começar mesmo assim" e "Voltar".
  - Sem slot livre, o primeiro vira "Abrir essa carreira em Saves", porque a tela Saves só existe com uma carreira aberta.
  - Testes em `tests/modes.test.ts` e e2e em `premium.spec.ts` (gera o print `loja-desafio-salvamento-automatico`).
- **Opcional "Carregando anúncio…" com Cancelar: não feito.** Pede uma ação nova na store da loja, que é da parte do núcleo e de anuncios-1.

**Pendências do pacote d6**
- **Recuperação da lesão sem e2e: corrigida.** Criei o save `e2e/loja/saves/piloto-lesionado.json`, gerado pelo motor, e o e2e novo em `recompensas.spec.ts` (gera o print `loja-recuperacao-da-lesao`).
- **Aviso "Carreira importada com sucesso" por cima dos cartões nos prints: não era defeito da tela.**
  - É o aviso passageiro de sempre. Ele espera os momentos marcantes e só aparece depois deles, e o ajudante do e2e procurava o aviso antes disso.
  - Agora os ajudantes `abrirSaveDoFechamento` e `abrirSemMomentos` fecham o aviso depois dos momentos.

### Decisões do dono
- **compras-1, o perdão da dívida do estorno na virada.** Opções:
  - (a) deixar como está, como qualquer outra dívida;
  - (b) somar ao teto da virada o valor dos pacotes estornados, sem versão nova de save;
  - (c) um saldo de estorno separado, nunca perdoado, com versão nova de save e migração.
- **"Nova carreira" de sempre por cima do salvamento automático.** Opções:
  - (a) deixar como está;
  - (b) usar o mesmo cartão dos desafios; o componente está pronto, mas a store teria de recusar também sem modo.

### Fica para o núcleo
- As mensagens da caixa de entrada gravadas pelo motor ainda dizem "Desafio semanal nº …" (`WEEKLY_CHALLENGE_TEXTS.startTitle` e `finishedTitle`, em `src/data/challenges.ts`).

### Arquivos (o que ainda está fora de commit)
- **Novos:**
  - `src/ui/modes/AutosaveGuard.tsx`
  - `e2e/loja/saves/piloto-lesionado.json`
- **Código:**
  - `src/store/shopStore.ts`
  - `src/ui/ads/AdHost.tsx`
  - `src/ui/kit/PilotFigure.tsx`
  - `src/ui/modes/modeTexts.ts`
  - `src/ui/monetization.ts`
  - `src/ui/rewards/RewardCards.tsx`
  - `src/ui/screens/NewCareerScreen.tsx`
- **Testes:**
  - `tests/shopStore.test.ts`
  - `tests/modes.test.ts`
  - `tests/privacyGuardian.test.ts`
  - `tests/balance.test.ts` (`AD_REPORT_TEXT` entrou na lista do que não é número de equilíbrio)
- **E2e:**
  - `e2e/loja/anuncios.spec.ts`
  - `e2e/loja/premium.spec.ts`
  - `e2e/loja/recompensas.spec.ts`
  - `e2e/loja/apoio-responsaveis.ts`
  - `e2e/loja/loja.spec.ts` (só formatação)
- **Documentos:**
  - `docs/legal/politica-de-privacidade.md`
  - `docs/legal/termos-de-uso.md`
  - `docs/legal/formularios-das-lojas.md`
  - `docs/fase-9/pendencias.md`
  - `docs/fase-9/trabalho/revisao/correcoes-telas.md`

### Verificação
- `npx tsc -b --noEmit`: sem erro.
- `npx biome check .`: 466 arquivos, sem erro.
- `npx vitest run`: 64 arquivos, 1939 testes passando, 1 pulado.
- `npx playwright test --project=loja --workers=2`: 65 de 66 passaram.
  - A falha foi "nascimento premium, modos de jogo, o desafio no Painel e os saves a mais", em 1180×820: o botão "Começar o desafio semanal" não apareceu em 10 s depois da compra de teste.
  - Rodado sozinho, o mesmo teste passa nos quatro formatos. Não mexi nesse teste nesta rodada.
- `npx playwright test --project=jogo --workers=2`: 127 passaram, 28 pulados, nenhuma falha.
- Apaguei as pastas `dist-e2e-rev` e `dist-e2e-rev-loja`. As portas 4517 e 4518 estão livres.
