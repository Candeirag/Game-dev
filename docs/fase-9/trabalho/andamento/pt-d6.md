# PT-D6: corrida, recompensas de anúncio e anúncio entre temporadas

Portas dos e2e: `E2E_PORT=4357 E2E_DIST=dist-e2e-d6 E2E_LOJA_PORT=4358 E2E_LOJA_DIST=dist-e2e-d6-loja`.

Decisões (conferir no retorno):
- A ficha de revisão é pedida ENTRE ETAPAS (tela do fim de semana, antes de "Iniciar fim de semana"):
  a política da PT-D1 (`adPolicy.ts`, regra 3) não deixa anúncio nenhum com o fim de semana aberto, e o
  grid já é fim de semana aberto. No grid aparece só a linha "ficha guardada" (sem anúncio).
- A proposta de patrocínio extra também fica entre etapas, na tela do fim de semana, logo abaixo das
  decisões (é onde a proposta chega): as telas que mostram os patrocinadores (Finanças, Vida) são de aperto.

- As recompensas entre etapas só aparecem sem decisão pendente (as decisões, algumas de aperto de
  dinheiro, vêm antes e sozinhas; o "Iniciar fim de semana" também espera por elas).

## Pronto (compila; falta testar)

- `src/ui/rewards/rewardTexts.ts`, `useRewardRequest.ts`, `RewardCards.tsx` (ficha, proposta extra,
  recuperação, linha da ficha no grid), `SeasonAdNotice.tsx` (aviso e variante da sucessão).
- `src/ui/race/MomentRetryOffer.tsx` ligado na transmissão (avisos sobre a pista) e na cronometragem;
  tarja do lance reaberto com "Revisão · …" (MomentBar).
- Ligações: WeekendScreen (entre etapas + grid), DriverScreen (lesão), CareerScreen (perto de
  Assinar), ExecutiveScreens (fechamento do dirigente), SuccessionScreen (herdeiro piloto).

- `tests/monetizationUi.test.ts` (a–d e os textos): 19 testes passando; `npx vitest run`: 64 arquivos,
  1898 testes passando (1 pulado).

## Falta

- `e2e/loja/recompensas.spec.ts`, telas novas em `e2e/loja/telas.spec.ts`, temporada sem anúncio no
  projeto `jogo`.
- Rodar tsc, biome, check:fast, ritmo, e2e; olhar os prints.
