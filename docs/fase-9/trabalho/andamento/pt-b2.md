# PT-B2: origens premium e país de nascimento (seção 8)

Atualizado a cada passo. Quem retomar: confira o que está aqui contra o código antes de continuar.

## Pronto e testado

- `ORIGIN_RULES` em `src/config/balance.ts` (números de partida, ainda sem calibrar).
- `src/engine/birth/origins.ts`: `applyOrigin`, `originProblems`, `originRules` e os leitores
  (reputação inicial e ganho, contatos, porte e valor de patrocinador, treino, equipamento do kart,
  mudança de polo). Exportados por `src/engine/birth/index.ts`.
- `origin` em `NewCareerInput` + validação (`src/engine/career/createCareer.ts`).
- Ganchos no motor: `offseason.ts` (reputação), `market.ts` (contatos), `sponsors.ts`,
  `story/sponsorOffer.ts`, `story/effects.ts` (porte e valor), `birth/effects.ts` (treino e valor),
  `economy.ts`, `contracts.ts`, `paths.ts`, `economy/summary.ts` (equipamento), `hubs.ts` (mudança).
  `tests/regression.test.ts` passa sem golden novo.
- Textos das origens em `src/data/birth.ts` (rever depois da calibragem).
- `--origin` no simulador (`sim/cli.ts`, `sim/run.ts`, `sim/parallel.ts`, `sim/report.ts`) e os
  testes de `tests/sim.test.ts` que fixam as opções (atualizados de propósito).

- `tests/origins.test.ts` (44 testes passando): padrão idêntico, sorteio intacto, validação, efeitos
  de cada origem, herdeiro imune, `--origin` do simulador.

- `ARCHITECTURE.md`: parágrafo "Origens (Fase 9)" e as duas linhas das tabelas.

## Pela metade

- Calibragem (roteiros em `/tmp/claude-0/s/765227279595/scratchpad`: `calib-b2.sh`, `calib2-b2.sh`,
  `compara-b2.py`, `soma-b2.py`). Em 100 carreiras (sementes 1 a 100, 15 temporadas, 1 geração):
  humilde Elite 39 / Grand Prix 11; piloto 40 / 12; empresários (economias ×1,5, +2 temporadas de
  ajuda) 45 / 10; mecânicos (treino ×1,03) 50 / 12; outro país 42 / 12. A amostra oscila uns 5 a 7 na
  Elite de uma rodada para outra. Em teste: mecânicos com treino ×1,02.

## Falta

- Gravar os relatórios finais em `docs/simulador/fase-9-origem-<id>.txt` (50 sementes, 15 temporadas,
  `--generations 1`, um por origem, inclusive `humble`).
- Conferir: `diff docs/simulador/fase-8.txt` do simulador padrão (tem de sair idêntico).
- Rever os textos de `src/data/birth.ts` e `GAME_DESIGN.md` (linhas das origens) com os números finais.
- `npm run check:fast` no fim.
