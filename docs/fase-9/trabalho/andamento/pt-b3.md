# PT-B3: recompensas de anúncio e revisão de lance (motor)

## Pronto e testado

- `PlayerRaceInput.momentRetry` (`src/engine/simulation/race/types.ts`) e o sorteio `'moment-retry'`
  em `resolveMoment` (`race/moments.ts`). Sem o campo, nada muda: `tests/moments.test.ts`,
  `tests/regression.test.ts` (sem golden novo) e `tests/determinism.test.ts` passam.
- Números da lesão em `INJURY_RULES` (`src/config/balance.ts`), lidos por `rollInjury` e
  `shortenInjury` (`src/engine/career/condition.ts`) e pelo parceiro da área da saúde
  (`roundEffects.ts`), sem mudar valores (a regressão passa).
- `src/engine/shop/adRewards.ts` (proposta extra sem pechincha, recuperação, ficha de revisão,
  `momentRetryCheck`), exportado por `src/engine/index.ts`.
- `tests/adRewards.test.ts`: 42 testes passando (`npx vitest run tests/adRewards.test.ts`).
- `ARCHITECTURE.md`: os sorteios `moment-retry` (seção dos lances) e `ad-sponsor-offer` (lista da
  Fase 5).
- Simulador `--seeds 50 --seasons 15`: relatório idêntico a `docs/simulador/fase-8.txt` (tirando as
  4 linhas de cabeçalho que o `npm run` escreve na saída).

## Pela metade

- (nada)

## Falta

- Nada neste pacote. Última conferência: `npx vitest run` inteiro com 55 arquivos e 1622 testes
  passando, `npx tsc -b --noEmit` limpo e o Biome limpo nos arquivos do pacote.
- Para quem vem depois (fora do PT-B3):
  - a store (PT-D1) precisa lembrar, entre refazer a corrida e a resposta ao lance reaberto, que a
    resposta é uma revisão (o número `retry` de `momentRetryCheck`), inclusive na retomada de corrida
    interrompida (`raceResume`): sem o número, o lance sai do sorteio da primeira tentativa;
  - o motor não vê se há corrida aberta: é a store que só deixa pedir a ficha antes da largada;
  - `validateCareerIntegrity` não confere os tetos das recompensas (fichas, contadores);
  - `CLAUDE.md` ainda não descreve as recompensas nem a revisão de lance.
