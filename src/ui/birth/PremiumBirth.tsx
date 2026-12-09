/**
 * O nascimento com o premium Dinastia (Fase 9) e o nascimento dos modos de jogo. Três variações da
 * mesma tela, todas atrás do premium de verdade (a flag `premium` e a compra no aparelho):
 *
 * - carreira: escolher a origem da família entre as cinco (cada uma com o que dá e o que cobra, nos
 *   textos de `src/data/birth.ts`) e, em "Nascer em outro país", o país; ver mais nascimentos da mesma
 *   semente e voltar a qualquer um dos já vistos. Os nascimentos estão definidos desde o começo pela
 *   semente: o premium mostra mais deles e deixa escolher, e a tela diz que isso não muda a sorte;
 * - desafio: os mesmos nascimentos, mas a família é sempre a humilde (no de nascer com pouco, a de
 *   menor renda, por transformação do motor);
 * - desafio semanal: o nascimento da semana, igual para todos, sem outro sorteio.
 *
 * A escolha (origem, país, desafio, semana) fica no endereço (`modeRoutes.ts`) e segue para o
 * formulário do piloto. Quem confere o direito antes de a carreira nascer é a store.
 */
import { ArrowLeft, Eye, Minus, Plus } from 'lucide-react';
import { type ReactNode, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BIRTH_ORIGIN_INFO, BIRTH_ORIGIN_ORDER } from '@/data/birth';
import { currencyForNationality } from '@/domain/money';
import type { Birth, BirthOrigin } from '@/domain/schemas';
import { challengeInfo, maxBirthRerolls } from '@/engine';
import { useGameStore } from '@/store/gameStore';
import { useAllowedBirthRerolls } from '@/store/shopStore';
import { Button, Card, ChoiceCard, cx, Segmented, useRevealSequence } from '@/ui/kit';
import { BirthAptitudes, BirthFamily, BirthTraits, hometownOf } from '../components/BirthSheet';
import { ActionBar, ScreenAction } from '../layout/ScreenAction';
import { WIDE_QUERY, useMediaQuery } from '../layout/chrome';
import { type BirthPlan, abroadCountries, birthSearch, planBirth, planCountryName, planNationality, planReady } from '../modes/modeRoutes';
import { MODES_TEXTS, BIRTH_PREMIUM_TEXTS as T } from '../modes/modeTexts';
import { weekRange } from '../modes/weekDates';
import { birthsSeen, noteBirthSeen } from './birthSeen';

const safeX = 'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]';

/** "Família de mecânicos · Brasil · Campinas", com o desafio na frente quando há. */
function planLine(plan: BirthPlan, birth: Birth): string {
  const town = hometownOf(birth)?.name ?? '';
  if (plan.kind === 'weekly') return `${MODES_TEXTS.weeklyName(weekRange(plan.week))} · Família humilde · Brasil · ${town}`;
  if (plan.kind === 'challenge') return `Desafio: ${challengeInfo(plan.challengeId)?.name ?? ''} · Família humilde · Brasil · ${town}`;
  const origin = BIRTH_ORIGIN_INFO[plan.origin].name;
  if (plan.origin === 'abroad') return `${origin} · ${planCountryName(plan) ?? 'país a escolher'} · cresce em ${town}`;
  return `${origin} · Brasil · ${town}`;
}

function stepLabel(plan: BirthPlan): string {
  return plan.kind === 'weekly' ? 'Desafio semanal · 1 de 2' : plan.kind === 'challenge' ? 'Desafio · 1 de 2' : 'Nova carreira · 1 de 2';
}

/**
 * A moldura das variações: a faixa do topo (voltar, título, linha do nascimento e, em pé, os botões),
 * a ficha em duas colunas e, deitado, a barra do passo principal com os mesmos botões.
 */
function BirthFrame({
  plan,
  birth,
  sequence,
  extra,
  info,
  controls,
  onBack,
}: {
  plan: BirthPlan;
  birth: Birth;
  sequence: ReturnType<typeof useRevealSequence>;
  extra: ReactNode;
  info: ReactNode;
  controls: ReactNode;
  onBack: () => void;
}) {
  const wide = useMediaQuery(WIDE_QUERY);
  const nationality = planNationality(plan);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900 pt-[env(safe-area-inset-top)]">
        <div className={cx('mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 py-2', safeX)}>
          <button
            type="button"
            aria-label="Voltar"
            onClick={onBack}
            className="-ml-2 grid h-11 w-11 shrink-0 place-items-center text-ink-300 transition-colors hover:text-ink-100"
          >
            <ArrowLeft size={20} aria-hidden />
          </button>
          <div className="min-w-40 flex-1">
            <div className="flex items-baseline gap-x-4">
              <h1 className="font-display text-2xl font-bold uppercase leading-none tracking-wide">Nascimento</h1>
              <span className="truncate text-xs font-medium text-ink-400">{stepLabel(plan)}</span>
            </div>
            <div className="mt-1 truncate text-xs text-ink-300">{planLine(plan, birth)}</div>
          </div>
          {!wide && <div className="flex w-full flex-wrap items-center justify-between gap-2">{controls}</div>}
        </div>
      </header>

      <div
        className={cx(
          'mx-auto grid max-w-6xl items-start gap-4 pt-4',
          safeX,
          wide ? 'grid-cols-2 pb-[calc(1.5rem+3.5rem+env(safe-area-inset-bottom))]' : 'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
        )}
      >
        <div className="space-y-4">
          {/* Fora do Brasil, os valores aparecem na moeda da carreira que vai nascer. */}
          <BirthFamily birth={birth} sequence={sequence} from={0} currency={nationality === 'BR' ? undefined : currencyForNationality(nationality)} />
          <BirthTraits birth={birth} sequence={sequence} from={10} />
        </div>
        <BirthAptitudes birth={birth} sequence={sequence} from={5} />
        <div className={cx('space-y-4', wide && 'col-span-2')}>{extra}</div>
      </div>

      {wide && (
        <ActionBar info={info}>
          <div className="flex items-center gap-2">{controls}</div>
        </ActionBar>
      )}
    </div>
  );
}

/** O que cada origem dá e cobra, em lista (o sinal vai em ícone e em texto para o leitor de tela). */
function OriginTerms({ origin }: { origin: BirthOrigin }) {
  const info = BIRTH_ORIGIN_INFO[origin];
  return (
    <span className="mt-1 grid gap-1 text-xs">
      {info.perks.map((perk) => (
        <span key={perk} className="flex items-start gap-1 text-ink-200">
          <Plus size={12} aria-hidden className="mt-1 shrink-0" />
          <span className="sr-only">{T.perk}</span>
          {perk}
        </span>
      ))}
      {info.drawbacks.map((drawback) => (
        <span key={drawback} className="flex items-start gap-1 text-ink-300">
          <Minus size={12} aria-hidden className="mt-1 shrink-0" />
          <span className="sr-only">{T.drawback}</span>
          {drawback}
        </span>
      ))}
    </span>
  );
}

/** A escolha da origem e, em "Nascer em outro país", do país. */
function OriginChooser({ plan, onChange }: { plan: Extract<BirthPlan, { kind: 'career' }>; onChange: (next: BirthPlan) => void }) {
  return (
    <Card title={T.originTitle} bodyClassName="grid gap-4 p-4">
      <p className="text-xs leading-snug text-ink-300">{T.originHint}</p>
      <div role="group" aria-label={T.originGroup} className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {BIRTH_ORIGIN_ORDER.map((id) => (
          <ChoiceCard
            key={id}
            selected={plan.origin === id}
            onSelect={() => onChange({ kind: 'career', origin: id, country: id === 'abroad' ? plan.country : null })}
            title={BIRTH_ORIGIN_INFO[id].name}
            description={
              <>
                {BIRTH_ORIGIN_INFO[id].summary}
                <OriginTerms origin={id} />
              </>
            }
          />
        ))}
      </div>
      {plan.origin === 'abroad' && (
        <div className="grid gap-2 border-t border-ink-700 pt-4">
          <div className="text-sm font-semibold text-ink-100">{T.countryTitle}</div>
          <p className="text-xs leading-snug text-ink-300">{T.countryHint}</p>
          <Segmented
            label={T.countryTitle}
            value={plan.country ?? ''}
            options={abroadCountries().map((n) => ({ value: n.code, label: n.name }))}
            onChange={(country) => onChange({ kind: 'career', origin: 'abroad', country })}
          />
        </div>
      )}
    </Card>
  );
}

/** Os nascimentos já vistos desta semente, para voltar a qualquer um. */
function SeenBirths({ attempt, seen, onChoose }: { attempt: number; seen: number; onChoose: (attempt: number) => void }) {
  return (
    <Card title={T.birthsTitle} bodyClassName="grid gap-2 p-4">
      <p className="text-xs leading-snug text-ink-300">{T.birthsHint}</p>
      <Segmented
        label={T.birthsGroup}
        value={String(attempt)}
        options={Array.from({ length: seen + 1 }, (_, index) => ({ value: String(index), label: T.birthLabel(index) }))}
        onChange={(value) => onChoose(Number(value))}
      />
    </Card>
  );
}

/** Nascimento com o premium: carreira (origem, país, nascimentos) e desafio (família humilde). */
export function PremiumBirth({ plan }: { plan: Extract<BirthPlan, { kind: 'career' | 'challenge' }> }) {
  const navigate = useNavigate();
  const draft = useGameStore((s) => s.birthDraft);
  const beginBirth = useGameStore((s) => s.beginBirth);
  const chooseBirthAttempt = useGameStore((s) => s.chooseBirthAttempt);
  const allowed = useAllowedBirthRerolls();

  useEffect(() => {
    if (!draft) beginBirth();
  }, [draft, beginBirth]);
  useEffect(() => {
    if (draft) noteBirthSeen(draft.seed, draft.attempt);
  }, [draft]);

  // O sorteio do nascimento é curto: refeito a cada desenho, acompanha a origem escolhida sem memória.
  const birth = draft ? planBirth(plan, draft.seed, draft.attempt) : null;
  // A ficha se preenche de novo a cada nascimento (trocar a origem não refaz a revelação).
  const sequence = useRevealSequence(draft ? `${draft.seed}-${draft.attempt}` : 'nenhum');
  if (!draft || !birth) return null;

  const seen = birthsSeen(draft.seed, draft.attempt);
  const left = Math.max(0, Math.min(allowed, maxBirthRerolls()) - seen);
  const ready = planReady(plan);
  const change = (next: BirthPlan) => navigate({ pathname: '/new', search: birthSearch(next) }, { replace: true });

  const more = (
    <Button variant="secondary" onClick={() => chooseBirthAttempt(seen + 1)} disabled={left === 0} aria-label={T.seeMoreLabel(left)}>
      <Eye size={18} aria-hidden />
      {left > 0 ? T.seeMore(left) : T.allSeenShort}
    </Button>
  );
  const proceed = (
    <ScreenAction onClick={() => navigate(`/new/piloto${birthSearch(plan)}`)} disabled={!ready}>
      Continuar
    </ScreenAction>
  );
  const info = !ready ? T.countryMissing : left === 0 ? T.allSeen : T.chosen(draft.attempt, seen);
  const extra = (
    <>
      {plan.kind === 'career' ? (
        <OriginChooser plan={plan} onChange={change} />
      ) : (
        <Card title={T.originTitle} bodyClassName="grid gap-2 p-4">
          <p className="text-sm text-ink-200">{T.challengeOrigin}</p>
          {challengeInfo(plan.challengeId)?.poorStart && <p className="text-xs leading-snug text-ink-300">{T.poorStart}</p>}
        </Card>
      )}
      <SeenBirths attempt={draft.attempt} seen={seen} onChoose={chooseBirthAttempt} />
    </>
  );

  return (
    <BirthFrame
      plan={plan}
      birth={birth}
      sequence={sequence}
      extra={extra}
      info={info}
      onBack={() => navigate(plan.kind === 'challenge' ? '/modos' : '/')}
      controls={
        <>
          {more}
          {proceed}
        </>
      }
    />
  );
}

/** Nascimento do desafio semanal: o da semana, sem outro sorteio e sem origem a escolher. */
export function WeeklyBirth({ week }: { week: number }) {
  const navigate = useNavigate();
  const plan: BirthPlan = { kind: 'weekly', week };
  const birth = useMemo(() => planBirth({ kind: 'weekly', week }, 0, 0), [week]);
  const sequence = useRevealSequence(`semanal-${week}`);
  return (
    <BirthFrame
      plan={plan}
      birth={birth}
      sequence={sequence}
      info={T.weeklyBirth}
      onBack={() => navigate('/modos')}
      extra={
        <Card title={T.originTitle} bodyClassName="grid gap-2 p-4">
          <p className="text-sm text-ink-200">{T.challengeOrigin}</p>
          <p className="text-xs leading-snug text-ink-300">{T.weeklyBirth}</p>
        </Card>
      }
      controls={<ScreenAction onClick={() => navigate(`/new/piloto${birthSearch(plan)}`)}>Continuar</ScreenAction>}
    />
  );
}
