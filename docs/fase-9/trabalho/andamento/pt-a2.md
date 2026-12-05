# PT-A2: transmissão da corrida não redesenha sem necessidade (regra 12)

Medições e scripts de apoio (fora do repositório): `/tmp/claude-0/s/765227279595/scratchpad/a2/`
(`medir-desenhos.cjs`, `build-antes/`, `antes-cpu1.txt`, `antes-cpu4.txt`, `perf-antes.txt`).

## Pronto e testado

- Medição de ANTES (build do commit c05bff6, servido em `build-antes/`): 60 desenhos/s em todos os
  estados com o canvas na tela (andando, pausada, lance aberto, página oculta simulada) e 120 quadros
  pedidos/s (dois laços); depois da bandeirada, 0 desenhos e 60 quadros pedidos/s (relógio ocioso).
  `npm run perf` de antes: transmissão a 13,9 quadros/s, p95 100 ms, thread 100% (CPU 4×).
- `src/ui/race/frameLoop.ts` (laço puro: teto com acumulador, estado sujo, assentamento com repouso,
  página oculta, retomada) e `tests/frameLoop.test.ts` (43 testes, passando).
- `RaceCanvas.tsx` (laço novo, `memo`, resize sem reatribuir, invalidações), `useRacePlayback.ts`
  (relógio só tocando, dorme à espera do jogador, `onTimeChange`), `raceScene.ts` + `trackPainter.ts`
  (camada da pista com a câmera parada; câmera e carros param no destino), `liveries.ts`
  (`onCarArtChange`), `RaceBroadcast.tsx` (passa `onTimeChange`), `BROADCAST_RENDER` (SETTLE 4 s).
- Medição de DEPOIS (cópia isolada `so-a2/` = commit de base + só este pacote; `montar-so-a2.sh`):
  andando 30 desenhos/s; pausada e lance aberto 0 depois de assentar; oculta 0; resultado 0 e nenhum
  quadro pedido (`depois-cpu1.txt`, `depois-cpu4.txt`). Imagem parada igual pixel a pixel
  (`comparar-imagens.cjs`, `comparacao-imagens.txt`).

- e2e: `npx playwright test e2e/ritmo.spec.ts e2e/movimento.spec.ts --project jogo` = 10 passaram
  (o teste novo dos desenhos está em `e2e/ritmo.spec.ts`).
- `scripts/medir-transmissao.mjs` (a medição dentro do repositório, com `--comparar`).

- `e2e/fluxo-principal.spec.ts`, `e2e/prints-fase-4.spec.ts`, `e2e/telas.spec.ts` = 115 passaram.
- `npm run perf` comparado (1 rodada): transmissão 24,1 → 58,0 quadros/s, p95 50 → 17 ms, thread
  100% → 21% (`perf-comparado.txt`); a rodada de 3 saiu ruidosa (`perf-comparado-3.txt`).
- `docs/fase-9/desempenho-transmissao.md` escrito (falta só a linha `PERF_LINHA`).
- Relógio dormindo à espera do jogador acorda com qualquer mudança da loja e com `start()`.

## Pela metade

- Mudança de tamanho do canvas: o desenho síncrono (`drawNow`) saiu, porque custava ~25 ms no toque
  da largada com a CPU 4×. Agora o tamanho novo é anotado (`pendingSize`, em `RaceCanvas.tsx`) e
  aplicado no desenho seguinte. `tsc`, Biome e `tests/frameLoop.test.ts` passam; FALTA rodar de novo
  `e2e/ritmo.spec.ts` + `e2e/movimento.spec.ts` e a comparação de imagens com essa versão.

## Falta

- trocar `PERF_LINHA` no documento
- `npm run check:fast`
- encerrar os `vite preview` das portas 4331 a 4333 (subidos por este pacote)
