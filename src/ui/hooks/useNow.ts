import { useEffect, useState } from 'react';

/**
 * A hora do relógio, atualizada uma vez por segundo enquanto `active` (o bloqueio do PIN, a contagem
 * do anúncio de teste). Parado, o relógio não roda: nada redesenha a tela à toa. A interface pode
 * ler o relógio; o motor, a persistência e a configuração recebem a data pronta.
 */
export function useNow(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [active, intervalMs]);
  // No primeiro desenho depois de ligar, o estado ainda é o da última parada: vale a hora de agora.
  return active ? Math.max(now, Date.now()) : now;
}
