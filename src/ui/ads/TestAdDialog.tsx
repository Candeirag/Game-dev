/**
 * O anúncio de teste (Fase 9): o que aparece no lugar de um anúncio de verdade enquanto a loja for
 * simulada (`STORE_MODE === 'sandbox'`). Segue as mesmas regras que o anúncio de verdade tem de seguir:
 *
 * - tela cheia, marcado "Anúncio" (e "Anúncio de teste"), sem marca nem produto de ninguém, sem som;
 * - o botão de fechar é grande e está SEMPRE visível e ativo: fechar nunca é impedido;
 * - com recompensa: contagem curta em texto e barra (`AD_POLICY.TEST_REWARDED_SECONDS`), "Recompensa
 *   liberada" no fim; antes disso, a tela avisa que fechar não entrega a recompensa;
 * - entre temporadas: a contagem de `AD_POLICY.TEST_INTERSTITIAL_SECONDS`, e fecha quando quiser;
 * - "Denunciar anúncio": registra no aparelho (`reportAd`) e mostra o contato de `SUPPORT`.
 *
 * Nada desliza: o diálogo de tela cheia só esmaece, e a barra anda aos saltos de um segundo, sem
 * transição (vale também com "reduzir movimento").
 */
import { CircleCheck, Flag, FlaskConical, Megaphone, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SUPPORT } from '@/config/store';
import { supportValue } from '@/data/legal';
import { counted } from '@/domain/text';
import type { SandboxAdKind, SandboxAdResult } from '@/platform/ads';
import { useShopStore } from '@/store/shopStore';
import { Button, Chip, Dialog, ProgressBar } from '@/ui/kit';
import { useNow } from '../hooks/useNow';
import { testAdCountdown, testAdResult } from './testAd';

/** Um anúncio de teste na tela: o tipo e quando ele abriu (relógio da interface). */
export interface ActiveTestAd {
  kind: SandboxAdKind;
  startedAt: number;
}

export function TestAdDialog({ ad, onClose }: { ad: ActiveTestAd | null; onClose: (result: SandboxAdResult) => void }) {
  // Saindo (esmaecendo), o diálogo continua mostrando o anúncio que estava na tela.
  const last = useRef<ActiveTestAd | null>(ad);
  if (ad) last.current = ad;
  const shown = ad ?? last.current;
  const reportAd = useShopStore((s) => s.reportAd);
  // A denúncia e o fim da contagem valem para o anúncio em que aconteceram (pela hora em que ele abriu):
  // o anúncio seguinte começa sem denúncia e com a contagem do zero.
  const [reportedAd, setReportedAd] = useState<number | null>(null);
  const [finishedAd, setFinishedAd] = useState<number | null>(null);
  const reported = shown !== null && reportedAd === shown.startedAt;
  const finished = shown !== null && finishedAd === shown.startedAt;

  // O relógio só anda enquanto a contagem anda.
  const now = useNow(ad !== null && !finished);
  const countdown = shown ? testAdCountdown(shown.kind, now - shown.startedAt) : null;
  const done = finished || (countdown?.done ?? false);
  const startedAt = ad?.startedAt ?? null;
  useEffect(() => {
    if (startedAt !== null && done) setFinishedAd(startedAt);
  }, [startedAt, done]);

  if (!shown || !countdown) return null;
  const rewarded = shown.kind === 'rewarded';
  const elapsed = done ? countdown.total : countdown.elapsed;
  const close = () => {
    if (ad) onClose(testAdResult(ad.kind, done));
  };
  const report = () => {
    reportAd(rewarded ? 'rewarded' : 'interstitial');
    setReportedAd(shown.startedAt);
  };

  return (
    <Dialog
      open={ad !== null}
      onClose={close}
      fullscreen
      kicker="Anúncio de teste"
      title="Anúncio"
      actions={
        <>
          <Button onClick={report} disabled={reported}>
            <Flag size={16} strokeWidth={2.25} aria-hidden />
            {reported ? 'Denúncia registrada' : 'Denunciar anúncio'}
          </Button>
          {done && <Button onClick={close}>Voltar ao jogo</Button>}
        </>
      }
    >
      <div className="m-auto grid w-full max-w-3xl items-center gap-4 md:grid-cols-2">
        <div className="chamfer grid min-h-32 place-items-center gap-2 bg-ink-800 p-4 text-center shadow-ring">
          <Megaphone size={40} strokeWidth={1.75} aria-hidden className="text-ink-300" />
          <p className="text-sm font-semibold text-ink-100">Espaço do anúncio</p>
          <p className="text-xs leading-snug text-ink-300">
            Aqui apareceria um anúncio de verdade: não personalizado, sem identificador de publicidade e livre para todas as idades.
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Chip icon={<Megaphone size={14} strokeWidth={2.25} aria-hidden className="shrink-0" />}>Anúncio</Chip>
            <Chip tone="attention" icon={<FlaskConical size={14} strokeWidth={2.25} aria-hidden className="shrink-0" />}>
              Modo de teste: nada é anunciado
            </Chip>
          </div>
          {rewarded && done ? (
            <p role="status" className="flex items-start gap-2 text-sm font-semibold text-ink-100">
              <CircleCheck size={18} strokeWidth={2.25} aria-hidden className="mt-px shrink-0 text-go-400" />
              Recompensa liberada: ela chega quando o anúncio fechar.
            </p>
          ) : (
            <p className="text-sm font-semibold text-ink-100">
              {done
                ? 'O anúncio terminou. Pode fechar.'
                : rewarded
                  ? `A recompensa sai em ${counted(countdown.left, 'segundo', 'segundos')}.`
                  : `O anúncio termina em ${counted(countdown.left, 'segundo', 'segundos')}. Pode fechar quando quiser.`}
            </p>
          )}
          <ProgressBar value={elapsed} max={countdown.total} label={`Contagem do anúncio: ${elapsed} de ${countdown.total} segundos`} />
          {rewarded && !done && (
            <p className="flex items-start gap-2 text-xs leading-snug text-ink-200">
              <TriangleAlert size={14} strokeWidth={2.5} aria-hidden className="mt-px shrink-0 text-gold-400" />
              Fechar antes do fim da contagem não entrega a recompensa.
            </p>
          )}
          {reported && (
            <p role="status" className="text-xs leading-snug text-ink-200">
              Denúncia registrada neste aparelho. Para contar o que houve, escreva para {supportValue(SUPPORT.email)}.
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
