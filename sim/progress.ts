/**
 * Metas, prêmios, conquistas e Hall da Fama no simulador (Fase 7): o que cada carreira cumpriu, para a
 * seção 12 do relatório. Só lê a carreira (pela API pública do motor); não decide nada.
 */
import type { AwardKind, CareerState, MilestoneKind, RoundGoalKind } from '@/domain/schemas';
import { ACHIEVEMENT_IDS, type AchievementId } from '@/data/achievements';
import { AWARD_KINDS, MILESTONE_KINDS, ROUND_GOAL_KINDS } from '@/domain/schemas';
import * as engine from '@/engine';

/** Uma meta da etapa oferecida ao piloto e se ele a cumpriu. */
export interface GoalSample {
  kind: RoundGoalKind;
  met: boolean;
}

/** O que a carreira deixou no aparelho e na família. */
export interface ProgressSample {
  /** Conquistas cumpridas nas temporadas da amostra (a 1ª geração). */
  achievements: AchievementId[];
  /** Com a dinastia (Fase 6), as conquistas até o fim da 2ª geração; null sem ela. */
  dynastyAchievements: AchievementId[] | null;
  /** Momentos marcantes no fim das temporadas da amostra. */
  milestones: MilestoneKind[];
  /** Entradas no Hall da Fama no fim das temporadas da amostra: da família e do resto do mundo. */
  hallOfFame: { family: number; world: number };
}

/** Junta as conquistas cumpridas a cada olhada (as que dependem da temporada em curso valem só nela). */
export function watchAchievements(): { look(career: CareerState): void; ids(): AchievementId[] } {
  const seen = new Set<AchievementId>();
  return {
    look(career) {
      for (const id of engine.achievementsMet(career)) seen.add(id);
    },
    ids: () => ACHIEVEMENT_IDS.filter((id) => seen.has(id)),
  };
}

export function progressSample(career: CareerState, achievements: AchievementId[], dynastyAchievements: AchievementId[] | null): ProgressSample {
  const hall = engine.hallOfFameCandidates(career);
  return {
    achievements,
    dynastyAchievements,
    milestones: career.milestones.map((m) => m.kind),
    hallOfFame: { family: hall.filter((h) => h.family).length, world: hall.filter((h) => !h.family).length },
  };
}

export interface GoalKindStats {
  kind: RoundGoalKind;
  offered: number;
  met: number;
}

export interface ProgressStats {
  /** Metas da etapa por tipo, nas etapas disputadas, e quantas por etapa em média. */
  goals: GoalKindStats[];
  goalsPerRound: number;
  /** Prêmios do jogador: quantos de cada e em quantas carreiras. */
  awards: { kind: AwardKind; won: number; careers: number }[];
  careersWithAward: number;
  /** Conquistas por carreira (1ª geração) e com a dinastia. */
  achievements: { mean: number; min: number; max: number; dynastyMean: number | null };
  /** Em quantas carreiras cada conquista saiu (1ª geração; com a dinastia, se houver). */
  byAchievement: { id: AchievementId; careers: number; dynastyCareers: number | null }[];
  milestones: { kind: MilestoneKind; careers: number }[];
  hallOfFame: { familyCareers: number; worldMean: number };
}

const mean = (values: readonly number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0);

export function progressStats(
  samples: readonly {
    seasons: readonly { goals: readonly GoalSample[]; awards: readonly AwardKind[]; races: readonly unknown[] }[];
    progress: ProgressSample;
  }[],
): ProgressStats {
  const seasons = samples.flatMap((s) => s.seasons);
  const goals = seasons.flatMap((s) => s.goals);
  const rounds = seasons.reduce((total, s) => total + s.races.length, 0);
  const withDynasty = samples.every((s) => s.progress.dynastyAchievements !== null) && samples.length > 0;
  const counts = samples.map((s) => s.progress.achievements.length);
  return {
    goals: ROUND_GOAL_KINDS.map((kind) => ({
      kind,
      offered: goals.filter((g) => g.kind === kind).length,
      met: goals.filter((g) => g.kind === kind && g.met).length,
    })),
    goalsPerRound: rounds ? goals.length / rounds : 0,
    awards: AWARD_KINDS.map((kind) => ({
      kind,
      won: seasons.filter((s) => s.awards.includes(kind)).length,
      careers: samples.filter((c) => c.seasons.some((s) => s.awards.includes(kind))).length,
    })),
    careersWithAward: samples.filter((c) => c.seasons.some((s) => s.awards.length > 0)).length,
    achievements: {
      mean: mean(counts),
      min: counts.length ? Math.min(...counts) : 0,
      max: counts.length ? Math.max(...counts) : 0,
      dynastyMean: withDynasty ? mean(samples.map((s) => s.progress.dynastyAchievements?.length ?? 0)) : null,
    },
    byAchievement: ACHIEVEMENT_IDS.map((id) => ({
      id,
      careers: samples.filter((s) => s.progress.achievements.includes(id)).length,
      dynastyCareers: withDynasty ? samples.filter((s) => s.progress.dynastyAchievements?.includes(id)).length : null,
    })),
    milestones: MILESTONE_KINDS.map((kind) => ({ kind, careers: samples.filter((s) => s.progress.milestones.includes(kind)).length })),
    hallOfFame: {
      familyCareers: samples.filter((s) => s.progress.hallOfFame.family > 0).length,
      worldMean: mean(samples.map((s) => s.progress.hallOfFame.world)),
    },
  };
}
