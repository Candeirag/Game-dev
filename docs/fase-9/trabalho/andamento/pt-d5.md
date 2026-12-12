# PT-D5: nascimento premium, modos de jogo e saves

Portas dos e2e: `E2E_PORT=4347 E2E_DIST=dist-e2e-d5 E2E_LOJA_PORT=4348 E2E_LOJA_DIST=dist-e2e-d5-loja`.

Plano (arquivos meus): `src/ui/modes/` (rotas por URL, textos, cartões do Painel, aviso de fim do
desafio), `src/ui/birth/` (origem, país, nascimentos já vistos), `src/ui/screens/ModesScreen.tsx`,
`tests/modes.test.ts`, `e2e/loja/premium.spec.ts`. Edições pequenas em `BirthScreen.tsx`,
`NewCareerScreen.tsx`, `SavesScreen.tsx`, `MainMenuScreen.tsx`, `DashboardScreen.tsx`, `chrome.tsx`,
`App.tsx`, `kit/Secret.tsx` (`LockedCard`), `components/BirthSheet.tsx` (moeda), `e2e/loja/telas.spec.ts`.

## Pronto e testado

- Nascimento premium (`/new`): `src/ui/birth/PremiumBirth.tsx` (origem, país, nascimentos já vistos, desafio e
  semanal), `src/ui/birth/birthSeen.ts`, roteador e `FreeBirth` em `src/ui/screens/BirthScreen.tsx` (origens
  bloqueadas com "Faz parte do Dinastia", Loja e família humilde com o mesmo peso; flag desligada: como antes),
  plano na URL (`src/ui/modes/modeRoutes.ts`), formulário do piloto com plano, desafio e semanal
  (`src/ui/screens/NewCareerScreen.tsx`), moeda do país na ficha (`BirthSheet.tsx`), `LockedCard.note` (`kit/Secret.tsx`).
- Modos de jogo (`/modos`): `src/ui/screens/ModesScreen.tsx`, rota em `App.tsx`, botão no menu principal.
- Dentro do desafio: `src/ui/modes/ModeCards.tsx` (cartão do Painel, semanal em andamento, resultado da semana,
  aviso de fim), `src/ui/modes/modeOutcome.ts`, `DashboardScreen.tsx`, passo "Resultado da semana" em `layout/chrome.tsx`.
- Saves: `SavesScreen.tsx` lê `usePremium()`; slot a mais com carreira sempre aparece (carregar, exportar, apagar).
- Testes: `tests/modes.test.ts` (15), `e2e/loja/premium.spec.ts` (8), teste novo em `e2e/loja/telas.spec.ts`
  (4 formatos), saves `e2e/loja/saves/*.json`. `npm run check:fast` verde; projeto `loja` inteiro verde (59);
  projeto `jogo` com 126 aprovados e 1 instável (corrida em 1180×820, passou ao repetir).

## Pela metade

- (nada)

## Falta

- Fora do pacote (telas de outro pacote): a tela Carreira no fechamento do semanal ainda oferece "Assinar" (o
  motor recusa com "O desafio semanal dura uma temporada."), e o Fim de semana diz "Ver propostas" com o
  semanal fechado.
