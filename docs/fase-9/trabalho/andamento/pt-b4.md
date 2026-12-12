# PT-B4: desafios e desafio semanal, no motor

## Pronto e testado

- `src/config/balance.ts`: tabelas `CHALLENGES` e `WEEKLY_CHALLENGE` (antes de `BALANCE_TABLES`).
- `src/data/challenges.ts`: ids e textos (sem gênero; categoria só por `categoryRef`).
- `src/engine/challenges/` (`catalog.ts`, `weekly.ts`, `start.ts`, `progress.ts`, `index.ts`),
  exportado por `src/engine/index.ts`.
- `src/engine/career/createCareer.ts`: `NewCareerInput.mode`, validação, semente do semanal,
  `challengeBirth`, mensagem do objetivo, `gameMode`.
- `src/engine/career/weekend.ts`: `completeWeekend` passa por `updateCareerMode`.
- `src/engine/career/offseason.ts` e `src/engine/management/executive.ts`: recusa da 2ª temporada no
  desafio semanal (`seasonStartBlockedReason`).
- `tests/balance.test.ts`: constantes de `src/data/challenges.ts` em `NOT_BALANCE`.
- `tests/challenges.test.ts`: 60 testes (`npx vitest run tests/challenges.test.ts`).
- `ARCHITECTURE.md`: seção "Desafios e desafio semanal (Fase 9)", com o sorteio `desafio-semanal`.
- `npm run check:fast` inteiro: Biome limpo, tipos limpos, 54 arquivos de teste, 1622 testes passando
  e 1 pulado; `tests/regression.test.ts` sem golden novo.
- Simulador `--seeds 50 --seasons 15` com o código final: idêntico a `docs/simulador/fase-8.txt`
  (diff vazio; saída em `/tmp/claude-0/s/765227279595/scratchpad/sim-pt-b4.txt`).

## Pela metade

- (nada)

## Falta

- Nada neste pacote. Para quem vem depois:
  - a store (PT-D1) cria a carreira com `mode` (`challengeMode(id)` ou `weeklyChallengeInput`, com a
    semente de `weeklyChallengeSeed`), tira a semana de `weekIndex(Date.now())` e lê `challengeView`,
    `weeklyChallengeView` e `weeklyScore`;
  - calibragem (decisão do dono): com o robô, o "topo antes dos 22" só foi cumprido com talento 16
    (6 de 15; nenhum com 0, 4, 8 e 12) e o título por uma das 3 equipes mais fracas não saiu em 106
    temporadas com talento 8. Os números estão em `CHALLENGES` (`BEFORE_AGE`, `BOTTOM_TEAMS_SHARE`);
  - `validateCareerIntegrity` não confere o modo de jogo (semanal encerrado sem pontuação, por
    exemplo);
  - `CLAUDE.md` ainda não descreve os desafios.
