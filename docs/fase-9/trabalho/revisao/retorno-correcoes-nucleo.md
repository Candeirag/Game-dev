## Retorno da parte do núcleo (correções da revisão da Fase 9)

Retomei o trabalho de um agente anterior que foi interrompido. O arquivo `docs/fase-9/trabalho/revisao/correcoes-nucleo.md` já existia. Conferi no código os itens que ele dava como feitos e fechei os que faltavam: compras-3 estava pela metade, codigo-1 e compras-1 estavam por fazer. Nada foi commitado por mim. Enquanto eu trabalhava, o coordenador gravou o ponto de salvamento 322c25c, que levou minha mudança em `entitlements.ts` e em `shopStore.ts`. O resto está sem commit na árvore.

### Situação de cada achado

**compras-5 ("preço" usado para o dinheiro do jogo): corrigido pelo agente anterior; conferi no código.** `src/data/shop.ts` (`seatShareText`) agora diz "metade do custo / o custo / 2 vezes o custo". A mesma troca foi feita em `docs/legal/termos-de-uso.md`. O teste é `tests/storeConfig.test.ts`.
- Falta na tela: `src/ui/shop/shopTexts.ts:173` (`NO_CAREER_TEXTS.body`) ainda diz "uma parte do preço das vagas". Trocar por "custo".

**interface-1 (comemorações prometiam uma animação que não existe): corrigido pelo agente anterior; conferi no código.** As três descrições em `src/data/shop.ts` foram reescritas e há teste novo em `tests/shopKit.test.ts`.
- Falta na tela: o comentário de `src/ui/kit/PilotFigure.tsx:7` ainda fala em "tela de comemoração".

**interface-5 ("recuperar antes de uma lesão"): corrigido pelo agente anterior.** `src/data/legal.ts` agora diz "recuperar mais rápido de uma lesão". O teste é `tests/privacyGuardian.test.ts`.

**anuncios-3 (os documentos diziam que a loja só é consultada depois de uma compra): corrigido pelo agente anterior.** Mudou só o texto, não o comportamento: a política de privacidade, os formulários das lojas e `dataLeaving` em `legal.ts`. Há teste novo em `tests/privacyGuardian.test.ts`.

**K5 (as recompensas do premium sem anúncio pediam a flag `ads`): corrigido na store pelo agente anterior.** Mudou `watchRewarded`/`rewardedViewOf` em `src/store/shopStore.ts`. Os testes estão em `tests/shopStore.test.ts`, no bloco "recompensas que o premium recebe sem anúncio".
- Falta na tela, e sem isso a promessa do premium ainda não aparece: `BetweenRoundsRewards` e `RecoveryReward` (`src/ui/rewards/RewardCards.tsx:40` e `:127`) só aparecem com `monetizationUi().ads`. Precisam aparecer com `ads || premium`. `HeldTokenLine` e `MomentRetryOffer` continuam só com `ads`.

**K6 (gancho do anúncio entre temporadas): testado pelo agente anterior; não havia defeito.** O teste novo em `tests/shopStore.test.ts` cobre `startExecutiveSeason`, `foundTeam` e `resolveSuccession`, com o herdeiro piloto e o herdeiro dirigente.

**K7 (`sandboxResetAdConsent`): corrigido pelo agente anterior.** Mexeu em `src/persistence/guardian.ts` (`resetAdConsent`), em `src/store/shopStore.ts` e em `SandboxPanel.tsx`, nesta só a troca que a tarefa pedia. Os testes estão em `tests/guardian.test.ts` e `tests/shopStore.test.ts`.

**anuncios-1 (a política do anúncio não era conferida de novo antes de mostrar): corrigido pelo agente anterior.**
- Em `src/platform/ads.ts`, `stillAllowed` passou a ser obrigatório e existe o resultado novo `cancelled`. Na store, a conferência dupla foi feita em `watchRewarded` e em `maybeShowInterstitial`.
- Os testes estão em `tests/platformStore.test.ts` e `tests/shopStore.test.ts`, com um plugin falso cujo download fica esperando.
- Opcional na tela: com `busy.kind === 'ad'`, mostrar "Carregando anúncio…" com Cancelar.

**compras-3 (uma falha de leitura vira lista vazia e a próxima gravação apaga os créditos): corrigido.**
- Já estava no disco: a cópia `compras-do-aparelho.anterior`, `readDeviceEntitlements`, `mergeEntitlements`, `saveEntitlements(..., {backup})`, e na store a releitura com junção antes de cada ação e de cada gravação.
- Mudei `src/persistence/entitlements.ts`: a leitura só vale como boa (`ok`) quando as duas chaves foram lidas sem erro. Antes, um erro na principal com a cópia legível contava como leitura boa, e a gravação seguinte podia apagar o que só a principal guardava. Agora a leitura volta como `failed`, trazendo o que a cópia tem.
- Mudei `src/store/shopStore.ts` (`absorbStored`): junta à memória o que deu para ler mesmo numa leitura pela metade, e só passa a confiar na lista com `ok`.
- Corrigi `tests/entitlements.test.ts`: os 2 testes que estavam vermelhos esperavam uma chave só e agora esperam a principal e a cópia.
- Bloco novo em `tests/entitlements.test.ts`: os estados da leitura; gravar sem conseguir ler não apaga a cópia; as marcas de pacote só andam para a frente; o premium e os itens de visual seguem a memória; o visual e o desafio semanal juntam os dois lados.
- Bloco novo em `tests/shopStore.test.ts`, "compras do aparelho com uma leitura que falha", com erro e com arquivo "ausente" (o caso do aplicativo):
  - leitura que falha uma vez: o crédito e o premium sobrevivem à compra seguinte, e "Restaurar compras" não leva o crédito embora;
  - leitura que falha a sessão inteira: a cópia guarda tudo e a abertura seguinte devolve.
- Conferi por mutação: tirando a releitura, os 4 testes da store falham.
- Documentei em `ARCHITECTURE.md`, no item "Aparelho".
- Fica um risco pequeno, registrado: num aparelho novo, a primeira compra grava só a principal, e a cópia só nasce na gravação seguinte. Duas falhas seguidas de leitura nesse intervalo ainda perderiam essa compra.

**codigo-1 (o desafio e o semanal apagavam a carreira do slot automático): corrigido na store; o cartão fica para a tela.**
- `src/store/gameStore.ts`:
  - `newCareer(input, { replaceAutosave })`: num desafio ou no semanal, se o slot automático guarda qualquer coisa e não veio a confirmação, recusa com `AutosaveInUseError` (exportada, com `occupant` e o nome do piloto) e não grava nada.
  - Ação nova `autosaveInUse()`: devolve o `SlotInfo` do slot automático e o primeiro slot manual livre (`freeSlot`; os slots 4 a 6 só contam com o premium).
  - Ação nova `keepAutosaveInSlot()`: copia a carreira do automático para o slot livre, sem abri-la, por `loadCareer` e `saveCareer`. Sem slot livre, volta null e não grava nada.
- `src/persistence/saveService.ts`: extraí de `listSaves` a função `slotInfo(storage, slot)`. A lista não mudou de comportamento.
- Testes em `tests/shopStore.test.ts`, bloco "desafios e o slot automático" (4 testes):
  - sem confirmação, o semanal e um desafio são recusados e o automático fica intacto;
  - "guardar e começar" mantém a carreira antiga no slot 1, mesmo depois de um passo do semanal;
  - "começar mesmo assim" troca a carreira, e com o automático vazio o desafio começa sem perguntar;
  - sem slot livre nada é gravado, e sem o premium os slots 4 a 6 não contam.
- O teste antigo "com a compra: origem, país, desafios…" passou a mandar `{ replaceAutosave: true }`. Conferi por mutação.
- **Atenção, tela:** até o cartão existir, quem tem carreira no slot automático e toca em "Começar o desafio" vê só a mensagem de erro no alerta de `NewCareerScreen`. Nada se perde, mas o desafio não começa. Os e2e de hoje começam com o aparelho vazio e não passam pela trava. O cartão a fazer:
  - chamar `autosaveInUse()`; com algo lá, mostrar um cartão do kit com o resumo do piloto e o texto "O desafio usa o salvamento automático: a carreira X sai dele.";
  - três botões de mesmo peso: "Guardar no Slot N e começar" (`keepAutosaveInSlot()` e depois `newCareer(input, { replaceAutosave: true })`), "Começar mesmo assim" e "Voltar";
  - sem slot livre, o primeiro botão leva à tela Saves.
- **Decisão do dono:** a "Nova carreira" de sempre tem o mesmo defeito desde antes da Fase 9. Opções: (a) a mesma trava e o mesmo cartão; (b) ir para "O que ficou de fora" do PR. Há também a alternativa maior: um slot automático próprio para os modos.

**compras-1 (o estorno vira dívida e a virada perdoa quase toda ela): documentado; fechar o perdão é decisão do dono.**
- Reproduzi com a semente 42 no kart regional: os 3 pacotes (105 mil) gastos e estornados; a temporada fecha em −85.021; a virada perdoa R$ 70.021; o caixa fica em −15.000 e a reputação vai de 7 para 3.
- Documentei sem mudar o jogo:
  - em `docs/fase-9/pendencias.md` 2.13: a regra, os números e as opções do dono, com a pergunta ao advogado ampliada;
  - em `docs/legal/termos-de-uso.md`: a nota 3 do cabeçalho, a §11 (o perdão acima do teto por 4 pontos de reputação) e uma nota `[DONO: …]` com os números;
  - no comentário de `CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT` em `src/config/balance.ts`.
- Teste que trava a regra de hoje em `tests/cashPacks.test.ts`: na virada, mais da metade do valor estornado é perdoada, a reputação cai 4, aparece a notícia do acordo, e o save fica íntegro e jogável.
- **Decisão do dono** (muda regra de jogo e depende do advogado):
  - (a) deixar como está; os textos agora dizem a verdade;
  - (b) somar ao teto da virada o valor dos pacotes estornados; não pede versão nova do save, mas um estorno feito com o caixa positivo também sobe o teto;
  - (c) um saldo de estorno separado, nunca perdoado e sem juros; pede versão nova do save e migração.
  - Em (b) e (c), o simulador e `regression.test.ts` não mudam, porque o robô não compra.

### Arquivos alterados nesta retomada
- `src/persistence/entitlements.ts` e `src/store/shopStore.ts` (já entraram no commit 322c25c, gravado pelo coordenador)
- `src/store/gameStore.ts`
- `src/persistence/saveService.ts`
- `src/config/balance.ts` (só comentário)
- `tests/entitlements.test.ts`
- `tests/shopStore.test.ts`
- `tests/cashPacks.test.ts`
- `ARCHITECTURE.md`
- `docs/fase-9/pendencias.md`
- `docs/legal/termos-de-uso.md`
- `docs/fase-9/trabalho/revisao/correcoes-nucleo.md`

Não mexi em `src/ui` nem em `e2e`. As alterações do agente anterior já estão nos pontos de salvamento 0a40da9 e anteriores; a lista delas está em `correcoes-nucleo.md`.

### Comandos e resultados
- `npx tsc -b --noEmit`: limpo.
- `npx biome check .`: 462 arquivos, nada a corrigir. Formatei só os arquivos que mexi.
- `npx vitest run`: 64 arquivos, 1923 testes passando, 1 pulado (já existia). Antes desta retomada eram 2 testes vermelhos em `tests/entitlements.test.ts`.
- `npm run sim -- --seeds 50 --seasons 15`: idêntico byte a byte a `docs/simulador/fase-9.txt`, descontado o cabeçalho do npm. Não houve mudança no motor nem em `sim/`.
