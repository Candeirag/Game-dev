/**
 * A folha de compra da loja simulada (Fase 9, build de teste). Faz o papel da janela da loja de
 * aplicativos: mostra o produto e o preço de referência, diz que nada é cobrado e espera a resposta.
 * Fica montada na raiz do aplicativo e se registra em `connectSandboxPurchases`; sem ela, a loja de
 * teste não aprova nada.
 *
 * Confirmar e Cancelar têm o mesmo peso; fechar a folha é cancelar. Os dois botões de baixo simulam
 * os outros caminhos de uma loja de verdade (pagamento em análise e recusa), para testar a interface.
 */
import { FlaskConical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isFeatureEnabled } from '@/config/featureFlags';
import { isSandboxStore } from '@/config/store';
import { connectSandboxPurchases, type SandboxPurchaseAnswer, type SandboxPurchaseRequest } from '@/platform/purchases';
import { Button, Dialog, PriceTag } from '@/ui/kit';
import { SANDBOX_SHEET_TEXTS } from './shopTexts';

interface Pending {
  request: SandboxPurchaseRequest;
  answer: (value: SandboxPurchaseAnswer) => void;
}

/** A folha só existe no build de teste com algo à venda (premium ou loja). */
export function sandboxSheetEnabled(): boolean {
  return isSandboxStore() && (isFeatureEnabled('premium') || isFeatureEnabled('shop'));
}

export function SandboxPurchaseSheet() {
  const [pending, setPending] = useState<Pending | null>(null);
  // A última folha aberta: se outra chegar antes da resposta (não deveria: a store faz uma compra de
  // cada vez), a anterior é cancelada, para nenhuma promessa ficar sem resposta.
  const current = useRef<Pending | null>(null);

  useEffect(() => {
    connectSandboxPurchases(
      (request) =>
        new Promise<SandboxPurchaseAnswer>((resolve) => {
          current.current?.answer('cancel');
          const next: Pending = {
            request,
            answer: (value) => {
              if (current.current === next) current.current = null;
              setPending((shown) => (shown === next ? null : shown));
              resolve(value);
            },
          };
          current.current = next;
          setPending(next);
        }),
    );
    return () => {
      connectSandboxPurchases(null);
      current.current?.answer('cancel');
    };
  }, []);

  const answer = (value: SandboxPurchaseAnswer) => pending?.answer(value);
  // Enquanto a folha esmaece ao fechar, o conteúdo continua o da última compra.
  const lastRequest = useRef<SandboxPurchaseRequest | null>(null);
  if (pending) lastRequest.current = pending.request;
  const request = pending?.request ?? lastRequest.current;

  return (
    <Dialog
      open={pending !== null}
      onClose={() => answer('cancel')}
      dismissable={false}
      kicker={SANDBOX_SHEET_TEXTS.kicker}
      title={SANDBOX_SHEET_TEXTS.title}
      closeLabel={SANDBOX_SHEET_TEXTS.cancel}
      actions={
        <>
          <Button onClick={() => answer('cancel')}>{SANDBOX_SHEET_TEXTS.cancel}</Button>
          <Button onClick={() => answer('confirm')}>{SANDBOX_SHEET_TEXTS.confirm}</Button>
        </>
      }
    >
      {request && (
        <div className="space-y-4" data-testid="folha-de-compra-de-teste">
          <p className="flex items-start gap-2 text-sm font-semibold leading-snug text-gold-400">
            <FlaskConical size={18} strokeWidth={2.25} aria-hidden className="mt-px shrink-0" />
            {SANDBOX_SHEET_TEXTS.notice}
          </p>
          {/* O produto e o preço lado a lado: na tela deitada a folha inteira cabe sem rolar. */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-2xs font-semibold uppercase tracking-wider text-ink-300">Produto</div>
              <div className="font-display text-lg font-semibold uppercase leading-tight tracking-[0.03em] text-ink-100">{request.title}</div>
            </div>
            <PriceTag price={request.price} reference />
          </div>
          <div className="space-y-2 border-t border-ink-700 pt-2">
            <p className="text-xs leading-snug text-ink-300">{SANDBOX_SHEET_TEXTS.simulate}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => answer('pending')}>
                {SANDBOX_SHEET_TEXTS.pending}
              </Button>
              <Button variant="ghost" onClick={() => answer('fail')}>
                {SANDBOX_SHEET_TEXTS.fail}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
