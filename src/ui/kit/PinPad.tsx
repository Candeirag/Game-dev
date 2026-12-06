/**
 * Teclado de PIN (controle dos responsáveis): os dez algarismos e o apagar, em teclas de 44 px com
 * 8 px entre elas.
 *
 * - Os dígitos nunca aparecem: cada um vira um ponto cheio. O leitor de tela ouve só quantos já
 *   foram digitados.
 * - Funciona com teclado físico (algarismos e Backspace), desde que o foco esteja no teclado ou
 *   numa tecla dele. Não usa `autofocus` nem campo de texto: nada rola a página e o teclado do
 *   aparelho não sobe. Dentro de um `Dialog`, `autoFocus` pede o foco ao diálogo, que o dá sem rolar.
 * - O erro e o bloqueio vêm em texto com ícone (triângulo, cadeado), não só na cor; bloqueado, as
 *   teclas ficam desativadas.
 * - Com espaço ao lado (tela deitada), os pontos ficam à esquerda e as teclas à direita, para o
 *   teclado caber em 390 px de altura. A troca segue a largura do próprio componente.
 *
 * O valor fica com quem usa (`value`/`onChange`): depois de um PIN errado, a tela zera o valor e
 * passa a mensagem em `error`.
 */
import { Delete, Lock, TriangleAlert } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useId } from 'react';
import { cx } from './cx';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;
export type PinDigit = (typeof DIGITS)[number];
export type PinKey = PinDigit | 'backspace';

/** A tecla do teclado físico que vale no PIN: um algarismo ou o apagar; qualquer outra, null. */
export function pinKeyFromKeyboard(key: string): PinKey | null {
  if (key === 'Backspace' || key === 'Delete') return 'backspace';
  return DIGITS.find((digit) => digit === key) ?? null;
}

/** O PIN depois de uma tecla: o algarismo entra enquanto couber; o apagar tira o último. */
export function pinAfterKey(value: string, key: PinKey, length: number): string {
  if (key === 'backspace') return value.slice(0, -1);
  return value.length >= length ? value : value + key;
}

const KEY =
  'chamfer-br grid min-h-11 w-16 place-items-center bg-ink-800 font-display text-2xl font-semibold leading-none text-ink-100 shadow-ring transition-colors hover:bg-ink-700 active:bg-ink-600 [--chamfer:var(--chamfer-sm)]';

export function PinPad({
  value,
  onChange,
  onComplete,
  length,
  label,
  hint,
  error,
  locked,
  disabled = false,
  autoFocus = false,
  className,
}: {
  /** Os dígitos já digitados. */
  value: string;
  onChange: (value: string) => void;
  /** Chamado quando o último dígito entra, com o PIN inteiro. */
  onComplete?: (pin: string) => void;
  /** Quantos dígitos o PIN tem (`GUARDIAN_RULES.PIN_LENGTH`). */
  length: number;
  /** O que se pede ("Digite o PIN dos responsáveis"). */
  label: ReactNode;
  hint?: ReactNode;
  /** PIN errado: a frase, com quantas tentativas restam. */
  error?: ReactNode;
  /** Bloqueio por tentativas demais: a frase, com o tempo que falta. As teclas ficam desativadas. */
  locked?: ReactNode;
  disabled?: boolean;
  /** Dentro de um `Dialog`: o foco entra no teclado quando o diálogo abre. */
  autoFocus?: boolean;
  className?: string;
}) {
  const labelId = useId();
  const messageId = useId();
  const off = disabled || Boolean(locked);
  const typed = Math.min(value.length, length);

  const press = (key: PinKey) => {
    if (off) return;
    const next = pinAfterKey(value, key, length);
    if (next === value) return;
    onChange(next);
    if (key !== 'backspace' && next.length === length) onComplete?.(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = pinKeyFromKeyboard(event.key);
    if (!key) return;
    // O Backspace não pode virar "voltar" do navegador, nem o algarismo rolar a página.
    event.preventDefault();
    press(key);
  };

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={messageId}
      // Foco só por programa (o diálogo) ou pelo toque: as teclas já estão na ordem do Tab.
      tabIndex={-1}
      data-autofocus={autoFocus ? '' : undefined}
      onKeyDown={onKeyDown}
      className={cx('group/pin @container outline-none', className)}
    >
      <div className="flex flex-col items-center gap-2 @sm:flex-row @sm:items-start @sm:justify-center @sm:gap-6">
        <div className="flex min-w-0 flex-col items-center gap-2 text-center @sm:flex-1 @sm:items-start @sm:text-left">
          <div id={labelId} className="text-sm font-semibold text-ink-100">
            {label}
          </div>
          {hint && <div className="text-xs leading-snug text-ink-300">{hint}</div>}
          <div aria-hidden className="flex gap-2 py-2">
            {Array.from({ length }, (_, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: as casas do PIN são fixas e sem identidade além da posição
                key={index}
                data-filled={index < typed}
                className={cx(
                  'h-4 w-4 rounded-full transition-colors',
                  index < typed ? 'bg-ink-100' : 'shadow-ring',
                  // A casa que espera o próximo dígito acende quando o teclado físico vale.
                  index === typed && !off && 'group-focus-within/pin:shadow-ring-accent',
                )}
              />
            ))}
          </div>
          <span className="sr-only" aria-live="polite">
            {typed} de {length} dígitos digitados
          </span>
          <div id={messageId} role="alert" className="min-h-10 text-xs font-semibold leading-snug text-gold-400">
            {locked ? (
              <span className="flex items-start gap-1">
                <Lock size={14} strokeWidth={2.5} aria-hidden className="mt-px shrink-0" />
                <span>{locked}</span>
              </span>
            ) : error ? (
              <span className="flex items-start gap-1">
                <TriangleAlert size={14} strokeWidth={2.5} aria-hidden className="mt-px shrink-0" />
                <span>{error}</span>
              </span>
            ) : null}
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-2">
          {DIGITS.slice(0, 9).map((digit) => (
            <button key={digit} type="button" disabled={off} onClick={() => press(digit)} className={KEY}>
              {digit}
            </button>
          ))}
          <span aria-hidden />
          <button type="button" disabled={off} onClick={() => press('0')} className={KEY}>
            0
          </button>
          <button type="button" disabled={off} onClick={() => press('backspace')} aria-label="Apagar o último dígito" className={KEY}>
            <Delete size={22} strokeWidth={2} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
