# PT-B2: origens premium e país de nascimento (seção 8)

Atualizado a cada passo. Quem retomar: confira o que está aqui contra o código antes de continuar.

## Pronto e testado

- `ORIGIN_RULES` em `src/config/balance.ts`, calibrada (o comentário diz o que cada troca faz e o
  que a calibragem mediu).
- `src/engine/birth/origins.ts`: `applyOrigin`, `originProblems`, `originRules` e os leitores
  (reputação inicial e ganho, contatos, porte e valor de patrocinador, treino, equipamento do kart,
  mudança de polo). Exportados por `src/engine/birth/index.ts`.
- `origin` em `NewCareerInput` + validação (`src/engine/career/createCareer.ts`).
- Ganchos no motor: `offseason.ts` (reputação), `market.ts` (contatos), `sponsors.ts`,
  `story/sponsorOffer.ts`, `story/effects.ts` (porte e valor), `birth/effects.ts` (treino e valor),
  `economy.ts`, `contracts.ts`, `paths.ts`, `economy/summary.ts` (equipamento), `hubs.ts` (mudança).
  `tests/regression.test.ts` passa sem golden novo.
- Textos das origens em `src/data/birth.ts`, conforme as regras finais.
- `--origin` no simulador (`sim/cli.ts`, `sim/run.ts`, `sim/parallel.ts`, `sim/report.ts`) e os
  testes de `tests/sim.test.ts` que fixam as opções (atualizados de propósito).
- `tests/origins.test.ts` (44 testes): padrão idêntico, sorteio intacto, validação, efeitos de cada
  origem, herdeiro imune, `--origin` do simulador.
- `ARCHITECTURE.md` (parágrafo "Origens (Fase 9)" e duas linhas das tabelas) e `GAME_DESIGN.md`
  (seção "Nascimento" e a linha das limitações).
- Calibragem: relatórios finais em `docs/simulador/fase-9-origem-<id>.txt` (cinco, inclusive
  `humble`; 50 sementes, 15 temporadas, `--generations 1`). Em 100 carreiras (sementes 1 a 100):
  topo em 11 (humilde), 12 (piloto), 10 (empresários), 11 (mecânicos), 12 (outro país).
- Simulador padrão (`npm run sim -- --seeds 50 --seasons 15`): idêntico a `docs/simulador/fase-8.txt`.

- Verificação: `npm run check:fast` passou inteiro (lint, tipos, 52 arquivos de teste, 1.520 testes);
  no navegador, `e2e/telas.spec.ts` (nascimento, 4 formatos) e `e2e/fluxo-principal.spec.ts` passaram.

## Pela metade

- (nada)

## Falta

- Nada deste pacote. Fora dele: a tela de nascimento com as origens liberadas (PT-D), o direito de
  compra na store (PT-D1) e a linha de `--origin` na lista de opções do simulador em `CLAUDE.md`
  (do coordenador).
