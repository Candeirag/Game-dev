# PT-B2: origens premium e país de nascimento (seção 8)

Atualizado a cada passo. Quem retomar: confira o que está aqui contra o código antes de continuar.

## Pronto e testado

- (nada ainda)

## Pela metade

- `ORIGIN_RULES` em `src/config/balance.ts` e `src/engine/birth/origins.ts` (em escrita).

## Falta

- `origin` em `NewCareerInput` + validação (`src/engine/career/createCareer.ts`).
- Ganchos: reputação inicial e ganho de reputação (`offseason.ts`), contatos (`market.ts`), escada de
  patrocinadores (`sponsors.ts`, `story/sponsorOffer.ts`, `story/effects.ts`), treino
  (`birth/effects.ts`), equipamento do kart (`economy.ts`), mudança de polo (`hubs.ts`).
- Textos das origens em `src/data/birth.ts`.
- `--origin` no simulador (`sim/cli.ts`, `sim/run.ts`, `sim/parallel.ts`, `sim/report.ts`) e os
  testes de `tests/sim.test.ts` que fixam as opções.
- `tests/origins.test.ts`.
- Calibragem e relatórios `docs/simulador/fase-9-origem-<id>.txt`.
- Conferir: `diff docs/simulador/fase-8.txt` do simulador padrão (tem de sair idêntico).
