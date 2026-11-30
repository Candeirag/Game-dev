/**
 * A imagem do momento marcante (Fase 7): o mesmo cartão da tela, desenhado num canvas de 1200 × 630
 * (o formato das prévias de link e das redes) para salvar ou compartilhar.
 *
 * As cores e as fontes saem dos tokens (`src/ui/tokens.css`), lidas da página na hora do desenho:
 * nada de cor solta. A cor da equipe é a da pintura, como na tela, e vem sempre com o nome escrito.
 */
import type { Milestone } from '@/domain/schemas';
import { MILESTONE_INFO } from '@/data/awards';
import { CATEGORY_NAMES } from '@/domain/categoryNames';

export const SHARE_IMAGE = { width: 1200, height: 630 } as const;

/** Valor de um token de cor da página (com reserva, para quando não há página: testes). */
function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
  return value || fallback;
}

function font(name: 'display' | 'sans'): string {
  const fallback = name === 'display' ? '"Barlow Condensed", "Arial Narrow", sans-serif' : '"Inter", system-ui, sans-serif';
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(`--font-${name}`).trim() || fallback;
}

/** Corta o texto com reticências para caber na largura. */
function clipText(g: CanvasRenderingContext2D, text: string, width: number): string {
  if (g.measureText(text).width <= width) return text;
  let out = text;
  while (out.length > 1 && g.measureText(`${out}…`).width > width) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Quebra o texto em linhas que cabem na largura (no máximo `max`). */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length > max ? [...lines.slice(0, max - 1), clipText(g, lines.slice(max - 1).join(' '), width)] : lines;
}

/** Texto da data, do campeonato e da pista, como na tela. */
export function milestoneMeta(milestone: Milestone, trackName: string | null): string {
  return [String(milestone.year), CATEGORY_NAMES[milestone.categoryId].name, trackName].filter(Boolean).join(' · ');
}

/** Desenha o cartão no canvas (que deve ter o tamanho de SHARE_IMAGE). */
export function drawMilestone(canvas: HTMLCanvasElement, milestone: Milestone, trackName: string | null): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const { width: w, height: h } = SHARE_IMAGE;
  canvas.width = w;
  canvas.height = h;
  const info = MILESTONE_INFO[milestone.kind];
  const bg = token('ink-950', '#0d1014');
  const panel = token('ink-900', '#1d222a');
  const line = token('ink-700', '#3a4350');
  const text = token('ink-100', '#f1f3f6');
  const soft = token('ink-300', '#b5bdc8');
  const accent = token('apex-400', '#ff6250');
  const display = font('display');
  const sans = font('sans');

  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // Chapa chanfrada com moldura.
  const m = 40;
  const c = 36;
  const chapa = (inset: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(m + inset + c, m + inset);
    g.lineTo(w - m - inset, m + inset);
    g.lineTo(w - m - inset, h - m - inset - c);
    g.lineTo(w - m - inset - c, h - m - inset);
    g.lineTo(m + inset, h - m - inset);
    g.lineTo(m + inset, m + inset + c);
    g.closePath();
    g.fill();
  };
  chapa(0, line);
  chapa(2, panel);
  // Listras diagonais à direita, como nas telas.
  g.save();
  g.globalAlpha = 0.06;
  g.fillStyle = text;
  for (let x = w - 420; x < w; x += 28) {
    g.beginPath();
    g.moveTo(x, m + 2);
    g.lineTo(x + 10, m + 2);
    g.lineTo(x - 150, h - m - 2);
    g.lineTo(x - 160, h - m - 2);
    g.closePath();
    g.fill();
  }
  g.restore();
  // Faixa da cor da equipe.
  g.fillStyle = milestone.teamColor;
  g.fillRect(m + 2, m + c + 2, 14, h - 2 * m - c - 4);

  const x = m + 64;
  const textWidth = w - x - m - 64;
  g.textBaseline = 'alphabetic';
  g.fillStyle = accent;
  g.font = `600 26px ${sans}`;
  g.fillText(clipText(g, info.eyebrow.toUpperCase(), textWidth), x, 128);
  g.fillStyle = text;
  g.font = `700 92px ${display}`;
  const titleLines = wrap(g, info.title.toUpperCase(), textWidth, 2);
  for (const [i, t] of titleLines.entries()) g.fillText(t, x, 222 + i * 86);
  let y = 222 + (titleLines.length - 1) * 86 + 86;
  g.font = `600 52px ${display}`;
  g.fillText(clipText(g, milestone.name.toUpperCase(), textWidth), x, y);
  y += 48;
  g.fillStyle = milestone.teamColor;
  g.fillRect(x, y - 24, 8, 30);
  g.fillStyle = soft;
  g.font = `500 28px ${sans}`;
  g.fillText(clipText(g, milestone.teamName, textWidth - 24), x + 22, y);
  y += 50;
  g.fillStyle = text;
  g.font = `500 30px ${sans}`;
  for (const t of wrap(g, milestone.detail, textWidth, 2)) {
    g.fillText(t, x, y);
    y += 40;
  }
  g.fillStyle = soft;
  g.font = `500 24px ${sans}`;
  g.fillText(clipText(g, milestoneMeta(milestone, trackName), textWidth), x, h - m - 40);
  g.textAlign = 'right';
  g.fillStyle = accent;
  g.font = `700 30px ${display}`;
  g.fillText('APEX MOTORSPORT DYNASTY', w - m - 64, h - m - 40);
  g.textAlign = 'left';
}

/** O cartão em PNG. Espera as fontes do jogo carregarem antes de desenhar. */
export async function milestoneImage(milestone: Milestone, trackName: string | null): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    await Promise.all([document.fonts.load(`700 92px "Barlow Condensed"`), document.fonts.load(`500 28px "Inter"`)]);
  } catch {
    // Sem as fontes, o desenho usa as de reserva.
  }
  const canvas = document.createElement('canvas');
  drawMilestone(canvas, milestone, trackName);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

/** Nome do arquivo da imagem: "apex-primeira-vitoria-2031.png". */
export function milestoneFileName(milestone: Milestone): string {
  const slug = MILESTONE_INFO[milestone.kind].title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `apex-${slug}-${milestone.year}.png`;
}
