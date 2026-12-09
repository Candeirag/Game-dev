# Fase 9: economia, vagas, patrocínio, lesão e lances

Base: `CAREER_SCHEMA_VERSION = 12` (`src/domain/schemas.ts:1536`). Só leitura; nenhum teste foi rodado.

## 1. Como se consegue uma vaga

- Propostas nascem em `closeSeason` (`src/engine/career/offseason.ts:205`) por `generateOffers(career, reputation, contractStatus, finalPosition = 99, recognition = 0): Offer[]` (`contracts.ts:151`), mais `withLastResortOffer` (`paths.ts:513`).
- Assinar é `startNextSeason(career, offerId)` (`offseason.ts:471`), que exige `canAcceptOffer` (`contracts.ts:330`): `offer.status === 'open' && offerRequirements(career, offer).every((r) => r.met)`.
- `offerRequirements` (`contracts.ts:323`): `fallback` e `continue` devolvem `[]`; mesma categoria pede só finanças; outra categoria pede `categoryRequirements(career, id, { nextSeason: true, reputation })` + `financeRequirement`.
- `Requirement = { key: 'license' | 'age' | 'reputation' | 'experience' | 'finance'; label; detail; met }` (`license.ts:22`).

| Requisito | Onde é conferido | Depende de dinheiro? |
|---|---|---|
| Licença | `license.ts:48`: `licensePointsTotal` (janela `LICENSE_WINDOW_SEASONS = 3`, `categories.ts:415`) ≥ `req.licensePoints` | Não |
| Idade | `license.ts:49`: `age + 1 >= req.minAge` | Não |
| Reputação | `license.ts:50`; vem de `reputationAfterSeason` (`offseason.ts:94`) | Não (dívida perdoada tira 4: `offseason.ts:510`) |
| Experiência | `license.ts:51`; cresce por etapa (`development.ts:74`) | Não |
| Interesse | a proposta só existe se `targetInterest` (`market.ts:63`) ≥ `CONTRACT_RULES.MIN_INTEREST { transfer: 52, promotion: 50, demotion: 40, renewal: 40 }` (`contracts.ts:29`); 3 por grupo | Não: o caixa não entra na fórmula |
| Alcance | `reachableCategories` (`market.ts:44`) | Não |
| Finanças | `financeProjection` (`contracts.ts:274`) | **Sim, o único** |

- `financeProjection(career, offer, finalPosition?)` devolve `{ seasonFlow, projected, creditLimit, expectedSponsors, cheaperThanRental, met }`.
  - `met = seasonFlow >= 0 || projected >= -creditLimit || cheaperThanRental`
  - `projected = netWorth(career.finance) - releaseFeeFor - moveCost + seasonFlow`
  - `creditLimit = max(netSeat * 0.3, living)`
- Dinheiro comprado entra por `netWorth` (`economy.ts:58`) e mexe só nesse requisito. O texto do jogo já diz "Nenhuma porta compra requisito esportivo" (`paths.ts:450`).
- **A vaga não é paga na assinatura.** Sai em parcelas por etapa (`settleRound`, `economy.ts:189-190`, chave `'seat'`). Na assinatura saem só a multa (`'release'`) e a mudança (`'moving'`) (`offseason.ts:493-523`). "Pagar a vaga" significa passar em `financeProjection` e ter caixa para as parcelas.
- Preço (`buildOffer`, `contracts.ts:77`): `lerp(category.economy.seatCost, rank/9) × (1 − min(0.8, desconto por interesse ≤ 0.45 + bolsa [0.6, 0.35, 0.2]))`.
- `seatCost` [equipe mais forte, mais fraca] (`src/data/categories.ts:193-388`): regional 30k–16k; Brasileiro 100k–60k; kart internacional 480k–300k; `f4` 1M–650k; `f3` 4,5M–3M; `f2` 12M–8M; `f1` 0.

Armadilhas:
- A equipe com 100% da família (`familyTeamStake`, `dynasty/surname.ts:98`) propõe sempre com interesse 100 (`contracts.ts:176`). `buyStake` limita a 49% (`economy/assets.ts:245`), então caixa comprado não cria esse atalho por ali.
- `hasOpenDoor` (`paths.ts:502`) usa `canAcceptOffer`: caixa comprado conta como porta `'own'` e zera `noDoorSeasons` (`offseason.ts:614`), o que adia o último recurso.

## 2. Como o dinheiro entra e sai

- `src/domain/money.ts:28`: `formatMoney(value: number, currency: Currency, options: MoneyOptions = {}): string`. No motor: `money(career, value)` (`career/selectors.ts:20`). Na interface: `formatMoney` e `formatMoneyFull` (`src/ui/format.ts:85,90`).
- Tudo passa por `post(finance, season, round, key: LedgerKey, amount, label): Finance` (`economy.ts:92`). Arredonda, soma em `cash` e em `seasonTotals[key]`, e guarda só os últimos `TRANSACTION_LIMIT = 60` lançamentos. **Não há piso: o caixa pode ficar negativo.**
- `LEDGER_KEYS` (`schemas.ts:486-519`): salary, sponsors, bonus, academy, investment, seat, living, training, damage, tax, interest, release, event, dividends, rent, business, loan, assets, family, team, inheritance, travel, housing, equipment, moving, job, investor, crowdfund, transition.
- Chave nova obriga rótulo em `LEDGER_LABELS: Record<LedgerKey, string>` (`src/domain/labels.ts:141`), senão o `tsc` falha. A `FinanceScreen` itera `LEDGER_KEYS` (`:123`).
- Imposto (`closeSeasonFinance`, `economy.ts:234-250`): a renda tributável soma chaves fixas. `'investor'` e `'crowdfund'` ficam de fora, e uma chave nova também fica, desde que não seja incluída ali.

Modelos para o pacote:
- **Vaquinha** (`launchCrowdfund`, `paths.ts:218`): `post(..., 'crowdfund', amount, 'Vaquinha de ${town}')` + `career.crowdfund = { season, town, amount, targetPosition, settled }`. Valor: `CROWDFUND.BASE_BY_TIER [0, 20_000, 150_000, 250_000, 400_000] × (0.6 + carisma/100)` (`balance.ts:334`). Só no fechamento (`career.offseason !== null`).
- **Investidor** (`signInvestor(career, offerId)`, `paths.ts:375`): `post(..., 'investor', amount, 'Aporte de …')`. `investorAmount(career, offer)` (`paths.ts:330`) calcula exatamente a vaga + mudança + o que falta para `financeProjection.met`. O dinheiro fica preso à proposta por `investor.funded = { season, offerId }`: `startNextSeason` recusa outra vaga (`offseason.ts:478-480`), há um aporte por temporada (`paths.ts:367`), e a trava zera na virada (`offseason.ts:611`). É o molde para "paga a vaga, não vira caixa livre".
- **Patrocinador da família**: `familySupport(perSeason, seasons, identity: Pick<Sponsor, 'id' | 'name'>)` (`sponsors.ts:49`) cria um `Sponsor` de porte 0.
  - Pago em parcelas (`economy.ts:171`), **tributável** (chave `'sponsors'`) e fora da fatia do investidor (`tier > 0`).
  - Não rompe por meta (`missedTarget` exige `tier > 0`) e não ocupa cota (`commercialSponsors`).
  - `endSeason` é número absoluto de temporada.
  - `isFamilySupport` exige id `'family'` ou prefixo `'family-business-'` (`sponsors.ts:71`); isso muda a notícia de saída (`offseason.ts:533`).
- Na store: `apply((c) => engine.fn(c, …), { save: true })` (`src/store/gameStore.ts:410, 651-661`).

Dívida (para o estorno):
- `FinanceSchema.cash: z.number()` sem mínimo (`schemas.ts:616`); `fixedIncome` e `equityFund` têm `min(0)`. Debitar com `post` não quebra o save.
- Juros de 14% sobre caixa negativo no fechamento (`ECONOMY.LOAN_INTEREST`, `economy.ts:42, 267`).
- Na virada: `settleDebts(finance, season, round, ceiling)` (`assets.ts:444`), com `ceiling = max(next.seatCost[0] × 0.5, living × 2)` (`offseason.ts:504`). Executa bens e **perdoa o que passar do teto**, ao custo de 4 de reputação. Um estorno que afunde o caixa pode ser perdoado em parte.
- No dirigente: `executive.ts:742-763` (teto de 2× o custo de vida, venda forçada da equipe).
- A carreira nunca trava: a vaga de aluguel não tem requisito.
- O aviso "Conta no vermelho" só dispara dentro de `applyRoundEffects`, ao cruzar zero (`roundEffects.ts:108`). Um estorno fora da etapa precisa de mensagem própria.
- Débito que não negativa já existe: efeito `{ type: 'cash', capToCash: true }` (`schemas.ts:1170`, `events/effects.ts:48`).

O que a fase exige:
- O limite de 3 por save e o registro de cada compra (para estornar) pedem **campos novos, logo v13 + `migrateV12.ts` + fixtures**. O extrato não serve de registro: perde lançamentos depois de 60.
- Números do pacote vão em `balance.ts` (`tests/balance.test.ts:193, 204` falha com constante em maiúsculas nova em `src/engine` ou `src/data` fora do mapa).
- O motor não pode importar `config/featureFlags` nem `import.meta.env` (`tests/determinism.test.ts:358`, que também cobre `src/data`, `src/domain` e `sim`). A função do motor recebe a compra já validada.
- Sem compras, o relatório do simulador e `tests/golden/simulation.json` têm de sair idênticos.

## 3. Onde o jogo mostra aperto (o pacote nunca aparece aqui)

- **Caminhos** (`src/ui/screens/PathsScreen.tsx`): painel "Sem porta" (`:80-89`); "Faltam R$ …" (`:110-111`); investidor de último recurso (`:280`; título em `paths.ts:715`); `PathsSummary` no Painel (`:339-344`).
- **Carreira** (`CareerScreen.tsx`): "Falta: Finanças · o investidor resolve" (`:396-404`); `offerHelp().hint` "Falta dinheiro…" (`:540-546`; textos em `paths.ts:453-471`); nota da vaga de aluguel (`:548-551`); notas do fechamento "Nenhuma porta se abriu…" e "investidor de último recurso apareceu" (`offseason.ts:249-256`).
- **Finanças**: caixa negativo com "Juros de 14%" (`FinanceScreen.tsx:133-134, 157`); painel de crédito (`finance/AssetPanels.tsx:442`, `loanLimit`).
- **Barra do topo**: caixa em atenção (`src/ui/layout/CareerLayout.tsx:494, 531`); `LifeScreen.tsx:36, 162`; `ManagementScreen.tsx:188-189`.
- **Caixa de entrada**: "Conta no vermelho" (`roundEffects.ts:108-115`); "credores executaram" e "Acordo com credores" (`offseason.ts:507-513`; `executive.ts:747-762`).
- **Cartões** (`src/data/events`): `cobranca-do-banco` (`dinheiro.ts:159`, condição `has: 'debt'`), `venda-de-emergencia` (`:273`), `vaquinha-da-torcida` (`:2166`), `pais-brigam-por-dinheiro` (`vida.ts:488`), `aporte-extra` (`dinheiro.ts:12`, `TEAM_CASH_CALL`).
- **Erros**: "Saldo em caixa insuficiente." (`assets.ts:62`, `economy.ts:294`); "O banco não aprova este valor" (`assets.ts:340`).

Não existe hoje um seletor único de aperto. Sinais disponíveis para escrever um: `finance.cash < 0`, `noDoorSeasons > 0`, `lastResortActive` (`paths.ts:266`), `!hasOpenDoor`, `offerHelp().missing` só com `'finance'`, e `cashLevel` em `'broke'` ou `'tight'` (`story/conditions.ts:24`).

**Tensão de projeto:** o instante em que o pacote "paga a vaga" é justamente o de "Falta: Finanças". Com a regra do "nunca ali", a oferta tem de ficar numa tela neutra (a loja), nunca num atalho dessas telas.

## 4. Propostas de patrocínio

- São cartões (`PendingEvent`) e bloqueiam `startWeekend` enquanto pendentes (`weekend.ts:77`).
- Gerador: `sponsorOfferCard(ctx: StoryContext, seed: number): { event: PendingEvent; key: string } | null` (`story/sponsorOffer.ts:47`). Sorteia um perfil de `SPONSOR_PROFILES` (15, 14 e 14 por porte; 1 só de cadeia) e monta o valor por `sponsorFromProfile(ctx, profile, hashSeed(seed, 'sponsor', profile.id))` (`story/effects.ts:87`). Escolhas: `sign`, `haggle`, `refuse`.
- Quando sai:
  - No começo da temporada: uma, com semente `hashSeed(career.seed, career.season, round, 'story-offer')` (`story/select.ts:169`).
  - Em cada etapa: candidata da categoria `money`, no máximo uma (`select.ts:111-117`).
- Condição (`canOfferSponsor`, `sponsorOffer.ts:42`): porte por `sponsorTierFor`, posição dentro de `SPONSOR_RULES.TIER_TARGET`, e cota livre (3; 1 na academia) ou um patrocinador menor para trocar.
- **Cada perfil sai uma vez por personagem** (`hasSeen(ctx.story, 'sponsor:<id>')`).
- `buildSponsor` (`sponsors.ts:118`) não tem chamador no jogo, só em testes.

Encaixe para "mais uma proposta" por anúncio:
- Função nova do motor: `buildContext(career, null, round)` (`story/context.ts:103`) → `canOfferSponsor` → `sponsorOfferCard(ctx, hashSeed(career.seed, career.season, round, '<nome-novo>', n))` → acrescentar a `pendingEvents` e chamar `markSeen(career, [key], round)` (`story/memory.ts:27`).
- Nome novo de sorteio não mexe nos outros; registrar na lista de `ARCHITECTURE.md:347`.
- O contador `n` por temporada é campo novo (v13).
- Armadilhas: gasta o conjunto finito de perfis; o botão só pode existir com `canOfferSponsor` verdadeiro; a seção 10 do simulador exige zero texto repetido.

## 5. Lesões

Como acontecem:
- Em corrida, no abandono por batida: `injured = roll < injuryChance(ctx) × profile.injury` (`race/step.ts:386, 442, 575, 797, 1105`). `RACE.INJURY_CHANCE { kart: 0.05, formula: 0.04, f1: 0.02 }` (`simulation/constants.ts:276`); traços `ironBody 0.5` e `fragile 1.8` (`balance.ts:164-165`).
- Depois da etapa: `rollInjury(hashSeed(seed, season, round, 'injury', d.id))` (`condition.ts:72`, `roundEffects.ts:133`). 35% grave (2 a 5 etapas fora), 65% leve (1 a 2; corre com `INJURY_PACE 0.003` e `INJURY_ERROR 1.3`, `constants.ts:300-301`).
- **Os números 0.35 e as faixas estão soltos em `condition.ts`.** Mexer nessa regra obriga levá-los para `balance.ts` (regra 3).
- Treino intenso: 1,5% por etapa (`roundEffects.ts:74, 142`, sorteio `'training-injury'`).
- Cartões: `{ e: 'injury', severity, length }` com `STORY_EVENTS.INJURY_ROUNDS { short: 1, long: 3 }` (`balance.ts:746`).
- Lesão grave em corrida tem sorteio fatal (`checkFatalAccident`, `dynasty/succession.ts:311`).

Como se recupera:
- `recoverInjury(injury, rested)` (`condition.ts:85`): a leve sempre perde 1 por etapa; a grave só perde descansando.
- Parceiro da área da saúde: 1 etapa a menos, mínimo 1 (`roundEffects.ts:135`). É o precedente.
- Descanso: `startWeekend(career, { rest: true })`, com `playerAvailability().canRest` (`weekend.ts:62-73`).
- O inverno zera (`offseason.ts:433`).

Encaixe para "recuperar mais rápido":
- Função pura sem sorteio, entre etapas (`career.weekend === null`).
- `InjurySchema.roundsRemaining` é `int().min(1)` (`schemas.ts:71`): chegando a zero, gravar `injury: null`.
- "Uma vez por lesão" pede campo novo (v13); o número vai em `balance.ts`.
- Telas: `DashboardScreen.tsx:279-288, 507`; `DriverScreen.tsx:124-132`.

## 6. Lances

Como um lance é resolvido:
- `resolveMoment(state, ctx, input: PlayerRaceInput, lap): MomentPlan | null` (`race/moments.ts:482`), chamado dentro de `stepRaceLap` (`step.ts:189`). O lance e a volta são o mesmo passo.
- Sorteio: `createRng(hashSeed(state.seed, lap, 'moment', pending.kind))` (`moments.ts:496`), sempre 9 números.
- `success = successRoll < option.chance` (`:509`). No erro, `consequenceRoll` decide entre `crash`, `spin` e `contact` (`:512-520`).
- O registro entra em `state.moments` (`step.ts:1086`).

O que vai para o save:
- `RaceResult.moments: MomentRecord[]` (`schemas.ts:305-341`), com `{ lap, kind, option, chance, success, auto, rivalId?, outcome, contact, penaltySeconds, message }`.
- Some das temporadas antigas (`offseason.ts:382`).
- A corrida ao vivo não vai. Os comandos ficam em `raceSteps: PlayerRaceInput[]` na store e na preferência `raceResume` (`src/persistence/raceResume.ts`, `v: 2`, `steps` com `passthrough`).
- Quem lê `race.moments`: `roundEffects.ts:229` (rivalidade), `story/context.ts:89`, `achievements/criteria.ts:256`, `awards/awards.ts:67`, `birth/reveal.ts:57`, `RaceView.tsx:98-108`.

"Rever um lance que deu errado" exige:
- **Motor:** `PlayerRaceInput` (`race/types.ts:261`) ganha um campo, por exemplo `momentRetry?: number`. `resolveMoment` troca a semente por nome novo quando ele vem, por exemplo `hashSeed(state.seed, lap, 'moment-retry', pending.kind, n)`. Sem o campo, a semente de hoje fica intacta, e carreiras em andamento e o golden não mudam. A chance mostrada continua sendo a que resolve.
- **Store:** `answerMoment(choice: MomentChoice | null)` (`gameStore.ts:772`) chama `advanceLap`, que só guarda o estado atual. Refazer a volta pede o estado anterior: reexecutar a corrida de `racePlan` + `raceSteps[0..k-1]` (como `resumeRace` faz em `:777-815`, linha do tempo incluída) e dar o passo `k` com `momentRetry`. Depois, `rememberRace()`.
- O limite por corrida pode sair dos próprios `raceSteps`, e assim sobrevive a uma recarga.
- Marcar o lance revisto no save pede campo novo em `MomentRecord` (v13). Sem a marca, o ranking dos desafios não distingue.
- **Atenção:** rever um `crash` desfaz abandono, lesão, o sorteio fatal (sucessão) e a rivalidade do toque.
- Testes que travam: `tests/moments.test.ts:431` (mesmo sorteio para qualquer opção), `:2007` e `:2027` (sorte dos outros carros), `:1460` (taxa de acerto perto da chance), e `tests/determinism.test.ts:122`.

Números relacionados em `balance.ts`:
- `RACE_MOMENTS` (`:472-675`): `MIN_PER_RACE 2`, `MAX_PER_RACE 4`, `MAX_DUELS 2`, `CHANCE_MIN 0.05`, `CHANCE_MAX 0.97`, `OPTIONS` (base, win, lose, crash, spin, contact), `CONTACT { DNF_SHARE 0.12, FAULT 0.4 }`, `STYLE`.
- `RACE_CONTACT` (`:439-448`).

## Não confirmado

- De onde vem a participação de 100% da equipe da família.
- Se algum cartão troca dinheiro por reputação ou atributo: `src/data/events` não foi lido por inteiro. Certo é que caixa comprado muda `cashLevel` e, com ele, quais cartões saem.
- `closeSeasonFinance` calcula `investorPaid` a partir de `f.transactions` (`economy.ts:229`), que guarda só 60 lançamentos. Pode subcontar em temporadas longas; é um possível defeito antigo, não reproduzido.
- Restrições de `tests/story.test.ts` e `tests/storyEvents.test.ts` sobre um cartão de patrocínio extra.
- A interface do resultado do lance (`MomentBar.tsx`, `RaceView.tsx:222`), onde caberia o botão de rever.
- O robô do simulador e os fluxos do modo dirigente, vistos só de passagem.