# PT-A2: transmissão da corrida não redesenha sem necessidade (regra 12)

Medições e scripts de apoio (fora do repositório): `/tmp/claude-0/s/765227279595/scratchpad/a2/`
(`medir-desenhos.cjs`, `build-antes/`, `antes-cpu1.txt`, `antes-cpu4.txt`, `perf-antes.txt`).

## Pronto e testado

- Medição de ANTES (build do commit c05bff6, servido em `build-antes/`): 60 desenhos/s em todos os
  estados com o canvas na tela (andando, pausada, lance aberto, página oculta simulada) e 120 quadros
  pedidos/s (dois laços); depois da bandeirada, 0 desenhos e 60 quadros pedidos/s (relógio ocioso).
  `npm run perf` de antes: transmissão a 13,9 quadros/s, p95 100 ms, thread 100% (CPU 4×).
- `src/ui/race/frameLoop.ts` (laço puro: teto com acumulador, estado sujo, assentamento, página
  oculta, retomada) e `tests/frameLoop.test.ts` (41 testes, passando).

## Pela metade (compila; falta conferir no navegador)

- `src/ui/race/RaceCanvas.tsx`: usa o laço novo, `memo`, resize sem reatribuir, invalidações.
- `src/ui/race/useRacePlayback.ts`: relógio só tocando, dorme à espera do jogador, `onTimeChange`.
- `src/ui/race/raceScene.ts` + `trackPainter.ts`: camada da pista com a câmera parada.
- `src/ui/race/liveries.ts`: `onCarArtChange`. `RaceBroadcast.tsx`: passa `onTimeChange`.

## Falta

- medir DEPOIS e conferir os e2e (`ritmo`, `movimento`, `telas`, `fluxo-principal`)
- e2e novo em `e2e/ritmo.spec.ts`
- `docs/fase-9/desempenho-transmissao.md`
- `npx biome check` nos arquivos e `npm run check:fast`
