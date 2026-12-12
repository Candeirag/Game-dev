/**
 * O piloto do jogador desenhado com o visual em uso (Fase 9): capacete e macacão e, quando cabe, o
 * kart ou o carro da categoria atual com a pintura. Só aparece com a flag `shop`: no build normal as
 * telas ficam exatamente como eram.
 *
 * Sem pintura da loja, o carro sai nas cores da equipe (as mesmas do desenho da corrida,
 * `carPaintFor`), para a prévia nunca mostrar uma pintura que o carro não tem.
 */
import { isFeatureEnabled } from '@/config/featureFlags';
import { VEHICLES } from '@/data/vehicles';
import type { CategoryId } from '@/domain/schemas';
import { usePlayerLook } from '@/store/shopStore';
import { CelebrationPreview, cx, LiveryPreview, PilotFigure } from '@/ui/kit';
import { carPaintFor } from '../race/liveries';
import { lookHelmetPaint } from './playerLook';

/** O que identifica o visual desenhado, para os testes no navegador conferirem sem olhar os pixels. */
function lookMarks(look: ReturnType<typeof usePlayerLook>): Record<string, string> {
  return {
    'data-capacete': look.helmet.source === 'shop' ? look.helmet.item.id : 'conquistas',
    'data-macacao': look.suit?.id ?? 'padrao',
  };
}

export function PlayerFigure({
  size = 56,
  vehicle,
  className,
}: {
  /** Lado do piloto desenhado, em px (o carro tem o dobro de largura). */
  size?: number;
  /** O carro do piloto, na pintura em uso: a categoria e a equipe atuais. Sem ele, só o piloto. */
  vehicle?: { categoryId: CategoryId; teamId: string; teamColor: string; driverId: string };
  className?: string;
}) {
  const look = usePlayerLook();
  if (!isFeatureEnabled('shop')) return null;
  const helmet = lookHelmetPaint(look);
  const kind = vehicle ? VEHICLES[vehicle.categoryId].kind : null;
  const shopLivery = kind === 'kart' ? look.kartLivery : kind ? look.carLivery : null;
  const teamPaint = vehicle ? carPaintFor(vehicle.categoryId, vehicle.teamId, vehicle.teamColor, vehicle.driverId) : null;
  const vehicleName = kind === 'kart' ? 'kart' : 'carro';
  return (
    <div className={cx('flex flex-wrap items-center gap-4', className)} data-testid="piloto-desenhado" {...lookMarks(look)}>
      <PilotFigure helmet={helmet} suit={look.suit?.design ?? null} size={size} label="Seu piloto, com o capacete e o macacão em uso" />
      {kind && teamPaint && (
        <LiveryPreview
          vehicle={kind === 'kart' ? 'kart' : 'car'}
          livery={shopLivery?.design ?? { pattern: 'stripe', colors: { base: teamPaint.primary, accent: teamPaint.accent, detail: null } }}
          helmet={helmet}
          size={size * 2}
          label={`Seu ${vehicleName}, com a pintura em uso`}
        />
      )}
      {/* O que está em uso, em palavras: a cor nunca diz sozinha qual é o capacete. */}
      <dl className="grid min-w-40 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs leading-snug">
        <dt className="font-semibold text-ink-300">Capacete</dt>
        <dd className="min-w-0 text-ink-100">{look.helmet.source === 'shop' ? look.helmet.item.name : 'O das conquistas'}</dd>
        <dt className="font-semibold text-ink-300">Macacão</dt>
        <dd className="min-w-0 text-ink-100">{look.suit?.name ?? 'O padrão'}</dd>
        {kind && (
          <>
            <dt className="font-semibold text-ink-300">Pintura</dt>
            <dd className="min-w-0 text-ink-100">{shopLivery?.name ?? 'A da equipe'}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

/**
 * O pódio do jogador (Fase 9): o piloto com o macacão em uso e a comemoração equipada. Entra com a
 * transição de entrada do jogo (`enter`), que com "reduzir movimento" só esmaece: nada cai nem treme.
 * Sem a flag `shop`, ou sem comemoração e macacão da loja, nada aparece.
 */
export function PodiumLook({ position }: { position: number }) {
  const look = usePlayerLook();
  if (!isFeatureEnabled('shop') || (look.celebration === null && look.suit === null && look.helmet.source !== 'shop')) return null;
  const label = position === 1 ? 'No alto do pódio' : `No pódio, em ${position}º`;
  return (
    <div className="enter flex items-center gap-2" data-testid="podio-com-visual" data-comemoracao={look.celebration?.id ?? 'padrao'}>
      <PilotFigure helmet={lookHelmetPaint(look)} suit={look.suit?.design ?? null} size={64} label={`${label}, com o visual em uso`} />
      {look.celebration && <CelebrationPreview celebration={look.celebration.design} size={56} label={`Comemoração: ${look.celebration.name}`} />}
    </div>
  );
}
