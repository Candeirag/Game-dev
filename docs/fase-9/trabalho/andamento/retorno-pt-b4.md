# Retorno do pacote PT-B4

PT-B4 (desafios e desafio semanal, no motor): concluído e testado. Dois dos três desafios ficaram difíceis demais com os números da especificação (detalhe em "Pendências"). Não fiz commit.

## O que foi feito

- **Atenção ao nome do campo:** a entrada é `NewCareerInput.mode?: CareerMode`, mas no save o campo é `career.gameMode` (a fundação já o criou assim, porque `career.mode` é piloto/dirigente). A especificação fala em `career.mode.kind`; o código usa `career.gameMode.kind`.
- **Criação:** sem `mode`, ou com `{ kind: 'career' }`, a carreira nasce igual à de antes (testado com `toEqual`). Em desafio, `gameMode` é gravado como cópia e uma mensagem `s1-mode` com o objetivo vai para o topo da caixa de entrada.
- **Tabelas em `src/config/balance.ts`:**
  - `CHALLENGES`: `BEFORE_AGE: 22`; `INCOME_BAND: 0` e `BOTTOM_TEAMS_SHARE: 1/3`; `TIERS_BELOW_TOP: 1` e `MIN_CASH: 0`.
  - `WEEKLY_CHALLENGE`: `WEEK_DAYS: 7`, `START_OFFSET_HOURS: 99`, `SEASONS: 1`, `SCORE: { PER_PLACE: 100, PER_POINT: 10, PER_WIN: 50 }`.
- **`src/data/challenges.ts`:** ids, textos dos três desafios e do semanal, motivos de derrota. Sem gênero; categoria só por `categoryRef`; números por parâmetro.
- **`src/engine/challenges/`:**
  - `catalog.ts`: `challengeInfo(id)` (null para id desconhecido), `challengeCatalog()`, `isChallengeId`, `bottomTeamsCount`.
  - `start.ts`: `challengeMode(id)`, `careerModeProblems`, `careerModeSeedProblem`, `poorestBirth` / `challengeBirth`, `modeWelcomeMessage`.
  - `progress.ts`: `updateCareerMode`, `challengeView`, `weeklyChallengeView`, `seasonStartBlockedReason`.
  - `weekly.ts`: `weekIndex(nowMs)`, `weekWindow(week)`, `weeklyChallengeSeed`, `weeklyMode`, `weeklyChallengeSetup`, `weeklyChallengeInput(week, { firstName, lastName, nationality, bonus? })`, `weeklyStanding`, `weeklyScoreOf`, `weeklyScore`.
- **Ligações:**
  - `completeWeekend` passa o resultado por `updateCareerMode` nos dois caminhos (piloto e dirigente). Na carreira normal devolve o mesmo objeto.
  - `startNextSeason` e `startExecutiveSeason` recusam no semanal com "O desafio semanal dura uma temporada.".
- **Regras dos desafios:**
  - O desafio é do personagem que começou a carreira (`dynasty.lineage[0]`). Se ele deixa as pistas (aposentadoria, morte, herdeiro), perdeu; o herdeiro não cumpre por ele.
  - O que cumpre é conferido antes do que perde. O resultado gravado (`won`/`failed` + `endedSeason`) não muda mais e gera mensagem na caixa de entrada.
  - Desafio cumprido ou perdido não trava a carreira (testado com carreira real que perde e joga a temporada seguinte).
  - Id de desafio desconhecido no save não quebra nada.
- **"Nascer com pouco":** `poorestBirth` troca os pais pela profissão de menor renda (a posição da sorteada escolhe a substituta, sem número do gerador), põe a ajuda da faixa 0 e mantém nas economias a variação sorteada. Cidade, aptidões e traços ficam como saíram.
- **Semanal:**
  - Semente `hashSeed('desafio-semanal', week)`, nascimento do sorteio 0, origem humilde.
  - A semana vira na segunda-feira, 0h de Brasília (3h UTC), só por aritmética sobre `nowMs`.
  - Ao fechar a temporada, `gameMode` vira `{ status: 'finished', score }`.
- **Pacote de dinheiro e recompensa de anúncio em desafio e no semanal:** confirmei que `cashPacks.ts` e `adRewards.ts` já recusam por `gameMode.kind` e testei os dois, nos três estados (desafio, desafio cumprido, semanal).
- Os ids dos desafios não entram em `ACHIEVEMENT_IDS` (testado).
- **ARCHITECTURE.md:** seção nova "Desafios e desafio semanal (Fase 9)", com o sorteio novo.

## Arquivos

Criados:
- `/home/user/Game-dev/src/data/challenges.ts`
- `/home/user/Game-dev/src/engine/challenges/catalog.ts`
- `/home/user/Game-dev/src/engine/challenges/start.ts`
- `/home/user/Game-dev/src/engine/challenges/progress.ts`
- `/home/user/Game-dev/src/engine/challenges/weekly.ts`
- `/home/user/Game-dev/src/engine/challenges/index.ts`
- `/home/user/Game-dev/tests/challenges.test.ts`
- `/home/user/Game-dev/docs/fase-9/trabalho/andamento/pt-b4.md`

Alterados (edições pequenas):
- `/home/user/Game-dev/src/config/balance.ts` (duas tabelas antes de `BALANCE_TABLES`)
- `/home/user/Game-dev/src/engine/career/createCareer.ts`
- `/home/user/Game-dev/src/engine/career/weekend.ts`
- `/home/user/Game-dev/src/engine/career/offseason.ts`
- `/home/user/Game-dev/src/engine/management/executive.ts`
- `/home/user/Game-dev/src/engine/index.ts` (`export * from './challenges'`)
- `/home/user/Game-dev/tests/balance.test.ts` (seis constantes de texto em `NOT_BALANCE`)
- `/home/user/Game-dev/ARCHITECTURE.md`

Não toquei em `adRewards.ts`, `src/engine/simulation/race`, patrocínio nem lesão.

## Testes e simulador

- `npx vitest run tests/challenges.test.ts`: 60 passando.
- `npm run check:fast`, com o código final: Biome limpo (394 arquivos), `tsc -b --noEmit` limpo, 54 arquivos de teste, 1622 testes passando e 1 pulado.
- `tests/regression.test.ts` passa sem golden novo. Não rodei `UPDATE_GOLDEN` nem `UPDATE_FIXTURES`.
- `npm run sim -- --seeds 50 --seasons 15`, rodado duas vezes (a segunda com o código final): `diff docs/simulador/fase-8.txt (pasta temporária) sim-pt-b4.txt` vazio, saída 0, 528 linhas.

## Decisões minhas que fogem da especificação ou a completam

1. **Semanal: idade, perfil e equipe são da semana.** A especificação só fixa semente, nascimento e origem. Como a equipe de estreia não é neutra, escolher a mais forte seria a jogada dominante, então os três saem de um sorteio novo: `hashSeed('desafio-semanal', week, 'piloto')`, sempre três números. `createCareer` recusa semente diferente, `birthAttempt` diferente de 0 e qualquer um dos três campos diferente. O jogador escolhe nome, nacionalidade e pontos livres. Testei que nome e país não mudam nenhum resultado de corrida.
2. **Todo desafio exige origem humilde**, não só o de nascer com pouco e o semanal. Uma origem premium mexeria no objetivo (mais dinheiro no desafio do caixa, por exemplo).
3. **`startExecutiveSeason` também recusa no semanal** (a especificação só pede `startNextSeason`). Sem isso, quem se aposentasse seguiria como dirigente. `resolveSuccession` não recusa, para ninguém ficar preso na tela de sucessão; a pontuação já está gravada.
4. **O semanal também encerra se a sucessão abrir** (acidente fatal no meio do ano), com a pontuação daquele momento.
5. **`challengeView` avalia a carreira ao vivo.** A aposentadoria não passa por `completeWeekend`, então quem se aposenta no fechamento já vê "perdido" na tela, e o save registra isso no fechamento da etapa seguinte, com `endedSeason` da temporada da saída.
6. **"Chegar" e "disputar" significam largar numa etapa** (ter resultado na corrida), não apenas assinar. No desafio do caixa vale também largar acima da categoria-alvo.
7. **O título com equipe pequena usa a força das equipes no fechamento** (`rankTeams(career.teams)`), como a conquista `mais-piloto-que-carro`. A "parte de baixo" são 3 das 10 equipes.
8. **Extras não pedidos:** `weekWindow`, `weeklyChallengeView`, `weeklyChallengeSetup`, `weeklyChallengeInput`, `challengeCatalog` e as mensagens na caixa de entrada.

## Pendências e dúvidas

- **Calibragem (decisão do dono).** Sondei com o robô, começando aos 14 anos; a sonda era temporária e foi apagada:

  | Desafio | Talento do robô | Cumpriu |
  |---|---|---|
  | `topo-antes-dos-22` | 0, 4 e 8 (20 sementes cada) | nenhum |
  | `topo-antes-dos-22` | 12 (15 sementes) | nenhum |
  | `topo-antes-dos-22` | 16 (15 sementes) | 6, nas temporadas 7 e 8 |
  | `campeao-de-equipe-pequena` | 8, assinando com equipe fraca sempre que podia (15 sementes) | nenhum, em 106 temporadas numa das 3 mais fracas |
  | `sem-vermelho` | 0 / 4 / 8 (20 sementes cada) | 2 / 4 / 14 |

  - O "topo antes dos 22" é possível, mas só com piloto bem acima do "excelente" do simulador (talento 8).
  - O título com equipe pequena não saiu nenhuma vez. A rodada com talento 12 quebrou por erro da própria sonda (assinou vaga diferente da que o investidor pagou), então não tenho esse número.
  - Mantive 22 e 1/3, como na especificação. Os números estão em `CHALLENGES`; o id `topo-antes-dos-22` carrega o 22 no nome.
- **Integridade:** `validateCareerIntegrity` não confere o modo de jogo (semanal encerrado sem pontuação, por exemplo). Não mexi em `integrity.ts`, que é de outro pacote.
- **Para a store (PT-D1):**
  - Criar com `challengeMode(id)` ou `weeklyChallengeInput(week, identidade)` + `weeklyChallengeSeed(week)`.
  - Tirar a semana de `weekIndex(Date.now())`.
  - Duas carreiras da mesma semana têm o mesmo `career.id` (`career-<semente>`).
  - Decidir se carreira de desafio ou do semanal conta para conquistas e Hall da Fama do aparelho: o motor não distingue.
- **CLAUDE.md** ainda não descreve os desafios; não mexi nele.
- Uma das rodadas da sonda (cerca de 100 s) pode ter entrado na suíte de outro agente que rodava os testes na mesma hora. O arquivo já não existe.
