/**
 * Ajustes da monetização (Fase 9): as três entradas do topo ("Responsáveis", "Privacidade e
 * anúncios" e "Restaurar compras"), juntas e com o mesmo peso das outras seções (regra 5: supervisão
 * e privacidade a um toque, fáceis de achar), e o painel "Modo de teste" da loja simulada.
 *
 * Sem nenhuma flag da monetização (o build normal), nada daqui aparece: Ajustes fica como era.
 */
import { ChevronRight, KeyRound, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { productName } from '@/config/store';
import { joinList } from '@/domain/text';
import { type RestoreResult, useShopStore } from '@/store/shopStore';
import { Button, Card } from '@/ui/kit';
import { PURCHASE_RULE_LABEL } from '../../guardian/guardianText';
import { monetizationUi } from '../../monetization';

/** As rotas de cada entrada: dentro da carreira ou no menu inicial (sem carreira). */
export function storeSettingsRoutes(menu: boolean): { guardian: string; privacy: string } {
  return menu ? { guardian: '/menu/responsaveis', privacy: '/menu/privacidade' } : { guardian: '/responsaveis', privacy: '/privacidade' };
}

/** O que "Restaurar compras" encontrou, em uma frase. */
export function restoreText(result: RestoreResult): string {
  if (result.status !== 'restored') return result.message;
  if (result.products.length === 0) return 'A conta da loja não tem o Dinastia nem itens de visual para restaurar neste aparelho.';
  return `Valendo neste aparelho: ${joinList(result.products.map(productName))}.`;
}

function Entry({ title, icon, children, action }: { title: string; icon: ReactNode; children: ReactNode; action: ReactNode }) {
  return (
    <Card title={title} bodyClassName="flex h-full flex-col gap-4 p-4">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <span className="mt-px shrink-0 text-ink-300">{icon}</span>
        <div className="min-w-0 space-y-1 text-xs leading-snug text-ink-300">{children}</div>
      </div>
      {action}
    </Card>
  );
}

function RestoreEntry() {
  const restore = useShopStore((s) => s.restore);
  const restoring = useShopStore((s) => s.busy?.kind === 'restore');
  const busy = useShopStore((s) => s.busy !== null);
  const [message, setMessage] = useState<string | null>(null);
  const run = async () => {
    setMessage(null);
    setMessage(restoreText(await restore()));
  };
  return (
    <Entry
      title="Restaurar compras"
      icon={<RotateCcw size={18} strokeWidth={2.25} aria-hidden />}
      action={
        <Button onClick={() => void run()} disabled={busy}>
          {restoring ? 'Restaurando…' : 'Restaurar compras'}
        </Button>
      }
    >
      <p>Traz de volta o Dinastia e os itens de visual comprados com a conta da loja de aplicativos. Sem login e sem PIN.</p>
      <p role="status" className="font-semibold text-ink-100">
        {message}
      </p>
    </Entry>
  );
}

/** As três entradas, no topo de Ajustes. `menu`: Ajustes aberto pelo menu inicial, sem carreira. */
export function StoreSettingsEntries({ menu }: { menu: boolean }) {
  const ui = monetizationUi();
  const navigate = useNavigate();
  const guardian = useShopStore((s) => s.guardian);
  if (!ui.any) return null;
  const routes = storeSettingsRoutes(menu);
  const consent = guardian.adConsent === 'granted' ? 'aceitos' : guardian.adConsent === 'denied' ? 'recusados' : 'ainda sem resposta';
  return (
    <div className="grid items-stretch gap-4 md:col-span-2 md:grid-cols-3">
      <Entry
        title="Responsáveis"
        icon={<KeyRound size={18} strokeWidth={2.25} aria-hidden />}
        action={
          <Button onClick={() => navigate(routes.guardian)}>
            Abrir Responsáveis
            <ChevronRight size={16} aria-hidden />
          </Button>
        }
      >
        <p>PIN de uma pessoa adulta para controlar as compras e os anúncios deste aparelho.</p>
        <p className="font-semibold text-ink-100">
          {guardian.pin ? 'PIN criado' : 'Nenhum PIN criado'}
          {ui.purchases && ` · Compras: ${PURCHASE_RULE_LABEL[guardian.purchases]}`}
        </p>
      </Entry>
      <Entry
        title="Privacidade e anúncios"
        icon={<ShieldCheck size={18} strokeWidth={2.25} aria-hidden />}
        action={
          <Button onClick={() => navigate(routes.privacy)}>
            Abrir Privacidade e anúncios
            <ChevronRight size={16} aria-hidden />
          </Button>
        }
      >
        <p>O que o jogo guarda e o que sai do aparelho, a política e os termos, o contato e o aceite dos anúncios.</p>
        {ui.ads && <p className="font-semibold text-ink-100">Anúncios: {consent}</p>}
      </Entry>
      {ui.restore && <RestoreEntry />}
    </div>
  );
}
