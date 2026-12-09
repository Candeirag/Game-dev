# PT-D1: store da loja, política de anúncios e integração com a carreira (seção 12)

Sem telas: só `src/store`, uma edição pequena em `src/persistence/raceResume.ts` (já feita) e os testes.

Retomado em 09/12 por outro agente (o anterior foi interrompido). Conferido contra o código.

## Pronto e testado

- `src/store/adPolicy.ts` + `tests/adPolicy.test.ts` (19 testes passando).
- `src/store/adLog.ts` (anotação dos anúncios e denúncias).
- `src/persistence/raceResume.ts`: campo `pendingRetry` (revisão de lance em aberto sobrevive à recarga).

## Pela metade

- `src/store/shopStore.ts`: escrito; em revisão (comprovante de recompensa, `loadedFrom` no módulo).
- `src/store/gameStore.ts`: ações da loja, estornos ao abrir, `newCareer` com direito, `retryMoment`,
  semanal, anúncio entre temporadas, premium nos sorteios e nos slots.

## Falta

- `tests/shopStore.test.ts`.
- Conferir `tests/autosave`, `achievements`, `hallOfFame`, `determinism`; `npm run check:fast`.
