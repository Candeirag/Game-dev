# Apex Motorsport Dynasty: guia para sessões de trabalho

Jogo de carreira e gestão no automobilismo, em React + TypeScript, que vai virar aplicativo
(Android e iPhone). Todo texto do jogo, do código (comentários) e do repositório (commits,
issues, PRs) é em português do Brasil.

## As regras da grande atualização (fases 0 a 9)

Valem para todas as fases. As regras 2 a 5, 7 e 8 têm um teste ou um comando que as confere; a 1
e boa parte da 6 dependem de revisão (só largura da tela, sobreposição e área de toque têm teste).
Se você precisar contrariar uma delas, pare e pergunte antes.

1. **Uma fase por PR.** Nada de misturar escopos: o que não é da fase vai para "O que ficou de
   fora" do PR, não para o código. O PR não é mesclado por quem o abriu: o dono joga e aprova.
2. **Testes (Vitest) e Biome sempre passando.** Toda regra de jogo nova ganha teste no mesmo PR.
3. **Número de equilíbrio não fica solto no código.** Probabilidade, multiplicador, limite,
   custo, idade: tudo o que se ajusta para equilibrar o jogo mora em tabela com nome. Números
   novos entram em `src/config/balance.ts`. As tabelas que já existiam continuam onde estão (o
   mapa delas está nesse arquivo e é conferido por `tests/balance.test.ts`); quando uma fase
   mexer numa regra antiga cujo número está solto, leva o número para a configuração no mesmo PR.
4. **Toda aleatoriedade passa pelo gerador com semente** (`src/engine/rng.ts`):
   `createRng(hashSeed(career.seed, temporada, etapa, 'nome-do-sorteio', …))`. Nada de
   `Math.random`, `crypto`, relógio ou `localeCompare` na lógica; `tests/determinism.test.ts`
   falha se aparecerem. Mesma semente + mesmas escolhas = mesmo resultado. Sorteio novo ganha um
   nome novo; mudar o nome, os ids ou a ordem de uma lista usada num sorteio muda a sorte de
   carreiras em andamento.
5. **Mudou o formato do save: nova versão + migração.** Suba `CAREER_SCHEMA_VERSION`, escreva
   `migrateVN.ts` e registre em `src/persistence/migrations.ts` (o passo a passo está lá), grave
   os saves da versão nova com `UPDATE_FIXTURES=1 npx vitest run tests/fixtures.test.ts` e teste
   o degrau. Save antigo nunca quebra: os de `tests/fixtures/v1` em diante têm de abrir e
   continuar jogáveis. O schema descarta campos que não conhece, então todo campo novo exige
   versão nova. Na conversão, o save original fica guardado intacto no aparelho
   (`<slot>.original-v<formato>`, em `saveService.ts`; conferido por `tests/save.test.ts`):
   vale sozinho para toda versão futura e não pode ser removido.
6. **Interface.** Tela deitada (844×390 é a referência); português do Brasil; números com
   dígitos de largura fixa (`tabular-nums`, já ligado no `body`) e diferenças de tempo sempre
   com três casas (`formatGap`, `formatInterval`, `formatLap`); nenhuma informação só por cor
   (cor + letra, ícone ou seta); contraste de 4,5:1 para texto e 3:1 para texto grande, ícones e
   contornos; área de toque de no mínimo 44 pt, com 8 pt entre vizinhas; respeitar o "reduzir
   movimento" (do sistema ou de Ajustes): nada desliza nem dá zoom, só esmaece; vibração só em
   momentos importantes e sempre igual para a mesma ação, por um módulo único (as telas chamam
   `feedback(...)`, em `src/ui/feedback`; nenhuma chama a vibração direto). `e2e/telas.spec.ts`
   confere contraste, largura fixa, toque e espaço entre alvos em todas as telas.
7. **Visual.** Grafite escuro com vermelho de destaque, Barlow Condensed nos títulos e Inter no
   texto (tokens em `src/ui/tokens.css`). **Toda tela nova usa esses tokens e os componentes de
   `src/ui/kit`** (botão, card, chip, tabela e torre, barra de progresso, selo de pneu, variação
   com seta, sparkline, tarja): nada de cor, tamanho de texto ou sombra soltos, nem componente
   base refeito dentro da tela. Se faltar um componente, ele entra no kit e no catálogo
   (`#/dev/catalogo`, no `npm run dev`). A fonte condensada só em texto de 16 px ou mais; texto
   pequeno é sempre Inter. Nenhuma terceira fonte. A inspiração são os jogos de gestão de automobilismo, sem
   copiar logos, imagens ou layouts, e **sem marcas reais**: nem nomes de categorias, entidades,
   equipes, pilotos ou patrocinadores de verdade. Os nomes das categorias saem todos de
   `src/domain/categoryNames.ts`. `tests/names.test.ts` falha se os nomes antigos voltarem ao
   código (F1 a F4, "Fórmula 1" a "Fórmula 4", FIA, superlicença, licenças internacionais por
   letra); marca nova não é pega por teste, então confira cada nome que criar. "Campeonato
   Brasileiro de Kart" fica, por decisão do dono.
8. **Mexeu em regra de jogo: rode o simulador** (`npm run sim -- --seeds 50 --seasons 15`) e
   cole o relatório no PR, ao lado do relatório da fase anterior. Sem mudança de regra, o
   relatório tem de sair idêntico.

## Fluxo de trabalho (obrigatório)

1. **Uma issue por tarefa grande.** Antes de começar, crie a issue com o escopo, o que fica de
   fora e os critérios de pronto. Tarefas pequenas (um ajuste pontual) podem ir direto num PR.
2. **Um PR por tarefa, citando a issue** (`Closes #N` no corpo). Use o modelo em
   `.github/pull_request_template.md`. Nada vai para a `main` sem PR.
3. **Rode `npm run check` antes de abrir ou atualizar um PR** e só abra com tudo passando.
   Cole o resultado no PR. O GitHub Actions (`.github/workflows/check.yml`) roda a mesma
   verificação em todo PR e a cada envio para a `main`: PR com a verificação vermelha não entra.
4. **Mostre o plano antes de começar** uma tarefa grande e **confirme que os testes passam**
   antes de passar para a tarefa seguinte.
5. Commits pequenos e descritivos, citando a issue (`Refs #N`). Formatação automática vai em
   commit separado das mudanças de comportamento.

## Comandos

| Comando                  | O que faz                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `npm run dev`            | Servidor de desenvolvimento.                                                                |
| `npm run build`          | Tipos e build de produção (`dist/`).                                                        |
| `npm run check`          | **Verificação completa:** lint (Biome), tipos, testes (Vitest) e navegador (Playwright).    |
| `npm run check:fast`     | O mesmo, sem o Playwright.                                                                  |
| `npm run format`         | Aplica a formatação e as correções seguras do Biome.                                        |
| `npm run test:e2e`       | Só os testes no navegador (`e2e/`).                                                         |
| `npm run sim`            | **Simulador sem interface:** joga carreiras com o robô e compara o equilíbrio com as metas. |
| `npm run calibrate`      | Relatórios de balanceamento detalhados (não fazem parte da verificação).                    |
| `npm run perf`           | Medição de desempenho no navegador com a CPU estrangulada; não faz parte da verificação.    |
| `npm run app:sync`       | Build e cópia para os projetos do aplicativo (`android/`, `ios/`).                          |
| `npm run app:icons`      | Regenera o ícone e a tela de abertura provisórios do aplicativo.                            |
| `npm run app:images`     | Converte as imagens de `assets/higgsfield/` (carros e retratos) para WebP, dentro do jogo.  |
| `npm run build:teste`    | Build de teste: o jogo com loja, premium e anúncios ligados e a loja simulada (nada cobra). |
| `npm run app:sync:teste` | O mesmo que `app:sync`, com o build de teste.                                               |

O Playwright usa o Chromium. Em uma máquina nova: `npx playwright install chromium`.
Para depurar um teste do navegador: `npx playwright test <arquivo> --trace on`.

Simulador: `npm run sim -- --seeds 50 --seasons 15` (o padrão: duas gerações, cerca de 2 a 3 minutos
num processo só e perto da metade com quatro núcleos; com `--generations 1`, só a 1ª geração e sem a
seção 11, cerca de 30 s). Outras opções:
`--first-seed N`, `--talent N` (0 = o robô puro; 4 = bom jogador; 8 = excelente),
`--moments style|safe|bold` (como o robô responde aos lances; o padrão, `style`, deixa o estilo do
piloto decidir), `--origin <id>` (todas as carreiras com uma origem do premium; os relatórios das
origens estão em `docs/simulador/fase-9-origem-*.txt`), `--jobs N` (carreiras simuladas ao mesmo tempo: o padrão são os núcleos da máquina, até 4;
`--jobs 1` = uma de cada vez), `--json`, `--out arquivo`, `--help`. O relatório vai para a saída padrão e
não tem data nem duração: com os mesmos argumentos e o mesmo código, sai sempre igual, com qualquer
`--jobs` (só o tempo muda). A seção 13 põe as medidas ao lado das metas de `BALANCE_TARGETS`
(`src/config/balance.ts`); a amostra de referência das metas é `--seeds 200 --seasons 20`.

## O que não pode mudar sem querer

- **Simulação, balanceamento e economia.** `tests/regression.test.ts` compara carreiras de
  semente fixa com os valores de `tests/golden/simulation.json`. Se o teste falhar e a mudança
  não for proposital, é um defeito. Se for proposital, regrave com
  `UPDATE_GOLDEN=1 npx vitest run tests/regression.test.ts`, explique no PR o que mudou e cole o
  relatório do simulador de antes e de depois.
- **Identificadores.** Os ids das categorias (`f4`, `f3`, `f2`, `f1`, `kart-…`) e das equipes
  estão nos saves e entram nas sementes. O nome exibido pode mudar; o id, não
  (`tests/names.test.ts` trava a lista).
- **Saves.** Os de `tests/fixtures/` (versões 1 a 14) têm de continuar abrindo e jogáveis. Os
  das versões antigas são registros e nunca são regravados.
- **Telas.** `e2e/telas.spec.ts` abre todas as telas principais em 844×390 (a referência),
  390×844, 1180×820 e 1366×768, tira um print de cada (em `test-results/telas/`) e falha se uma
  imagem cruzar um texto, se a página passar da largura ou se houver área de toque menor que
  44 px. Tela nova entra nessa lista. Sobreposição proposital (texto sobre a pista na
  transmissão) leva o atributo `data-overlay-ok`.

## Arquitetura (resumo; detalhes em ARCHITECTURE.md)

`src/domain` (schemas e textos) → `src/data` (dados estáticos) → `src/engine` (motor puro e
determinístico) → `src/persistence` (saves) → `src/store` (Zustand, camada fina) → `src/ui`.
Ao lado: `src/config` (configuração de balanceamento e feature flags) e `sim/` (o robô e o
simulador, que só usam a API pública do motor).

- Regra de jogo só no motor. Componentes React e a store não decidem nada do jogo.
- Nascimento (Fase 2): sorteio, efeitos, revelação dos traços e mudança em `src/engine/birth`;
  números em `balance.ts` (`BIRTH`, `TRAIT_EFFECTS`…), textos em `src/data/birth.ts`. Vale só para
  o personagem dono dele (`activeBirth`): quem o sorteou ou, desde a Fase 6, o filho ou o parente
  jovem que herda (`heirBirth`); saves antigos têm `birth: null`.
- Economia, polos e portas (Fase 3): polos em `src/data/hubs.ts` e `src/engine/career/hubs.ts`;
  portas (academia, vaquinha, investidor, trabalho paralelo, último recurso) e o retrato da tela
  Caminhos em `src/engine/career/paths.ts`; custos por etapa em `economy.ts`; escada e rompimento
  de patrocinadores em `sponsors.ts`. Números em `balance.ts` (`HUB_RULES`, `RUNNING_COSTS`,
  `SPONSOR_LADDER`, `ACADEMY_DOOR`, `INVESTOR`, `CROWDFUND`, `SIDE_JOBS`); preços das vagas em
  `src/data/categories.ts`. Regra de ouro: sempre existe uma saída; `tests/economy.test.ts` e a
  seção 8 do simulador conferem que ninguém fica mais de duas temporadas sem porta.
- Corrida com lances e pneus (Fase 4): os lances decisivos (largada, ataque, defesa, chuva, última
  volta, parada) em `src/engine/simulation/race/moments.ts`; o rádio do engenheiro em `radio.ts`; o
  ritmo em pista livre em `pace.ts`; a curva de desgaste em `performance.ts` (`tyrePaceLoss`,
  `tyreState`) e a janela de parada em `strategy.ts` (`pitWindow`). Números em `balance.ts`
  (`TYRE_CURVE`, `RACE_MOMENTS`, `RACE_CONTACT`, `ENGINEER_RADIO`); textos em
  `src/data/raceMoments.ts`. Três regras que não podem quebrar: o motor nunca espera a resposta (sem
  `PlayerRaceInput.moment`, o piloto decide pelo estilo: é o "simular até o fim", o robô e os
  testes; quem pausa é a interface, por `answerMoment` na store); a chance mostrada é a mesma que
  resolve o lance; e o desfecho tem sorteio próprio (`'moment'`), que não mexe na sorte dos outros
  carros. Só o piloto do jogador tem lances. Vão para o save os lances de cada corrida
  (`race.moments`) e o registro dos toques que criam rivalidade (`relations.rivalryLog`, que a
  Fase 5 lê); o rádio não vai. Testes: `tests/tyres.test.ts`, `tests/moments.test.ts`,
  `tests/pacing.test.ts` e a seção 9 do simulador; a calibragem dos lances está em
  `tests/calibration/moments.calib.ts` (`npm run calibrate`).
- Eventos encadeados (Fase 5): o conteúdo é dado, em `src/data/events` (pista, pista técnica,
  carreira, dinheiro, saúde, vida pessoal, `cadeias/`, perfis de patrocinador), no formato de
  `src/domain/storyEvents.ts`; o motor fica em `src/engine/story` (de 1 a 3 cartões por etapa,
  cadeias com prazo, memória). Os dados não têm número: tamanhos, chances, prazos e faixas são nomes,
  e os valores estão em `balance.ts` (`STORY_EVENTS`, `SPONSOR_PROFILE_RULES`). A memória vai para o
  save (`career.story`: textos vistos, marcas, pessoas, cadeias) e é do personagem (a sucessão
  começa uma nova). Regras que não podem quebrar: cada variante de texto sai no máximo uma vez por
  personagem (vale para os eventos de família, em `src/data/familyTexts.ts`, para a mudança para
  São Paulo e, desde a Fase 8, para os eventos de gestão do dirigente, em
  `src/data/managementEvents.ts`); a primeira escolha de cada cartão é a "natural" (o robô do simulador escolhe sempre a
  primeira); escolha de traço só com o traço já revelado; texto sem gênero para "você" (o jogo não
  sabe o gênero do piloto). `tests/storyEvents.test.ts` valida os dados (condições, referências,
  marcadores, cadeias sem ponta solta, texto único no catálogo); `tests/story.test.ts`, o motor; a
  seção 10 do simulador conta os cartões, as cadeias e os textos repetidos (tem de dar zero).
- Dinastia e aposentadoria (Fase 6): o motor fica em `src/engine/dynasty`. Herança dos talentos e
  defeitos de nascença, teste no kart, o que se sabe de cada herdeiro (`heirOutlook`) e o nascimento
  do filho ou parente jovem que herda (`heirBirth`, origem `racer-parent`) em `heritage.ts`; sucessão, vaga do
  herdeiro piloto (`heirSeatOptions`: a equipe atual, uma equipe da frente paga pela herança ou a
  equipe da família), partilha e quem passou o comando em vida (`dynasty.elders`) em `succession.ts`;
  parentes (os irmãos que não herdaram: engenharia, negócios ou direção esportiva) em `relatives.ts`;
  placar e árvore em `lineage.ts`; ano de transição (mentoria, comentários na TV, imagem de uma marca)
  em `transition.ts`, que entra pelo plano `{ kind: 'transition', role }` de `startExecutiveSeason`
  ou por `beginTransition` logo depois de parar no meio do ano; sobrenome, imprensa e favorecimento em
  `surname.ts`; maus investimentos e o evento do teste no kart em `familyEvents.ts`. Números em
  `balance.ts` (`HERITAGE`, `TRANSITION`, `SURNAME`, `HEIR_START`, `FAMILY_TEAM`, `BAD_INVESTMENT`,
  `RELATIVES`), mais `FAMILY` (`src/data/family.ts`: herança de talento, sobrenome, filhos) e
  `ASSET_RULES` (`src/data/assets.ts`: imposto e parte dos irmãos); textos em `src/data/heritage.ts`,
  `dynasty.ts`, `transition.ts`, `familyTexts.ts` e nos cartões de `src/data/events` (filhos que
  nascem por vida pessoal, sobrenome, favorecimento; condição `generation`, marcadores `{antecessor}`,
  `{sobrenome}` e `{bebe}`). Vão para o save (v10) os traços e o teste de cada filho, os traços, o
  parceiro e o caminho de cada geração, `dynasty.relatives`, `dynasty.elders`, `transition` e
  `retiredSeason`. Regras que não podem quebrar: só herdeiros começam numa equipe boa (o fundador
  nunca); as regras da 2ª geração em diante (sobrenome, imprensa do sobrenome, maus investimentos,
  cartões com `generation` mínima 2) não consomem sorteio nem mudam nada na 1ª (o favorecimento do
  dirigente que escala um filho na própria equipe vale já na 1ª); a parte dos irmãos sai do dinheiro
  líquido depois do imposto e nunca deixa o herdeiro devendo; textos sem gênero (para "você", o
  parceiro, os filhos e quem passou o comando); o ano de transição vale uma vez por personagem; cada
  sorteio novo tem nome próprio (lista em ARCHITECTURE.md). Testes: `tests/heritage.test.ts`,
  `tests/dynasty.test.ts`, `tests/transition.test.ts`, `tests/surname.test.ts` e a seção 11 do
  simulador (duas gerações; a 2ª tem de chegar mais longe em média sem ganhar tudo).
- Metas, conquistas, prêmios e Hall da Fama (Fase 7): metas da etapa em `src/engine/goals/roundGoals.ts`
  (a da equipe sempre; o rival, o olheiro de uma equipe de cima e o patrocinador, sorteados na abertura
  do fim de semana pelo sorteio `round-goals` e gravados nele; o olheiro cumprido pesa no interesse das
  propostas até o fechamento, em `scoutInterest`); o painel de três tempos (etapa, temporada, longo
  prazo) em `goals/board.ts` (`careerGoals`, só leitura, sempre com pelo menos uma meta por tempo);
  prêmios de fim de temporada (piloto do ano, revelação, ultrapassagem do ano, equipe do ano) em
  `src/engine/awards` (nota sem sorteio; os do jogador rendem reputação e interesse nas propostas do
  fechamento); momentos marcantes (um por personagem e tipo, com `seen`) em `src/engine/milestones`;
  critérios puros das 40 conquistas em `src/engine/achievements/criteria.ts` e do Hall da Fama em
  `src/engine/hallOfFame`; o que merece aviso em `src/engine/reminders.ts`. Números em `balance.ts`
  (`ROUND_GOALS`, `AWARDS`, `HALL_OF_FAME`, `ACHIEVEMENT_RULES`); textos em `src/data/achievements.ts`,
  `awards.ts` e `cosmetics.ts` (capacetes, cores de pintura). Vão para o save (v11) as metas da etapa
  (`weekend.goals`, `round.goals`), os prêmios (`offseason.awards`, `SeasonSummary.awards`) e os
  momentos (`milestones`). Conquistas, capacete escolhido e Hall da Fama ficam FORA do save, no
  aparelho (`src/persistence/progress.ts`, chave própria do armazenamento que `deleteSave` não toca),
  gravados pela store depois de cada passo. Camada das lojas (Game Center, Play Games) em
  `src/platform/gameServices.ts`, atrás da flag `storeAchievements` (conquista que só uma carreira
  importada cumpriu, com `career.importedAt` desde o save v14, não vai para as lojas); avisos locais em
  `src/platform/notifications.ts` e `src/ui/notifications` (pedem permissão por um cartão antes; um
  aviso só, ao ir para o fundo). Regras que não podem quebrar: metas sempre preenchidas nos três
  tempos; o sorteio das metas não mexe em nenhum outro; Hall da Fama e conquistas nunca saem do
  aparelho por causa de um save apagado; nenhuma recompensa por abrir o jogo; textos sem gênero para
  "você". Testes: `tests/goals.test.ts`, `tests/awards.test.ts`, `tests/achievements.test.ts` (um por
  conquista), `tests/hallOfFame.test.ts` e a seção 12 do simulador.
- Equilíbrio (Fase 8): as metas de equilíbrio e as faixas delas ficam em `BALANCE_TARGETS`
  (`src/config/balance.ts`), e a seção 13 do simulador as mede (`sim/targets.ts`); o tempo de uma
  etapa jogada sai dos segundos de cada passo em `ROUND_PACING` (mesmo arquivo), pela conta de
  `playedRoundSeconds` (`src/ui/race/pacing.ts`). Mexer em `BALANCE_TARGETS` muda só o que o
  relatório chama de "dentro" e "fora", não o jogo. Relatórios da fase em `docs/simulador/`
  (`fase-8*.txt`; a referência das metas é o `fase-8-200x20.txt`).
- Monetização e loja (Fase 9): tudo atrás das flags `premium`, `ads` e `shop`, desligadas; só o
  build de teste (`npm run build:teste`, que lê o `.env.sandbox`) as liga, com a loja simulada
  (`STORE_MODE: 'sandbox'` em `src/config/store.ts`, onde também moram produtos, preços de
  referência, privacidade e frequência dos anúncios, regras do PIN e contatos). Premium pede a flag e
  o direito de compra no aparelho. O motor não sabe o que é loja: pacotes de dinheiro e recompensas
  de anúncio em `src/engine/shop` (`cashPacks.ts`, `adRewards.ts`), origens em
  `src/engine/birth/origins.ts`, desafios em `src/engine/challenges`; números em `balance.ts`
  (`PREMIUM`, `CASH_PACKS`, `DEBT_SETTLEMENT`, `AD_REWARDS`, `INJURY_RULES`, `ORIGIN_RULES`,
  `CHALLENGES`, `WEEKLY_CHALLENGE`); catálogo em `src/data/shop.ts`. Compras, visual em uso, responsáveis (PIN,
  consentimento) e pontuações do semanal ficam no aparelho, fora do save
  (`src/persistence/entitlements.ts`, `guardian.ts`); a store da loja é `src/store/shopStore.ts`,
  separada da do jogo, e `src/store/adPolicy.ts` decide quando um anúncio pode aparecer; as pontes
  nativas (compras, anúncios, sinal de idade) ficam em `src/platform`. Vão para o save (v13)
  `career.shop` e `career.gameMode` (não confundir com `career.mode`, piloto ou dirigente). Regras
  que não podem quebrar: nada pago é aleatório (nem caixa, nem sorteio pago; a revisão de lance só
  vem de anúncio, nunca do premium); nenhum anúncio com o fim de semana aberto (vale pelo estado, não
  pela tela); anúncio sempre não personalizado, para menores, sem pedir rastreamento; recompensa só
  contra comprovante da store da loja; no máximo 3 pacotes por save, contando os estornados, e o
  pacote não substitui licença, reputação, idade nem interesse da equipe; nenhuma tela de aperto
  cita a Loja; estorno tira o item ou o dinheiro sem quebrar o save; nada de energia, recompensa
  diária ou caixa paga; o robô do simulador nunca compra (o relatório não muda). Testes:
  `tests/cashPacks.test.ts`, `adRewards.test.ts`, `origins.test.ts`, `challenges.test.ts`,
  `entitlements.test.ts`, `guardian.test.ts`, `platformStore.test.ts`, `adPolicy.test.ts`,
  `shopStore.test.ts`, `shopScreen.test.ts`, `privacyGuardian.test.ts`, `modes.test.ts`,
  `monetizationUi.test.ts`, `storeConfig.test.ts` e o projeto `loja` do Playwright (`e2e/loja/`,
  sobre o build de teste). A transmissão desenha a 30 quadros por segundo e para de desenhar
  quando nada se move (`src/ui/race/frameLoop.ts`). Documentos: `docs/fase-9/` (plataforma,
  desempenho, pendências) e `docs/legal/` (rascunhos de privacidade, termos e formulários das
  lojas, que pedem advogado).
- Toda aleatoriedade vem de `src/engine/rng.ts`, com semente (regra 4).
- Dinheiro só por `src/domain/money.ts` (motor: `money(career, valor)`; interface:
  `formatMoney`). Plurais por `src/domain/text.ts`. Nome de categoria em frase só por
  `categoryRef` (`src/domain/categoryNames.ts`), que acerta "do/da", "no/na", "ao/à"; nome de
  pista em frase, só por `trackRef` (`src/domain/trackNames.ts`), do mesmo jeito.
- O que ainda não está pronto para o jogador fica atrás de uma feature flag de
  `src/config/featureFlags.ts` (premium, anúncios, conquistas da loja, loja; tudo desligado). O motor
  não lê flags.
- Visual "muro dos boxes" (sistema de design da Fase 1): os tokens ficam todos em
  `src/ui/tokens.css` (cores com papel fixo, escala de texto, grade de 8 px, chanfros, sombras,
  movimento) e os componentes base em `src/ui/kit` (importe de `@/ui/kit`). Cada cor tem um
  significado fixo (vermelho: ação principal e o jogador; verde: bom; âmbar: atenção) e nunca
  vai sozinha: junto vem texto, letra, seta ou ícone. Ícones só do Lucide; nada de emoji.
  O catálogo (`#/dev/catalogo`) só existe no servidor de desenvolvimento.
- Espaçamento: passos pares do Tailwind (`p-2`, `gap-4`: múltiplos de 8 px); `1` (4 px) só para
  ajuste fino. O passo `3` (12 px) sobrevive em telas antigas e não pode crescer
  (`tests/designSystem.test.ts` trava a contagem): quem mexer numa tela troca os dela.
- Texto: tamanhos só pelos tokens (`text-2xs` a `text-title`), que seguem o tamanho de texto do
  aparelho e o de Ajustes (`--text-scale`). Dinheiro abreviado nos cartões (`formatMoney`) e
  completo em detalhes e extrato (`formatMoneyFull`). Variação sempre com `Delta` (seta + sinal).
- Movimento: entradas e saídas de 150 a 300 ms, por transição de CSS (interrompível). Com menos
  movimento (sistema ou Ajustes; `data-motion="reduce"` no `<html>`), só a opacidade e as cores
  têm transição e a câmera da corrida fica parada (ver `src/ui/motion.ts`). Nada pisca a 3 Hz
  ou mais. Indicador de progresso só onde há espera de verdade (abrir save, carregar imagens).
- Retorno ao jogador: `src/ui/feedback` é o único lugar que decide vibração e som. A tela chama
  `feedback('victory')`; a tabela `FEEDBACK` diz o padrão. Sons são sintetizados
  (`sounds.ts`), sem arquivos de áudio. Os ajustes do jogador (texto, daltonismo, movimento,
  vibração, volumes) ficam em `src/ui/settings` e são guardados no aparelho, fora dos saves.
- Áreas de toque de no mínimo 44 px, com 8 px entre vizinhas. O aplicativo é pensado para a
  tela deitada (844×390): colunas a partir de `md:`, abas (na URL, `?tab=`) quando a tela fica
  comprida, e o passo que faz a carreira avançar sempre na barra fixa do pé da tela (56 px, o
  botão à direita, perto do polegar; `ScreenAction` e `ActionBar`, em
  `src/ui/layout/ScreenAction.tsx`). A página reserva o espaço da barra (`--action-bar-h`):
  rolando até o fim, o conteúdo termina acima dela (`e2e/telas.spec.ts` confere). Margens de
  segurança do aparelho pelos tokens `--safe-*`. Em tela baixa (até 430 px de altura, o celular
  deitado), os avisos passageiros (aviso da ação, conquistas, Hall da Fama) fazem fila: um de cada
  vez, no canto da barra superior, sem cobrir botão nem conteúdo (`src/ui/components/TransientNotices.tsx`).
- Imagens geradas (carros por categoria, retratos): os originais vão em `assets/higgsfield/` e
  `npm run app:images` os converte para `src/assets/generated/`. Faltando imagem, a tela usa a
  reserva (o carro desenhado pelo jogo, a placa com o número). Ver `ASSETS.md`.
- Relatório de travamentos (Sentry) preparado e desligado: `src/monitoring/crashReporting.ts`.
- Aplicativo (Capacitor, Android e iOS): só `src/platform` importa `@capacitor/*`; o resto do
  jogo pergunta a `isNativeApp()`. No aplicativo os saves vão para arquivos do aparelho
  (`src/persistence/deviceStorage.ts`) e nada vem da rede (`tests/offline.test.ts`), fora as
  pontes das lojas (compras, anúncios, sinal de idade, ranking), que só existem com as flags. As pastas
  `android/` e `ios/` são projetos nativos versionados: mexa nelas só para configuração
  (orientação, ícones, permissões) e rode `npm run app:sync` depois de mudar o jogo. Imagens
  que existem e que faltam: `ASSETS.md`.

## Convenções

- TypeScript estrito (`noUncheckedIndexedAccess`), sem `any`.
- Biome cuida de lint e formatação (`biome.json`). Não discuta estilo: rode `npm run format`.
- Arquivos gerados não se editam à mão: `src/data/circuitLayouts.ts` e
  `src/data/kartLayouts.ts` saem dos scripts em `scripts/`.
- Não ponha nomes de modelo de IA em commits, PRs ou código.
