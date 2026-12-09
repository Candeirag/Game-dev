/**
 * Privacidade e anúncios (Fase 9): o que o jogo guarda e onde, o que sai do aparelho e quando, o
 * consentimento dos anúncios (retirado com um toque), a política e os termos resumidos, o canal de
 * denúncia e o contato. Os textos moram em `src/data/legal.ts`; os contatos, em `SUPPORT` (lidos por
 * `src/ui/support.ts`).
 *
 * Abas na URL (`?tab=`): a primeira, a que abre, tem o consentimento no topo. A tela só existe com
 * alguma flag da monetização ligada (`monetizationUi`).
 */
import { ArrowLeft, CircleCheck, CircleHelp, CircleX, Flag, HardDrive, Send, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { isFeatureEnabled } from '@/config/featureFlags';
import { SUPPORT } from '@/config/store';
import {
  AD_CONSENT_TEXT,
  AD_REPORT_TEXT,
  DELETE_STEPS,
  DEVICE_DATA,
  type LegalSection,
  NOT_COLLECTED,
  PRIVACY_SUMMARY,
  TERMS_SUMMARY,
  dataLeaving,
} from '@/data/legal';
import { counted } from '@/domain/text';
import type { AdFormat } from '@/store/adLog';
import { useShopStore } from '@/store/shopStore';
import { Button, Card, Chip, PageHeader, Tabs } from '@/ui/kit';
import { formatDateTime } from '../format';
import { monetizationUi } from '../monetization';
import { supportAgeRating, supportContactLines, supportReportChannel, supportValue } from '../support';

type PrivacyTab = 'dados' | 'documentos' | 'contato';

const TABS: { value: PrivacyTab; label: string }[] = [
  { value: 'dados', label: 'Dados e anúncios' },
  { value: 'documentos', label: 'Política e termos' },
  { value: 'contato', label: 'Contato e denúncia' },
];

function Facts({ items }: { items: readonly { title: string; detail: string }[] }) {
  return (
    <dl className="space-y-2">
      {items.map((item) => (
        <div key={item.title}>
          <dt className="text-sm font-semibold text-ink-100">{item.title}</dt>
          <dd className="text-xs leading-snug text-ink-300">{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-4 text-xs leading-snug text-ink-300">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Summary({ sections }: { sections: readonly LegalSection[] }) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <section key={section.id} className="space-y-1">
          <h3 className="text-sm font-semibold text-ink-100">{section.title}</h3>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-xs leading-snug text-ink-300">
              {paragraph}
            </p>
          ))}
          {section.items && <Bullets items={section.items} />}
        </section>
      ))}
    </div>
  );
}

function IconTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <span className="shrink-0 text-ink-300">{icon}</span>
      {children}
    </span>
  );
}

/** O consentimento dos anúncios: o estado em palavra e ícone e a troca com um toque, sem PIN. */
function AdConsentCard() {
  const guardian = useShopStore((s) => s.guardian);
  const reports = useShopStore((s) => s.adLog.reports);
  const acceptAds = useShopStore((s) => s.acceptAds);
  const declineAds = useShopStore((s) => s.declineAds);
  const withdrawAdConsent = useShopStore((s) => s.withdrawAdConsent);
  const consent = guardian.adConsent;
  const last = reports[reports.length - 1];

  return (
    <Card title="Anúncios" bodyClassName="space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink-100">Neste aparelho:</span>
        {consent === 'granted' ? (
          <Chip icon={<CircleCheck size={14} strokeWidth={2.5} aria-hidden className="shrink-0" />}>Anúncios aceitos</Chip>
        ) : consent === 'denied' ? (
          <Chip icon={<CircleX size={14} strokeWidth={2.5} aria-hidden className="shrink-0" />}>Anúncios recusados</Chip>
        ) : (
          <Chip icon={<CircleHelp size={14} strokeWidth={2.5} aria-hidden className="shrink-0" />}>Ainda sem resposta</Chip>
        )}
      </div>
      <p className="text-xs leading-snug text-ink-300">{AD_CONSENT_TEXT.what}</p>
      <p className="text-xs leading-snug text-ink-300">{AD_CONSENT_TEXT.without}</p>
      {guardian.ads === 'blocked' && (
        <p className="text-xs font-semibold leading-snug text-ink-100">Os responsáveis bloquearam os anúncios neste aparelho: nenhum aparece, mesmo aceitos.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {consent === 'granted' ? (
          <Button onClick={withdrawAdConsent}>Retirar o consentimento</Button>
        ) : (
          <>
            <Button onClick={acceptAds}>Aceitar anúncios</Button>
            {consent === 'unasked' && <Button onClick={declineAds}>Recusar anúncios</Button>}
          </>
        )}
      </div>
      <AdReport />
      <p role="status" className="text-xs leading-snug text-ink-300">
        {reports.length === 0
          ? 'Nenhuma denúncia de anúncio feita neste aparelho.'
          : `${counted(reports.length, 'denúncia de anúncio registrada', 'denúncias de anúncio registradas')} neste aparelho${last ? `, a última em ${formatDateTime(last.at)}` : ''}. Para contar o que houve, use o contato da aba "Contato e denúncia".`}
      </p>
    </Card>
  );
}

/**
 * "Denunciar anúncio" fora do anúncio. O anúncio de verdade é uma tela do fornecedor, sem botão do jogo
 * (só o anúncio de teste tem um): aqui a denúncia está sempre à mão, e quem denuncia diz de que tipo era
 * o anúncio. Os dois botões têm o mesmo peso; a denúncia fica anotada no aparelho e a tela mostra o
 * contato para contar o que houve.
 */
function AdReport() {
  const reportAd = useShopStore((s) => s.reportAd);
  const [reported, setReported] = useState(false);
  const report = (format: AdFormat) => {
    reportAd(format);
    setReported(true);
  };
  return (
    <div className="space-y-2 border-t border-ink-700 pt-4">
      <h3 className="text-sm font-semibold text-ink-100">{AD_REPORT_TEXT.title}</h3>
      <p className="text-xs leading-snug text-ink-300">{AD_REPORT_TEXT.ask}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => report('interstitial')}>
          <Flag size={16} strokeWidth={2.25} aria-hidden className="shrink-0" />
          {AD_REPORT_TEXT.interstitial}
        </Button>
        <Button onClick={() => report('rewarded')}>
          <Flag size={16} strokeWidth={2.25} aria-hidden className="shrink-0" />
          {AD_REPORT_TEXT.rewarded}
        </Button>
      </div>
      {reported && (
        <p role="status" className="text-xs font-semibold leading-snug text-ink-100">
          {AD_REPORT_TEXT.done(supportValue(SUPPORT.email))}
        </p>
      )}
    </div>
  );
}

function DataTab() {
  const ui = monetizationUi();
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {ui.ads && <AdConsentCard />}
      <Card title={<IconTitle icon={<HardDrive size={16} strokeWidth={2.25} aria-hidden />}>O que fica no aparelho</IconTitle>} bodyClassName="space-y-2 p-4">
        <Facts items={DEVICE_DATA} />
        <p className="text-xs leading-snug text-ink-300">{NOT_COLLECTED}</p>
      </Card>
      <Card title={<IconTitle icon={<Send size={16} strokeWidth={2.25} aria-hidden />}>O que sai do aparelho</IconTitle>} bodyClassName="p-4">
        <Facts items={dataLeaving({ ranking: isFeatureEnabled('storeAchievements') })} />
      </Card>
      <Card title={<IconTitle icon={<Trash2 size={16} strokeWidth={2.25} aria-hidden />}>Como apagar os dados</IconTitle>} bodyClassName="p-4">
        <Bullets items={DELETE_STEPS} />
      </Card>
    </div>
  );
}

function DocumentsTab() {
  const lines = supportContactLines();
  const policy = lines.find((line) => line.label.startsWith('Política'));
  const terms = lines.find((line) => line.label.startsWith('Termos'));
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Card title="Privacidade em uma página" bodyClassName="space-y-4 p-4">
        <Summary sections={PRIVACY_SUMMARY} />
        {policy && (
          <p className="text-xs leading-snug text-ink-300">
            {policy.label}: {policy.value}
          </p>
        )}
      </Card>
      <Card title="Termos em uma página" bodyClassName="space-y-4 p-4">
        <Summary sections={TERMS_SUMMARY} />
        {terms && (
          <p className="text-xs leading-snug text-ink-300">
            {terms.label}: {terms.value}
          </p>
        )}
      </Card>
    </div>
  );
}

function ContactTab() {
  const rating = supportAgeRating();
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Card title={<IconTitle icon={<Flag size={16} strokeWidth={2.25} aria-hidden />}>Canal de denúncia</IconTitle>} bodyClassName="space-y-2 p-4">
        <p className="text-sm leading-snug text-ink-100">{supportReportChannel()}</p>
        {rating && <p className="text-xs leading-snug text-ink-300">{rating}</p>}
      </Card>
      <Card title="Contato" bodyClassName="p-4">
        <dl className="space-y-2">
          {supportContactLines().map((line) => (
            <div key={line.label}>
              <dt className="text-2xs font-semibold uppercase tracking-wider text-ink-300">{line.label}</dt>
              <dd className="break-words text-sm text-ink-100">{line.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

function PrivacyContent() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = TABS.find((option) => option.value === requested)?.value ?? 'dados';
  const setTab = (next: PrivacyTab) => setParams(next === 'dados' ? {} : { tab: next }, { replace: true });
  return (
    <div className="space-y-4">
      {/* Nada de "tudo fica no aparelho": as compras passam pela loja e o anúncio aceito fala com o fornecedor. */}
      <PageHeader title="Privacidade e anúncios" eyebrow="O jogo não tem conta: o que fica e o que sai do aparelho">
        <Tabs value={tab} options={TABS} onChange={setTab} />
      </PageHeader>
      {tab === 'dados' && <DataTab />}
      {tab === 'documentos' && <DocumentsTab />}
      {tab === 'contato' && <ContactTab />}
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

/** Privacidade e anúncios dentro de uma carreira (na moldura do jogo). */
export function PrivacyScreen() {
  return (
    <div>
      <BackLink to="/settings" />
      <PrivacyContent />
    </div>
  );
}

/** Privacidade e anúncios aberta por Ajustes do menu inicial, sem carreira carregada. */
export function MenuPrivacyScreen() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <BackLink to="/ajustes" />
      <PrivacyContent />
    </main>
  );
}
