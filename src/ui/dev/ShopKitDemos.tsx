/**
 * Demonstrações das peças da loja no catálogo (`#/dev/catalogo`): o diálogo, o teclado de PIN, a
 * etiqueta de preço, o cartão de produto, a tarja do modo de teste e o piloto desenhado. Só existem
 * no servidor de desenvolvimento, como o catálogo.
 *
 * Os preços daqui são exemplos escritos à mão: no jogo, o texto do preço vem da loja.
 */
import { type ReactNode, useEffect, useState } from 'react';
import { GUARDIAN_RULES } from '@/config/store';
import { HELMET_DESIGNS } from '@/data/cosmetics';
import { type CelebrationShopItem, type PaintedShopItem, SHOP_COLLECTIONS, SHOP_ITEMS, shopItem } from '@/data/shop';
import { counted } from '@/domain/text';
import { lockSeconds } from '@/persistence/guardian';
import { lockedText } from '@/ui/guardian/guardianText';
import {
  Button,
  CelebrationPreview,
  Dialog,
  type FigurePaint,
  helmetPaint,
  LiveryPreview,
  PilotFigure,
  PinPad,
  PriceTag,
  SandboxBanner,
  ShopCard,
} from '@/ui/kit';

const painted = (kind: PaintedShopItem['kind']): PaintedShopItem[] => SHOP_ITEMS.filter((item): item is PaintedShopItem => item.kind === kind);
const HELMETS = painted('helmet');
const SUITS = painted('suit');
const LIVERIES = painted('livery');
const CELEBRATIONS = SHOP_ITEMS.filter((item): item is CelebrationShopItem => item.kind === 'celebration');

/** A pintura de um item de capacete, macacão ou pintura; null se o id não for de um deles. */
function paintOf(id: string): PaintedShopItem['design'] | null {
  const item = shopItem(id);
  return item && (item.kind === 'helmet' || item.kind === 'suit' || item.kind === 'livery') ? item.design : null;
}

/** O PIN de exemplo do catálogo. */
const DEMO_PIN = '2468';
/** Segundos até o anúncio de exemplo poder ser fechado. */
const DEMO_AD_SECONDS = 3;

type DemoDialog = 'purchase' | 'question' | 'pin' | 'ad';

function PinDialog({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked?: () => void }) {
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(0);
  const left = GUARDIAN_RULES.MAX_ATTEMPTS - wrong;
  const reset = () => {
    setPin('');
    setWrong(0);
  };
  const close = () => {
    reset();
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} kicker="Responsáveis" title="PIN dos responsáveis" size="md" actions={<Button onClick={close}>Cancelar</Button>}>
      <PinPad
        autoFocus
        value={pin}
        onChange={setPin}
        length={GUARDIAN_RULES.PIN_LENGTH}
        label="Digite o PIN para liberar a compra"
        hint={`No catálogo, o PIN é ${DEMO_PIN}.`}
        error={wrong > 0 && left > 0 ? `PIN incorreto. ${counted(left, 'tentativa restante', 'tentativas restantes')}.` : undefined}
        locked={left <= 0 ? lockedText(lockSeconds(0)) : undefined}
        onComplete={(typed) => {
          if (typed === DEMO_PIN) {
            reset();
            (onUnlocked ?? onClose)();
          } else {
            setPin('');
            setWrong((n) => n + 1);
          }
        }}
      />
    </Dialog>
  );
}

function AdDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [left, setLeft] = useState(DEMO_AD_SECONDS);
  useEffect(() => {
    if (!open) return;
    setLeft(DEMO_AD_SECONDS);
    const timer = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [open]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullscreen
      closable={left === 0}
      kicker="Anúncio"
      title="Anúncio de teste"
      actions={<Button onClick={onClose}>Denunciar anúncio</Button>}
    >
      <div className="m-auto flex max-w-md flex-col items-center gap-4 text-center">
        <SandboxBanner detail="Nenhum anúncio de verdade aparece nesta versão." />
        <p className="text-sm leading-snug text-ink-200">Aqui entraria o anúncio. O botão de fechar fica sempre à vista, no alto, à direita.</p>
        <p role="status" className="text-sm font-semibold text-ink-100">
          {left > 0 ? `Recompensa em ${counted(left, 'segundo', 'segundos')}` : 'Recompensa liberada'}
        </p>
      </div>
    </Dialog>
  );
}

export function DialogDemo() {
  const [open, setOpen] = useState<DemoDialog | null>(null);
  // O PIN aberto por cima da confirmação de compra: dois diálogos, um sobre o outro.
  const [pinOver, setPinOver] = useState(false);
  const close = () => setOpen(null);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen('purchase')}>Confirmar uma compra</Button>
        <Button onClick={() => setOpen('question')}>Pergunta sem toque fora</Button>
        <Button onClick={() => setOpen('pin')}>PIN dos responsáveis</Button>
        <Button onClick={() => setOpen('ad')}>Anúncio de teste (tela cheia)</Button>
      </div>
      <Dialog
        open={open === 'purchase'}
        onClose={close}
        kicker="Confirmar a compra"
        title="Capacete Maré"
        actions={
          <>
            <Button onClick={close}>Agora não</Button>
            <Button onClick={() => setPinOver(true)}>Comprar</Button>
          </>
        }
      >
        <div className="space-y-4">
          <SandboxBanner />
          <div className="flex items-center gap-4">
            <PilotFigure helmet={paintOf('capacete-mare')} suit={null} size={72} label="Piloto com o Capacete Maré" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm leading-snug text-ink-200">Entrega o Capacete Maré, para usar em todas as carreiras deste aparelho.</p>
              <PriceTag price={'R$ 4,90'} reference />
            </div>
          </div>
          <p className="text-xs leading-snug text-ink-300">
            A compra é feita pela conta da loja do aparelho. Dá para desistir em até 7 dias, pedindo o reembolso à loja.
          </p>
        </div>
      </Dialog>
      <Dialog
        open={open === 'question'}
        onClose={close}
        dismissable={false}
        size="sm"
        title="Anúncios no jogo"
        actions={
          <>
            <Button onClick={close}>Recusar</Button>
            <Button onClick={close}>Aceitar</Button>
          </>
        }
      >
        <p className="text-sm leading-snug text-ink-200">
          Os anúncios do jogo não são personalizados e não usam os seus dados. Recusar não tira nada do jogo, e dá para mudar de ideia em Ajustes.
        </p>
      </Dialog>
      <PinDialog open={open === 'pin'} onClose={close} />
      <PinDialog
        open={pinOver}
        onClose={() => setPinOver(false)}
        onUnlocked={() => {
          setPinOver(false);
          close();
        }}
      />
      <AdDialog open={open === 'ad'} onClose={close} />
    </>
  );
}

export function PinPadDemo() {
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <PinPad
        value={pin}
        onChange={(next) => {
          setPin(next);
          setMessage(null);
        }}
        length={GUARDIAN_RULES.PIN_LENGTH}
        label="Crie um PIN de 4 dígitos"
        hint="Toque nas teclas ou use o teclado."
        error={message ?? undefined}
        onComplete={() => {
          setPin('');
          setMessage('Exemplo de erro: PIN incorreto. 4 tentativas restantes.');
        }}
      />
      <PinPad
        value=""
        onChange={() => undefined}
        length={GUARDIAN_RULES.PIN_LENGTH}
        label="Digite o PIN dos responsáveis"
        locked={lockedText(lockSeconds(0))}
      />
    </div>
  );
}

export function PriceTagDemo() {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <PriceTag price={'R$ 4,90'} />
      <PriceTag price={'R$ 24,90'} size="lg" />
      <PriceTag price={'R$ 12,90'} reference />
      <PriceTag price={null} />
    </div>
  );
}

export function ShopCardDemo() {
  const [equipped, setEquipped] = useState(true);
  const collection = SHOP_COLLECTIONS[1];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ShopCard
        preview={<PilotFigure helmet={paintOf('capacete-mare')} suit={null} size={56} />}
        kind="Capacete"
        name="Capacete Maré"
        description="Metade verde-mar, metade branca, com um fio azul-escuro."
        includes={['Capacete Maré, para todas as carreiras deste aparelho']}
        price={'R$ 4,90'}
        priceReference
        state="available"
        action={{ label: 'Comprar', onClick: () => undefined }}
      />
      <ShopCard
        preview={<PilotFigure helmet={null} suit={paintOf('macacao-brasa')} size={56} />}
        kind="Macacão"
        name="Macacão Brasa"
        description="Grafite com chamas laranja."
        includes={['Macacão Brasa, para todas as carreiras deste aparelho']}
        price={'R$ 4,90'}
        state="owned"
        action={{ label: 'Usar', onClick: () => undefined }}
      />
      <ShopCard
        preview={<LiveryPreview vehicle="car" livery={paintOf('pintura-boreal')} size={60} />}
        kind="Pintura"
        name="Pintura Boreal"
        description="Violeta escuro com uma faixa verde-clara de ponta a ponta."
        includes={['Pintura Boreal no kart e no carro']}
        price={'R$ 6,90'}
        state={equipped ? 'equipped' : 'owned'}
        action={{ label: equipped ? 'Voltar ao padrão' : 'Usar', onClick: () => setEquipped((value) => !value) }}
      />
      <ShopCard
        preview={<PilotFigure helmet={paintOf('capacete-brasa')} suit={paintOf('macacao-brasa')} size={56} />}
        kind="Coleção"
        name={collection?.name ?? 'Coleção'}
        description={collection?.description}
        includes={(collection?.items ?? []).map((id) => shopItem(id)?.name ?? id)}
        price={'R$ 12,90'}
        priceReference
        state="blocked"
        action={{ label: 'Comprar', onClick: () => undefined, disabled: true }}
        secondaryAction={{ label: 'Ver os itens', onClick: () => undefined }}
      />
    </div>
  );
}

function Sample({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      {children}
      <figcaption className="text-center text-2xs text-ink-300">{caption}</figcaption>
    </figure>
  );
}

export function FigureDemo() {
  const achievementHelmets = HELMET_DESIGNS.map((design) => ({ design, paint: helmetPaint(design) })).filter(
    (entry): entry is { design: (typeof HELMET_DESIGNS)[number]; paint: FigurePaint } => entry.paint !== null,
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <Sample caption="Padrão, 160 px">
          <PilotFigure helmet={null} suit={null} size={160} label="Piloto com o visual padrão" />
        </Sample>
        {HELMETS.map((helmet) => {
          const suit = SUITS.find((item) => item.design === helmet.design) ?? null;
          return (
            <Sample key={helmet.id} caption={helmet.name.replace('Capacete ', '')}>
              <PilotFigure helmet={helmet.design} suit={suit?.design ?? null} size={160} label={`Piloto com o ${helmet.name}`} />
            </Sample>
          );
        })}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Sample caption="48 px">
          <PilotFigure helmet={null} suit={null} size={48} />
        </Sample>
        {HELMETS.map((helmet) => (
          <PilotFigure key={helmet.id} helmet={helmet.design} suit={SUITS.find((item) => item.design === helmet.design)?.design ?? null} size={48} />
        ))}
        {achievementHelmets.map(({ design, paint }) => (
          <Sample key={design.id} caption={design.name.replace('Capacete ', '')}>
            <PilotFigure helmet={paint} suit={null} size={72} label={`Piloto com o ${design.name}`} />
          </Sample>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Sample caption="Carro padrão">
          <LiveryPreview vehicle="car" livery={null} size={160} label="Carro com a pintura padrão" />
        </Sample>
        {LIVERIES.map((livery) => (
          <Sample key={livery.id} caption={livery.name.replace('Pintura ', '')}>
            <LiveryPreview
              vehicle="car"
              livery={livery.design}
              helmet={paintOf(livery.id.replace('pintura', 'capacete'))}
              size={160}
              label={`Carro com a ${livery.name}`}
            />
          </Sample>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Sample caption="Kart padrão">
          <LiveryPreview vehicle="kart" livery={null} size={160} label="Kart com a pintura padrão" />
        </Sample>
        {LIVERIES.map((livery) => (
          <Sample key={livery.id} caption={livery.name.replace('Pintura ', '')}>
            <LiveryPreview
              vehicle="kart"
              livery={livery.design}
              helmet={paintOf(livery.id.replace('pintura', 'capacete'))}
              size={160}
              label={`Kart com a ${livery.name}`}
            />
          </Sample>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Sample caption="48 px">
          <LiveryPreview vehicle="car" livery={null} size={48} />
        </Sample>
        {LIVERIES.map((livery) => (
          <LiveryPreview key={livery.id} vehicle="car" livery={livery.design} size={48} />
        ))}
        {LIVERIES.map((livery) => (
          <LiveryPreview key={livery.id} vehicle="kart" livery={livery.design} size={48} />
        ))}
        {CELEBRATIONS.map((item) => (
          <Sample key={item.id} caption={item.name}>
            <CelebrationPreview celebration={item.design} size={48} label={item.name} />
          </Sample>
        ))}
      </div>
    </div>
  );
}
