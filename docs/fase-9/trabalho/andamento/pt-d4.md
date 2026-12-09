# PT-D4: Ajustes (responsáveis, privacidade e anúncios, restaurar compras, painel de teste), anúncio de teste e consentimento

Portas dos e2e: `E2E_PORT=4337 E2E_DIST=dist-e2e-d4 E2E_LOJA_PORT=4338 E2E_LOJA_DIST=dist-e2e-d4-loja`.

## Pronto (compila, Biome limpo; falta teste)

- `src/data/legal.ts`: textos de "Privacidade e anúncios" (o que fica, o que sai, como apagar, resumo da
  política e dos termos, consentimento, contato, canal de denúncia, classificação) com `[PREENCHER]` de `SUPPORT`.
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

## Pela metade

- Testes unitários (`tests/legal.test.ts`, `tests/guardianUi.test.ts`).

## Falta

- e2e: `e2e/loja/telas.spec.ts` (outro agente cria), `responsaveis.spec.ts`, `anuncios.spec.ts`.
- Prints olhados; `npm run check:fast`; e2e nos dois projetos.
