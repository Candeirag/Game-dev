# Retorno do pacote PT-C1

PT-C1 (compras do aparelho, visual equipado, responsáveis e slots, seção 10) está completo e testado. Não fiz commit. O `npm run check:fast` passou inteiro: Biome limpo em 407 arquivos, tipos limpos, 56 arquivos de teste, 1676 testes passando e 1 pulado.

Não havia `pt-c1.md` quando comecei: o pacote foi feito do zero nesta rodada.

## O que fiz

**`src/persistence/entitlements.ts` (novo)**
- Formato da seção 10, na chave `ENTITLEMENTS_KEY = 'compras-do-aparelho'`.
- `loadEntitlements(storage)` nunca trava e lê parte por parte: uma compra estragada não leva as outras, e um visual ou pontuação ilegível volta ao padrão sem apagar as compras. Raiz ilegível ou de outra versão vira vazio.
- `saveEntitlements(storage, ent)` grava só essa chave.
- Funções puras: `ownsPremium`, `ownedProducts`, `ownedItems` (expande coleções), `recordPurchase`, `markRefunded`, `reconcileWithStore`, `pendingCashCredits`, `markCashApplied`, `cashRefundsFor`, `unsettledCashRefunds`, `markSettled`, `equip`, `canEquip`, `numberChoiceRange`, `sanitizeLoadout`, `recordWeeklyScore`, `weeklyBest`, `markScoresReported`, `gameProductId`, `parseEntitlements`, `emptyEntitlements`.
- Toda função devolve o mesmo objeto quando nada muda, para a store gravar só quando a referência mudar.
- Regras cobertas:
  - a mesma transação nunca entra duas vezes, nem reativa uma compra estornada;
  - "Restaurar compras" manda nos não consumíveis;
  - estorno tira o direito e o visual equipado volta ao padrão;
  - premium estornado deixa de valer;
  - crédito de pacote ainda não aplicado não some (nenhuma função recebe data para decidir isso);
  - arquivo editado à mão não equipa o que não foi comprado.

**`src/persistence/guardian.ts` (novo)**
- Estado da seção 10, na preferência `guardian` (`readGuardian`, `writeGuardian`, com o espelho de `preferences.ts`).
- `parseGuardian` lê campo a campo e cai no lado que protege.
- PIN de 4 dígitos guardado como `cyrb53` com sal de `createRng(hashSeed(agora, 'pin'))`; o comentário diz que é barreira, não segurança.
- `checkPin` conta os erros; na 5ª tentativa bloqueia por `LOCK_SECONDS`, e durante o bloqueio nem o PIN certo passa.
- `requestPinReset`, `pinReset` e `createPin`: o pedido só abre o prazo; o PIN antigo e as restrições continuam valendo, e o PIN novo não muda as restrições.
- Também: `changePin`, `setGuardianRules` (pede o PIN), `purchaseGate`, `adsGate`, `setAdConsent` (sem PIN), `ageBandOf`, `pinLockedUntil`, `isValidPin`.
- `AgeBand = 'child' | 'teen' | 'adult' | 'unknown'` é exportado daqui. As datas chegam por parâmetro.

**Slots**
- `SAVE_SLOTS` ganhou `slot4`, `slot5` e `slot6` no fim.
- Exportei `PREMIUM_SAVE_SLOTS`, `isPremiumSlot`, `SLOT_LABELS` (agora num lugar só, em `saveService.ts`) e `visibleSlots(slots, extraSlots)`.
- `SavesScreen.tsx`: importa `SLOT_LABELS`; slot extra vazio não aparece sem o direito; "Salvar aqui" some dos slots extras sem o direito; carregar, exportar e apagar continuam.
- O direito hoje é a função local `useExtraSaveSlots()`, que devolve `false`. A onda de interface troca por `usePremium`.
- `MainMenuScreen.tsx`: importa `SLOT_LABELS` e usa `visibleSlots(slots, false)`.

## Arquivos

- Criados: `src/persistence/entitlements.ts`, `src/persistence/guardian.ts`, `tests/entitlements.test.ts`, `tests/guardian.test.ts`, `docs/fase-9/trabalho/andamento/pt-c1.md`.
- Alterados:
  - `src/persistence/saveService.ts`
  - `src/ui/screens/MainMenuScreen.tsx`
  - `src/ui/screens/SavesScreen.tsx`
  - `tests/save.test.ts` (dois imports e um `describe` novo no fim, com 3 testes)
  - `tests/autosave.test.ts` (o filtro virou `DEVICE_KEYS = [PROGRESS_KEY, ENTITLEMENTS_KEY]`, de propósito)

## Testes rodados

- `npx vitest run tests/entitlements.test.ts`: 31 de 31. Inclui compras que sobrevivem a `deleteSave` em todos os slots e o fluxo com o motor (`applyCashPack`, `refundCashPacks`).
- `npx vitest run tests/guardian.test.ts`: 22 de 22.
- `npx vitest run tests/save.test.ts tests/autosave.test.ts tests/device.test.ts tests/designSystem.test.ts tests/hallOfFame.test.ts`: 245 de 245.
- `npx vitest run tests/determinism.test.ts tests/offline.test.ts tests/storeConfig.test.ts tests/balance.test.ts`: 71 de 71.
- E2E, projeto `jogo`, `e2e/telas.spec.ts` com `--grep "saves|demais telas|menu inicial"` nos quatro formatos: 16 de 16. Usei portas e pastas próprias (`E2E_PORT=4337`, `E2E_LOJA_PORT=4338`, build na pasta temporária) para não disputar o `dist` com outros agentes.
- `npx tsc -b --noEmit` e `npx biome check` nos meus arquivos: limpos.
- `npm run check:fast`: passou, com os números do começo.

## Decisões que fogem da especificação

1. **`cashRefundsFor(ent, careerId)` devolve todos os estornos daquela carreira, inclusive os já acertados.** A mesma carreira pode estar em outro slot, no backup ou num arquivo exportado, e cada cópia precisa devolver o dinheiro. O `refundCashPacks` do motor ignora o que o save já devolveu, então repetir não desconta duas vezes. O PT-D1 deve chamar sempre que abrir a carreira e comparar a referência devolvida para saber se mudou. O que ainda não foi descontado de cópia nenhuma está em `unsettledCashRefunds(ent)`.
2. **`reconcileWithStore(ent, restored, now)` tem um terceiro parâmetro**, a data das compras que o aparelho não conhecia. Ela ignora consumíveis e produtos desconhecidos. Só deve ser chamada com uma consulta que deu certo: lista vazia por falta de rede tiraria os direitos.
3. **`markCashApplied(ent, transactionId, careerId)` é função nova**, necessária para preencher `careerId`. A store deve aplicar na carreira e gravar o save antes de marcar.
4. **Ids de produto das lojas são aceitos.** `recordPurchase` e `reconcileWithStore` convertem `appleId` e `googleId` (com sublinhado) para o id do jogo. A ponte do PT-C2 já devolve o id do jogo; é só defesa.
5. **`purchaseGate` com adulto e PIN criado devolve `needs-pin`** quando a regra é `ask`. Li "adulto sem bloqueio" do jeito mais protetor: quem criou o PIN quis a barreira. Adulto sem PIN no aparelho: `free`. Regra `allowed`: `free` para todos. `blocked`: `blocked` para todos.
6. **Toda mudança de restrição pede o PIN**, inclusive para restringir mais. O padrão de anúncios é `allowed`, mas `adsGate` só libera com consentimento `granted`.
7. **`adsGate` não lê `AD_POLICY.CONSENT_MODEL`.** No modelo `notice`, a store grava `granted` depois de mostrar o aviso.
8. **Menu principal esconde sempre o slot extra vazio**, mesmo de quem tiver o premium (dali só se carrega). Isso é uma linha a mais que "só o import"; sem ela, o menu ganharia três linhas "Vazio" para todo mundo.
9. **`ageBandOf(signal)`** traduz o retorno de `readAgeSignal` do PT-C2 para `AgeBand`: sem faixa, `unknown`.

## Pendências e dúvidas

- **`saveToSlot` não confere o direito.** `gameStore.ts` não é deste pacote; hoje só a tela esconde o botão. O PT-D1 precisa recusar gravação em `PREMIUM_SAVE_SLOTS` sem `usePremium()`.
- **Documentos desatualizados.** `README.md` (linha 96) ainda diz "Três slots manuais"; `CLAUDE.md` e `ARCHITECTURE.md` não descrevem as compras do aparelho nem os responsáveis. Não mexi.
- **Crédito duplicado em caso raro.** Se o jogo fechar depois de `applyCashPack` e antes de `markCashApplied`, o crédito continua pendente. Na mesma carreira o motor não credita de novo; aplicado a outra carreira, entraria duas vezes.
- **Reinstalar o jogo apaga o PIN e as compras guardadas.** "Restaurar compras" devolve premium e visual; um crédito de pacote ainda não aplicado não tem como voltar sem servidor.
- **Arquivo de compras de versão futura** é lido como vazio e seria sobrescrito na gravação seguinte. É o mesmo comportamento de `progress.ts`.
- **Fila do ranking.** `markScoresReported(ent, enviados)` encaixa no que `reportScores` do PT-C2 devolve. A fila guarda uma pontuação por semana, a melhor.
- **O espaçamento de 12 px da `SavesScreen` ficou como estava**: não troquei os passos `3` da tela, para não mudar o layout; a contagem de `tests/designSystem.test.ts` não subiu.
