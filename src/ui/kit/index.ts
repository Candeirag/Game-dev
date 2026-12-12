/**
 * O kit do visual "muro dos boxes": os componentes base de todas as telas. Tela nova só usa o
 * que sai daqui e os tokens de `src/ui/tokens.css`; o catálogo (`#/dev/catalogo`, no servidor
 * de desenvolvimento) mostra tudo numa tela.
 */
export { cx, type Tone } from './cx';
export { Button, advanceButtonClass, type ButtonVariant } from './Button';
export { Card, Panel, type CardProps } from './Card';
export { Chip, Pill, Tag } from './Chip';
export { ProgressBar, meterTone } from './ProgressBar';
export { Gauge, Meter, RatingBar } from './meters';
export { TyreBadge, TyreLegend, TYRE_LETTERS, tyreName } from './TyreBadge';
export { TyreGauge, TyreWearBar, tyreWearInfo } from './TyreGauge';
export { Delta } from './Delta';
export { Sparkline } from './Sparkline';
export { LowerThird } from './LowerThird';
export { ChanceOption, DecisionBar } from './Decision';
export { PositionBadge, TableWrap, TeamSwatch, Tower, td, th, type TowerRow } from './Table';
export { WholeRows } from './WholeRows';
export { GenerationTree, TreeBranch, TreeBranches, TreeGeneration } from './Tree';
export { Check, ChoiceCard, EmptyState, PageHeader, Stat, Tabs } from './layout';
export { Segmented, Slider, Switch } from './controls';
export { Portrait, PortraitOr } from './Portrait';
export { Ring } from './Ring';
export { NumberPlate, ResultChips, WeatherBadge, WeatherTag, YouMark, type RecentResult } from './bits';
export { REVEAL_STEP_MS, RevealItem, useRevealSequence, type RevealSequence } from './Reveal';
export { LockedCard, SecretCard } from './Secret';
export { EVENT_CATEGORY_ICONS, StoryCard, StoryOutcome, type StoryChoice, type StoryCounter } from './StoryCard';
export { EffectList, EffectRow, effectRowProps, type EffectRowProps } from './EffectList';
export { GoalColumn, GoalRow, type GoalRowStatus } from './Goal';
export { AwardCard } from './Award';
export { AchievementBadge, HelmetSwatch } from './Achievement';
export { CelebrationCard } from './Celebration';
export { Dialog, dialogTabTarget } from './Dialog';
export { PinPad, pinAfterKey, pinKeyFromKeyboard, type PinDigit, type PinKey } from './PinPad';
export { PriceTag, SandboxBanner, ShopCard, type ShopCardAction, type ShopCardState } from './Shop';
export {
  CelebrationPreview,
  DEFAULT_HELMET_PAINT,
  DEFAULT_LIVERY_PAINT,
  DEFAULT_SUIT_PAINT,
  LiveryPreview,
  PilotFigure,
  helmetPaint,
  type FigurePaint,
  type FigurePattern,
} from './PilotFigure';
