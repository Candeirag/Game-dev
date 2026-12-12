/**
 * O cartão de antes de começar (Fase 9): toda carreira nova, a de sempre e a dos modos, grava no
 * salvamento automático, onde mora a carreira que o jogador vinha jogando. Com ele ocupado, a store do
 * jogo recusa começar (`AutosaveInUseError`) até o jogador escolher entre três botões do mesmo peso:
 *
 * - guardar a carreira no primeiro slot livre e começar (`keepAutosaveInSlot`, depois `newCareer` com
 *   `replaceAutosave`); sem slot livre, abrir essa carreira na tela Saves (que só existe com uma
 *   carreira aberta), para exportá-la ou gravá-la por cima de outro slot;
 * - começar mesmo assim;
 * - voltar ao formulário.
 *
 * Nasceu para os modos (achado codigo-1 da revisão); por decisão do dono, a "Nova carreira" de sempre
 * também passa por aqui. Só o texto muda entre uma e outra (`autosaveGuardSubject`).
 */
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CATEGORY_NAMES, FIRST_CATEGORY_ID } from '@/domain/categoryNames';
import type { NewCareerInput } from '@/engine';
import { SLOT_LABELS, type SaveSummary } from '@/persistence/saveService';
import { type AutosaveInUse, useGameStore } from '@/store/gameStore';
import { Button, Dialog } from '@/ui/kit';
import { type AutosaveGuardSubject, AUTOSAVE_GUARD_TEXTS as T } from './modeTexts';

/** A carreira do salvamento automático numa linha, como no menu principal. */
export function autosaveSummaryLine(summary: SaveSummary): string {
  const category = summary.categoryName ?? CATEGORY_NAMES[FIRST_CATEGORY_ID].shortName;
  return `${summary.playerName} · ${category} ${summary.year} · ${summary.roundsCompleted}/${summary.totalRounds} etapas · ${summary.teamName}`;
}

/** Quem vai ocupar o salvamento automático: a carreira de sempre ou um dos modos. */
export function autosaveGuardSubject(input: NewCareerInput): AutosaveGuardSubject {
  return !input.mode || input.mode.kind === 'career' ? 'career' : 'challenge';
}

/** A frase de abertura do cartão: de quem é a carreira que sai do salvamento automático. */
export function autosaveGuardBody(inUse: AutosaveInUse, subject: AutosaveGuardSubject): string {
  const { occupant } = inUse;
  if (occupant.summary) return T.body(subject, occupant.summary.playerName);
  return occupant.status === 'newer' ? T.bodyNewer(subject) : T.bodyDamaged(subject);
}

/**
 * O primeiro botão: guardar no slot livre ou, sem slot livre, abrir a carreira em Saves. Um save de
 * versão mais nova não abre nesta versão: não há o que guardar nem abrir, e o botão some.
 */
export function autosaveKeepAction(inUse: AutosaveInUse): { kind: 'keep'; slot: string } | { kind: 'saves' } | null {
  if (inUse.occupant.status === 'newer') return null;
  return inUse.freeSlot ? { kind: 'keep', slot: SLOT_LABELS[inUse.freeSlot] } : { kind: 'saves' };
}

export function AutosaveGuardDialog({ inUse, input, onClose }: { inUse: AutosaveInUse | null; input: NewCareerInput; onClose: () => void }) {
  const navigate = useNavigate();
  const newCareer = useGameStore((s) => s.newCareer);
  const keepAutosaveInSlot = useGameStore((s) => s.keepAutosaveInSlot);
  const loadSlot = useGameStore((s) => s.loadSlot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Saindo (esmaecendo), o cartão continua com o texto que tinha.
  const last = useRef(inUse);
  if (inUse) last.current = inUse;
  const current = last.current;
  const keep = current ? autosaveKeepAction(current) : null;
  const subject = autosaveGuardSubject(input);

  async function run(step: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await step();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const start = async () => {
    await newCareer(input, { replaceAutosave: true });
    navigate('/dashboard');
  };
  const keepAndStart = async () => {
    // O slot livre pode ter sido ocupado depois de o cartão abrir: aí nada é gravado e nada começa.
    const slot = await keepAutosaveInSlot();
    if (!slot) throw new Error(T.keepFailed);
    await start();
  };
  const openSaves = async () => {
    await loadSlot('auto');
    navigate('/saves');
  };
  const close = () => {
    setError(null);
    onClose();
  };

  return (
    <Dialog
      open={inUse !== null}
      onClose={close}
      closable={!busy}
      dismissable={false}
      kicker={T.kicker}
      title={T.title(subject)}
      actions={
        <>
          {keep && (
            <Button disabled={busy} onClick={() => void run(keep.kind === 'keep' ? keepAndStart : openSaves)}>
              {keep.kind === 'keep' ? T.keep(keep.slot) : T.openSaves}
            </Button>
          )}
          <Button disabled={busy} onClick={() => void run(start)}>
            {T.startAnyway}
          </Button>
          <Button disabled={busy} onClick={close}>
            {T.back}
          </Button>
        </>
      }
    >
      {current && (
        <div className="space-y-2 text-sm leading-snug text-ink-100">
          <p>{autosaveGuardBody(current, subject)}</p>
          {current.occupant.summary && <p className="text-ink-300">{autosaveSummaryLine(current.occupant.summary)}</p>}
          {keep?.kind === 'keep' && <p className="text-ink-300">{T.keepHint(keep.slot)}</p>}
          {keep?.kind === 'saves' && <p className="text-ink-300">{T.noFreeSlot}</p>}
          <p className="text-ink-300">{T.anywayHint}</p>
          {error && (
            <p role="alert" className="text-gold-400">
              {error}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
