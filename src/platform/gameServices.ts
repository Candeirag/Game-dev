/**
 * Conquistas nas lojas (Fase 7): Game Center, no iPhone, e Google Play Games, no Android. Preparado e
 * desligado, como o relatório de travamentos: só vale com a flag `storeAchievements` ligada
 * (`src/config/featureFlags.ts`) e com um plugin conectado aqui.
 *
 * As conquistas continuam guardadas no aparelho (`src/persistence/progress.ts`), que é a fonte de
 * verdade; a loja só recebe uma cópia, uma vez por conquista (`progress.reported`).
 *
 * Para ligar de verdade:
 * 1. instale um plugin do Capacitor para os serviços de jogos (por exemplo, um que exponha
 *    `signIn` e `unlockAchievement` para Game Center e Play Games) e rode `npm run app:sync`;
 * 2. cadastre as conquistas nas lojas com os ids de `src/data/achievements.ts` (no Play Console, o id
 *    gerado vai em `store.playGames`);
 * 3. em `src/platform/boot.ts`, chame `connectGameServices` com um adaptador para o plugin;
 * 4. ligue a flag `storeAchievements`.
 */
import { Capacitor } from '@capacitor/core';
import { ACHIEVEMENT_IDS, type AchievementId, achievementInfo } from '@/data/achievements';

export type StorePlatform = 'gameCenter' | 'playGames';

/** O que o jogo pede ao plugin dos serviços de jogos. */
export interface GameServicesBridge {
  /** Entra na conta do jogador na loja (pode abrir a tela do sistema). Falso se não entrou. */
  signIn(): Promise<boolean>;
  unlock(storeId: string): Promise<void>;
}

let bridge: GameServicesBridge | null = null;

/** Ponto de encaixe do plugin (ver o passo a passo acima). */
export function connectGameServices(next: GameServicesBridge | null): void {
  bridge = next;
}

/** A loja do aparelho: Game Center no iPhone, Play Games no Android, nenhuma no navegador. */
export function storePlatform(): StorePlatform | null {
  try {
    const platform = Capacitor.getPlatform();
    return platform === 'ios' ? 'gameCenter' : platform === 'android' ? 'playGames' : null;
  } catch {
    return null;
  }
}

/** Id da conquista na loja (null: ainda não cadastrada nela). */
export function storeAchievementId(id: AchievementId, platform: StorePlatform): string | null {
  const { store } = achievementInfo(id);
  return platform === 'gameCenter' ? store.gameCenter : store.playGames;
}

/** As conquistas desbloqueadas que ainda não foram avisadas à loja e têm id cadastrado nela. */
export function pendingStoreReports(unlocked: readonly string[], reported: readonly string[], platform: StorePlatform): AchievementId[] {
  const done = new Set(reported);
  return ACHIEVEMENT_IDS.filter((id) => unlocked.includes(id) && !done.has(id) && storeAchievementId(id, platform) !== null);
}

export interface StoreReportOptions {
  enabled: boolean;
  platform: StorePlatform | null;
  bridge: GameServicesBridge | null;
}

/**
 * Avisa a loja das conquistas pendentes. Devolve as que a loja aceitou (para marcar como avisadas).
 * Com a flag desligada, sem loja ou sem plugin, não faz nada.
 */
export async function reportToStore(
  unlocked: readonly string[],
  reported: readonly string[],
  options: StoreReportOptions = { enabled: false, platform: storePlatform(), bridge },
): Promise<AchievementId[]> {
  const { enabled, platform, bridge: target } = options;
  if (!enabled || !platform || !target) return [];
  const pending = pendingStoreReports(unlocked, reported, platform);
  if (pending.length === 0) return [];
  if (!(await target.signIn().catch(() => false))) return [];
  const accepted: AchievementId[] = [];
  for (const id of pending) {
    const storeId = storeAchievementId(id, platform);
    if (!storeId) continue;
    try {
      await target.unlock(storeId);
      accepted.push(id);
    } catch {
      // Tenta de novo na próxima vez que o jogo avisar a loja.
    }
  }
  return accepted;
}

/** O plugin conectado agora (null: nenhum). */
export function connectedGameServices(): GameServicesBridge | null {
  return bridge;
}
