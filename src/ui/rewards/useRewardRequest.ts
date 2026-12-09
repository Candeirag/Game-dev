/**
 * O pedido de uma recompensa de anúncio pela interface (Fase 9): o cartão de consentimento antes, se
 * faltar a resposta, o anúncio pela store da loja e a linha de resultado que fica na tela.
 *
 * Quem decide se o anúncio pode aparecer e o que se entrega é a store (`watchRewarded`, que confere a
 * política e a prévia do motor de novo); aqui só se guarda o que dizer depois. "Agora não" esconde o
 * pedido até a próxima etapa, só nesta sessão (nada vai para o save).
 */
import { useCallback, useState } from 'react';
import type { RewardedKind } from '@/store/adPolicy';
import type { RewardedResult } from '@/store/shopStore';
import { watchRewardedWithConsent } from '../ads/consent';
import { rewardResultMessage } from './rewardTexts';

export interface RewardRequest {
  /** O anúncio está aberto (ou o cartão de consentimento): os botões ficam desativados. */
  pending: boolean;
  /** A linha de resultado do último pedido, ou null. */
  message: string | null;
  /** O último pedido entregou a recompensa. */
  granted: boolean;
  request(grantedText: string): Promise<RewardedResult>;
}

export function useRewardRequest(kind: RewardedKind): RewardRequest {
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<{ message: string | null; granted: boolean }>({ message: null, granted: false });
  const request = useCallback(
    async (grantedText: string) => {
      setPending(true);
      try {
        const result = await watchRewardedWithConsent(kind);
        setOutcome({ message: rewardResultMessage(result, grantedText), granted: result.status === 'granted' });
        return result;
      } finally {
        setPending(false);
      }
    },
    [kind],
  );
  return { pending, message: outcome.message, granted: outcome.granted, request };
}

/** As recompensas recusadas com "Agora não" nesta sessão, por carreira, temporada, etapa e tipo. */
const notNow = new Set<string>();

export function notNowKey(kind: RewardedKind, careerId: string, season: number, round: number): string {
  return `${careerId}:${season}:${round}:${kind}`;
}

/** "Agora não": o pedido some até a próxima etapa (ou até o jogo ser aberto de novo). */
export function useNotNow(key: string): [boolean, () => void] {
  // O estado só serve para desenhar de novo; quem guarda a recusa é o conjunto (vale com a tela remontada).
  const [dismissed, setDismissed] = useState<string | null>(null);
  const dismiss = useCallback(() => {
    notNow.add(key);
    setDismissed(key);
  }, [key]);
  return [dismissed === key || notNow.has(key), dismiss];
}
