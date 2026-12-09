/**
 * A frase do bloqueio do PIN por tentativas erradas, contando de segundo em segundo enquanto vale
 * ("…volta a ser aceito em 45 segundos"). É um componente à parte para que só ele redesenhe a cada
 * segundo: posto dentro de uma tela grande (a Loja), um relógio no pai redesenharia a tela inteira.
 * A frase é a mesma dos diálogos de Responsáveis (`lockedText`).
 */
import { useNow } from '../hooks/useNow';
import { lockedText, secondsUntil } from './guardianText';

export function LockCountdown({ until }: { until: string }) {
  const now = useNow(true);
  return <>{lockedText(secondsUntil(until, now))}</>;
}
