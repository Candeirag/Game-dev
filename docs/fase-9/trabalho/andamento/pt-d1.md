# PT-D1: store da loja, política de anúncios e integração com a carreira (seção 12)

Sem telas: só `src/store`, uma edição pequena em `src/persistence/raceResume.ts` e os testes.

Retomado em 09/12 por outro agente (o anterior foi interrompido). Conferido contra o código.

## Pronto e testado

- `src/store/adPolicy.ts` + `tests/adPolicy.test.ts` (19 testes).
- `src/store/adLog.ts` (anotação dos anúncios e denúncias).
- `src/persistence/raceResume.ts`: campo `pendingRetry` (revisão de lance em aberto sobrevive à recarga).
- `src/store/shopStore.ts`: compra (flag → modo → PIN → ponte → aparelho → entrega), restaurar, estornos,
  crédito pendente de pacote, visual, recompensas com comprovante, anúncio entre temporadas, responsáveis,
  consentimento, denúncia, painel de teste, leituras para as telas (`usePremium`, `usePlayerLook`,
  `useRewarded`, `useMomentRetry`...). Recompensas exigem a flag `ads` (nem o premium as recebe sem ela).
- `src/store/gameStore.ts`: estornos ao abrir (`loadSlot`, `importJson`, carreira aberta), `newCareer`
  com o direito (origem, país, desafios, semanal da semana certa, sorteios a mais), `rerollBirth` e
  `saveToSlot` com o premium de verdade, `chooseBirthAttempt`, `creditCashPack`, entrega das recompensas
  só com comprovante, `retryMoment`, pontuação do semanal ao fechar, anúncio na virada da temporada.
- `tests/shopStore.test.ts` (31 testes): build normal, premium, responsáveis, anúncios (corrida aberta,
  rastreamento, notificações, comprovante, virada do ano), revisão de lance, pacotes (limite, desafio,
  crédito que não expira), estornos (visual, premium, pacote, corrida aberta), restaurar, semanal.

## Pela metade

- Verificação completa (`npm run check:fast`) e os testes vizinhos (autosave, conquistas, Hall da Fama,
  determinismo, usabilidade, offline).

## Falta

- Ligações que são das telas (fora deste pacote): `useAllowedBirthRerolls` na tela de nascimento,
  `usePlayerLook` no gancho do capacete de `src/ui/App.tsx`, o botão de rever o lance e o da ficha
  entre etapas.
