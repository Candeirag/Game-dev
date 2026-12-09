/**
 * Textos e contas pequenas da tela Responsáveis e do diálogo do PIN (Fase 9). Funções puras, para
 * os testes conferirem as frases sem desenhar nada. As regras (quantas tentativas, quanto tempo de
 * bloqueio, quanto tempo de espera) moram em `GUARDIAN_RULES` (`src/config/store.ts`) e em
 * `src/persistence/guardian.ts`; aqui só se escreve o que elas decidiram.
 */
import type { AdsRule, AgeBand, PurchaseRule } from '@/persistence/guardian';
import { counted, pluralWord } from '@/domain/text';

/** Segundos inteiros que faltam até `iso` (arredondados para cima; zero se já passou ou se não há data). */
export function secondsUntil(iso: string | null, nowMs: number): number {
  if (iso === null) return 0;
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / 1000));
}

/** O tempo que falta, em palavras: "45 segundos", "1 minuto e 5 segundos", "3 horas e 20 minutos". */
export function waitText(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  if (total < 60) return counted(total, 'segundo', 'segundos');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) return minutes > 0 ? `${counted(hours, 'hora', 'horas')} e ${counted(minutes, 'minuto', 'minutos')}` : counted(hours, 'hora', 'horas');
  return rest > 0 ? `${counted(minutes, 'minuto', 'minutos')} e ${counted(rest, 'segundo', 'segundos')}` : counted(minutes, 'minuto', 'minutos');
}

/** PIN bloqueado por tentativas erradas, com a contagem em texto. */
export function lockedText(seconds: number): string {
  return seconds > 0
    ? `Tentativas erradas demais. O PIN volta a ser aceito em ${waitText(seconds)}.`
    : 'O bloqueio acabou: o PIN já pode ser digitado de novo.';
}

/** PIN errado: quantas tentativas restam antes do bloqueio. */
export function wrongPinText(attemptsLeft: number): string {
  return `PIN errado. ${pluralWord(attemptsLeft, 'Resta', 'Restam')} ${counted(attemptsLeft, 'tentativa', 'tentativas')} antes do bloqueio.`;
}

export const PURCHASE_RULE_LABEL: Readonly<Record<PurchaseRule, string>> = {
  ask: 'Pedir o PIN',
  allowed: 'Liberar',
  blocked: 'Bloquear',
};

export const PURCHASE_RULE_DETAIL: Readonly<Record<PurchaseRule, string>> = {
  ask: 'Toda compra pede o PIN dos responsáveis.',
  allowed: 'As compras não pedem o PIN.',
  blocked: 'Nenhuma compra: a loja do jogo recusa.',
};

export const ADS_RULE_LABEL: Readonly<Record<AdsRule, string>> = {
  allowed: 'Permitir',
  blocked: 'Bloquear',
};

export const ADS_RULE_DETAIL: Readonly<Record<AdsRule, string>> = {
  allowed: 'Os anúncios podem aparecer, se forem aceitos em Privacidade e anúncios.',
  blocked: 'Nenhum anúncio aparece, nem os que dão recompensa.',
};

/** A faixa de idade que a loja informou, em palavras. */
export const AGE_BAND_LABEL: Readonly<Record<AgeBand, string>> = {
  child: 'Criança (até 12 anos)',
  teen: 'Adolescente (13 a 17 anos)',
  adult: 'Adulto (18 anos ou mais)',
  unknown: 'A loja não informou',
};

/** Como as compras estão hoje, juntando a regra dos responsáveis e a idade (o que `purchaseGate` decide). */
export function purchaseGateText(gate: 'free' | 'needs-pin' | 'needs-setup' | 'blocked'): string {
  switch (gate) {
    case 'blocked':
      return 'Hoje: as compras estão bloqueadas.';
    case 'needs-pin':
      return 'Hoje: cada compra pede o PIN.';
    case 'needs-setup':
      return 'Hoje: a loja não confirmou um adulto, então um responsável precisa criar o PIN antes da primeira compra.';
    case 'free':
      return 'Hoje: as compras não pedem o PIN.';
  }
}
