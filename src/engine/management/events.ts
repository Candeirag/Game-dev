/**
 * Eventos de gestão: decisões de dirigente que surgem depois de uma etapa.
 * Como os demais, cada escolha tem efeitos em dados (caixa da equipe,
 * reputação, pesquisa, equipe técnica e moral dos pilotos).
 *
 * Desde a Fase 8, os textos estão em variantes (`src/data/managementEvents.ts`) e seguem a regra
 * dos cartões da Fase 5: cada variante sai no máximo uma vez por personagem. A memória é a das
 * histórias (`career.story.seen`, com a chave `management-<tipo>#<variante>`): a cada vez que um
 * tipo aparece, sai a primeira variante que o dirigente ainda não viu; acabadas as variantes, o
 * tipo deixa de aparecer para ele. Os números de cada evento estão em MANAGEMENT_EVENTS
 * (`src/config/balance.ts`); aqui fica só a conta.
 */
import { MANAGEMENT_EVENTS } from '@/config/balance';
import type { CareerState, Effect, EventChoice, PendingEvent, RoundRecord, StoryMemory } from '@/domain/schemas';
import { TEAM_ECONOMY } from '@/data/management';
import {
  MANAGEMENT_EVENT_TEXTS,
  MANAGEMENT_EVENT_TYPES,
  managementVariantKey,
  type ManagementChoiceText,
  type ManagementEventType,
} from '@/data/managementEvents';
import { createRng, hashSeed } from '../rng';
import { money } from '../career/selectors';
import { hasSeen, storyOf } from '../story/memory';

/** Chance de um evento de gestão depois de cada etapa. */
export const MANAGEMENT_EVENT_CHANCE = 0.35;

const budget = (value: number, label: string): Effect => ({ type: 'teamBudget', value: Math.round(value), label });
const sure = (text: string, ...effects: Effect[]): EventChoice['outcomes'] => [{ probability: 1, text, effects }];
/** Dois desfechos: o primeiro com a chance dada, o segundo com o resto (arredondado: 1 − 0,7 dá 0,3 exato no save). */
const either = (chance: number, first: EventChoice['outcomes'][number], second: EventChoice['outcomes'][number]): EventChoice['outcomes'] => [
  { ...first, probability: chance },
  { ...second, probability: Math.round((1 - chance) * 1e6) / 1e6 },
];
const outcome = (text: string, ...effects: Effect[]): EventChoice['outcomes'][number] => ({ probability: 1, text, effects });
const choice = (id: string, words: ManagementChoiceText, outcomes: EventChoice['outcomes']): EventChoice => ({
  id,
  label: words.label,
  description: words.description,
  outcomes,
});

type Content = Pick<PendingEvent, 'title' | 'body' | 'choices'>;
/** Monta o evento com a variante de texto `variant`; null se a condição do tipo não vale (ou a variante não existe). */
type Builder = (career: CareerState, record: RoundRecord, variant: number) => Content | null;

const BUILDERS: Readonly<Record<ManagementEventType, Builder>> = {
  activation: (career, _record, variant) => {
    const m = career.management;
    const sponsor = m?.sponsors[0];
    const write = MANAGEMENT_EVENT_TEXTS.activation[variant];
    if (!m || !sponsor || !write) return null;
    const rules = MANAGEMENT_EVENTS.ACTIVATION;
    const fee = sponsor.perSeason * rules.FEE_SHARE;
    const t = write({ sponsor: sponsor.name, fee: money(career, fee) });
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice(
          'accept',
          t.accept,
          sure(t.accept.text, budget(fee, 'Ação promocional'), { type: 'lineupCondition', stat: 'morale', value: rules.ACCEPT_MORALE }),
        ),
        choice(
          'decline',
          t.decline,
          sure(
            t.decline.text,
            { type: 'teamReputation', value: rules.DECLINE_REPUTATION },
            { type: 'lineupCondition', stat: 'morale', value: rules.DECLINE_MORALE },
          ),
        ),
      ],
    };
  },
  poach: (career, _record, variant) => {
    const m = career.management;
    const director = m?.staff.find((s) => s.role === 'technicalDirector');
    const write = MANAGEMENT_EVENT_TEXTS.poach[variant];
    const rules = MANAGEMENT_EVENTS.POACH;
    if (!m || !director || director.rating < rules.MIN_RATING || !write) return null;
    const raise = director.salary * rules.RAISE_SHARE;
    const t = write({ director: director.name, rating: director.rating, raise: money(career, raise) });
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice(
          'raise',
          t.raise,
          sure(t.raise.text, budget(-raise, 'Aumento do diretor técnico'), { type: 'staffRating', role: 'technicalDirector', value: rules.RAISE_RATING }),
        ),
        choice(
          'talk',
          t.talk,
          either(
            rules.TALK_CHANCE,
            outcome(t.talk.stays),
            outcome(t.talk.upset, { type: 'staffRating', role: 'technicalDirector', value: rules.TALK_FAIL_RATING }),
          ),
        ),
        choice('ignore', t.ignore, sure(t.ignore.text, { type: 'staffRating', role: 'technicalDirector', value: rules.IGNORE_RATING })),
      ],
    };
  },
  directive: (career, _record, variant) => {
    const m = career.management;
    const write = MANAGEMENT_EVENT_TEXTS.directive[variant];
    if (!m || !write) return null;
    const rules = MANAGEMENT_EVENTS.DIRECTIVE;
    const gains = Object.values(m.development.gains).reduce((a, b) => a + b, 0);
    if (gains < rules.MIN_GAINS) return null;
    const fine = TEAM_ECONOMY[m.categoryId].operations * rules.FINE_SHARE;
    const t = write({ fine: money(career, fine) });
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice('comply', t.comply, sure(t.comply.text, { type: 'devProgress', area: null, value: rules.RESEARCH_LOSS })),
        choice(
          'protest',
          t.protest,
          either(
            rules.PROTEST_CHANCE,
            outcome(t.protest.won, { type: 'teamReputation', value: rules.WIN_REPUTATION }),
            outcome(
              t.protest.lost,
              budget(-fine, 'Multa técnica'),
              { type: 'teamReputation', value: rules.LOSE_REPUTATION },
              { type: 'devProgress', area: null, value: rules.RESEARCH_LOSS },
            ),
          ),
        ),
      ],
    };
  },
  clash: (career, record, variant) => {
    const m = career.management;
    const write = MANAGEMENT_EVENT_TEXTS.clash[variant];
    if (!m || !write) return null;
    const rules = MANAGEMENT_EVENTS.CLASH;
    const entries = record.race.entries.filter((e) => e.teamId === m.teamId && e.status === 'finished');
    const [a, b] = entries;
    if (!a || !b || Math.abs(a.position - b.position) > rules.MAX_GAP) return null;
    const t = write({});
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice(
          'talk',
          t.talk,
          either(
            rules.TALK_CHANCE,
            outcome(t.talk.cleared, { type: 'lineupCondition', stat: 'morale', value: rules.TALK_MORALE }),
            outcome(t.talk.worse, { type: 'lineupCondition', stat: 'morale', value: rules.TALK_FAIL_MORALE }),
          ),
        ),
        choice(
          'rules',
          t.rules,
          sure(
            t.rules.text,
            { type: 'lineupCondition', stat: 'confidence', value: rules.RULES_CONFIDENCE },
            { type: 'teamReputation', value: rules.RULES_REPUTATION },
          ),
        ),
        choice('ignore', t.ignore, sure(t.ignore.text, { type: 'lineupCondition', stat: 'morale', value: rules.IGNORE_MORALE })),
      ],
    };
  },
  factory: (career, _record, variant) => {
    const m = career.management;
    const write = MANAGEMENT_EVENT_TEXTS.factory[variant];
    if (!m || !write) return null;
    const rules = MANAGEMENT_EVENTS.FACTORY;
    const overtime = TEAM_ECONOMY[m.categoryId].operations * rules.OVERTIME_SHARE;
    const t = write({ overtime: money(career, overtime) });
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice('overtime', t.overtime, sure(t.overtime.text, budget(-overtime, 'Horas extras na fábrica'))),
        choice('delay', t.delay, sure(t.delay.text, { type: 'devProgress', area: null, value: rules.DELAY_RESEARCH })),
      ],
    };
  },
  windfall: (career, record, variant) => {
    const m = career.management;
    const write = MANAGEMENT_EVENT_TEXTS.windfall[variant];
    if (!m || !write) return null;
    const rules = MANAGEMENT_EVENTS.WINDFALL;
    const best = record.race.entries.find((e) => e.teamId === m.teamId && e.status === 'finished' && e.position <= rules.MAX_POSITION);
    if (!best) return null;
    const bonus = TEAM_ECONOMY[m.categoryId].operations * rules.BONUS_SHARE;
    const t = write({ position: best.position, bonus: money(career, bonus) });
    return {
      title: t.title,
      body: t.body,
      choices: [
        choice('research', t.research, sure(t.research.text, { type: 'devProgress', area: null, value: rules.RESEARCH })),
        choice(
          'staff',
          t.staff,
          sure(
            t.staff.text,
            { type: 'staffRating', role: 'chiefMechanic', value: rules.MECHANIC_RATING },
            { type: 'lineupCondition', stat: 'morale', value: rules.STAFF_MORALE },
          ),
        ),
        choice('keep', t.keep, sure(t.keep.text, budget(bonus, 'Bônus de pódio'))),
      ],
    };
  },
};

/** A primeira variante de um tipo que o personagem ainda não viu (null: já viu todas). */
export function nextManagementVariant(story: StoryMemory, type: ManagementEventType): number | null {
  const index = MANAGEMENT_EVENT_TEXTS[type].findIndex((_write, i) => !hasSeen(story, managementVariantKey(type, i)));
  return index >= 0 ? index : null;
}

/**
 * Evento de gestão desta etapa, se houver. Cada tipo acontece no máximo uma vez por temporada, e
 * cada variante de texto, uma vez por personagem: o evento leva a chave da variante (`storyKey`),
 * que quem o põe na fila grava na memória (`markSeen`).
 */
export function managementRoundEvent(career: CareerState, record: RoundRecord): PendingEvent | null {
  if (!career.management) return null;
  const rng = createRng(hashSeed(career.seed, career.season, record.round, 'management-event'));
  if (rng.next() >= MANAGEMENT_EVENT_CHANCE) return null;
  const used = new Set([...career.eventLog, ...career.pendingEvents].filter((e) => e.season === career.season).map((e) => e.definitionId));
  const story = storyOf(career);
  // A ordem dos tipos é a de sempre (MANAGEMENT_EVENT_TYPES): ela entra no sorteio.
  const candidates = MANAGEMENT_EVENT_TYPES.filter((type) => !used.has(`management-${type}`)).flatMap((type) => {
    const variant = nextManagementVariant(story, type);
    const content = variant === null ? null : BUILDERS[type](career, record, variant);
    return variant !== null && content ? [{ type, variant, content }] : [];
  });
  const picked = candidates[Math.floor(rng.next() * candidates.length)];
  if (!picked) return null;
  return {
    id: `s${career.season}-r${record.round}-management-${picked.type}`,
    definitionId: `management-${picked.type}`,
    category: 'management',
    season: career.season,
    round: record.round,
    ...picked.content,
    storyKey: managementVariantKey(picked.type, picked.variant),
  };
}
