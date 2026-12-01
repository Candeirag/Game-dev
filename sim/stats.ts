/** Contas estatísticas simples do simulador: sempre com o mesmo resultado para os mesmos dados. */

export const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
export const mean = (values: readonly number[]) => (values.length ? sum(values) / values.length : 0);

/** Percentil pelo método do posto mais próximo (0,5 = mediana). */
export function percentile(values: readonly number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1))] ?? 0;
}

/** O posto de cada valor (1 = o menor); valores empatados ficam com a média dos postos que ocupam. */
export function ranks(values: readonly number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index);
  const out = new Array<number>(values.length).fill(0);
  for (let start = 0; start < order.length; ) {
    let end = start;
    while (end + 1 < order.length && order[end + 1]?.value === order[start]?.value) end++;
    // Postos de `start + 1` a `end + 1`, todos com a média.
    const rank = (start + end) / 2 + 1;
    for (let i = start; i <= end; i++) {
      const item = order[i];
      if (item) out[item.index] = rank;
    }
    start = end + 1;
  }
  return out;
}

/**
 * Correlação de postos de Spearman entre duas listas do mesmo tamanho: de −1 (quando uma sobe, a
 * outra sempre desce) a +1. É a correlação de Pearson dos postos, com empates no posto médio. Devolve
 * null quando não dá para medir: menos de dois pares, ou uma das listas sem variação.
 */
export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length) throw new Error('A correlação precisa de duas listas do mesmo tamanho.');
  if (xs.length < 2) return null;
  const rx = ranks(xs);
  const ry = ranks(ys);
  const mx = mean(rx);
  const my = mean(ry);
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let i = 0; i < rx.length; i++) {
    const dx = (rx[i] ?? 0) - mx;
    const dy = (ry[i] ?? 0) - my;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  return varianceX === 0 || varianceY === 0 ? null : covariance / Math.sqrt(varianceX * varianceY);
}
