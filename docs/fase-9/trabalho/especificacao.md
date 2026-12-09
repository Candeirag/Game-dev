# Fase 9 — Monetização e loja: especificação de trabalho

Este arquivo é o contrato entre os pacotes de trabalho (PT) da fase. Leia inteiro antes de começar.
Mapas do código (só leitura, feitos antes): `docs/fase-9/trabalho/mapas/*.md`.
Pesquisa das regras (lei brasileira, Apple, Google, plugins): `docs/fase-9/trabalho/mapas/*.txt|json`.
O `CLAUDE.md` do repositório vale por inteiro (pt-BR em tudo, tokens e kit, sem marcas reais, textos sem
gênero para "você", determinismo, número de equilíbrio só em `src/config/balance.ts`).

## 0. Regras de convivência (vários agentes na mesma árvore de trabalho)

- **Não faça commit, stash, checkout nem reset.** Quem commita é o coordenador, depois de cada rodada.
- Mexa só nos arquivos do seu PT. Arquivo compartilhado (`balance.ts`, `schemas.ts`, `src/engine/index.ts`,
  `gameStore.ts`): edite só o seu trecho, com edições pequenas e exatas (releia o trecho antes de editar).
- Outro agente pode estar trabalhando ao mesmo tempo. Se `npm run typecheck`/`lint`/`test` falhar **só** em
  arquivos que não são seus, espere um ou dois minutos e rode de novo; não conserte o arquivo do outro.
  Prefira rodar os seus testes (`npx vitest run tests/<arquivo>`), o `npx tsc -b --noEmit` e o
  `npx biome check <seus arquivos>`; a suíte inteira (`npm run check:fast`) uma vez, no fim.
- Não rode `npm run format` no repositório inteiro (reformatar arquivo dos outros gera conflito):
  `npx biome check --write <seus arquivos>`.
- Não rode `UPDATE_GOLDEN`/`UPDATE_FIXTURES` a não ser que o seu PT diga.
- Nada de nome de modelo de IA em código, comentário ou texto.
- Ao terminar, devolva: o que fez, arquivos criados/alterados (lista completa), testes rodados com o
  resultado, o que ficou por fazer ou em dúvida, e qualquer decisão sua que fuja desta especificação.

## 1. Princípios da fase (do dono)

Vender identidade, conveniência e conteúdo. O caminho até o topo é grátis para todos. A única venda que
mexe em resultado é o dinheiro do jogo, caro e com regras. **Tudo em modo de teste: nada cobra de verdade.**
Fica de fora (não implementar, nem deixar gancho): energia que acaba, recompensa diária por abrir o jogo,
caixa paga com prêmio aleatório.

As 12 regras (resumo operacional):
1. Nenhum item pago com resultado aleatório, em lugar nenhum. O que se compra (premium, visual, pacote de
   dinheiro, coleção) mostra antes exatamente o que entrega. Nada pago dá sorteio, nova tentativa de sorteio
   nem aumento de chance. Teste que falha se isso mudar.
2. Anúncios sempre não personalizados (contextuais), com tratamento de público infantojuvenil, sem
   identificador de publicidade, para todos os jogadores, seja qual for a idade informada.
3. Controle dos responsáveis em Ajustes: PIN, bloqueia compras e anúncios; preparado para o sinal de idade
   das lojas. Compras nascem restritas (pedem o PIN de um responsável) enquanto a idade não for de adulto.
4. Arrependimento (7 dias): nenhum texto pede renúncia a reembolso; estorno retira o item ou o dinheiro sem
   quebrar o save.
5. Supervisão e privacidade fáceis de achar em Ajustes (a um toque, juntas, mesmo peso visual).
6. Compras só pelo sistema da loja (Apple IAP / Google Play Billing). Nenhum link, botão ou texto para pagar
   por fora.
7. Botão "Restaurar compras" (premium e visual), na Loja e em Ajustes, sem login.
8. Dinheiro do jogo comprado não expira (nem crédito comprado e ainda não aplicado).
9. Nada pago depende de aceitar coleta ou rastreamento; nenhuma recompensa exige ligar rastreamento ou
   notificações; consentimento fácil de retirar.
10. Anúncio marcado como "Anúncio", botão de fechar visível e grande, adequado à idade, com "Denunciar
    anúncio"; nunca em notificação ou widget.
11. Anúncio com recompensa só por escolha do jogador, com a recompensa fixa escrita antes.
12. A transmissão da corrida não redesenha a tela sem necessidade (PT-A2).

## 2. Camadas e arquivos novos

| Camada | Arquivo | Conteúdo |
|---|---|---|
| config | `src/config/featureFlags.ts` | flag nova `shop`; build de teste (`MODE === 'sandbox'`) aceita `VITE_FEATURE_FLAGS` |
| config | `src/config/store.ts` | modo da loja (`STORE_MODE`), produtos, ids por loja, preços de referência provisórios, política de anúncios, regras do PIN, contatos `[PREENCHER]` |
| config | `src/config/balance.ts` | `PREMIUM`, `CASH_PACKS`, `AD_REWARDS`, `ORIGIN_RULES`, `CHALLENGES`, `WEEKLY_CHALLENGE`, `BROADCAST_RENDER` |
| data | `src/data/shop.ts` | itens de visual (capacetes de loja, macacões, pinturas, comemorações, coleções): nomes e desenhos |
| data | `src/data/challenges.ts` | textos dos desafios |
| data | `src/data/legal.ts` | resumo da política e dos termos mostrado dentro do jogo |
| domain | `src/domain/schemas.ts` | save v13: `career.shop`, `career.gameMode`, chave de extrato nova |
| engine | `src/engine/shop/cashPacks.ts` | pacotes de dinheiro: valor, limite, crédito, estorno |
| engine | `src/engine/shop/adRewards.ts` | recompensas de anúncio: proposta extra, recuperação, ficha de revisão |
| engine | `src/engine/birth/origins.ts` | origens premium e país |
| engine | `src/engine/challenges/*` | desafios e desafio semanal |
| persistence | `src/persistence/migrateV12.ts` | v12 → v13 |
| persistence | `src/persistence/entitlements.ts` | compras do aparelho (fora do save), visual equipado, pontuações do desafio semanal |
| persistence | `src/persistence/guardian.ts` | controle dos responsáveis (PIN), consentimento de anúncios |
| platform | `src/platform/purchases.ts` | ponte de compras (loja simulada + plugin) |
| platform | `src/platform/ads.ts` | ponte de anúncios (anúncio de teste + plugin) |
| platform | `src/platform/ageSignal.ts` | sinal de idade das lojas (preparado) |
| platform | `src/platform/gameServices.ts` | + ranking (`submitScore`, `showLeaderboard`, opcionais) |
| store | `src/store/shopStore.ts`, `src/store/adPolicy.ts` | orquestra compras, anúncios, responsáveis; regras puras de quando um anúncio pode aparecer |
| ui | `src/ui/screens/ShopScreen.tsx`, `ModesScreen.tsx`, `GuardianScreen.tsx`, `PrivacyScreen.tsx`, `src/ui/shop/*` | telas novas |
| ui | `src/ui/race/frameLoop.ts` | laço de desenho com teto e estado sujo |

O motor (`src/engine`) não lê flags, nem `src/config/store.ts`, nem direitos de compra. Quem confere o direito
(premium, item comprado) é a store, antes de chamar o motor (mesmo padrão de `rerollBirth(allowed)`).
`@capacitor/*`, `@capacitor-community/*` e `@capgo/*` só em `src/platform`.

## 3. Flags e build de teste

- `FEATURE_FLAGS`: `premium`, `ads`, `storeAchievements` (já existem) e `shop` (loja de visual e pacotes de
  dinheiro). Todas `false`. `tests/featureFlags.test.ts` passa a esperar as quatro, desligadas.
- `activeFeatureFlags(env: { PROD: boolean; MODE?: string; VITE_FEATURE_FLAGS?: string })`: aceita a lista de
  fora quando `!env.PROD || env.MODE === 'sandbox'`. O build normal (`npm run build`, modo `production`)
  continua ignorando a variável.
- `.env.sandbox` (versionado): `VITE_FEATURE_FLAGS=premium,ads,shop`.
- Scripts: `build:teste` = `tsc -b && vite build --mode sandbox`; `app:sync:teste` = `npm run build:teste && cap sync`.
- E2E das telas novas: segundo servidor do Playwright servindo o build de teste em `dist-sandbox`
  (porta 4318), projeto `loja` com os specs de `e2e/loja/`. `dist-sandbox` fora do git e do Biome.
- Função `isSandboxStore()` (em `src/config/store.ts`): `STORE_MODE === 'sandbox'`. Enquanto for sandbox,
  toda tela de compra mostra a tarja "Modo de teste: nada é cobrado".

Um recurso premium exige as duas coisas: a flag `premium` (o build) **e** o direito de compra no aparelho.

## 4. Save v13 (PT-A1)

`CAREER_SCHEMA_VERSION = 13`. Campos de raiz novos em `CareerStateSchema` (obrigatórios; preenchidos por
`migrateV12.ts` e por `createCareer`):

```ts
export const CASH_PACK_IDS = ['investimento', 'investimento-grande', 'patrocinador-da-familia'] as const;
export const CashPackRecordSchema = z.object({
  /** Id da transação na loja (ou da loja simulada). Único no save. */
  transactionId: z.string().min(1),
  packId: z.enum(CASH_PACK_IDS),
  /** Dinheiro do jogo creditado. */
  amount: z.number().int().min(0),
  season: z.number().int(),
  round: z.number().int(),
  /** A compra foi estornada e o valor já saiu do caixa. */
  refunded: z.boolean(),
});
export const ShopStateSchema = z.object({
  cashPacks: z.array(CashPackRecordSchema),
  /** Recompensas de anúncio já usadas na temporada `season` (viram zero quando a temporada muda). */
  adRewards: z.object({ season: z.number().int(), sponsorOffers: z.number().int().min(0), recoveries: z.number().int().min(0) }),
  /** Fichas de revisão de lance guardadas (ganhas antes da corrida, usadas durante). */
  momentRetryTokens: z.number().int().min(0),
});
export const CareerModeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('career') }),
  z.object({ kind: z.literal('challenge'), challengeId: z.string().min(1), status: z.enum(['active', 'won', 'failed']), endedSeason: z.number().int().nullable() }),
  z.object({ kind: z.literal('weekly'), week: z.number().int().min(0), status: z.enum(['active', 'finished']), score: z.number().int().nullable() }),
]);
// na raiz: shop: ShopStateSchema, mode: CareerModeSchema
```

- Vazio: `shop: { cashPacks: [], adRewards: { season: <temporada atual>, sponsorOffers: 0, recoveries: 0 }, momentRetryTokens: 0 }`,
  `mode: { kind: 'career' }`. Ajudante exportado pelo motor: `emptyShop(season)`.
- `LEDGER_KEYS` ganha `'store-investment'` (no fim), rótulo "Investimento comprado na loja". Não entra na renda
  tributável (fica isenta, como `investor` e `crowdfund`).
- Sem `.max()` no schema: o limite de 3 mora em `CASH_PACKS.MAX_PER_SAVE` e é conferido no motor e em
  `validateCareerIntegrity` (ids de transação únicos; não mais que o limite; valores finitos).
- `Birth.origin` já existe (v6): nenhuma mudança de formato para as origens.
- Passo a passo da regra 5 do CLAUDE.md: migração, registro em `MIGRATIONS[12]`, fixtures v13
  (`UPDATE_FIXTURES=1 npx vitest run tests/fixtures.test.ts`), teste do degrau em `tests/save.test.ts`
  (as listas fixas `[1..12]`/`[1..11]` sobem), README de `tests/fixtures`. O golden só é regravado se o
  teste de regressão falhar por causa do campo novo; nesse caso, explique o que mudou.
- O relatório do simulador (`npm run sim -- --seeds 50 --seasons 15`) tem de sair **idêntico** a
  `docs/simulador/fase-8.txt` (= `docs/simulador/fase-8.txt`).

## 5. Tabelas de equilíbrio (PT-A1 cria `PREMIUM`, `CASH_PACKS` e `AD_REWARDS`; `ORIGIN_RULES`, `CHALLENGES` e `WEEKLY_CHALLENGE` são criadas pelo PT do tema; `BROADCAST_RENDER` e `CASH_PACK_IDS` já existem)

```ts
/** Premium "Dinastia": o que ele soma (os sorteios a mais estão em BIRTH.PREMIUM_EXTRA_REROLLS). */
export const PREMIUM = { EXTRA_SAVE_SLOTS: 3 } as const;

/** Pacotes de dinheiro do jogo (a única venda que mexe em resultado). */
export const CASH_PACKS = {
  MAX_PER_SAVE: 3,
  /** Compra estornada continua contando no limite do save. */
  REFUNDED_COUNTS_TOWARD_LIMIT: true,
  /** Valor = parte do preço da vaga mais cara da categoria em que o piloto está (sem sorteio). */
  SEAT_SHARE: { investimento: 0.5, 'investimento-grande': 1, 'patrocinador-da-familia': 2 },
  /** Categoria sem vaga paga: vale a referência da categoria de baixo. Piso para o kart. */
  MIN_AMOUNT: 15_000,
} as const;

/** Recompensas de anúncio (sempre opcionais, sempre com o resultado escrito antes). */
export const AD_REWARDS = {
  SPONSOR_OFFERS_PER_SEASON: 1,
  RECOVERIES_PER_SEASON: 1,
  RECOVERY_ROUNDS: 1,
  MOMENT_RETRY_TOKENS_MAX: 1,
  MOMENT_RETRIES_PER_RACE: 1,
  /**
   * O premium recebe sem assistir ao anúncio? Só o que tem resultado certo. A revisão de lance é uma nova
   * tentativa (tem sorteio): nunca vem de item pago (regra 1 da Fase 9).
   */
  PREMIUM_WITHOUT_AD: { sponsorOffer: true, recovery: true, momentRetry: false },
} as const;

/** Origens (Fase 2, liberadas pelo premium): efeitos por cima do nascimento sorteado. 'humble' é neutro. */
export const ORIGIN_RULES = { ... } as const;          // PT-B2 define e calibra

export const CHALLENGES = { ... } as const;            // PT-B4
export const WEEKLY_CHALLENGE = { ... } as const;      // PT-B4

/** Transmissão da corrida: teto de quadros e economia de bateria (regra 12). */
export const BROADCAST_RENDER = { MAX_FPS: 30, AMBIENT_FPS: 0, SETTLE_SECONDS: 2, HUD_REFRESH_MS: 180, MAX_PIXEL_RATIO: 2 } as const;
```

## 6. Pacotes de dinheiro (PT-B1)

`src/engine/shop/cashPacks.ts` (exportado por `src/engine/index.ts`):

```ts
export function cashPackAmount(career: CareerState, packId: CashPackId): number;      // determinístico, mostrado antes da compra
export function cashPacksUsed(career: CareerState): number;                             // conforme REFUNDED_COUNTS_TOWARD_LIMIT
export function cashPackAvailability(career: CareerState): { allowed: boolean; left: number; reason: string | null };
export function applyCashPack(career: CareerState, purchase: { transactionId: string; packId: CashPackId }): CareerState;
export function refundCashPacks(career: CareerState, transactionIds: readonly string[]): CareerState;
```

- `applyCashPack`: lança por `post(..., 'store-investment', valor, 'Patrocinador da família' | 'Investimento')` e
  registra em `career.shop.cashPacks`. Idempotente por `transactionId` (repetir não credita de novo). Lança
  erro em português se o limite já foi atingido ou se o modo da carreira não permite (`gameMode.kind !== 'career'`).
- `refundCashPacks`: para cada id presente e ainda não estornado, lança o valor negativo (mesma chave, rótulo
  "Estorno de compra") e marca `refunded: true`. Idempotente. O caixa pode ficar negativo (é dívida normal
  do jogo); o save continua válido e jogável.
- O dinheiro comprado **nunca** expira nem é zerado por regra de tempo.
- O pacote paga a vaga, mas não substitui licença, reputação, idade, experiência nem o interesse da equipe:
  teste que injeta os três pacotes e mostra que (a) as propostas e o interesse de cada equipe são os mesmos
  de antes, (b) `offerRequirements`/`canAcceptOffer` continuam recusando por licença, idade, reputação e
  experiência, e (c) só o requisito de dinheiro muda.
- Testes em `tests/cashPacks.test.ts`: limite de 3 (a 4ª lança), idempotência, estorno (dinheiro sai, registro
  marcado, schema e integridade válidos, a carreira joga uma etapa depois), estorno com o caixa indo a
  negativo, estornada conta no limite, sem sorteio (mesmo valor em chamadas repetidas e nenhuma mudança na
  sequência de sorteios da carreira), integridade recusa 4 pacotes e ids repetidos, não disponível em desafio.

## 7. Recompensas de anúncio (PT-B3)

`src/engine/shop/adRewards.ts`. O motor não sabe o que é anúncio: recebe "o jogador resgatou a recompensa".

- **Mais uma proposta de patrocínio.** `extraSponsorOfferPreview(career)` devolve a proposta (nome do perfil,
  valor) ou `null` (sem perfil disponível, limite da temporada atingido, modo não permite). É determinística
  (sorteio novo, de nome próprio, por exemplo `hashSeed(career.seed, season, round, 'ad-sponsor-offer')`), de
  modo que a tela mostra a proposta **antes** de o jogador decidir assistir. `claimExtraSponsorOffer(career)`
  põe o cartão dessa proposta na mesa (pelos mesmos caminhos de `sponsorOfferCard`/`markSeen`) e conta em
  `shop.adRewards.sponsorOffers`. A proposta ainda pode ser recusada pelo jogador, como qualquer outra.
- **Recuperar mais rápido de lesão.** `fasterRecoveryPreview(career)`: `{ roundsNow, roundsAfter } | null`
  (só com lesão de 2 etapas ou mais, limite da temporada). `claimFasterRecovery(career)` tira
  `AD_REWARDS.RECOVERY_ROUNDS` (mínimo 1 etapa restante) e conta em `shop.adRewards.recoveries`.
- **Rever um lance que deu errado.** Nenhum anúncio durante a corrida: a ficha é ganha **antes** da corrida
  (`grantMomentRetryToken(career)`, até `MOMENT_RETRY_TOKENS_MAX`) e gasta durante (`spendMomentRetryToken`).
  No motor da corrida: `PlayerRaceInput.momentRetry?: number` (quantas vezes este lance já foi revisto);
  com ele, o desfecho usa um sorteio de nome novo (`'moment-retry'`, com o número), sem mexer na sorte dos
  outros carros. Sem o campo, tudo fica byte a byte como hoje (robô, "simular até o fim", testes). Só vale
  para lance do jogador cujo desfecho foi ruim; no máximo `MOMENT_RETRIES_PER_RACE` por corrida. A chance
  mostrada na revisão é a mesma que resolve o lance. A store refaz a corrida a partir de `racePlan` +
  `raceSteps` (como `resumeRace`) até a volta do lance e reabre a decisão.
- Os contadores da temporada viram zero quando a temporada muda (compare `shop.adRewards.season`).
- Nada disso vale em `gameMode.kind === 'weekly'` (o desafio semanal é igual para todos) nem em desafio.
- O robô do simulador nunca resgata: o relatório não muda.
- Leve para `balance.ts` os números soltos das regras antigas em que mexer (por exemplo os da recuperação
  de lesão em `condition.ts`), sem mudar os valores.
- Testes: `tests/adRewards.test.ts` (limites, prévia = o que é entregue, determinismo, lance revisto não muda
  a sorte dos outros carros, sem ficha não revê, modos).

## 8. Origens premium e país (PT-B2)

- `NewCareerInput` ganha `origin?: BirthOrigin` (padrão `'humble'`); o país vai em `nationality` (já existe).
  Omitidos, o caminho fica byte a byte igual ao de hoje.
- A origem é escolha, não sorteio: nenhum `rng.next()` a mais no fluxo `'birth'`. `drawBirth(seed, attempt,
  driverId)` não muda; `applyOrigin(birth, origin)` (pura, em `src/engine/birth/origins.ts`) transforma o
  resultado, e os efeitos que duram leem `ORIGIN_RULES[activeBirth(career).origin]`.
- **As regras de origem não valem para herdeiro** (`isHeirBirth`): o herdeiro tem `origin: 'racer-parent'`
  desde a Fase 6 e nada pode mudar para ele (a seção 11 do simulador tem de sair idêntica).
- **Origem não é vantagem vendida.** Cada origem troca uma coisa por outra de peso parecido; nenhuma pode
  levar mais longe, em média, do que a família humilde (o caminho até o topo é grátis para todos). O fundador
  nunca começa numa equipe boa. Proposta de partida (calibre com o simulador e ajuste):
  - `racer-parent` (Família de piloto): reputação inicial maior e contatos (um pouco mais de interesse das
    equipes nas primeiras temporadas); em troca, a comparação: ganho de reputação por resultado menor nas
    primeiras temporadas.
  - `business-parent` (Família de empresários): mais dinheiro inicial e apoio da família por mais tempo; em
    troca, a fama de quem corre com o dinheiro da família: reputação cresce mais devagar e os patrocinadores
    demoram mais a subir na escada enquanto durar o apoio.
  - `mechanic-parent` (Família de mecânicos): aprende acerto mais rápido (evolução técnica) e gasta menos com
    o equipamento no kart; em troca, menos dinheiro inicial e apoio mais curto.
  - `abroad` (Nascer em outro país): escolhe o país (`NATIONALITIES`, menos BR); nasce fora e cresce na cidade
    brasileira sorteada (a cidade continua em `HOMETOWNS`; nada entra nessa lista). A moeda segue a
    nacionalidade (já funciona). Troca: mudar para um polo de fora custa menos; patrocinador local demora mais.
    O texto atual promete "Outra moeda, outra escada": reescreva em `src/data/birth.ts` para o que a regra faz.
- Calibragem: opção nova no simulador (`--origin <id>`, padrão `humble`; sem a opção o relatório não muda
  nem ganha linha). Rode `--seeds 50 --seasons 15 --generations 1` para cada origem e guarde os relatórios em
  `docs/simulador/fase-9-origem-<id>.txt`. Critério: alcance da categoria principal e mediana de temporadas
  até cada degrau dentro de uma margem pequena da família humilde, nunca acima de forma consistente.
- A conquista `topo-nascendo-pobre` continua exigindo `humble`.
- Testes em `tests/origins.test.ts`: caminho padrão idêntico (mesmo `createCareer` com e sem `origin:
  'humble'`), nenhuma origem muda a sequência de sorteios do nascimento, efeitos de cada origem, herdeiro
  imune, validação (`origin` fora da lista, país fora da lista, `abroad` com BR).

## 9. Desafios e desafio semanal (PT-B4)

- `NewCareerInput.mode?: CareerMode` (padrão `{ kind: 'career' }`).
- Catálogo: textos em `src/data/challenges.ts`, números em `CHALLENGES`. Três desafios de partida:
  1. `topo-antes-dos-22`: disputar uma etapa da categoria principal (`f1`) antes de completar 22 anos.
  2. `campeao-de-equipe-pequena`: nascer com pouco (origem humilde e a menor faixa de renda, por transformação
     determinística do nascimento) e ser campeão, dos monopostos de entrada para cima, por uma equipe do terço
     de baixo da categoria.
  3. `sem-vermelho`: chegar à categoria logo abaixo da principal sem nunca fechar uma temporada com o caixa
     negativo.
  Nome de categoria em texto só por `categoryRef`.
- `src/engine/challenges`: `challengeInfo`, `updateCareerMode(career)` (pura; chamada nos pontos em que a
  etapa e a temporada fecham; põe `won`/`failed` e `endedSeason`), `challengeView(career)` para a tela
  (objetivo, prazo, situação). Desafio cumprido ou perdido não trava a carreira: ela segue jogável.
- Desafio semanal: igual para todos. `weeklyChallengeSeed(week) = hashSeed('desafio-semanal', week)`;
  nascimento do sorteio 0, origem humilde, uma temporada do kart regional. A semana vem da store
  (`weekIndex(nowMs)`, função pura em `src/engine/challenges/weekly.ts`, com o início da semana em
  `WEEKLY_CHALLENGE`), nunca do relógio dentro do motor. `weeklyScore(career)`: pontuação inteira, sem sorteio,
  a partir da classificação final (posição, pontos, vitórias); ao fechar a temporada, `mode` vira
  `{ status: 'finished', score }` e `startNextSeason` recusa seguir ("O desafio semanal dura uma temporada.").
- Em desafio e no semanal: sem pacote de dinheiro e sem recompensa de anúncio.
- Ranking: a pontuação vai para a fila do aparelho (PT-C1) e, com a flag `storeAchievements` e a ponte ligada,
  para o ranking da loja (PT-C2). Sem loja, a tela mostra o melhor resultado do aparelho na semana.
- Testes em `tests/challenges.test.ts`: cada desafio ganha e perde com carreiras montadas; o semanal dá a mesma
  carreira para a mesma semana e outra para a semana seguinte; pontuação determinística; modos não mudam a
  carreira normal (o simulador sai idêntico).

## 10. Compras do aparelho e responsáveis (PT-C1)

`src/persistence/entitlements.ts`, no molde de `progress.ts` (zod com `version`, leitura que nunca trava,
funções puras, data vinda de quem chama):

```ts
export const ENTITLEMENTS_KEY = 'compras-do-aparelho';
// { version: 1,
//   purchases: Array<{ transactionId, productId, at, status: 'active' | 'refunded',
//                      careerId: string | null,   // pacote de dinheiro: a carreira que recebeu (null = crédito ainda não aplicado)
//                      settled: boolean }>,       // estorno de pacote já descontado da carreira
//   loadout: { helmet: string | null,              // capacete de loja equipado; null = vale o capacete das conquistas (progress.helmet)
//              suit: string | null, kartLivery: string | null, carLivery: string | null, celebration: string | null,   // null = o padrão do jogo
//              number: number | null },             // número escolhido (só com o item "número à escolha")
//   weekly: { best: Record<string /*semana*/, number>, pendingScores: Array<{ week, score }> } }
```

Funções puras: `ownsPremium`, `ownedProducts`, `ownedItems` (expande coleções), `recordPurchase`,
`markRefunded`, `reconcileWithStore(ent, restored)` (o que a loja devolve em "Restaurar compras" manda nos
não consumíveis), `pendingCashCredits(ent)` (comprado e ainda não aplicado: nunca expira),
`cashRefundsFor(ent, careerId)` (estornos a descontar daquela carreira), `markSettled`, `equip`,
`sanitizeLoadout` (item estornado ou não possuído volta ao padrão), `recordWeeklyScore`.

- **Não** mexa em `ProgressSchema`, `COSMETIC_IDS` nem `HELMET_DESIGNS` (`tests/achievements.test.ts` exige que
  todo capacete de `HELMET_DESIGNS` não padrão seja prêmio de conquista, e um campo novo no progresso apagaria
  conquistas e Hall da Fama). Os capacetes de loja são itens de `src/data/shop.ts` e ficam em `loadout.helmet`;
  com `null`, vale o capacete das conquistas.
- `tests/autosave.test.ts` conta toda gravação de chave diferente de `PROGRESS_KEY` como gravação de save:
  grave as compras só quando mudarem, e ajuste o filtro do teste de propósito para a chave nova.
- Slots: `SAVE_SLOTS` ganha `slot4`, `slot5`, `slot6` no fim (`PREMIUM.EXTRA_SAVE_SLOTS`); exporte
  `PREMIUM_SAVE_SLOTS`. Um slot extra com carreira continua carregável e exportável sem o premium (só "Salvar
  aqui" pede o direito). `SLOT_LABELS` está duplicado em `MainMenuScreen.tsx` e `SavesScreen.tsx`: una num
  lugar só.

`src/persistence/guardian.ts` (preferência do aparelho, leitura síncrona, chave `guardian`):

```ts
// { v: 1, pin: { salt: string; hash: string } | null,
//   purchases: 'ask' | 'allowed' | 'blocked',   // 'ask' = pede o PIN a cada compra (padrão)
//   ads: 'allowed' | 'blocked',
//   failedAttempts: number, lockedUntil: string | null, resetRequestedAt: string | null,
//   adConsent: 'unasked' | 'granted' | 'denied' }
```

- PIN de 4 dígitos, guardado como `cyrb53` com sal (o sal sai de `createRng(hashSeed(agora, 'pin'))`:
  `crypto` e `Math.random` são proibidos). É barreira, não segurança (diga isso no comentário).
- Tentativas erradas: bloqueio temporário (números em `GUARDIAN_RULES`, `src/config/store.ts`). "Esqueci o
  PIN": o pedido abre um prazo de espera e, até um PIN novo ser criado, as restrições ficam como estavam
  (redefinir nunca libera nada).
- `purchaseGate(guardian, ageBand)`: `'free' | 'needs-pin' | 'needs-setup' | 'blocked'`. Adulto confirmado
  pelo sinal de idade e sem bloqueio: `free`. Idade desconhecida, criança ou adolescente: `needs-setup` (sem
  PIN) ou `needs-pin`. `adsGate(guardian)`: bloqueado pelo responsável, sem consentimento, ou liberado.
- Testes: `tests/entitlements.test.ts` e `tests/guardian.test.ts` (PIN certo/errado/bloqueio/redefinição,
  estorno tira o item e o visual equipado volta ao padrão, premium estornado, restaurar devolve, crédito não
  aplicado não some, compras sobrevivem a `deleteSave`).

## 11. Pontes de plataforma (PT-C2)

- Plugins (fixe a linha 8, o projeto está no Capacitor 8.6): `@capgo/native-purchases@8.11.2` (StoreKit 2 e
  Play Billing, sem servidor) e `@capacitor-community/admob@8.5.1`. Só `src/platform` os importa (amplie a
  regex de `tests/offline.test.ts` para `@capacitor-community/` e `@capgo/`), por `import()` dinâmico.
- **Os falsos de navegador dos plugins mentem** (compra "aprovada", recompensa vazia, rastreamento
  "autorizado"): toda chamada passa por `isNativeApp()` e por `STORE_MODE === 'live'`.
- `src/platform/purchases.ts`:
  ```ts
  export interface PurchasesBridge {
    products(ids: readonly string[]): Promise<Array<{ productId: string; title: string; price: string }>>;
    purchase(productId: string): Promise<{ status: 'purchased'; transactionId: string } | { status: 'cancelled' } | { status: 'pending' } | { status: 'failed'; message: string }>;
    restore(): Promise<Array<{ productId: string; transactionId: string }>>;      // só não consumíveis
    refunded(): Promise<string[]>;                                                  // ids de transação estornados que a loja informa
  }
  export function purchasesBridge(): PurchasesBridge;        // 'live' no aparelho → plugin; senão → loja simulada
  export function connectSandboxPurchases(presenter): void;  // a interface registra a folha de confirmação de teste
  ```
  A loja simulada guarda os "recibos" numa chave própria (simula a conta da loja: é o que "Restaurar compras"
  lê, mesmo depois de apagar as compras do aparelho), gera ids de transação determinísticos (contador) e tem
  `sandboxRefund(transactionId)` para o painel de teste. No Android o estorno de consumível não chega ao
  aplicativo sem servidor: documente.
- `src/platform/ads.ts`: `AdsBridge { prepare(); showRewarded(): Promise<'earned' | 'dismissed' | 'unavailable'>;
  showInterstitial(): Promise<'shown' | 'unavailable'> }`, anúncio de teste registrado pela interface
  (`connectSandboxAds(presenter)`), e `adRequestOptions()` (pura, exportada e testada): **sempre** não
  personalizado, tratamento de público infantil e de menor de idade ligados, classificação máxima de conteúdo
  "G", sem identificador de publicidade, seja qual for a idade. `REQUEST_TRACKING = false`: o pedido de
  rastreamento do iPhone fica preparado e nunca é chamado enquanto o jogo não rastrear.
- `src/platform/ageSignal.ts`: `readAgeSignal(): Promise<{ status: 'range'; band: 'child' | 'teen' | 'adult' } |
  { status: 'declined' } | { status: 'unavailable' }>`; hoje devolve `unavailable` no aparelho (falta o plugin
  nativo: pendência) e, no modo de teste, o valor escolhido no painel de teste.
- `gameServices.ts`: `submitScore?` e `showLeaderboard?` opcionais na ponte; `reportScores(pending, options)`
  no padrão de `reportToStore`. Ids de ranking em `src/config/store.ts`.
- Nativo (versionar o que dá para versionar do Linux; rode `npx cap sync` e confira o diff):
  manifest com `xmlns:tools`, `com.android.vending.BILLING`, meta-data `APPLICATION_ID` com o **id de teste
  do Google** em `strings.xml`, e `com.google.android.gms.permission.AD_ID` com `tools:node="remove"`;
  `Info.plist` com `GADApplicationIdentifier` (id de teste) e `SKAdNetworkItems`; **sem**
  `NSUserTrackingUsageDescription`; `ios/App/App/PrivacyInfo.xcprivacy` (UserDefaults CA92.1, FileTimestamp
  C617.1, sem rastreamento) referenciado no `project.pbxproj`; arquivo `.storekit` de teste com os produtos.
  Confirme os ids de teste na documentação oficial do Google antes de escrever. Nenhuma compilação nativa é
  possível aqui (sem Android SDK, sem Xcode): diga isso no retorno.
- Testes: `tests/platformStore.test.ts` (opções de anúncio, loja simulada: comprar, restaurar, estornar; nada é
  chamado no navegador em modo live) e um `describe` novo em `tests/device.test.ts` lendo os arquivos nativos
  (permissões, ids só de teste `ca-app-pub-3940256099942544`, sem a chave de rastreamento, plugins em
  `package.json` × `capacitor.settings.gradle` × `Package.swift`).
- Atualize os textos "nada vem da rede" (`capacitor.config.ts`, `README.md`, `ASSETS.md`): o jogo continua
  jogável sem conexão; compras, anúncios e ranking usam a rede quando ligados.

## 12. Store (PT-D1)

`src/store/shopStore.ts` (Zustand, separado do `gameStore`): compras do aparelho, responsáveis, consentimento,
faixa de idade, produtos com preço. Ações: `init`, `buy(productId, pin?)`, `restore`, `syncRefunds`, `equip`,
`watchRewarded(kind)`, `maybeShowInterstitial(trigger)`, ações dos responsáveis e do consentimento.
`src/store/adPolicy.ts` (pura, testada): `canShowAd(kind, ctx)` com o motivo.

- Compra: flag → modo da carreira → `purchaseGate` (PIN) → ponte → grava nas compras do aparelho → aplica
  (premium/visual: direito; pacote: `applyCashPack` na carreira aberta, com gravação do save). Pacote de
  dinheiro só se compra com uma carreira aberta e com vaga no limite; a compra fica registrada no aparelho
  antes de ser aplicada, e um crédito não aplicado continua disponível (nunca expira).
- Estornos: `syncRefunds` na abertura e ao voltar ao aplicativo; premium/visual saem das compras (visual
  equipado volta ao padrão); pacote estornado é descontado da carreira quando ela é aberta (`loadSlot`,
  `importJson` e a carreira já aberta), por `refundCashPacks`, e marcado `settled`.
- Anúncio entre temporadas: depois de `startNextSeason`, `startExecutiveSeason`, `foundTeam` e da sucessão que
  abre temporada, se `canShowAd('interstitial')`. Nunca com `career.weekend !== null`, `liveRace !== null`,
  `raceResume !== null`, sucessão ou momento marcante pendente; nunca no premium; nunca com os anúncios
  bloqueados pelo responsável ou sem consentimento; frequência em `AD_POLICY` (`src/config/store.ts`).
- Recompensas: `watchRewarded('sponsorOffer' | 'recovery' | 'momentRetry')` confere a prévia do motor, mostra
  o anúncio (ou pula, no premium, conforme `AD_REWARDS.PREMIUM_WITHOUT_AD`) e só então chama o motor. A ficha
  de revisão só pode ser pedida fora da corrida.
- Rever o lance: `retryMoment()` no `gameStore` (gasta a ficha, grava, refaz a corrida até a volta do lance e
  reabre a decisão com `momentRetry`).
- `usePremium()`: flag `premium` **e** direito. `allowedBirthRerolls` e os slots extras passam a usar isso.
- Testes em `tests/shopStore.test.ts` (com as pontes falsas): premium de teste libera origens, sorteios e slots;
  responsáveis bloqueiam compra e anúncio; sem PIN não compra; nenhum anúncio com corrida em andamento;
  anúncio nunca pede rastreamento; estorno de visual, de premium e de pacote; restaurar; limite de 3; pacote
  não aparece em desafio; recompensa não depende de notificações.

## 13. Interface (PT-D2 a D6)

Tudo com tokens e kit. Componentes que faltam entram no kit e no catálogo (`#/dev/catalogo`): `Dialog`
(modal com foco preso, fecha com Esc, token de camada novo), `PinPad`, `PriceTag`, `ShopCard`, `PilotFigure`
(piloto desenhado pelo jogo: capacete e macacão), tarja de modo de teste. Telas novas entram em
`e2e/loja/telas.spec.ts` nos quatro formatos.

- **Loja** (`/loja`, abas na URL): Dinastia (o que o premium libera, preço, comprar, restaurar), Visual
  (capacete, macacão, pintura do kart e do carro, número, comemoração, coleções: prévia, preço, comprar,
  equipar), Investimento (os três pacotes, quanto cada um vale **nesta** carreira, quantos restam de 3, o que
  o dinheiro não faz). Entradas: menu principal e "Mais" da carreira. Texto obrigatório perto do botão de
  comprar: o que entrega, o direito de desistir em 7 dias pelo reembolso da loja, e que a compra é pela conta
  da loja. Recusar e fechar com o mesmo peso de comprar. Nada de contagem regressiva, "última chance" ou
  preço riscado.
- **O pacote de dinheiro fica quieto na loja**: nenhuma tela de aperto (Caminhos, Finanças, Carreira, caixa de
  entrada, cartões de dinheiro, vida, gestão) mostra, cita ou leva à loja. Teste estático e e2e conferem.
- **Modos de jogo** (`/modos`, no menu principal): desafios e desafio semanal; só premium (cartões com
  cadeado e explicação para quem não tem).
- **Nascimento** (`/new`): com premium, escolher a origem e, em "Nascer em outro país", o país; ver os
  nascimentos a mais **e voltar a qualquer um deles** (o premium mostra mais nascimentos da mesma semente e
  deixa escolher; não vende sorte). Sem premium, tudo como hoje (os e2e atuais não mudam).
- **Ajustes**: no topo, juntas e com o mesmo peso das outras: "Responsáveis" (`/responsaveis`: criar/trocar
  PIN, compras: pedir PIN/liberar/bloquear, anúncios: permitir/bloquear, faixa de idade recebida da loja),
  "Privacidade e anúncios" (`/privacidade`: o que o jogo guarda e onde, consentimento de anúncios com retirada
  a um toque, política e termos resumidos, canal de denúncia e contato `[PREENCHER]`, classificação
  indicativa quando houver), "Restaurar compras". No modo de teste, um painel "Modo de teste" (simular
  estorno, faixa de idade, limpar compras do aparelho).
- **Anúncio de teste**: tela cheia, marcado "Anúncio", botão de fechar grande e sempre visível, "Denunciar
  anúncio" (registra no aparelho e mostra o contato), sem conteúdo de marca. Com recompensa: contagem curta
  e "Recompensa liberada". Cartão de consentimento antes do primeiro anúncio (aceitar e recusar com o mesmo
  peso; nada de prêmio por aceitar).
- **Corrida**: antes da largada, o cartão opcional da ficha de revisão; durante, "Rever o lance" só com ficha
  e só depois de um desfecho ruim. Nenhum anúncio com a corrida aberta.
- Cada recompensa de anúncio aparece onde faz sentido (patrocínio: tela da carreira/patrocinadores; lesão:
  tela do piloto), como botão discreto com o resultado escrito ("Assistir e receber a proposta de X";
  "Assistir e voltar 1 etapa antes"). Sem anúncio disponível, o botão some.
- `feedback('purchase')` (só som) na compra concluída.

## 14. Regra 12: transmissão (PT-A2)

Ver `docs/fase-9/trabalho/mapas/mapa-transmissao-desempenho.md`. `src/ui/race/frameLoop.ts`
puro e testável (`createFrameLoop({ host, maxFps, ambientFps, settleMs, needsFrame, draw })`), teto de quadros,
estado sujo (parado, pausado ou com lance aberto não desenha, depois de uma janela de assentamento), pára com
a página oculta, relógio só existe tocando, cache da pista com a câmera parada. Números em `BROADCAST_RENDER`
(já está em `balance.ts`). Medir antes e depois (`npm run perf`) e contar desenhos por segundo com a corrida
parada e andando. `e2e/ritmo.spec.ts` continua passando.

## 15. Configuração da loja e catálogo de visual (PT-A1b)

`src/config/store.ts` (pura; o motor não importa):

```ts
/** 'sandbox': loja simulada dentro do jogo, nada é cobrado. 'live': plugin das lojas. Só muda depois das contas configuradas. */
export const STORE_MODE: 'sandbox' | 'live' = 'sandbox';
export const PRODUCT_IDS = [...] as const;            // 'premium-dinastia', um por item de visual vendido, um por coleção, um por pacote de dinheiro
export type ProductId = (typeof PRODUCT_IDS)[number];
export type ProductGrant =
  | { kind: 'premium' }
  | { kind: 'items'; items: readonly ShopItemId[] }   // um item ou uma coleção: lista fixa, mostrada antes da compra
  | { kind: 'cash-pack'; pack: CashPackId };
export interface Product {
  id: ProductId;
  type: 'non-consumable' | 'consumable';              // só o pacote de dinheiro é consumível
  grant: ProductGrant;
  /** Ids do produto em cada loja (iguais ao id daqui enquanto as contas não existem). */
  appleId: string; googleId: string;
  /** Preço de referência em reais, PROVISÓRIO: o dono define. Na loja de verdade vale o preço que a loja informa. */
  referencePriceBRL: number | null;
}
export const PRODUCTS: Readonly<Record<ProductId, Product>>;
export function isSandboxStore(): boolean;
export const AD_PRIVACY = { PERSONALIZED: false, CHILD_DIRECTED: true, UNDER_AGE_OF_CONSENT: true, MAX_CONTENT_RATING: 'G', REQUEST_TRACKING: false, COLLECT_ADVERTISING_ID: false } as const;
export const AD_POLICY = { CONSENT_MODEL: 'opt-in' as 'opt-in' | 'notice', INTERSTITIAL_EVERY_SEASONS: 1, INTERSTITIAL_SKIP_FIRST_SEASONS: 1, TEST_REWARDED_SECONDS: 5, TEST_INTERSTITIAL_SECONDS: 3 } as const;
export const GUARDIAN_RULES = { PIN_LENGTH: 4, MAX_ATTEMPTS: 5, LOCK_SECONDS: 60, RESET_WAIT_HOURS: 24 } as const;
export const AD_UNITS = { ... };                      // ids de bloco: os de TESTE do Google; os reais são [PREENCHER]
export const LEADERBOARDS = { weekly: { gameCenter: '[PREENCHER]', playGames: '[PREENCHER]' } };
export const SUPPORT = { company: '[PREENCHER]', taxId: '[PREENCHER]', address: '[PREENCHER]', email: '[PREENCHER]', privacyUrl: '[PREENCHER]', termsUrl: '[PREENCHER]', ageRating: null as string | null };
```

`src/data/shop.ts`: os itens de visual (nomes e desenhos; sem marcas reais, sem nomes de pilotos, equipes,
países-marca ou patrocinadores de verdade):

```ts
export const SHOP_ITEM_KINDS = ['helmet', 'suit', 'livery', 'number', 'celebration'] as const;
export interface ShopItem { id: ShopItemId; kind: ShopItemKind; name: string; description: string; design: ... }
export const SHOP_ITEMS: readonly ShopItem[];        // uns 4 capacetes, 3 macacões, 4 pinturas (servem ao kart e ao carro), 1 "Número à escolha", 3 comemorações
export const SHOP_COLLECTIONS: readonly { id: string; name: string; description: string; items: readonly ShopItemId[] }[];   // 2 coleções temáticas
export function shopItem(id: string): ShopItem | null;
```

O desenho de cada item é dado puro (paleta de 2 ou 3 cores e um padrão de uma lista pequena de padrões com
nome: faixa, metades, chama, xadrez…); quem desenha é a interface (PT-D). Texto do item sem gênero.

Teste `tests/storeConfig.test.ts` (é a trava da regra 1 no catálogo): todo produto tem tipo, concessão e
entrada de preço; ids únicos e iguais nas três listas; só pacote de dinheiro é consumível; toda concessão é
uma lista fixa e conhecida (nenhuma concessão com sorteio, faixa, "surpresa" ou quantidade variável: o tipo
`ProductGrant` não tem variante aleatória e o teste falha se aparecer uma variante nova sem ser listada como
determinística); coleção só cita item que existe e que também é vendido avulso ou é exclusivo declarado;
nenhum produto concede ficha de revisão de lance, novo sorteio ou aumento de chance; `STORE_MODE` é
`'sandbox'`; `AD_PRIVACY` não personalizado, com tratamento infantil, sem rastreamento; nenhum id de anúncio
que não seja o de teste do Google (`ca-app-pub-3940256099942544`); nenhum texto do catálogo com "caixa",
"surpresa", "sorte", "aleatóri", "última chance", "só hoje".

## 16. Achados da pesquisa (Google Play e plugins) que mudam a implementação

Relatórios completos: `mapas/google.txt`, `mapas/tecnico.txt`, `mapas/apple.txt` e a saída da frente Brasil
(`docs/fase-9/trabalho/pesquisa/brasil.txt`).

- **Dinheiro de verdade × dinheiro do jogo.** A carreira brasileira usa "R$" para o dinheiro do jogo. Na loja,
  o preço cobrado aparece sempre como "preço" (em reais, vindo da loja no modo de verdade) e o que se recebe
  como "dinheiro do jogo", em linhas separadas e com rótulo: os dois nunca na mesma frase sem dizer qual é qual.
- **Nome e preço no modo de verdade** vêm do produto que a loja devolve (`title`, `priceString`), não de texto
  fixo. O preço de referência de `src/config/store.ts` só aparece no modo de teste, com a tarja de teste.
- **Anúncio entre temporadas**: é uma pausa natural depois do resumo da temporada. Nunca ao abrir o jogo, nunca
  no começo de uma etapa ou corrida, nunca de surpresa: perto do botão que fecha o ano, quem não é premium lê
  "Antes da próxima temporada aparece um anúncio curto". Tem de poder ser fechado (no anúncio de teste, o botão
  de fechar está sempre visível).
- **Anúncio com recompensa**: o botão diz só o que o jogador faz e o que ganha ("Assistir a um anúncio: voltar
  1 etapa antes"), com "Agora não" do mesmo peso; nenhuma frase de apelo; a recompensa é entregue uma vez só,
  no evento de recompensa; fechável depois de 5 segundos (público infantil).
- **Opções do anúncio**: os parâmetros antigos (tratamento infantil e menor de idade de consentimento) foram
  descontinuados pelo Google em favor do "tratamento por idade"; o plugin da linha 8 só expõe os antigos. Use
  `initialize({ tagForChildDirectedTreatment: true, maxAdContentRating: General })`, `npa: true` em cada pedido
  e, no pedido de consentimento, `tagForUnderAgeOfConsent: true`. Não ligue as duas marcações na configuração
  dos pedidos de anúncio. A troca para o tratamento por idade (`CHILD`) fica anotada como pendência.
- **Compras no aparelho**: conceder só depois da transação confirmada; no Android, reconhecer (não consumível)
  ou consumir (pacote de dinheiro) logo em seguida (compra não reconhecida em 3 dias é reembolsada sozinha);
  guardar os ids de transação já concedidos para não conceder duas vezes; ouvinte de transações ligado desde a
  abertura. Estorno: no iPhone o StoreKit 2 informa (`revocationDate`), inclusive de consumível; no Android, o
  não consumível some da consulta de compras atuais (só retire o direito se a consulta teve sucesso; sem rede,
  mantenha o estado), e o estorno de pacote de dinheiro já consumido não é detectável sem servidor (pendência).
- **Sinal de idade**: existe plugin de terceiros para as duas lojas (`@capawesome/capacitor-age-signals`,
  0.5.x, Apache-2.0). O Google passa a devolver a faixa de forma obrigatória no Brasil a partir de janeiro de
  2027. O sinal só serve para proteger (compras, padrões): nunca para escolher anúncio, análise ou save.
- **Licenças de terceiros**: `@capgo/native-purchases` é MPL-2.0 (sem alterar o plugin, não obriga a abrir o
  jogo); registre as licenças que entrarem.
