/**
 * Anotação dos anúncios (Fase 9): o último anúncio entre temporadas mostrado (para a frequência de
 * `AD_POLICY`) e as denúncias feitas pelo jogador em "Denunciar anúncio". Fica no aparelho, fora dos
 * saves, como as outras anotações (`src/persistence/preferences.ts`): vale para todas as carreiras.
 *
 * Nada daqui sai do aparelho. A denúncia é um registro local (quando e de que tipo de anúncio), que a
 * tela de privacidade pode mostrar ao lado do contato de `SUPPORT`; não guarda nada sobre o anúncio
 * nem sobre quem joga.
 *
 * As funções são puras e a data chega por parâmetro: quem lê o relógio é a store.
 */
import { readPreference, writePreference } from '@/persistence/preferences';
import type { InterstitialMark } from './adPolicy';

/** Chave da anotação (`apex.adLog` no navegador). */
export const AD_LOG_KEY = 'adLog';

/** Quantas denúncias ficam guardadas: as mais recentes. É tamanho de anotação, não regra de jogo. */
const reportsKept = 20;

export const AD_FORMATS = ['interstitial', 'rewarded'] as const;
/** O formato do anúncio denunciado: o entre temporadas ou o com recompensa. */
export type AdFormat = (typeof AD_FORMATS)[number];

export interface AdReport {
  /** Quando a denúncia foi feita (data do aparelho, ISO). */
  at: string;
  format: AdFormat;
}

export interface AdLog {
  v: 1;
  lastInterstitial: InterstitialMark | null;
  reports: AdReport[];
}

export function emptyAdLog(): AdLog {
  return { v: 1, lastInterstitial: null, reports: [] };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Lê a anotação, campo a campo: o que vier estragado volta ao vazio, sem travar nada. */
export function parseAdLog(raw: string | null): AdLog {
  let saved: unknown = null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    // Anotação ilegível: começa vazia.
  }
  if (!isRecord(saved)) return emptyAdLog();
  const mark = saved.lastInterstitial;
  const lastInterstitial =
    isRecord(mark) && typeof mark.careerId === 'string' && mark.careerId.length > 0 && typeof mark.season === 'number' && Number.isInteger(mark.season)
      ? { careerId: mark.careerId, season: mark.season }
      : null;
  const reports: AdReport[] = [];
  for (const entry of Array.isArray(saved.reports) ? saved.reports : []) {
    if (!isRecord(entry) || typeof entry.at !== 'string' || !Number.isFinite(Date.parse(entry.at))) continue;
    const format = AD_FORMATS.find((known) => known === entry.format);
    if (format) reports.push({ at: entry.at, format });
  }
  return { v: 1, lastInterstitial, reports: reports.slice(-reportsKept) };
}

export function readAdLog(): AdLog {
  return parseAdLog(readPreference(AD_LOG_KEY));
}

export function writeAdLog(log: AdLog): void {
  writePreference(AD_LOG_KEY, JSON.stringify(log));
}

/** Anota o anúncio entre temporadas que acabou de aparecer. */
export function withInterstitialShown(log: AdLog, mark: InterstitialMark): AdLog {
  return { ...log, lastInterstitial: { careerId: mark.careerId, season: mark.season } };
}

/** Anota uma denúncia de anúncio (ficam as mais recentes). */
export function withAdReport(log: AdLog, report: AdReport): AdLog {
  return { ...log, reports: [...log.reports, report].slice(-reportsKept) };
}
