# Transmissão da corrida e desempenho (regra 12) — mapa para a Fase 9

Só leitura; não rodei testes nem `npm run perf`.

## 1. O laço hoje

Dois `requestAnimationFrame` independentes, que nunca param enquanto a tela está montada:

| Laço | Onde | Por quadro |
|---|---|---|
| Relógio | `src/ui/race/useRacePlayback.ts:92-175` (`tick`; rAF em :105 e :173) | Reagenda sempre; sai em :110 se `!playingRef.current`. Tocando: luzes (:113-123), avança `timeRef` (:125), `stepRace()` da store ao passar do `horizon` (:137-160), `setWaiting` (:161), `setTime` a cada 180 ms (:168-171, número solto). |
| Desenho | `src/ui/race/RaceCanvas.tsx:76-81` | Reagenda sempre e chama `drawScene(...)` sem condição nenhuma. Não recebe `playing`: só `timeRef` e `lights`. |

Assinaturas:

```ts
// raceScene.ts:446
export function drawScene(g: CanvasRenderingContext2D, input: SceneInput, memory: SceneMemory, width: number, height: number, now: number): void
// :31  SceneInput { timeline; circuit; art: TrackArt; teams; drivers; time; camera: CameraMode; focusId; mineIds: ReadonlySet<string>; lights: number | null; still: boolean; textScale: number }
// :55  SceneMemory { lateral: Map; side: Map; shift: Map; camera: {x;y;scale} | null; lastFrame: number; hits: {driverId;x;y}[] }
// :227 export function placeCars(rows: StandingRow[], circuit: Circuit, memory: SceneMemory, dt: number, singleFile: boolean, size: Pick<VehicleDefinition, 'length' | 'width'>): Placed[]
// :428 export function stepCamera(current: SceneCamera, goal: SceneCamera, dt: number, view: { still: boolean; follow: boolean; shortSide: number }): SceneCamera
// trackPainter.ts:153 / :323 / :301
export function buildTrackArt(circuit: Circuit, boxColors: readonly string[], gridSize: number): TrackArt
export function drawTrack(g: CanvasRenderingContext2D, art: TrackArt, wetness: number): void
export function drawBridges(g: CanvasRenderingContext2D, art: TrackArt, wetness: number): void
// RaceCanvas.tsx:12  Props { timeline; circuit; teams; drivers; timeRef: MutableRefObject<number>; camera: CameraMode; focusId: string; mineIds; lights: number | null; still?: boolean; onSelect(driverId: string): void; className?: string }
// useRacePlayback.ts:24
export type PlaybackPhase = 'grid' | 'lights' | 'racing' | 'paused' | 'order' | 'moment' | 'suspended' | 'finished';
// :26 RacePlayback { timeRef; time; playing; speed; phase; lights; behindLive; toggle(); start(); setSpeed(n); restart(); goLive(); seekLap(n); seekTime(n); skipLap(); finish() }
```

`drawScene` refaz tudo a cada quadro:
- `standingsAt` + `lapInfoAt` (:452-453), `placeCars` (:457), câmera (:460-469).
- `clearRect` (:479, uma vez por quadro) e `drawTrack` inteiro (:484): grama em padrão, cerca de 46 árvores com `save/rotate/drawImage`, uns 14 `stroke` de `Path2D`, dois deles tracejados.
- Carros, fumaça e anel de ultrapassagem (:488-551), `drawBridges` (:550), safety car (:554-564).
- Etiquetas com `measureText` por carro (:574-632), chuva com até 270 `textHash01` de texto por quadro (:635-648), minimapa (:650), semáforo (:651).

Dependem do relógio de parede (`now`), não do tempo de corrida:
- o `dt` das suavizações (:448): câmera 5/s e 3,5/s (:414-415), lado 7/s (:236), recuo 2,2/s (:238);
- a chuva (:640);
- as luzes do safety car (:562, trocam a cada 1/3 s).

Ordem dos laços (inferência): efeito de filho roda antes do de pai, então `draw` roda antes de `tick` e a imagem anda um quadro atrás do relógio.

**Cache que já existe**
- Geometria da pista em `Path2D`, uma vez por circuito: `buildTrackArt`, memoizado em `RaceCanvas.tsx:42`.
- Padrão de grama, uma vaga só, por contexto (`trackPainter.ts:272-288`).
- Pintura de cada carro em canvas fora da tela (`liveries.ts:55`, `liveryFor` :243) e máscara por categoria (:53).
- **Não há camada rasterizada da pista**: o cabeçalho de `trackPainter.ts:5-7` diz que é vetor de propósito, para o zoom ficar nítido.

**Estados**

| Estado | O que acontece |
|---|---|
| Pausado | `tick` sai em :110; o canvas redesenha 60×/s a mesma imagem. Só mudam as suavizações (assentam em 1 a 2 s), a chuva e as luzes do safety car. |
| Lance aberto | `playing` segue true; `target` fica preso em `tl.horizon` (:139-143). No lance da largada o tempo é 0. Canvas a 60 quadros/s de imagem parada: o caso apontado no PR #31. `useStageAboveMoment` (`MomentBar.tsx:32-48`) encolhe o palco, o que dispara o `ResizeObserver` do canvas. |
| Luzes | `tick` retorna em :121; só `lights` muda, a cada 0,55 s; o canvas redesenha tudo. |
| Terminada | `RaceBroadcast.tsx:254-267` troca por `RaceResultPanel`: o canvas desmonta, mas o `tick` segue a 60 Hz sem fazer nada. |
| Reduzir movimento | `stillCamera` (`RaceBroadcast.tsx:120`) força `camera='overview'` e `still=true`; `stepCamera` vai direto ao destino (:429). Pista 100% estática, rasterizada todo quadro. A chuva continua caindo. |
| Segundo plano | Nenhum dos laços ouve `visibilitychange`. O único ouvinte (`RaceBroadcast.tsx:167-182`) só grava `noteTimeShown`. Na volta, `dt` é limitado a 0,1 s (:106; `raceScene.ts:448`), sem salto. `playing` não muda. |
| 2×/4×/8× | `SPEEDS: [1, 2, 4, 8]` (`balance.ts:1191`). Só multiplica o tempo por quadro (:125) e as luzes por √velocidade (:114). Mesmos quadros/s; mais `stepRace` por segundo. |

**setState e re-render**
- `setWaiting` (:161) é chamado em todo quadro tocando, quase sempre com o mesmo valor. O React descarta valor igual, mas são 60 chamadas/s.
- `setTime` (:168-171) dispara cerca de 5,5/s: re-render do `RaceBroadcast` inteiro (958 linhas), com `standingsAt` e `eventsUntil` de novo (:136-137), torre, cabeçalho em portal e `RaceCanvas`, que não é `memo`.
- Cada `stepRace` atualiza a store e gera outro render: cerca de 7/s em 8× no topo.
- `setLights` só na mudança (`showLights`, :97-102). `useRaceBanners` e `useRaceFeedback` não têm setState por quadro.
- `RaceView.tsx:177` (cronometragem) usa `setInterval`, sem canvas. `CircuitMap.tsx` é SVG memoizado, sem laço.

## 2. `npm run perf` (`scripts/medir-desempenho.mjs`)

- `transmissao(sessao, ms = 3000)` (:341-352) roda uma vez por etapa, logo após "largada (lance com o piloto)" (:451-452). Devolve `{ quadros, p95, ocupada }`.
- `quadros` vem de `window.__perf.quadros` (:228-238): mede a cadência do rAF da página, **não os desenhos do canvas**. Com um teto, esse número tende a subir; o que tem de cair é `ocupada`.
- Condições: 844×390, densidade 2, CPU 4× (:286), pintura em software (pessimista).
- Não há opção para medir só a transmissão. O mais curto: `npm run perf -- --rodadas 1 --etapas 1 --sem-fechamento`.
- Antes/depois: `npm run build && cp -r dist ../build-antigo`, depois `npm run perf -- --comparar ../build-antigo --sem-fechamento`. Com `--json` sai `rodadas[].transmissoes[]`.
- **Números gravados: não achei nenhum da transmissão.**
  - `docs/fase-8/` só tem `verificacao-manual.md`, que cita o comando sem números (:27-29).
  - O PR #31 traz a tabela dos passos (etapa 3,4 → 2,75 s; thread 7,8 → 6,0 s), sem quadros por segundo. Diz: "o canvas redesenha a cada quadro, mesmo parado num lance. Limitar isso muda o visual; fica para você decidir".
  - O commit `81394f5` diz só "com a CPU 4× mais lenta, os quadros passam de 50 ms".
  - A linha de base precisa ser medida antes de mexer.

## 3. O que os testes travam

- **`tests/raceScene.test.ts`** chama `placeCars` e `stepCamera` com `dt = 1/60` próprio; não usa o laço nem `drawScene`.
  - Falha se o salto entre quadros passar de 1,6 a 1,8 × `stride` (1× e 8×), se um carro sair da largura, se a sobreposição passar de 0,4 a 0,6%, ou se houver lado a lado atrás do safety car.
  - Falha se a câmera ficar mais de 25% do lado menor atrás do carro, e confere valores exatos de `stepCamera` (:233-244).
  - Um teto de quadros não o afeta. Mudar o retorno de `placeCars`/`stepCamera` quebra; acrescentar campos a `SceneMemory` não.
- **`e2e/movimento.spec.ts`**: transições de até 300 ms; com menos movimento, nenhuma de posição ou tamanho e até 150 ms; "Câmera geral" pressionada e "Meu piloto" não (:205-206, :218); `piscando` (:139-149) só enxerga animações CSS, o canvas fica fora.
- **`e2e/ritmo.spec.ts`**: corrida de 19 voltas em 1× entre 60 s e 120 s de relógio de parede. Se o relógio rodar abaixo de 10 Hz, o limite de `dt` atrasa a corrida e o teste reprova.
- **`e2e/telas.spec.ts`**: prints com a corrida pausada (:173, :207). Não há comparação de pixels (`toHaveScreenshot` não é usado).
- **`tests/determinism.test.ts:278`**: `src/config` está em `LOGIC`, então nada de `performance.` ou `Date.now` lá. Em `src/ui` pode (já há em `useRacePlayback.ts:94`).
- **Vitest roda em `node`** (`vite.config.ts:15`, só `tests/**/*.test.ts`): sem DOM nem render de componente. O laço tem de ser um módulo puro com relógio injetado.

## 4. Plano

Base: novo `src/ui/race/frameLoop.ts`, puro, sem DOM:
`createFrameLoop({ host: { request, cancel }, maxFps, ambientFps, settleMs, needsFrame(), draw(now) })`, devolvendo `start/stop/invalidate/setVisible/drawn`. `RaceCanvas` o usa no lugar de :75-81.

**(2) Onde mora o número.** Tabela nova em `src/config/balance.ts`, ao lado de `ROUND_PACING` (:1172), reexportada por `pacing.ts`:

```ts
export const BROADCAST_RENDER = { MAX_FPS: 30, AMBIENT_FPS: 0, SETTLE_SECONDS: 2, HUD_REFRESH_MS: 180, MAX_PIXEL_RATIO: 2 } as const;
```

- Precedente: `ROUND_PACING` ("Não é regra de jogo", :1159-1163) e `HISTORY_LIMITS`.
- `tests/balance.test.ts` só varre `src/data` e `src/engine`. O simulador não lê a tabela, então o relatório sai idêntico (regra 8).
- Traz junto os dois números soltos: 180 ms (`useRacePlayback.ts:168`) e o `2` de `RaceCanvas.tsx:66`.
- Sem mudança de save (regra 5).
- Armadilha: num visor de 60 Hz, comparar com 33,3 ms sem tolerância cai para 20 quadros/s. Usar acumulador (`ultimo = now - (decorrido % intervalo)`) e testar em 50, 60 e 120 Hz.
- Risco visual: o maior da lista. Na câmera que acompanha, a pista já rola dezenas de pixels por quadro; a 30 fica mais picado. Testar 30, 45 e 60 no aparelho.

**(1) Estado sujo.**
- `RaceCanvas` desenha só se mudou `timeRef.current`, algum campo de `latest.current` (comparação rasa: `timeline`, `camera`, `focusId`, `lights`, `still`, `textScale`, `art`...), o tamanho, ou se há recurso novo.
- Depois da última mudança, segue desenhando por `SETTLE_SECONDS`, ou até `memory` marcar "assentado" (campo novo preenchido por `placeCars`/`drawScene`).
- Chuva e luzes do safety car com a corrida parada: congelar (`AMBIENT_FPS: 0`, passando um relógio de animação que só anda tocando) ou rodar a poucos quadros/s. É decisão do dono, porque muda o visual. Congelar também corrige a chuva em "reduzir movimento".
- Armadilhas:
  - Sprites (`loadCarSprites`), cenário (`loadScenery`, sem callback hoje) e fontes chegam depois do primeiro quadro. Hoje o redesenho contínuo os pega; com estado sujo, o grid com o lance da largada aberto ficaria com carros em vetor para sempre. Precisam invalidar (`.then(invalidate)`, `document.fonts.ready`), assim como `setPlayerHelmet`.
  - `resize()` (:64-71) reatribui `element.width` a cada callback, o que limpa o canvas mesmo sem mudar de tamanho, e roda depois do rAF. Comparar o tamanho e desenhar na hora, dentro do `resize`.
  - `memory.hits` (clique) continua válido em quadro pulado.
- Risco visual: baixo, se a janela de assentamento existir. Sem ela, pausar congela a câmera no meio do deslize e muda os prints.

**(3) Página oculta.** `visibilitychange` em `frameLoop` (cancela; ao voltar, zera `memory.lastFrame` e redesenha uma vez) e no `tick`. Melhor ainda: o efeito de :92 depender de `playing`, para o `tick` só existir tocando; isso também mata o laço ocioso do resultado. `last` reinicia no efeito. Não mexer em `playing`. Risco: nenhum.

**(4) Cache da pista.**
- Só com câmera parada (geral assentada, ou `still`): canvas fora da tela do tamanho do canvas, com `drawTrack`, refeito quando muda câmera, tamanho, `ratio`, `wetness` em degraus, cenário ou `art`. Por quadro: `drawImage` + carros + `drawBridges` ao vivo.
- Na câmera que acompanha, não: o mundo inteiro no zoom × densidade não cabe em memória (estimativa; não medi os traçados reais). Ali, só deixar de desenhar árvores e arquibancadas fora da vista.
- Armadilha: `grassPattern` tem uma vaga só por contexto. Dois contextos alternando a refazem todo quadro; trocar por `WeakMap`.
- Risco: nitidez igual; a transição de pista molhada passa a ser em degraus.

**(5) setState.**
- Guardar o último `waiting` num local, como `showLights`.
- `React.memo` em `RaceCanvas`.
- Opcional: tirar torre e cabeçalho para componentes memoizados.
- Não mexer na ordem dos hooks. Risco: baixo.

**Como testar**
- `tests/frameLoop.test.ts`, com host falso e relógio falso:
  - imagem parada → 0 desenhos depois da janela e nenhum rAF pendente;
  - tocando a 60 e a 120 Hz com `MAX_FPS` 30 → 30 ± 1 por segundo;
  - `invalidate()` → exatamente 1;
  - oculto → 0, e a volta sem `dt` acumulado;
  - redimensionar → desenho imediato.
- Função pura `needsFrame(anterior, atual)`, com teste próprio.
- No perf, contar desenhos sem tocar o código do jogo: em `instrumentar()`, embrulhar `CanvasRenderingContext2D.prototype.clearRect`. `drawScene` o chama uma vez por quadro; o outro uso é `CarSprite.tsx:44`, então filtrar pelo `aria-label` "Corrida ao vivo".
- Medição nova de 3 s **com o lance da largada aberto**, entre :450 e :451. Esperado: de cerca de 60 desenhos/s para 0, com a thread perto de 0%.

## 5. Não confirmado

- Quadros por segundo e thread ocupada atuais da transmissão: sem registro, não medi.
- Se o WebView do Capacitor dispara `visibilitychange` ao ir para o fundo: `@capacitor/app` não está instalado; o projeto já conta com o evento em `reminders.ts:34` e `settings.ts:173`.
- Cadência do rAF em aparelhos de 90 ou 120 Hz.
- Custo real de cada parte de `drawScene`: sem perfil; `drawTrack` como o mais caro é leitura do código.
- Tamanho em unidades dos traçados reais.