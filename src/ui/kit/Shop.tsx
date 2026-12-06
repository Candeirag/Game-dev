/**
 * Peças da loja (Fase 9): a etiqueta de preço, o cartão de produto e a tarja do modo de teste.
 *
 * - `PriceTag`: o preço de verdade, em dinheiro de verdade. O texto vem pronto da loja do aparelho
 *   (ou, no modo de teste, da loja simulada, com o preço de referência): este arquivo não formata
 *   valor nenhum e não usa o formatador do dinheiro do jogo, para os dois nunca se confundirem. O
 *   rótulo "Preço" vai sempre junto, separado do que a compra entrega.
 * - `ShopCard`: um produto. A prévia, o nome, a lista fixa do que entrega (o jogador vê tudo antes
 *   de comprar), o preço e o estado, sempre em palavra e ícone: à venda, comprado, em uso ou
 *   bloqueado pelos responsáveis. Sem contagem regressiva, selo de oferta nem preço riscado.
 * - `SandboxBanner`: a tarja "Modo de teste: nada é cobrado", que acompanha toda tela de compra
 *   enquanto a loja for simulada.
 */
import { Check, CircleCheck, FlaskConical, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, type ButtonVariant } from './Button';
import { Chip } from './Chip';
import { cx } from './cx';
import { LowerThird } from './LowerThird';

export function PriceTag({
  price,
  label = 'Preço',
  reference = false,
  size = 'md',
  className,
}: {
  /** O texto do preço como a loja informa ("R$ 4,90"); null enquanto a loja não respondeu. */
  price: string | null;
  label?: string;
  /** Modo de teste: o preço é o de referência, e a etiqueta diz isso. */
  reference?: boolean;
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <div className="text-2xs font-semibold uppercase tracking-wider text-ink-300">{label}</div>
      {price === null ? (
        <div className="text-sm font-semibold text-ink-200">Indisponível agora</div>
      ) : (
        <div className={cx('whitespace-nowrap font-display font-semibold leading-none text-ink-100', size === 'lg' ? 'text-3xl' : 'text-2xl')}>{price}</div>
      )}
      {reference && price !== null && (
        <div className="mt-1 flex items-center gap-1 text-2xs text-ink-300">
          <FlaskConical size={12} strokeWidth={2.25} aria-hidden className="shrink-0" />
          Preço de referência do modo de teste
        </div>
      )}
    </div>
  );
}

export type ShopCardState = 'available' | 'owned' | 'equipped' | 'blocked';

export interface ShopCardAction {
  label: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** O padrão é o botão secundário: numa grade de produtos, nenhum cartão grita mais que o outro. */
  variant?: ButtonVariant;
}

const STATE_CHIP: Record<Exclude<ShopCardState, 'available'>, ReactNode> = {
  owned: (
    <Chip size="sm" tone="good" icon={<Check size={12} strokeWidth={3} aria-hidden className="shrink-0" />}>
      Comprado
    </Chip>
  ),
  equipped: (
    <Chip size="sm" tone="accent" icon={<CircleCheck size={12} strokeWidth={2.5} aria-hidden className="shrink-0" />}>
      Em uso
    </Chip>
  ),
  blocked: (
    <Chip size="sm" tone="attention" icon={<Lock size={12} strokeWidth={2.5} aria-hidden className="shrink-0" />}>
      Bloqueado
    </Chip>
  ),
};

export function ShopCard({
  preview,
  kind,
  name,
  description,
  includes,
  includesLabel = 'O que entrega',
  price,
  priceReference = false,
  state,
  action,
  secondaryAction,
  note,
  className,
}: {
  /** A prévia do item (o piloto desenhado, a pintura, um ícone). */
  preview?: ReactNode;
  /** O tipo do produto, em palavra ("Capacete", "Coleção"). */
  kind?: ReactNode;
  name: ReactNode;
  description?: ReactNode;
  /** Lista fixa do que a compra entrega, mostrada antes de comprar. */
  includes: readonly ReactNode[];
  includesLabel?: string;
  /** O preço como a loja informa; some quando o produto já é do jogador. */
  price: string | null;
  priceReference?: boolean;
  state: ShopCardState;
  action?: ShopCardAction;
  secondaryAction?: ShopCardAction;
  /** Uma linha de apoio acima das ações (quantos pacotes restam, por que o botão está parado). */
  note?: ReactNode;
  className?: string;
}) {
  const mine = state === 'owned' || state === 'equipped';
  return (
    <article className={cx('chamfer p-px', state === 'equipped' ? 'bg-apex-400/80' : 'bg-ink-700', className)}>
      <div className="chamfer flex h-full flex-col gap-2 bg-ink-900 p-4">
        <div className="flex items-start gap-4">
          {preview && <div className="grid h-16 w-16 shrink-0 place-items-center bg-ink-850 shadow-frame">{preview}</div>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              {kind ? <span className="text-2xs font-semibold uppercase tracking-wider text-ink-300">{kind}</span> : <span />}
              {state !== 'available' && STATE_CHIP[state]}
            </div>
            <h3 className="mt-1 font-display text-lg font-semibold uppercase leading-tight tracking-[0.03em] text-ink-100">{name}</h3>
            {description && <p className="mt-1 text-xs leading-snug text-ink-300">{description}</p>}
          </div>
        </div>
        {includes.length > 0 && (
          <div>
            <div className="text-2xs font-semibold uppercase tracking-wider text-ink-300">{includesLabel}</div>
            <ul className="mt-1 space-y-1">
              {includes.map((line, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a lista do que o produto entrega é fixa
                <li key={index} className="flex items-start gap-1 text-xs leading-snug text-ink-200">
                  <Check size={12} strokeWidth={3} aria-hidden className="mt-px shrink-0 text-ink-300" />
                  <span className="min-w-0">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {state === 'blocked' && (
          <p className="flex items-start gap-1 text-xs font-semibold leading-snug text-gold-400">
            <Lock size={14} strokeWidth={2.5} aria-hidden className="mt-px shrink-0" />
            Compras bloqueadas pelos responsáveis neste aparelho.
          </p>
        )}
        {note && <p className="text-xs leading-snug text-ink-300">{note}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
          {mine ? <span /> : <PriceTag price={price} reference={priceReference} />}
          {(action || secondaryAction) && (
            <div className="flex flex-wrap gap-2">
              {secondaryAction && (
                <Button variant={secondaryAction.variant ?? 'secondary'} disabled={secondaryAction.disabled} onClick={secondaryAction.onClick}>
                  {secondaryAction.label}
                </Button>
              )}
              {action && (
                <Button variant={action.variant ?? 'secondary'} disabled={action.disabled} onClick={action.onClick}>
                  {action.label}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** A tarja do modo de teste: âmbar, com o frasco e a frase, para ninguém achar que a compra é de verdade. */
export function SandboxBanner({
  detail = 'As compras e os anúncios desta versão são simulados dentro do jogo.',
  className,
}: {
  detail?: ReactNode;
  className?: string;
}) {
  return (
    <LowerThird
      tone="attention"
      compact
      wrap
      icon={<FlaskConical size={18} strokeWidth={2.25} aria-hidden className="shrink-0 text-gold-400" />}
      title="Modo de teste: nada é cobrado"
      detail={detail}
      className={className}
    />
  );
}
