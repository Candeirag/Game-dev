# PT-D3: a loja e o visual dentro do jogo. Relatório final

## Resumo
A Loja está pronta e testada nos dois builds. Não fiz commit, stash, checkout nem reset. Uma observação: o orquestrador gravou pontos de salvamento no meio do caminho (o último é `b99e879`), por isso parte do meu trabalho anterior já está nesses commits: `shopTexts.ts`, `playerLook.ts`, `liveries.ts`, `raceScene.ts`, `CarSprite.tsx`, `useCareer.ts`, `feedback.ts` e a primeira parte de `App.tsx`. O resto está no working tree.

Há uma falha na verificação, e ela não é da loja: `npm run check:fast` fica vermelho por 2 testes que falham por causa de `src/data/legal.ts`, da PT-D4 (detalhes em "Comandos").

## O que foi feito
- **Tela da Loja**: rota `/loja` dentro da carreira e `/menu/loja` sem carreira aberta (o "Menu principal" volta ao início; com carreira aberta, `/menu/loja` redireciona para `/loja` mantendo o `?tab=`). A tela tem três abas na URL:
  - `dinastia`: premium e "Restaurar compras". Exige a flag `premium`.
  - `visual`: o visual em uso, capacetes, macacões, pinturas ("Usar no kart"/"Usar no carro"), comemorações, número escolhido (−, campo, +, "Usar o N") e coleção ("A coleção entrega exatamente…", "Usar/Tirar a coleção"). Exige a flag `shop`.
  - `investimento`: pacotes de dinheiro do jogo com o valor por `formatMoney`, "Resta(m) N de 3 neste save" ou o motivo do motor, créditos pendentes ("Aplicar nesta carreira") e o cartão de limites. Sem carreira, mostra um aviso e os pacotes sem botão. Exige a flag `shop`.
  - Sem nenhuma das duas flags, a rota não existe e cai em `/`.
- **Fluxo de compra** (`usePurchaseFlow`), todo num único Dialog:
  - confirmação com o preço, os termos (a loja de aplicativos cobra e guarda o recibo, desistência em 7 dias) e o efeito de um reembolso;
  - depois, o PIN dos responsáveis (PinPad, tentativas restantes, bloqueio com contagem) ou o convite para criar o PIN ("Ir para Responsáveis");
  - depois, a folha da loja simulada;
  - por fim, o resultado: concluída, cancelada ("Nada foi cobrado."), pendente, falha, bloqueada pelos responsáveis.
  - `feedback('purchase')` toca só som, sem vibração.
  - "Restaurar compras" está nas abas Dinastia e Visual.
- **Folha da loja simulada** (`SandboxPurchaseSheet`): registrada na raiz por `connectSandboxPurchases`, só no build de teste com `premium` ou `shop`. Tem Confirmar e Cancelar, mais "Simular pagamento pendente" e "Simular falha". Fechar a folha conta como cancelar.
- **Visual comprado aplicado no jogo**:
  - capacete e pintura na transmissão e no desenho do carro;
  - número escolhido no lugar do número do jogo, com troca com quem já usava aquele número;
  - piloto desenhado na tela do Piloto (`PlayerFigure`: capacete, macacão e pintura nas cores da equipe quando não há pintura da loja);
  - pódio do resultado com a comemoração (`PodiumLook`, só para 1º a 3º e só com um item da loja em uso).
- **Entradas**: botão "Loja" no menu principal e item "Loja" no "Mais", os dois só com as flags.
- **Pacote de dinheiro quieto**: nenhuma tela de pressão (finanças, caminhos, vida, família, dirigente, fim de semana, cartões de história, painel, metas) cita ou linka a Loja. Isso é conferido por uma varredura estática em `tests/shopScreen.test.ts` e por um e2e em `loja.spec.ts`.

## Arquivos
**Criados (não rastreados):**
- `src/ui/screens/ShopScreen.tsx`
- `src/ui/shop/PurchaseFlow.tsx`
- `src/ui/shop/SandboxPurchaseSheet.tsx`
- `src/ui/shop/shopAccess.ts`
- `src/ui/shop/PlayerFigure.tsx`
- `tests/shopScreen.test.ts` (19 testes)
- `e2e/loja/loja.spec.ts` (7 testes)

**Criados e já nos commits de salvamento:**
- `src/ui/shop/shopTexts.ts` (no diff atual: o rótulo `'cash-pack'` virou "Dinheiro do jogo", mais formatação do Biome)
- `src/ui/shop/playerLook.ts`

**Alterados:**
- `src/ui/race/liveries.ts`, `src/ui/race/raceScene.ts`, `src/ui/components/CarSprite.tsx`, `src/ui/race/RaceBroadcast.tsx`
- `src/ui/hooks/useCareer.ts`, `src/ui/feedback/feedback.ts`
- `src/ui/App.tsx` (compartilhado; edições pontuais): o `syncLook`, as constantes `SHOP_ROUTES` e `SANDBOX_SHEET`, a rota `/menu/loja`, a rota `/loja` no CareerLayout e `<SandboxPurchaseSheet />` depois de `<AdHost />`.
- `src/ui/layout/CareerLayout.tsx`: item "Loja" no NAV, antes de Saves, condicionado à flag.
- `src/ui/screens/MainMenuScreen.tsx`: botão "Loja".
- `src/ui/screens/DriverScreen.tsx`: linha com `PlayerFigure`.
- `src/ui/components/RaceView.tsx`: `PodiumLook` na bandeirada.
- `e2e/telas.spec.ts`: teste "a Loja não existe no build de produção…".
- `e2e/loja/telas.spec.ts` (arquivo da PT-D4): import ampliado (`type Locator`, `type Page`, `SAVES`, `PIN`, `digitarPin`), helper `cartaoDaLoja` e o teste "Loja: as três abas, o caminho de uma compra e o investimento numa carreira", com 12 prints `loja-*`.
- `docs/fase-9/trabalho/andamento/pt-d3.md`

## Comandos e números
- `npx tsc -b --noEmit`: OK.
- `npx biome check` nos meus arquivos: 32 arquivos, sem correções. No repositório inteiro: 442 arquivos, limpo.
- `npx vitest run` em shopScreen, shopStore, designSystem, determinism e names: 5 arquivos, 117 de 117.
- `npm run check:fast`: lint OK, tipos OK. No Vitest, 60 de 62 arquivos passam: 1862 testes passam e **2 falham**, os dois por `src/data/legal.ts` (PT-D4):
  - `tests/balance.test.ts`: `TERMS_SUMMARY` é tratado como número de equilíbrio fora da configuração.
  - `tests/storeConfig.test.ts`: `src/data` importa a configuração da loja.
- e2e no projeto `jogo` (`e2e/telas.spec.ts` + `e2e/fluxo-principal.spec.ts`): **116 de 116** em 7,9 min. O novo teste "Loja não existe" passa, e as telas do piloto, do resultado, do menu e do "Mais" não mudaram sem as flags.
- e2e no projeto `loja` inteiro, incluindo os specs da PT-D4 (anúncios, responsáveis, telas): **38 de 38** em 1,7 min. Inclui os 7 de `loja.spec.ts` e o teste da Loja nos 4 formatos.
- Portas usadas: 4327 e 4328, com `dist-e2e-d3` e `dist-e2e-d3-loja`. Os servidores foram encerrados no fim.

## Desvios
- Criei a rota extra `/menu/loja` para a Loja abrir pelo menu principal sem carreira (o pedido falava só de `/loja`).
- A troca de número é feita só na interface (`displayCarNumber`, `chosenCarNumber`, `withChosenNumber`), sem mexer no motor nem no save. A troca é idempotente.
- `CarSprite` passou a se inscrever em `onCarArtChange` para redesenhar quando o visual muda.
- `PlayerFigure` ficou numa linha própria na tela do Piloto. Lado a lado com os anéis, ela espremia "Potencial" e "Reputação".
- O rótulo do tipo pacote de dinheiro é "Dinheiro do jogo", e não "Investimento", para não confundir com o nome da aba.
- Os e2e semeiam o responsável com `purchases: 'allowed'` e um PIN falso para pular o PIN onde ele não é o assunto. Onde o PIN é o assunto, ele é criado de verdade pela tela.
- Reaproveitei os helpers da PT-D4 (`e2e/loja/apoio-responsaveis.ts`) e o botão "Limpar as compras do aparelho" do SandboxPanel (no teste de restaurar). Também alterei o import do `e2e/loja/telas.spec.ts` da PT-D4.

## Pendências e dúvidas
- O que ficou de fora:
  - a arte gerada do momento marcante não mostra a pintura;
  - a torre não mostra números;
  - o macacão não aparece na transmissão, que é vista de cima;
  - o pódio com visual só aparece com um item da loja em uso.
- No menu principal, "Loja" é um terceiro botão de meia largura na grade de Conquistas e Hall da Fama. Funciona e passa nos testes de toque, mas pode pedir ajuste visual.
- Dependências da PT-D4: as rotas `/responsaveis` e `/menu/responsaveis`, `GUARDIAN_ROUTES` e os helpers de e2e. As 2 falhas de Vitest em `legal.ts` precisam ser resolvidas pela PT-D4 antes do `npm run check` final.
