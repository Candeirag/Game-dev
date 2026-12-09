/**
 * A Loja (Fase 9), em `/loja` (dentro da carreira) e `/menu/loja` (no menu inicial, sem carreira).
 * Três abas, na URL (`?tab=`): Dinastia (o premium, com a flag `premium`), Visual e Investimento (com
 * a flag `shop`). Sem nenhuma das duas, a rota nem existe (`shopRouteEnabled`).
 *
 * O jogador vê tudo antes de comprar: o que cada compra entrega, linha por linha, e o preço, na
 * etiqueta "Preço". O dinheiro do jogo de um pacote aparece numa linha própria, "Dinheiro do jogo
 * nesta carreira", nunca na mesma frase do preço. Nada de contagem regressiva, selo de oferta, preço
 * riscado ou frase de urgência; todo botão de comprar é do mesmo tipo dos outros.
 *
 * O pacote de dinheiro fica quieto aqui: nenhuma outra tela fala dele nem traz para cá
 * (`tests/shopScreen.test.ts` confere).
 */
import { ArrowLeft, Coins, Crown, Minus, Plus } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { isSandboxStore, PREMIUM_PRODUCT_ID, type ProductId } from '@/config/store';
import { helmetDesign } from '@/data/cosmetics';
import {
  CASH_PACK_INFO,
  type NumberShopItem,
  PREMIUM_INFO,
  SHOP_COLLECTIONS,
  SHOP_ITEMS,
  type ShopCollection,
  type ShopItem,
  type ShopNumberRange,
  shopItem,
} from '@/data/shop';
import type { CashPackId } from '@/domain/schemas';
import { joinList } from '@/domain/text';
import { useGameStore } from '@/store/gameStore';
import {
  cashPackOffers,
  type PurchaseCheck,
  useOwnedItems,
  useOwnedProducts,
  usePendingCashCredits,
  usePlayerLook,
  usePurchaseCheck,
  useShopStore,
} from '@/store/shopStore';
import {
  Button,
  Card,
  CelebrationPreview,
  LiveryPreview,
  NumberPlate,
  PageHeader,
  PilotFigure,
  SandboxBanner,
  ShopCard,
  type ShopCardAction,
  type ShopCardState,
  Tabs,
} from '@/ui/kit';
import { formatDateTime, formatMoney, formatMoneyFull } from '../format';
import { lookHelmetPaint } from '../shop/playerLook';
import { type PurchaseRequest, usePurchaseFlow } from '../shop/PurchaseFlow';
import { type ShopTab, shopTabs } from '../shop/shopAccess';
import {
  BUY,
  CASH_LIMITS,
  cashPackLine,
  cashPacksLeft,
  CREDIT_VALUE_NOTE,
  itemDelivers,
  KIND_LABELS,
  NO_CAREER_TEXTS,
  pendingCreditLine,
  pendingCreditValue,
  productDelivers,
  RESTORE_TEXTS,
  RESULT_TEXTS,
  VISUAL_SECTIONS,
} from '../shop/shopTexts';

type Start = (request: PurchaseRequest) => void;

function usePrice(productId: ProductId): string | null {
  return useShopStore((s) => s.products[productId]?.price ?? null);
}

/** O estado do cartão, em palavra e ícone (o kit escolhe): em uso, comprado, bloqueado ou à venda. */
function cardState(owned: boolean, equipped: boolean, check: PurchaseCheck): ShopCardState {
  if (owned) return equipped ? 'equipped' : 'owned';
  return check.status === 'blocked' && check.reason === 'guardian-blocked' ? 'blocked' : 'available';
}

/** O botão de comprar: parado quando a compra não pode seguir (o motivo vai na nota do cartão). */
function buyAction(check: PurchaseCheck, onClick: () => void): ShopCardAction {
  return { label: BUY, onClick, disabled: check.status === 'blocked' };
}

/** Por que a compra não pode seguir, quando não é o bloqueio dos responsáveis (que o cartão já diz). */
function blockedNote(check: PurchaseCheck): string | null {
  if (check.status !== 'blocked' || check.reason === 'guardian-blocked' || check.reason === 'busy' || check.reason === 'owned') return null;
  return check.message;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl font-semibold uppercase tracking-wide text-ink-100">{title}</h2>
      {children}
    </section>
  );
}

const GRID = 'grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3';

/* ---------------- Restaurar compras ---------------- */

function RestoreCard() {
  const restore = useShopStore((s) => s.restore);
  const restoring = useShopStore((s) => s.busy?.kind === 'restore');
  const busy = useShopStore((s) => s.busy !== null);
  const [message, setMessage] = useState<string | null>(null);
  const run = async () => {
    setMessage(null);
    const result = await restore();
    setMessage(result.status === 'restored' ? RESTORE_TEXTS.done(result.products.length) : result.message);
  };
  return (
    <Card title={RESTORE_TEXTS.title} bodyClassName="flex flex-col gap-4 p-4">
      <p className="text-xs leading-snug text-ink-300">{RESTORE_TEXTS.body}</p>
      <Button onClick={() => void run()} disabled={busy} className="self-start">
        {restoring ? RESTORE_TEXTS.busy : RESTORE_TEXTS.button}
      </Button>
      <p role="status" className="text-sm font-semibold leading-snug text-ink-100 empty:hidden">
        {message}
      </p>
    </Card>
  );
}

/* ---------------- Dinastia ---------------- */

function DynastyTab({ start }: { start: Start }) {
  const owned = useOwnedProducts().includes(PREMIUM_PRODUCT_ID);
  const check = usePurchaseCheck(PREMIUM_PRODUCT_ID);
  const price = usePrice(PREMIUM_PRODUCT_ID);
  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ShopCard
        preview={<Crown size={32} strokeWidth={2} aria-hidden className="text-ink-200" />}
        kind={KIND_LABELS.premium}
        name={PREMIUM_INFO.name}
        description={PREMIUM_INFO.description}
        includes={PREMIUM_INFO.includes}
        includesLabel="O que libera"
        price={price}
        priceReference={isSandboxStore()}
        state={cardState(owned, false, check)}
        note={owned ? RESULT_TEXTS.premium : blockedNote(check)}
        action={owned ? undefined : buyAction(check, () => start({ productId: PREMIUM_PRODUCT_ID }))}
      />
      <RestoreCard />
    </div>
  );
}

/* ---------------- Visual ---------------- */

function useLoadout() {
  return useShopStore((s) => s.entitlements.loadout);
}

/** O visual em uso: o piloto, o kart e o carro, e a lista do que está equipado. */
function LookSummary() {
  const look = usePlayerLook();
  const helmet = lookHelmetPaint(look);
  const rows: [string, string][] = [
    ['Capacete', look.helmet.source === 'shop' ? look.helmet.item.name : `${helmetDesign(look.helmet.cosmetic).name} (das conquistas)`],
    ['Macacão', look.suit?.name ?? 'O padrão'],
    ['Pintura do kart', look.kartLivery?.name ?? 'A da equipe'],
    ['Pintura do carro', look.carLivery?.name ?? 'A da equipe'],
    ['Número do carro', look.number !== null ? String(look.number) : 'O que o campeonato dá'],
    ['Comemoração', look.celebration?.name ?? 'A padrão'],
  ];
  return (
    <Card title="Seu visual" bodyClassName="flex flex-wrap items-center gap-4 p-4">
      <PilotFigure helmet={helmet} suit={look.suit?.design ?? null} size={96} label="Seu piloto, com o capacete e o macacão em uso" />
      <div className="flex flex-col gap-2">
        <LiveryPreview vehicle="kart" livery={look.kartLivery?.design ?? null} helmet={helmet} size={112} label="Seu kart, com a pintura em uso" />
        <LiveryPreview vehicle="car" livery={look.carLivery?.design ?? null} helmet={helmet} size={112} label="Seu carro, com a pintura em uso" />
      </div>
      <dl className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs leading-snug" data-testid="visual-em-uso">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold text-ink-300">{label}</dt>
            <dd className="min-w-0 text-ink-100">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** A prévia de um item: o piloto com o capacete ou o macacão, o carro pintado, a comemoração. */
function ItemPreview({ item }: { item: ShopItem }) {
  const look = usePlayerLook();
  switch (item.kind) {
    case 'helmet':
      return <PilotFigure helmet={item.design} suit={look.suit?.design ?? null} size={56} />;
    case 'suit':
      return <PilotFigure helmet={lookHelmetPaint(look)} suit={item.design} size={56} />;
    case 'livery':
      return <LiveryPreview vehicle="car" livery={item.design} helmet={lookHelmetPaint(look)} size={60} />;
    case 'celebration':
      return <CelebrationPreview celebration={item.design} size={48} />;
    case 'number':
      return <NumberPlate number={look.number ?? item.design.min} color={undefined} />;
  }
}

/** Está em uso? A pintura conta em uso quando está no kart ou no carro. */
function isEquipped(item: ShopItem, loadout: ReturnType<typeof useLoadout>): boolean {
  switch (item.kind) {
    case 'helmet':
      return loadout.helmet === item.id;
    case 'suit':
      return loadout.suit === item.id;
    case 'livery':
      return loadout.kartLivery === item.id || loadout.carLivery === item.id;
    case 'celebration':
      return loadout.celebration === item.id;
    case 'number':
      return loadout.number !== null;
  }
}

function ItemCard({ item, start }: { item: Exclude<ShopItem, NumberShopItem>; start: Start }) {
  const owned = useOwnedItems().includes(item.id);
  const loadout = useLoadout();
  const equip = useShopStore((s) => s.equip);
  const check = usePurchaseCheck(item.id);
  const price = usePrice(item.id);
  const equipped = isEquipped(item, loadout);

  // O tipo numa variável própria: assim o TypeScript sabe, no último ramo, que não é a pintura.
  const kind = item.kind;
  let action: ShopCardAction | undefined;
  let secondaryAction: ShopCardAction | undefined;
  if (!owned) {
    action = buyAction(check, () => start({ productId: item.id }));
  } else if (kind === 'livery') {
    const onKart = loadout.kartLivery === item.id;
    const onCar = loadout.carLivery === item.id;
    secondaryAction = {
      label: onKart ? 'Tirar do kart' : 'Usar no kart',
      onClick: () => equip({ slot: 'kartLivery', item: onKart ? null : item.id }),
    };
    action = {
      label: onCar ? 'Tirar do carro' : 'Usar no carro',
      onClick: () => equip({ slot: 'carLivery', item: onCar ? null : item.id }),
    };
  } else {
    action = { label: equipped ? 'Tirar' : 'Usar', onClick: () => equip({ slot: kind, item: equipped ? null : item.id }) };
  }

  return (
    <ShopCard
      preview={<ItemPreview item={item} />}
      kind={KIND_LABELS[item.kind]}
      name={item.name}
      description={item.description}
      includes={[itemDelivers(item)]}
      price={price}
      priceReference={isSandboxStore()}
      state={cardState(owned, equipped, check)}
      note={owned ? null : blockedNote(check)}
      action={action}
      secondaryAction={secondaryAction}
    />
  );
}

/** A escolha do número, depois de comprado o "Número à escolha": menos, o número, mais e "Usar". */
function NumberChooser({ range, current, onUse }: { range: ShopNumberRange; current: number | null; onUse: (value: number) => void }) {
  const inputId = useId();
  const [text, setText] = useState(String(current ?? range.min));
  const parsed = Number(text);
  const valid = text.trim() !== '' && Number.isInteger(parsed) && parsed >= range.min && parsed <= range.max;
  const step = (delta: number) => {
    const base = valid ? parsed : (current ?? range.min);
    setText(String(Math.min(range.max, Math.max(range.min, base + delta))));
  };
  return (
    <div className="chamfer bg-ink-900 p-4 shadow-frame">
      <label htmlFor={inputId} className="text-2xs font-semibold uppercase tracking-wider text-ink-300">
        Escolha o número, de {range.min} a {range.max}
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button aria-label="Diminuir o número" onClick={() => step(-1)} disabled={valid && parsed <= range.min}>
          <Minus size={18} strokeWidth={2.5} aria-hidden />
        </Button>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={range.min}
          max={range.max}
          step={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-invalid={!valid}
          className="h-11 w-20 border border-ink-500 bg-ink-850 px-2 text-center font-display text-xl font-semibold text-ink-100"
        />
        <Button aria-label="Aumentar o número" onClick={() => step(1)} disabled={valid && parsed >= range.max}>
          <Plus size={18} strokeWidth={2.5} aria-hidden />
        </Button>
        <Button onClick={() => valid && onUse(parsed)} disabled={!valid || parsed === current}>
          {valid ? `Usar o ${parsed}` : 'Usar'}
        </Button>
      </div>
      {!valid && (
        <p className="mt-2 text-xs text-gold-400">
          O número vai de {range.min} a {range.max}.
        </p>
      )}
    </div>
  );
}

function NumberCard({ item, start }: { item: NumberShopItem; start: Start }) {
  const owned = useOwnedItems().includes(item.id);
  const loadout = useLoadout();
  const equip = useShopStore((s) => s.equip);
  const check = usePurchaseCheck(item.id);
  const price = usePrice(item.id);
  const equipped = loadout.number !== null;
  return (
    <div className="flex flex-col gap-2">
      <ShopCard
        className="flex-1"
        preview={<ItemPreview item={item} />}
        kind={KIND_LABELS.number}
        name={item.name}
        description={item.description}
        includes={[itemDelivers(item)]}
        price={price}
        priceReference={isSandboxStore()}
        state={cardState(owned, equipped, check)}
        note={owned ? (equipped ? `Em uso: o número ${loadout.number}.` : 'Escolha o número abaixo.') : blockedNote(check)}
        action={
          !owned
            ? buyAction(check, () => start({ productId: item.id }))
            : equipped
              ? { label: 'Voltar ao número do campeonato', onClick: () => equip({ slot: 'number', number: null }) }
              : undefined
        }
      />
      {owned && <NumberChooser range={item.design} current={loadout.number} onUse={(number) => equip({ slot: 'number', number })} />}
    </div>
  );
}

function CollectionCard({ collection, start }: { collection: ShopCollection; start: Start }) {
  const ownedItems = useOwnedItems();
  const ownedProduct = useOwnedProducts().includes(collection.id);
  const loadout = useLoadout();
  const equip = useShopStore((s) => s.equip);
  const check = usePurchaseCheck(collection.id);
  const price = usePrice(collection.id);
  const items = collection.items.flatMap((id) => shopItem(id) ?? []);
  const owned = ownedProduct || collection.items.every((id) => ownedItems.includes(id));
  const equipped =
    owned && items.every((item) => (item.kind === 'livery' ? loadout.kartLivery === item.id && loadout.carLivery === item.id : isEquipped(item, loadout)));
  const helmet = items.find((item) => item.kind === 'helmet');
  const suit = items.find((item) => item.kind === 'suit');
  const alreadyOwned = items.filter((item) => ownedItems.includes(item.id)).map((item) => item.name);

  const wearCollection = (on: boolean) => {
    for (const item of items) {
      if (item.kind === 'helmet' || item.kind === 'suit' || item.kind === 'celebration') equip({ slot: item.kind, item: on ? item.id : null });
      if (item.kind === 'livery') {
        equip({ slot: 'kartLivery', item: on ? item.id : null });
        equip({ slot: 'carLivery', item: on ? item.id : null });
      }
    }
  };

  const note = owned
    ? null
    : (blockedNote(check) ?? (alreadyOwned.length > 0 ? `Você já tem ${joinList(alreadyOwned)}. A coleção entrega a lista inteira.` : null));

  return (
    <ShopCard
      preview={
        <PilotFigure helmet={helmet && helmet.kind === 'helmet' ? helmet.design : null} suit={suit && suit.kind === 'suit' ? suit.design : null} size={56} />
      }
      kind={KIND_LABELS.collection}
      name={collection.name}
      description={collection.description}
      includes={productDelivers(collection.id, null)}
      includesLabel="A coleção entrega exatamente"
      price={price}
      priceReference={isSandboxStore()}
      state={cardState(owned, equipped, check)}
      note={note}
      action={
        owned
          ? { label: equipped ? 'Tirar a coleção' : 'Usar a coleção', onClick: () => wearCollection(!equipped) }
          : buyAction(check, () => start({ productId: collection.id }))
      }
    />
  );
}

function VisualTab({ start }: { start: Start }) {
  return (
    <div className="space-y-6">
      <LookSummary />
      {VISUAL_SECTIONS.map(({ kind, title }) => (
        <Section key={kind} title={title}>
          <div className={GRID}>
            {SHOP_ITEMS.filter((item) => item.kind === kind).map((item) =>
              item.kind === 'number' ? <NumberCard key={item.id} item={item} start={start} /> : <ItemCard key={item.id} item={item} start={start} />,
            )}
          </div>
        </Section>
      ))}
      <Section title="Coleções">
        <div className={GRID}>
          {SHOP_COLLECTIONS.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} start={start} />
          ))}
        </div>
      </Section>
      <RestoreCard />
    </div>
  );
}

/* ---------------- Investimento ---------------- */

function PackCard({ packId, amount, note, start }: { packId: CashPackId; amount: number | null; note: string | null; start: Start | null }) {
  const check = usePurchaseCheck(packId);
  const price = usePrice(packId);
  const info = CASH_PACK_INFO[packId];
  return (
    <ShopCard
      preview={<Coins size={32} strokeWidth={2} aria-hidden className="text-ink-200" />}
      kind={KIND_LABELS['cash-pack']}
      name={info.name}
      description={info.description}
      includes={amount === null ? [] : [cashPackLine(formatMoney(amount))]}
      price={price}
      priceReference={isSandboxStore()}
      state={cardState(false, false, check)}
      note={blockedNote(check) ?? note}
      action={start && amount !== null ? buyAction(check, () => start({ productId: packId, cashAmount: formatMoneyFull(amount) })) : undefined}
    />
  );
}

function PendingCredits({ inCareer }: { inCareer: boolean }) {
  const credits = usePendingCashCredits();
  const apply = useShopStore((s) => s.applyCashCredit);
  const career = useGameStore((s) => s.career);
  const busy = useShopStore((s) => s.busy !== null);
  const [message, setMessage] = useState<string | null>(null);
  if (credits.length === 0 && message === null) return null;
  const offers = inCareer && career ? cashPackOffers(career) : null;
  const canApply = offers !== null && career?.gameMode.kind === 'career' && offers.left > 0;
  // O crédito guarda o pacote, não o valor: quanto ele vale sai da carreira aberta, e aparece antes do toque.
  const amountOf = (packId: CashPackId): number | null => offers?.packs.find((pack) => pack.packId === packId)?.amount ?? null;

  const run = async (transactionId: string, packId: CashPackId) => {
    setMessage(null);
    const amount = amountOf(packId);
    const done = await apply(transactionId);
    setMessage(
      done && amount !== null ? RESULT_TEXTS.cashCredited(formatMoneyFull(amount)) : 'O crédito não pôde entrar nesta carreira. Ele continua guardado.',
    );
  };

  return (
    <Card title="Créditos guardados" bodyClassName="flex flex-col gap-2 p-4">
      <p className="text-xs leading-snug text-ink-300">
        {inCareer
          ? 'Pacotes comprados que ainda não entraram numa carreira. Não expiram.'
          : 'Pacotes comprados que ainda não entraram numa carreira. Não expiram: aplique com a carreira aberta.'}{' '}
        {CREDIT_VALUE_NOTE}
      </p>
      <ul className="space-y-2">
        {credits.map((credit) => {
          const amount = amountOf(credit.packId);
          return (
            <li key={credit.transactionId} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-sm text-ink-100">{pendingCreditLine(credit.packId, formatDateTime(credit.at))}</span>
                <span className="block text-xs leading-snug text-ink-200">
                  {pendingCreditValue(credit.packId, amount === null ? null : formatMoneyFull(amount))}
                </span>
              </span>
              {inCareer && (
                <Button onClick={() => void run(credit.transactionId, credit.packId)} disabled={!canApply || busy}>
                  Aplicar nesta carreira
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {inCareer && !canApply && credits.length > 0 && (
        <p className="text-xs leading-snug text-ink-300">{offers?.reason ?? 'Esta carreira não pode receber um pacote agora.'}</p>
      )}
      <p role="status" className="text-sm font-semibold leading-snug text-ink-100 empty:hidden">
        {message}
      </p>
    </Card>
  );
}

function LimitsCard() {
  return (
    <Card title="O que o dinheiro não faz" bodyClassName="p-4">
      <ul className="space-y-2" data-testid="limites-do-investimento">
        {CASH_LIMITS.map((line) => (
          <li key={line} className="text-xs leading-snug text-ink-200">
            {line}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function InvestmentTab({ start, menu }: { start: Start; menu: boolean }) {
  const loaded = useGameStore((s) => s.career);
  const career = menu ? null : loaded;
  const offers = career ? cashPackOffers(career) : null;
  return (
    <div className="space-y-4">
      {!career && (
        <Card title={NO_CAREER_TEXTS.title} bodyClassName="p-4">
          <p className="text-sm leading-snug text-ink-200">{NO_CAREER_TEXTS.body}</p>
        </Card>
      )}
      <div className={GRID}>
        {offers
          ? offers.packs.map(({ packId, amount }) => (
              <PackCard key={packId} packId={packId} amount={amount} note={offers.reason ?? cashPacksLeft(offers.left)} start={start} />
            ))
          : (Object.keys(CASH_PACK_INFO) as CashPackId[]).map((packId) => <PackCard key={packId} packId={packId} amount={null} note={null} start={null} />)}
      </div>
      <PendingCredits inCareer={career !== null} />
      <LimitsCard />
    </div>
  );
}

/* ---------------- A tela ---------------- */

function ShopContent({ menu }: { menu: boolean }) {
  const tabs = shopTabs();
  const first = tabs[0]?.value ?? 'visual';
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: ShopTab = tabs.find((option) => option.value === requested)?.value ?? first;
  const setTab = (next: ShopTab) => setParams(next === first ? {} : { tab: next }, { replace: true });
  const flow = usePurchaseFlow();
  return (
    <div className="space-y-4">
      <PageHeader title="Loja">{tabs.length > 1 && <Tabs value={tab} options={tabs} onChange={setTab} />}</PageHeader>
      {isSandboxStore() && <SandboxBanner />}
      {tab === 'dinastia' && <DynastyTab start={flow.start} />}
      {tab === 'visual' && <VisualTab start={flow.start} />}
      {tab === 'investimento' && <InvestmentTab start={flow.start} menu={menu} />}
      {flow.element}
    </div>
  );
}

/** A Loja dentro de uma carreira (na moldura do jogo; entra pelo "Mais"). */
export function ShopScreen() {
  return <ShopContent menu={false} />;
}

/** A Loja aberta pelo menu inicial, sem carreira carregada. Com uma carreira aberta, vale a da carreira. */
export function MenuShopScreen() {
  const hasCareer = useGameStore((s) => s.career !== null);
  const { search } = useLocation();
  if (hasCareer) return <Navigate to={`/loja${search}`} replace />;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <Link to="/" className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
        <ArrowLeft size={18} aria-hidden />
        Menu principal
      </Link>
      <ShopContent menu />
    </main>
  );
}
