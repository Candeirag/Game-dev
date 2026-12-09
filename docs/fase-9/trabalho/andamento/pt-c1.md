# PT-C1 — andamento

## Pronto e testado
- `src/persistence/entitlements.ts` (compras do aparelho, visual equipado, fila do desafio semanal) e
  `tests/entitlements.test.ts` (31 testes passando).
- `src/persistence/guardian.ts` (PIN, bloqueio, redefinição, `purchaseGate`, `adsGate`, consentimento, `ageBandOf`,
  leitura e gravação pela preferência `guardian`) e `tests/guardian.test.ts` (22 testes passando).
- Slots: `src/persistence/saveService.ts` (`SAVE_SLOTS` com `slot4..6`, `PREMIUM_SAVE_SLOTS`, `isPremiumSlot`,
  `SLOT_LABELS`, `visibleSlots`), `src/ui/screens/MainMenuScreen.tsx` e `SavesScreen.tsx`; 3 testes novos no fim de
  `tests/save.test.ts`.
- `tests/autosave.test.ts`: filtro `DEVICE_KEYS` (progresso + compras).
- E2E da tela de saves, do menu e das demais telas nos quatro formatos: 16 de 16.
- `npm run check:fast`: Biome limpo (407 arquivos), tipos limpos, 56 arquivos de teste, 1676 passando, 1 pulado.

## Pela metade
- (nada)

## Falta (fora deste pacote)
- A store (PT-D1) ligar `useExtraSaveSlots` (em `SavesScreen.tsx`) ao premium e recusar `saveToSlot` num slot a
  mais sem o direito.
- `README.md` ainda diz "Três slots manuais"; `CLAUDE.md` e `ARCHITECTURE.md` não descrevem as compras do
  aparelho nem os responsáveis.
