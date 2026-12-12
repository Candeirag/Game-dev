# PT-D6: corrida, recompensas de anúncio e anúncio entre temporadas

Portas dos e2e: `E2E_PORT=4357 E2E_DIST=dist-e2e-d6 E2E_LOJA_PORT=4358 E2E_LOJA_DIST=dist-e2e-d6-loja`.

Estado: **pronto**. Tudo passando (números abaixo). O ponto de salvamento `ed5cf0d` já levou os
arquivos; o que mudou depois dele é só este arquivo.

## Decisões (conferir no retorno)

- A ficha de revisão é pedida ENTRE ETAPAS (tela do fim de semana, antes de "Iniciar fim de semana"):
  a política da PT-D1 (`adPolicy.ts`, regra 3) não deixa anúncio nenhum com o fim de semana aberto, e o
  grid já é fim de semana aberto. No grid aparece só a linha "ficha guardada" (sem anúncio).
- A proposta de patrocínio extra também fica entre etapas, na tela do fim de semana, logo abaixo das
  decisões (é onde a proposta chega): as telas que mostram os patrocinadores (Finanças, Vida) são de
  aperto. O valor sai "por temporada" (o campo do motor é `perSeason`).
- As recompensas entre etapas só aparecem sem decisão pendente (as decisões, algumas de aperto de
  dinheiro, vêm antes e sozinhas; o "Iniciar fim de semana" também espera por elas). Com decisão
  pendente fica só a linha do resultado (se houver).
- "Agora não" esconde o pedido até a próxima etapa (chave: carreira, temporada, etapa), na memória.
- Os dois botões (assistir / "Agora não") têm a mesma largura e altura (grade de duas colunas, ambos
  `secondary`).
- Na transmissão, "Rever o lance" ocupa o lugar da tarja de baixo (onde fica o rádio): em 844×390 ele
  cobria o letreiro e o cartão de foco quando ficava nos avisos sobre a pista. Na cronometragem, fica
  logo abaixo do desfecho. Falha na última volta não tem oferta na cronometragem: o painel de resultado
  substitui a tela (o `RaceResultPanel` é compartilhado e não foi mexido).
- Aviso do anúncio entre temporadas: Carreira (perto de "Assinar", quando a proposta é aceitável),
  fechamento do dirigente (abaixo do título, sem pendência) e sucessão (só no caminho de piloto,
  calculado como se a sucessão já estivesse resolvida: a store da PT-D1 chama o anúncio depois de
  `resolveSuccession`).

## Pronto

- `src/ui/rewards/rewardTexts.ts`, `useRewardRequest.ts`, `RewardCards.tsx` (ficha, proposta extra,
  recuperação, linha da ficha no grid), `SeasonAdNotice.tsx` (aviso e variante da sucessão).
- `src/ui/race/MomentRetryOffer.tsx` (gancho `useMomentRetryOffer` + cartão), ligado na transmissão
  (tarja de baixo) e na cronometragem; tarja do lance reaberto com "Revisão · …" (MomentBar).
- Ligações: WeekendScreen (entre etapas + grid), DriverScreen (lesão), CareerScreen (perto de
  Assinar), ExecutiveScreens (fechamento do dirigente), SuccessionScreen (herdeiro piloto).
- `tests/monetizationUi.test.ts` (a–d e os textos): 19 testes.
- `e2e/loja/recompensas.spec.ts` (5 testes), teste novo em `e2e/loja/telas.spec.ts` (4 formatos,
  prints `loja-recompensas-entre-etapas`, `loja-aviso-entre-temporadas`; mais `loja-rever-o-lance`,
  deitado, tirado em `recompensas.spec.ts`), `e2e/sem-anuncios.spec.ts` (projeto `jogo`: uma
  temporada inteira, da virada à virada, sem anúncio e sem oferta).

## Verificação

- `npx tsc -b --noEmit`: sem erro. `npx biome check` nos 17 arquivos: sem nada.
- `npm run check:fast`: Biome 462 arquivos sem nada; Vitest 64 arquivos, 1898 testes passando, 1 pulado.
- `e2e/sem-anuncios.spec.ts` (jogo): 1 passou (37 s).
- `e2e/ritmo.spec.ts` (jogo): 2 passaram (corrida de 19 voltas em 73,9 s; transmissão no teto de 30
  desenhos por segundo, 0 parada).
- `e2e/loja/recompensas.spec.ts` + testes da loja em `e2e/loja/telas.spec.ts`: 21 passaram.
- `e2e/telas.spec.ts` (jogo, build normal): 112 passaram.

## Pendente

- Recuperação mais rápida da lesão sem e2e e sem print: nenhum save de teste tem lesão de 2 etapas ou
  mais. O cartão só aparece quando `useRewarded('recovery')` traz a prévia; a regra (só lesão que ainda
  pode encurtar) está no motor, em `src/engine/shop/adRewards.ts`, testada em `tests/adRewards.test.ts`.
  O teste estático confere só que o cartão não está em tela de aperto.
- Nos prints `em-pe` e `deitado` da loja aparece o aviso "Carreira importada com sucesso" (da importação
  do save de teste) por cima de cartões; é o aviso que já existia, não destas telas.
