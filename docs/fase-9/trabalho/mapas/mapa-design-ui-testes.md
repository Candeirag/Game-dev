# Fase 9 — sistema de design e testes de interface (só leitura; nenhum teste foi rodado)

## 1. Kit (`src/ui/kit/index.ts:6-33`): tudo o que existe

- `cx(...classes)`, `type Tone = 'neutral' | 'good' | 'attention' | 'accent'` (`cx.ts`).
- **Button** (`Button.tsx:13,22`): `ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'md' | 'lg' }`; `ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'`; padrão `secondary`/`md` (`min-h-11`; `lg` = `min-h-12`). `advanceButtonClass(tone: 'accent' | 'attention'): string` (:49).
- **Card** (`Card.tsx:15-29`): `{ title?; action?; children; className?; bodyClassName?; padded?=true; tone?: Tone; labelledBy? }`. `Panel` = Card com `flush?`.
- **Chip** (`Chip.tsx:16`): `{ tone?: Tone; icon?: ReactNode; children; className?; size?: 'sm' | 'md' }` (atenção ganha triângulo; `icon={null}` tira). `Tag = Chip`; `Pill({ children, tone?: 'neutral'|'good'|'warn'|'bad'|'accent' })`.
- **ProgressBar** (`ProgressBar.tsx:14`): `{ value; max?=100; previous?; tone?; label?; ticks?; className? }`; `meterTone(value)`. `RatingBar`, `Meter({label,value,hint?,tone?:'auto'|'neutral'})`, `Gauge({label:string,value,tone?})`.
- **Delta** (`Delta.tsx:18`): `{ value; format?; suffix?; signless?; goodWhen?: 'up'|'down'|'none'; showZero?; threshold?=0.05; className? }`.
- **controls.tsx**: `Switch({ checked, onChange, label, hint?, disabled? })` (:10), `Segmented<T extends string>({ value, options: readonly { value: T; label: ReactNode }[], onChange, label: string })` (:65, `role="radiogroup"`), `Slider({ value, onChange, label: string, step?=10, suffix?='%' })` (:103). **Não há campo de texto, select nem campo numérico no kit.**
- **layout.tsx**: `PageHeader({ eyebrow?, title, children? })`, `Stat({ label, value, hint?, accent? })`, `Tabs<T>({ value, options: { value: T; label: string }[], onChange })`, `ChoiceCard({ selected, onSelect, title, description, meta?, disabled? })`, `EmptyState({ title: string, children? })`, `Check({ met, children })`.
- **bits.tsx**: `NumberPlate`, `ResultChips`, `WeatherTag`/`WeatherBadge`, `YouMark({ label? })`.
- **Secret.tsx**: `SecretCard({ hidden, kind?: 'talent'|'defect', title?, description?, meta?, hint? })`; `LockedCard({ title, summary?, children?, label?='Premium' })` (:72): cadeado + chip, `aria-disabled`, **sem botão**, e o `sr-only` diz "disponível na versão premium, ainda sem compra" (:96) — precisa mudar na Fase 9. Usado em `BirthScreen.tsx:129-149`.
- **Decision.tsx**: `DecisionBar({ label, kicker?, title, aside?, children, detail, actions, stacked?, tone?, className?, ref? })` (`role="dialog" aria-modal="false"`, não trava a tela); `ChanceOption({ label, chance, risk: 0|1|2, selected, onSelect, badge?, seal?, badgeLabel?, disabled?, className? })`.
- **Reveal**: `REVEAL_STEP_MS=140`, `useRevealSequence(revealKey): RevealSequence`, `RevealItem({ index, sequence, children, className? })`.
- **CelebrationCard** `{ eyebrow, title, name, team, teamColor, detail, meta: string; art?; className? }`; **LowerThird** `{ kicker?, title, detail?, icon?, tone?, wrap?, compact?, className? }`.
- **AchievementBadge** `{ title, description: string; unlocked; secret?; meta?; reward? }`; **HelmetSwatch** `{ shell, stripe: string; pattern: 'stripe'|'star'|'drops'|'chevron'; size?=40; className? }`; **AwardCard** `{ award, winner, team, teamColor, detail: string; mine? }`; **GoalRow** `{ icon, title, detail, status: 'open'|'met'|'missed', progress: number|null }`, **GoalColumn**.
- **StoryCard**/**StoryOutcome** (`StoryCard.tsx:126,193`), `EffectList`/`EffectRow`, `Tower`/`TableWrap`/`th`/`td`/`TeamSwatch`/`PositionBadge`, `WholeRows`, árvore (`GenerationTree`…), `Portrait({ src, name, color?, size?: 'sm'|'md'|'lg' })`, `Ring`, `Sparkline`, pneus (`TyreBadge`, `TyreGauge`, `TyreWearBar`, `TyreLegend`).

**Faltam (entram no kit e no catálogo):**
- Diálogo/modal/folha: os únicos são locais — o "Mais" em `CareerLayout.tsx:443-478` (e :576, `z-50`), feito com `usePresence`, botão-fundo `bg-black/50`, `inert`, Escape em :234; e o `alertdialog` de `RaceCommands.tsx:19`.
- Campo de texto: cada tela tem sua string `field` (`NewCareerScreen.tsx:29`, `AssetPanels.tsx:29`, `ExecutiveScreens.tsx:80`).
- Campo de PIN / teclado numérico, etiqueta de preço, cartão de item à venda (bloqueado com botão), aviso passageiro (`ProgressToasts.tsx` é componente de tela) e indicador de espera (hoje `LoaderCircle animate-spin` solto).
- O seletor de capacete é um `radio` local em `AchievementsScreen.tsx:17-57`, não é do kit.

**Catálogo** (`src/ui/dev/CatalogScreen.tsx`): rota `/dev/catalogo` só em DEV (`App.tsx:50,75-84`). Registrar = importar de `@/ui/kit` (:14-68) e acrescentar `<Section title="…" wide?>` (:140) na grade de :286; estado de demonstração por `useState` (:273-278). Nenhum teste confere a cobertura do catálogo; só `telas.spec.ts:854` confere que a rota não existe na produção.

## 2. Tokens, movimento, retorno, formatação

- `src/ui/tokens.css`: cores :34-61 (papéis no cabeçalho :9-21; `silver-300`, `bronze-400`, `tyre-*`); texto :68-92 (`text-2xs` a `6xl` e `text-title`, todos `calc(Nrem * var(--text-scale))`); espaçamento :100-107; chanfros :114-116; sombras :120-130 (`ring`, `ring-accent`, `frame`, `overlay`, `pop`, `bar`); movimento :134-137 (150/220/300 ms, `--ease-out`); `--touch-min/-comfort` :147-148; `--safe-*` :151-154; `--enter-shift/-rise` :157-158.
- **Não há tokens de z-index**: `z-20` ActionBar (`ScreenAction.tsx:30`) e barra do topo; `z-30` "Mais" largo e avisos (`CareerLayout.tsx:341,445`, `ProgressToasts.tsx:49`); `z-40` trilho (`CareerLayout.tsx:398`) e `MomentBar.tsx:244`; `z-50` "Mais" em pé. Um modal de tela cheia precisa ficar acima de 50.
- `--action-bar-h` **não está em tokens.css**: é posto em tempo de execução por `CareerLayout.tsx:272` (`ACTION_BAR_HEIGHT='3.5rem'`, `ScreenAction.tsx:16`), assim como `--rail-w` (:241). Só existe dentro do `CareerLayout`.
- Utilitários em `src/index.css`: `chamfer` :60, `chamfer-br` :72, `stripes` :77, `overlay` :93, `enter` :102, `enter-up` :113; desativado global :36-45; menos movimento :154-183.
- `src/ui/motion.ts`: `EXIT_MS=220`, `REDUCED_EXIT_MS=150`, `prefersReducedMotion()`, `scrollToElement(id)`, `usePresence(open, exitMs?): { mounted; shown }`.
- `src/ui/feedback/feedback.ts`: `feedback(event: FeedbackEvent)`, `feedbackOnce(key, event)`, `FEEDBACK` (:20-45) `satisfies Record<string, FeedbackSpec>` (`{ haptic: HapticPattern|null; sound: SoundId|null }`). `HAPTIC_PATTERNS = ['success','error','warning','selection']` (`platform/haptics.ts:17`); `SOUND_IDS = ['chequered','podium','title','offer']` (`sounds.ts:20`).
  - **Acrescentar `purchase`**: nova chave em `FEEDBACK` e atualizar `tests/designSystem.test.ts:260-263`, que compara a lista exata por padrão de vibração (`success` = `['contractSigned','momentWon','podium','title','victory']`). Só som (`{ haptic: null, sound: 'offer' }`) passa sem mexer no teste. Som novo: entrar em `SOUND_IDS` e `SOUNDS`, até 1,5 s, ganho em (0,1], 100 Hz ou mais (:270-277).
  - `vibrate(` só pode ser chamado em `platform/haptics.ts` e `ui/feedback/feedback.ts` (`tests/device.test.ts:300-311`).
- `src/ui/format.ts`: `formatMoney(value, { compact?, sign?, decimals? })`, `formatMoneyFull`, `formatMoneyAs(value, currency, …)`, `currencySymbol()`, `formatLap/Gap/Interval/RaceTime`, `formatDate`, `formatDateTime`, `signed`. É dinheiro **do jogo**, na moeda da carreira. Não há formatador de preço real: o preço da loja deve vir pronto da loja.

## 3. Travas dos testes

**`tests/designSystem.test.ts`**
- :92-102 passo 3: varre `src/ui/**/*.ts(x)`; passos `0.5|1.5|2.5|3.5|5|7|9|11` em `p*/m*/gap*/space-*` falham sempre; passo `3` no máximo `STEP_3_LEFT = 106`. **Contei 106 hoje: folga zero.** Qualquer `p-3`/`gap-3`/`px-3` novo (inclusive `md:gap-3`) quebra.
- :152 `font-display` e `text-2xs|xs|sm` no mesmo literal falham; :165 `text-[Npx]` falha; :176 `disabled:opacity-` falha.
- :189 emoji e símbolos (▲▼✓✗★⚠) em código de `src/ui`; única biblioteca de ícones: `lucide-react`.
- :227 `.toFixed(1|2)` seguido de `s`; :55-90 tokens só em tokens.css, escala de texto e grade; :104-131 contraste da paleta; :135 só duas fontes.
- :290-304 `parseSettings`: `toEqual` exato com `DEFAULT_SETTINGS` e com um objeto de 7 chaves. **Campo novo em `Settings` quebra as duas asserções**; o PIN deve ir noutra chave de preferência (`readPreference`/`writePreference`, prefixo `apex.`, `preferences.ts:10`).
- **Não existe trava de "cor solta"** (hex/rgb em classe ou `style`): é revisão mais o contraste do e2e.

**`tests/usability.test.ts`**: moeda, plurais (`counted`, `pluralWord`), retomada de corrida e aviso segurado pelo momento marcante. Nada de layout.

**`tests/visualIdentity.test.ts`**: um veículo e um sprite por categoria e números de carro. Não toca na loja.

**`tests/names.test.ts`**
- :25 `/\bF-?[1-4]\b|\bFIA\b/` (sensível à caixa); :27 "fórmula 1-4/um-quatro", "superlicença", "licença internacional A-D"; :92-106 "Kart Nacional/Internacional".
- Varre `src`, `sim`, `e2e`, `index.html` (`.ts/.tsx/.html/.css`), linha a linha, comentários inclusive (:348-360). `docs/` não é varrido.
- **"Game Center", "Google Play", "Apple", "App Store", "Play Games" passam** (já estão em comentários de `platform/gameServices.ts:2` e `featureFlags.ts:24`). O teste não pega marca nova.

**`tests/dynastyText.test.ts`**: não há detector de gênero; confere frases exatas de `src/ui/screens/dynasty/dynastyText.ts`. Nos outros conjuntos, a neutralidade é lista negra por regex: `achievements.test.ts:194` (`/\b(campeão|campeã|sozinho|sozinha|o piloto vencedor)\b/i`), `managementEvents.test.ts:204-207` (`obrigad[oa]|sozinh[oa]|…`). Para a loja: textos em `src/data/*.ts` e um teste igual; fora disso é revisão.

**e2e**
- `playwright.config.ts:27-29`: roda no **build de produção** (`vite preview`, porta 4317). Ali `VITE_FEATURE_FLAGS` é ignorada (`featureFlags.ts:47-49`). **Tela atrás de `premium`/`ads` desligadas é inalcançável no e2e.** Ligar a flag em `FEATURE_FLAGS` obriga a atualizar `tests/featureFlags.test.ts:11-12`. `reuseExistingServer` fora do CI pode servir build velho.
- Formatos: `TELAS` (`apoio.ts:10-15`): 390×844, 844×390, 1180×820 (toque) e 1366×768 (sem toque); laço em `telas.spec.ts:26-33`.
- Montar estado:
  - `abrirSave(page, SAVES.x)` (:84) importa pelo `input[type=file]`; saves em `SAVES` (:20-62).
  - `gravarNoAparelho(page, slot, arquivo)` (:96) grava no IndexedDB `apex-motorsport-dynasty`/`saves`.
  - Fingir o aplicativo: `page.addInitScript(() => Object.assign(window, { CapacitorCustomPlatform: { name: 'android', plugins: {} } }))` (`telas.spec.ts:648-650`).
  - Preferências do aparelho: `localStorage['apex.<chave>']` por `addInitScript`.
- `irPara(page, nome)` (:123) acha o link no trilho ou dentro do diálogo "Mais telas".
- `conferirTela(page, tela, formato)` (:635-692): print `fullPage` em `test-results/telas/<formato>/<tela>.png`. Falha por:
  - imagem × texto com mais de 3 px (`sobreposicoes` :294; ignora o que está em `fixed`/`sticky` ou sob `data-overlay-ok`);
  - `scrollWidth > innerWidth`;
  - **44 px** (`alvosPequenos` :376): `button, a[href], input, select, textarea, [role="tab"], summary` visíveis com lado menor que 43,5 px; checkbox e radio medidos pelo `label`; ignora `.sr-only`, `[inert]`, `type=file|hidden`; só nos formatos de toque;
  - **8 px** (`alvosColados` :442): vizinhos a menos de 7,5 px, lado a lado ou empilhados. Isentos: os que têm o mesmo ancestral mais próximo entre `[role=tablist|group|radiogroup|toolbar], nav, ul, ol, table`; fixo × não fixo não se comparam;
  - contraste (`contraste.ts`): texto 4,5 (3 se 24 px ou mais, ou 18,66 px em negrito 700), ícones `svg` de até 48 px 3:1, contornos de controles 3:1, **desativados inclusive**. O fundo é calculado pela cadeia de ancestrais no DOM, não pelo empilhamento visual. Sob `data-overlay-ok` assume fundo claro `[232,232,232]` (:54,125);
  - número sem `tabular-nums` (:398), fonte condensada abaixo de 16 px × escala (:417), escape literal (:616);
  - `escondidoNoRodape` (:492): todo `fixed` colado ao pé, com mais de 30% da largura e **fora de `[role="dialog"]`/`[data-transient]`**, conta como barra; texto não fixo atrás dele falha.
- `e2e/movimento.spec.ts`: nenhuma transição acima de 300 ms em nenhum elemento (:89); nenhuma animação infinita com período abaixo de 334 ms (:151); com menos movimento, nada de `translate/transform/width/height…` (:249+).
- Prints do PR: `e2e/prints-fase-7.spec.ts` — `test.skip(!process.env.PRINTS)` (:18), `PASTA='docs/fase-7/prints'` (:16), `fotografar` tira o viewport sem `fullPage` (:21), formatos deitado (sem prefixo) e em pé (`em-pe-`), nomes `NN-descricao.png`. Comando: `PRINTS=1 npx playwright test e2e/prints-fase-7.spec.ts --trace off`. Os 20 PNG estão versionados. A Fase 8 não tem spec de prints (`docs/fase-8` só tem `verificacao-manual.md`).

## 4. Roteiros

**Tela "Loja"**
1. Kit: `PriceTag`, cartão de item (cadeado + preço + botão), `Dialog`; seção de cada um no catálogo.
2. `src/ui/screens/StoreScreen.tsx` com `StoreContent` + `StoreScreen` + `MenuStoreScreen`, no molde de `AchievementsScreen.tsx:59-113` (o `<main>` com `--safe-*` e o link "Menu principal" de `min-h-11`).
3. Rotas em `App.tsx`: `/menu/loja` (junto de :73-74) e `/loja` dentro de `<Route element={<CareerLayout />}>` (:85-105).
4. Navegação: item em `NAV` (`CareerLayout.tsx:54-71`), ícone Lucide; cai em "Mais" sozinho. Botão no menu inicial (`MainMenuScreen.tsx:139-148`, grade `grid-cols-2`: com três botões, reveja em 390 px).
5. Sem barra do pé: a loja não faz a carreira avançar (`ScreenAction` é só para isso).
6. e2e: `['Loja', 'loja', [abas]]` na lista de `telas.spec.ts:337-349`, mais um teste próprio com o menu (molde :664-690) e os estados (comprado, bloqueado pelo PIN, limite de 3 pacotes), semeados por fixture v13 e/ou `addInitScript`.
7. Preço: texto da loja, sem `formatMoney`. Compra concluída: `feedback('purchase')`.

**Tela "Modos de jogo"**: igual (rota `/menu/modos` e, se couber, `/modos`). Use `ChoiceCard`/`Card` + `Chip`; ranking em `TableWrap` com `th`/`td` e `YouMark` na linha do jogador (cor nunca sozinha), posições com `PositionBadge`. Linhas de ranking clicáveis precisam de 44 px, ou ficam só leitura como a `Tower`.

**Bloco "Controle dos responsáveis" em Ajustes**: novo `<Card title="Controle dos responsáveis">` na grade de `SettingsPanel` (`SettingsScreen.tsx:23`); aparece em `/settings` e `/ajustes`, já cobertos por `ajustes` (:346), `ajustes-menu` (:54), `texto-grande-ajustes` (:773, escala 1,3) e `daltonico-ajustes` (:830). `Switch` para os bloqueios, `Button` para definir ou trocar o PIN, abrindo o `Dialog` com `PinField`. Estado fora de `Settings` (ver :290-304).

**PinField / teclado**: teclas `button` de pelo menos `min-h-11 min-w-11`, com `gap-2` ou dentro de `role="group"`; dígitos mascarados com texto alternativo; erro em texto + ícone, não só âmbar.

**Diálogo de anúncio de teste em tela cheia**: `createPortal(…, document.body)` (como `MomentBar.tsx:261`), `role="dialog" aria-modal="true" aria-label`, `fixed inset-0 z-[60]`, **fundo opaco** (`bg-ink-950`), margens `--safe-*`, resto da página `inert`. Entrada só por opacidade, `usePresence`, até 300 ms. Contagem regressiva em texto com dígitos (ou `ProgressBar` com `label`), sem animação infinita rápida. "Fechar"/"Pular" de 44 px, `disabled` nativo enquanto não puder (nunca `disabled:opacity-*`). Escape fecha quando permitido e o foco volta. Sem `data-overlay-ok`. Print: `conferirTela(page, 'anuncio-de-teste', formato.nome)` com o diálogo aberto.

**Prints**: `e2e/prints-fase-9.spec.ts`, cópia do da Fase 7 com `PASTA='docs/fase-9/prints'`.

## 5. Armadilhas fora dos testes de interface

- `tests/determinism.test.ts:339-340`: a palavra `crypto` (e `getRandomValues`, `randomUUID`) é proibida em todo `src` e `sim`, fora de `src/engine/rng.ts`. Um hash de PIN com `crypto.subtle` em `src/ui` ou `src/platform` falha. `Math.random` é proibido em todo lugar (:335). Relógio (`Date.now`) é proibido em `src/engine|data|domain|config|persistence` e `sim`, mas permitido em `ui`, `store` e `platform` (:278,348-352).
- `tests/offline.test.ts`: `fetch(`, `XMLHttpRequest`, `new WebSocket` e `src=`/`href=` remotos são proibidos em todo `src` (exceto `crashReporting.ts`); `@capacitor/*` só em `src/platform`. SDK de anúncios e de compras: só atrás de `src/platform`.
- O motor não lê flags (`determinism.test.ts:354`).

## 6. Não confirmado

- Não rodei testes: a contagem 106 do passo 3 veio de um grep com o mesmo regex.
- Como a medida de contorno do `contraste.ts` trata um botão habilitado com `shadow-frame` (ink-700), caso do seletor de capacete. Por segurança, controles novos com `shadow-ring` (ink-500).
- Se nomes de lojas ("App Store", "Google Play") em texto **visível ao jogador** respeitam a regra 7: hoje só aparecem em comentários; nenhum teste decide; é decisão do dono.
- `tokens.css:141,177` e `index.css:152` citam `src/ui/a11y`, que não existe; a lógica está em `src/ui/settings/settings.ts`.
- Onde o progresso do aparelho (`progresso-do-aparelho`, `progress.ts:19`) fica no navegador, para semear compras no e2e.
- Não li `RaceBroadcast.tsx`/`RaceCanvas.tsx` (limitar o redesenho da transmissão é de outra área).