/**
 * Diálogo modal: uma chapa por cima da tela, que trava o resto até ser respondida (confirmar uma
 * compra, pedir o PIN dos responsáveis, o cartão de consentimento, o anúncio de teste).
 *
 * - É um `role="dialog"` com `aria-modal`, nomeado pelo título. O foco entra no diálogo ao abrir,
 *   fica preso nele (Tab dá a volta) e volta para onde estava ao fechar. O resto da página fica
 *   `inert`: nada atrás do diálogo recebe toque, foco ou leitor de tela.
 * - Fecha com Esc e pelo botão de fechar. Tocar fora também fecha, a não ser com
 *   `dismissable={false}` (uma pergunta que precisa de resposta). Com `closable={false}` o botão
 *   aparece desativado e o Esc não faz nada, até a tela liberar (a contagem do anúncio de teste).
 * - As ações ficam no pé, todas com a mesma largura: aceitar e recusar têm o mesmo peso. Quem
 *   chama usa a mesma variante de botão nas duas quando a escolha é do jogador (comprar ou não,
 *   aceitar ou não os anúncios).
 * - `fullscreen`: ocupa a tela toda, com fundo opaco (o anúncio de teste).
 * - A camada é o token `--layer-dialog`, acima de todas as barras e gavetas das telas. Um diálogo
 *   aberto por cima de outro (o PIN sobre a confirmação de compra) fica com o Esc e o foco; o de
 *   baixo espera.
 * - Entra e sai esmaecendo, com um deslocamento curto (`--enter-shift`, que é zero para quem pede
 *   menos movimento: ali só esmaece).
 */
import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '../motion';
import { cx } from './cx';

const WIDTH = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' } as const;

/** O que recebe foco com Tab dentro do diálogo. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Para onde o Tab leva o foco dentro de um diálogo com `count` elementos focáveis: o índice do
 * próximo, dando a volta nas pontas. `current` é -1 quando o foco está no próprio diálogo (logo
 * depois de abrir) ou fora dele. Devolve null quando não há para onde ir (o foco fica no diálogo).
 */
export function dialogTabTarget(current: number, count: number, backwards: boolean): number | null {
  if (count <= 0) return null;
  if (current < 0) return backwards ? count - 1 : 0;
  return (current + (backwards ? count - 1 : 1)) % count;
}

/*
 * Diálogos abertos, do mais antigo ao mais novo, cada um com o elemento que tinha o foco quando
 * ele abriu. Só o último responde ao teclado.
 */
interface OpenDialog {
  root: HTMLElement;
  returnTo: HTMLElement | null;
}
const open: OpenDialog[] = [];
/* O que este módulo deixou inerte (e precisa soltar): nunca mexe no que já estava inerte. */
const madeInert = new Set<HTMLElement>();
let scrollLock: { overflow: string; paddingRight: string } | null = null;

/** Deixa inerte tudo o que está fora do diálogo de cima, e trava a rolagem da página atrás. */
function syncBackground(): void {
  for (const element of madeInert) element.inert = false;
  madeInert.clear();
  const top = open[open.length - 1]?.root;
  const page = document.documentElement;
  if (!top) {
    if (scrollLock) {
      page.style.overflow = scrollLock.overflow;
      page.style.paddingRight = scrollLock.paddingRight;
      scrollLock = null;
    }
    return;
  }
  for (const element of document.body.children) {
    if (element === top || !(element instanceof HTMLElement) || element.inert) continue;
    element.inert = true;
    madeInert.add(element);
  }
  if (!scrollLock) {
    scrollLock = { overflow: page.style.overflow, paddingRight: page.style.paddingRight };
    // Onde a barra de rolagem ocupa espaço (computador), o espaço dela continua reservado: a
    // página de trás não dá um pulo para o lado quando o diálogo abre.
    const bar = window.innerWidth - page.clientWidth;
    page.style.overflow = 'hidden';
    if (bar > 0) page.style.paddingRight = `${bar}px`;
  }
}

export function Dialog({
  open: isOpen,
  onClose,
  title,
  kicker,
  children,
  actions,
  dismissable = true,
  closable = true,
  fullscreen = false,
  size = 'md',
  closeLabel = 'Fechar',
  className,
}: {
  open: boolean;
  /** Esc, o botão de fechar e, se `dismissable`, o toque fora. */
  onClose: () => void;
  title: ReactNode;
  /** Rótulo curto acima do título ("Anúncio", "Responsáveis"). */
  kicker?: ReactNode;
  children: ReactNode;
  /** Botões do pé. Todos ficam com a mesma largura. */
  actions?: ReactNode;
  /** false: tocar fora não fecha (Esc e o botão continuam fechando). */
  dismissable?: boolean;
  /** false: o botão de fechar fica desativado e o Esc não fecha, até a tela liberar. */
  closable?: boolean;
  /** Tela cheia, com fundo opaco. */
  fullscreen?: boolean;
  size?: keyof typeof WIDTH;
  closeLabel?: string;
  className?: string;
}) {
  const { mounted, shown } = usePresence(isOpen);
  const host = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // O teclado lê sempre a versão mais nova destas duas, sem refazer o efeito a cada desenho.
  const latest = useRef({ onClose, closable });
  latest.current = { onClose, closable };

  useEffect(() => {
    // Só depois de a camada estar na página (`mounted` chega um desenho depois de `open`).
    if (!isOpen || !mounted) return;
    const root = host.current;
    if (!root) return;
    const entry: OpenDialog = { root, returnTo: document.activeElement instanceof HTMLElement ? document.activeElement : null };
    open.push(entry);
    syncBackground();
    // O foco entra sem rolar a página: no elemento marcado com `data-autofocus` (o teclado do
    // PIN), ou no próprio diálogo, que o leitor de tela anuncia pelo título.
    (root.querySelector<HTMLElement>('[data-autofocus]') ?? root).focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (open[open.length - 1] !== entry) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (latest.current.closable) latest.current.onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.getClientRects().length > 0);
      const focused = document.activeElement;
      const target = dialogTabTarget(focused instanceof HTMLElement ? items.indexOf(focused) : -1, items.length, event.shiftKey);
      event.preventDefault();
      (target === null ? root : (items[target] ?? root)).focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const wasTop = open[open.length - 1] === entry;
      // Um diálogo aberto a partir deste (o PIN sobre a confirmação) devolveria o foco a um botão
      // daqui, que está saindo: ele herda o destino deste.
      for (const other of open) if (other.returnTo && root.contains(other.returnTo)) other.returnTo = entry.returnTo;
      const index = open.indexOf(entry);
      if (index >= 0) open.splice(index, 1);
      syncBackground();
      // Devolve o foco a quem abriu o diálogo, se ainda estiver na página e puder recebê-lo. Um
      // diálogo de baixo que fecha não tira o foco do que continua aberto por cima.
      const { returnTo } = entry;
      if (wasTop && returnTo?.isConnected && !returnTo.closest('[inert]')) returnTo.focus({ preventScroll: true });
    };
  }, [isOpen, mounted]);

  // Fora do navegador (um teste que desenha a tela como texto) não há página onde pôr a camada.
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    // O diálogo é a camada inteira (o fundo escurecido e a chapa): assim o toque fora continua
    // sendo dentro dele, e nada da página de trás fica entre o fundo e a chapa.
    <div
      ref={host}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-shown={shown}
      // Saindo, o diálogo não recebe mais nada: o que está atrás já voltou a responder.
      inert={!isOpen}
      className={cx(
        'fixed inset-0 z-(--layer-dialog) flex opacity-0 outline-none transition-opacity duration-(--motion-base) ease-(--ease-out) data-[shown=true]:opacity-100',
        fullscreen
          ? 'bg-ink-950'
          : 'items-center justify-center pb-[calc(0.5rem+var(--safe-bottom))] pl-[calc(0.5rem+var(--safe-left))] pr-[calc(0.5rem+var(--safe-right))] pt-[calc(0.5rem+var(--safe-top))]',
        !isOpen && 'pointer-events-none',
      )}
    >
      {!fullscreen && (
        // O fundo escurece a tela de trás. Não é um botão: quem usa teclado ou leitor de tela fecha
        // pelo Esc ou pelo botão de fechar, que já estão no diálogo.
        <div aria-hidden className="absolute inset-0 bg-ink-950/80" onPointerDown={dismissable && closable ? onClose : undefined} />
      )}
      <div
        data-shown={shown}
        className={cx(
          'relative flex min-h-0 w-full flex-col bg-ink-900',
          fullscreen
            ? 'h-full pb-(--safe-bottom) pl-(--safe-left) pr-(--safe-right) pt-(--safe-top)'
            : cx(
                'chamfer max-h-full translate-y-(--enter-shift) shadow-pop transition-[translate] duration-(--motion-base) ease-(--ease-out) data-[shown=true]:translate-y-0',
                WIDTH[size],
              ),
          className,
        )}
      >
        <header className="flex min-h-12 shrink-0 items-center justify-between gap-2 bg-ink-800 pl-4 pr-1">
          <div className="min-w-0 py-2">
            {kicker && <div className="text-2xs font-semibold uppercase tracking-wider text-ink-300">{kicker}</div>}
            <h2 id={titleId} className="font-display text-xl font-semibold uppercase leading-tight tracking-[0.04em] text-ink-100">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!closable}
            aria-label={closeLabel}
            // No anúncio de teste o botão de fechar é grande e leva a palavra; nos outros, o X.
            className={cx(
              'chamfer-br flex shrink-0 items-center justify-center gap-2 text-sm font-semibold text-ink-100 transition-colors',
              fullscreen ? 'min-h-12 min-w-12 bg-ink-700 px-4 shadow-ring hover:bg-ink-600' : 'h-11 w-11 hover:bg-ink-700',
            )}
          >
            <X size={fullscreen ? 22 : 20} strokeWidth={2.25} aria-hidden />
            {fullscreen && <span aria-hidden>{closeLabel}</span>}
          </button>
        </header>
        <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain p-4', fullscreen && 'flex flex-col')}>{children}</div>
        {actions && (
          // Larguras iguais para todas as ações; em tela cheia, um botão não vira uma faixa de ponta a ponta.
          <footer className={cx('flex shrink-0 flex-wrap gap-2 px-4 pb-4 pt-2 *:min-w-32 *:flex-1', fullscreen && 'justify-center *:max-w-80')}>
            {actions}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
