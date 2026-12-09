# Retorno do pacote PT-D2

PT-D2 (componentes novos do kit e o piloto desenhado) está pronto e testado. Não fiz commit. Retomei o pacote de um agente interrompido: do que ele deixou só existia o token `--layer-dialog` em `src/ui/tokens.css` (já gravado num ponto de salvamento); o `Dialog.tsx` "em escrita" não estava no disco, então escrevi tudo.

## O que fiz

Tudo sai por `@/ui/kit` e nenhum componente importa store, plataforma, persistência ou motor.

**`Dialog`** (`src/ui/kit/Dialog.tsx`)
- Propriedades: `open`, `onClose`, `title`, `kicker?`, `children`, `actions?`, `dismissable = true`, `closable = true`, `fullscreen = false`, `size = 'md'` (`sm | md | lg`), `closeLabel = 'Fechar'`, `className?`.
- É `role="dialog"` com `aria-modal`, nomeado pelo título, desenhado por portal no `body`, na camada `z-(--layer-dialog)` (60).
- O foco entra sem rolar a página (no elemento com `data-autofocus`, senão no próprio diálogo), fica preso com Tab e volta para quem abriu.
- O resto da página fica `inert` e a rolagem de trás trava.
- Esc e o botão fecham; toque fora fecha, menos com `dismissable={false}`.
- `closable={false}` deixa o botão de fechar visível e desativado e o Esc sem efeito (para a contagem do anúncio).
- As ações do pé ficam todas com a mesma largura. O peso igual entre aceitar e recusar depende também de a tela usar a mesma variante de botão nas duas; o componente não impõe isso.
- `fullscreen`: fundo opaco, margens de segurança, botão "Fechar" de 48 px com a palavra.
- Diálogos empilhados funcionam (PIN sobre a confirmação de compra): só o de cima responde ao teclado.
- Entrada por opacidade mais `--enter-shift`, que é zero com "reduzir movimento".
- Exporta também `dialogTabTarget` (pura, testada).

**`PinPad`** (`src/ui/kit/PinPad.tsx`)
- Controlado: `value`, `onChange`, `onComplete?`, `length` (obrigatório; a tela passa `GUARDIAN_RULES.PIN_LENGTH`), `label`, `hint?`, `error?`, `locked?`, `disabled?`, `autoFocus?`, `className?`.
- Teclas de 64×44 px com 8 px entre elas; dígitos viram pontos; o leitor de tela ouve só a contagem.
- Erro (triângulo) e bloqueio (cadeado) em `role="alert"`; bloqueado, as 11 teclas ficam `disabled`.
- Teclado físico: algarismos e Backspace/Delete, quando o foco está no teclado ou numa tecla. Sem `<input>` e sem `autofocus`; `autoFocus` só marca `data-autofocus` para o `Dialog`.
- Por consulta de contêiner, com largura suficiente os pontos vão para a esquerda das teclas: o diálogo do PIN cabe em 844×390.
- Exporta `pinAfterKey` e `pinKeyFromKeyboard` (puras, testadas).

**`PriceTag`, `ShopCard`, `SandboxBanner`** (`src/ui/kit/Shop.tsx`)
- `PriceTag({ price: string | null, label = 'Preço', reference?, size? })`: mostra o texto da loja como veio; `reference` acrescenta "Preço de referência do modo de teste"; `null` vira "Indisponível agora". Não formata número e não importa o formatador do dinheiro do jogo (há teste).
- `ShopCard({ preview?, kind?, name, description?, includes, includesLabel?, price, priceReference?, state, action?, secondaryAction?, note?, className? })`.
  - `state`: `'available' | 'owned' | 'equipped' | 'blocked'`, com selo de palavra e ícone ("Comprado", "Em uso", "Bloqueado" mais a frase dos responsáveis).
  - Comprado ou em uso, o preço some.
  - Ações são `{ label, onClick, disabled?, variant? }`, botão secundário por padrão.
- `SandboxBanner({ detail?, className? })`: "Modo de teste: nada é cobrado", sobre a `LowerThird` do kit (âmbar, frasco).

**`PilotFigure`, `LiveryPreview`, `CelebrationPreview`** (`src/ui/kit/PilotFigure.tsx`)
- SVG puro, sem imagem externa.
- `PilotFigure({ helmet: FigurePaint | null, suit: ShopPaint | null, size = 96, label? })`: piloto de frente, quadrado.
- `LiveryPreview({ vehicle: 'kart' | 'car', livery: ShopPaint | null, helmet?, size = 96, label? })`: visto de cima, bico à direita, altura igual à metade da largura.
- Os quatro padrões da loja (`stripe`, `halves`, `flame`, `checker`) são desenhados nas quatro peças, usando também a cor de detalhe.
- O capacete aceita os enfeites das conquistas (`star`, `drops`, `chevron`) por `helmetPaint(design)`.
- `null` usa `DEFAULT_HELMET_PAINT`, `DEFAULT_SUIT_PAINT` e `DEFAULT_LIVERY_PAINT` (tokens: grafite com vermelho).
- Com `label` é `role="img"`; sem, `aria-hidden`.

**Catálogo**
- Cinco seções novas em `CatalogScreen.tsx`: "Diálogo (modal)", "Teclado de PIN", "Etiqueta de preço e tarja do modo de teste", "Cartão de produto", "Piloto e pinturas desenhados".
- As demonstrações ficam em `src/ui/dev/ShopKitDemos.tsx` e cobrem os estados: compra, pergunta sem toque fora, PIN (inclusive sobre a compra), anúncio em tela cheia com contagem; PIN com erro e bloqueado; os quatro estados do cartão; todos os itens pintados e as comemorações.

## Arquivos

- Criados: `src/ui/kit/Dialog.tsx`, `src/ui/kit/PinPad.tsx`, `src/ui/kit/Shop.tsx`, `src/ui/kit/PilotFigure.tsx`, `src/ui/dev/ShopKitDemos.tsx`, `tests/shopKit.test.ts`.
- Alterados: `src/ui/kit/index.ts` (exportações no fim), `src/ui/dev/CatalogScreen.tsx` (um import, `SandboxBanner` na lista do kit, 5 seções antes de "Momento marcante"), `docs/fase-9/trabalho/andamento/pt-d2.md`.
- `src/ui/tokens.css` já tinha o `--layer-dialog: 60` do agente anterior; conferi e não mexi.

## Testes e resultados

- `npx vitest run tests/shopKit.test.ts`: 27 de 27. O Vitest roda em Node e só lê `.test.ts`, então os componentes são desenhados com `renderToStaticMarkup`, mais as funções puras e algumas travas de fonte.
- `npm run check:fast`: Biome limpo em 409 arquivos, tipos limpos, 58 arquivos de teste, 1766 passando e 1 pulado.
- Comportamento no navegador (catálogo no `npm run dev -- --port 4391`, roteiro fora do repositório): 81 conferências passando, com e sem "reduzir movimento". Cobre foco, Tab, Esc, toque fora, `dismissable`, `closable`, inerte, rolagem travada, empilhados, teclado físico, PIN errado, bloqueio, 44/8 px e tela cheia.
- Medidas do `conferirTela` de `e2e/apoio.ts` aplicadas às seções novas e aos quatro diálogos, nos quatro formatos: sem achados.
- Prints olhados em 844×390, 390×844 e 1180×820.
- `E2E_PORT=4392 E2E_DIST=dist-e2e-d2 E2E_LOJA_PORT=4393 E2E_LOJA_DIST=dist-e2e-d2-loja npx playwright test e2e/telas.spec.ts -g "catálogo de componentes|ajustes" --project jogo --trace off`: 6 de 6. O build de produção compila e o catálogo continua fora dele.
- Servidores derrubados e pastas `dist-e2e-d2*` apagadas.

Dois defeitos apareceram só no navegador e foram corrigidos:
1. O efeito do diálogo rodava antes de a camada montar, então Esc e foco não funcionavam.
2. Com dois diálogos fechando juntos, o foco se perdia.

Uma rodada da conferência falhou uma vez porque o servidor de desenvolvimento recarregou a página no meio (o log registra "page reload" de `ios/App/App/public/index.html`); nas quatro rodadas seguintes passou.

## Decisões que fogem da especificação

1. **`role="dialog"` na camada inteira** (fundo mais chapa), não só na chapa. É o mesmo desenho do "Mais telas"; sem isso, `escondidoNoRodape` do e2e trataria a camada fixa como barra do rodapé.
2. **Duas propriedades para fechar**: `dismissable` (toque fora) e `closable` (botão desativado e Esc sem efeito). A tarefa pedia só a primeira; a segunda atende ao anúncio com recompensa.
3. **`CelebrationPreview` é extra**: prévia parada das três comemorações, para o cartão da loja ter prévia de todo tipo de item. O "Número à escolha" pode usar o `NumberPlate` que já existe.
4. **`Shop.tsx` reúne três componentes** (`PriceTag`, `ShopCard`, `SandboxBanner`) num arquivo.
5. **Sem formatador de preço no kit**: `PriceTag` recebe o texto pronto. Formatar `referencePriceBRL` no modo de teste fica com a loja simulada (`products()` devolve `price: string`, seção 11). Não conferi se o `src/platform/purchases.ts` do PT-C2 já faz isso.
6. **Teste de comportamento não versionado**: o catálogo só existe no servidor de desenvolvimento e `e2e/loja/` é de outros pacotes. Foco preso, Esc e toque fora ficam, no repositório, só com as travas de fonte de `tests/shopKit.test.ts`.

## Pendências para as telas (D3 a D6)

- **`LockedCard`** (`src/ui/kit/Secret.tsx`) ainda diz, só para leitor de tela, "disponível na versão premium, ainda sem compra". Não mexi; quem ligar a compra do premium no nascimento troca.
- **Seletor de diálogo nos e2e**: `page.locator('[aria-modal="true"]')` ou `getByRole('dialog', { name: título })`. Fundo inerte sai do `getByRole`, mas o `DecisionBar` da corrida também é `role="dialog"`.
- **Prévias com menos de 48 px sem `label`**: ficam `aria-hidden` e passam no contraste de ícones porque a cor do `svg` é o tom de texto claro. Com `label` viram `role="img"` e não são medidas.
- **Botão voltar do Android** não fecha o diálogo; não há tratamento no projeto.
- **Documentação**: `CLAUDE.md` e `ARCHITECTURE.md` ainda não listam os componentes novos nem o token de camada; deixei para o pacote de documentos.
