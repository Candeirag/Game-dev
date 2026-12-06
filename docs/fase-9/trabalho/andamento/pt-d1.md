# PT-D1: store da loja, política de anúncios e integração com a carreira (seção 12)

Sem telas: só `src/store`, uma edição pequena em `src/persistence/raceResume.ts` e os testes.

## Pronto e testado

- (nada ainda)

## Pela metade

- `src/store/adPolicy.ts` e `tests/adPolicy.test.ts` (começando).

## Falta

- `src/store/adLog.ts` (anotação do aparelho: último anúncio entre temporadas e denúncias).
- `src/store/shopStore.ts` e `tests/shopStore.test.ts`.
- `src/store/gameStore.ts`: estornos ao abrir a carreira, `newCareer` com origem, país e modo, `retryMoment`,
  resgates de recompensa, pontuação do desafio semanal, anúncio entre temporadas, premium de verdade nos
  sorteios e nos slots.
- `src/persistence/raceResume.ts`: a revisão de lance em aberto sobrevive a fechar o jogo.
- Conferir `tests/autosave.test.ts`, `achievements`, `hallOfFame`, `determinism`; `npm run check:fast`.
