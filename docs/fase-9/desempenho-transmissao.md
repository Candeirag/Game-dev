# Transmissão da corrida: desenhos por segundo, antes e depois (Fase 9, regra 12)

Pedido do dono: "A transmissão da corrida redesenha a tela o tempo todo, mesmo sem mudança. Limite
isso para poupar bateria e não esquentar o celular."

## O que se mediu

Quantas vezes por segundo a tela da corrida é desenhada, em cada estado, no build de antes (o commit
`c05bff6`) e no de depois (o mesmo commit só com as mudanças deste pacote). Chromium 158, tela
deitada de 844×390 com densidade 2 e toque, save `tests/fixtures/v3/atual-kart-na-largada.json`.

- **Desenhos/s**: quadros da corrida desenhados no canvas.
- **Quadros pedidos/s**: retornos de `requestAnimationFrame` que a página recebeu, de qualquer laço.
  É o que acorda o aparelho mesmo quando nada é desenhado.
- **Thread ocupada**: quanto da thread principal trabalhou. O Chromium de teste pinta o canvas em
  software, sem GPU: este número é pessimista perto de um celular e serve para comparar antes e
  depois, não para prever o consumo do aparelho.

### CPU solta (a tela de 60 Hz é o limite)

| Estado | Desenhos/s | Quadros pedidos/s | Thread ocupada |
| --- | ---: | ---: | ---: |
| Lance da largada aberto: primeiros 3 s | 59,9 → 0,3 | 119,8 → 1,0 | 45% → 1% |
| Lance da largada aberto: depois de assentar | 59,9 → 0,0 | 119,8 → 0,0 | 44% → 0% |
| Luzes de largada | 59,9 → 2,0 | 119,7 → 62,2 | 69% → 7% |
| Andando em 1×, câmera no piloto | 59,9 → 29,9 | 119,7 → 119,9 | 83% → 47% |
| Andando em 1×, câmera geral | 57,8 → 29,9 | 115,6 → 121,1 | 92% → 17% |
| Pausada: primeiros 3 s | 58,1 → 23,3 | 116,3 → 46,9 | 87% → 28% |
| Pausada: depois de assentar | 59,3 → 0,0 | 118,5 → 0,0 | 84% → 0% |
| Lance aberto no meio da corrida: primeiros 3 s | 60,0 → 21,6 | 119,9 → 43,6 | 45% → 21% |
| Lance aberto no meio da corrida: depois de assentar | 60,0 → 0,0 | 119,9 → 0,0 | 43% → 0% |
| Página oculta, com a corrida andando | 59,3 → 0,0 | 118,5 → 0,0 | 79% → 0% |
| Depois da bandeirada (resultado na tela) | 0,0 → 0,0 | 60,3 → 0,0 | 1% → 0% |

### CPU 4× mais lenta (as condições do `npm run perf`)

| Estado | Desenhos/s | Quadros pedidos/s | Thread ocupada |
| --- | ---: | ---: | ---: |
| Lance da largada aberto: primeiros 3 s | 30,8 → 0,3 | 61,6 → 0,7 | 99% → 4% |
| Lance da largada aberto: depois de assentar | 26,5 → 0,0 | 53,1 → 0,0 | 99% → 1% |
| Luzes de largada | 19,6 → 1,6 | 39,2 → 56,6 | 100% → 29% |
| Andando em 1×, câmera no piloto | 14,7 → 15,9 | 29,5 → 31,8 | 100% → 100% |
| Andando em 1×, câmera geral | 13,1 → 30,4 | 26,2 → 115,5 | 100% → 73% |
| Pausada: primeiros 3 s | 20,3 → 13,3 | 40,6 → 13,6 | 99% → 66% |
| Pausada: depois de assentar | 13,8 → 0,0 | 27,7 → 0,0 | 99% → 1% |
| Lance aberto no meio da corrida: primeiros 3 s | 25,4 → 14,0 | 50,8 → 17,3 | 98% → 54% |
| Lance aberto no meio da corrida: depois de assentar | 23,2 → 0,0 | 46,3 → 0,0 | 99% → 0% |
| Página oculta, com a corrida andando | 16,0 → 0,0 | 31,9 → 0,0 | 99% → 0% |
| Depois da bandeirada (resultado na tela) | 0,0 → 0,0 | 59,9 → 0,0 | 3% → 0% |

Com a CPU 4× mais lenta e a pintura em software, a máquina de teste não chega aos 30 desenhos por
segundo na câmera que acompanha o carro (nem antes chegava a 60): ali o teto não muda nada, e o
ganho é só nos estados parados. Num celular, que pinta o canvas na GPU, o teto vale.

### `npm run perf`

`npm run perf -- --pasta <depois> --comparar <antes> --rodadas 3 --etapas 1 --sem-fechamento`
(CPU 4× mais lenta, save de dinastia). A linha da transmissão, nos 3 s logo depois da largada (quase
tudo luzes de largada, com o grid parado), é a cadência de quadros da página, não os desenhos:

> Transmissão da corrida (3 s logo depois da largada, pintura em software): 18,7 → 54,0 quadros por
> segundo; p95 entre quadros 100 ms → 17 ms; thread ocupada 100% → 37%.

Os passos da etapa (toques, gravação) não mudaram além do ruído da máquina; a tabela inteira está no
PR.

## O que mudou

1. **Teto de quadros.** Com a corrida andando, a tela é desenhada no máximo
   `BROADCAST_RENDER.MAX_FPS` vezes por segundo (30), em qualquer tela: 50, 60, 90, 120 ou 144 Hz.
   A conta é um acumulador (`src/ui/race/frameLoop.ts`), para a média bater com o teto mesmo quando
   o quadro da tela não divide o intervalo.
2. **Só desenha quando a imagem muda.** Parada (pausa, lance aberto, grid, luzes), a tela é
   desenhada até a câmera e os carros chegarem ao lugar (quase sempre menos de um segundo; no
   máximo `SETTLE_SECONDS`, 4 s) e o canvas dorme: não pede mais quadro nenhum ao aparelho. Acorda
   com o que muda a imagem: o tempo da corrida, outra câmera, outro carro em foco, as luzes, o
   tamanho da tela, uma imagem ou fonte que carregou, o capacete escolhido, os ajustes de texto e
   de movimento.
3. **O relógio da corrida só existe enquanto ela toca.** Pausada, suspensa ou encerrada, não há
   laço. À espera de uma resposta do jogador (lance, ordem de equipe), o relógio dorme até a loja
   do jogo mudar. Antes ele rodava 60 vezes por segundo o tempo todo, até com o resultado na tela.
4. **Página oculta.** Os dois laços param no `visibilitychange`; na volta, o tempo escondido não
   entra na corrida nem nas suavizações (sem salto).
5. **Pista pronta com a câmera parada.** Na câmera geral (e com "reduzir movimento", em que a
   câmera é sempre a geral), a pista é desenhada uma vez numa imagem do tamanho da tela e cada
   quadro só copia essa imagem e desenha os carros por cima. É o que derruba a thread ocupada de
   92% para 17% na câmera geral.
6. **Detalhes.** O tamanho do canvas só é reatribuído quando muda (reatribuir limpa a tela); o
   `RaceCanvas` é `memo`; o aviso de "espera" do relógio só chega ao React quando muda (eram 60
   chamadas por segundo); a câmera e os carros param no destino quando falta uma fração de pixel
   (antes se aproximavam para sempre). Dois números soltos foram para `BROADCAST_RENDER`: o
   intervalo dos números em volta da pista (180 ms) e a densidade máxima de pixels (2).

A corrida continua igual: a duração é a mesma (`e2e/ritmo.spec.ts`: 19 voltas em 1× em 73,9 s, com
os mesmos 4 lances), o motor não foi tocado e a imagem parada é a mesma, pixel a pixel, no grid
(câmera no piloto, câmera geral e "reduzir movimento"); depois de uma troca de câmera a diferença
fica em menos de 0,4% dos pixels, nas bordas (a câmera para a menos de um quarto de pixel de onde
parava antes).

## O que muda para quem joga (decisões para o dono)

- **30 desenhos por segundo com a corrida andando.** Na câmera que acompanha o carro a pista rola
  menos lisa do que a 60. É o número que mais pesa na bateria e é um número só
  (`BROADCAST_RENDER.MAX_FPS`): com 60, uma tela comum volta a ser desenhada em todo quadro, e os
  outros ganhos (tela parada, página oculta, pista pronta) continuam valendo. Vale testar 30, 45 e
  60 no aparelho.
- **Chuva e luzes do safety car param junto com a corrida** (pausa, lance aberto), porque a tela
  parada não é redesenhada. Com `BROADCAST_RENDER.AMBIENT_FPS` acima de zero elas seguem animadas
  nesse ritmo, ao custo de a tela nunca dormir com a corrida parada.

## Como repetir a medição

```
npm run build && cp -r dist ../build-antigo      # antes de mexer
node scripts/medir-transmissao.mjs --comparar ../build-antigo            # depois: build + tabela antes × depois
node scripts/medir-transmissao.mjs --comparar ../build-antigo --cpu 4    # com a CPU 4× mais lenta
node scripts/medir-transmissao.mjs --sem-build                           # só o build que está em dist/
npm run perf -- --comparar ../build-antigo --sem-fechamento              # a medição de desempenho da Fase 8
```

O que trava a regra na verificação (`npm run check`):

- `tests/frameLoop.test.ts`: o laço com relógio falso (teto em 50, 60, 90, 120 e 144 Hz; parado não
  desenha nem pede quadro; uma mudança rende um desenho; página oculta; retomada sem salto;
  assentamento e repouso; o relógio que dorme à espera do jogador).
- `e2e/ritmo.spec.ts`: no jogo de verdade, falha se a tela com o lance aberto ou pausada continuar
  sendo redesenhada, ou se a corrida andando passar do teto com folga.
