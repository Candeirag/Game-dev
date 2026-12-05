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

## Pela metade

- (nada)

## Falta

- conferir `e2e/telas.spec.ts`, `fluxo-principal`, `prints-fase-4`
- `npm run perf` de depois
- `docs/fase-9/desempenho-transmissao.md`
- `npm run check:fast`
