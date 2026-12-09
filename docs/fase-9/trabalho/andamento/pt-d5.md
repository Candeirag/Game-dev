# PT-D5: nascimento premium, modos de jogo e saves

Portas dos e2e: `E2E_PORT=4347 E2E_DIST=dist-e2e-d5 E2E_LOJA_PORT=4348 E2E_LOJA_DIST=dist-e2e-d5-loja`.

Plano (arquivos meus): `src/ui/modes/` (rotas por URL, textos, cartões do Painel, aviso de fim do
desafio), `src/ui/birth/` (origem, país, nascimentos já vistos), `src/ui/screens/ModesScreen.tsx`,
`tests/modes.test.ts`, `e2e/loja/premium.spec.ts`. Edições pequenas em `BirthScreen.tsx`,
`NewCareerScreen.tsx`, `SavesScreen.tsx`, `MainMenuScreen.tsx`, `DashboardScreen.tsx`, `chrome.tsx`,
`App.tsx`, `kit/Secret.tsx` (`LockedCard`), `components/BirthSheet.tsx` (moeda), `e2e/loja/telas.spec.ts`.

## Pronto e testado

- (compila com `npx tsc -b --noEmit`; testes ainda por escrever)

## Pela metade

- Nascimento premium: `src/ui/birth/PremiumBirth.tsx`, `src/ui/birth/birthSeen.ts`, `src/ui/screens/BirthScreen.tsx`
  (roteador + `FreeBirth` com origens bloqueadas quando a flag está ligada), `src/ui/screens/NewCareerScreen.tsx`
  (plano na URL, desafio e semanal), `src/ui/modes/modeRoutes.ts`, `src/ui/modes/modeTexts.ts`. Falta testar.
- Modos de jogo: `src/ui/screens/ModesScreen.tsx`, rota `/modos` em `App.tsx`, botão no menu principal. Falta testar.
- Cartões do Painel, resultado da semana e aviso de fim: `src/ui/modes/ModeCards.tsx`, `DashboardScreen.tsx`,
  `layout/chrome.tsx` (passo "Resultado da semana"), `App.tsx` (`ModeOutcomeHost`). Falta testar.
- Saves: `SavesScreen.tsx` lê `usePremium()`. Falta testar.

## Falta

- `tests/modes.test.ts` (Vitest).
- `e2e/loja/premium.spec.ts` e as telas novas em `e2e/loja/telas.spec.ts`.
- Rodar biome, `check:fast` e os e2e dos dois projetos.
