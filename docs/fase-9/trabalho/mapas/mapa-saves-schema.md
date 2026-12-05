## 1. Schema da carreira (`src/domain/schemas.ts`)

- `export const CAREER_SCHEMA_VERSION = 12;` (:1536; histórico das versões no comentário :1509-1535, que ganha a linha da 13).
- Raiz: `CareerStateSchema = z.object({ schemaVersion: z.literal(CAREER_SCHEMA_VERSION), id, createdAt, updatedAt, seed, …, finance: FinanceSchema, …, milestones: z.array(MilestoneSchema) })` (:1635-1717).
- **Nenhum `.default(` no arquivo** e só 11 `.optional()`. Não há `.strict()` nem `passthrough`: `z.object` (zod ^4.6.7) descarta chave desconhecida. Campo novo de raiz é obrigatório no schema e preenchido pela migração e por `createCareer` (`src/engine/career/createCareer.ts:278`, ao lado de `milestones: []`).
- Identidade: `id: \`career-${seed.toString(16)}\`` (`createCareer.ts:205`). Cópias em outros slots e exportações têm o mesmo `id`. `raceResumeKey` usa `seed|createdAt|season|round` (`raceResume.ts:52`).
- Finanças:
  - `LEDGER_KEYS` (:486-519), a última é `'transition'`. `LEDGER_LABELS: Record<LedgerKey, string>` (`src/domain/labels.ts:141`) é exaustivo: chave nova sem rótulo não compila. `FinanceScreen.tsx:123-125` itera `LEDGER_KEYS`.
  - `TransactionSchema = z.object({ season: z.number().int(), round: z.number().int(), key: LedgerKeySchema, amount: z.number(), label: z.string() })` (:523-530).
  - `FinanceSchema` (:614-635): `cash: z.number()` ("Negativo = dívida, com juros no fim da temporada"), `seasonTotals: z.record(z.string(), z.number())`, `transactions: z.array(TransactionSchema)`.
  - Lançamento: `post(finance: Finance, season: number, round: number, key: LedgerKey, amount: number, label: string): Finance` (`src/engine/career/economy.ts:92`). Arredonda, ignora zero e guarda **só os 60 últimos** (`ECONOMY.TRANSACTION_LIMIT`, :45). `seasonTotals` zera no fechamento (:280). O extrato não é registro durável.
  - Renda tributável é uma soma explícita de chaves (economy.ts:234-250): chave nova fica isenta, como `investor` e `crowdfund`.

## 2. Migrações (`src/persistence/migrations.ts`)

- Passo a passo (:61-71):
  1. subir a versão e ajustar o schema;
  2. `migrateVN.ts` (N = origem) só com dados, sem motor;
  3. registrar em `MIGRATIONS` na chave N (:310-322, hoje 1..11);
  4. `UPDATE_FIXTURES=1 npx vitest run tests/fixtures.test.ts` e testar o degrau em `tests/save.test.ts` com `migrateStep`.
- Assinaturas:
  - `type Migration = (data: Loose) => Loose` (:101);
  - `migrateStep(data: Loose, from: number): Loose` (:325), que carimba `schemaVersion: from + 1`;
  - `migrateCareerData(raw: unknown): unknown` (:331);
  - `NewerSchemaError` (:108).
- Modelo para a v13: `migrateV10.ts:36-52` e `migrateV6.ts:27-37`, no padrão `campo: isObject(data.campo) ? data.campo : <vazio>`, idempotente. `migrateV11.ts:256` só reescreve textos; as listas dele são cópias congeladas (migração não lê dados de hoje).
- Sucessão e aposentadoria montam o estado por `{ ...career, … }` (`succession.ts:108/342/447`, `executive.ts:174`), então um campo de raiz novo atravessa gerações. É indício forte; não li todas as construções.

## 3. `saveService.ts`

- `SAVE_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const` (:33). Chaves: `<slot>`, `<slot>.backup` (:76), `<slot>.original-v<N>` (:78-79).
- `SaveEnvelope { format: typeof SAVE_FORMAT; schemaVersion: number; savedAt: string; checksum: string; summary: SaveSummary; career: CareerState }` (:49-56).
- `createEnvelope(career, now)` (:123): integridade, depois `updatedAt = now`, depois checksum.
- `parseEnvelope(raw): CareerState` (:138), nesta ordem: formato; checksum sobre o conteúdo original; migração; `CareerStateSchema.safeParse`; `validateCareerIntegrity`; `relabelStoredMoney`.
- **Armadilha:** `relabelStoredMoney` (:178-208) passa todas as strings do save por `relabelMoney` (troca "€" e "R$" pelo símbolo da moeda da carreira) e `fixStoredPlurals`. Preço em dinheiro real nunca vai escrito no save; só ids e números.
- `saveCareer(storage, slot, career, now): Promise<SaveEnvelope>` (:219): valida de novo pelo schema, recusa sobrescrever save mais novo (`NewerSaveError`), grava original, slot e backup num `setMany`. Sem espaço, abre mão do backup.
- `loadCareer` (:332) cai para o backup, exceto em `NewerSaveError`. `listSaves` (:364) só lê os 4 slots.
- `deleteSave` (:385) apaga só `[slot, slot.backup]`.
- `exportCareer(career, now): string` (:436) e `importCareer(json): CareerState` (:440).
- Autosave na store (`src/store/gameStore.ts`): `autosave(career)` (:356) chama `recordProgress` e grava só a carreira mais recente; `now = () => new Date().toISOString()` (:265); `importJson` (:599); `loadSlot` (:579); `removeSlot` (:623).

## 4. Integridade e adulteração

- `checksumOf = cyrb53(canonicalStringify(value))` (`checksum.ts:40`). O próprio comentário (:22-26) diz que não é criptográfico e não impede fraude deliberada.
- `tests/save.test.ts:79-84` mostra que recomputar o checksum depois de editar é aceito se schema e integridade passarem. **Um save importado pode ser adulterado**: caixa e contador de pacotes são forjáveis.
- `validateCareerIntegrity(career): string[]` (`integrity.ts:11`): nas finanças só confere ação sem cotação ou repetida (:185-186) e números finitos (:206-208). **Caixa negativo é válido.** É aqui que entram as conferências do registro de compras (ids únicos, quantidade dentro do limite).

## 5. Fora do save

| Onde | API | Conteúdo hoje |
|---|---|---|
| `StorageAdapter` (`storage.ts:6-13`): `get(key): Promise<unknown>`, `setMany(entries: Record<string, unknown>)`, `delete(keys: string[])`, `keys()`; `kind: 'device' \| 'indexeddb' \| 'localstorage' \| 'memory'` | assíncrona, JSON | saves e `PROGRESS_KEY` |
| Preferências (`preferences.ts`): `readPreference(key): string \| null` (:23), `writePreference(key, value: string \| null)` (:33) | síncrona; localStorage `apex.<chave>` com espelho no Capacitor Preferences (`restorePreferences` :50, chamado em `platform/boot.ts`) | `settings`, `lastExport`, `birthDraft`, `lastRoute`, `raceResume`, `haptics` (legado) |

- Navegador: IndexedDB `apex-motorsport-dynasty`, store `saves` (`storage.ts:15-16`), ou localStorage com prefixo `apex-motorsport-dynasty:` (:83). O `setMany` do localStorage não é atômico.
- Aplicativo: `DeviceFileStorage` (`deviceStorage.ts:36`), um arquivo `encodeURIComponent(key).json` em `Directory.Data/saves` (`platform/deviceFiles.ts`), com `setMany` tudo ou nada.
- `migrateStorage(source, target)` (`deviceStorage.ts:141`) leva todas as chaves, então uma chave nova no mesmo adaptador migra sozinha.
- `progress.ts`:
  - `PROGRESS_KEY = 'progresso-do-aparelho'` (:19);
  - `ProgressSchema = z.object({ version: z.literal(1), achievements: z.record(z.string(), z.object({ at, career })), reported: z.array(z.string()), helmet: z.enum(COSMETIC_IDS), hallOfFame: z.array(HallOfFameEntrySchema) })` (:46-54);
  - `loadProgress(storage): Promise<DeviceProgress>` (:62) devolve `emptyProgress()` em qualquer falha de parse;
  - `saveProgress(storage, progress)` (:73);
  - `unlockedCosmetics(progress): CosmeticId[]` (:83) libera só o padrão e as recompensas de conquista;
  - `chooseHelmet(progress, helmet)` (:93) recusa o que não está liberado;
  - `mergeCareerProgress(progress, career, now): ProgressUpdate` (:115).
- A store grava o progresso em fila: `progressQueue`, `recordProgress` (:326), `persistProgress` (:308), só quando mudou (:331); `setHelmet` (:937); leitura em `initStorage` (:546).
- `settings.ts`: `interface Settings { textSize; colorBlind; reduceMotion; haptics; musicVolume; effectsVolume; notifications: NotificationChoice }` (:24-38); `NOTIFICATION_CHOICES = ['unasked', 'on', 'off']` (:40); chave `settings` (:53); `parseSettings` (:61) cai no padrão campo a campo; `updateSettings(patch: Partial<Settings>)` (:108).

## 6. Testes que travam a área

- `tests/fixtures.test.ts`:
  - `RECIPES: Record<string, () => CareerState>` (:71), 21 receitas;
  - com `UPDATE_FIXTURES` (:428-440) grava `tests/fixtures/v<atual>/<nome>.json` pelo `exportCareer`, depois de conferir a integridade;
  - falha sem pasta `v1..vN` (:442), com arquivo de versão diferente da pasta (:446) ou com receita sem arquivo (:452).
  - Cenário novo: uma entrada em `RECIPES`, um bloco de asserções e uma linha na tabela de `tests/fixtures/README.md`.
  - A `v12` pesa 22 MB; a `v13` soma outro tanto.
- `tests/save.test.ts`:
  - ida e volta exata, `expect(loaded).toEqual({ ...career, updatedAt: NOW })` (:52-59): o motor não pode escrever campo fora do schema;
  - **:470-471 têm `[1..12]` e `[1..11]` fixos** e quebram ao subir a versão;
  - modelo do degrau em :845-904 (`readdirSync('tests/fixtures/v10')`, `migrateStep`, rodar duas vezes);
  - cópia original em :1094-1257.
- `tests/regression.test.ts:69-78`: todo arquivo de toda versão abre, passa na integridade, reexporta igual e segue jogável. A `v13` entra sozinha. O golden guarda estatísticas, não checksums.
- `tests/autosave.test.ts`:
  - `CountingStorage` conta como gravação de save todo `setMany` com chave diferente de `PROGRESS_KEY` (:29), e :47 e :60 esperam exatamente `[['auto']]` e `[['auto','auto.backup']]`. **Gravar uma chave nova do aparelho durante importação ou autosave quebra o teste**; grave só quando mudar, ou ajuste o filtro de propósito.
  - Caminhos `v12` fixos (:46, 75, 121, 135, 160, 172). Pela leitura continuam passando com a v13.
- `tests/hallOfFame.test.ts:122-137` (progresso sobrevive a `deleteSave`) e `tests/device.test.ts:120-137`.
- `tests/determinism.test.ts`:
  - `LOGIC` inclui `src/persistence` e `src/config` (:275): nada de `Date.now` ou `new Date()` ali (:348-352); a data vem da store.
  - **`crypto`, `getRandomValues` e `randomUUID` são proibidos em todo `src` fora de `rng.ts` (:339-341)**: hash de PIN com `crypto.subtle` falha.
  - O motor não lê flags (:358-360).
- `tests/featureFlags.test.ts:5-13`: lista exata `['ads','premium','storeAchievements']`, todas `false`. Flag nova ou ligada exige mudar o teste.
- `tests/designSystem.test.ts:292-303`: `parseSettings` contra `DEFAULT_SETTINGS`.
- `sim/dynasty.ts:178` valida a carreira pelo schema a cada fechamento.

## 7. Encaixe da Fase 9

**(a) Aparelho e conta da loja**

- Premium, itens de visual comprados e fila de estornos pendentes: módulo novo (`src/persistence/entitlements.ts`, por exemplo) com chave própria no `StorageAdapter`, no molde de `progress.ts`. Ou seja: zod com `version`, leitura que nunca trava, funções puras, data vinda da store, fila própria.
- Não ponha isso em `ProgressSchema`. Com `version: z.literal(1)` e `loadProgress` voltando vazio, um campo obrigatório novo ou uma versão nova **apaga conquistas e Hall da Fama de quem já joga**. Se for mexer lá, só com `.optional()`.
- A chave não pode coincidir com slot, `.backup`, `.original-vN` nem `__teste_de_gravacao`.
- É cache, e o arquivo é forjável: a fonte da verdade é a loja (restaurar compras).
- Capacete comprado: estender `unlockedCosmetics` e `chooseHelmet` para aceitar os itens possuídos e acrescentar os ids em `COSMETIC_IDS`. Nunca remover id: `helmet: z.enum(COSMETIC_IDS)` invalidaria o progresso inteiro.
- Consentimento de anúncios: campo em `Settings` no padrão `notifications`, ou preferência própria. A leitura é síncrona, antes do `initStorage`, e tem espelho no aparelho.
- PIN dos responsáveis: preferência ou a chave nova, guardado como `cyrb53` com sal (`checksum.ts:27`), por causa da trava de `crypto`. É barreira, não segurança.

**(b) Save v13**

- Campo de raiz novo, sem `.max()` no schema (o limite 3 mora em `balance.ts`; a trava fica no motor e em `integrity.ts`). Exemplo: `store: { cashPacks: Array<{ id: string; productId: string; amount: number; season: number; round: number; at: string; refundedAt: string | null }> }`.
- Vazio em `migrateV12.ts` e em `createCareer.ts`.
- Crédito por `post(...)` com `LedgerKey` nova, mais o rótulo em `LEDGER_LABELS`.
- Estorno: função pura do motor que, para cada `id` estornado ainda não marcado, lança o valor negativo e marca `refundedAt`. É idempotente. Caixa negativo não quebra schema nem integridade, mas rende juros (`LOAN_INTEREST` 0,14).
- O estorno chega pelo aparelho, e o save afetado pode não estar aberto, estar em vários slots ou só no backup. Por isso a fila fica no aparelho, por id de compra, e é aplicada em `loadSlot` e `importJson`, onde hoje roda `recordProgress`.
- Um backup anterior à compra não tem o dinheiro nem o registro, então é coerente. O limite de 3 guardado só no save é contornável por edição.

## 8. Não confirmado

- Não rodei testes: o comportamento de `autosave.test.ts` e dos demais depois da subida de versão é leitura de código.
- Não li todas as construções de `CareerState` em `succession.ts` e `executive.ts`.
- `package.json` (:29-37) não tem plugin de compras nem de anúncios; como as lojas entregam restauração e estorno está fora do que li.
- Persistência do Capacitor Preferences e de `Directory.Data` após reinstalar: só o que os comentários dizem (entra no backup do aparelho). Reinstalar provavelmente apaga PIN e cache de premium.
- Decisões de produto em aberto: se compra estornada libera vaga no limite de 3, e se o estorno pode deixar o caixa negativo.