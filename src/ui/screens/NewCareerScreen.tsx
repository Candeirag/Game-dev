import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Minus, Plus } from 'lucide-react';
import type { AttributeKey } from '@/domain/schemas';
import { ATTRIBUTE_LABELS } from '@/domain/labels';
import { counted } from '@/domain/text';
import { BIRTH } from '@/config/balance';
import { PLAYER_BACKGROUNDS, PLAYER_BONUS_MAX_PER_ATTRIBUTE, PLAYER_BONUS_POINTS, PLAYER_MAX_AGE, PLAYER_MIN_AGE, type PlayerBackground } from '@/data/rules';
import { ROOKIE_TEAM_IDS, TEAMS } from '@/data/teams';
import {
  TRAINABLE_ATTRIBUTES,
  birthAttributeBonus,
  birthPotentialBonus,
  challengeInfo,
  challengeMode,
  overallRating,
  playerStartingAttributes,
  validateNewCareerInput,
  weeklyChallengeInput,
  weeklyChallengeSeed,
  weeklyChallengeSetup,
  type NewCareerInput,
} from '@/engine';
import { type AutosaveInUse, AutosaveInUseError, useGameStore } from '@/store/gameStore';
import { hometownOf } from '../components/BirthSheet';
import { CarSprite } from '../components/CarSprite';
import { Card, ChoiceCard, cx, Delta, RatingBar, TeamSwatch } from '@/ui/kit';
import { formatRating } from '../format';
import { ActionBar, ScreenAction } from '../layout/ScreenAction';
import { WIDE_QUERY, useMediaQuery } from '../layout/chrome';
import { AutosaveGuardDialog } from '../modes/AutosaveGuard';
import { type BirthPlan, DEFAULT_PLAN, birthPlanFrom, birthSearch, planBirth, planCountryName, planNationality } from '../modes/modeRoutes';

const field =
  'min-h-11 w-full border border-ink-500 bg-ink-850 px-3 text-sm text-ink-100 placeholder:text-ink-400 transition-colors focus:border-apex-500 focus:outline-none';
const fieldLabel = 'block text-2xs font-medium text-ink-400';
const stepButton = 'grid h-11 w-11 shrink-0 place-items-center border border-ink-500 text-ink-300 transition-colors hover:border-ink-300';

/**
 * Etapa 2 da carreira nova: com o nascimento sorteado na etapa 1, o jogador cria o piloto. Com o
 * premium (Fase 9), o endereço traz o plano da etapa 1 (`modeRoutes.ts`): a origem e o país, um desafio
 * ou o desafio semanal, em que a idade, o perfil e a equipe são os da semana. Sem plano, a carreira de
 * sempre, como era.
 */
export function NewCareerScreen() {
  const draft = useGameStore((s) => s.birthDraft);
  const [params] = useSearchParams();
  const plan = birthPlanFrom(params);
  // O desafio semanal não usa o rascunho: a semente e o nascimento são os da semana.
  if (plan.kind === 'weekly') return <PilotForm seed={weeklyChallengeSeed(plan.week)} attempt={0} plan={plan} />;
  // Sem nascimento sorteado (endereço aberto direto), volta para a etapa 1.
  if (!draft) return <Navigate to={`/new${birthSearch(plan)}`} replace />;
  return <PilotForm seed={draft.seed} attempt={draft.attempt} plan={plan} />;
}

function PilotForm({ seed, attempt, plan = DEFAULT_PLAN }: { seed: number; attempt: number; plan?: BirthPlan }) {
  const navigate = useNavigate();
  const newCareer = useGameStore((s) => s.newCareer);
  const autosaveInUse = useGameStore((s) => s.autosaveInUse);
  const planKey = birthSearch(plan);
  // O plano vem do endereço e é refeito a cada desenho: a chave dele (o trecho `?…`) é o que muda de verdade.
  const birth = useMemo(() => planBirth(birthPlanFrom(new URLSearchParams(planKey)), seed, attempt), [seed, attempt, planKey]);
  // No desafio semanal a idade, o perfil e a equipe são os da semana, iguais para todos.
  const weekly = plan.kind === 'weekly' ? weeklyChallengeSetup(plan.week) : null;
  // Quem nasce no interior não escolhe: só a equipe menor do regional tem vaga para quem mora longe.
  const forcedTeam = birth.region === 'interior' ? BIRTH.INTERIOR_TEAM_ID : (weekly?.teamId ?? null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [chosenAge, setAge] = useState(15);
  const age = weekly?.age ?? chosenAge;
  const [chosenBackground, setBackground] = useState<PlayerBackground>('natural');
  const background = weekly?.background ?? chosenBackground;
  const [bonus, setBonus] = useState<Partial<Record<AttributeKey, number>>>({});
  const [chosenTeam, setChosenTeam] = useState<string>(ROOKIE_TEAM_IDS[1] ?? 'cerrado');
  const teamId = forcedTeam ?? chosenTeam;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Um desafio com o salvamento automático ocupado: o cartão diz qual carreira sai de lá (codigo-1).
  const [autosaveGuard, setAutosaveGuard] = useState<AutosaveInUse | null>(null);
  // O mesmo corte da moldura da carreira: tela deitada (ou larga) põe o formulário em duas colunas.
  const wide = useMediaQuery(WIDE_QUERY);
  // No jogo grátis todo piloto nasce no Brasil (nascer em outro país é do premium, e vem do plano).
  const nationality = planNationality(plan);
  const town = hometownOf(birth);
  const challenge = plan.kind === 'challenge' ? challengeInfo(plan.challengeId) : null;
  const inMode = plan.kind !== 'career';

  const preset = PLAYER_BACKGROUNDS.find((b) => b.id === background) ?? PLAYER_BACKGROUNDS[0]!;
  const used = Object.values(bonus).reduce((a, b) => a + (b ?? 0), 0);
  const remaining = PLAYER_BONUS_POINTS - used;
  // A mesma conta do motor: perfil, pontos livres e o corpo e a mente de nascença.
  const attributes = useMemo(() => playerStartingAttributes({ background, bonus }, birth.aptitudes), [background, bonus, birth]);
  const beforeBonus = useMemo(() => playerStartingAttributes({ background, bonus: {} }, birth.aptitudes), [background, birth]);
  const fromBirth = useMemo(() => birthAttributeBonus(birth.aptitudes), [birth]);
  const potential = Math.min(100, preset.potential + birthPotentialBonus(birth.aptitudes));

  const input: NewCareerInput =
    plan.kind === 'weekly'
      ? weeklyChallengeInput(plan.week, { firstName, lastName, nationality, bonus })
      : {
          firstName,
          lastName,
          nationality,
          age,
          background,
          bonus,
          teamId,
          birthAttempt: attempt,
          ...(plan.kind === 'challenge' ? { mode: challengeMode(plan.challengeId) } : plan.origin !== 'humble' ? { origin: plan.origin } : {}),
        };
  const problems = validateNewCareerInput(input);

  function adjust(key: AttributeKey, delta: number) {
    const current = bonus[key] ?? 0;
    const next = current + delta;
    if (next < 0 || next > PLAYER_BONUS_MAX_PER_ATTRIBUTE || (delta > 0 && remaining <= 0)) return;
    setBonus({ ...bonus, [key]: next });
  }

  async function submit() {
    setError(null);
    if (problems.length) return setError(problems.join(' '));
    setSubmitting(true);
    try {
      await newCareer(input);
      navigate('/dashboard');
    } catch (e) {
      // A store recusa o desafio por cima do salvamento automático: em vez do erro, o cartão com a
      // carreira que está lá e o slot livre para guardá-la.
      const inUse = e instanceof AutosaveInUseError ? await autosaveInUse().catch(() => null) : null;
      if (inUse) setAutosaveGuard(inUse);
      else setError(e instanceof Error ? e.message : String(e));
      setSubmitting(false);
    }
  }

  const safeX = 'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]';

  return (
    <div className="min-h-dvh">
      {/* Faixa fixa: o resumo do piloto e o botão de começar ficam à vista enquanto o formulário rola. */}
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900 pt-[env(safe-area-inset-top)]">
        <div className={cx('mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 py-2', safeX)}>
          <button
            type="button"
            aria-label="Voltar"
            onClick={() => navigate(`/new${planKey}`)}
            className="-ml-2 grid h-11 w-11 shrink-0 place-items-center text-ink-300 transition-colors hover:text-ink-100"
          >
            <ArrowLeft size={20} aria-hidden />
          </button>
          <div className="min-w-40 flex-1">
            <div className="flex items-baseline gap-x-3">
              <h1 className="font-display text-2xl font-bold uppercase leading-none tracking-wide">Crie seu piloto</h1>
              <span className="truncate text-xs font-medium text-ink-400">
                {plan.kind === 'weekly' ? 'Desafio semanal' : challenge ? `Desafio: ${challenge.name}` : 'Nova carreira'} · 2 de 2
              </span>
            </div>
            <div className="mt-1 truncate text-xs text-ink-300">
              {problems.length > 0 ? (
                <span className="text-ink-400">{problems[0]}</span>
              ) : (
                <>
                  <span className="font-semibold text-apex-400">
                    {firstName.trim()} {lastName.trim()}
                  </span>{' '}
                  · {town?.name ?? 'Brasil'} · {age} anos · {preset.name} · {TEAMS.find((t) => t.id === teamId)?.name}
                </>
              )}
            </div>
          </div>
          <div className={cx('flex items-center gap-4', !wide && 'w-full justify-between')}>
            <div className="flex items-center gap-4">
              <HeaderStat label="Geral" value={formatRating(overallRating(attributes))} />
              <HeaderStat label="Potencial" value={potential} muted />
            </div>
            {/* Deitado, o botão de começar vai para a barra fixa do pé da tela, perto do polegar. */}
            {wide ? (
              <ActionBar info={problems[0]}>
                <ScreenAction onClick={() => void submit()} disabled={submitting}>
                  {submitting ? 'Criando…' : inMode ? 'Começar o desafio' : 'Começar carreira'}
                </ScreenAction>
              </ActionBar>
            ) : (
              <ScreenAction onClick={() => void submit()} disabled={submitting}>
                {submitting ? 'Criando…' : inMode ? 'Começar o desafio' : 'Começar carreira'}
              </ScreenAction>
            )}
          </div>
        </div>
        {error && (
          <div role="alert" className="border-t border-gold-400/40 bg-gold-400/10 py-2 text-sm text-gold-400">
            <div className={cx('mx-auto max-w-6xl', safeX)}>{error}</div>
          </div>
        )}
      </header>
      <AutosaveGuardDialog inUse={autosaveGuard} input={input} onClose={() => setAutosaveGuard(null)} />

      {/* Deitado, o formulário termina acima da barra do passo principal (56 px mais a barra de gestos). */}
      <div
        className={cx(
          'mx-auto grid max-w-6xl items-start gap-4 pt-4',
          safeX,
          wide ? 'grid-cols-2 pb-[calc(1.5rem+3.5rem+env(safe-area-inset-bottom))]' : 'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
        )}
      >
        <div className="space-y-4">
          <Card title="1 · Identidade" bodyClassName="p-3">
            <div className="grid grid-cols-10 gap-x-3 gap-y-2">
              <label className="col-span-5 space-y-1">
                <span className={fieldLabel}>Nome</span>
                <input className={field} value={firstName} maxLength={20} onChange={(e) => setFirstName(e.target.value)} placeholder="Ex.: Ana" />
              </label>
              <label className="col-span-5 space-y-1">
                <span className={fieldLabel}>Sobrenome</span>
                <input className={field} value={lastName} maxLength={24} onChange={(e) => setLastName(e.target.value)} placeholder="Ex.: Ribeiro" />
              </label>
              <div className="col-span-4 space-y-1">
                <span className={fieldLabel}>Nascimento</span>
                <div className="flex min-h-11 items-center truncate px-2 text-sm text-ink-200 shadow-frame">
                  {nationality !== 'BR' ? `${planCountryName(plan)} · cresce em ${town?.name ?? 'São Paulo'}` : town ? `${town.name} (BR)` : 'Brasil'}
                </div>
              </div>
              <div className="col-span-6 space-y-1">
                {/* A dica fica fora das opções: o texto do campo fechado cabe inteiro. */}
                <div className="flex items-baseline gap-2 text-2xs">
                  <label htmlFor="new-career-age" className="font-medium text-ink-400">
                    Idade
                  </label>
                  <span id="new-career-age-hint" className="truncate text-ink-400">
                    evolui mais rápido até os 17 anos
                  </span>
                </div>
                {weekly ? (
                  // No desafio semanal a idade é a da semana: aparece, mas não se escolhe.
                  <div id="new-career-age" className="flex min-h-11 items-center px-2 text-sm text-ink-200 shadow-frame">
                    {age} anos
                  </div>
                ) : (
                  <select
                    id="new-career-age"
                    aria-describedby="new-career-age-hint"
                    className={cx(field, 'px-2')}
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                  >
                    {Array.from({ length: PLAYER_MAX_AGE - PLAYER_MIN_AGE + 1 }, (_, i) => PLAYER_MIN_AGE + i).map((a) => (
                      <option key={a} value={a}>
                        {a} anos
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </Card>

          <Card title="2 · Perfil de piloto" bodyClassName="p-3">
            <div className="grid gap-2">
              {PLAYER_BACKGROUNDS.map((b) => (
                <ChoiceCard
                  key={b.id}
                  selected={background === b.id}
                  onSelect={() => setBackground(b.id)}
                  disabled={weekly !== null && b.id !== weekly.background}
                  title={b.name}
                  description={b.description}
                  meta={`Potencial ${Math.min(100, b.potential + birthPotentialBonus(birth.aptitudes))} · Experiência inicial ${b.attributes.experience}`}
                />
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card
            title="3 · Pontos livres"
            action={
              <span className={cx('font-display text-base font-semibold', remaining ? 'text-gold-400' : 'text-ink-400')}>
                {counted(remaining, 'restante', 'restantes')}
              </span>
            }
            bodyClassName="p-3"
          >
            <p className="mb-2 text-xs text-ink-400">
              Distribua {PLAYER_BONUS_POINTS} pontos, no máximo {PLAYER_BONUS_MAX_PER_ATTRIBUTE} por atributo. A experiência só cresce competindo. A seta ao
              lado do número é o que o corpo e a mente de nascença somam ou tiram.
            </p>
            <div className="grid gap-2">
              {TRAINABLE_ATTRIBUTES.map((key) => (
                <div key={key} className="flex items-center gap-2">
                  <div className="w-[7.5rem] shrink-0 text-sm leading-tight">{ATTRIBUTE_LABELS[key]}</div>
                  <div className="min-w-8 flex-1">
                    <RatingBar value={attributes[key]} previous={beforeBonus[key]} />
                  </div>
                  <div className="w-7 shrink-0 text-right font-display text-lg font-semibold leading-none">{attributes[key]}</div>
                  <div className="flex w-10 shrink-0 justify-start">
                    <Delta value={fromBirth[key] ?? 0} className="text-2xs" />
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      aria-label={`Remover ponto de ${ATTRIBUTE_LABELS[key]}`}
                      onClick={() => adjust(key, -1)}
                      disabled={!bonus[key]}
                      className={stepButton}
                    >
                      <Minus size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={`Adicionar ponto em ${ATTRIBUTE_LABELS[key]}`}
                      onClick={() => adjust(key, 1)}
                      disabled={remaining <= 0 || (bonus[key] ?? 0) >= PLAYER_BONUS_MAX_PER_ATTRIBUTE}
                      className={stepButton}
                    >
                      <Plus size={16} aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card title="4 · Equipe" bodyClassName="p-3" className={cx(wide && 'col-span-2')}>
          <p className="mb-2 flex items-start gap-2 text-xs text-ink-400">
            {forcedTeam && <Lock size={14} aria-hidden className="mt-px shrink-0" />}
            {forcedTeam && birth.region === 'interior'
              ? `Quem vem de ${town?.name ?? 'interior'} só consegue vaga na equipe menor do regional, a única que aceita um piloto que mora longe.`
              : forcedTeam
                ? 'No desafio semanal a idade, o perfil e a equipe são os da semana, iguais para todo mundo. Você escolhe o nome e os pontos livres.'
                : 'Como estreante, só as equipes de entrada oferecem vaga. Um kart melhor aumenta a cobrança e o custo da vaga.'}
          </p>
          <div className={cx('grid gap-2', wide && 'grid-cols-3')}>
            {TEAMS.filter((t) => ROOKIE_TEAM_IDS.includes(t.id)).map((t) => (
              <ChoiceCard
                key={t.id}
                selected={teamId === t.id}
                onSelect={() => setChosenTeam(t.id)}
                disabled={forcedTeam !== null && t.id !== forcedTeam}
                title={
                  <span className="flex items-center gap-2">
                    <TeamSwatch team={t} />
                    {t.name}
                  </span>
                }
                description={
                  <span className="flex items-center gap-3">
                    {/* Largura fixa: o kart nunca encosta nos números ao lado. */}
                    <CarSprite categoryId="kart-regional" teamId={t.id} color={t.color} className="w-[min(32%,6rem)] shrink-0" title={`Kart da ${t.name}`} />
                    <span className="flex min-w-0 flex-1 gap-x-3">
                      <CarNumber label="Motor" value={t.car.engine} />
                      <CarNumber label="Chassi" value={t.car.chassis} />
                      <CarNumber label="Confiab." value={t.car.reliability} />
                    </span>
                  </span>
                }
                meta={`Meta: terminar entre os ${t.driverTarget} primeiros`}
              />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Um número do resumo, na faixa do topo. */
function HeaderStat({ label, value, muted = false }: { label: string; value: string | number; muted?: boolean }) {
  return (
    <div className="leading-none">
      <div className="text-2xs font-medium text-ink-400">{label}</div>
      <div className={cx('mt-1 font-display text-2xl font-bold leading-none', muted ? 'text-ink-400' : 'text-ink-100')}>{value}</div>
    </div>
  );
}

/** Um número do kart da equipe (0 a 100). */
function CarNumber({ label, value }: { label: string; value: number }) {
  return (
    <span className="block">
      <span className="block whitespace-nowrap text-2xs font-medium text-ink-400">{label}</span>
      <span className="block font-display text-lg font-semibold leading-tight text-ink-100">{value}</span>
    </span>
  );
}
