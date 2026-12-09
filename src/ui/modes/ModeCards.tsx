/**
 * O modo de jogo dentro da carreira (Fase 9): o cartão do desafio no Painel, o do desafio semanal, o
 * resultado da semana e o aviso de quando o desafio acaba. Tudo só lê o motor (`challengeView`,
 * `weeklyChallengeView`); nenhuma decisão de jogo sai daqui. Na carreira de sempre, nada aparece.
 *
 * A carreira continua jogável depois do desafio, cumprido ou perdido. O desafio semanal dura uma
 * temporada: no fechamento, o Painel mostra a pontuação, o melhor resultado deste aparelho e a volta
 * ao menu principal.
 */
import { CalendarDays, CircleCheck, CircleX, Hourglass, Trophy } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHALLENGE_COMMON_TEXTS } from '@/data/challenges';
import type { CareerState } from '@/domain/schemas';
import { type ChallengeView, challengeView, weeklyChallengeView } from '@/engine';
import { useGameStore } from '@/store/gameStore';
import { useWeeklyBest } from '@/store/shopStore';
import { Button, Chip, Dialog, Panel, ProgressBar, Stat, type Tone } from '@/ui/kit';
import { ScreenAction } from '../layout/ScreenAction';
import { type ModeMark, type ModeOutcome, modeMark, modeOutcome } from './modeOutcome';
import { MODE_CARD_TEXTS as T } from './modeTexts';

/** O id do cartão do modo no Painel: o botão principal rola até ele. */
export const MODE_CARD_ANCHOR = 'desafio';

/** O desafio semanal desta carreira já fechou (a temporada acabou)? */
export function isWeeklyFinished(career: CareerState): boolean {
  return career.gameMode.kind === 'weekly' && career.gameMode.status === 'finished';
}

const STATUS: Record<ChallengeView['status'], { tone: Tone; icon: ReactNode }> = {
  active: { tone: 'neutral', icon: <Hourglass size={12} aria-hidden className="shrink-0" /> },
  won: { tone: 'good', icon: <CircleCheck size={12} aria-hidden className="shrink-0" /> },
  failed: { tone: 'attention', icon: <CircleX size={12} aria-hidden className="shrink-0" /> },
};

/** O estado do desafio: cor, ícone e a palavra (nunca só a cor). */
function StatusChip({ status }: { status: ChallengeView['status'] }) {
  const { tone, icon } = STATUS[status];
  return (
    <Chip tone={tone} icon={icon} className="shrink-0">
      {T.status[status]}
    </Chip>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-2xs font-semibold uppercase tracking-wide text-ink-400">{title}</h3>
      <div className="mt-1 text-sm leading-snug text-ink-200">{children}</div>
    </div>
  );
}

/** O cartão do modo no Painel: o desafio, ou o desafio semanal em andamento. Na carreira de sempre, nada. */
export function ModeCard() {
  const career = useGameStore((s) => s.career);
  if (!career) return null;
  if (career.gameMode.kind === 'challenge') return <ChallengeCard career={career} />;
  if (career.gameMode.kind === 'weekly' && !isWeeklyFinished(career)) return <WeeklyCard career={career} />;
  return null;
}

function ChallengeCard({ career }: { career: CareerState }) {
  const view = challengeView(career);
  if (!view) return null;
  return (
    <div id={MODE_CARD_ANCHOR} className="scroll-mt-16">
      <Panel
        title={`${T.challengeKicker}: ${view.name}`}
        tone={view.status === 'won' ? 'good' : view.status === 'failed' ? 'attention' : 'neutral'}
        action={<StatusChip status={view.status} />}
        bodyClassName="grid gap-4 md:grid-cols-3"
      >
        <Fact title={T.objective}>{view.objective}</Fact>
        <div className="grid min-w-0 gap-4">
          {view.deadline && <Fact title={T.deadline}>{view.deadline}</Fact>}
          <Fact title={T.situation}>{view.situation}</Fact>
        </div>
        <div className="grid min-w-0 content-start gap-2">
          {view.ladder && (
            <div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-ink-400">{view.ladder.label}</span>
                <span className="font-semibold text-ink-200">{T.ladder(view.ladder.current, view.ladder.target)}</span>
              </div>
              <ProgressBar
                className="mt-1"
                value={view.ladder.current}
                max={view.ladder.target}
                tone={view.status === 'won' ? 'good' : 'neutral'}
                label={`${view.ladder.label}: ${T.ladder(view.ladder.current, view.ladder.target)}`}
              />
            </div>
          )}
          <p className="text-xs leading-snug text-ink-300">{T.notCounted}</p>
        </div>
      </Panel>
    </div>
  );
}

function WeeklyCard({ career }: { career: CareerState }) {
  const view = weeklyChallengeView(career);
  const best = useWeeklyBest(view?.week ?? -1);
  if (!view) return null;
  return (
    <div id={MODE_CARD_ANCHOR} className="scroll-mt-16">
      <Panel
        title={T.weeklyTitle(view.week)}
        action={
          <Chip size="sm" icon={<CalendarDays size={12} aria-hidden className="shrink-0" />} className="shrink-0">
            {T.rounds(view.roundsDone, view.rounds)}
          </Chip>
        }
        bodyClassName="grid gap-4 sm:grid-cols-3"
      >
        <Stat label={T.scoreSoFar} value={view.score} />
        <Stat label={T.position} value={view.standing ? T.positionValue(view.standing.position, view.standing.drivers) : T.noPosition} />
        <Stat label={T.best} value={best === null ? T.noBest : T.bestValue(best)} />
        <p className="text-xs leading-snug text-ink-300 sm:col-span-3">{T.notCounted}</p>
      </Panel>
    </div>
  );
}

/**
 * O resultado do desafio semanal, no lugar do fechamento da temporada: a pontuação, a posição, o
 * melhor deste aparelho e a volta ao menu principal (não há próxima temporada).
 */
export function WeeklyResultPanel() {
  const career = useGameStore((s) => s.career);
  const view = career ? weeklyChallengeView(career) : null;
  const best = useWeeklyBest(view?.week ?? -1);
  const exitToMenu = useGameStore((s) => s.exitToMenu);
  const navigate = useNavigate();
  if (!view) return null;
  return (
    <div id={MODE_CARD_ANCHOR} className="h-full scroll-mt-16">
      <Panel title={T.finishedTitle} className="h-full" bodyClassName="stripes flex h-full flex-col justify-center gap-2">
        <div className="text-xs font-semibold text-ink-300">{T.weeklyTitle(view.week)}</div>
        <div className="font-display text-5xl font-bold leading-none">
          {view.score} <span className="font-sans text-base font-medium text-ink-400">{T.score.toLowerCase()}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip icon={<Trophy size={12} aria-hidden className="shrink-0" />}>
            {T.position}: {view.standing ? T.positionValue(view.standing.position, view.standing.drivers) : T.noPosition}
          </Chip>
          <Chip>
            {T.best}: {best === null ? T.noBest : T.bestValue(best)}
          </Chip>
        </div>
        <p className="text-sm leading-snug text-ink-300">{T.oneSeason}</p>
        <ScreenAction
          className="mt-2 w-fit"
          onClick={() => {
            exitToMenu();
            navigate('/');
          }}
        >
          {T.toMenu}
        </ScreenAction>
      </Panel>
    </div>
  );
}

/* ---------------- Aviso de fim do desafio ---------------- */

/**
 * O aviso claro de quando o desafio é cumprido ou perdido, ou de quando o desafio semanal fecha. Fica
 * montado o jogo todo (em `App`) e só abre na virada, dentro da carreira aberta. A carreira continua
 * jogável: "Seguir na carreira" só fecha o aviso. No semanal, voltar ao menu e ficar na carreira
 * têm o mesmo peso.
 */
export function ModeOutcomeHost() {
  const career = useGameStore((s) => s.career);
  const exitToMenu = useGameStore((s) => s.exitToMenu);
  const navigate = useNavigate();
  const [outcome, setOutcome] = useState<ModeOutcome | null>(null);
  const last = useRef<ModeMark | null>(null);

  useEffect(() => {
    if (!career) {
      last.current = null;
      setOutcome(null);
      return;
    }
    const next = modeOutcome(last.current, career);
    last.current = modeMark(career);
    if (next) setOutcome(next);
  }, [career]);

  const close = () => setOutcome(null);
  if (!outcome) return null;

  if (outcome.kind === 'challenge') {
    return (
      <Dialog
        open
        onClose={close}
        kicker={outcome.name}
        title={outcome.status === 'won' ? T.wonTitle : T.failedTitle}
        actions={
          <Button variant="primary" onClick={close}>
            {T.carryOn}
          </Button>
        }
      >
        <div className="space-y-2 text-sm leading-snug text-ink-200">
          <p className="flex items-start gap-2">
            {outcome.status === 'won' ? (
              <CircleCheck size={18} aria-hidden className="mt-px shrink-0 text-go-400" />
            ) : (
              <CircleX size={18} aria-hidden className="mt-px shrink-0 text-gold-400" />
            )}
            <span>{outcome.situation}</span>
          </p>
          <p className="text-ink-300">{CHALLENGE_COMMON_TEXTS.carryOn}</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      onClose={close}
      kicker={T.finishedTitle}
      title={T.weeklyDoneTitle(outcome.week)}
      actions={
        <>
          <Button onClick={close}>{T.stay}</Button>
          <Button
            onClick={() => {
              close();
              exitToMenu();
              navigate('/');
            }}
          >
            {T.toMenu}
          </Button>
        </>
      }
    >
      <div className="space-y-2 text-sm leading-snug text-ink-200">
        {outcome.position !== null && outcome.drivers !== null && <p>{T.weeklyDoneBody(outcome.position, outcome.drivers, outcome.score)}</p>}
        <WeeklyBestLine week={outcome.week} />
        <p className="text-ink-300">{T.oneSeason}</p>
      </div>
    </Dialog>
  );
}

function WeeklyBestLine({ week }: { week: number }) {
  const best = useWeeklyBest(week);
  return (
    <p className="flex items-start gap-2">
      <Trophy size={16} aria-hidden className="mt-px shrink-0 text-ink-300" />
      <span>
        {T.best}: {best === null ? T.noBest : T.bestValue(best)}
      </span>
    </p>
  );
}
