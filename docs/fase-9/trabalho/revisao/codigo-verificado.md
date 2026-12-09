# Verificação independente: correção do código, do save e do determinismo

O verificador tentou refutar os dois achados de `codigo.md`. Para isso leu o código citado e o que está
em volta e procurou guardas em outros lugares: store do jogo, store da loja, motor, telas e testes. Só
leitura: o repositório não foi editado (este arquivo é a exceção), e não rodei Playwright nem build.

O cenário de codigo-1 foi reproduzido num teste pontual fora do repositório,
`/tmp/claude-0/s/765227279595/scratchpad/revisao/codigo/codigo1.test.ts`. Ele roda com o Vitest do
projeto, pela configuração `/tmp/claude-0/s/765227279595/scratchpad/revisao/vitest.codigo.config.mjs`,
no molde de `tests/shopStore.test.ts`: flag `premium` ligada, premium de teste comprado e
`MemoryStorage`.

| Achado | Veredito |
| --- | --- |
| codigo-1 | confirmado |
| codigo-2 | refutado |

## codigo-1: confirmado

- **Guardas que procurei e não existem:**
  - `ModesScreen` (botões "Começar", linhas 143 e 194) navega direto para `/new?desafio=…` ou
    `/new?semanal=…`.
  - Não há confirmação, nem leitura de `slots`, em `ModesScreen`, `BirthScreen`, `NewCareerScreen`
    ou `src/ui/modes/*`.
  - `newCareer` (gameStore.ts, linhas 691 a 705) confere o premium e a semana, cria a carreira e
    chama `autosave`. A gravação automática vai sempre para `'auto'` (linha 415).
  - Em `saveCareer` (saveService.ts, linhas 262 a 281), só duas coisas protegem o que estava no slot:
    1. um save de versão **mais nova**, que não é sobrescrito;
    2. o original de formato **anterior**, guardado em `<slot>.original-v<N>`.

    Uma carreira do formato atual não tem proteção: vai para `auto.backup` e sai de lá na gravação
    seguinte.
  - A única saída de `ModesScreen` é o redirecionamento quando há carreira aberta
    (`if (hasCareer) …`). Ele não protege nada: no menu, a carreira já foi fechada e continua só em
    `'auto'`.
- **Reprodução (passou):**
  1. Criar uma carreira normal, gravada em `'auto'`, e voltar ao menu (`exitToMenu`).
  2. `newCareer(weeklyChallengeInput(currentWeek(), …))`. Depois da primeira gravação, `auto` guarda
     o semanal e `auto.backup` guarda a carreira antiga.
  3. Um passo do semanal (`startWeekend`). Agora `auto` e `auto.backup` guardam o semanal. As chaves
     do armazenamento são só `loja-de-teste`, `compras-do-aparelho`, `auto` e `auto.backup`: a
     carreira antiga sumiu.
- **Já existia, mas piorou:** na base (`origin/fase-8-equilibrio`), "Nova carreira" já tinha o mesmo
  efeito (`newCareer` → `autosave`, sem aviso). Isso não está registrado como pendência conhecida (nada
  na especificação, nos retornos nem no README). A Fase 9 soma duas entradas novas, e o risco nelas é
  maior:
  - O jogador não espera perder nada. O texto apresenta os desafios como um modo à parte
    ("Carreiras com um objetivo e regras próprias"), e o semanal pede para ser jogado toda semana
    ("Um desafio novo começa toda segunda-feira").
  - Os cartões do fim oferecem "Voltar ao menu principal", e lá "Continuar" abre o desafio.
- **Peso:** a flag `premium` está desligada no build normal, então hoje nenhum jogador passa por isso.
  Quem testa com a flag ligada, o dono incluído, perde a carreira de sempre se nunca a guardou num
  slot manual. Com a flag ligada para todos, o problema chega a todos.
- **Correção certa:** no essencial, a do revisor. A trava precisa estar na store, para nenhuma entrada
  pular a pergunta.
  1. **Store:** `newCareer(input, { replaceAutosave })`. Para `input.mode` de desafio ou semanal:
     - esperar `autosaving`;
     - se `'auto'` guardar uma carreira (status `ok`) e `replaceAutosave` não vier, recusar com um
       erro claro e não gravar nada.
  2. **Store:** uma ação nova, que guarda a carreira de `'auto'` num slot manual livre (1 a 3, ou 4 a 6
     com o premium, que os modos já exigem) sem abri-la. Ela passa por `loadCareer` e `saveCareer`, para
     valerem a cópia de segurança e as regras do original. Com isso, o jogador não precisa carregar a
     carreira para salvá-la.
  3. **Tela:** antes de seguir para `/new`, "Começar" (em `ModesScreen`, ou no nascimento do modo)
     mostra um cartão do kit com o resumo do slot automático (piloto, categoria e ano, como em
     "Continuar"). O texto: "O desafio usa o salvamento automático: a carreira X sai dele." Três botões
     com o mesmo peso:
     - "Guardar no Slot N e começar", quando houver slot livre;
     - "Começar mesmo assim";
     - "Voltar".

     Sem slot livre, no lugar do primeiro botão vai um que leva à tela Saves.
  4. **Teste da store:**
     - com uma carreira em `'auto'`, `newCareer(semanal)` sem a confirmação é recusado e `'auto'`
       continua com a carreira antiga;
     - com "guardar", a carreira antiga fica no slot escolhido e o semanal vai para `'auto'`;
     - com "mesmo assim", o semanal começa.
  5. **"Nova carreira":** a mesma trava a protegeria, mas o problema dela é anterior à fase. Ou ela
     entra neste PR com o aval do dono, ou vai para "O que ficou de fora".

  Existe outra saída, mais limpa a longo prazo e maior: dar aos modos um slot automático próprio
  (`autosave` escolhe o slot pelo `career.gameMode.kind`), com um "Continuar o desafio" no menu. Não
  muda o formato da carreira, mas muda a lista de slots, o menu e o `loadSlot`.

## codigo-2: refutado

- **O que o revisor descreve acontece:**
  - `momentRetryCheck` não olha se a corrida acabou. É de propósito, e coberto pelos testes: em
    `tests/adRewards.test.ts`, `drive` corre até `isRaceFinished` e só então confere
    `momentRetryCheck`, que libera.
  - `weekend.phase` fica `'race'` até `completeWeekend`.
  - Na reprise ("Rever a corrida"), `latestMoment(timeline, time)` volta a ser o último lance. Se ele
    deu errado e o jogador não tocou em "Seguir sem rever", a oferta reaparece.
  - O estado `skipped` de `useMomentRetryOffer` sobrevive à reprise, porque `RaceBroadcast` não é
    desmontado. Então quem recusou de fato não vê a oferta de novo.
- **Por que não é um defeito:**
  - A transmissão já mostra, de propósito, a mesma informação na primeira exibição.
  - A oferta não tem prazo. Ela fica na tarja enquanto `latestMoment(timeline, time)` for o lance
    revisável, sem condição de volta, de bandeirada ou de `timeline.finished`. Isso vale do fim da
    faixa do desfecho até o próximo lance ou até o painel do resultado.
  - O painel só entra em `endOfBroadcast`, ou seja, `endTime` (o último carro cruza) mais uma cauda.
    Na primeira exibição, portanto, o jogador assiste ao resto da corrida com a oferta na tela:
    abandonos, safety car e a própria posição na torre depois da bandeirada. Aí decide se gasta a
    ficha.
  - A store não sabe o instante da imagem, e o estado dela é o mesmo nos dois casos (corrida pronta,
    comandos completos). A reprise só acrescenta o painel do resultado, que repete o que a torre já
    mostrava na bandeirada.
  - Nenhuma regra é quebrada:
    - A especificação (§13) pede "só com ficha e só depois de um desfecho ruim", e as duas condições
      valem.
    - O limite `MOMENT_RETRIES_PER_RACE` continua contado pelos comandos (uma revisão por corrida).
    - A ficha é gasta e gravada.
    - O sorteio `'moment-retry'` não mexe nos outros carros.
    - Nada vai para o save antes de `completeWeekend`.
  - O lance da última volta só pode ser revisto depois de a corrida estar decidida. A transmissão o
    aceita de propósito.
- **O que sobra:** uma diferença de interface entre as telas.
  - A cronometragem troca a tela pelo painel do resultado, e lá a oferta some.
  - Ela também não oferece a revisão de uma falha na última volta. O PT-D6 já registrou isso no
    retorno, como pendência conhecida.
  - Não piora o save, o determinismo nem a economia da ficha.
- **Se o dono quiser "durante" ao pé da letra (opcional, não é correção):**
  - Em `RaceBroadcast`, guardar num `useRef` que o painel do resultado já apareceu e, na reprise,
    passar `null` a `useMomentRetryOffer`.
  - Não esconder a oferta na bandeirada: isso tiraria a revisão do lance da última volta.
  - A store pode continuar como está.
