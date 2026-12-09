/**
 * Responsáveis (Fase 9): o controle que um adulto usa para as compras e os anúncios deste aparelho.
 * Criar, trocar e redefinir o PIN; compras (pedir o PIN, liberar, bloquear); anúncios (permitir,
 * bloquear); a faixa de idade que a loja informou. Toda mudança pede o PIN atual, e tentativas
 * erradas bloqueiam por um tempo, com a contagem em texto.
 *
 * As regras são da persistência (`src/persistence/guardian.ts`), chamadas pela store da loja: esta
 * tela só pergunta e mostra. Ela só existe com alguma flag da monetização ligada (`monetizationUi`).
 */
import { ArrowLeft, ChevronRight, Clock, KeyRound, Lock, Megaphone, ShieldCheck, ShoppingBag, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GUARDIAN_RULES } from '@/config/store';
import { type AdsRule, type PurchaseRule, ADS_RULES, PURCHASE_RULES, purchaseGate } from '@/persistence/guardian';
import { useShopStore } from '@/store/shopStore';
import { Button, Card, Chip, Dialog, PageHeader, Segmented } from '@/ui/kit';
import { formatDateTime } from '../format';
import {
  ADS_RULE_DETAIL,
  ADS_RULE_LABEL,
  AGE_BAND_LABEL,
  PURCHASE_RULE_DETAIL,
  PURCHASE_RULE_LABEL,
  lockedText,
  purchaseGateText,
  secondsUntil,
  waitText,
} from '../guardian/guardianText';
import { PinCheckDialog, PinSetupDialog } from '../guardian/PinDialog';
import { useNow } from '../hooks/useNow';
import { monetizationUi } from '../monetization';

const PURCHASE_OPTIONS = PURCHASE_RULES.map((value) => ({ value, label: PURCHASE_RULE_LABEL[value] }));
const ADS_OPTIONS = ADS_RULES.map((value) => ({ value, label: ADS_RULE_LABEL[value] }));

/** Uma mudança das regras esperando o PIN. */
type PendingRule = { kind: 'purchases'; value: PurchaseRule } | { kind: 'ads'; value: AdsRule };

const ruleLabel = (rule: PendingRule): string => (rule.kind === 'ads' ? ADS_RULE_LABEL[rule.value] : PURCHASE_RULE_LABEL[rule.value]);

/** Uma linha de estado: ícone e texto (a cor nunca vai sozinha). */
function StatusLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm font-semibold text-ink-100">
      <span className="mt-px shrink-0 text-ink-300">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-snug text-ink-300">{children}</p>;
}

/** O conteúdo da tela, igual dentro da carreira e no menu. `privacyRoute`: para onde leva o aceite dos anúncios. */
function GuardianContent({ privacyRoute }: { privacyRoute: string }) {
  const ui = monetizationUi();
  const guardian = useShopStore((s) => s.guardian);
  const ageBand = useShopStore((s) => s.ageBand);
  const setGuardianRules = useShopStore((s) => s.setGuardianRules);
  const requestPinReset = useShopStore((s) => s.requestPinReset);
  const refreshAgeBand = useShopStore((s) => s.refreshAgeBand);

  const [setup, setSetup] = useState<'create' | 'change' | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [pending, setPending] = useState<PendingRule | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [askingAge, setAskingAge] = useState(false);

  const hasPin = guardian.pin !== null;
  // O relógio só anda enquanto há bloqueio ou espera do "Esqueci o PIN" para contar.
  const counting = hasPin && (guardian.lockedUntil !== null || guardian.resetRequestedAt !== null);
  const now = useNow(counting);
  const status = useShopStore.getState().pinStatus();
  const lockSeconds = secondsUntil(status.lockedUntil, now);
  const gate = purchaseGate(guardian, ageBand);

  const askAge = async () => {
    setAskingAge(true);
    try {
      const band = await refreshAgeBand('ask');
      setNotice(`Faixa de idade informada pela loja: ${AGE_BAND_LABEL[band]}.`);
    } finally {
      setAskingAge(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Responsáveis" eyebrow="Controle dos responsáveis neste aparelho" />
      <Card>
        <div className="flex items-start gap-4">
          <ShieldCheck size={28} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-ink-300" />
          <div className="min-w-0 space-y-2">
            <p className="text-sm leading-snug text-ink-100">
              Aqui uma pessoa adulta cria um PIN que controla as compras e os anúncios deste aparelho. Toda mudança nesta tela pede esse PIN.
            </p>
            <Hint>
              O PIN é uma barreira para o dia a dia, não um cofre: quem tem o aparelho na mão consegue apagar os dados do jogo, e reinstalar o jogo também apaga
              o PIN. Para proteção de verdade, use também o controle parental do aparelho e da loja de aplicativos.
            </Hint>
          </div>
        </div>
      </Card>

      {notice && (
        <p role="status" className="text-sm font-semibold text-ink-100">
          {notice}
        </p>
      )}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title="PIN" bodyClassName="space-y-4 p-4">
          {hasPin ? (
            <StatusLine icon={<KeyRound size={16} strokeWidth={2.25} aria-hidden />}>PIN criado neste aparelho.</StatusLine>
          ) : (
            <StatusLine icon={<KeyRound size={16} strokeWidth={2.25} aria-hidden />}>Nenhum PIN criado.</StatusLine>
          )}
          {!hasPin && (
            <Hint>Sem PIN, nada nesta tela pode ser mudado, e cada compra espera um responsável criar o PIN (a não ser que a loja informe um adulto).</Hint>
          )}
          {lockSeconds > 0 && (
            <StatusLine icon={<Lock size={16} strokeWidth={2.25} aria-hidden />}>
              <span role="status">{lockedText(lockSeconds)}</span>
            </StatusLine>
          )}
          {status.reset.status === 'waiting' && (
            <StatusLine icon={<Clock size={16} strokeWidth={2.25} aria-hidden />}>
              Pedido de PIN novo feito. Dá para criar o PIN novo a partir de {formatDateTime(status.reset.readyAt)} (em{' '}
              {waitText(secondsUntil(status.reset.readyAt, now))}). Até lá, o PIN atual e as restrições continuam valendo.
            </StatusLine>
          )}
          {status.reset.status === 'ready' && (
            <StatusLine icon={<Clock size={16} strokeWidth={2.25} aria-hidden />}>
              A espera do pedido acabou: crie o PIN novo. As restrições continuam as mesmas até alguém mudar com o PIN novo.
            </StatusLine>
          )}
          <div className="flex flex-wrap gap-2">
            {!hasPin && <Button onClick={() => setSetup('create')}>Criar PIN</Button>}
            {status.reset.status === 'ready' && <Button onClick={() => setSetup('create')}>Criar PIN novo</Button>}
            {hasPin && <Button onClick={() => setSetup('change')}>Trocar PIN</Button>}
            {hasPin && status.reset.status === 'none' && <Button onClick={() => setForgotOpen(true)}>Esqueci o PIN</Button>}
          </div>
        </Card>

        {ui.purchases && (
          <Card title="Compras" bodyClassName="space-y-4 p-4">
            {hasPin ? (
              <Segmented label="Compras" value={guardian.purchases} options={PURCHASE_OPTIONS} onChange={(value) => setPending({ kind: 'purchases', value })} />
            ) : (
              <StatusLine icon={<ShoppingBag size={16} strokeWidth={2.25} aria-hidden />}>{PURCHASE_RULE_LABEL[guardian.purchases]} (o padrão)</StatusLine>
            )}
            <Hint>
              {PURCHASE_RULE_DETAIL[guardian.purchases]} {purchaseGateText(gate)}
            </Hint>
            {!hasPin && <Hint>Crie o PIN para mudar.</Hint>}
          </Card>
        )}

        {ui.ads && (
          <Card title="Anúncios" bodyClassName="space-y-4 p-4">
            {hasPin ? (
              <Segmented label="Anúncios" value={guardian.ads} options={ADS_OPTIONS} onChange={(value) => setPending({ kind: 'ads', value })} />
            ) : (
              <StatusLine icon={<Megaphone size={16} strokeWidth={2.25} aria-hidden />}>{ADS_RULE_LABEL[guardian.ads]} (o padrão)</StatusLine>
            )}
            <Hint>{ADS_RULE_DETAIL[guardian.ads]}</Hint>
            <Hint>
              Aceite dos anúncios neste aparelho:{' '}
              {guardian.adConsent === 'granted' ? 'aceitos' : guardian.adConsent === 'denied' ? 'recusados' : 'ainda sem resposta'}. Quem joga muda isso, sem
              PIN, em Privacidade e anúncios.
            </Hint>
            <Link to={privacyRoute} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-100 underline underline-offset-2">
              Abrir Privacidade e anúncios <ChevronRight size={14} aria-hidden />
            </Link>
            {!hasPin && <Hint>Crie o PIN para mudar.</Hint>}
          </Card>
        )}

        <Card title="Faixa de idade" bodyClassName="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <UserRound size={16} strokeWidth={2.25} aria-hidden className="shrink-0 text-ink-300" />
            <span className="text-sm font-semibold text-ink-100">Informada pela loja:</span>
            <Chip icon={null}>{AGE_BAND_LABEL[ageBand]}</Chip>
          </div>
          <Hint>
            A loja de aplicativos pode informar a faixa de idade de quem usa o aparelho. Ela só serve para proteger as compras: com um adulto informado e sem
            PIN criado, a compra não pede PIN; nas outras faixas, e sem a faixa, pede. Ela não escolhe anúncio e não vai para o save.
          </Hint>
          <Button onClick={() => void askAge()} disabled={askingAge}>
            Perguntar à loja
          </Button>
        </Card>
      </div>

      <PinSetupDialog
        open={setup !== null}
        mode={setup ?? 'create'}
        onClose={() => setSetup(null)}
        onDone={() => {
          setNotice(setup === 'change' ? 'PIN trocado.' : 'PIN criado. As compras e os anúncios ficam como estavam até você mudar aqui.');
          setSetup(null);
        }}
      />

      <PinCheckDialog
        open={pending !== null}
        title={pending?.kind === 'ads' ? 'Mudar os anúncios' : 'Mudar as compras'}
        hint={pending ? `Nova regra: ${ruleLabel(pending)}.` : undefined}
        onCheck={(pin) => setGuardianRules(pin, pending?.kind === 'ads' ? { ads: pending.value } : pending ? { purchases: pending.value } : {})}
        onConfirmed={() => {
          if (pending) setNotice(`${pending.kind === 'ads' ? 'Anúncios' : 'Compras'}: ${ruleLabel(pending)}. Mudança guardada.`);
          setPending(null);
        }}
        onClose={() => setPending(null)}
      />

      <Dialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Esqueci o PIN"
        kicker="Responsáveis"
        actions={
          <>
            <Button
              onClick={() => {
                requestPinReset();
                setForgotOpen(false);
                setNotice('Pedido de PIN novo feito.');
              }}
            >
              Pedir um PIN novo
            </Button>
            <Button onClick={() => setForgotOpen(false)}>Cancelar</Button>
          </>
        }
      >
        <div className="space-y-2 text-sm leading-snug text-ink-100">
          <p>
            O pedido abre uma espera de {waitText(GUARDIAN_RULES.RESET_WAIT_HOURS * 3600)}. Até lá, nada muda: o PIN atual continua valendo, e as compras e os
            anúncios ficam como estão.
          </p>
          <p>Depois da espera, crie o PIN novo nesta tela. Se o PIN atual for lembrado antes disso, é só usá-lo: o pedido é cancelado.</p>
        </div>
      </Dialog>
    </div>
  );
}

function BackLink({ to }: { to: string }) {
  return (
    <Link to={to} className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
      <ArrowLeft size={18} aria-hidden />
      Ajustes
    </Link>
  );
}

/** Responsáveis dentro de uma carreira (na moldura do jogo). */
export function GuardianScreen() {
  return (
    <div>
      <BackLink to="/settings" />
      <GuardianContent privacyRoute="/privacidade" />
    </div>
  );
}

/** Responsáveis aberto por Ajustes do menu inicial, sem carreira carregada. */
export function MenuGuardianScreen() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <BackLink to="/ajustes" />
      <GuardianContent privacyRoute="/menu/privacidade" />
    </main>
  );
}
