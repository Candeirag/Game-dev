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
 *
 * Ranking do desafio semanal (Fase 9): a mesma ponte, com dois métodos opcionais (`submitScore`,
 * `showLeaderboard`). Um plugin que só tenha conquistas continua servindo; sem os métodos, o jogo
 * mostra o melhor resultado do aparelho. Os ids dos rankings ficam em `LEADERBOARDS`
 * (`src/config/store.ts`) e dependem do cadastro nas lojas. Nenhum plugin de ranking está instalado:
 * o projeto do Play Jogos não tem id de teste (ver `docs/fase-9/plataforma.md`).
 */
import { Capacitor } from '@capacitor/core';
import { LEADERBOARDS, isFilled } from '@/config/store';
import { ACHIEVEMENT_IDS, type AchievementId, achievementInfo } from '@/data/achievements';

export type StorePlatform = 'gameCenter' | 'playGames';

/** O que o jogo pede ao plugin dos serviços de jogos. */
export interface GameServicesBridge {
  /** Entra na conta do jogador na loja (pode abrir a tela do sistema). Falso se não entrou. */
  signIn(): Promise<boolean>;
  unlock(storeId: string): Promise<void>;
  /** Envia uma pontuação ao ranking da loja. Opcional: nem todo plugin tem ranking. */
  submitScore?(leaderboardId: string, score: number): Promise<void>;
  /** Abre a tela de ranking do sistema. Opcional, como `submitScore`. */
  showLeaderboard?(leaderboardId: string): Promise<void>;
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

/* ---------------- Ranking do desafio semanal ---------------- */

/** Uma pontuação do desafio semanal à espera de envio (a fila fica nas compras do aparelho). */
export interface PendingScore {
  week: number;
  score: number;
}

/** Id do ranking semanal na loja (null: ainda não cadastrado nela). */
export function weeklyLeaderboardId(platform: StorePlatform): string | null {
  const id = LEADERBOARDS.weekly[platform];
  return isFilled(id) ? id : null;
}

export interface RankingOptions extends StoreReportOptions {
  /** O id do ranking na loja. Sem ele, vale o de `LEADERBOARDS` (os testes passam um). */
  leaderboardId?: string | null;
}

export interface ScoreReportOptions extends RankingOptions {
  /** A semana de agora (quem sabe é a store, pelo relógio dela). */
  week: number;
}

/**
 * Envia ao ranking da loja as pontuações pendentes. Devolve as que podem sair da fila: as que a loja
 * aceitou e as de semanas que já passaram. O ranking é da semana corrente: uma pontuação antiga
 * entraria na semana errada, então ela sai da fila sem ser enviada, haja loja ou não (o melhor
 * resultado do aparelho continua guardado). Com a flag desligada, sem loja, sem plugin com ranking
 * ou sem id cadastrado, a pontuação da semana fica na fila e nada é enviado.
 */
export async function reportScores(pending: readonly PendingScore[], options: ScoreReportOptions): Promise<PendingScore[]> {
  const { enabled, platform, bridge: target, week } = options;
  const settled = pending.filter((entry) => entry.week !== week);
  const current = pending.filter((entry) => entry.week === week);
  if (!enabled || !platform || !target?.submitScore || current.length === 0) return settled;
  const leaderboardId = options.leaderboardId ?? weeklyLeaderboardId(platform);
  if (!leaderboardId) return settled;
  if (!(await target.signIn().catch(() => false))) return settled;
  for (const entry of current) {
    try {
      await target.submitScore(leaderboardId, entry.score);
      settled.push(entry);
    } catch {
      // Fica na fila: tenta de novo na próxima vez.
    }
  }
  return settled;
}

/** Abre o ranking semanal da loja. Falso se não há loja, plugin com ranking ou id cadastrado. */
export async function openWeeklyLeaderboard(options: RankingOptions): Promise<boolean> {
  const { enabled, platform, bridge: target } = options;
  if (!enabled || !platform || !target?.showLeaderboard) return false;
  const leaderboardId = options.leaderboardId ?? weeklyLeaderboardId(platform);
  if (!leaderboardId) return false;
  try {
    if (!(await target.signIn())) return false;
    await target.showLeaderboard(leaderboardId);
    return true;
  } catch {
    return false;
  }
}
