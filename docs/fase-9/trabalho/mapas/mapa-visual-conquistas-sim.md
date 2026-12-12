# Fase 9 — visual, progresso do aparelho, serviços de jogos, simulador e travas

## 1. Cosméticos (Fase 7): só existem capacetes

**Dados** — `src/data/cosmetics.ts`
- `:11` `COSMETIC_IDS = ['capacete-padrao','capacete-dourado','capacete-topo','capacete-chuva','capacete-familia','capacete-lenda','capacete-oficina'] as const`; `type CosmeticId`.
- `:23` `type HelmetPattern = 'stripe' | 'star' | 'drops' | 'chevron'`
- `:25` `interface HelmetDesign { id: CosmeticId; name: string; description: string; shell: string | null; stripe: string | null; pattern: HelmetPattern }`
- `:35` `HELMET_DESIGNS: readonly HelmetDesign[]`; `:87` `helmetDesign(id: CosmeticId): HelmetDesign`.
- O CLAUDE.md fala em "cores de pintura", mas o arquivo não tem nenhuma: só capacetes.

**Liberação** — por conquista: `AchievementInfo.reward: CosmeticId | null` (`src/data/achievements.ts:83`); seis conquistas liberam os seis capacetes.

**Guarda** — `src/persistence/progress.ts`
- `:19` `PROGRESS_KEY = 'progresso-do-aparelho'` (fora dos saves; `deleteSave` não toca).
- `:46` `ProgressSchema = { version: z.literal(1), achievements: record, reported: string[], helmet: z.enum(COSMETIC_IDS), hallOfFame: [] }`; `type DeviceProgress`.
- `:62` `loadProgress(storage): Promise<DeviceProgress>`; `:73` `saveProgress(storage, progress)`; `:83` `unlockedCosmetics(progress): CosmeticId[]`; `:93` `chooseHelmet(progress, helmet): DeviceProgress`; `:115` `mergeCareerProgress(progress, career, now: string): ProgressUpdate`; `:157` `markReported(progress, ids)`.
- O módulo não lê o relógio: `now` vem da store.

**Aplicação**
- Store: `setHelmet(helmet: CosmeticId): void` (`src/store/gameStore.ts:260`, `:937`), gravação em fila (`progressQueue`, `:305`).
- `src/ui/App.tsx:41` assina a store e chama `setPlayerHelmet(driverId: string | null, cosmetic: CosmeticId): void` (`src/ui/race/liveries.ts:154`, variável de módulo `playerHelmet`).
- `liveries.ts:243` `liveryFor(categoryId: CategoryId, teamId: string, primary: string, driverId: string, carNumber?: number): CarCanvas | null`; a chave do cache (`:247`) inclui o id do capacete especial. `:164` `helmetFor(driverId): string`. `:338` `drawVectorCar(g, style, length, width, primary, accent, helmet)` (reserva: só a cor da casca).
- Pintura hoje: `Team.color` × máscara; contraste `accentFor(teamId, primary)` (`:143`); desenho `PATTERNS[textHash('pattern|'+teamId) % 5]` (`:206`, `:264`).

**Onde aparece desenhado**
- Corrida: `src/ui/race/raceScene.ts:510-512`.
- Telas: `CarSprite` (`src/ui/components/CarSprite.tsx:24`, props `{ categoryId, teamId, color, driverId?, number?, className?, style?, title? }`), usado em Dashboard `:150`, Weekend `:373`, Team `:91`, RaceBroadcast `:551`.
- `CategoryCarArt.tsx:12`: imagem estática da categoria, sem pintura nem capacete.
- `kit/Portrait.tsx:11`: retrato ou iniciais com a faixa da cor da equipe; sem capacete nem macacão.
- Escolha: `HelmetPicker`, `src/ui/screens/AchievementsScreen.tsx:17`.

**Item a item**

| Item | Existe hoje | Menor caminho |
| --- | --- | --- |
| Capacete | Sim, ponta a ponta | Novos `HelmetDesign`; `unlockedCosmetics` passa a unir conquistas e compras |
| Pintura do kart/carro | Só a da equipe | Um `setPlayerLivery` no molde de `setPlayerHelmet`, sobrepondo contraste e desenho só quando `driverId` é o do jogador, com o id na chave do cache; o desenho em vetor precisa do mesmo |
| Número | Não escolhível | Ver abaixo |
| Macacão | Nada (nenhuma tela desenha o piloto) | Componente novo no kit e no catálogo |
| Comemoração no pódio | Nada | Ver abaixo |
| Coleções temáticas | Nada | Lista de dados agrupando ids |

- **Número**: `assignCarNumbers(driverIds): Record<string, number>` (`src/engine/broadcast/timeline.ts:169`) tira 2 a 99 do hash do id. Chega à interface por `useCareerView().carNumbers` (`src/ui/hooks/useCareer.ts:32`) e por `StandingRow.number` (`timeline.ts:193`). O caminho é sobrepor na interface nesses dois pontos, trocando com quem já tiver o número; não muda sorteio. `tests/visualIdentity.test.ts:49` exige número único e igual na garagem e na corrida. O sprite `kart-regional` tem `number: null` (`liveries.ts:38`): no primeiro degrau o número não aparece no carro.
- **Comemoração**: `kit/Celebration.tsx:10` exporta só `CelebrationCard({ eyebrow, title, name, team, teamColor, detail, meta, art?, className? })`, sem variantes, usado em `MilestoneScreen.tsx:63`. Há sons `victory`/`podium`/`title` em `src/ui/feedback/feedback.ts:22`. Uma variante comprada entraria como prop nova no kit; com "reduzir movimento", só esmaece.

**Armadilhas**
- `tests/achievements.test.ts:267`: todo `HELMET_DESIGNS` que não é o padrão tem de ser prêmio de uma conquista. Capacete de loja nessa lista quebra o teste: use outra lista ou mude o teste de propósito.
- `loadProgress` devolve `emptyProgress()` se o schema falhar. Trocar `version: z.literal(1)` ou acrescentar campo obrigatório sem `.default()` apaga conquistas e Hall da Fama na leitura seguinte. Remover um id de `COSMETIC_IDS` tem o mesmo efeito.
- `tests/determinism.test.ts:171` fixa `textHash('accent|vortex')`, `'helmet|player'`, `'pattern|cerrado'`.
- Constante exportada em maiúsculas em `src/data` (por exemplo `SHOP_ITEMS`) falha em `tests/balance.test.ts` se não entrar em `NOT_BALANCE`; preços vão em `balance.ts`.
- Nomes de coleções sem marca real: nenhum teste pega marca nova.

## 2. Conquistas e Hall da Fama como modelo para os desafios

`src/engine/achievements/criteria.ts`
- `:158` `type Criterion = (career: CareerState, facts: AchievementFacts) => boolean;` (não exportado).
- `:59` `export interface AchievementFacts { characters: Character[]; races: FamilyRace[]; seasons: ClosedSeason[] }`
  - `Character { id; generation; wins; topWins; titles: CategoryId[]; raced: Set<CategoryId> }`
  - `FamilyRace { driverId; categoryId; entry: RaceEntryResult; race: RaceResult; current: boolean }`
  - `ClosedSeason { categoryId; mode; championDriverId; championTeamId; playerTeamId; standings; awards }`
- `:105` `achievementFacts(career): AchievementFacts`; `:161` `achievementCriteria: Readonly<Record<AchievementId, Criterion>>`; `:281` `achievementsMet(career): AchievementId[]`; `:287` `newAchievements(career, unlocked: ReadonlySet<string>)`.
- Critérios já próximos dos desafios pedidos:
  - `'topo-nascendo-pobre'` (`:178`): `birth.origin === 'humble'` e renda ≤ `ACHIEVEMENT_RULES.POOR_INCOME_MAX`.
  - `'mais-piloto-que-carro'` (`:201`): campeão com equipe de rank > `UNDERDOG_CAR_RANK`.
  - `'pior-kart'` (`:187`).
- Limites:
  - A força das equipes (`rankTeams(career.teams)`) só vale na temporada em curso. "Campeão com equipe pequena" tem de ser conferido no fechamento (`career.offseason`), como `'mais-piloto-que-carro'`.
  - Os fatos não trazem idade. Para "topo antes dos 22": `career.dynasty.lineage[].bornYear` (`schemas.ts:914`; o fundador entra na criação, `createCareer.ts:242`) com `SeasonSummary.year`, ou o momento `topDebut` de `career.milestones` (tem `year` e `driverId`, `schemas.ts:1612`).
- `tests/achievements.test.ts:189` trava 40 conquistas, um caso (`CASES`) por id e o formato do id do Game Center. Desafios devem ter catálogo próprio (`src/data` + `src/engine/challenges`), não entrar em `ACHIEVEMENT_IDS`.
- Números dos critérios: `ACHIEVEMENT_RULES` (`src/config/balance.ts:1136`).

`src/engine/hallOfFame/hallOfFame.ts`
- `:25` `interface HallOfFameCandidate { driverId; name; nationality; family; titles; wins; topWins; awards; seasons; firstYear; lastYear; bestCategoryId; points }`
- `:90` `hallOfFamePoints(record)`; `:98` `hallOfFameRecords(career)`; `:146` `hallOfFameCandidates(career)` (corte `HALL_OF_FAME.MIN_POINTS`, desempate `compareText`).
- `hallOfFameRanking(progress)` (`progress.ts:152`) é o único ranking que existe, e é local. `hallOfFamePoints` serve de pontuação para um ranking de loja.

## 3. `src/platform/gameServices.ts`: o que falta para ranking

- Hoje: `:23` `interface GameServicesBridge { signIn(): Promise<boolean>; unlock(storeId: string): Promise<void> }`; `:32` `connectGameServices(next)`; `:37` `storePlatform(): 'gameCenter' | 'playGames' | null`; `:68` `reportToStore(unlocked, reported, options?: StoreReportOptions): Promise<AchievementId[]>`.
- Nenhum plugin de serviços de jogos está em `package.json`; `src/platform/boot.ts` não chama `connectGameServices`; todo `store.playGames` é `null`; a flag `storeAchievements` está desligada.
- Falta:
  - `submitScore(leaderboardId: string, score: number): Promise<void>` e `showLeaderboard(leaderboardId?)` na ponte;
  - a tabela de ids de ranking por loja;
  - uma fila de pontuações pendentes no aparelho, no molde de `progress.reported` + `markReported`;
  - a chamada em `persistProgress` (`gameStore.ts:308`);
  - teste com ponte falsa, como `tests/achievements.test.ts:276-306`.
- Travas:
  - `tests/offline.test.ts:32` proíbe `fetch(`, `XMLHttpRequest` e `new WebSocket` em todo `src` (exceção: `crashReporting.ts`). Ranking só pelo plugin nativo; não há ranking no navegador.
  - `tests/offline.test.ts:51`: só `src/platform` importa `@capacitor/*`.
  - `tests/featureFlags.test.ts:6,11` fixa exatamente três flags, todas desligadas. Flag nova ou ligada exige mudar o teste de propósito.

## 4. Simulador

- **Política do robô** (`sim/policy.ts`), só pela API pública do motor e sem sorteio:
  - `:20` `interface Choices { program?; approach?; mode?; eventChoice?; moments?: MomentPolicy }`; `:34` `type MomentPolicy = 'style' | 'safe' | 'bold'`.
  - `:60` `botRace(career, choices?, watch?)`; `:108` `playRound(career, choices?, watch?)`; `:97` `resolvePending(career, choiceIndex = 0)`; `:137` `pickBestOffer(career, preference?)`; `:218` `botOffseason(career, preference?): { career; offerId; door: BotDoor }`; `:293` `botTraining`; `:309` `playCareer`; `:324` `interface LifePolicy`.
  - Mexer em qualquer decisão muda o golden e a linha de base (cabeçalho, `:8`).
- **Execução** (`sim/run.ts`): `:45` `SimOptions { seeds; seasons; firstSeed; talent; moments?; generations? }`; `:67` `DEFAULT_SIM_OPTIONS`; `:75` `SIM_CHOICES`; `:88` `SIM_POPULATION` (congelada); `:585` `simulateCareer(seed, options, onDynastyStep?): CareerSample`; `:1368` `summarize(samples, options): SimSummary`; `:1509` `runSimulation(options, onCareer?): SimResult`. Data fixa `CREATED_AT` (`:43`).
- **Relatório** (`sim/report.ts:93` `formatReport(summary): string`): um vetor `out`, `section(título)`, seções 1 a 13 em ordem (`:112`…`:453`); a 11 só com `summary.dynasty`. Cada seção nova veio com módulo próprio (`sim/progress.ts`: `ProgressSample` → `progressStats` → `progressSection`; `sim/targets.ts`).
- **Seção nova**: "14. …", depois da 13 (`report.ts:453-454`), com um campo novo em `SimSummary` e um `sim/<tema>.ts` que só lê as amostras. As amostras atravessam `postMessage` (`sim/parallel.ts:54`): só dados simples.
- **Relatório idêntico**:
  - `tests/sim.test.ts:1177`: duas execuções dão o mesmo texto.
  - `:1371`: igual com `--jobs` 1, 2 e 8.
  - `:1388-1397`: `summary.options` com `toEqual` nas seis chaves atuais; opção nova em `DEFAULT_SIM_OPTIONS` quebra este teste e o `:100`.
  - `tests/simTargets.test.ts:481,551`: a 13 vem depois da 12 e o que vem antes dela não muda.
  - Nenhum teste compara com `docs/simulador/fase-8.txt`: a regra 8 é conferida com `diff` à mão. Uma seção 14 muda só o fim; as seções 1 a 13 têm de sair idênticas.
- `sim/run.ts:32` importa `@/ui/race/pacing` (`playedRoundSeconds`): mexer no ritmo da transmissão muda a meta "tempo de uma etapa" da seção 13.

## 5. Travas

**`tests/determinism.test.ts`**
- `:275` `LOGIC = ['src/engine','src/data','src/domain','src/config','src/persistence','sim']`.
- Em todo `src` e `sim`, inclusive `src/ui`, `src/store` e `src/platform`:
  - `:336` `RANDOM = /Math\s*(\.\s*random|\[\s*['"`]random)|\brandom\s*[,}][^;]*=\s*Math\b/`;
  - `:340` `/\bcrypto\b|getRandomValues|randomUUID/`, permitido só em `src/engine/rng.ts`. Um hash de PIN com `crypto.subtle` falha aqui;
  - `:345` as constantes `0x6d2b79f5|0x811c9dc5|0x01000193` fora de `rng.ts`. Não dá para reimplementar FNV: use `hashSeed`/`textHash`, ou `cyrb53` de `src/persistence/checksum.ts` (não criptográfico).
- Só em `LOGIC`:
  - `:279` `CLOCK` (`Date.now`, `new Date()` sem argumento, `Date()`, `performance.`), exceção `sim/cli.ts`;
  - `:281` `LOCAL_TIME` (`.getDay/getDate/getMonth/getFullYear/getHours/…/getTimezoneOffset`, `toLocaleDateString/TimeString`);
  - `:283` `DEVICE_LOCALE` (`localeCompare`, `toLocaleLower/UpperCase`, `Intl.X()` e `toLocaleString()` sem idioma).
  - Passam: `new Date(número)`, `Date.UTC(...)`, `Date.parse(...)`, `getUTC*`.
- `:359` `src/engine`, `src/data`, `src/domain` e `sim` não importam `config/featureFlags` nem leem `import.meta.env`. Premium, anúncio e compra não podem ser lidos pelo motor: entram como parâmetro ou como dado no save.
- `:364` os mesmos diretórios sem `window`/`document`/`localStorage`/`indexedDB`/`navigator`.
- Relógio permitido fora de `LOGIC`: `src/store/gameStore.ts:265` (`const now = () => new Date().toISOString()`), `src/ui/notifications/reminders.ts:25`, `src/ui/format.ts:42`, `src/monitoring/crashReporting.ts:66`, `performance.now` em `EventsPanel.tsx:65` e `useRacePlayback.ts:94`.

**`tests/balance.test.ts`**
- Só varre `src/data` e `src/engine`.
- `:193` todo `export const NOME_EM_MAIUSCULAS` (três caracteres ou mais) desses diretórios tem de estar em `BALANCE_TABLES` (`src/config/balance.ts:1441`, mapa `caminho → nomes` das tabelas antigas) ou em `NOT_BALANCE` (`:17`, dentro do teste).
- `:204` `const MAIUSCULA` sem `export` falha se não estiver em `KNOWN_PRIVATE` (`:132`), que também falha se um nome listado sumir.
- `:179` o mapa só cita o que existe; `:188` sem repetição; `:222` `balance.ts` não importa o motor.
- Tabela nova em `src/config/balance.ts` não precisa de registro: basta exportar. `BALANCE_TABLES` só cresce quando um número antigo continua em `src/data` ou `src/engine`.

**`tests/regression.test.ts` e golden**
- `:25` compara `referenceCheckpoints()` (`tests/regression/digest.ts:115`) com `tests/golden/simulation.json`. Cada ponto tem resultado, pontos, finanças e `hash` do estado inteiro, sem os textos e sem `schemaVersion`.
- Campo novo em `CareerState` (pacotes comprados por save, modo de jogo) muda o hash: regravar com `UPDATE_GOLDEN=1` e explicar no PR. Também exige a v13 com migração.
- `:69` todo `tests/fixtures/v*/*.json` abre, passa em `validateCareerIntegrity` e segue jogável (há v1 a v12).

## 6. Desafio semanal "igual para todos"

- Sem rede (`offline.test.ts`), a semana só pode vir do relógio do aparelho, lido na store ou na interface, no molde de `now()` (`gameStore.ts:265`) passado a `createCareer(input, seed, now)` e `mergeCareerProgress(..., now)`.
- Proposta:
  - `weekIndex = Math.floor(Date.now() / 604_800_000)` na store (UTC, sem `getDay`);
  - no motor, função pura `weeklyChallenge(weekIndex: number)` com `createRng(hashSeed('desafio-semanal', weekIndex))` e a semente da carreira `hashSeed('desafio-semanal', weekIndex, 'carreira')`;
  - `weekIndex` gravado no save do desafio, para recarregar não trocar de semana.
- Nos testes e no simulador a semana é um número fixo.
- `randomSeed()` (`rng.ts:28`) não serve: é acaso de verdade.

## Não confirmado

- Se existe um plugin Capacitor mantido que cubra Game Center e Play Games com ranking (nada instalado; não pesquisei).
- O efeito de uma pintura do jogador no orçamento de quadros da transmissão. `RaceCanvas.tsx:75-80` redesenha a cada `requestAnimationFrame` sem teto, com `devicePixelRatio` limitado a 2; `liveryFor` usa cache, então o custo extra seria só na primeira montagem.
- A execução dos testes: não rodei a suíte; tudo acima vem da leitura do código.
- Se `e2e/telas.spec.ts` confere o contraste das cores de `HELMET_DESIGNS` no seletor (não li o trecho).