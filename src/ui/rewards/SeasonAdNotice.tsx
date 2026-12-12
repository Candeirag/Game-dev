/**
 * O aviso do anúncio entre temporadas (Fase 9), perto do botão que fecha o ano: "Antes da próxima
 * temporada aparece um anúncio curto". Só aparece quando o anúncio vai mesmo aparecer na virada (a
 * mesma regra da política, `interstitialExpectedNextSeason`): nunca para o premium, nunca com os
 * anúncios bloqueados ou recusados, nunca fora da frequência. Sem a flag `ads`, não existe.
 *
 * Na sucessão, o aviso vale para o caminho que abre uma temporada nova (o herdeiro piloto): a regra é
 * conferida como se a sucessão já estivesse resolvida, porque o anúncio, se vier, vem depois dela.
 */
import { Info } from 'lucide-react';
import { useMemo } from 'react';
import { isFeatureEnabled } from '@/config/featureFlags';
import { adCareerFacts, interstitialExpectedNextSeason } from '@/store/adPolicy';
import { useGameStore } from '@/store/gameStore';
import { useInterstitialNotice, usePremium, useShopStore } from '@/store/shopStore';
import { cx } from '@/ui/kit';
import { monetizationUi } from '../monetization';
import { SEASON_AD_NOTICE } from './rewardTexts';

/** Perto do botão que vira a temporada (assinar, seguir com a equipe, fundar uma equipe). */
export function SeasonAdNotice({ className }: { className?: string }) {
  if (!monetizationUi().ads) return null;
  return <SeasonNotice className={className} />;
}

function SeasonNotice({ className }: { className?: string }) {
  const show = useInterstitialNotice();
  return show ? <NoticeLine className={className} /> : null;
}

/** Na sucessão: só quando a escolha abre uma temporada nova (`opensSeason`). */
export function SuccessionAdNotice({ opensSeason, className }: { opensSeason: boolean; className?: string }) {
  if (!monetizationUi().ads || !opensSeason) return null;
  return <SuccessionNotice className={className} />;
}

function SuccessionNotice({ className }: { className?: string }) {
  // Os fatos que mudam a resposta: a carreira, os responsáveis, o registro dos anúncios e o premium.
  const career = useGameStore((state) => state.career);
  const guardian = useShopStore((state) => state.guardian);
  const lastInterstitial = useShopStore((state) => state.adLog.lastInterstitial);
  const premium = usePremium();
  const show = useMemo(
    () =>
      career !== null &&
      interstitialExpectedNextSeason({
        adsEnabled: isFeatureEnabled('ads'),
        guardian,
        premium,
        career: { ...adCareerFacts(career), succession: false },
        // A virada é depois da sucessão, sem corrida: a regra confere a temporada seguinte assim.
        liveRace: false,
        raceResume: false,
        lastInterstitial,
      }),
    [career, guardian, premium, lastInterstitial],
  );
  return show ? <NoticeLine className={className} /> : null;
}

function NoticeLine({ className }: { className?: string }) {
  return (
    <p className={cx('flex items-start gap-2 text-xs leading-snug text-ink-300', className)}>
      <Info size={14} aria-hidden className="mt-px shrink-0" />
      {SEASON_AD_NOTICE}
    </p>
  );
}
