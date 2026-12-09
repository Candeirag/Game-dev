# Revisão da Fase 9: interface, textos e regras do projeto

Área: interface, textos e regras do projeto (regras 6 e 7 do CLAUDE.md, as regras de texto e as
regras da loja que tocam a tela: peso igual para aceitar e recusar, sem pressa, fechar sempre à
vista, adequado a crianças, tudo atrás das flags, telas novas nos quatro formatos).
Base: `origin/fase-8-equilibrio...HEAD`, mais o que estava sem commit. Só leitura: li o código e
rodei testes pontuais, sem editar o repositório, sem Playwright e sem build.

Testes pontuais rodados (todos passaram: 7 arquivos, 152 testes): `tests/designSystem.test.ts`,
`tests/names.test.ts`, `tests/shopScreen.test.ts`, `tests/monetizationUi.test.ts`,
`tests/modes.test.ts`, `tests/privacyGuardian.test.ts`, `tests/shopKit.test.ts`.

Achados, do mais grave para o menos grave. Ficaram de fora as pendências já conhecidas dos retornos
(D2 a D6) e os achados das revisões de anúncios e de compras.

---

## interface-1 (alta): as comemorações prometem um efeito animado numa "tela de comemoração" que não existe

- **Arquivos:** `src/data/shop.ts:180`, `:187` e `:194` (descrições), `src/ui/shop/PlayerFigure.tsx:77`
  (`PodiumLook`), `src/ui/kit/PilotFigure.tsx:7` e `:389` (`CelebrationPreview`).
- **Regra:** regra 1 da loja (mostrar antes exatamente o que a compra entrega) e a oferta do CDC
  (art. 30: o que se anuncia obriga).
- **O que está errado:** as três comemorações à venda dizem "Confete colorido **caindo** na tela de
  comemoração", "Faíscas douradas **subindo** pela tela de comemoração" e "A bandeira quadriculada
  **tremulando** na tela de comemoração". O jogo não tem tela de comemoração. O que a compra entrega é
  um desenho parado (`CelebrationPreview`, um SVG estático) ao lado do piloto, dentro do painel de
  resultado da corrida, e só quando o jogador termina entre o 1º e o 3º. O único movimento é a entrada
  comum do jogo (`enter`, um esmaecer). O comentário de `PilotFigure.tsx` diz que "o movimento fica
  para a tela de comemoração", e essa tela não foi feita. `itemDelivers` ("… nos pódios, para todas as
  carreiras deste aparelho") não corrige a descrição: só repete o "nos pódios".
- **Cenário:** no build de teste, a criança (ou o responsável) lê na Loja "Confete colorido caindo na
  tela de comemoração", digita o PIN e compra. Ela vence uma corrida e vê, no resultado, um desenho
  parado de confete ao lado do piloto. Não aparece confete caindo nem tela de comemoração. Se ela não
  sobe ao pódio, não vê nada.
- **Correção:** escolher uma de duas saídas.
  1. Fazer a animação prometida, numa tela de comemoração ou no próprio painel do pódio. Com "reduzir
     movimento" ela só esmaece, e nada pisca a 3 Hz ou mais.
  2. Reescrever as três descrições e o `itemDelivers` das comemorações para dizer o que de fato
     aparece, por exemplo "Confete ao lado do piloto no resultado da corrida, quando você termina no
     pódio".

  Em qualquer caso, apagar o comentário enganoso de `PilotFigure.tsx` e pôr um teste que amarre o
  texto do item ao que a tela mostra.

## interface-2 (media): no diálogo de compra, a contagem do bloqueio do PIN fica parada

- **Arquivos:** `src/ui/shop/PurchaseFlow.tsx:228` e `:244` (texto do bloqueio, calculado uma vez
  dentro do `useMemo`) e `:194` a `:201` (o único relógio, um `setTimeout` que só libera no fim).
- **Regra:** defeito. Também quebra a coerência com os diálogos de Responsáveis
  (`src/ui/guardian/PinDialog.tsx:18`, `useLock` com `useNow`, cuja contagem anda).
- **O que está errado:** `secondsLeft(step.lockedUntil)` lê `Date.now()` só quando o `useMemo` roda,
  e as dependências dele (`step`, `pin`, `close`…) não mudam enquanto o bloqueio dura. Nada faz a tela
  redesenhar a cada segundo. O texto "O PIN volta a ser aceito daqui a 60 segundos" fica igual por 60
  segundos, até o `setTimeout` liberar o teclado de uma vez.
- **Cenário:**
  1. Na Loja, tocar "Comprar" num item.
  2. Errar o PIN 5 vezes.
  3. Aparece "daqui a 60 segundos". O número não muda. Depois de 30 segundos a tela ainda diz "60
     segundos", e a criança acha que o jogo travou ou que o bloqueio recomeçou.

  Nos diálogos de Responsáveis, a mesma situação conta 60, 59, 58…
- **Correção:** usar o relógio que já existe. Por exemplo, `const now = useNow(seconds > 0)` (ou
  reaproveitar `useLock` e `lockedText` de `src/ui/guardian`) e calcular os segundos a partir de
  `now`, incluído nas dependências do `useMemo`. Pôr um teste com relógio falso que confira que o
  número desce.

## interface-3 (baixa): a tela de privacidade abre dizendo "Tudo fica neste aparelho" e logo depois mostra "O que sai do aparelho"

- **Arquivo:** `src/ui/screens/PrivacyScreen.tsx:200` (o `eyebrow` do `PageHeader`); o card em
  contradição está em `:135`.
- **Regra:** a regra de transparência da política de privacidade (o texto mostrado tem de ser
  verdadeiro; LGPD, art. 9º) e a regra de texto (nada de promessa que o jogo não cumpre).
- **O que está errado:** o subtítulo da tela é "Tudo fica neste aparelho; o jogo não tem conta". Na
  mesma tela, o card "O que sai do aparelho" lista o que sai: as compras vão para a loja, e o
  fornecedor de anúncios recebe dados técnicos do aparelho, como o endereço de rede. A primeira linha
  que o responsável lê afirma o contrário do que a tela explica abaixo.
- **Cenário:** um responsável abre Ajustes, Privacidade e anúncios e lê no alto "Tudo fica neste
  aparelho". Se ele parar ali, não fica sabendo que, com anúncios aceitos, o endereço de rede vai para
  o fornecedor.
- **Correção:** trocar o subtítulo por algo verdadeiro, por exemplo "O jogo não tem conta; o que fica
  e o que sai do aparelho". Pôr um teste que impeça "Tudo fica" quando `dataLeaving` não está vazio.

## interface-4 (baixa): números de regra escritos à mão nos textos legais

- **Arquivo:** `src/data/legal.ts:187` ("Cada carreira aceita no máximo 3 pacotes.") e `:43` ("nunca
  como os quatro números").
- **Regra:** regra 3 do CLAUDE.md (número de equilíbrio não fica solto; mora em tabela com nome).
- **O que está errado:** o limite de pacotes por carreira está em `CASH_PACKS.MAX_PER_SAVE`, e
  `src/ui/shop/shopTexts.ts` (`CASH_LIMITS`) já o lê de lá. O tamanho do PIN está em
  `GUARDIAN_RULES.PIN_LENGTH`. Os textos legais repetem os dois números escritos à mão.
- **Cenário:** alguém ajusta `CASH_PACKS.MAX_PER_SAVE` para 2 (ou o PIN para 6 dígitos). A Loja passa
  a recusar o terceiro pacote, mas o resumo dos termos continua prometendo "no máximo 3 pacotes". Isso
  é texto legal errado, e nenhum teste avisa.
- **Correção:** montar as duas frases a partir das constantes, como `CASH_LIMITS` já faz, com
  `counted` de `src/domain/text.ts` para o plural. Ou pôr um teste que confira que o número no texto é
  igual ao da tabela.

## interface-5 (baixa): o aviso de consentimento descreve a recompensa da lesão como "recuperar antes de uma lesão"

- **Arquivo:** `src/data/legal.ts:87` (`AD_CONSENT_TEXT.without`).
- **Regra:** regra de texto (pt-BR claro e coerente com o resto do jogo).
- **O que está errado:** a recompensa encurta a volta de uma lesão que já aconteceu. No resto do jogo
  ela aparece como "voltar N etapas antes" (`recoveryLabel` em `src/ui/rewards/rewardTexts.ts`). A
  frase "recuperar antes de uma lesão" dá a entender o contrário: que o anúncio evita ou previne a
  lesão.
- **Cenário:** um responsável lê, no cartão de consentimento, que sem anúncios a criança perde
  "recuperar antes de uma lesão". Ele entende que o anúncio protege contra lesões, o que o jogo não
  faz.
- **Correção:** trocar por "voltar mais cedo de uma lesão", o mesmo verbo das fichas de recompensa.

---

## Conferido e sem defeito

- Tokens e kit: as telas novas usam os componentes de `@/ui/kit`, sem cor nem tamanho de texto
  soltos. Isso vale para Loja, Responsáveis, Privacidade e anúncios, Modos, nascimentos a mais, fichas
  de recompensa, anúncio de teste, folha da loja de teste e painel do modo de teste. Os componentes
  novos (`Dialog`, `PinPad`, `PriceTag`, `ShopCard`, `SandboxBanner`, `PilotFigure`, `LiveryPreview`,
  `CelebrationPreview`) entraram no kit. `--layer-dialog` entrou em `tokens.css`.
- Barlow só em títulos de 16 px ou mais. Espaçamento nos passos pares, sem passo 3 novo (a contagem
  de `tests/designSystem.test.ts` passa). Botões com `min-h-11` e grupos com `gap-2` ou mais.
- Dinheiro só por `formatMoney` e `formatMoneyFull`. O preço real vem da loja (`PriceTag`), sem
  número de preço no código. `tabular-nums` herdado do `body`.
- Nada só por cor: os estados "comprado", "em uso", "bloqueado" e "pendente" têm texto e ícone. Ícones
  só do Lucide, sem emoji.
- Movimento: diálogos e fichas usam a transição de entrada do jogo, que com "reduzir movimento" só
  esmaece. O anúncio de teste não pisca.
- Vibração e som só por `feedback()` (`purchase`: sem vibração, som `offer`).
- Sem truques: "Agora não" e "Comprar" têm o mesmo peso e o mesmo tamanho, e o recusar vem primeiro.
  O fechar está sempre à vista. Não há contagem para comprar. A contagem do anúncio de teste é só a
  duração do anúncio, com o fechar no fim. A recompensa nunca é perdida por fechar.
- Textos em pt-BR, sem gênero para "você" e sem marcas reais (`tests/names.test.ts` passa). A origem
  "Nascer em outro país" bate com `ORIGIN_RULES.abroad`.
- Flags: as rotas da Loja, de Responsáveis, de Modos e da folha de teste só entram em `App.tsx` com as
  flags ligadas. No build de produção, `e2e/telas.spec.ts` confere que a Loja não existe, e
  `e2e/sem-anuncios.spec.ts` confere que não há anúncios.
- Formatos: `e2e/loja/telas.spec.ts` percorre as telas novas nos quatro formatos. O passo que faz a
  carreira avançar continua na barra fixa do pé (`ScreenAction`). Nenhuma tela de pressão cita a Loja
  (`e2e/loja/loja.spec.ts`, "o pacote fica quieto na loja").
