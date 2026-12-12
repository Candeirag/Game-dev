/**
 * Diálogos do PIN dos responsáveis (Fase 9): conferir o PIN antes de uma mudança e criar ou trocar o
 * PIN (digitado duas vezes). As regras (formato, tentativas, bloqueio, "Esqueci o PIN") são da
 * persistência (`src/persistence/guardian.ts`), chamadas pela store da loja; aqui só se pergunta e se
 * mostra a resposta: errar diz quantas tentativas restam, e o bloqueio traz a contagem em texto.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { GUARDIAN_RULES } from '@/config/store';
import { type PinAnswer, useShopStore } from '@/store/shopStore';
import { Button, Dialog, PinPad } from '@/ui/kit';
import { useNow } from '../hooks/useNow';
import { lockedText, secondsUntil, wrongPinText } from './guardianText';

const PIN_LENGTH = GUARDIAN_RULES.PIN_LENGTH;
const FORMAT_TEXT = `O PIN tem ${PIN_LENGTH} números.`;

/** O bloqueio por tentativas erradas, que passa sozinho: a contagem anda uma vez por segundo enquanto vale. */
function useLock(open: boolean) {
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const now = useNow(open && lockedUntil !== null);
  const seconds = secondsUntil(lockedUntil, now);
  useEffect(() => {
    if (lockedUntil !== null && seconds === 0) setLockedUntil(null);
  }, [lockedUntil, seconds]);
  return { locked: lockedUntil !== null && seconds > 0 ? lockedText(seconds) : undefined, setLockedUntil };
}

/** A frase de uma resposta que não foi "certo" (null quando foi). */
function answerError(answer: PinAnswer): string | null {
  switch (answer.outcome) {
    case 'ok':
    case 'locked':
      return null;
    case 'no-pin':
      return 'Ainda não há PIN neste aparelho.';
    case 'invalid':
      return FORMAT_TEXT;
    case 'wrong':
      return wrongPinText(answer.attemptsLeft);
  }
}

/**
 * Pede o PIN atual antes de uma mudança. `onCheck` confere (e já aplica a mudança, quando a store faz
 * as duas coisas juntas); com o PIN certo, `onConfirmed` fecha o fluxo.
 */
export function PinCheckDialog({
  open,
  title,
  label = 'Digite o PIN dos responsáveis',
  hint,
  onCheck,
  onConfirmed,
  onClose,
}: {
  open: boolean;
  title: string;
  label?: string;
  hint?: ReactNode;
  onCheck: (pin: string) => PinAnswer;
  onConfirmed: () => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { locked, setLockedUntil } = useLock(open);

  useEffect(() => {
    if (!open) return;
    setValue('');
    setError(null);
    // O bloqueio vale também para quem abre o diálogo depois de errar demais em outra tela.
    setLockedUntil(useShopStore.getState().pinStatus().lockedUntil);
  }, [open, setLockedUntil]);

  const submit = (pin: string) => {
    const answer = onCheck(pin);
    setValue('');
    if (answer.outcome === 'ok') {
      setError(null);
      onConfirmed();
      return;
    }
    if (answer.outcome === 'locked') setLockedUntil(answer.lockedUntil);
    setError(answerError(answer));
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      kicker="Responsáveis"
      actions={
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
      }
    >
      <PinPad value={value} onChange={setValue} onComplete={submit} length={PIN_LENGTH} label={label} hint={hint} error={error} locked={locked} autoFocus />
    </Dialog>
  );
}

type SetupStep = 'current' | 'new' | 'confirm';

const STEP_LABEL: Record<SetupStep, string> = {
  current: 'Digite o PIN atual',
  new: `Digite o PIN novo (${PIN_LENGTH} números)`,
  confirm: 'Digite o PIN novo mais uma vez',
};

/**
 * Cria o PIN (ou um PIN novo, depois do prazo do "Esqueci o PIN") ou troca o atual. O PIN novo é
 * digitado duas vezes; os dois têm de ser iguais. Trocar pede antes o PIN atual.
 */
export function PinSetupDialog({ open, mode, onDone, onClose }: { open: boolean; mode: 'create' | 'change'; onDone: () => void; onClose: () => void }) {
  const createPin = useShopStore((s) => s.createPin);
  const changePin = useShopStore((s) => s.changePin);
  const checkPin = useShopStore((s) => s.checkPin);
  const steps: readonly SetupStep[] = mode === 'change' ? ['current', 'new', 'confirm'] : ['new', 'confirm'];
  const [step, setStep] = useState<SetupStep>(steps[0] ?? 'new');
  const [current, setCurrent] = useState('');
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { locked, setLockedUntil } = useLock(open);

  useEffect(() => {
    if (!open) return;
    setStep(mode === 'change' ? 'current' : 'new');
    setCurrent('');
    setFirst('');
    setValue('');
    setError(null);
    setLockedUntil(mode === 'change' ? useShopStore.getState().pinStatus().lockedUntil : null);
  }, [open, mode, setLockedUntil]);

  const fail = (answer: PinAnswer) => {
    if (answer.outcome === 'locked') setLockedUntil(answer.lockedUntil);
    setError(answerError(answer));
  };

  const submit = (pin: string) => {
    setValue('');
    if (step === 'current') {
      const answer = checkPin(pin);
      if (answer.outcome !== 'ok') return fail(answer);
      setCurrent(pin);
      setError(null);
      setStep('new');
      return;
    }
    if (step === 'new') {
      setFirst(pin);
      setError(null);
      setStep('confirm');
      return;
    }
    if (pin !== first) {
      setFirst('');
      setStep('new');
      setError('Os dois PINs digitados não são iguais. Digite o PIN novo de novo.');
      return;
    }
    if (mode === 'create') {
      const outcome = createPin(pin);
      if (outcome === 'created') return onDone();
      setFirst('');
      setStep('new');
      setError(outcome === 'invalid' ? FORMAT_TEXT : 'Já existe um PIN neste aparelho: para trocar, use "Trocar PIN".');
      return;
    }
    const answer = changePin(current, pin);
    if (answer.outcome === 'ok') return onDone();
    // O PIN atual deixou de valer no meio do caminho (bloqueio, por exemplo): começa de novo por ele.
    setCurrent('');
    setFirst('');
    setStep('current');
    fail(answer);
  };

  const index = steps.indexOf(step);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === 'change' ? 'Trocar PIN' : 'Criar PIN'}
      kicker="Responsáveis"
      actions={
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
      }
    >
      <PinPad
        value={value}
        onChange={setValue}
        onComplete={submit}
        length={PIN_LENGTH}
        label={STEP_LABEL[step]}
        hint={
          <>
            Passo {index + 1} de {steps.length}.
            {step === 'new' && ' Escolha números fáceis para um adulto lembrar e difíceis de adivinhar (evite sequências e datas).'}
          </>
        }
        error={error}
        locked={step === 'current' ? locked : undefined}
        autoFocus
      />
    </Dialog>
  );
}
