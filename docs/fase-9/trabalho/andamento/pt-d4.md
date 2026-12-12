# PT-D4: Ajustes (responsáveis, privacidade e anúncios, restaurar compras, painel de teste), anúncio de teste e consentimento

Portas dos e2e: `E2E_PORT=4337 E2E_DIST=dist-e2e-d4 E2E_LOJA_PORT=4338 E2E_LOJA_DIST=dist-e2e-d4-loja`.

## Pronto e testado

- `src/data/legal.ts`: textos de "Privacidade e anúncios" (o que fica, o que sai, como apagar, resumo da
  política e dos termos, consentimento, contato, canal de denúncia, classificação). Não importa
  `config/store` (regra de `tests/storeConfig.test.ts`): os contatos chegam por parâmetro, e
  `src/ui/support.ts` junta os textos com `SUPPORT` (e a marca `[PREENCHER]`). Os seis nomes de texto
  entraram em `NOT_BALANCE` (`tests/balance.test.ts`).
- `src/ui/guardian/guardianText.ts` (textos puros), `src/ui/guardian/PinDialog.tsx` (`PinCheckDialog`,
  `PinSetupDialog`: criar/trocar digitando duas vezes; bloqueio com contagem). Podem servir à Loja (D3).
- `src/ui/hooks/useNow.ts`, `src/ui/monetization.ts` (`monetizationUi()`: o que aparece com as flags).
- `src/ui/screens/GuardianScreen.tsx` (`/responsaveis` na carreira, `/menu/responsaveis` no menu).
- `src/ui/screens/PrivacyScreen.tsx` (`/privacidade`, `/menu/privacidade`; abas `?tab=documentos|contato`).
- `src/ui/ads/`: `AdHost` (raiz: `connectSandboxAds`, `connectAdConsent`, cartão na virada de temporada),
  `TestAdDialog`, `AdConsentDialog`, `consent.ts` (`askAdConsent`, `watchRewardedWithConsent`,
  `interstitialWaitsForConsent`), `testAd.ts` (contas puras).
- Ajustes: `src/ui/screens/settings/StoreSettings.tsx` (três entradas no topo) e `SandboxPanel.tsx`
  (Modo de teste); `SettingsScreen.tsx` com a prop `menu`.
- `src/ui/App.tsx`: rotas novas (só com flag) e `<AdHost />`; `CareerLayout.tsx`: `inSecondary`.
- Vitest: `tests/privacyGuardian.test.ts` (29 testes, passando).
- e2e (projeto `loja`, passando): `e2e/loja/responsaveis.spec.ts` (5), `e2e/loja/anuncios.spec.ts` (4),
  apoio em `e2e/loja/apoio-responsaveis.ts` (a Loja da D3 também usa `criarPin`, `digitarPin`, `PIN`).
- `e2e/loja/telas.spec.ts`: quatro testes da D4 (a D3 pôs o dela no mesmo laço), passando nos quatro
  formatos; prints olhados (ajustes, responsáveis, privacidade nas três abas, cartão, anúncio de teste).
  Ajustes depois dos prints: link para Privacidade numa linha própria (Responsáveis) e o cartão de
  consentimento com "sem prêmio / dá para mudar" antes do texto longo (cabe sem rolar deitado).
- `npm run check:fast` passando (62 arquivos, 1864 testes). Projeto `loja` inteiro: 38 passando.
- e2e do projeto `jogo` (build normal, flags desligadas): 126 passando, 28 pulados (os specs de prints,
  que só rodam com `PRINTS=1`), nenhuma falha.

## Falta

- Nada da D4. Pendências para outros pacotes: as telas com botão de recompensa de anúncio devem chamar
  `watchRewardedWithConsent(kind)` (`src/ui/ads/consent.ts`), não `watchRewarded`, para o cartão de
  consentimento vir antes do primeiro anúncio; o aviso "Antes da próxima temporada aparece um anúncio
  curto" no fechamento usa `useInterstitialNotice()` (fora da D4).
