/**
 * O caminho de uma compra (Fase 9): cartão → confirmação → PIN dos responsáveis (ou o convite para
 * criá-lo) → a loja de aplicativos (no build de teste, a folha simulada) → o resultado.
 *
 * Quem decide se a compra pode seguir é a store da loja (`purchaseCheck` e `buy`); aqui só se pergunta
 * e se mostra a resposta. A confirmação traz, perto do botão, o que a compra entrega, quem cobra e o
 * direito de desistir em 7 dias, com o que sai do jogo se o reembolso sair. Recusar tem o mesmo peso
 * de comprar: os dois botões são do mesmo tipo e do mesmo tamanho.
 */
import { CircleAlert, CircleCheck, Clock, Lock } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSandboxStore, type ProductId, PRODUCTS } from '@/config/store';
import { useGameStore } from '@/store/gameStore';
import { type BuyResult, purchaseCheck, useShopStore } from '@/store/shopStore';
import { feedback } from '@/ui/feedback/feedback';
import { secondsUntil } from '@/ui/guardian/guardianText';
import { LockCountdown } from '@/ui/guardian/LockCountdown';
import { Button, Dialog, PinPad, PriceTag } from '@/ui/kit';
import {
  BUY,
  CREDIT_VALUE_NOTE,
  DECLINE,
  PIN_TEXTS,
  PURCHASE_TERMS,
  productDelivers,
  productKind,
  productTitle,
  RESULT_TEXTS,
  refundEffect,
  SETUP_TEXTS,
  WAITING_STORE,
} from './shopTexts';

/** O que a tela passa ao começar uma compra. `cashAmount`: o valor do pacote nesta carreira, já escrito. */
export interface PurchaseRequest {
  productId: ProductId;
  cashAmount?: string | null;
}

type Tone = 'good' | 'attention' | 'neutral';

interface Outcome {
  title: string;
  lines: string[];
  tone: Tone;
}

type Step =
  | { kind: 'closed' }
  | { kind: 'confirm'; request: PurchaseRequest; working: boolean }
  | { kind: 'pin'; request: PurchaseRequest; working: boolean; error: string | null; lockedUntil: string | null }
  | { kind: 'setup'; request: PurchaseRequest }
  | { kind: 'result'; request: PurchaseRequest; outcome: Outcome };

/**
 * O que a resposta da loja vira na tela. null: a resposta pede outro passo (PIN, convite), não um
 * resultado. `productId` (o que se tentou comprar) serve ao pagamento em análise de um pacote: quando a
 * loja confirmar, ele vira crédito, e o valor sai da carreira em que o crédito entrar.
 */
export function purchaseOutcome(result: BuyResult, cashAmount: string | null, productId?: ProductId): Outcome | null {
  switch (result.status) {
    case 'purchased': {
      const { grant } = PRODUCTS[result.productId];
      if (grant.kind === 'premium') return { title: RESULT_TEXTS.purchasedTitle, lines: [RESULT_TEXTS.premium], tone: 'good' };
      if (grant.kind === 'items') return { title: RESULT_TEXTS.purchasedTitle, lines: [RESULT_TEXTS.items], tone: 'good' };
      const line = result.applied && cashAmount ? RESULT_TEXTS.cashCredited(cashAmount) : RESULT_TEXTS.cashPending;
      return { title: RESULT_TEXTS.purchasedTitle, lines: [line], tone: 'good' };
    }
    case 'cancelled':
      return { title: RESULT_TEXTS.cancelledTitle, lines: [RESULT_TEXTS.cancelled], tone: 'neutral' };
    case 'pending': {
      const pack = productId !== undefined && PRODUCTS[productId].grant.kind === 'cash-pack';
      return { title: RESULT_TEXTS.pendingTitle, lines: pack ? [result.message, CREDIT_VALUE_NOTE] : [result.message], tone: 'attention' };
    }
    case 'failed':
      return { title: RESULT_TEXTS.failedTitle, lines: [result.message], tone: 'attention' };
    case 'blocked':
      return {
        title: result.reason === 'guardian-blocked' ? RESULT_TEXTS.guardianTitle : RESULT_TEXTS.blockedTitle,
        lines: [result.message],
        tone: 'attention',
      };
    case 'needs-pin':
    case 'needs-setup':
    case 'pin-wrong':
    case 'pin-locked':
      return null;
  }
}

const TONE_ICON: Record<Tone, ReactNode> = {
  good: <CircleCheck size={20} strokeWidth={2.25} aria-hidden className="mt-px shrink-0 text-go-400" />,
  attention: <CircleAlert size={20} strokeWidth={2.25} aria-hidden className="mt-px shrink-0 text-gold-400" />,
  neutral: <CircleAlert size={20} strokeWidth={2.25} aria-hidden className="mt-px shrink-0 text-ink-300" />,
};

/** Segundos até `iso`, arredondados para cima (zero se já passou), pela hora de agora. */
const secondsLeft = (iso: string | null): number => secondsUntil(iso, Date.now());

/** O que a compra entrega e os termos, perto do botão de comprar. */
function ConfirmBody({ request, working }: { request: PurchaseRequest; working: boolean }) {
  const price = useShopStore((s) => s.products[request.productId]?.price ?? null);
  const lines = productDelivers(request.productId, request.cashAmount ?? null);
  return (
    <div className="space-y-4">
      <div>
        <div className="text-2xs font-semibold uppercase tracking-wider text-ink-300">O que entrega</div>
        <ul className="mt-1 space-y-1">
          {lines.map((line) => (
            <li key={line} className="flex items-start gap-1 text-sm leading-snug text-ink-100">
              <CircleCheck size={14} strokeWidth={2.5} aria-hidden className="mt-1 shrink-0 text-ink-300" />
              <span className="min-w-0">{line}</span>
            </li>
          ))}
        </ul>
      </div>
      <PriceTag price={price} reference={isSandboxStore()} />
      <div className="space-y-1 text-xs leading-snug text-ink-200" data-testid="termos-da-compra">
        <p>{PURCHASE_TERMS.store}</p>
        <p>
          {PURCHASE_TERMS.withdraw} {refundEffect(request.productId)}
        </p>
      </div>
      {working && (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-ink-100">
          <Clock size={16} strokeWidth={2.25} aria-hidden className="shrink-0" />
          {WAITING_STORE}
        </p>
      )}
    </div>
  );
}

/**
 * O fluxo de compra de uma tela: `start` abre a confirmação; `element` é o diálogo, que a tela põe em
 * qualquer lugar da árvore (ele se desenha por cima de tudo).
 */
export function usePurchaseFlow(): { start: (request: PurchaseRequest) => void; element: ReactNode } {
  const [step, setStep] = useState<Step>({ kind: 'closed' });
  const [pin, setPin] = useState('');
  const buy = useShopStore((s) => s.buy);
  const hasCareer = useGameStore((s) => s.career !== null);
  const navigate = useNavigate();

  const start = useCallback((request: PurchaseRequest) => {
    setPin('');
    setStep({ kind: 'confirm', request, working: false });
  }, []);

  const close = useCallback(() => setStep({ kind: 'closed' }), []);

  const finish = useCallback((request: PurchaseRequest, result: BuyResult) => {
    switch (result.status) {
      case 'needs-pin':
        setStep({ kind: 'pin', request, working: false, error: null, lockedUntil: null });
        return;
      case 'needs-setup':
        setStep({ kind: 'setup', request });
        return;
      case 'pin-wrong':
        setStep({ kind: 'pin', request, working: false, error: PIN_TEXTS.wrong(result.attemptsLeft), lockedUntil: null });
        return;
      case 'pin-locked':
        setStep({ kind: 'pin', request, working: false, error: null, lockedUntil: result.lockedUntil });
        return;
      default: {
        const outcome = purchaseOutcome(result, request.cashAmount ?? null, request.productId);
        if (!outcome) return;
        // Só o retorno de uma compra concluída; o som é o mesmo para qualquer produto.
        if (result.status === 'purchased') feedback('purchase');
        setStep({ kind: 'result', request, outcome });
      }
    }
  }, []);

  const run = useCallback(
    async (request: PurchaseRequest, typedPin?: string) => {
      setStep((current) => (current.kind === 'confirm' || current.kind === 'pin' ? { ...current, working: true } : current));
      finish(request, await buy(request.productId, typedPin));
    },
    [buy, finish],
  );

  const accept = useCallback(
    (request: PurchaseRequest) => {
      const check = purchaseCheck(request.productId);
      if (check.status === 'needs-setup') return setStep({ kind: 'setup', request });
      if (check.status === 'blocked') return finish(request, check);
      if (check.gate === 'needs-pin') {
        setPin('');
        return setStep({ kind: 'pin', request, working: false, error: null, lockedUntil: useShopStore.getState().pinStatus().lockedUntil });
      }
      void run(request);
    },
    [finish, run],
  );

  // O bloqueio do PIN passa sozinho: um relógio só enquanto ele vale, para o teclado voltar sem fechar o
  // diálogo. A contagem na tela anda por conta própria (`LockCountdown`), sem redesenhar a Loja.
  const lockedUntil = step.kind === 'pin' ? step.lockedUntil : null;
  useEffect(() => {
    const seconds = secondsLeft(lockedUntil);
    if (seconds === 0) return;
    const timer = window.setTimeout(() => setStep((current) => (current.kind === 'pin' ? { ...current, lockedUntil: null } : current)), seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [lockedUntil]);

  const element = useMemo(() => {
    const open = step.kind !== 'closed';
    const request = step.kind === 'closed' ? null : step.request;
    const working = (step.kind === 'confirm' || step.kind === 'pin') && step.working;
    const title = request ? productTitle(request.productId) : '';
    const kicker = request ? productKind(request.productId) : undefined;

    let body: ReactNode = null;
    let actions: ReactNode = null;
    let dialogTitle: ReactNode = title;
    let dialogKicker: ReactNode = kicker;

    if (step.kind === 'confirm') {
      body = <ConfirmBody request={step.request} working={step.working} />;
      actions = (
        <>
          <Button onClick={close} disabled={working}>
            {DECLINE}
          </Button>
          <Button onClick={() => accept(step.request)} disabled={working}>
            {BUY}
          </Button>
        </>
      );
    } else if (step.kind === 'pin') {
      const seconds = secondsLeft(step.lockedUntil);
      dialogTitle = PIN_TEXTS.title;
      dialogKicker = title;
      body = (
        <div className="space-y-2">
          <PinPad
            value={pin}
            onChange={setPin}
            onComplete={(typed) => {
              setPin('');
              void run(step.request, typed);
            }}
            length={PIN_TEXTS.length}
            label={PIN_TEXTS.label}
            hint={PIN_TEXTS.hint}
            error={step.error}
            locked={seconds > 0 && step.lockedUntil !== null ? <LockCountdown until={step.lockedUntil} /> : undefined}
            disabled={step.working}
            autoFocus
          />
          <p className="text-xs leading-snug text-ink-300">{PIN_TEXTS.forgot}</p>
          {step.working && (
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-ink-100">
              <Clock size={16} strokeWidth={2.25} aria-hidden className="shrink-0" />
              {WAITING_STORE}
            </p>
          )}
        </div>
      );
      actions = (
        <Button onClick={close} disabled={step.working}>
          Cancelar
        </Button>
      );
    } else if (step.kind === 'setup') {
      dialogTitle = SETUP_TEXTS.title;
      dialogKicker = title;
      body = (
        <p className="flex items-start gap-2 text-sm leading-snug text-ink-100">
          <Lock size={18} strokeWidth={2.25} aria-hidden className="mt-px shrink-0 text-gold-400" />
          {SETUP_TEXTS.body}
        </p>
      );
      actions = (
        <>
          <Button onClick={close}>{DECLINE}</Button>
          <Button
            onClick={() => {
              close();
              navigate(hasCareer ? '/responsaveis' : '/menu/responsaveis');
            }}
          >
            {SETUP_TEXTS.go}
          </Button>
        </>
      );
    } else if (step.kind === 'result') {
      dialogTitle = step.outcome.title;
      dialogKicker = title;
      body = (
        <div role="status" className="space-y-2">
          {step.outcome.lines.map((line) => (
            <p key={line} className="flex items-start gap-2 text-sm leading-snug text-ink-100">
              {TONE_ICON[step.outcome.tone]}
              <span className="min-w-0">{line}</span>
            </p>
          ))}
        </div>
      );
      actions = <Button onClick={close}>Fechar</Button>;
    }

    return (
      <Dialog open={open} onClose={close} closable={!working} dismissable={false} title={dialogTitle} kicker={dialogKicker} actions={actions}>
        {body}
      </Dialog>
    );
  }, [step, pin, close, accept, run, navigate, hasCareer]);

  return { start, element };
}
