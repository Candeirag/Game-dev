/**
 * Metas em três tempos (Fase 7), no Painel do piloto e no do dirigente: esta etapa, esta temporada e
 * longo prazo. Cada tempo tem sempre pelo menos uma meta (garantia do motor, `careerGoals`).
 */
import {
  Armchair,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  Crown,
  Eye,
  FileSignature,
  GraduationCap,
  Handshake,
  HeartPulse,
  Mountain,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { careerGoals, type Goal, type GoalIcon } from '@/engine';
import { GoalColumn, GoalRow, Panel } from '@/ui/kit';
import { useCareerView } from '../hooks/useCareer';

const ICON_SIZE = 14;

const ICONS: Readonly<Record<GoalIcon, ReactNode>> = {
  team: <Users size={ICON_SIZE} />,
  scout: <Eye size={ICON_SIZE} />,
  sponsor: <Handshake size={ICON_SIZE} />,
  rival: <Swords size={ICON_SIZE} />,
  rest: <HeartPulse size={ICON_SIZE} />,
  license: <BadgeCheck size={ICON_SIZE} />,
  contract: <FileSignature size={ICON_SIZE} />,
  academy: <GraduationCap size={ICON_SIZE} />,
  crowd: <Award size={ICON_SIZE} />,
  top: <Mountain size={ICON_SIZE} />,
  title: <Trophy size={ICON_SIZE} />,
  buy: <Building2 size={ICON_SIZE} />,
  dynasty: <Crown size={ICON_SIZE} />,
  calendar: <CalendarDays size={ICON_SIZE} />,
  mentor: <Armchair size={ICON_SIZE} />,
  family: <Users size={ICON_SIZE} />,
};

function Rows({ goals }: { goals: readonly Goal[] }) {
  return (
    <>
      {goals.map((goal) => (
        <GoalRow key={goal.id} icon={ICONS[goal.icon]} title={goal.title} detail={goal.detail} status={goal.status} progress={goal.progress} />
      ))}
    </>
  );
}

export function GoalsPanel({ className }: { className?: string }) {
  const { career } = useCareerView();
  const board = careerGoals(career);
  return (
    <Panel title="Metas" className={className} bodyClassName="grid gap-4 p-4 md:grid-cols-3">
      <GoalColumn title="Esta etapa">
        <Rows goals={board.round} />
      </GoalColumn>
      <GoalColumn title="Esta temporada">
        <Rows goals={board.season} />
      </GoalColumn>
      <GoalColumn title="Longo prazo">
        <Rows goals={board.long} />
      </GoalColumn>
    </Panel>
  );
}
