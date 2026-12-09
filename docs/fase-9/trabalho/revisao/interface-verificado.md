# Verificação independente: interface, textos e regras do projeto

O verificador tentou refutar cada achado de `interface.md`. Leu o código citado e o que está em volta e
procurou guardas em outros lugares (store da loja, kit, telas, testes, documentos legais). Só leitura:
o repositório não foi editado, e não rodei Playwright nem build. Os achados 1, 3, 4 e 5 foram
reproduzidos num teste pontual fora do repositório
(`/tmp/claude-0/s/765227279595/scratchpad/revisao/interface.verif.test.ts`, rodado uma vez com o
Vitest do projeto e apagado de `tests/` em seguida). Os 4 casos passaram: os textos dizem o que o
revisor citou. O achado 2 depende de relógio e de DOM, e o Vitest do projeto roda em `node`, sem
jsdom. Por isso ele foi verificado pela leitura do código, e a leitura não deixa dúvida.

| Achado | Veredito |
| --- | --- |
| interface-1 | confirmado (média: texto da oferta; em modo de teste nada é cobrado) |
| interface-2 | confirmado |
| interface-3 | confirmado (baixa, só texto) |
| interface-4 | refutado (já está travado por testes e é pendência registrada) |
| interface-5 | confirmado (baixa, só texto) |

## interface-1: confirmado

- **O que procurei:** uma tela, rota ou animação de comemoração. Não existe nenhuma. `App.tsx` não tem
  rota com "comemora" nem "celebra". `MilestoneScreen` usa `CelebrationCard` (o cartão de momento
  marcante da Fase 7), que não lê a comemoração comprada. A comemoração comprada aparece num lugar só:
  `PodiumLook` (`src/ui/shop/PlayerFigure.tsx`, linha 77), dentro do resultado da corrida
  (`RaceView.tsx`, linha 93), e só com `mine.position <= 3`. Ali ela é um `CelebrationPreview`
  parado. O único movimento é a classe `enter`, a entrada comum que esmaece.
- **Os testes confirmam que o desenho é parado:** `tests/shopKit.test.ts`, linha 284, diz "A prévia é
  parada: o movimento fica para a tela de comemoração" e exige que o SVG não tenha `animate`,
  `animation` nem `transition`. O comentário de `PilotFigure.tsx`, linha 7, e o de `src/data/shop.ts`,
  linha 62 ("nada cai nem tremula"), falam da mesma tela que ficou por fazer. O retorno do PT-D3 não
  registra essa pendência.
- **Reprodução:** as três descrições têm "tela de comemoração" e um verbo de movimento ("caindo",
  "subindo", "tremulando"). O SVG renderizado não tem animação. A loja mostra `item.description` no
  cartão (`ShopScreen.tsx`, linha 338). A confirmação mostra `itemDelivers` ("Chuva de confete nos
  pódios, para todas as carreiras deste aparelho."), que está certo. Mas o texto do cartão promete o
  que a compra não entrega.
- **Peso:** fica abaixo de "alta" porque a prévia da loja já é o mesmo desenho parado e nada é cobrado
  de verdade. Mesmo assim é oferta que não bate com a entrega (regra 1 da loja), e precisa estar
  certa antes de a flag `shop` ser ligada.
- **Correção (a saída b, que cabe na fase sem criar tela nova):**
  1. Em `src/data/shop.ts`, reescrever as três descrições para dizer o que aparece, por exemplo
     "Confete colorido ao lado do piloto no resultado da corrida, quando você sobe ao pódio." Fazer o
     mesmo com faíscas e bandeira. Só o texto muda: ids, nomes, preços e saves ficam como estão.
  2. Corrigir os comentários de `PilotFigure.tsx`, linha 7, de `src/data/shop.ts`, linha 62, e de
     `tests/shopKit.test.ts`, linha 284. Nenhum deles deve citar uma "tela de comemoração".
  3. Teste em `tests/shopKit.test.ts`, ao lado da conferência do SVG parado: a descrição de cada
     comemoração não casa com `/tela de comemoração|caindo|subindo|tremulando|anima/` e cita
     "pódio". Assim, se um dia a animação existir, o texto e o teste mudam juntos.
  - A saída (a), animar no `PodiumLook` com reduzir movimento só esmaecendo, também resolve, mas é
    recurso novo e ficaria para "O que ficou de fora".

## interface-2: confirmado

- **Guardas que procurei e não existem:** o texto do bloqueio é calculado dentro do `useMemo` de
  `element` (`PurchaseFlow.tsx`, linhas 228 e 244), e `secondsLeft` lê `Date.now()` só ali. As
  dependências são `[step, pin, close, accept, run, navigate, hasCareer]`. Nenhuma muda durante o
  bloqueio:
  - `PinPad` desliga o teclado com `locked` (`off = disabled || Boolean(locked)`, `PinPad.tsx`,
    linha 75), então `pin` não muda;
  - `step` só muda quando o `setTimeout` das linhas 194 a 201 dispara, no fim;
  - `navigate` e `hasCareer` não mudam com o diálogo aberto.
  Mesmo que a Loja redesenhe por outro motivo, o `useMemo` devolve o mesmo elemento com a mesma frase.
  O `PinPad` mostra `locked` como veio (`<span>{locked}</span>`).
- **Cenário:** o 5º erro devolve `pin-locked` com `lockedUntil` igual a agora mais
  `GUARDIAN_RULES.LOCK_SECONDS` (60). A frase "daqui a 60 segundos" fica parada até o teclado voltar.
  O mesmo vale ao entrar com um bloqueio que já estava correndo (`accept` lê `pinStatus().lockedUntil`):
  a frase mostra o que faltava naquele instante e não anda mais. Nos diálogos de Responsáveis, `useLock`
  usa `useNow` e a contagem anda. Há outra diferença: a frase da compra ("daqui a 60 segundos") não é a
  dos Responsáveis (`lockedText`: "em 1 minuto").
- **Correção (melhor que pôr `useNow` no hook da Loja):** `useNow` dentro de `usePurchaseFlow`
  redesenharia a Loja inteira uma vez por segundo durante o bloqueio. O certo é um componente pequeno
  que conta sozinho, porque `locked` do `PinPad` aceita `ReactNode`:
  1. Criar em `src/ui/shop` (ou reaproveitar em `src/ui/guardian`) um
     `function LockCountdown({ until }: { until: string }) { const now = useNow(true); return lockedText(secondsUntil(until, now)); }`.
  2. No passo `pin`, passar `locked={secondsLeft(step.lockedUntil) > 0 ? <LockCountdown until={step.lockedUntil} /> : undefined}`.
     Só esse texto redesenha a cada segundo. O `setTimeout` que já existe continua liberando o
     teclado no fim.
  3. Usar `lockedText` também na compra, para a frase ser a mesma dos Responsáveis. Com isso,
     `PIN_TEXTS.locked` sai de `shopTexts.ts`, e o teste dele muda junto.
  4. Teste: o Vitest não tem DOM. Pode ser um e2e em `e2e/loja` com `page.clock` (errar o PIN 5
     vezes, avançar 30 s e conferir que o número caiu), ou um teste puro do texto com dois `now`
     diferentes, junto com uma varredura simples para o `PurchaseFlow` não calcular os segundos
     dentro do `useMemo`.

## interface-3: confirmado (baixa, só texto)

- **Reprodução:** a página renderizada tem, ao mesmo tempo, "Tudo fica neste aparelho" (linha 200),
  "O que sai do aparelho" e "endereço de rede" (de `dataLeaving`). `dataLeaving` sempre devolve os
  três itens (compras, anúncios, ranking), com qualquer combinação de flags. A frase do alto não tem
  recorte: diz "tudo", e a mesma aba diz que algo sai. Os outros textos que falam do aparelho têm
  recorte, como `PRIVACY_SUMMARY.aparelho` ("Carreiras, conquistas, … ficam guardados só neste
  aparelho") e o eyebrow de Ajustes ("Guardados neste aparelho"). Nenhum teste nem documento legal
  depende da frase.
- **Peso:** a informação certa está na tela, logo abaixo. Mas a primeira linha contradiz o resto, e
  um texto de privacidade não pode ter afirmação falsa (LGPD, art. 9º: informação clara).
- **Correção:** trocar o eyebrow por "O jogo não tem conta: o que fica e o que sai do aparelho" (ou
  outra frase sem "tudo fica"). Em `tests/privacyGuardian.test.ts`, no teste "a tela mostra o que fica
  no aparelho, o que sai e como apagar", acrescentar
  `expect(page).not.toMatch(/Tudo fica/)`.

## interface-4: refutado

- **"Nenhum teste avisa" não é verdade:** mudar `CASH_PACKS.MAX_PER_SAVE` derruba
  `tests/cashPacks.test.ts` (linha 210, `toBe(3)`, e as frases das linhas 220 e 353). Mudar
  `GUARDIAN_RULES.PIN_LENGTH` derruba `tests/guardian.test.ts`, linha 131 (`toBe(4)`).
  `tests/privacyGuardian.test.ts` exige `no máximo 3 pacotes` no resumo dos termos. Quem mexer no número
  vai ver testes vermelhos.
- **É pendência registrada:** os textos de `legal.ts` são o resumo de `docs/legal/termos-de-uso.md` e
  de `politica-de-privacidade.md` ("um muda, o outro acompanha", no cabeçalho do arquivo). Os documentos
  completos, que não têm como ler a constante, trazem a nota 6: "3 pacotes por carreira, … PIN de 4
  dígitos: tudo vem de `CASH_PACKS` … e de `GUARDIAN_RULES` … Se mudarem lá, mudam aqui." Calcular só o
  resumo do jogo não acaba com a cópia à mão, que continua nos documentos publicados.
- **Regra 3:** ela trata de número de equilíbrio usado no código. Aqui o número está em `CASH_PACKS` e
  `GUARDIAN_RULES`, e o texto só conta a regra. `tests/balance.test.ts` classifica `TERMS_SUMMARY` e
  `DEVICE_DATA` como "só textos". Hoje os números batem (reproduzido).
- **Endurecimento barato, opcional:** em `tests/privacyGuardian.test.ts`, trocar `'no máximo 3 pacotes'`
  por `` `no máximo ${CASH_PACKS.MAX_PER_SAVE} pacotes` ``. Assim a falha aponta direto para o texto.
  Não dá para montar a frase do PIN a partir de `GUARDIAN_RULES` dentro de `src/data`, porque
  `tests/storeConfig.test.ts` (linha 414) proíbe `src/data` de importar `config/store`. Teria de chegar
  por parâmetro, como os contatos.

## interface-5: confirmado (baixa, só texto)

- **Reprodução:** `AD_CONSENT_TEXT.without` diz "recuperar antes de uma lesão". Em português, "antes
  de" é locução ("antes de uma lesão" = "anterior a uma lesão"), e a leitura natural é "recuperar
  antes de se machucar". O sentido certo ("recuperar mais cedo de uma lesão") não aparece. O resto do
  jogo e os documentos dizem outra coisa:
  - `rewardTexts.ts` usa "Recuperar mais rápido de lesão" e "voltar N etapas antes";
  - os termos (`docs/legal/termos-de-uso.md`, linhas 166 e 396) usam "recuperação mais rápida de
    lesão" e "O piloto volta 1 etapa antes".
  Nenhum teste nem e2e depende da frase.
- **Correção:** trocar por "recuperar mais rápido de uma lesão", o mesmo termo dos termos de uso e do
  título da recompensa. "Voltar mais cedo de uma lesão" também serve. Se quiser travar, em
  `tests/privacyGuardian.test.ts`, no teste do consentimento:
  `expect(AD_CONSENT_TEXT.without).not.toContain('antes de uma lesão')`.
