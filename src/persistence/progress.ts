/**
 * Progresso do aparelho (Fase 7): conquistas, o capacete escolhido, o que já foi avisado às lojas e o
 * Hall da Fama. Fica FORA dos saves, numa chave própria do mesmo armazenamento (IndexedDB no
 * navegador, arquivos no aplicativo): vale para todas as carreiras do aparelho e a exclusão de um
 * save (`deleteSave`, que só apaga as chaves do slot) não toca nele.
 *
 * O motor só calcula (`achievementsMet`, `hallOfFameCandidates`); aqui o resultado é mesclado ao que
 * já estava guardado (`mergeCareerProgress`, pura) e gravado. Nada aqui lê o relógio: a data vem de
 * quem chama (a store).
 */
import { z } from 'zod';
import type { CareerState } from '@/domain/schemas';
import { ACHIEVEMENT_IDS, type AchievementId, achievementInfo } from '@/data/achievements';
import { COSMETIC_IDS, type CosmeticId } from '@/data/cosmetics';
import { achievementsMet, fullName, getPlayer, hallOfFameCandidates } from '@/engine';
import type { StorageAdapter } from './storage';

/** Chave do progresso no armazenamento. Não começa com o nome de nenhum slot. */
export const PROGRESS_KEY = 'progresso-do-aparelho';

const HallOfFameEntrySchema = z.object({
  /** `carreira:piloto`: um piloto entra uma vez por carreira e os números dele são atualizados. */
  key: z.string().min(1),
  careerId: z.string(),
  /** A família da carreira em que o piloto foi visto ("Família Teste"). */
  careerLabel: z.string(),
  driverId: z.string(),
  name: z.string(),
  nationality: z.string().nullable(),
  family: z.boolean(),
  titles: z.array(z.object({ categoryId: z.string(), year: z.number().int() })),
  wins: z.number().int().min(0),
  topWins: z.number().int().min(0),
  awards: z.array(z.object({ kind: z.string(), year: z.number().int() })),
  seasons: z.number().int().min(0),
  firstYear: z.number().int(),
  lastYear: z.number().int(),
  bestCategoryId: z.string(),
  points: z.number(),
  /** Quando entrou e quando foi atualizado (datas do aparelho, ISO). */
  inductedAt: z.string(),
  updatedAt: z.string(),
});
export type HallOfFameEntry = z.infer<typeof HallOfFameEntrySchema>;

const ProgressSchema = z.object({
  version: z.literal(1),
  /**
   * Conquista → quando e em que carreira foi desbloqueada. `imported` (Fase 9.1): só uma carreira
   * importada de arquivo a cumpriu até agora; vale no jogo, mas não vai para as lojas.
   */
  achievements: z.record(z.string(), z.object({ at: z.string(), career: z.string(), imported: z.literal(true).optional() })),
  /** Conquistas já avisadas às lojas (Game Center, Play Games). */
  reported: z.array(z.string()),
  helmet: z.enum(COSMETIC_IDS),
  hallOfFame: z.array(HallOfFameEntrySchema),
});
export type DeviceProgress = z.infer<typeof ProgressSchema>;

export function emptyProgress(): DeviceProgress {
  return { version: 1, achievements: {}, reported: [], helmet: 'capacete-padrao', hallOfFame: [] };
}

/** Lê o progresso. Sem nada guardado (ou ilegível), começa vazio: o jogo nunca trava por causa dele. */
export async function loadProgress(storage: StorageAdapter): Promise<DeviceProgress> {
  try {
    const parsed = ProgressSchema.safeParse(await storage.get(PROGRESS_KEY));
    if (!parsed.success) return emptyProgress();
    // Conquistas que saíram do catálogo numa versão futura não somem do aparelho, mas não contam aqui.
    return parsed.data;
  } catch {
    return emptyProgress();
  }
}

export async function saveProgress(storage: StorageAdapter, progress: DeviceProgress): Promise<void> {
  await storage.setMany({ [PROGRESS_KEY]: progress });
}

/** As conquistas desbloqueadas que este build conhece. */
export function unlockedIds(progress: DeviceProgress): AchievementId[] {
  return ACHIEVEMENT_IDS.filter((id) => id in progress.achievements);
}

/**
 * As conquistas que podem ir para as lojas (Game Center, Play Games): as desbloqueadas, menos as que
 * só uma carreira importada cumpriu (Fase 9.1). O checksum do save é público, então um arquivo
 * importado pode ter sido editado; dentro do jogo a conquista vale do mesmo jeito.
 */
export function storeEligibleIds(progress: DeviceProgress): AchievementId[] {
  return unlockedIds(progress).filter((id) => progress.achievements[id]?.imported !== true);
}

/** Itens de visual liberados: o padrão e os das conquistas desbloqueadas. */
export function unlockedCosmetics(progress: DeviceProgress): CosmeticId[] {
  const rewards = new Set<CosmeticId>(['capacete-padrao']);
  for (const id of unlockedIds(progress)) {
    const reward = achievementInfo(id).reward;
    if (reward) rewards.add(reward);
  }
  return COSMETIC_IDS.filter((id) => rewards.has(id));
}

/** Escolhe o capacete, se ele estiver liberado. */
export function chooseHelmet(progress: DeviceProgress, helmet: CosmeticId): DeviceProgress {
  return unlockedCosmetics(progress).includes(helmet) ? { ...progress, helmet } : progress;
}

export interface ProgressUpdate {
  progress: DeviceProgress;
  /** Conquistas desbloqueadas agora. */
  unlocked: AchievementId[];
  /** Pilotos que entraram agora no Hall da Fama. */
  inducted: HallOfFameEntry[];
}

/** Nome da carreira no Hall da Fama: a família do personagem atual. */
export function careerLabel(career: CareerState): string {
  return `Família ${career.dynasty.surname || getPlayer(career).lastName}`;
}

/**
 * Mescla o que a carreira cumpre ao progresso guardado: conquistas novas e o Hall da Fama (entradas
 * novas e números atualizados das que já estavam). Nunca tira nada: uma conquista ou uma entrada do
 * Hall da Fama ficam para sempre, mesmo que o save seja apagado.
 *
 * Conquista cumprida por uma carreira importada (`career.importedAt`) entra marcada como `imported`.
 * Se depois uma carreira nascida no aparelho a cumprir, a marca sai (sem aviso novo: a conquista já
 * estava desbloqueada) e ela passa a poder ir para as lojas.
 */
export function mergeCareerProgress(progress: DeviceProgress, career: CareerState, now: string): ProgressUpdate {
  const label = careerLabel(career);
  const achievements = { ...progress.achievements };
  const unlocked: AchievementId[] = [];
  const imported = career.importedAt !== null;
  for (const id of achievementsMet(career)) {
    const previous = achievements[id];
    if (previous) {
      if (previous.imported && !imported) achievements[id] = { at: previous.at, career: previous.career };
      continue;
    }
    achievements[id] = imported ? { at: now, career: label, imported: true } : { at: now, career: label };
    unlocked.push(id);
  }

  const hallOfFame = [...progress.hallOfFame];
  const inducted: HallOfFameEntry[] = [];
  for (const candidate of hallOfFameCandidates(career)) {
    const key = `${career.id}:${candidate.driverId}`;
    const index = hallOfFame.findIndex((e) => e.key === key);
    const previous = index >= 0 ? hallOfFame[index] : undefined;
    const entry: HallOfFameEntry = {
      ...candidate,
      key,
      careerId: career.id,
      careerLabel: label,
      name: candidate.family && candidate.driverId === career.playerDriverId ? fullName(getPlayer(career)) : candidate.name,
      inductedAt: previous?.inductedAt ?? now,
      updatedAt: previous && samePoints(previous, candidate.points) ? previous.updatedAt : now,
    };
    if (index >= 0) hallOfFame[index] = entry;
    else {
      hallOfFame.push(entry);
      inducted.push(entry);
    }
  }
  return { progress: { ...progress, achievements, hallOfFame }, unlocked, inducted };
}

const samePoints = (entry: HallOfFameEntry, points: number) => Math.abs(entry.points - points) < 0.001;

/** As entradas do Hall da Fama, da mais pontuada à menos (empate: a mais antiga primeiro). */
export function hallOfFameRanking(progress: DeviceProgress): HallOfFameEntry[] {
  return [...progress.hallOfFame].sort((a, b) => b.points - a.points || (a.inductedAt < b.inductedAt ? -1 : a.inductedAt > b.inductedAt ? 1 : 0));
}

/** Marca conquistas como avisadas às lojas. */
export function markReported(progress: DeviceProgress, ids: readonly string[]): DeviceProgress {
  const reported = new Set([...progress.reported, ...ids]);
  return { ...progress, reported: [...reported] };
}
