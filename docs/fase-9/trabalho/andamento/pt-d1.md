# PT-D1: store da loja, política de anúncios e integração com a carreira (seção 12)

Sem telas: só `src/store`, uma edição pequena em `src/persistence/raceResume.ts` e os testes.

Nota do coordenador (09/12): o agente anterior foi interrompido pelo limite de uso sem atualizar este
arquivo. O que existe no disco (e já está num ponto de salvamento no git):

## Escrito, ainda não conferido

- `src/store/adLog.ts` (82 linhas), `src/store/adPolicy.ts` (182 linhas) e `tests/adPolicy.test.ts`.
- `src/store/shopStore.ts` (1.055 linhas). Chama no `gameStore` cinco ações que ainda não existem
  (`settleStoreRefunds`, `creditCashPack`, `claimExtraSponsorOffer`, `claimFasterRecovery`,
  `grantMomentRetryToken`): por isso o `npx tsc -b --noEmit` falha hoje.

## Falta

- Conferir os três arquivos acima contra a seção 12 e os retornos dos pacotes (`retorno-pt-*.md`).
- `src/store/gameStore.ts`: as cinco ações acima, estornos ao abrir a carreira, `newCareer` com origem,
  país e modo, `retryMoment`, pontuação do desafio semanal, anúncio entre temporadas, premium de verdade
  nos sorteios e nos slots (inclusive recusar `saveToSlot` em slot extra sem o direito).
- `src/persistence/raceResume.ts`: a revisão de lance em aberto sobrevive a fechar o jogo.
- `tests/shopStore.test.ts`.
- Conferir `tests/autosave.test.ts`, `achievements`, `hallOfFame`, `determinism`; `npm run check:fast`.
