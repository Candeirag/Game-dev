/**
 * Painel "Modo de teste" de Ajustes (Fase 9): só existe com a loja simulada (`isSandboxStore()`) e
 * alguma flag da monetização ligada (o build de teste). Serve para testar no aparelho o que a loja de
 * verdade faria sozinha: estornar uma compra, informar uma faixa de idade, esquecer as compras do
 * aparelho (para testar o "Restaurar compras") e voltar o consentimento dos anúncios para "sem
 * resposta". Nada aqui existe no build normal nem na loja de verdade.
 */
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { isProductId, productName } from '@/config/store';
import { writeGuardian, type AgeBand } from '@/persistence/guardian';
import type { AgeSignal } from '@/platform/ageSignal';
import type { SandboxReceipt } from '@/platform/purchases';
import { useShopStore } from '@/store/shopStore';
import { Button, Card, SandboxBanner, Segmented } from '@/ui/kit';
import { monetizationUi } from '../../monetization';

const AGE_OPTIONS: readonly { value: AgeBand; label: string }[] = [
  { value: 'child', label: 'Criança' },
  { value: 'teen', label: 'Adolescente' },
  { value: 'adult', label: 'Adulto' },
  { value: 'unknown', label: 'Não informada' },
];

/** O que a loja simulada passa a responder para cada faixa escolhida. */
function signalOf(band: AgeBand): AgeSignal {
  return band === 'unknown' ? { status: 'unavailable' } : { status: 'range', band };
}

const RECEIPT_STATE: Record<SandboxReceipt['state'], string> = {
  active: 'Comprado',
  pending: 'Pagamento pendente',
  refunded: 'Estornado',
};

/**
 * Volta o consentimento dos anúncios para "sem resposta", para ver de novo o cartão do primeiro
 * anúncio. O jogo de verdade nunca faz isso (quem respondeu muda em Privacidade e anúncios); por ser
 * só do painel de teste, a anotação é regravada aqui mesmo, pelo caminho da persistência, e a store
 * recebe o estado novo.
 */
function resetAdConsentForTesting(): void {
  const next = { ...useShopStore.getState().guardian, adConsent: 'unasked' as const };
  writeGuardian(next);
  useShopStore.setState({ guardian: next });
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-t border-ink-700 pt-4">
      <div className="text-sm font-semibold text-ink-100">{title}</div>
      <p className="text-xs leading-snug text-ink-300">{hint}</p>
      {children}
    </div>
  );
}

export function SandboxPanel() {
  const ui = monetizationUi();
  return ui.sandbox ? <SandboxPanelBody /> : null;
}

function SandboxPanelBody() {
  const ageBand = useShopStore((s) => s.ageBand);
  const entitlements = useShopStore((s) => s.entitlements);
  const busy = useShopStore((s) => s.busy !== null);
  const sandboxReceipts = useShopStore((s) => s.sandboxReceipts);
  const sandboxRefund = useShopStore((s) => s.sandboxRefund);
  const sandboxApprovePending = useShopStore((s) => s.sandboxApprovePending);
  const sandboxSetAgeSignal = useShopStore((s) => s.sandboxSetAgeSignal);
  const sandboxClearDevice = useShopStore((s) => s.sandboxClearDevice);
  const [receipts, setReceipts] = useState<SandboxReceipt[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => setReceipts(await sandboxReceipts()), [sandboxReceipts]);
  // As compras do aparelho mudam (uma compra na loja, uma restauração): a lista acompanha.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `entitlements` só serve de gatilho para reler os recibos.
  useEffect(() => {
    void reload();
  }, [reload, entitlements]);

  const open = receipts.filter((receipt) => receipt.state !== 'refunded');
  const nameOf = (receipt: SandboxReceipt) => (isProductId(receipt.productId) ? productName(receipt.productId) : receipt.productId);

  return (
    <Card title="Modo de teste" tone="attention" bodyClassName="space-y-4 p-4" className="md:col-span-2">
      <SandboxBanner detail="Este painel só existe no build de teste. Ele faz o papel da loja de aplicativos para testar estornos, idade e restauração." />
      {message && (
        <p role="status" className="text-sm font-semibold text-ink-100">
          {message}
        </p>
      )}

      <Section
        title="Simular estorno"
        hint="Como se a loja devolvesse o dinheiro: o item sai das compras do aparelho, o visual em uso volta ao padrão e um pacote de dinheiro sai do caixa da carreira."
      >
        {open.length === 0 ? (
          <p className="text-xs text-ink-300">Nenhuma compra na loja de teste.</p>
        ) : (
          <ul className="space-y-2">
            {open.map((receipt) => (
              <li key={receipt.transactionId} className="flex flex-wrap items-center justify-between gap-2 bg-ink-800 py-1 pl-4 pr-1">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-100">{nameOf(receipt)}</span>
                  <span className="block text-2xs text-ink-300">
                    {RECEIPT_STATE[receipt.state]} · {receipt.transactionId}
                  </span>
                </span>
                <span className="flex flex-wrap gap-2">
                  {receipt.state === 'pending' && (
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        const done = await sandboxApprovePending(receipt.transactionId);
                        setMessage(done ? `Pagamento aprovado: ${nameOf(receipt)}.` : 'Esse pagamento não estava pendente.');
                        await reload();
                      }}
                    >
                      Aprovar pagamento
                    </Button>
                  )}
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      const done = await sandboxRefund(receipt.transactionId);
                      setMessage(done ? `Estorno simulado: ${nameOf(receipt)}.` : 'Essa compra já estava estornada.');
                      await reload();
                    }}
                  >
                    Simular estorno
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Faixa de idade que a loja informa"
        hint="A loja de verdade informa (ou não) a faixa de quem usa o aparelho. Com adulto e sem PIN, a compra não pede PIN."
      >
        <Segmented
          label="Faixa de idade que a loja informa"
          value={ageBand}
          options={AGE_OPTIONS}
          onChange={(band) => {
            void sandboxSetAgeSignal(signalOf(band)).then(() =>
              setMessage(`A loja de teste agora informa: ${AGE_OPTIONS.find((o) => o.value === band)?.label}.`),
            );
          }}
        />
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section
          title="Compras do aparelho"
          hint={'Esquece as compras guardadas neste aparelho. Elas continuam na conta da loja de teste: o "Restaurar compras" as traz de volta.'}
        >
          <Button
            disabled={busy}
            onClick={async () => {
              await sandboxClearDevice();
              setMessage('As compras deste aparelho foram esquecidas. Use "Restaurar compras" para trazê-las de volta.');
            }}
          >
            Limpar as compras do aparelho
          </Button>
        </Section>
        <Section title="Consentimento dos anúncios" hint={'Volta para "sem resposta": o cartão de consentimento aparece de novo antes do próximo anúncio.'}>
          <Button
            onClick={() => {
              resetAdConsentForTesting();
              setMessage('O consentimento dos anúncios voltou para "sem resposta".');
            }}
          >
            Zerar o consentimento
          </Button>
        </Section>
      </div>
    </Card>
  );
}
