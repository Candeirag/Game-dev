import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  CircleUser,
  Ellipsis,
  Flag,
  Heart,
  History,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  LoaderCircle,
  LogOut,
  Save,
  Settings,
  ShoppingBag,
  Star,
  TrendingUp,
  TriangleAlert,
  Trophy,
  Medal,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { getNextEvent, isSeasonComplete, managedTeam, nextUnseenMilestone, trackName } from '@/engine';
import { writeLastRoute } from '@/persistence/preferences';
import { useGameStore } from '@/store/gameStore';
import { Button, advanceButtonClass, cx } from '@/ui/kit';
import { feedback } from '../feedback/feedback';
import { StorageWarning } from '../components/SaveNotices';
import { formatDate, formatDateTime, formatMoney } from '../format';
import { useCareerView } from '../hooks/useCareer';
import { scrollToElement, usePresence } from '../motion';
import { SuccessionScreen } from '../screens/SuccessionScreen';
import { MilestoneScreen } from '../screens/MilestoneScreen';
import { ProgressToasts } from '../components/ProgressToasts';
import { CompactNotices, NOTICE_MS, SHORT_SCREEN_QUERY } from '../components/TransientNotices';
import { ACTION_BAR_HEIGHT, ActionBar } from './ScreenAction';
import { ChromeContext, WIDE_QUERY, careerBarInfo, primaryAction, useMediaQuery, type PrimaryAction } from './chrome';
import { offersOpen } from '../modes/modeOutcome';
import { shopRouteEnabled } from '../shop/shopAccess';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  modes: 'both' | 'driver' | 'executive';
}

/** Um único conjunto de ícones (Lucide) para toda a navegação. */
const NAV: readonly NavItem[] = [
  { to: '/dashboard', label: 'Painel', icon: LayoutDashboard, modes: 'both' },
  { to: '/weekend', label: 'Fim de semana', icon: Flag, modes: 'both' },
  { to: '/driver', label: 'Piloto', icon: CircleUser, modes: 'driver' },
  { to: '/team', label: 'Equipe', icon: Users, modes: 'driver' },
  { to: '/team', label: 'Gestão', icon: Users, modes: 'executive' },
  { to: '/career', label: 'Carreira', icon: TrendingUp, modes: 'both' },
  // "Vida" reúne finanças, patrocínios, imóveis, investimentos e família.
  { to: '/life', label: 'Vida', icon: Heart, modes: 'both' },
  { to: '/calendar', label: 'Calendário', icon: CalendarDays, modes: 'both' },
  { to: '/standings', label: 'Classificação', icon: ListOrdered, modes: 'both' },
  { to: '/history', label: 'Histórico', icon: History, modes: 'both' },
  { to: '/conquistas', label: 'Conquistas', icon: Medal, modes: 'both' },
  { to: '/hall-da-fama', label: 'Hall da Fama', icon: Landmark, modes: 'both' },
  // A Loja (Fase 9) só existe com a flag `premium` ou `shop`: no build normal, nenhuma entrada.
  ...(shopRouteEnabled() ? [{ to: '/loja', label: 'Loja', icon: ShoppingBag, modes: 'both' } satisfies NavItem] : []),
  { to: '/saves', label: 'Saves', icon: Save, modes: 'both' },
  { to: '/help', label: 'Como jogar', icon: CircleHelp, modes: 'both' },
  { to: '/settings', label: 'Ajustes', icon: Settings, modes: 'both' },
];

/** Áreas principais, por formato e por modo de carreira; as demais ficam em "Mais". */
const MAIN: Record<'wide' | 'tall', Record<'driver' | 'executive', readonly string[]>> = {
  wide: { driver: ['/dashboard', '/weekend', '/driver', '/team', '/career'], executive: ['/dashboard', '/weekend', '/team', '/career'] },
  // Em pé cabem quatro áreas e o "Mais".
  tall: { driver: ['/dashboard', '/weekend', '/driver', '/career'], executive: ['/dashboard', '/weekend', '/team', '/career'] },
};

export function CareerLayout() {
  const hasCareer = useGameStore((s) => s.career !== null);
  if (!hasCareer) return <Navigate to="/" replace />;
  return <CareerShell />;
}

function SaveIndicator() {
  const status = useGameStore((s) => s.saveStatus);
  if (status.kind === 'error') {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-gold-400" title={[status.message, ...(status.problems ?? [])].join('\n')}>
        <TriangleAlert size={16} aria-hidden /> Falha ao salvar
      </span>
    );
  }
  const label = status.kind === 'saving' ? 'Salvando' : status.kind === 'saved' ? `Salvo em ${formatDateTime(status.at)}` : 'Save automático ativo';
  const Icon = status.kind === 'saving' ? LoaderCircle : Check;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cx('grid h-8 w-8 shrink-0 place-items-center', status.kind === 'saved' ? 'text-go-400' : 'text-ink-400')}
    >
      <Icon size={16} aria-hidden className={status.kind === 'saving' ? 'animate-spin' : undefined} />
    </span>
  );
}

/** Um número da barra superior: ícone, rótulo curto e valor. */
function TopStat({ icon: Icon, label, value, attention = false }: { icon: LucideIcon; label: string; value: ReactNode; attention?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2" title={label}>
      <Icon size={16} aria-hidden className="text-ink-400" />
      <div className="leading-none">
        <div className="text-2xs font-medium text-ink-400">{label}</div>
        <div className={cx('mt-1 font-display text-lg font-semibold leading-none', attention ? 'text-gold-400' : 'text-ink-100')}>{value}</div>
      </div>
    </div>
  );
}

/** O botão principal: leva ao próximo passo da carreira. */
function AdvanceButton({ action, className }: { action: PrimaryAction; className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const go = () => {
    // Na própria tela de destino, mas noutra aba, o botão volta para a aba do passo (a primeira).
    if (location.pathname !== action.to || location.search !== '') navigate(action.to);
    const anchor = action.anchor;
    if (anchor) window.setTimeout(() => scrollToElement(anchor), 60);
  };
  return (
    <button type="button" onClick={go} className={cx(advanceButtonClass(action.tone), className)}>
      {action.label}
      <ChevronRight size={18} strokeWidth={2.5} aria-hidden />
    </button>
  );
}

function CareerShell() {
  const { career, player, team, category, driverStandings, teamStandings } = useCareerView();
  const location = useLocation();
  const visit = useGameStore((s) => s.visit);
  const retire = useGameStore((s) => s.retire);
  // O tutorial marca as telas que o jogador já conheceu.
  useEffect(() => {
    visit(location.pathname);
  }, [location.pathname, visit]);
  // "Continuar", no menu inicial, volta para a tela em que o jogador estava (Fase 7).
  useEffect(() => {
    writeLastRoute(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);
  // Momento marcante ainda não mostrado: a tela dele entra no lugar da atual (fora da corrida ao vivo).
  const liveRace = useGameStore((s) => s.liveRace);
  const milestone = liveRace ? null : nextUnseenMilestone(career);
  // Com o momento marcante na tela, os avisos passageiros (save importado, conquistas, Hall da Fama)
  // esperam: não cobrem o card, e o tempo deles só começa a contar quando o jogador fecha o momento.
  const holdNotices = milestone !== null && !career.succession;
  const executive = career.mode === 'executive';
  const managed = managedTeam(career);
  const teamLabel = executive ? (managed?.name ?? 'Sem equipe') : team.name;
  const pending = career.pendingEvents.length;
  // No desafio semanal fechado não há propostas (nem próxima temporada): nada de aviso nem de som.
  const offers = offersOpen(career);
  // Propostas chegando (o fechamento da temporada abriu): um som curto, junto do aviso na navegação.
  const hadOffers = useRef(offers);
  useEffect(() => {
    if (offers && !hadOffers.current) feedback('offerArrived');
    hadOffers.current = offers;
  }, [offers]);
  const notice = useGameStore((s) => s.notice);
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  // Tela baixa (o celular deitado): os avisos passageiros fazem fila, um de cada vez (`CompactNotices`).
  const short = useMediaQuery(SHORT_SCREEN_QUERY);
  // O aviso passageiro sai sozinho depois de alguns segundos (ou no toque em fechar). Na fila da tela
  // baixa, quem conta o tempo é a própria fila, a partir de quando o aviso aparece.
  useEffect(() => {
    if (!notice || holdNotices || short) return;
    const id = window.setTimeout(dismissNotice, NOTICE_MS);
    return () => window.clearTimeout(id);
  }, [notice, holdNotices, short, dismissNotice]);
  const next = getNextEvent(career);
  const current = career.weekend ? career.calendar.find((e) => e.round === career.weekend?.round) : next;
  const stage = career.succession
    ? 'Sucessão em aberto'
    : career.status === 'retired'
      ? 'Carreira encerrada'
      : isSeasonComplete(career)
        ? 'Temporada encerrada'
        : current
          ? `Etapa ${current.round} de ${career.calendar.length} · ${formatDate(current.date)}`
          : '';
  const stageLong = current && !isSeasonComplete(career) ? `${career.weekend ? 'Em andamento' : 'Próxima'}: ${trackName(current.trackId)}` : stage;

  // Posição no campeonato: a do piloto; fora das pistas, a da equipe que ele comanda.
  const standing = executive
    ? managed
      ? teamStandings.find((row) => row.teamId === managed.id)?.position
      : undefined
    : driverStandings.find((row) => row.driverId === player.id)?.position;
  const position = career.rounds.length > 0 && standing ? `${standing}º` : '–';

  const wide = useMediaQuery(WIDE_QUERY);
  // A barra de comandos da corrida ocupa o rodapé: sai a navegação inferior e a página ganha espaço no fim.
  const [raceBar, setRaceBar] = useState(false);
  const [topSlot, setTopSlot] = useState<HTMLElement | null>(null);
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);
  // Quantos passos de tela estão no encaixe da barra (normalmente zero ou um).
  const [screenActions, setScreenActions] = useState(0);
  const [screenActionInfo, setScreenActionInfo] = useState<string | undefined>(undefined);
  const registerAction = useCallback((info?: string) => {
    setScreenActions((n) => n + 1);
    setScreenActionInfo(info);
    return () => {
      setScreenActions((n) => n - 1);
      setScreenActionInfo((current) => (current === info ? undefined : current));
    };
  }, []);
  const chrome = useMemo(
    () => ({ setRaceBar, wide, topSlot: wide ? topSlot : null, actionSlot: wide ? actionSlot : null, registerAction }),
    [wide, topSlot, actionSlot, registerAction],
  );
  const [moreOpen, setMoreOpen] = useState(false);
  // O "Mais" entra e sai com transição; fica montado só enquanto aparece.
  const more = usePresence(moreOpen);
  // biome-ignore lint/correctness/useExhaustiveDependencies: fecha o "Mais" a cada troca de tela ou de formato
  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname, wide]);
  // Cada tela abre do começo (a navegação por áreas não zera a rolagem sozinha).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a rolagem volta ao topo a cada troca de tela
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);
  // A barra fixa da corrida (desenhada fora da moldura) começa onde o trilho termina.
  useEffect(() => {
    document.documentElement.style.setProperty('--rail-w', wide ? 'calc(5rem + env(safe-area-inset-left))' : '0px');
    return () => {
      document.documentElement.style.removeProperty('--rail-w');
    };
  }, [wide]);

  const items = NAV.filter((item) => item.modes === 'both' || item.modes === career.mode);
  const mainRoutes = MAIN[wide ? 'wide' : 'tall'][career.mode];
  const primary = items.filter((item) => mainRoutes.includes(item.to));
  const secondary = items.filter((item) => !mainRoutes.includes(item.to));
  const inSecondary =
    secondary.some((item) => location.pathname.startsWith(item.to)) ||
    ['/finance', '/family', '/dinastia', '/premios', '/responsaveis', '/privacidade'].some((route) => location.pathname.startsWith(route));
  const action = primaryAction(career);
  // Na própria tela de destino o botão não precisa aparecer (a não ser quando rola até as decisões).
  // Na tela de destino o atalho só sai quando ela já mostra o passo: na aba padrão (sem `?tab=`).
  const showAction = action !== null && (action.anchor !== undefined || location.pathname !== action.to || location.search !== '');
  // A barra do passo principal (formato largo): aparece quando há o que fazer, fora da corrida (lá o
  // rodapé é da barra de comandos). A página reserva o espaço dela no fim: o conteúdo termina acima.
  const actionBar = wide && !raceBar && (showAction || screenActions > 0);
  // Linha de contexto da barra: a do passo da tela; senão, a próxima pista; senão, o momento da carreira.
  const barInfo = (screenActions > 0 ? screenActionInfo : undefined) ?? careerBarInfo(career, stage, stageLong);
  useEffect(() => {
    document.documentElement.style.setProperty('--action-bar-h', actionBar ? `calc(${ACTION_BAR_HEIGHT} + env(safe-area-inset-bottom))` : '0px');
    return () => {
      document.documentElement.style.removeProperty('--action-bar-h');
    };
  }, [actionBar]);
  const badge = (to: string) => (
    <>
      {to === '/dashboard' && pending > 0 && (
        <span
          role="img"
          className="grid h-4 min-w-4 place-items-center bg-gold-400 px-1 text-2xs font-bold leading-none text-ink-950"
          aria-label={`${pending} pendentes`}
        >
          {pending}
        </span>
      )}
      {to === '/career' && offers && <span role="img" className="h-2 w-2 bg-apex-500" aria-label="Há propostas" />}
    </>
  );
  const who = (
    <div className="min-w-0">
      <div className="truncate text-sm font-semibold">
        {player.firstName} {player.lastName}
      </div>
      <div className="truncate text-xs text-ink-400">
        {teamLabel}
        {career.dynasty.generation > 1 ? ` · ${career.dynasty.generation}ª geração` : ''}
      </div>
    </div>
  );
  const moreLinks = (
    <>
      <div className="grid grid-cols-2 gap-2">
        {secondary.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              cx(
                'flex min-h-11 items-center gap-3 border px-3 text-sm font-semibold',
                isActive ? 'border-apex-500 bg-apex-500/15 text-ink-100' : 'border-ink-500 text-ink-200 hover:border-ink-300',
              )
            }
          >
            <item.icon size={18} aria-hidden className="shrink-0 text-ink-400" />
            {item.label}
          </NavLink>
        ))}
      </div>
      <button
        type="button"
        onClick={() => useGameStore.getState().exitToMenu()}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 border border-ink-500 text-sm font-semibold text-ink-300 hover:border-ink-300"
      >
        <LogOut size={16} aria-hidden /> Menu principal
      </button>
    </>
  );

  const content = (
    <>
      <StorageWarning className="mx-4 mt-4 lg:mx-6" />
      {/* Tela baixa: um aviso de cada vez, no canto da barra superior; espera o momento marcante e a
          corrida (que põe os botões dela nessa barra). */}
      {short && !holdNotices && !raceBar && <CompactNotices />}
      {/* Aviso passageiro (save importado, erro ao salvar): flutua no canto, sem empurrar a tela; espera o momento marcante. */}
      {!short && notice && !holdNotices && (
        <div
          data-transient
          role="status"
          className={cx(
            'enter fixed z-30 flex max-w-[min(24rem,calc(100vw-1.5rem))] items-center gap-2 bg-ink-800 py-1 pl-4 pr-1 text-sm text-ink-100 shadow-[inset_3px_0_0_0_var(--color-gold-400),var(--shadow-pop)]',
            wide
              ? cx(
                  'left-[calc(var(--rail-w,0px)+0.75rem)]',
                  raceBar ? 'bottom-[calc(5.25rem+var(--safe-bottom))]' : 'bottom-[calc(0.75rem+max(var(--action-bar-h,0px),var(--safe-bottom)))]',
                )
              : cx('right-[calc(0.75rem+var(--safe-right))]', raceBar ? 'bottom-[calc(9rem+var(--safe-bottom))]' : 'bottom-[calc(5rem+var(--safe-bottom))]'),
          )}
        >
          <span className="min-w-0 flex-1 py-2">{notice}</span>
          <button
            type="button"
            onClick={dismissNotice}
            className="grid h-11 w-11 shrink-0 place-items-center text-ink-300 hover:text-ink-100"
            aria-label="Fechar aviso"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
      {!short && !holdNotices && <ProgressToasts className="right-[calc(0.75rem+var(--safe-right))] top-[calc(3.75rem+var(--safe-top))]" />}
      <main
        className={cx(
          // À direita, o recorte da câmera (com o aparelho deitado para o outro lado) soma-se à margem.
          'mx-auto w-full max-w-[1500px] flex-1 pl-4 pr-[calc(1rem+env(safe-area-inset-right))] pt-4 lg:pl-6 lg:pr-[calc(1.5rem+env(safe-area-inset-right))]',
          wide
            ? raceBar
              ? 'pb-[calc(4.75rem+env(safe-area-inset-bottom))]'
              : // O conteúdo termina acima da barra do passo principal (ou da margem da barra de gestos).
                'pb-[calc(1.5rem+max(var(--action-bar-h,0px),env(safe-area-inset-bottom)))]'
            : raceBar
              ? 'pb-[calc(8.5rem+env(safe-area-inset-bottom))]'
              : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]',
        )}
      >
        {career.status === 'retired' && !career.succession && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-gold-400/40 bg-gold-400/10 px-4 py-3 text-sm text-ink-100">
            <span>
              Esta carreira foi encerrada em uma versão anterior do jogo. Agora a aposentadoria das pistas não é o fim: você pode continuar como dirigente.
            </span>
            <Button variant="primary" disabled={career.weekend !== null} onClick={retire}>
              Continuar como dirigente
            </Button>
          </div>
        )}
        {career.succession ? <SuccessionScreen /> : milestone ? <MilestoneScreen milestone={milestone} /> : <Outlet />}
      </main>
    </>
  );

  if (wide) {
    return (
      <ChromeContext.Provider value={chrome}>
        <div className="flex min-h-dvh">
          {/* Trilho lateral: as áreas principais, com ícone e nome, e o "Mais" para o resto. */}
          <nav
            aria-label="Navegação principal"
            className="sticky top-0 z-40 flex h-dvh w-[calc(5rem+env(safe-area-inset-left))] shrink-0 flex-col border-r border-ink-700 bg-ink-900 pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]"
          >
            <div className="flex h-12 shrink-0 items-center justify-center border-b border-ink-700">
              <span
                role="img"
                aria-label="Apex Motorsport Dynasty"
                className="chamfer grid h-8 w-8 place-items-center bg-apex-500 font-display text-xl font-bold italic text-white [--chamfer:7px]"
              >
                A
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              {primary.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={({ isActive }) =>
                    cx(
                      'relative flex min-h-[3.25rem] shrink-0 flex-col items-center justify-center gap-1 px-1 text-center text-2xs font-semibold leading-[1.1] transition-colors',
                      isActive ? 'bg-ink-800 text-ink-100 shadow-[inset_3px_0_0_0_var(--color-apex-500)]' : 'text-ink-400 hover:bg-ink-850 hover:text-ink-100',
                    )
                  }
                >
                  <item.icon size={20} strokeWidth={1.75} aria-hidden />
                  {item.label}
                  <span className="absolute right-2 top-1.5 flex items-center">{badge(item.to)}</span>
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => setMoreOpen(!moreOpen)}
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                className={cx(
                  'mt-auto flex min-h-[3.25rem] shrink-0 flex-col items-center justify-center gap-1 px-1 text-2xs font-semibold leading-[1.1] transition-colors',
                  inSecondary || moreOpen
                    ? 'bg-ink-800 text-ink-100 shadow-[inset_3px_0_0_0_var(--color-apex-500)]'
                    : 'text-ink-400 hover:bg-ink-850 hover:text-ink-100',
                )}
              >
                <Ellipsis size={20} strokeWidth={1.75} aria-hidden />
                Mais
              </button>
            </div>
          </nav>
          {more.mounted && (
            <div
              className={cx('fixed inset-0 z-30', !moreOpen && 'pointer-events-none')}
              role="dialog"
              aria-modal="true"
              aria-label="Mais telas"
              inert={!moreOpen}
            >
              <button
                type="button"
                aria-label="Fechar"
                data-shown={more.shown}
                className="absolute inset-0 h-full w-full bg-black/50 opacity-0 transition-opacity duration-(--motion-base) data-[shown=true]:opacity-100"
                onClick={() => setMoreOpen(false)}
              />
              <div
                data-shown={more.shown}
                className="absolute bottom-0 left-[var(--rail-w)] top-0 -translate-x-4 opacity-0 transition-[translate,opacity] duration-(--motion-base) ease-(--ease-out) data-[shown=true]:translate-x-0 data-[shown=true]:opacity-100 flex w-[min(26rem,calc(100vw-var(--rail-w)))] flex-col gap-3 overflow-y-auto border-r border-ink-700 bg-ink-900 p-4 pt-[calc(1rem+env(safe-area-inset-top))]"
              >
                <div className="flex items-start justify-between gap-3">
                  {who}
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    className="-m-2 grid h-11 w-11 shrink-0 place-items-center text-ink-300 hover:text-ink-100"
                    aria-label="Fechar"
                  >
                    <X size={18} aria-hidden />
                  </button>
                </div>
                <div>{moreLinks}</div>
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Barra superior: onde a carreira está (categoria, etapa, caixa, reputação, campeonato). */}
            <header className="sticky top-0 z-20 flex min-h-12 items-center gap-4 border-b border-ink-700 bg-ink-900/95 pl-4 pr-[calc(0.75rem+env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] backdrop-blur lg:pl-6">
              {/* A tela de corrida ocupa este encaixe; enquanto ele está cheio, os números da carreira saem. */}
              <div ref={setTopSlot} className="peer contents" />
              <div className="contents peer-[:not(:empty)]:hidden">
                <div className="min-w-0 flex-1 leading-none">
                  <div className="truncate font-display text-lg font-semibold uppercase leading-none tracking-wide">
                    {category.shortName} {career.year}
                  </div>
                  <div className="mt-1 truncate text-xs text-ink-400">
                    {stage}
                    {/* Com a barra do passo principal à vista, a pista da próxima etapa vai nela. */}
                    {!actionBar && <span className="hidden xl:inline">{stageLong !== stage ? ` · ${stageLong}` : ''}</span>}
                  </div>
                </div>
                <TopStat icon={Wallet} label="Caixa" value={formatMoney(career.finance.cash)} attention={career.finance.cash < 0} />
                <TopStat icon={Star} label="Reputação" value={Math.floor(career.reputation)} />
                <TopStat icon={Trophy} label={executive ? 'Equipes' : 'Campeonato'} value={position} />
                <SaveIndicator />
              </div>
            </header>
            {content}
            {/* A barra do passo principal, fixa no pé da tela: o botão que faz a carreira avançar fica à
                direita, perto do polegar. O passo da própria tela (disputar o treino, largar) toma o
                lugar do atalho padrão. O encaixe existe sempre; a barra só aparece quando há passo. */}
            <ActionBar visible={actionBar} info={barInfo}>
              <div ref={setActionSlot} className="peer/action contents" />
              <div className="contents peer-[:not(:empty)]/action:hidden">{showAction && action && <AdvanceButton action={action} />}</div>
            </ActionBar>
          </div>
        </div>
      </ChromeContext.Provider>
    );
  }

  // Tela em pé (navegador no celular): cabeçalho de uma linha, botão de avançar e navegação inferior.
  return (
    <ChromeContext.Provider value={chrome}>
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-xs">
          <span
            aria-hidden
            className="chamfer grid h-7 w-7 shrink-0 place-items-center bg-apex-500 font-display text-base font-bold italic text-white [--chamfer:6px]"
          >
            A
          </span>
          <div className="min-w-0 flex-1 leading-none">
            <div className="truncate font-display text-base font-semibold uppercase leading-none tracking-wide">
              {category.shortName} {career.year}
            </div>
            <div className="mt-1 truncate text-2xs text-ink-400">{stage}</div>
          </div>
          <span className={cx('shrink-0 font-display text-base font-semibold', career.finance.cash < 0 ? 'text-gold-400' : 'text-ink-100')}>
            {formatMoney(career.finance.cash)}
          </span>
          <SaveIndicator />
        </header>
        {content}

        {!raceBar && (
          <nav
            aria-label="Navegação principal"
            className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-700 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
          >
            {primary.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  cx(
                    'relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-center text-2xs font-semibold leading-[1.05]',
                    isActive ? 'text-ink-100 shadow-[inset_0_3px_0_0_var(--color-apex-500)]' : 'text-ink-400',
                  )
                }
              >
                <item.icon size={20} strokeWidth={1.75} aria-hidden />
                {item.label}
                <span className="absolute right-[calc(50%-1.6rem)] top-1.5 flex items-center">{badge(item.to)}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cx(
                'flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-2xs font-semibold leading-[1.05]',
                inSecondary || moreOpen ? 'text-ink-100 shadow-[inset_0_3px_0_0_var(--color-apex-500)]' : 'text-ink-400',
              )}
            >
              <Ellipsis size={20} strokeWidth={1.75} aria-hidden />
              Mais
            </button>
          </nav>
        )}
        {more.mounted && (
          <div
            className={cx('fixed inset-0 z-50', !moreOpen && 'pointer-events-none')}
            role="dialog"
            aria-modal="true"
            aria-label="Mais telas"
            inert={!moreOpen}
          >
            <button
              type="button"
              aria-label="Fechar"
              data-shown={more.shown}
              className="absolute inset-0 h-full w-full bg-black/60 opacity-0 transition-opacity duration-(--motion-base) data-[shown=true]:opacity-100"
              onClick={() => setMoreOpen(false)}
            />
            <div
              data-shown={more.shown}
              className="absolute inset-x-0 bottom-0 max-h-[85vh] translate-y-full opacity-0 transition-[translate,opacity] duration-(--motion-base) ease-(--ease-out) data-[shown=true]:translate-y-0 data-[shown=true]:opacity-100 overflow-y-auto border-t border-ink-700 bg-ink-900 px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            >
              <div className="mb-2 flex items-start justify-between gap-3">
                {who}
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="grid h-11 w-11 shrink-0 place-items-center text-ink-300 hover:text-ink-100"
                  aria-label="Fechar"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
              {moreLinks}
            </div>
          </div>
        )}
      </div>
    </ChromeContext.Provider>
  );
}
