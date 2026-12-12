# Fluxo da carreira, store e navegação — mapa para a Fase 9

## 1. Store: `src/store/gameStore.ts` (um único `create<GameStore>((set, get) => …)`, :300)

**Estado** (`GameStore`, :93-149): `storage: StorageAdapter`, `career: CareerState | null`, `saveStatus: SaveStatus` (`idle | saving | saved{at,slot} | error{message,problems?}`, :77), `slots: SlotInfo[]`, `originalCopies`, `notice: string | null`, `lastOutcome: EventOutcomeView | null`, `lastExportAt`, `birthDraft: BirthDraft | null`, `progress: DeviceProgress`, `achievementToasts: AchievementId[]`, `hallOfFameToasts: string[]`. Corrida ao vivo, **fora do save**: `liveRace: RaceSimState | null`, `raceTimeline`, `raceMode`, `pitRequest`, `skipPlannedStop`, `autoEngineer`, `raceSteps: PlayerRaceInput[]`, `racePlan`, `raceShownLap`, `raceShownTime`, `raceResume: RaceResume | null`, `raceSeekLap`, `raceSeekTime` (zerados por `RACE_RESET`, :428).

**Ações** (:141-262, todas):
```ts
initStorage(): Promise<void>; refreshSlots(): Promise<void>; refreshOriginalCopies(): Promise<void>;
exportOriginalCopy(slot: SaveSlotId, version: number): Promise<string>; markExported(): void;
beginBirth(): BirthDraft; rerollBirth(allowed: number): void; newCareer(input: NewCareerInput): Promise<void>;
loadSlot(slot: SaveSlotId): Promise<void>; importJson(json: string): Promise<void>; exportJson(): string | null;
saveToSlot(slot: SaveSlotId): Promise<void>; removeSlot(slot: SaveSlotId): Promise<void>;
exitToMenu(): void; dismissNotice(): void; dismissOutcome(): void;
setTrainingFocus(focus: TrainingFocus): void; setTrainingIntensity(intensity: TrainingIntensity): void;
setSideJob(job: SideJob): void; joinAcademy(): void; launchCrowdfund(): void; signInvestor(offerId: string): void;
invest(product: InvestmentProduct, amount: number): void; resolveEvent(eventId: string, choiceId: string): void;
startWeekend(options?: { rest?: boolean }): void; runPractice(program: PracticeProgram): void;
runQualifying(approach: QualifyingApproach): void;
simulateAbsentWeekend(choices?: { program?: PracticeProgram; approach?: QualifyingApproach }): void;
watchAbsentWeekend(choices?: { program?: PracticeProgram; approach?: QualifyingApproach }): void;
beginRace(plan?: StrategyPlan): void; setRaceMode(mode: RaceMode): void; requestPit(compound: TyreCompound | null): void;
setSkipPlannedStop(skip: boolean): void; setAutoEngineer(auto: boolean): void;
stepRace(teamOrder?: 'obey' | 'ignore'): void; answerMoment(choice: MomentChoice | null): void;
resumeRace(toEnd: boolean): void; noteLapShown(lap: number): void; noteTimeShown(time: number): void;
clearRaceSeek(): void; simulateRestOfRace(): void; completeWeekend(): void;
negotiateOffer(offerId: string, demand: NegotiationDemand): void; startNextSeason(offerId: string): void;
retire(): void; beginTransition(role: TransitionRole): void;
buyStock(stockId: string, shares: number): void; sellStock(stockId: string, shares: number): void;
buyProperty(catalogId: string, use: Property['use']): void; setPropertyUse(propertyId: string, use: Property['use']): void;
sellProperty(propertyId: string): void; openBusiness(catalogId: string): void; upgradeBusiness(businessId: string): void;
sellBusiness(businessId: string): void; buyStake(teamId: string, share: number): void; sellStake(stakeId: string): void;
takeLoan(amount: number, seasons: number): void; repayLoan(loanId: string): void; setLifestyle(lifestyle: Lifestyle): void;
setKartFunding(childId: string, funding: SupportLevel): void; setChildSupport(childId: string, support: SupportLevel): void;
beginHandover(): void; cancelHandover(): void;
resolveSuccession(heirId: string, path: 'driver' | 'executive', seat?: engine.HeirSeat): void;
hireStaff(staffId: string): void; dismissStaff(role: StaffRole): void;
setDepartment(department: 'engineers' | 'mechanics', level: number): void; upgradeFacility(key: FacilityKey): void;
setDevelopment(change: { allocation?: DevValues; spend?: ResearchSpend }): void; setAreaShare(area: DevArea, share: number): void;
ownerTransfer(amount: number): void; setLineup(driverIds: string[]): void;
acceptTeamSponsor(sponsorId: string): void; dropTeamSponsor(sponsorId: string): void; leaveTeam(): void;
startExecutiveSeason(plan: ExecutivePlan): void; foundTeam(categoryId: CategoryId, name: string, color: string): void;
visit(route: string): void; dismissTutorial(): void;
seeMilestone(id: string): void; setHelmet(helmet: CosmeticId): void;
dismissAchievementToasts(): void; dismissHallOfFameToasts(): void;
```
`ExecutivePlan` (`src/engine/management/executive.ts:889`): `{kind:'continue'} | {kind:'spectate'} | {kind:'transition'; role} | {kind:'job'; offerId} | {kind:'buy'; listingId} | {kind:'found'; categoryId; name; color}`.

**Como grava** (ajudantes privados do closure; ação nova tem de nascer dentro dele):
- `apply(transition: (career) => CareerState, options: { save: boolean; keepNotice?: boolean })` (:410): chama o motor, `set({career: next, notice: null})`, `void autosave(next)`. **Erro do motor não é lançado**: vira `notice`. O teste de sucesso usado no próprio arquivo é `if (!get().notice)` (:857, :904).
- `action(fn)` (:423) = `(...args) => apply(c => fn(c, ...args), {save: true})`.
- `autosave(career): Promise<void>` (:356): `recordProgress(career)` → `saveStatus: saving` → fila que só grava a carreira mais recente, depois de `afterNextPaint()` (:276; rAF + `setTimeout`, com teto de 250 ms se a página estiver escondida) → `saveCareer(storage, 'auto', career, now())` (:380). A promessa resolve com a carreira gravada.
- Progresso do aparelho: `recordProgress` (:326) enfileira `mergeCareerProgress(before, career, now())`, atualiza `progress` e os toasts, e `persistProgress` (:308) faz `saveProgress(storage, progress)` + `reportToStore(…)`. Lido em `initStorage` (:546, `loadProgress(storage)`). Chave `PROGRESS_KEY = 'progresso-do-aparelho'` (`src/persistence/progress.ts:19`), no mesmo `StorageAdapter`. `deleteSave` apaga só `[slot, backupKey(slot)]` (`saveService.ts:388`).
- Relógio: `const now = () => new Date().toISOString()` (:265) existe só na store; a persistência recebe `now` por parâmetro.
- Corrida interrompida: `rememberRace()` → `saveRaceResume` (localStorage, `persistence/raceResume.ts`).

**Flags**: a store lê uma só, `isFeatureEnabled('storeAchievements')` (:311). Na interface, só `BirthScreen.tsx:26,47` (`premium`). `src/config/featureFlags.ts:19`: `FEATURE_FLAGS = { premium: false, ads: false, storeAchievements: false }`; `isFeatureEnabled(flag: FeatureFlag): boolean` (:54); `VITE_FEATURE_FLAGS` só vale fora da produção (:47).

## 2. Rotas e moldura

`src/ui/App.tsx:67-108` (HashRouter):
- Sem moldura: `/` MainMenuScreen, `/new` BirthScreen, `/new/piloto` NewCareerScreen, `/ajustes` MenuSettingsScreen, `/menu/conquistas`, `/menu/hall-da-fama`, `/dev/catalogo` (só com `import.meta.env.DEV`, lazy, :50,75).
- Dentro de `<Route element={<CareerLayout />}>` (:85): `/dashboard`, `/weekend`, `/driver`, `/team`, `/career`, `/paths`, `/life`, `/finance`, `/family`, `/dinastia`, `/help`, `/calendar`, `/standings`, `/history`, `/premios`, `/conquistas`, `/hall-da-fama`, `/saves`, `/settings`. `ByMode` (:53) troca piloto/dirigente. `*` → `/`.
- Guardas: `CareerLayout` sem carreira → `<Navigate to="/">` (`CareerLayout.tsx:80-84`); `MainMenuScreen.tsx:33` com carreira → `/dashboard`. **O menu principal só existe sem carreira carregada.**
- Módulo: `useGameStore.subscribe(syncHelmet)` → `setPlayerHelmet(career?.playerDriverId ?? null, progress.helmet)` (App.tsx:41-43): é o gancho do visual comprado.

`CareerLayout.tsx`:
- `NAV: readonly NavItem[]` (:54-71), `NavItem { to; label; icon: LucideIcon; modes: 'both'|'driver'|'executive' }`. `MAIN` (:74-78) diz quais são principais; o resto cai no "Mais" (`moreLinks`, :302-330, grade de 2 colunas + botão "Menu principal" = `exitToMenu()`). Diálogo `aria-label="Mais telas"` (:443 largo, :574 em pé).
- `inSecondary` (:251-253) tem lista fixa `['/finance','/family','/dinastia','/premios']` para rotas fora do NAV.
- Trilho largo: itens de `min-h-[3.25rem]` + cabeçalho `h-12`; hoje 5 principais + "Mais" (minha conta: 360 px de 390). Um 6º principal estoura a altura de referência. Em pé: `grid-cols-5` fixo (:541).
- Barra de topo larga (:480-499): categoria/ano, etapa, `TopStat` Caixa, Reputação, Campeonato, `SaveIndicator` (`role="img"`, "Salvo em …"); `topSlot` é tomado pela corrida.
- `<Outlet>` é substituído por `SuccessionScreen` (se `career.succession`) ou `MilestoneScreen` (se `!liveRace && nextUnseenMilestone(career)`) (:154-155, :386): precedente para tela cheia dentro da moldura.
- `visit(location.pathname)` (:147) e `writeLastRoute(pathname+search)` (:151) a cada rota.

`chrome.tsx`: `interface Chrome { setRaceBar(open: boolean): void; wide: boolean; topSlot: HTMLElement | null; actionSlot: HTMLElement | null; registerAction(info?: string): () => void }` (:14); `useRaceBarSpace(open: boolean)` (:39); `WIDE_QUERY` (:53); `primaryAction(career): PrimaryAction | null` (:80-92), nesta ordem: sucessão/aposentado → null; `weekend` → "Continuar fim de semana"; `pendingEvents` → "Resolver decisão"; transição no meio do ano; `executiveOffseason` → "Planejar a temporada"; `offseason` → "Ver propostas"; `isSeasonComplete` → "Fechar a temporada"; senão "Ir para o fim de semana".

`ScreenAction.tsx`: `ACTION_BAR_HEIGHT = '3.5rem'`; `ActionBar({ info?: ReactNode; children; visible?: boolean })` (`role="region"`, `aria-label="Próximo passo"`, z-20); `ScreenAction({ children; onClick: () => void; disabled?; tone?: 'accent'|'attention'; title?; className? })` faz portal para `actionSlot` no formato largo.

## 3. Menu, Ajustes, Ajuda, Saves

- `MainMenuScreen.tsx`: coluna esquerda: "Continuar" (:114, `aria-label="Continuar: …"`), "Nova carreira" → `/new` (:134), grade de 2 colunas Conquistas/Hall da Fama (:139-148). Coluna direita: card "Carregar carreira" com rodapé "Importar save (.json)" + "Ajustes" → `/ajustes` (:166-182). `load('auto')` navega para `readLastRoute() ?? '/dashboard'` (:43).
- `SettingsScreen.tsx`: `SettingsPanel()` (:18) com dois `Card`: "Leitura" (:24) e "Movimento, vibração, avisos e som" (:47); `SettingsScreen` (na carreira) e `MenuSettingsScreen` (:117). Um ajuste é: campo em `interface Settings` (`src/ui/settings/settings.ts:24`: `textSize, colorBlind, reduceMotion, haptics, musicVolume, effectsVolume, notifications`), padrão em `DEFAULT_SETTINGS` (:43), saneamento em `parseSettings(raw, legacyHaptics)` (:61), gravação por `updateSettings(patch: Partial<Settings>)` (:108) → `writePreference('settings', JSON)` (localStorage `apex.settings`, espelhado no Capacitor Preferences: `persistence/preferences.ts:33`), leitura por `useSettings()`. Controles do kit: `Switch`, `Segmented`, `Slider`.
- `HelpScreen.tsx`: `TOPICS` (:106-190; ids `piloto, fim-de-semana, carreira, dinheiro, familia, metas, depois`), cada um `{ id, title, icon, items: readonly string[] | (() => readonly string[]) }`; aba em `?tab=`; números vêm das tabelas de `balance.ts`.
- `SavesScreen.tsx`: `useGameStore()` sem seletor (:23); slots, "Apagar" com confirmação + `feedback('riskyDecision')` (:159), exportar/importar/copiar/colar. Nada de compras aqui.
- Textos que hoje prometem o premium: `BirthScreen.tsx:118-126` ("por enquanto, ainda não há compra"), `kit/Secret.tsx:96` (`LockedCard`).

## 4. Máquina de estados de uma temporada

| Estado | Campos | Tela | Ação que sai |
|---|---|---|---|
| Entre etapas | `weekend: null`, `nextRoundIndex < calendar.length`, `pendingEvents` | `/dashboard`, `/weekend` (card "Próxima etapa", WeekendScreen.tsx:52) | `resolveEvent`; `startWeekend` (recusa com pendências: `engine/career/weekend.ts:78`) |
| Treino | `weekend.phase='practice'` (`WeekendStateSchema`, schemas.ts:397) | `PracticePhase` | `runPractice` |
| Classificação | `phase='qualifying'` | `QualifyingPhase` | `runQualifying` |
| Grid | `phase='race'`, `liveRace=null` (+`raceResume`) | `PreRacePhase` (:292) | `beginRace(plan)` / `resumeRace` |
| Corrida | save igual; store `liveRace`, `raceTimeline`… | `RaceStage` → `RaceBroadcast` ou `RaceView` (:520); barras `RaceControlBar`/`MomentBar` (`useRaceBarSpace`) | `stepRace`, `answerMoment`, `simulateRestOfRace` |
| Resultado | `liveRace` terminada | `RaceResultPanel` (`components/RaceView.tsx:44`), "Concluir etapa e salvar" | `completeWeekend()` |
| Sem o jogador / dirigente | `weekend.playerParticipates=false` | card :147 / `ExecutiveWeekendScreen` (ExecutiveScreens.tsx:330) | `watchAbsentWeekend`, `simulateAbsentWeekend` |
| Fechamento (piloto) | `offseason != null` (`OffseasonSchema`, :1364: `offers`, `awards`, `notes`…), `nextRoundIndex === calendar.length` | `SeasonOverPanel` (DashboardScreen.tsx:422), `/premios` (AwardsScreen), `/career` aba "Propostas" (CareerScreen.tsx:59-78), `/paths` | `negotiateOffer`, portas, `retire`, **`startNextSeason`** |
| Fechamento (dirigente) | `executiveOffseason != null` (:1426) | `ExecutiveCareerScreen` (:529), `/premios` | **`startExecutiveSeason(plan)`**, `foundTeam` |
| Sucessão | `succession != null` (:1006) | `SuccessionScreen` no lugar do Outlet | `resolveSuccession` |
| Momento marcante | `milestones` não visto | `MilestoneScreen` | `seeMilestone` |

O fechamento **não é ação da store**: `engine.completeWeekend` chama `closeSeason`/`closeExecutiveSeason` na última etapa (`weekend.ts:228,231`); `closeSeason` termina em `checkMortality(...)`, que pode abrir a sucessão. `startNextSeason` (`offseason.ts:471`) devolve `season+1`, `year+1`, `nextRoundIndex: 0`, `rounds: []`, `offseason: null` e já põe cartões de começo de temporada (`addSeasonStartStoryEvents`, `beginSeasonFamily`).

### (a) Ponto "entre temporadas"
Depois do toque que assina o ano seguinte e antes do Painel da temporada nova. Ações que marcam a passagem:
- `startNextSeason(offerId)` (store :875; botão "Assinar"/"Cumprir o contrato", `CareerScreen.tsx:562-573`, logo após `feedback('contractSigned')`);
- `startExecutiveSeason(plan)` (:918; botões em `ExecutiveScreens.tsx:646,654,659,684,772,918`) e `foundTeam` (:919; UI :974);
- `resolveSuccession(…, 'driver', …)` (:902): herdeiro piloto sempre começa temporada nova (`succession.ts:926,1008`); herdeiro dirigente fica no mesmo ano (:884-901).

Sinal observável: `career.season` sobe 1 com o mesmo `career.id` e `offseason`/`executiveOffseason` nulos. Cuidados: `apply` engole o erro (conferir `!get().notice` ou a temporada); `apply` usa `void autosave`: para mostrar anúncio só com o ano novo gravado, esperar a promessa de `autosave`; `loadSlot`/`importJson` trocam a carreira inteira e não podem disparar; logo depois podem entrar `MilestoneScreen` e cartões pendentes. `AwardsScreen.tsx:100` ("Ir para a próxima temporada") só navega para `/career` e é opcional: não serve de gatilho.

### (b) Onde nenhum anúncio pode aparecer
Pelo estado, não pela rota (com `weekend` aberto o jogador ainda navega pelo trilho): `career.weekend !== null` (treino, classificação, grid, corrida, resultado até `completeWeekend`), `liveRace !== null`, `raceResume !== null`, `liveRace.pendingMoment`/`pendingTeamOrder`, `raceBar` da moldura. Rotas: `/weekend` (WeekendScreen, ExecutiveWeekendScreen, RaceBroadcast, RaceView). Também desaconselhável: `career.succession`, momento marcante por ver, `/new` e `/new/piloto`.

### (c) Loja e Modos de jogo
- **Loja na carreira**: item em `NAV` (CareerLayout.tsx:54-71), fora de `MAIN` → aparece no "Mais"; rota dentro do `CareerLayout` em App.tsx (ex.: `/loja`). Rotas-filhas fora do NAV entram em `inSecondary` (:253).
- **Loja no menu**: rota sem moldura no padrão `MenuAchievementsScreen` (`AchievementsScreen.tsx:98-113`: conteúdo compartilhado + `<Link to="/">`), botão na grade :139-148 ou no rodapé do card :166-182. Sem carreira ali: pacote de dinheiro (por save) só faz sentido na loja de dentro da carreira.
- **Modos de jogo**: no menu, junto de "Nova carreira" (:134); o fluxo é `/new` → `/new/piloto` → `newCareer(input)` (`NewCareerScreen.tsx:87`). `NewCareerInput` (`engine/career/createCareer.ts:46`) não tem campo de modo: modo gravado na carreira = campo novo = save v13.
- **Controle dos responsáveis/PIN e restaurar compras**: card novo em `SettingsPanel` (vale nas duas entradas, `/settings` e `/ajustes`).
- **Ajuda**: novo tópico em `TOPICS`.

## 5. `e2e/fluxo-principal.spec.ts` (844×390, build de produção)
Teste 1 (:11-84): `/` → botão "Nova carreira" → h1 "Nascimento" → "Sortear de novo" (nome acessível exato "Sortear de novo: 3 sorteios restantes" → 2; recarrega e continua 2) → "Continuar" → preenche Nome/Sobrenome → `getByRole('button', {name: /Começar|Iniciar|Assinar/}).last()` → `#/dashboard` → `getByRole('banner').first()` contém "Etapa 1 de 10" e `R$` → "Ir para o fim de semana" → primeiro botão com "Iniciar"/"Começar" → "Disputar treino livre" → "Disputar classificação" → "Grid de largada" → "Ir para a largada" → lance "Largada" → região "Comandos da corrida" ("8×", "Agressivo", "Conservador"; base da barra ≤ 390 px) → "Simular até o fim" → "Concluir etapa e salvar" → "Etapa 2 de 10" + `img` `/^Salvo em/` → reload → `/^Continuar:/` → `#/weekend` → `irPara('Calendário')`. Testes 2-4 abrem fixtures v3 e usam `irPara` (Fim de semana, Equipe, Carreira, Histórico, Classificação, Gestão).
`irPara` (`e2e/apoio.ts:123`) casa o link por `^nome`, no trilho ou no diálogo "Mais telas".

## 6. Travas e armadilhas
- **Playwright roda o build de produção** (`playwright.config.ts:28`): `VITE_FEATURE_FLAGS` é ignorada. Tela atrás de flag desligada não entra em `e2e/telas.spec.ts`; e a regra do CLAUDE.md pede tela nova nessa lista.
- `tests/featureFlags.test.ts`: falha se a lista de flags deixar de ser exatamente `ads, premium, storeAchievements` ou se alguma estiver ligada. Flag nova ou ligada = editar o teste de propósito.
- `tests/determinism.test.ts:339`: `crypto`, `getRandomValues`, `randomUUID` proibidos em todo `src` e `sim`, menos `src/engine/rng.ts` → **hash do PIN não pode usar `crypto.subtle`** (há `cyrb53` em `persistence/checksum.ts:27`). :335 proíbe `Math.random` em tudo; :348 proíbe relógio em `src/engine, data, domain, config, persistence, sim` (datas de compra/anúncio vêm da store ou de `src/platform`); :358 o motor não lê flags; :362 o motor não toca `window`/`document`.
- Vitest roda em `environment: 'node'` (`vite.config.ts:15`) e importa a store (`tests/autosave.test.ts`, `usability.test.ts`): módulo importado pela store não pode tocar `window`/`document` na carga. `tests/offline.test.ts:51`: `@capacitor/*` só em `src/platform`; :32: nenhum recurso de rede em `src`.
- `tests/designSystem.test.ts:291-304` compara `parseSettings(...)` com `toEqual`: campo novo em `Settings` quebra os dois testes até serem atualizados. :92: passo `3` de espaçamento limitado a `STEP_3_LEFT = 106` (CareerLayout e SavesScreen ainda usam).
- `ProgressSchema` (`progress.ts:46`) tem `version: z.literal(1)` e `loadProgress` devolve `emptyProgress()` se o parse falhar: campo novo obrigatório sem `.default` (ou subir a versão) **zera conquistas e Hall da Fama** na gravação seguinte. `unlockedCosmetics`/`chooseHelmet` (:83-95) só liberam visual vindo de conquista.
- Seletores frágeis: `getByRole('button', {name: 'Ajustes'})` e `'Nova carreira'` no menu casam por trecho (botão "Ajustes da loja" ou "Nova carreira em desafio" dá ambiguidade); `/Começar|Iniciar|Assinar/ .last()` na criação do piloto; `getByRole('banner').first()` (um `<header>` novo antes da barra de topo quebra); item de NAV cujo rótulo comece com o nome de outro (`^Conquistas`, `^Carreira`).
- `readLastRoute` (`preferences.ts:120`) só aceita um segmento (`/loja` volta no "Continuar"; `/loja/x` não).
- Save: `CAREER_SCHEMA_VERSION = 12` (`schemas.ts:1536`); o próximo é `migrateV12.ts`, chave 12 em `MIGRATIONS` (`migrations.ts:321`). O CLAUDE.md ainda diz "versões 1 a 11".

## 7. Não confirmado
- Se um anúncio nativo em tela cheia dispara `visibilitychange` no WebView (afetaria `afterNextPaint`, `useReminderScheduling` em `ui/notifications/reminders.ts:30` e a anotação de tempo da transmissão).
- Se o menu em 844×390 comporta mais dois botões sem reprovar toque/espaço em `telas.spec.ts` (não rodei nada).
- O estado exato depois de `retire()` no fechamento (`retireFromDriving`, `executive.ts:160`): li só o começo.
- A conta de altura do trilho é minha, não medida.
- Não li `RaceBroadcast.tsx` por inteiro (redesenho da transmissão fica com outra área), nem `PathsScreen`, `FinanceScreen`, `NotificationPrompt`.