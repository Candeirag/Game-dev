# Retorno do pacote PT-B3

PT-B3 (recompensas de anúncio e revisão de lance, no motor): concluído, sem commit. Não havia arquivo de andamento do pacote; comecei do zero. Tudo o que é meu passa, e o relatório do simulador sai idêntico ao de referência.

## O que fiz

1. **Revisão de lance no motor da corrida.** `PlayerRaceInput.momentRetry?: number` (1 na primeira revisão). Em `resolveMoment`, com o campo, o desfecho sai de `hashSeed(state.seed, lap, 'moment-retry', pending.kind, n)`, com os mesmos 9 sorteios na mesma ordem e a mesma `option.chance`. Sem o campo, ou com 0, negativo, fracionário ou NaN, a semente é a de hoje.
2. **`src/engine/shop/adRewards.ts`** (exportado por `src/engine/index.ts`):
   - `adRewardsUsed(career)`: contadores da temporada; os de temporada anterior contam zero por comparação com `shop.adRewards.season`, sem gancho na virada.
   - `extraSponsorOfferPreview(career): { eventId, sponsor, replaces } | null` e `claimExtraSponsorOffer(career)`. Sorteio novo `hashSeed(seed, season, round, 'ad-sponsor-offer', resgates)`. O cartão sai de `sponsorOfferCard`, entra em `pendingEvents` e passa por `markSeen`.
   - `fasterRecoveryPreview(career): { roundsNow, roundsAfter } | null` e `claimFasterRecovery(career)`.
   - `momentRetryTokenAvailability`, `grantMomentRetryToken`, `spendMomentRetryToken`, `momentRetriesUsed(steps)`.
   - `momentRetryCheck(career, race, steps): { allowed, reason, moment, keepSteps, retry }`. Só permite com: último lance da corrida com `success === false`, ficha guardada, limite por corrida (soma de `momentRetry` nos comandos), carreira normal de piloto, e a corrida aberta desta etapa (fase `race` e semente da sessão).
   - Os resgates lançam erro em português quando não cabem. Nada vale em desafio, no semanal, para o dirigente, com a carreira encerrada ou com sucessão pendente.
3. **Números soltos da lesão para `balance.ts`, sem mudar valores:** tabela nova `INJURY_RULES` (`SERIOUS_SHARE 0.35`, `SERIOUS_ROUNDS [2, 5]`, `MINOR_ROUNDS [1, 2]`, `HEALTH_PARTNER_ROUNDS 1`, `MIN_ROUNDS 1`). `rollInjury` lê dela; a função nova `shortenInjury` (em `condition.ts`) serve o parceiro da área da saúde em `roundEffects.ts` e a recuperação mais rápida.
4. **`ARCHITECTURE.md`:** linha do `moment-retry` na seção dos lances e do `ad-sponsor-offer` na lista de sorteios da Fase 5.

## Arquivos

Criados:
- `/home/user/Game-dev/src/engine/shop/adRewards.ts`
- `/home/user/Game-dev/tests/adRewards.test.ts`
- `/home/user/Game-dev/docs/fase-9/trabalho/andamento/pt-b3.md`

Alterados (só os meus trechos):
- `/home/user/Game-dev/src/engine/simulation/race/types.ts` (campo `momentRetry`)
- `/home/user/Game-dev/src/engine/simulation/race/moments.ts` (sorteio `moment-retry` e cabeçalho)
- `/home/user/Game-dev/src/engine/career/condition.ts` (`rollInjury` lendo a tabela; `shortenInjury`)
- `/home/user/Game-dev/src/engine/career/roundEffects.ts` (dois imports e a linha do parceiro da saúde)
- `/home/user/Game-dev/src/config/balance.ts` (`INJURY_RULES`; uma frase no comentário de `AD_REWARDS.RECOVERY_ROUNDS`)
- `/home/user/Game-dev/src/engine/index.ts` (uma linha de exportação)
- `/home/user/Game-dev/ARCHITECTURE.md` (duas linhas novas e um ponto final trocado por ponto e vírgula)

Não toquei em `src/engine/challenges`, `src/data/challenges.ts`, `createCareer.ts`, `weekend.ts`, `offseason.ts`, `integrity.ts` nem em schemas. O `tests/balance.test.ts` aparece modificado na árvore, mas não por mim.

## Testes rodados

- `npx vitest run tests/adRewards.test.ts`: 42 passando.
- `npx vitest run` (suíte inteira, com os arquivos em andamento do PT-B4 na árvore): 55 arquivos, 1622 passando, 1 pulado (não é meu).
- `tests/regression.test.ts` passa sem golden novo; `tests/moments.test.ts` e `tests/determinism.test.ts` passam.
- `npx tsc -b --noEmit`: limpo.
- `npx biome check` nos 8 arquivos do pacote: limpo. No repositório inteiro há 1 erro de formatação, em `tests/zz-b4-probe.test.ts` (temporário do PT-B4).
- No meio do trabalho, `tests/balance.test.ts` falhou por constantes de `src/data/challenges.ts` (PT-B4); na suíte final já passava.

O que `tests/adRewards.test.ts` prova:
- **Prévia = entrega.** Assinar o cartão dá exatamente o `sponsor` da prévia; a recuperação entrega o `roundsAfter` mostrado.
- **Batida desfeita.** O teste procura uma etapa cujo último lance acaba em batida com toque e lesão. Sem revisão, `completeWeekend` grava abandono, lesão, registro em `rivalryLog`, pontos de rivalidade e a mensagem "Rivalidade nova". Refazendo com os mesmos comandos e `momentRetry: 1`, o piloto termina a corrida, fica sem lesão e sem nada de rivalidade com aquele piloto, o save é válido e a carreira joga a etapa seguinte.
- **A chance mostrada é a que resolve.** A corrida refeita para no mesmo `pendingMoment` (igual ao original); o registro guarda a mesma `chance`; em 600 revisões por opção a taxa de acerto fica dentro de 3 desvios da chance. Sem o número, a mesma resposta dá a mesma batida.
- **Sorte dos outros.** Com o jogador largando em último, a metade da frente do grid faz a mesma volta em 12 revisões, em 4 sementes.
- **Lesão.** `rollInjury` bate, semente a semente (4000), com a conta antiga copiada no teste.
- Também cobertos: limites por temporada, virada de ano numa carreira jogada, modos, sem ficha não revê, um lance por corrida mesmo com outra ficha, cada patrocinador uma vez por personagem, cotas cheias (`replaces`), e que `sim/` não chama nada disto.

## Simulador

`npm run sim -- --seeds 50 --seasons 15 > (pasta temporária) sim-pt-b3.txt` terminou em 153,8 s. O `diff` direto contra `docs/simulador/fase-8.txt` acusa só as 4 linhas de cabeçalho que o `npm run` escreve na saída. Sem elas (`tail -n +5 ... | diff docs/simulador/fase-8.txt -`) o relatório é **idêntico**.

## Decisões que fogem da especificação (para o coordenador julgar)

1. **A proposta extra chega sem a opção "pechinchar".** O cartão só tem assinar e recusar. A pechincha é um sorteio de 50%, e o premium recebe esta proposta sem anúncio (`PREMIUM_WITHOUT_AD.sponsorOffer: true`): com ela, um item pago daria sorteio, contra a regra 1. Para voltar atrás, basta tirar o filtro de `choices` em `buildExtraSponsorOffer`.
2. **Uma proposta de patrocínio de cada vez.** Com outra proposta pendente, a prévia é `null`. As duas disputariam a mesma cota e a assinada por último poderia não entrar, contra o que a prévia mostrou.
3. **Proposta e recuperação só entre etapas, com a temporada aberta** (`weekend === null`, `offseason === null`, etapa pela frente). No inverno a lesão cura sozinha e um contrato que acaba na temporada não pagaria nada.
4. **Lance decidido pelo estilo do piloto (`auto`) também pode ser revisto**, e o lance revisto é sempre o último da corrida, mesmo com voltas já corridas depois dele (as voltas posteriores são descartadas). A corrida já terminada também vale (batida na última volta), desde que `completeWeekend` não tenha sido chamado.
5. **O save não marca o lance revisto** (nenhum campo novo em `MomentRecord`). Como a revisão não vale em desafio nem no semanal, o ranking não precisa da marca.
6. **`MIN_ROUNDS` ficou em `INJURY_RULES`**, não em `AD_REWARDS`, porque vale também para o parceiro da saúde.

## Pendências para os próximos pacotes

- **PT-D1, o ponto mais delicado:** entre refazer a corrida e a resposta ao lance reaberto, a store precisa lembrar que a resposta é uma revisão (o `retry` de `momentRetryCheck`), inclusive em `raceResume`. Se o jogo fechar nesse intervalo e o número se perder, a ficha foi gasta e o lance sai do sorteio da primeira tentativa. A ficha tem de ser gasta ao refazer, não ao responder: senão, refazer e recarregar vira um "desfazer" grátis para trocar de opção. O schema de `raceResume` já preserva `momentRetry` nos comandos (`passthrough`).
- Roteiro de `retryMoment()`: `momentRetryCheck(career, liveRace, raceSteps)` → `spendMomentRetryToken` e gravar → refazer com `raceSteps.slice(0, keepSteps)` como em `resumeRace` → na resposta, `advanceLap` com `momentRetry: retry`.
- O motor não vê se há corrida aberta: é a store que só deixa pedir a ficha antes da largada (`grantMomentRetryToken` confere modo e teto).
- `validateCareerIntegrity` não confere os tetos das recompensas (fichas, contadores); não mexi por ser arquivo de outro pacote e para não invalidar saves se os limites mudarem.
- `CLAUDE.md` ainda não descreve as recompensas nem a revisão de lance; `ARCHITECTURE.md` ainda não tem uma seção da Fase 9 para a loja.
- A proposta extra gasta um perfil de patrocinador do personagem; quando os perfis do porte acabam, a prévia é `null` e o botão deve sumir.
