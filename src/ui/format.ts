/** Formatação para exibição. Não contém regras de jogo. */
import { KART_LAYOUTS, KART_LAYOUTS_CREDIT } from '@/data/kartLayouts';
import { CURRENCY_SYMBOL, formatMoney as formatAmount, type Currency } from '@/domain/money';

export function formatLap(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m > 0 ? `${m}:${s.toFixed(3).padStart(6, '0')}` : s.toFixed(3);
}

export function formatRaceTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatGap(seconds: number | null): string {
  if (seconds === null) return '-';
  if (seconds === 0) return 'Líder';
  return `+${seconds.toFixed(3)}`;
}

/** Diferença de tempo entre dois carros (ou duas voltas), sempre com sinal e três casas: +0.234, −1.050. */
export function formatInterval(seconds: number): string {
  return `${seconds < 0 ? '−' : '+'}${Math.abs(seconds).toFixed(3)}`;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  // Espaços inquebráveis: "7 mai" nunca fica com o dia numa linha e o mês na outra.
  return `${d}\u00a0${MONTHS[m - 1]}\u00a0${y}`;
}

/** O formatador da data e hora curtas, criado uma vez: montar um a cada chamada custa caro no celular. */
let dateTimeFormat: Intl.DateTimeFormat | null = null;

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  // O mesmo que `date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })`.
  dateTimeFormat ??= new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return dateTimeFormat.format(date);
}

export function formatRating(value: number): string {
  return Math.floor(value).toString();
}

/** Os formatadores de porcentagem, um por número de casas (criar um a cada chamada custa caro no celular). */
const percentFormats = new Map<number, Intl.NumberFormat>();

/**
 * Uma fração (0,14) em porcentagem para a tela ("14%"). Arredonda para no máximo `digits` casas
 * (padrão: nenhuma) e não escreve zeros sobrando ("0,1%", não "0,10%"). É o único jeito de a
 * interface escrever porcentagem a partir de uma fração: `fração * 100` solto deixa escapar o erro de
 * ponto flutuante ("14.000000000000002%").
 */
export function formatPercent(fraction: number, digits = 0): string {
  let format = percentFormats.get(digits);
  if (!format) {
    format = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits });
    percentFormats.set(digits, format);
  }
  // Sem "-0%": um valor que arredonda para zero sai como zero.
  const value = Number((fraction * 100).toFixed(digits));
  return `${format.format(value === 0 ? 0 : value)}%`;
}

export function signed(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(digits)}`;
}

/** Descrição textual das características da pista (apenas exibição). */
export function describeTyreWear(tyreWear: number): string {
  return tyreWear >= 1.15 ? 'alto' : tyreWear >= 0.95 ? 'médio' : 'baixo';
}

export function describeOvertaking(difficulty: number): string {
  return difficulty >= 0.5 ? 'difícil' : difficulty >= 0.4 ? 'média' : 'fácil';
}

export function describePower(powerSensitivity: number): string {
  return powerSensitivity >= 0.6 ? 'favorece o motor' : powerSensitivity <= 0.4 ? 'favorece o chassi' : 'equilibrada';
}

let displayCurrency: Currency = 'BRL';

/** Moeda em que a interface escreve os valores: a da carreira aberta (definida em App.tsx a cada mudança). */
export function setDisplayCurrency(currency: Currency): void {
  displayCurrency = currency;
}

/** Símbolo da moeda em uso, para rótulos como "Valor (R$)". */
export function currencySymbol(): string {
  return CURRENCY_SYMBOL[displayCurrency];
}

/** Valor na moeda da carreira para cartões e resumos: abreviado acima de 100 mil (R$ 1,25 mi) e completo abaixo disso. */
export function formatMoney(value: number, options: { compact?: boolean; sign?: boolean; decimals?: number } = {}): string {
  return formatMoneyAs(value, displayCurrency, options);
}

/** Valor completo, sem abreviar: para detalhes, tabelas e o extrato (R$ 1.250.000). Nos cartões vale `formatMoney`. */
export function formatMoneyFull(value: number, options: { sign?: boolean; decimals?: number } = {}): string {
  return formatMoneyAs(value, displayCurrency, { ...options, compact: false });
}

/** O mesmo, numa moeda dada (a tela de nova carreira ainda não tem carreira aberta). */
export function formatMoneyAs(value: number, currency: Currency, options: { compact?: boolean; sign?: boolean; decimals?: number } = {}): string {
  // Na tela, o valor não quebra de linha entre o símbolo, o número e o "mil"/"mi": espaço inquebrável.
  return formatAmount(value, currency, { ...options, compact: options.compact !== false }).replaceAll(' ', '\u00a0');
}

export function trackLocation(track: { city: string; state: string; country: string }): string {
  return `${track.city}, ${track.state || track.country}`;
}

/** Crédito da fonte do traçado, quando a licença pede que ele apareça junto do mapa (kartódromos reais). */
export function trackCredit(trackId: string): string | null {
  // O OpenStreetMap aceita a atribuição traduzida; a constante (gerada pelo script de importação) fica em inglês.
  return trackId in KART_LAYOUTS ? KART_LAYOUTS_CREDIT.replace('OpenStreetMap contributors', 'colaboradores do OpenStreetMap') : null;
}
