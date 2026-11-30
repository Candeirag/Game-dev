/**
 * Momento marcante (Fase 7): a primeira vitória, o primeiro título, a estreia no Grand Prix Mundial.
 * Aparece no lugar da tela logo depois da etapa ou do fechamento que o criou, uma vez, com o cartão
 * que pode ser salvo como imagem e compartilhado. "Continuar" marca como visto e volta ao jogo.
 */
import { Download, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Milestone } from '@/domain/schemas';
import { MILESTONE_INFO } from '@/data/awards';
import { getTrack } from '@/data/tracks';
import { canShareImages, deliverImage } from '@/platform/shareImage';
import { useGameStore } from '@/store/gameStore';
import { Button, CelebrationCard } from '@/ui/kit';
import { CarSprite } from '../components/CarSprite';
import { CategoryCarArt } from '../components/CategoryCarArt';
import { feedbackOnce } from '../feedback/feedback';
import { ScreenAction } from '../layout/ScreenAction';
import { milestoneFileName, milestoneImage, milestoneMeta } from '../share/milestoneImage';

const TITLES = new Set<Milestone['kind']>(['firstTitle', 'topTitle', 'teamTitle']);

export function MilestoneScreen({ milestone }: { milestone: Milestone }) {
  const seeMilestone = useGameStore((s) => s.seeMilestone);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const info = MILESTONE_INFO[milestone.kind];
  const trackName = milestone.trackId ? getTrack(milestone.trackId).name : null;
  const meta = milestoneMeta(milestone, trackName);

  // Comemora uma vez, no mesmo instante em que o cartão aparece.
  useEffect(() => {
    feedbackOnce(`milestone:${milestone.id}`, TITLES.has(milestone.kind) ? 'title' : 'victory');
  }, [milestone.id, milestone.kind]);

  async function deliver(mode: 'save' | 'share') {
    setBusy(true);
    setStatus(null);
    const blob = await milestoneImage(milestone, trackName);
    if (!blob) {
      setStatus('Não deu para criar a imagem neste aparelho.');
      setBusy(false);
      return;
    }
    const outcome = await deliverImage(milestoneFileName(milestone), blob, mode, `${info.title}: ${milestone.name}. ${milestone.detail}.`);
    setStatus(
      outcome === 'downloaded'
        ? 'Imagem salva nos downloads.'
        : outcome === 'shared'
          ? 'Pronto.'
          : outcome === 'failed'
            ? 'Não deu para salvar a imagem.'
            : null,
    );
    setBusy(false);
  }

  const shareable = canShareImages();
  return (
    <section aria-labelledby="momento-titulo" className="mx-auto max-w-4xl space-y-4">
      <h1 id="momento-titulo" className="sr-only">
        Momento marcante: {info.title}
      </h1>
      <CelebrationCard
        eyebrow={info.eyebrow}
        title={info.title}
        name={milestone.name}
        team={milestone.teamName}
        teamColor={milestone.teamColor}
        detail={milestone.detail}
        meta={meta}
        art={
          <CategoryCarArt
            categoryId={milestone.categoryId}
            className="w-full"
            fallback={
              <CarSprite
                categoryId={milestone.categoryId}
                teamId={milestone.teamId}
                color={milestone.teamColor}
                driverId={milestone.driverId}
                className="w-full"
              />
            }
          />
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void deliver('save')} disabled={busy}>
          <Download size={16} aria-hidden />
          Salvar imagem
        </Button>
        {shareable && (
          <Button onClick={() => void deliver('share')} disabled={busy}>
            <Share2 size={16} aria-hidden />
            Compartilhar
          </Button>
        )}
        {status && (
          <span role="status" className="text-sm text-ink-300">
            {status}
          </span>
        )}
      </div>
      <ScreenAction onClick={() => seeMilestone(milestone.id)} title={info.title} className="w-fit">
        Continuar
      </ScreenAction>
    </section>
  );
}
