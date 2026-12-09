/**
 * Catálogo do sistema de design: os tokens e os componentes base numa tela só, para conferir o
 * visual de uma vez. Só existe no servidor de desenvolvimento (`npm run dev`, `#/dev/catalogo`):
 * a rota não é registrada no build de produção e este arquivo não entra no pacote.

 */
import { ArrowLeft, CircleCheck, Eye, Flag, Headset, Mountain, Play, Trash2, TriangleAlert, Trophy, UserRound, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_NAMES, FIRST_CATEGORY_ID, TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import { EVENT_CATEGORY_LABELS } from '@/domain/labels';
import { EVENT_CATEGORIES, type EventCategory, TYRE_COMPOUNDS } from '@/domain/schemas';
import type { StoryEffectView } from '@/engine';
import {
  AchievementBadge,
  advanceButtonClass,
  AwardCard,
  Button,
  CelebrationCard,
  GoalColumn,
  GoalRow,
  HelmetSwatch,
  Card,
  ChanceOption,
  Check,
  Chip,
  ChoiceCard,
  DecisionBar,
  Delta,
  EffectList,
  EmptyState,
  EVENT_CATEGORY_ICONS,
  Gauge,
  GenerationTree,
  LockedCard,
  LowerThird,
  Meter,
  NumberPlate,
  PageHeader,
  Portrait,
  PositionBadge,
  ProgressBar,
  ResultChips,
  RevealItem,
  Ring,
  SandboxBanner,
  SecretCard,
  Segmented,
  Slider,
  Sparkline,
  Stat,
  StoryCard,
  StoryOutcome,
  Switch,
  Tabs,
  td,
  th,
  Tower,
  type TowerRow,
  TreeBranch,
  TreeBranches,
  TreeGeneration,
  TyreBadge,
  TyreGauge,
  TyreLegend,
  TyreWearBar,
  useRevealSequence,
  WholeRows,
} from '@/ui/kit';
import { formatInterval, formatMoneyAs } from '../format';
import { DialogDemo, FigureDemo, PinPadDemo, PriceTagDemo, ShopCardDemo } from './ShopKitDemos';

const INK = ['950', '900', '850', '800', '700', '600', '500', '400', '300', '200', '100'] as const;
const INK_ROLE: Record<(typeof INK)[number], string> = {
  '950': 'fundo',
  '900': 'chapa',
  '850': 'chapa realçada',
  '800': 'chapa alta',
  '700': 'linha',
  '600': 'linha forte',
  '500': 'contorno',
  '400': 'texto apagado',
  '300': 'texto secundário',
  '200': 'texto de apoio',
  '100': 'texto principal',
};
const SIGNAL = [
  ['apex-500', 'ação principal'],
  ['apex-400', 'vermelho em texto'],
  ['apex-600', 'pressionado'],
  ['go-400', 'bom'],
  ['gold-400', 'atenção'],
  ['rain-400', 'pista molhada'],
] as const;
const TYPE = [
  ['text-2xs', '11 px', 'Rótulo mínimo'],
  ['text-xs', '12 px', 'Legenda e tabela densa'],
  ['text-sm', '14 px', 'Texto corrido'],
  ['text-base', '16 px', 'Texto de destaque'],
  ['text-lg', '18 px', 'Subtítulo'],
  ['text-xl', '20 px', 'Número médio'],
  ['text-2xl', '24 px', 'Número grande'],
  ['text-title', '28 px', 'Título de tela'],
] as const;
const SPACE = [
  ['1', '4 px', 'meio passo'],
  ['2', '8 px', ''],
  ['4', '16 px', ''],
  ['6', '24 px', ''],
  ['8', '32 px', ''],
  ['12', '48 px', ''],
] as const;

function Swatch({ token, role }: { token: string; role: string }) {
  return (
    <div className="min-w-0">
      <div className="h-10 shadow-frame" style={{ background: `var(--color-${token})` }} />
      <div className="mt-1 truncate text-xs font-semibold text-ink-100">{token}</div>
      <div className="truncate text-2xs text-ink-400">{role}</div>
    </div>
  );
}

/** A revelação em sequência, com um botão para recomeçar. */
function RevealDemo() {
  const [round, setRound] = useState(0);
  const sequence = useRevealSequence(round);
  return (
    <div className="space-y-2">
      <div className="grid gap-2 md:grid-cols-4">
        {['Reflexo 72', 'Físico 48', 'Frieza 61', 'Carisma 35'].map((text, i) => (
          <RevealItem key={text} index={i} sequence={sequence}>
            <div className="bg-ink-850 p-2 text-sm text-ink-100 shadow-frame">{text}</div>
          </RevealItem>
        ))}
      </div>
      <Button onClick={() => setRound((r) => r + 1)}>Revelar de novo</Button>
    </div>
  );
}

function Section({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <Card title={title} className={wide ? 'md:col-span-2' : undefined} bodyClassName="space-y-4 p-4">
      {children}
    </Card>
  );
}

const TOWER: TowerRow[] = [
  { id: 'a', position: 1, color: '#4f8df7', name: 'ALV', team: 'Azure Motorsport', value: 'Líder', tyre: <TyreBadge compound="medium" /> },
  {
    id: 'b',
    position: 2,
    color: '#f2b33d',
    name: 'ROC',
    team: 'Castilla Racing',
    value: formatInterval(1.204),
    tyre: <TyreBadge compound="soft" />,
    battle: true,
    marks: <Delta value={2} signless className="text-2xs" />,
  },
  {
    id: 'c',
    position: 3,
    color: '#d93826',
    name: 'VOC',
    team: 'Sua equipe',
    value: formatInterval(1.538),
    tyre: <TyreBadge compound="hard" />,
    mine: true,
    battle: true,
  },
  {
    id: 'd',
    position: 4,
    color: '#3ecf8e',
    name: 'MEN',
    team: 'Stallion Autosport',
    value: 'BOX',
    tyre: <TyreBadge compound="intermediate" />,
    marks: <Delta value={-1} signless className="text-2xs" />,
  },
  { id: 'e', position: '–', color: '#9aa3b2', name: 'SIL', team: 'Vortex Racing', value: 'Quebra', tyre: <TyreBadge compound="wet" />, out: true },
];

/** Um efeito de cada tipo, para conferir ícone, texto e seta de todos. */
const ALL_EFFECTS: StoryEffectView[] = [
  { kind: 'cash', value: -1400 },
  { kind: 'stat', stat: 'morale', value: 6 },
  { kind: 'stat', stat: 'teamTrust', value: -8 },
  { kind: 'rivalry', name: 'Caio Brandão', value: 15 },
  { kind: 'sponsorMood', name: 'Padaria Estrela', value: -10 },
  { kind: 'sponsorAdded', name: 'Oficina Ponteiro', perSeason: 18_000, target: 8 },
  { kind: 'sponsorRemoved', name: 'Padaria Estrela' },
  { kind: 'grid', name: null, places: 3 },
  { kind: 'penaltyPoints', value: 2 },
  { kind: 'points', value: -5 },
  { kind: 'interest', team: 'Vortex Racing', value: 12 },
  { kind: 'attribute', attribute: 'racecraft', value: 1.5 },
  { kind: 'injury', description: 'Punho torcido', rounds: 2, serious: false },
  { kind: 'car', value: -1.5 },
  { kind: 'seatCost', value: 960 },
  { kind: 'releaseFee', value: 4500 },
  { kind: 'relationship', value: 8 },
  { kind: 'academy', name: 'Academia Vortex Racing' },
  { kind: 'remember', name: 'Marta Ribeiro', role: 'chefe de equipe' },
  { kind: 'attitude', name: 'Marta Ribeiro', value: 20 },
  { kind: 'follows', name: 'Caio Brandão' },
  { kind: 'joinsTeam', name: 'Marta Ribeiro', team: 'Vortex Racing' },
  { kind: 'chain', ends: false },
  { kind: 'chain', ends: true },
  { kind: 'note', topic: 'family', text: 'Nasce Lia Ribeiro' },
  { kind: 'note', topic: 'team', text: 'Caixa da equipe', value: -120_000, money: true },
  { kind: 'note', topic: 'move', text: 'Mudança para São Paulo: acabam as viagens do interior' },
];

/** O chip de categoria do cartão, com o ícone de cada uma. */
function CategoryChip({ category }: { category: EventCategory }) {
  const Icon = EVENT_CATEGORY_ICONS[category];
  return <Chip icon={<Icon size={12} aria-hidden className="shrink-0" />}>{EVENT_CATEGORY_LABELS[category]}</Chip>;
}

/** O cartão de decisão: tocar numa escolha vira o cartão no desfecho; "Continuar" volta ao começo. */
function StoryDemo() {
  const [chosen, setChosen] = useState<string | null>(null);
  if (chosen)
    return (
      <StoryOutcome
        key="desfecho"
        className="enter"
        title="O chefe de equipe quer uma resposta"
        counter={{ current: 1, total: 2 }}
        choiceLabel={chosen}
        text="Marta aperta a sua mão e promete as peças novas para a próxima etapa. Na saída, avisa que vai cobrar o resultado."
        note="Falta 1 decisão"
        action={
          <Button variant="primary" onClick={() => setChosen(null)}>
            Próxima decisão
          </Button>
        }
      >
        <EffectList
          effects={[
            { kind: 'stat', stat: 'teamTrust', value: 7 },
            { kind: 'cash', value: -1400 },
            { kind: 'remember', name: 'Marta Ribeiro', role: 'chefe de equipe' },
            { kind: 'chain', ends: false },
          ]}
        />
      </StoryOutcome>
    );
  return (
    <StoryCard
      key="cartao"
      className="enter"
      category="track"
      chain={{ title: 'Velho conhecido' }}
      speaker={{ name: 'Marta Ribeiro', role: 'chefe de equipe' }}
      counter={{ current: 1, total: 2 }}
      title="O chefe de equipe quer uma resposta"
      body="Depois da quebra no treino, Marta chama você no caminhão: ou a família ajuda a pagar as peças novas, ou o kart corre com o motor velho até o fim do ano."
      choices={[
        { id: 'pagar', label: 'Pagar as peças' },
        { id: 'brigar', label: 'Cobrar a equipe pela quebra', unlock: { kind: 'trait', name: 'Pavio curto' }, uncertain: true },
        { id: 'charme', label: 'Convencer um patrocinador a pagar', unlock: { kind: 'aptitude', name: 'Carisma' } },
        { id: 'antigo', label: 'Correr com o motor velho', description: 'Sem gastar agora; o kart perde rendimento.', uncertain: true },
      ]}
      onChoose={(id) => setChosen(id === 'pagar' ? 'Pagar as peças' : 'Uma das outras escolhas')}
    />
  );
}

export default function CatalogScreen() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [choice, setChoice] = useState(0);
  const [on, setOn] = useState(true);
  const [size, setSize] = useState<'p' | 'm' | 'g'>('m');
  const [volume, setVolume] = useState(60);
  const [option, setOption] = useState<string | null>('fora');
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1500px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <Link to="/" className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
        <ArrowLeft size={18} aria-hidden />
        Menu principal
      </Link>
      <PageHeader title="Catálogo" eyebrow='Sistema de design "muro dos boxes" · títulos em Barlow Condensed, texto em Inter' />
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Section title="Cores" wide>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-11">
            {INK.map((step) => (
              <Swatch key={step} token={`ink-${step}`} role={INK_ROLE[step]} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SIGNAL.map(([token, role]) => (
              <Swatch key={token} token={token} role={role} />
            ))}
          </div>
        </Section>

        <Section title="Tipografia">
          <div>
            <div className="font-display text-4xl font-bold uppercase leading-none tracking-wide">Grande Prêmio 2031</div>
            <div className="mt-1 text-xs text-ink-400">Título (fonte condensada): títulos, nomes e números grandes, a partir de 16 px.</div>
          </div>
          <ul className="space-y-1">
            {TYPE.map(([cls, px, use]) => (
              <li key={cls} className="flex items-baseline gap-4">
                <span className="w-16 shrink-0 text-2xs text-ink-400">{px}</span>
                <span className={cls}>{use} 0123456789</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-400">Texto em Inter. Números com largura fixa: 1:23.456 · +0.234 · R$ 1.250.000</p>
        </Section>

        <Section title="Espaçamento, cantos e sombras">
          <ul className="space-y-1">
            {SPACE.map(([step, px, note]) => (
              <li key={step} className="flex items-center gap-4 text-xs">
                <span className="w-24 shrink-0 text-ink-300">
                  passo {step} · {px}
                </span>
                <span className="h-2 bg-apex-400" style={{ width: `calc(var(--spacing) * ${step})` }} />
                <span className="text-ink-400">{note}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4">
            {(['sm', 'md', 'lg'] as const).map((s) => (
              <div
                key={s}
                className="chamfer grid h-14 w-24 place-items-center bg-ink-700 text-xs text-ink-100"
                style={{ ['--chamfer' as string]: `var(--chamfer-${s})` }}
              >
                chanfro {s}
              </div>
            ))}
            <div className="grid h-14 w-24 place-items-center bg-ink-800 text-xs text-ink-100 shadow-ring">contorno</div>
            <div className="grid h-14 w-24 place-items-center bg-ink-800 text-xs text-ink-100 shadow-pop">flutuante</div>
            <div className="overlay grid h-14 w-24 place-items-center text-xs text-ink-100">camada</div>
          </div>
        </Section>

        <Section title="Botões">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">
              <Play size={16} aria-hidden />
              Primário
            </Button>
            <Button>Secundário</Button>
            <Button variant="danger">
              <Trash2 size={16} aria-hidden />
              Perigo
            </Button>
            <Button variant="ghost">Discreto</Button>
            <Button disabled>Desativado</Button>
            <Button variant="primary" disabled>
              Primário desativado
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={advanceButtonClass('accent')}>
              Ir para a largada
            </button>
            <button type="button" className={advanceButtonClass('attention')}>
              Resolver decisão
            </button>
            <button type="button" disabled className={advanceButtonClass('accent')}>
              Avançar (desativado)
            </button>
          </div>
        </Section>

        <Section title="Chips, variação e posição">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>Neutro</Chip>
            <Chip tone="good">Na meta</Chip>
            <Chip tone="attention">Lesionado</Chip>
            <Chip tone="accent" icon={<Flag size={12} aria-hidden />}>
              Você
            </Chip>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Delta value={2} signless suffix=" posições" />
            <Delta value={-1} signless suffix=" posição" />
            <Delta value={3.4} />
            <Delta value={-4000} format={(v) => formatMoneyAs(v, 'BRL')} />
            <Delta value={0} showZero />
            <Delta value={-0.234} goodWhen="down" format={(v) => v.toFixed(3)} suffix=" s" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PositionBadge position={1} />
            <PositionBadge position={7} />
            <PositionBadge position={14} />
            <PositionBadge position={20} dnf />
            <ResultChips
              results={[
                { round: 1, position: 2, dnf: false },
                { round: 2, position: 9, dnf: false },
                { round: 3, position: 15, dnf: true },
                { round: 4, position: null, dnf: false },
              ]}
            />
            <NumberPlate number={27} color="#d93826" />
          </div>
        </Section>

        <Section title="Retratos">
          <div className="flex flex-wrap items-end gap-4">
            <Portrait src={null} name="Ana Teste" color="#d93826" size="sm" />
            <Portrait src={null} name="Marcos Rocha" color="#f2b33d" />
            <Portrait src={null} name="Lia Alves" color="#4f8df7" size="lg" />
          </div>
          <p className="text-xs text-ink-400">Moldura padrão (4:5, chanfro e a cor da equipe na base). Sem imagem importada, aparecem as iniciais.</p>
        </Section>

        <Section title="Pneus">
          <div className="flex flex-wrap items-center gap-4">
            {TYRE_COMPOUNDS.map((compound) => (
              <TyreBadge key={compound} compound={compound} size="md" withLabel />
            ))}
          </div>
          <TyreLegend compounds={TYRE_COMPOUNDS} />
          <p className="text-xs text-ink-400">
            Cada composto tem a cor do anel e a letra das transmissões (S, M, H, I, W); o nome em português vai no texto de apoio e na legenda.
          </p>
        </Section>

        <Section title="Medidor de pneu">
          <TyreGauge compound="medium" wear={0.08} />
          <TyreGauge compound="medium" wear={0.52} />
          <TyreGauge
            compound="soft"
            wear={0.66}
            trailing={
              <Sparkline values={[83.1, 83.0, 83.2, 83.5, 84.1]} label="Tempo de volta nas últimas 5 voltas: de 1:23.100 a 1:24.100" width={40} height={14} />
            }
          />
          <TyreGauge compound="hard" wear={0.93} caption />
          <div className="flex items-center gap-4 text-xs text-ink-300">
            Só a barra, para listas:
            <TyreWearBar compound="medium" wear={0.2} className="w-8" />
            <TyreWearBar compound="medium" wear={0.6} className="w-8" />
            <TyreWearBar compound="medium" wear={0.9} className="w-8" />
          </div>
          <p className="text-xs text-ink-400">
            A barra enche conforme o pneu gasta; o risco claro é o penhasco do composto. O estado vem sempre em número e em palavra (novo, bom, gasto, no
            limite, acabado), com o triângulo perto do fim: a cor só acompanha. Os limites são os do motor, os mesmos do rádio do engenheiro.
          </p>
        </Section>

        <Section title="Barras e medidores">
          <ProgressBar value={62} label="Progresso: 62 de 100" />
          <ProgressBar value={74} previous={68} label="Atributo: 74, eram 68" />
          <Meter label="Moral" value={82} />
          <Meter label="Condição física" value={34} hint="Abaixo de 40 pede atenção." />
          <Gauge label="Motor" value={71} />
          <div className="flex items-center gap-4">
            <Ring value="68" label="Geral" fraction={0.68} tone="accent" />
            <Ring value="3º" label="Camp." fraction={0.85} tone="good" />
            <Stat label="Caixa" value={formatMoneyAs(1_250_000, 'BRL', { compact: true })} hint={formatMoneyAs(1_250_000, 'BRL', { compact: false })} />
          </div>
        </Section>

        <Section title="Gráficos pequenos">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <Sparkline values={[52, 55, 59, 61, 66, 68]} label="Geral por temporada: de 52 a 68 em 6 temporadas" tone="good" />
              <span className="text-sm">
                68 <Delta value={16} className="text-xs" />
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkline values={[35, 44, 20, -12, 8, 31]} label="Caixa por temporada: de R$ 35 mil a R$ 31 mil em 6 temporadas" tone="attention" zeroLine />
              <span className="text-sm">R$ 31 mil</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkline values={[40]} label="Ainda sem histórico" />
              <span className="text-xs text-ink-400">sem histórico</span>
            </div>
          </div>
        </Section>

        <Section title="Torre de classificação">
          {/* Com WholeRows, a torre mostra só linhas inteiras e assenta no começo de uma linha ao parar de rolar. */}
          <div className="flex h-[7.5rem] max-w-xs flex-col bg-ink-900 shadow-frame">
            <WholeRows>
              <Tower label="Exemplo de torre" rows={TOWER} />
              <TyreLegend compounds={['medium', 'soft', 'hard', 'intermediate', 'wet']} className="border-t border-ink-700 px-2 py-2" />
            </WholeRows>
          </div>
          <p className="text-xs text-ink-400">
            Faixa vermelha e nome em vermelho: o jogador. Moldura clara: os dois pilotos da disputa em foco. A lista (WholeRows) mostra só linhas inteiras: role
            para ver as outras.
          </p>
        </Section>

        <Section title="Tabela">
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Pos.</th>
                <th className={th}>Piloto</th>
                <th className={`${th} text-right`}>Pontos</th>
                <th className={`${th} text-right`}>Dif.</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['1', 'A. Alves', '186', '–'],
                ['2', 'M. Rocha', '171', '−15'],
                ['3', 'Você', '164', '−22'],
              ].map(([pos, name, points, gap]) => (
                <tr key={pos} className="border-t border-ink-700">
                  <td className={td}>{pos}</td>
                  <td className={td}>{name}</td>
                  <td className={`${td} text-right`}>{points}</td>
                  <td className={`${td} text-right`}>{gap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="Abas, escolhas e controles">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'a', label: 'Resumo' },
              { value: 'b', label: 'Contrato' },
              { value: 'c', label: 'Pilotos' },
            ]}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <ChoiceCard selected={choice === 0} onSelect={() => setChoice(0)} title="Conservador" description="Poupa pneus e combustível." meta="Risco baixo" />
            <ChoiceCard selected={choice === 1} onSelect={() => setChoice(1)} title="Agressivo" description="Ataca desde a largada." meta="Risco alto" />
          </div>
          <Segmented
            label="Tamanho"
            value={size}
            onChange={setSize}
            options={[
              { value: 'p', label: 'Pequeno' },
              { value: 'm', label: 'Padrão' },
              { value: 'g', label: 'Grande' },
            ]}
          />
          <Switch label="Interruptor" hint="O estado aparece na posição, no visto e no texto." checked={on} onChange={setOn} />
          <Switch label="Interruptor desativado" checked={false} onChange={() => {}} disabled />
          <Slider label="Volume" value={volume} onChange={setVolume} />
        </Section>

        <Section title="Requisitos e estado vazio">
          <ul className="space-y-1">
            <Check met>Licença de Kart Brasileiro (você tem)</Check>
            <Check met={false}>Reputação 40 (você tem 31)</Check>
          </ul>
          <EmptyState title="Nenhuma proposta">As propostas chegam no fim da temporada.</EmptyState>
        </Section>

        <Section title="Revelação, segredos e opções bloqueadas" wide>
          <RevealDemo />
          <div className="grid gap-2 md:grid-cols-3">
            <SecretCard hidden hint="Talento ou defeito" />
            <SecretCard
              hidden={false}
              kind="talent"
              title="Gênio na chuva"
              description="Ganha tempo e erra menos com a pista molhada."
              meta="Temporada 1, etapa 4"
            />
            <SecretCard
              hidden={false}
              kind="defect"
              title="Pavio curto"
              description="Ataca com vontade demais: mais toques nas disputas."
              meta="Temporada 2, etapa 1"
            />
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <LockedCard title="Família de piloto" summary="O sobrenome abre portas no paddock.">
              <span className="text-xs text-ink-300">O que a opção daria, sem botão de compra.</span>
            </LockedCard>
          </div>
          <p className="text-xs text-ink-400">
            A revelação entra item por item (cada um em 300 ms, só o atraso cresce); com menos movimento, tudo aparece de uma vez. O segredo escondido mostra só
            o "?"; revelado, talento e defeito vêm com ícone e palavra, nunca só com a cor.
          </p>
        </Section>

        <Section title="Metas em três tempos" wide>
          <div className="grid gap-4 md:grid-cols-3">
            <GoalColumn title="Esta etapa">
              <GoalRow
                icon={<Users size={14} />}
                title="A equipe quer você entre os 8 primeiros"
                detail="Meta da equipe para a corrida."
                status="open"
                progress={null}
              />
              <GoalRow
                icon={<Eye size={14} />}
                title="Um olheiro da Vórtice (Itália) está assistindo"
                detail="Para impressionar: terminar até o 6º lugar."
                status="met"
                progress={null}
              />
            </GoalColumn>
            <GoalColumn title="Esta temporada">
              <GoalRow icon={<Users size={14} />} title="Meta da equipe: entre os 8 primeiros" detail="11º no campeonato." status="open" progress={0.7} />
            </GoalColumn>
            <GoalColumn title="Longo prazo">
              <GoalRow
                icon={<Mountain size={14} />}
                title={`Chegar ${categoryRef(TOP_CATEGORY_ID, 'a')}`}
                detail="Degrau 2 de 7."
                status="open"
                progress={2 / 7}
              />
              <GoalRow icon={<Trophy size={14} />} title="Renovar com a Padaria Central" detail="A meta era o 5º lugar." status="missed" progress={null} />
            </GoalColumn>
          </div>
        </Section>

        <Section title="Prêmios, conquistas e capacetes" wide>
          <div className="grid gap-4 md:grid-cols-2">
            <AwardCard
              award="Piloto do ano"
              winner="Rita Duarte"
              team="Equipe Vórtice"
              teamColor="#2f6fd0"
              detail="Título com 5 vitórias, com o 4º carro do grid"
              mine
            />
            <AwardCard award="Revelação" winner="Caio Lemos" team="Cerrado Kart" teamColor="#d4a72c" detail="17 anos, 3º no campeonato" />
            <AchievementBadge
              title="Primeiro título"
              description="Vença um campeonato."
              unlocked
              meta="12/03/2027 · Família Duarte"
              reward="Libera: capacete dourado"
            />
            <AchievementBadge
              title="Pais e filhos"
              description="Tenha títulos em duas gerações seguidas."
              unlocked={false}
              reward="Libera: capacete da família"
            />
            <AchievementBadge title="Por um ponto" description="Termine um campeonato em 2º, a um ponto do título." unlocked={false} secret />
            <div className="flex items-center gap-2">
              <HelmetSwatch shell="#d9a821" stripe="#1b1f27" pattern="stripe" />
              <HelmetSwatch shell="#14171c" stripe="#e3b23c" pattern="star" />
              <HelmetSwatch shell="#2a6fd6" stripe="#eef3fb" pattern="drops" />
              <HelmetSwatch shell="#7d1f2e" stripe="#f1f2f4" pattern="chevron" />
            </div>
          </div>
        </Section>

        <Section title="Diálogo (modal)" wide>
          <DialogDemo />
          <p className="text-xs text-ink-400">
            Trava o resto da tela até ser respondido: o foco entra no diálogo, fica preso nele (o Tab dá a volta) e volta para o botão que o abriu. Fecha com
            Esc e pelo X; tocar fora também fecha, menos nas perguntas (`dismissable=false`). As ações ficam no pé, todas com a mesma largura e, quando a
            escolha é de quem joga (comprar ou não, aceitar ou não), com o mesmo botão: recusar pesa o mesmo que aceitar. Em tela cheia (o anúncio de teste), o
            fundo é opaco e o botão de fechar é grande e fica sempre à vista; `closable=false` o deixa desativado enquanto a tela não libera. A camada é o token
            `--layer-dialog`, acima de todas as barras e gavetas. Entra e sai esmaecendo; com menos movimento, só esmaece.
          </p>
        </Section>

        <Section title="Teclado de PIN" wide>
          <PinPadDemo />
          <p className="text-xs text-ink-400">
            Teclas de 44 px com 8 px entre elas. Os dígitos viram pontos cheios; o leitor de tela ouve só quantos foram digitados. O erro (triângulo) e o
            bloqueio (cadeado) vêm em texto com ícone; bloqueado, as teclas ficam desativadas. Aceita o teclado físico (algarismos e Backspace) quando o foco
            está nele, sem campo de texto e sem foco automático que role a página. Com espaço ao lado, os pontos vão para a esquerda das teclas.
          </p>
        </Section>

        <Section title="Etiqueta de preço e tarja do modo de teste">
          <PriceTagDemo />
          <SandboxBanner />
          <p className="text-xs text-ink-400">
            O preço é dinheiro de verdade: o texto vem pronto da loja do aparelho e leva sempre o rótulo "Preço", separado do que a compra entrega. Não passa
            pelo formatador do dinheiro do jogo. No modo de teste, a etiqueta avisa que o preço é de referência e a tarja âmbar acompanha toda tela de compra.
          </p>
        </Section>

        <Section title="Cartão de produto" wide>
          <ShopCardDemo />
          <p className="text-xs text-ink-400">
            A prévia, o tipo, o nome, a lista fixa do que a compra entrega e o preço. O estado vem em palavra e ícone: à venda (só o preço), "Comprado" (visto),
            "Em uso" (visto no círculo e moldura vermelha) e "Bloqueado" (cadeado, com a frase dos responsáveis). Comprado, o preço some. Nenhum selo de oferta,
            contagem regressiva ou preço riscado.
          </p>
        </Section>

        <Section title="Piloto e pinturas desenhados" wide>
          <FigureDemo />
          <p className="text-xs text-ink-400">
            Desenhados pelo jogo em SVG, a partir da paleta e do padrão de cada item (faixa, metades, chama, xadrez): o piloto de frente, com capacete e
            macacão, e a pintura no carro e no kart vistos de cima, com o bico para a direita, como na corrida. O capacete aceita também os enfeites dos
            capacetes das conquistas (estrela, gotas, divisa). Sem item, vale o padrão do jogo: grafite com o vermelho de destaque. O traço claro em volta
            segura as pinturas escuras sobre as chapas. Servem de 48 a 160 px.
          </p>
        </Section>

        <Section title="Momento marcante" wide>
          <CelebrationCard
            eyebrow="Momento marcante"
            title="Primeira vitória"
            name="Rita Duarte"
            team="Equipe Vórtice"
            teamColor="#2f6fd0"
            detail="Largou em 4º e venceu em Interlagos"
            meta={`2027 · ${CATEGORY_NAMES[FIRST_CATEGORY_ID].name} · Kartódromo`}
          />
        </Section>

        <Section title="Árvore da família" wide>
          <GenerationTree label="Gerações da família Duarte">
            <TreeGeneration marker="1ª" markerLabel="1ª geração">
              <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
                <div>
                  <div className="font-display text-xl font-bold uppercase leading-tight text-ink-100">Rita Duarte</div>
                  <p className="text-sm text-ink-300">1998 a 2049 · À frente da família de 2014 a 2049</p>
                </div>
                <TreeBranches title="Seguiram outro caminho" label="Parentes da 1ª geração que seguiram outro caminho">
                  <TreeBranch>
                    <span className="text-sm font-semibold text-ink-100">Caio Duarte</span>
                    <span className="block text-xs text-ink-300">Engenharia · nível no ofício: 64</span>
                  </TreeBranch>
                  <TreeBranch>
                    <span className="text-sm font-semibold text-ink-100">Lia Duarte</span>
                    <span className="block text-xs text-ink-300">Negócios · nunca correu</span>
                  </TreeBranch>
                </TreeBranches>
              </div>
            </TreeGeneration>
            <TreeGeneration marker="2ª" markerLabel="2ª geração" current>
              <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
                <div>
                  <div className="font-display text-xl font-bold uppercase leading-tight text-ink-100">Téo Duarte</div>
                  <p className="text-sm text-ink-300">Nascimento em 2027 · 22 anos</p>
                </div>
                <TreeBranches title="Próxima geração" label="Próxima geração da família Duarte">
                  <TreeBranch>
                    <span className="text-sm font-semibold text-ink-100">Nina Duarte</span>
                    <span className="block text-xs text-ink-300">3 anos · Criança</span>
                  </TreeBranch>
                </TreeBranches>
              </div>
            </TreeGeneration>
          </GenerationTree>
          <p className="text-xs text-ink-400">
            O tronco (2 px, na cor de contorno, com 3:1 sobre as chapas) desce do marcador de uma geração até o da seguinte; os ramos (1 px, na mesma cor)
            prendem filhos e parentes no desenho de "├─" e "└─". A geração atual tem o marcador vermelho e a palavra "Atual" embaixo. São listas aninhadas (`ol`
            das gerações, `ul` dos ramos), sem nada clicável dentro; o conteúdo de cada geração é livre.
          </p>
        </Section>

        <Section title="Cartão de decisão (eventos)" wide>
          <StoryDemo />
          <p className="text-xs text-ink-400">
            Um cartão por vez. No alto, a categoria (ícone e nome), a história a que o cartão pertence (livro aberto) e o contador; depois quem fala, o título,
            o texto e as escolhas em botões grandes (48 px, 8 px entre eles). A escolha que existe por causa de um traço ou de uma aptidão leva as faíscas e o
            nome dele; a de desfecho incerto leva o dado e a palavra "Incerto". O efeito só aparece depois: tocar numa escolha resolve na hora e o cartão vira o
            desfecho, com o que foi escolhido, o que aconteceu e o que mudou. Deitado, o texto fica à esquerda e as escolhas à direita. A troca entra com
            `enter`; com menos movimento, só esmaece.
          </p>
          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((category) => (
              <CategoryChip key={category} category={category} />
            ))}
          </div>
        </Section>

        <Section title="O que mudou (lista de efeitos)" wide>
          <EffectList effects={ALL_EFFECTS} className="md:max-w-xl" />
          <p className="text-xs text-ink-400">
            Uma linha por efeito: ícone, rótulo e, quando há número, a variação com seta e sinal (dinheiro abreviado, posições sem sinal). Verde é bom e âmbar é
            ruim só onde há juízo claro; rivalidade e punição no grid de outro piloto ficam neutras. As linhas sem número (quem vai se lembrar, quem acompanha a
            carreira, a história que continua ou acaba) dizem tudo em palavras.
          </p>
        </Section>

        <Section title="Tarja inferior (transmissão)" wide>
          <div data-overlay-ok className="relative h-40 overflow-hidden bg-[#13231b] shadow-frame">
            <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(110deg,#1b3326_0_40px,#16291f_40px_80px)]" />
            <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
              <LowerThird
                tone="accent"
                kicker="Volta 12 de 22 · disputa pela 3ª posição"
                title="Você × M. Rocha"
                detail="Diferença de +0.412 e caindo"
                icon={<Trophy size={20} aria-hidden className="shrink-0 text-gold-400" />}
              />
              <LowerThird tone="attention" kicker="Direção de prova" title="Safety car" />
            </div>
          </div>
          <div data-overlay-ok className="relative h-56 overflow-hidden bg-[#13231b] shadow-frame">
            <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(110deg,#1b3326_0_40px,#16291f_40px_80px)]" />
            <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-end gap-2">
              <LowerThird
                tone="good"
                kicker="Lance · Ataque"
                title="Deu certo"
                detail="No vácuo da reta, você passa M. Rocha antes da freada."
                icon={<CircleCheck size={20} aria-hidden className="shrink-0 text-go-400" />}
                wrap
              />
              <LowerThird
                tone="attention"
                kicker="Lance · Defesa"
                title="Deu errado"
                detail="Você fechou tarde: M. Rocha passou e ainda levou você para fora."
                icon={<TriangleAlert size={20} aria-hidden className="shrink-0 text-gold-400" />}
                wrap
              />
              <LowerThird
                kicker="Rádio · engenheiro"
                title="A janela de parada abriu: voltas 18 a 21."
                icon={<Headset size={18} aria-hidden className="shrink-0 text-ink-200" />}
                compact
              />
            </div>
          </div>
          <p className="text-xs text-ink-400">
            Fundo translúcido e sombra, para a pista continuar aparecendo. Na corrida, a tarja mostra o desfecho de cada lance decisivo (com `wrap`, a frase
            quebra em duas linhas) e o rádio do engenheiro (`compact`: uma frase em texto corrido). Verde com o visto quando dá certo; âmbar com o triângulo
            quando dá errado. Nada de vermelho para "ruim".
          </p>
        </Section>

        <Section title="Tarja de decisão (lance decisivo)" wide>
          <div data-overlay-ok className="relative overflow-hidden bg-[#13231b] pt-16 shadow-frame">
            <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(110deg,#1b3326_0_40px,#16291f_40px_80px)]" />
            <DecisionBar
              label="Lance decisivo: Largada (exemplo do catálogo)"
              kicker="Largada · volta 1"
              title="As luzes vão apagar. Como você larga?"
              className="relative"
              detail={
                option ? (
                  <span>
                    <b className="font-semibold text-ink-100">Se der certo:</b> ganha uma posição, sem risco de toque.{' '}
                    <b className="font-semibold text-ink-100">Se der errado:</b> abre demais e perde tempo.{' '}
                    <b className="font-semibold text-ink-100">Pesa na chance:</b> Piloto <Delta value={6} format={(v) => String(Math.round(v))} /> Pista{' '}
                    <Delta value={-4} format={(v) => String(Math.round(v))} />
                  </span>
                ) : (
                  <span className="text-ink-300">Toque numa opção para ver o que se ganha, o que se perde e o que pesa na chance.</span>
                )
              }
              actions={
                <>
                  <Button onClick={() => setOption(null)}>Deixar com o piloto</Button>
                  <Button variant="primary" disabled={!option}>
                    Confirmar
                  </Button>
                </>
              }
            >
              <div role="radiogroup" aria-label="Opções do lance (exemplo)" className="grid min-w-0 gap-2 md:grid-cols-3">
                <ChanceOption label="Arriscar por dentro" chance={0.31} risk={2} selected={option === 'dentro'} onSelect={() => setOption('dentro')} />
                <ChanceOption label="Ir por fora" chance={0.58} risk={1} selected={option === 'fora'} onSelect={() => setOption('fora')} />
                <ChanceOption
                  label="Segurar a posição"
                  chance={0.84}
                  risk={0}
                  selected={option === 'segurar'}
                  onSelect={() => setOption('segurar')}
                  badgeLabel="escolha do piloto"
                  seal={
                    <Chip size="sm" icon={<UserRound size={12} aria-hidden className="shrink-0" />} className="shadow-ring">
                      Piloto
                    </Chip>
                  }
                />
              </div>
            </DecisionBar>
          </div>
          <p className="text-xs text-ink-400">
            A pergunta que para a corrida, sem tempo limite: rótulo, pergunta, opções, o detalhe da opção escolhida e as ações (a principal embaixo, à direita).
            Cada opção mostra a chance em número e em barra e, embaixo, o tamanho do prejuízo se der errado, com ícone: perder pouco é verde, perder posição é
            neutro e poder abandonar é âmbar. Tocar seleciona; "Confirmar" envia. O selo marca a opção que o piloto escolheria.
          </p>
        </Section>
      </div>
    </main>
  );
}
