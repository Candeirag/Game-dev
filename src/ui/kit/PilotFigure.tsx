/**
 * O piloto e as pinturas desenhados pelo jogo (Fase 9), em SVG: nenhuma imagem de fora.
 *
 * - `PilotFigure`: o piloto de frente, com o capacete e o macacão pintados.
 * - `LiveryPreview`: a pintura no kart ou no carro, vistos de cima com o bico para a direita, como
 *   na corrida.
 * - `CelebrationPreview`: a comemoração, parada. É o mesmo desenho no pódio do fim da corrida
 *   (`PodiumLook`, em `src/ui/shop/PlayerFigure.tsx`), que só entra com a transição de entrada do
 *   jogo: com menos movimento, só esmaece. Não há tela de comemoração animada.
 *
 * O desenho sai do dado puro de cada item (`src/data/shop.ts`): uma paleta de duas ou três cores e
 * um padrão com nome (faixa, metades, chama, xadrez). O capacete aceita também os enfeites dos
 * capacetes das conquistas (estrela, gotas, divisa), por `helmetPaint`. Com `null`, vale o padrão
 * do jogo: grafite com o vermelho de destaque.
 *
 * As cores dos itens são de pintura, como as das equipes: não passam pelos tokens. O traço em volta
 * de cada peça usa a cor do texto, clara sobre as chapas escuras, para uma pintura escura não sumir.
 * Com `label`, o desenho é uma imagem com nome para o leitor de tela; sem ele, é enfeite ao lado de
 * um texto que já diz o que é.
 * Os desenhos servem pequenos (48 px, no cartão da loja) e grandes (160 px, na prévia): as formas
 * são poucas e cheias, sem detalhe que vire borrão.
 */
import { type CSSProperties, type ReactNode, useId } from 'react';
import type { HelmetDesign, HelmetPattern } from '@/data/cosmetics';
import type { ShopCelebration, ShopColors, ShopPaint, ShopPattern } from '@/data/shop';
import { cx } from './cx';

/** Os padrões que o capacete sabe desenhar: os da loja e os enfeites das conquistas. */
export type FigurePattern = ShopPattern | HelmetPattern;

export interface FigurePaint {
  pattern: FigurePattern;
  colors: ShopColors;
}

/** O visual de quem não equipou nada: as cores do jogo. */
export const DEFAULT_HELMET_PAINT: FigurePaint = {
  pattern: 'stripe',
  colors: { base: 'var(--color-ink-200)', accent: 'var(--color-apex-500)', detail: null },
};
export const DEFAULT_SUIT_PAINT: ShopPaint = {
  pattern: 'stripe',
  colors: { base: 'var(--color-ink-600)', accent: 'var(--color-apex-500)', detail: 'var(--color-ink-200)' },
};
export const DEFAULT_LIVERY_PAINT: ShopPaint = {
  pattern: 'stripe',
  colors: { base: 'var(--color-ink-300)', accent: 'var(--color-apex-500)', detail: null },
};

/** A pintura de um capacete das conquistas; null para o capacete de sempre (sem cor própria). */
export function helmetPaint(design: Pick<HelmetDesign, 'shell' | 'stripe' | 'pattern'>): FigurePaint | null {
  if (!design.shell) return null;
  return { pattern: design.pattern, colors: { base: design.shell, accent: design.stripe ?? '#ffffff', detail: null } };
}

/* Partes que não são pintura: pneus, asas, assoalho, viseira. */
const RUBBER = '#14171c';
const CARBON = '#2a303a';
const VISOR = '#0c0e12';

type Part = 'helmet' | 'suit' | 'car' | 'kart';

/** A cor entra por estilo, não por atributo: assim vale também uma variável do tema (`var(--color-…)`). */
function fill(color: string): CSSProperties {
  return { fill: color };
}

/** Um `id` que serve dentro de `url(#…)`: o do React, só com letras e números. */
function useSvgId(): string {
  return `fig${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/* ---------------- Formas ---------------- */

const HELMET_SHELL = 'M24 36C24 18 34 8 48 8s24 10 24 28v10c0 10-10 16-24 16S24 56 24 46z';
const HELMET_VISOR = 'M29 30c0-3 4-5 19-5s19 2 19 5v8c0 4-6 6-19 6s-19-2-19-6z';
const SUIT_TORSO = 'M6 96V80c0-10 8-16 22-18l10-2h20l10 2c14 2 22 8 22 18v16z';

const CAR_BODY = 'M12 25l14-2 14-8h26l8 8 26 3.5 12 1.5q3 2 0 4l-12 1.5-26 3.5-8 8H40l-14-8-14-2z';
/* As peças pintadas do kart: as duas laterais, a carenagem do bico e a do volante. */
const KART_PANELS = 'M38 17l4-10h30l6 10zM38 43l4 10h30l6-10zM88 20h10q12 2 12 10t-12 10H88q4-10 0-20zM70 23l10 2v10l-10 2z';

/** Onde entra a segunda cor (e o detalhe) de cada padrão, em cada peça. As formas são recortadas pela peça. */
function patternShapes(part: Part, paint: FigurePaint, checkerId: string): ReactNode {
  const { accent, detail } = paint.colors;
  const a = fill(accent);
  const d = detail ? fill(detail) : null;
  const checker = { fill: `url(#${checkerId})` };
  switch (paint.pattern) {
    case 'stripe':
      if (part === 'helmet')
        return (
          <>
            <rect x="42" y="0" width="12" height="70" style={a} />
            {d && <path d="M39.5 0h2v70h-2zM54.5 0h2v70h-2z" style={d} />}
          </>
        );
      if (part === 'suit')
        return (
          <>
            <rect x="0" y="74" width="96" height="9" style={a} />
            {d && <rect x="0" y="85" width="96" height="2" style={d} />}
          </>
        );
      // No kart, a faixa do meio só aparece no bico: as laterais ganham a delas.
      return (
        <>
          <rect x="0" y="27" width="120" height="6" style={a} />
          {part === 'kart' && <path d="M0 10h120v4H0zM0 46h120v4H0z" style={a} />}
          {d && <path d="M0 25.5h120v1.5H0zM0 33h120v1.5H0z" style={d} />}
        </>
      );
    case 'halves':
      if (part === 'helmet' || part === 'suit')
        return (
          <>
            <rect x="48" y="0" width="48" height="96" style={a} />
            {d && <rect x="47" y="0" width="2" height="96" style={d} />}
          </>
        );
      return (
        <>
          <rect x="0" y="30" width="120" height="30" style={a} />
          {d && <rect x="0" y="29" width="120" height="2" style={d} />}
        </>
      );
    case 'flame':
      if (part === 'helmet')
        return (
          <>
            <path d="M24 62V40c2-6 2-12 5-20 2 6 5 8 6 12 1-8 3-16 6-22 1 8 5 12 6 18 2-6 4-11 8-15 1 7 4 11 5 17 2-4 4-7 7-10 1 6 4 12 5 20v22z" style={a} />
            {d && <path d="M30 62c0-8 4-10 6-15 2 5 5 6 6 10 2-6 4-8 6-11 2 4 5 6 6 11 2-4 5-6 6-10 2 5 6 7 6 15z" style={d} />}
          </>
        );
      if (part === 'suit')
        return (
          <>
            <path
              d="M6 96V84c4-4 6-8 8-12 3 6 7 8 9 14 3-8 7-14 10-18 3 8 7 10 9 18 3-6 5-10 6-14 2 6 5 8 7 14 3-8 6-14 9-18 3 8 7 12 10 18 3-6 6-10 8-14 3 4 6 8 8 12v12z"
              style={a}
            />
            {d && <path d="M22 96c1-4 4-6 5-10 2 4 5 6 6 10zM42 96c1-5 4-7 6-12 2 5 5 7 6 12zM63 96c1-4 4-6 6-10 1 4 4 6 5 10z" style={d} />}
          </>
        );
      if (part === 'car')
        return (
          <>
            <path d="M118 10H88c-8 2-18 4-26 6 8 1 16 3 22 5-12 1-26 3-38 5 12 2 26 4 38 5-6 2-14 4-22 5 8 2 18 4 26 6h30z" style={a} />
            {d && <path d="M118 24H98c-10 2-22 4-34 6 12 2 24 4 34 6h20z" style={d} />}
          </>
        );
      return (
        <>
          <path
            d="M80 4H62c-6 4-10 6-16 8 6 1 10 3 16 6h18zM80 42H62c-6 3-10 5-16 6 6 2 10 4 16 8h18zM114 16h-14c-4 4-8 9-13 14 5 5 9 10 13 14h14z"
            style={a}
          />
          {d && <path d="M114 24h-8c-3 2-6 4-9 6 3 2 6 4 9 6h8z" style={d} />}
        </>
      );
    case 'checker':
      if (part === 'helmet')
        return (
          <>
            <rect x="0" y="0" width="96" height="96" style={checker} />
            {d && <rect x="0" y="49" width="96" height="5" style={d} />}
          </>
        );
      if (part === 'suit')
        return (
          <>
            <rect x="0" y="72" width="96" height="12" style={checker} />
            {d && <rect x="0" y="86" width="96" height="2" style={d} />}
          </>
        );
      return (
        <>
          <rect x="0" y="0" width="120" height="60" style={checker} />
          {d && <rect x="0" y="28.5" width="120" height="3" style={d} />}
        </>
      );
    // Os enfeites dos capacetes das conquistas: a faixa do queixo e o desenho no alto da casca.
    case 'star':
      return (
        <>
          <rect x="0" y="48" width="96" height="6" style={a} />
          <path d="M48 9l2.4 5 5.4.6-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.6z" style={a} />
        </>
      );
    case 'drops':
      return (
        <>
          <rect x="0" y="48" width="96" height="6" style={a} />
          <circle cx="38" cy="17" r="3" style={a} />
          <circle cx="49" cy="13" r="3" style={a} />
          <circle cx="59" cy="18" r="3" style={a} />
        </>
      );
    case 'chevron':
      return (
        <>
          <rect x="0" y="48" width="96" height="6" style={a} />
          <path d="M34 20l14-9 14 9v-5L48 6l-14 9z" style={a} />
        </>
      );
  }
}

/** Uma peça pintada: a cor de fundo, o padrão recortado pela forma e o traço por cima. */
function Painted({ part, shape, paint, id, cell }: { part: Part; shape: string; paint: FigurePaint; id: string; cell: number }) {
  const clipId = `${id}-${part}`;
  const checkerId = `${id}-${part}-x`;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={shape} />
        </clipPath>
        {paint.pattern === 'checker' && (
          <pattern id={checkerId} width={cell * 2} height={cell * 2} patternUnits="userSpaceOnUse">
            <rect width={cell} height={cell} style={fill(paint.colors.accent)} />
            <rect x={cell} y={cell} width={cell} height={cell} style={fill(paint.colors.accent)} />
          </pattern>
        )}
      </defs>
      <path d={shape} style={fill(paint.colors.base)} />
      <g clipPath={`url(#${clipId})`}>{patternShapes(part, paint, checkerId)}</g>
      <path d={shape} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  );
}

/* ---------------- Piloto ---------------- */

export function PilotFigure({
  helmet,
  suit,
  size = 96,
  label,
  className,
}: {
  /** A pintura do capacete (um item da loja, ou `helmetPaint` de um capacete das conquistas); null: o padrão. */
  helmet: FigurePaint | null;
  /** A pintura do macacão; null: o padrão. */
  suit: ShopPaint | null;
  /** Lado do desenho, em px. */
  size?: number;
  label?: string;
  className?: string;
}) {
  const id = useSvgId();
  const suitPaint = suit ?? DEFAULT_SUIT_PAINT;
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      fill="currentColor"
      className={cx('shrink-0 text-ink-200', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Painted part="suit" shape={SUIT_TORSO} paint={suitPaint} id={id} cell={6} />
      {/* A gola, na cor do detalhe: separa o macacão do capacete também quando os dois têm a mesma cor. */}
      <path d="M36 61h24v4c0 4-24 4-24 0z" style={fill(suitPaint.colors.detail ?? suitPaint.colors.accent)} stroke="currentColor" strokeWidth="1" />
      <Painted part="helmet" shape={HELMET_SHELL} paint={helmet ?? DEFAULT_HELMET_PAINT} id={id} cell={6} />
      <path d={HELMET_VISOR} style={fill(VISOR)} stroke="currentColor" strokeWidth="1" />
      {/* O reflexo da viseira. */}
      <path d="M33 30c4-2 9-2.6 14-2.6" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/* ---------------- Pintura do kart e do carro ---------------- */

function Tyre({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return <rect x={x} y={y} width={width} height={height} rx="3" style={fill(RUBBER)} stroke="currentColor" strokeWidth="1" />;
}

export function LiveryPreview({
  vehicle,
  livery,
  helmet = null,
  size = 96,
  label,
  className,
}: {
  vehicle: 'kart' | 'car';
  /** A pintura (um item da loja); null: o padrão. */
  livery: ShopPaint | null;
  /** A cor do capacete do piloto, visto de cima; null: o padrão. */
  helmet?: FigurePaint | null;
  /** Largura do desenho, em px (a altura é a metade). */
  size?: number;
  label?: string;
  className?: string;
}) {
  const id = useSvgId();
  const paint = livery ?? DEFAULT_LIVERY_PAINT;
  const helmetColor = (helmet ?? DEFAULT_HELMET_PAINT).colors.base;
  return (
    <svg
      viewBox="0 0 120 60"
      width={size}
      height={size / 2}
      fill="currentColor"
      className={cx('shrink-0 text-ink-300', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {vehicle === 'car' ? (
        <>
          {/* Asa traseira e asa dianteira. */}
          <rect x="4" y="12" width="9" height="36" rx="1.5" style={fill(RUBBER)} stroke="currentColor" strokeWidth="1" />
          <rect x="102" y="9" width="8" height="42" rx="1.5" style={fill(RUBBER)} stroke="currentColor" strokeWidth="1" />
          {/* Braços da suspensão. */}
          <path d="M90 18l-2 8M90 42l-2-8M27 18l2 6M27 42l-2-6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <Tyre x={16} y={5} width={20} height={13} />
          <Tyre x={16} y={42} width={20} height={13} />
          <Tyre x={82} y={7} width={16} height={11} />
          <Tyre x={82} y={42} width={16} height={11} />
          <Painted part="car" shape={CAR_BODY} paint={paint} id={id} cell={5} />
          <ellipse cx="58" cy="30" rx="10" ry="5.5" style={fill(VISOR)} />
          <circle cx="56" cy="30" r="4.5" style={fill(helmetColor)} stroke="currentColor" strokeWidth="1" />
        </>
      ) : (
        <>
          {/* Para-choque traseiro, assoalho e eixos. */}
          <rect x="7" y="14" width="5" height="32" rx="2" style={fill(RUBBER)} stroke="currentColor" strokeWidth="1" />
          <path d="M20 21h62l14 5v8l-14 5H20z" style={fill(CARBON)} stroke="currentColor" strokeWidth="1" />
          <Tyre x={14} y={3} width={20} height={13} />
          <Tyre x={14} y={44} width={20} height={13} />
          <Tyre x={84} y={5} width={15} height={11} />
          <Tyre x={84} y={44} width={15} height={11} />
          <Painted part="kart" shape={KART_PANELS} paint={paint} id={id} cell={5} />
          {/* Banco, volante e o capacete do piloto. */}
          <path d="M30 22h20q6 8 0 16H30q-4-8 0-16z" style={fill(VISOR)} />
          <path d="M64 25v10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="46" cy="30" r="6.5" style={fill(helmetColor)} stroke="currentColor" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}

/* ---------------- Comemoração ---------------- */

/** Papéis de confete: posição, giro e qual cor da paleta (0 fundo, 1 desenho, 2 detalhe). */
const CONFETTI = [
  [8, 7, 20, 0],
  [20, 14, -30, 1],
  [33, 6, 45, 2],
  [41, 16, 10, 0],
  [13, 26, 60, 2],
  [27, 24, -15, 0],
  [38, 30, 35, 1],
  [7, 39, -40, 1],
  [21, 38, 25, 2],
  [34, 41, -60, 0],
] as const;

/** Faíscas: centro e tamanho. */
const SPARKS = [
  [12, 34, 5],
  [24, 18, 8],
  [36, 30, 6],
  [38, 11, 4],
  [10, 12, 3],
] as const;

/** Uma faísca: estrela de quatro pontas, com as pontas em `r` e a cintura fina. */
function sparkPoints(x: number, y: number, r: number): string {
  const waist = r * 0.28;
  return [
    [x, y - r],
    [x + waist, y - waist],
    [x + r, y],
    [x + waist, y + waist],
    [x, y + r],
    [x - waist, y + waist],
    [x - r, y],
    [x - waist, y - waist],
  ]
    .map((point) => point.join(','))
    .join(' ');
}

export function CelebrationPreview({
  celebration,
  size = 48,
  label,
  className,
}: {
  celebration: ShopCelebration;
  /** Lado do desenho, em px. */
  size?: number;
  label?: string;
  className?: string;
}) {
  const id = useSvgId();
  const { base, accent, detail } = celebration.colors;
  const palette = [base, accent, detail ?? base] as const;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="currentColor"
      className={cx('shrink-0 text-ink-200', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {celebration.effect === 'confetti' &&
        CONFETTI.map(([x, y, turn, color]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="6" height="3.5" rx="0.5" transform={`rotate(${turn} ${x + 3} ${y + 1.75})`} style={fill(palette[color])} />
        ))}
      {celebration.effect === 'sparks' &&
        SPARKS.map(([x, y, r], index) => <polygon key={`${x}-${y}`} points={sparkPoints(x, y, r)} style={fill(palette[index % 2 === 0 ? 0 : 1])} />)}
      {celebration.effect === 'flag' && (
        <>
          <defs>
            <pattern id={`${id}-flag`} width="10" height="10" patternUnits="userSpaceOnUse" x="12" y="8">
              <rect width="5" height="5" style={fill(accent)} />
              <rect x="5" y="5" width="5" height="5" style={fill(accent)} />
            </pattern>
          </defs>
          <path d="M12 8h28v20H12z" style={fill(base)} />
          <path d="M12 8h28v20H12z" style={{ fill: `url(#${id}-flag)` }} stroke="currentColor" strokeWidth="1" />
          <path d="M11 6v36" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
