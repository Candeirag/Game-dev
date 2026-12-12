# PT-D6: corrida, recompensas de anúncio e anúncio entre temporadas (Fase 9, #32)

O pacote está pronto e tudo passa: tipos, Biome, os testes de unidade e os e2e. Não fiz commit. O ponto de salvamento `ed5cf0d` ("Ponto de salvamento: Fase 9 em andamento (corrida e recompensas)") já levou os arquivos do pacote. A única mudança fora de commit é `docs/fase-9/trabalho/andamento/pt-d6.md`, com o estado final.

## O que foi feito
1. **Ficha de revisão.**
   - O cartão pede o anúncio: "Assistir a um anúncio: receber 1 ficha de revisão", ao lado de "Agora não", com a mesma largura, a mesma altura e o mesmo peso.
   - Ele some quando:
     - não há anúncio;
     - o responsável bloqueou os anúncios;
     - falta consentimento, e nesse caso o cartão de consentimento vem antes;
     - o jogador já tem a ficha;
     - o jogo não está no modo carreira;
     - há decisão pendente.
   - O premium também precisa do anúncio para receber a ficha.
   - No grid aparece só uma linha passiva, avisando que a ficha está guardada.
2. **"Rever o lance" na corrida.**
   - Só aparece com a ficha, depois de um desfecho ruim do piloto do jogador e dentro do limite por corrida.
   - Mostra a chance e avisa que a ficha é gasta.
   - Funciona na transmissão e na cronometragem.
   - Depois de reabrir, a tarja do lance mostra "Revisão · Largada · volta 1".
   - Não abre anúncio nenhum entre a largada e a bandeirada; o e2e confere isso com um vigia no DOM.
3. **Proposta de patrocínio a mais.**
   - Normal: "Assistir a um anúncio: receber a proposta de <perfil>, <valor> por temporada".
   - Premium: "Receber a proposta de …", sem anúncio.
   - Sem prévia, não há botão. O limite está escrito na tela e o botão nunca é a ação principal.
4. **Recuperação mais rápida da lesão**, na tela do piloto. O cartão só existe quando o motor dá a prévia, o que só acontece com lesão que ainda pode encurtar.
5. **Aviso "Antes da próxima temporada aparece um anúncio curto"**, com ícone Info.
   - Fica perto do botão que fecha o ano: "Assinar" na Carreira, o fechamento do dirigente e a sucessão no caminho de piloto.
   - Só aparece quando o anúncio vai mesmo aparecer, e some com o premium.
6. **Build normal sem mudança**, porque tudo depende de `monetizationUi().ads`.

## Arquivos
- **Criados:**
  - `src/ui/rewards/rewardTexts.ts`
  - `src/ui/rewards/useRewardRequest.ts`
  - `src/ui/rewards/RewardCards.tsx`
  - `src/ui/rewards/SeasonAdNotice.tsx`
  - `src/ui/race/MomentRetryOffer.tsx`
  - `tests/monetizationUi.test.ts`
  - `e2e/loja/recompensas.spec.ts`
  - `e2e/sem-anuncios.spec.ts`
- **Alterados com edições pequenas:**
  - `src/ui/race/RaceBroadcast.tsx`
  - `src/ui/components/RaceView.tsx`
  - `src/ui/race/MomentBar.tsx`
  - `src/ui/screens/WeekendScreen.tsx`
  - `src/ui/screens/DriverScreen.tsx`
  - `src/ui/screens/CareerScreen.tsx`
  - `src/ui/screens/ExecutiveScreens.tsx`
  - `src/ui/screens/SuccessionScreen.tsx`
  - `e2e/loja/telas.spec.ts`: um teste a mais, depois do teste do outro agente.
  - `docs/fase-9/trabalho/andamento/pt-d6.md`

## Comandos e resultados
| Comando | Resultado |
| --- | --- |
| `npx tsc -b --noEmit` | sem erro |
| `npx biome check` nos 17 arquivos | nada a corrigir |
| `npm run check:fast` | Biome: 462 arquivos, nada a corrigir. Vitest: 64 arquivos, 1898 testes passando, 1 pulado. `tests/monetizationUi.test.ts`: 19 testes. |
| `e2e/sem-anuncios.spec.ts` (projeto jogo, uma temporada inteira da virada à virada) | 1 passou |
| `e2e/ritmo.spec.ts` (projeto jogo) | 2 passaram. Corrida de 19 voltas em 73,9 s com 4 lances; transmissão no teto de cerca de 30 desenhos por segundo e 0 parada. |
| `e2e/loja/recompensas.spec.ts` (5 testes) e os testes da loja em `e2e/loja/telas.spec.ts` (4 formatos) | 21 passaram |
| `e2e/telas.spec.ts` (projeto jogo, build normal) | 112 passaram |

Todos os e2e rodaram com `E2E_PORT=4357 E2E_DIST=dist-e2e-d6 E2E_LOJA_PORT=4358 E2E_LOJA_DIST=dist-e2e-d6-loja`. Depois matei os servidores das portas 4357 e 4358; nenhum ficou rodando.

Olhei os prints em `/home/user/Game-dev/test-results/telas/`:
- `loja-rever-o-lance` (deitado): limpo.
- `loja-recompensas-entre-etapas` (4 formatos): botões iguais.
- `loja-aviso-entre-temporadas` (4 formatos): sem problema.

## Decisões diferentes da especificação
- **A ficha é pedida entre etapas, na tela do fim de semana, e não "antes da corrida".** O `adPolicy.ts` da PT-D1 bloqueia qualquer anúncio com o fim de semana aberto, e o grid já conta como fim de semana aberto.
- **A proposta de patrocínio a mais também fica entre etapas, na tela do fim de semana.** Finanças e Vida são telas de aperto. O valor sai "por temporada", porque o campo do motor é `perSeason`.
- **Os pedidos de recompensa somem enquanto há decisão pendente.** Fica só a linha do resultado.
- **"Agora não" esconde o pedido até a próxima etapa.** A marca fica só na memória do jogo.
- **Na transmissão, a oferta ocupa a tarja de baixo, no lugar do rádio.** Em 844×390, posta sobre a pista, ela cobria o letreiro e o cartão de foco.
- **Falha na última volta não tem oferta na cronometragem.** O painel de resultado substitui a tela, e não mexi no `RaceResultPanel`, que é compartilhado.
- **O aviso da sucessão só aparece no caminho de piloto.** Ele é calculado como se a sucessão já estivesse resolvida, porque a store da PT-D1 chama o anúncio depois de `resolveSuccession`.

## Pendências
- **A recuperação da lesão não tem e2e nem print.** Nenhum save de teste tem lesão de 2 etapas ou mais. A regra está no motor (`src/engine/shop/adRewards.ts`) e é testada em `tests/adRewards.test.ts`. O teste estático confere só que o cartão não está em tela de aperto.
- **Nos prints em-pe e deitado da loja, o aviso "Carreira importada com sucesso" fica por cima de cartões.** Ele vem da importação do save de teste e já existia antes destas telas.
