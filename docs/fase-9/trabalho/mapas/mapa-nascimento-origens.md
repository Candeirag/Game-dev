# Nascimento, origens e nova carreira: mapa para a Fase 9

Só leitura; nenhum teste foi rodado. Branch em `e8726c8`, save v12 (`src/domain/schemas.ts:1536`).

## 1. O que são "as origens bloqueadas da Fase 2"

São **só texto e cadeado**: não existe regra, número nem caminho de código para elas.

- Enum do save: `BIRTH_ORIGINS = ['humble', 'racer-parent', 'business-parent', 'mechanic-parent', 'abroad'] as const` (`schemas.ts:1554`); `Birth.origin: BirthOriginSchema` (`:1565`).
- Textos em `src/data/birth.ts:234-290`:
  ```ts
  export interface OriginInfo { id: BirthOrigin; name: string; summary: string;
    perks: readonly string[]; drawbacks: readonly string[]; premium: boolean; }
  export const BIRTH_ORIGIN_INFO: Readonly<Record<BirthOrigin, OriginInfo>>
  export const BIRTH_ORIGIN_ORDER: readonly BirthOrigin[]
  ```

| id | nome | premium | vantagens | custos |
|---|---|---|---|---|
| `humble` | Família humilde | false | Ninguém espera nada de você | Pouco dinheiro da família, por pouco tempo |
| `racer-parent` | Família de piloto | true | Contatos nas equipes; Reputação inicial maior | Comparação constante com quem correu antes na família |
| `business-parent` | Família de empresários | true | Muito dinheiro inicial | Fama de quem só corre com o dinheiro da família |
| `mechanic-parent` | Família de mecânicos | true | Aprende acerto mais rápido | Pouco dinheiro |
| `abroad` | Nascer em outro país | true | Escolha do país de nascimento | Outra moeda, outra escada |

- `drawBirth` grava `origin: 'humble'` fixo (`src/engine/birth/draw.ts:85`). `racer-parent` já é usado pelo herdeiro (`heirBirth`, `src/engine/dynasty/heritage.ts:316`); `isHeirBirth` (`:279-281`) exige também `parents.mother === father === 'dinastia'`, e `tests/heritage.test.ts:502` já trava que um fundador com `racer-parent` **não** é tratado como herdeiro.
- Interface: `BirthScreen.tsx:114-153`, card "Outras origens" com um `LockedCard` por origem premium e o texto "por enquanto, ainda não há compra"; cabeçalho fixo `Família humilde · Brasil · {cidade}` (`:88`). `NewCareerScreen.tsx:59-60`: `const nationality = 'BR'`; campo "Nascimento" só leitura (`:175`).
- `LockedCard({ title, summary, children, label = 'Premium' })` (`src/ui/kit/Secret.tsx:72-99`): `aria-disabled="true"`, sem `onClick`, sr-only "Bloqueado: disponível na versão premium, ainda sem compra." Está no catálogo (`src/ui/dev/CatalogScreen.tsx:582`).

## 2. Como o nascimento é sorteado

```ts
export function drawBirth(seed: number, attempt: number, driverId: string): Birth   // draw.ts:67
export function maxBirthRerolls(): number   // FREE_REROLLS + PREMIUM_EXTRA_REROLLS = 10 (draw.ts:15)
```
- Semente: `createRng(hashSeed(seed, 'birth', attempt))` (`draw.ts:69`). Um fluxo só, ordem fixa, 18 números: região (1, `< BIRTH.CAPITAL_CHANCE`), cidade (1, `pick` em `HOMETOWNS.filter(region)`), mãe (1), pai (1), variação das economias (1), 5 aptidões (`gaussian`, 2 cada), 3 traços (`fillTraits`, 1 cada).
- **País e origem não são sorteados**: sempre Brasil e `humble`.
- Números em `BIRTH` (`src/config/balance.ts:46-92`): `FREE_REROLLS: 3`, `PREMIUM_EXTRA_REROLLS: 7`, `CAPITAL_CHANCE: 0.5`, `SAVINGS_BY_INCOME`, `SUPPORT_*`, `INTERIOR_TEAM_ID: 'garagem'`, `INTERIOR_CATEGORIES`.
- Outros sorteios vizinhos (nomes): `'trait-reveal'` (`reveal.ts:129`); `'child-heritage'`, `'kart-test'`, `'child-trait-reveal'`, `'relative-heritage'`, `'heir-aptitudes'` (`heritage.ts:80,155,198,232,305`); `'sim-profile'` (`sim/run.ts:315`).

**Listas (ids entram no `pick` pela ordem e pelo tamanho):**
- `HOMETOWNS` (`birth.ts:20-39`), capital (8): `capao-redondo, itaquera, brasilandia, grajau, cidade-tiradentes, heliopolis, sao-mateus, perus`; interior (10): `campinas, ribeirao-preto, sorocaba, bauru, sao-jose-do-rio-preto, piracicaba, presidente-prudente, marilia, araraquara, franca`.
- `MOTHER_PROFESSIONS` e `FATHER_PROFESSIONS`: 9 cada, renda 1 a 3 (`birth.ts:49-72`).
- Países: `NATIONALITIES` (`src/data/rules.ts:67-76`): `BR, AR, UY, PY, CL, PT, IT, US`. Moeda é só símbolo: `currencyForNationality` devolve `BRL` para BR e `EUR` para o resto, sem conversão (`src/domain/money.ts:14`).
- Polos: `HubIdSchema = z.enum(['sao-paulo', 'italia', 'inglaterra'])` (`schemas.ts:672`); `CATEGORY_HUB` em `src/data/hubs.ts:52-60`.
- Perfis: `natural | technical | fighter`; idade 14 a 17; 8 pontos livres, 4 por atributo (`rules.ts:35-65`). Equipes de estreia: `ROOKIE_TEAM_IDS = ['horizonte', 'cerrado', 'garagem']` (`src/data/teams.ts:131`).

## 3. Quantos sorteios e onde mora o limite

Hoje: 3 refeitos de graça (4 nascimentos, tentativas 0 a 3). Com a flag `premium`: 10 (tentativas 0 a 10).

- `BirthScreen.tsx:25-27`: `export function allowedBirthRerolls(): number { return BIRTH.FREE_REROLLS + (isFeatureEnabled('premium') ? BIRTH.PREMIUM_EXTRA_REROLLS : 0); }`
- Store (`src/store/gameStore.ts:149-155, 511-526, 571-577`):
  ```ts
  birthDraft: BirthDraft | null;
  beginBirth(): BirthDraft;            // { seed: engine.randomSeed(), attempt: 0 } se não houver rascunho
  rerollBirth(allowed: number): void;  // ignora se attempt >= Math.min(allowed, engine.maxBirthRerolls())
  newCareer(input: NewCareerInput): Promise<void>;
  ```
  `newCareer` **sobrescreve** `birthAttempt` com `draft.attempt`, usa `draft.seed` e só então apaga o rascunho.
- Rascunho no aparelho, fora do save (`src/persistence/preferences.ts:86-112`): `interface BirthDraft { seed: number; attempt: number }`, chave `birthDraft`. `readBirthDraft` não limita `attempt` por cima.
- Motor: `validateNewCareerInput` recusa `attempt > maxBirthRerolls()` (`createCareer.ts:83-84`).

## 4. `createCareer` e o que as telas passam

```ts
export interface NewCareerInput {                    // src/engine/career/createCareer.ts:46-60
  firstName: string; lastName: string; nationality: string; age: number;
  background: PlayerBackground; bonus: Partial<Record<AttributeKey, number>>;
  teamId: string; birthAttempt?: number;
}
export function validateNewCareerInput(input: NewCareerInput): string[]
export function playerStartingAttributes(input: Pick<NewCareerInput, 'background' | 'bonus'>, aptitudes: Birth['aptitudes'] | null): DriverAttributes
export function createCareer(input: NewCareerInput, seed: number, now: string): CareerState
```
- `createCareer`: `drawBirth(seed, input.birthAttempt ?? 0, PLAYER_DRIVER_ID)` (`:145`); interior força `BIRTH.INTERIOR_TEAM_ID` (`:146`); categoria fixa `getCategory('kart-regional')` (`:142`); polo `CATEGORY_HUB[category.id]` (`:270`); caixa `emptyFinance(birth.savings)`; apoio `familySupport(...)` (`:227-228`); reputação `STARTING_REPUTATION`.
- `BirthScreen` (rota `/new`, `App.tsx:70`): `beginBirth()`, `rerollBirth(allowed)`, chama `drawBirth` só para mostrar e navega para `/new/piloto`.
- `NewCareerScreen` (`/new/piloto`): `newCareer({ firstName, lastName, nationality: 'BR', age, background, bonus, teamId, birthAttempt: attempt })` (`:72, :87`).
- Simulador: `createSimCareer` passa `nationality: 'BR'` sem `birthAttempt` (`sim/run.ts:320-326`).

## 5. Travas de teste

- `tests/birth.test.ts:80-111`: 300 `drawBirth(seed, 0)` têm `origin === 'humble'`, economias `< 33_000`, apoio `< 5` temporadas, cidade na região certa.
- `:126-134`: textos das origens sem gênero (regex barra `filho/filha/pai/mãe/herdeiro` e `(a)`).
- `:136-145`: `BIRTH.FREE_REROLLS === 3`; o motor aceita `maxBirthRerolls()` e recusa `+1`. `:686`: compara o melhor e o pior entre `maxBirthRerolls() + 1` tentativas.
- `tests/featureFlags.test.ts`: exatamente três flags, todas `false`; ligar exige mudar o teste de propósito.
- `tests/balance.test.ts`: constante exportada em maiúsculas em `src/data` ou `src/engine` tem de estar em `BALANCE_TABLES` ou em `NOT_BALANCE`; constante de módulo nova fora de `balance.ts` falha.
- `src/persistence/integrity.ts:180`: "Cidade de nascimento desconhecida" se `hometownId` não estiver em `HOMETOWNS` com a mesma `region`.
- `tests/regression.test.ts` (golden) e a regra 8 (relatório do simulador idêntico sem mudança de regra).
- `e2e/fluxo-principal.spec.ts:17-23`: nome acessível "Sortear de novo: 3 sorteios restantes" e, depois de um clique e de recarregar, "2". `e2e/telas.spec.ts:35-47`: prints `nascimento` e `nova-carreira` nos 4 formatos. `e2e/movimento.spec.ts:255-265`.
- `tests/designSystem.test.ts:21`: `STEP_3_LEFT = 106` só cai; `NewCareerScreen.tsx` e `SavesScreen.tsx` têm 10 usos do passo 3 cada (quem mexer na tela troca os dela).
- Conquista `topo-nascendo-pobre` exige `origin === 'humble'` (`src/engine/achievements/criteria.ts:178-182`).

## 6. Como liberar para o premium sem mudar a sorte de ninguém

**Mais sorteios (já previsto).** A tentativa é a única entrada: as tentativas 0 a 3 dão o mesmo nascimento com ou sem premium; o premium só alcança as 4 a 10. Basta `allowedBirthRerolls` deixar de ler só a flag e receber o direito de compra (estado de execução, vindo da store ou plataforma). Não mexer em `FREE_REROLLS`, no nome `'birth'` nem na ordem do fluxo.

**Escolher origem e país.**
1. Campos **opcionais** em `NewCareerInput` (por exemplo `origin?: BirthOrigin`, país via `nationality`) e no `BirthDraft`; omitidos valem `humble` e `BR`, e o caminho padrão fica byte a byte igual (o simulador e `tests/helpers.ts:29` não os passam).
2. A origem é **escolha**, não sorteio: nenhum `rng.next()` a mais no fluxo `'birth'`. Efeitos por transformação pura depois de `drawBirth`, com números em tabela nova de `balance.ts`; se precisar de acaso, sorteio de nome novo (por exemplo `hashSeed(seed, 'birth-origin', origin, attempt)`).
3. O motor valida só a forma (`origin ∈ BIRTH_ORIGINS`, país em `NATIONALITIES`); quem confere o direito é a store antes de `engine.createCareer`, no mesmo padrão de `rerollBirth(allowed)`. A flag `premium` é de build (`ACTIVE` é calculado na carga do módulo, `featureFlags.ts:51`): direito de compra é outra coisa e não existe ainda em lugar nenhum.
4. `Birth.origin` já está no save desde a v6, então gravar outra origem não muda o formato. Campo novo em `Birth` (país, cidade estrangeira) ou valor novo em `region` exige v13 e `migrateV12.ts` (regra 5).

**Armadilhas.**
- Cidade estrangeira **não** pode entrar em `HOMETOWNS` como `capital` ou `interior`: muda o tamanho da lista do `pick`, logo todo nascimento novo, o golden e o relatório do simulador. Precisa de lista ou região própria, e `integrity.ts:180`, `hometownOf` e `heirBirth` (`heritage.ts:302-304`, que pega a primeira `capital`) têm de conhecê-la.
- "Outra moeda, outra escada" promete o que não existe: a carreira sempre começa em `kart-regional`, polo `sao-paulo`, equipes regionais; `hometownName` cai em 'São Paulo' (`src/engine/story/text.ts:27`, `src/engine/career/paths.ts:210`); há condição de cartão `{ c: 'region' }` (`src/domain/storyEvents.ts:205`) e a mudança para São Paulo (`src/engine/birth/move.ts`). A moeda por nacionalidade já funciona (`tests/usability.test.ts:71` cria carreira `IT`).
- "Só herdeiros começam numa equipe boa (o fundador nunca)" (CLAUDE.md, Fase 6): `racer-parent` comprado não pode dar vaga boa na estreia.
- Vantagens de jogo vendidas ("Muito dinheiro inicial") mexem no equilíbrio: pedem teste, simulador com e sem a origem, e conferência com as regras de monetização da fase.
- Estorno com rascunho em `attempt > 3` ou origem premium: o motor aceita; decidir se a store corta. `attempt > 10` num rascunho gravado faz `createCareer` lançar "Sorteio de nascimento inválido".
- A tela com origens liberadas é estado novo: entra em `e2e/telas.spec.ts`; variante desbloqueada do `LockedCard` vai para o kit e o catálogo. Atualizar `HelpScreen.tsx:115` ("três vezes"), `GAME_DESIGN.md:68-70,786`, `ARCHITECTURE.md:241`.
- "Mais sorteios" vale pouco hoje: criar a carreira apaga o rascunho, e a carreira seguinte ganha semente nova com 4 nascimentos de graça.

## 7. Saves (slots)

- `export const SAVE_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const; export type SaveSlotId = (typeof SAVE_SLOTS)[number];` (`src/persistence/saveService.ts:33-34`): 1 automático + 3 manuais. O número mora só aí.
- Dependem da lista: `listSaves` (`:364-381`), `listOriginalCopies` (`:405-422`, `ORIGINAL_KEY = /^(.+)\.original-v(\d+)$/`), `backupKey`, `SavesScreen.tsx:103`, e `SLOT_LABELS: Record<SaveSlotId, string>` duplicado em `MainMenuScreen.tsx:14` e `SavesScreen.tsx:14` (o tipo obriga a atualizar os dois). `tests/autosave.test.ts:45` usa `SAVE_SLOTS.map`; nenhum teste trava a contagem.
- Encaixe: ids novos no fim (`slot4`…) e a interface libera "Salvar aqui" pelo direito; slot extra com carreira continua carregável e exportável depois de um estorno (save nunca quebra).

## 8. Não confirmado

- Não há especificação da Fase 9 no repositório (`docs/` vai de `fase-0` a `fase-8`); as regras de monetização da fase não foram localizadas.
- Nenhum armazenamento de direito de compra existe (a busca por `premium` só acha a flag e textos); `src/persistence/progress.ts` parece o lugar (fica fora do save e `deleteSave` não o toca), mas não o li por inteiro.
- Efeitos e valores das quatro origens premium não existem: são decisão de projeto.
- Não confirmei se algum e2e compara o texto "Família humilde · Brasil" (o `fluxo-principal` só compara o cabeçalho antes e depois de recarregar).