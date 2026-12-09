# Revisão da Fase 9: correção do código, do save e do determinismo

Área revisada: compras, anúncios e gravação automática (corridas assíncronas), créditos e estornos,
bilhete de recompensa, revisão de lance (`momentRetry`, `pendingRetry`), desafios e desafio semanal,
nascimento premium e origens, saves v13 (importar, backup, slots extras) e a regra 4 (sorteios com
nome, nada de relógio, `Math.random`, `crypto` nem `localeCompare` na lógica). Base:
`origin/fase-8-equilibrio...HEAD`, mais o que ainda não foi gravado. Revisão só de leitura.

Testes que rodei, todos passando: `shopStore`, `challenges`, `origins`, `adRewards`, `modes`, `save`,
`determinism`, `cashPacks`, `entitlements` (467 testes); `regression`, `fixtures`, `autosave`,
`adPolicy` (176 testes e 1 pulado). Comparei também `docs/simulador/fase-8.txt` com
`docs/simulador/fase-9.txt`: tirando o cabeçalho, o relatório é idêntico. No
`tests/golden/simulation.json` só mudam os `hash` do estado inteiro, porque a carreira ganhou `shop` e
`gameMode`. Os resultados de corrida, os lances e os totais da temporada continuam iguais.

## codigo-1 (alta): o desafio semanal e os desafios apagam a carreira do slot automático, sem aviso

- **Arquivos:** `src/store/gameStore.ts:691-704` (`newCareer`, que termina em `await autosave(career)`),
  `src/store/gameStore.ts:415` (a gravação automática sempre vai para `'auto'`),
  `src/ui/screens/ModesScreen.tsx:143` e `:194` ("Começar", que leva a `/new?desafio=…` e
  `/new?semanal=…`) e `src/persistence/saveService.ts:280` (o backup guarda só a gravação anterior).
- **Regra:** defeito. Perde o save do jogador.
- **O que está errado:**
  - Os modos só abrem do menu, sem carreira carregada. A carreira de sempre do jogador está no slot
    automático (é ali que toda gravação automática cai, seja qual for o slot que ele abriu).
  - "Começar" no desafio semanal ou num desafio cria a carreira nova e grava em `'auto'`. Nenhum
    passo avisa ou pede confirmação: nem `ModesScreen`, nem `BirthScreen`, nem `NewCareerScreen`.
  - A primeira gravação ainda deixa a carreira antiga em `auto.backup`. A segunda, que vem com
    qualquer passo do desafio (abrir o fim de semana, por exemplo), põe no backup a gravação anterior
    do próprio desafio. Aí a carreira antiga some de vez.
  - "Nova carreira" no menu já fazia isso antes desta fase. A Fase 9 abre duas entradas novas com o
    mesmo efeito, e uma delas foi feita para ser jogada toda semana.
  - A tela não trata o desafio como coisa à parte da carreira. O cartão do semanal fechado manda
    "voltar ao menu", e quem volta espera achar a carreira de antes em "Continuar".
- **Cenário:**
  1. O jogador tem uma carreira de 8 temporadas e nunca salvou num slot manual, como a maioria faz.
  2. Ele abre Modos de jogo, Desafio semanal, Começar, escolhe o piloto e abre a primeira etapa.
  3. A carreira de 8 temporadas não está mais em `auto` nem em `auto.backup`.
  4. Ao fim do semanal, "Continuar" abre o desafio, não a carreira.
- **Correção sugerida:** antes de criar a carreira de um modo, se o slot automático guardar outra
  carreira, mostrar uma confirmação clara. Algo como "O desafio ocupa o salvamento automático. A
  carreira <nome> será substituída. Salve-a num slot antes", com o botão para a tela Saves. Outra
  saída é dar aos modos um slot próprio, que deixa `'auto'` em paz. A mesma confirmação serve para
  "Nova carreira". Falta um teste da store: começar o semanal com outra carreira em `'auto'` não grava
  sem a confirmação.

## codigo-2 (media): "Rever o lance" volta depois da bandeirada, ao rever a corrida já decidida

- **Arquivos:** `src/engine/shop/adRewards.ts:232-248` (`momentRetryCheck` aceita uma corrida já
  terminada), `src/store/gameStore.ts:1166-1205` (`retryMoment`, que não confere se a corrida
  acabou), `src/ui/race/RaceBroadcast.tsx:219` (a oferta sai de `latestMoment(timeline, time)`, a
  imagem que está passando), `:265` ("Rever a corrida" no painel do resultado) e `:734` (a oferta
  aparece sempre que `retryOffer` existe).
- **Regra:** especificação §13 ("durante, 'Rever o lance' só com ficha e só depois de um desfecho
  ruim") e o motivo escrito em `AD_REWARDS.MOMENT_RETRIES_PER_RACE` ("a revisão conserta um lance que
  deu errado, não refaz a corrida"). Defeito visível ao jogador.
- **O que está errado:**
  - `weekend.phase` continua `'race'` até o jogador tocar em fechar a etapa (`completeWeekend`).
  - `momentRetryCheck` não olha `isRaceFinished`. O motor precisa aceitar corrida terminada por causa
    do lance da última volta (depois dele a corrida acaba logo). Mas a interface não separa "acabei de
    ver o desfecho" de "estou revendo a gravação".
  - Na transmissão, o painel do resultado tem "Rever a corrida" (`playback.restart`). Na reprise, ao
    passar pelo lance que deu errado, a tarja "Rever o lance" volta, e tocar nela reabre a corrida já
    decidida.
  - Na cronometragem isso não acontece: com o resultado, `RaceView` mostra só o painel. As duas telas
    se comportam diferente.
- **Cenário:**
  1. Com a ficha guardada, o jogador perde um ataque na volta 13 e não usa a ficha.
  2. Ele vê a corrida até o fim, ou toca em "Ver o resultado", e o painel mostra que terminou em P14.
  3. Ele toca em "Rever a corrida". Na volta 13 da reprise aparece "Rever o lance".
  4. Ele gasta a ficha já sabendo o resultado final e o que veio depois do lance (abandonos, safety
    car, a posição de cada um). Se tivesse terminado em P5, guardaria a ficha.
  5. A decisão sobre a ficha passa a ser tomada com o resultado na mão, o que a regra quis evitar.
- **Correção sugerida:**
  - Em `RaceBroadcast`, oferecer a revisão só na primeira exibição do lance. Uma forma: guardar que o
    painel do resultado já foi visto (ou a maior `time` já mostrada) e passar `null` a
    `useMomentRetryOffer` quando a imagem estiver atrás do ponto mais adiantado já visto, ou quando o
    resultado já tiver sido mostrado.
  - Na store, `retryMoment` recusa quando a corrida terminou e o jogador já passou do lance. Para não
    pôr estado de tela no motor, o critério pode ser `raceShownTime` em relação ao fim da linha do
    tempo.
  - Falta um teste: depois de o resultado aparecer, a oferta não volta na reprise.

## Conferido e sem defeito

- **Bilhete da recompensa:** é de uso único (fica num `WeakSet`, `redeemAdRewardTicket` o apaga).
  Dois toques no "receber sem anúncio" do premium não creditam duas vezes, e quem trocou de carreira
  no meio do anúncio não recebe (`watchRewarded` confere `career.id` depois do anúncio).
- **Pacotes de dinheiro:**
  - O limite de 3 conta os estornados, e o pacote é recusado fora do modo carreira.
  - `applyCashPack` é idempotente por `transactionId`.
  - O estorno é idempotente em todas as cópias da carreira: `refundCashPacks` ignora os ids já
    estornados, e a dívida que fica é assunto de compras-1.
  - Uma falha ao gravar logo depois de creditar deixa o crédito pendente com o dinheiro já na carreira
    da memória. É a mesma janela do pendente c1 (só que sem travamento) e não muda de gravidade.
- **Revisão de lance:**
  - Sorteio de nome próprio (`'moment-retry'`, com o número da tentativa) e a mesma quantidade de
    números sorteados, então os outros carros não mudam.
  - `pendingRetry` volta depois de recarregar (`raceResume`).
  - O limite por corrida é contado pelos comandos, e a ficha nunca sai do premium.
  - Sem `momentRetry`, a corrida fica byte a byte igual: o golden e o simulador não mudam.
- **Desafio semanal:**
  - A semana sai do relógio da store, não do motor.
  - `newCareer` confere o premium e se a semana é a atual.
  - `seasonStartBlockedReason` impede o semanal de seguir para a temporada seguinte, nos dois caminhos
    (piloto e dirigente).
  - Os cartões de compra não aparecem em desafio.
- **Nascimento premium:** `chooseBirthAttempt` não deixa escolher uma tentativa que não foi vista. Sem
  premium, só deixa voltar a uma das grátis. `applyOrigin` não consome sorteio.
- **Origem e herdeiro:** `originRules` dá a linha neutra ao herdeiro (`isHeirBirth`) e a saves antigos
  (`birth: null`). A origem premium não passa para a 2ª geração.
- **Saves v13:**
  - `migrateV12` é idempotente.
  - As fixtures de v1 a v13 abrem e seguem jogáveis.
  - Um slot premium (4 a 6) abre sem premium, só não grava, e a importação passa pela migração.
- **Regra 4:** nada de `Math.random`, relógio, `crypto` ou `localeCompare` na lógica nova
  (`tests/determinism.test.ts` passa). Os sorteios novos têm nome próprio (`'moment-retry'`,
  `'ad-sponsor-offer'`, `'desafio-semanal'`), e nenhum mexe na sorte de outro.
