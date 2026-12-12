/**
 * Carreira importada (Fase 9.1). O checksum do save é público: quem edita o arquivo recalcula e
 * importa. A carreira importada fica marcada (`importedAt`); as conquistas que ela cumpre valem no
 * jogo, mas não vão para o Game Center nem para o Play Games, mesmo com a flag `storeAchievements`
 * ligada. Uma carreira nascida no aparelho que cumpra a mesma conquista a libera para as lojas.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CareerState } from '@/domain/schemas';
import { emptyProgress, mergeCareerProgress, storeEligibleIds, unlockedIds } from '@/persistence/progress';
import { SAVE_SLOTS, importCareer, loadCareer, saveCareer } from '@/persistence/saveService';
import { MemoryStorage } from '@/persistence/storage';
import type { GameServicesBridge } from '@/platform/gameServices';
import { NOW } from './helpers';

/** O que o aparelho de mentira mandou para a loja. */
const sent: string[] = [];
const bridge: GameServicesBridge = {
  signIn: async () => true,
  unlock: async (id) => {
    sent.push(id);
  },
};

// Um iPhone com o Game Center conectado e a flag das conquistas da loja ligada.
vi.mock('@/platform/gameServices', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/platform/gameServices')>()),
  storePlatform: () => 'gameCenter',
  connectedGameServices: () => bridge,
}));
vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>();
  return {
    ...actual,
    isFeatureEnabled: (flag: Parameters<typeof actual.isFeatureEnabled>[0]) => flag === 'storeAchievements' || actual.isFeatureEnabled(flag),
  };
});

const FILE = 'tests/fixtures/v14/momento-primeira-vitoria.json';
const fixture = (): CareerState => importCareer(readFileSync(FILE, 'utf8'));
const imported = (career: CareerState): CareerState => ({ ...career, importedAt: NOW });

describe('progresso do aparelho com carreira importada', () => {
  it('a conquista de carreira importada vale no jogo e fica marcada; não vai para as lojas', () => {
    const update = mergeCareerProgress(emptyProgress(), imported(fixture()), NOW);
    expect(update.unlocked).toEqual(['primeira-largada', 'primeiro-podio', 'primeira-vitoria']);
    expect(unlockedIds(update.progress)).toEqual(update.unlocked);
    for (const id of update.unlocked) expect(update.progress.achievements[id]).toMatchObject({ at: NOW, imported: true });
    expect(storeEligibleIds(update.progress)).toEqual([]);
  });

  it('uma carreira nascida no aparelho que cumpre a mesma conquista tira a marca, sem aviso novo', () => {
    const first = mergeCareerProgress(emptyProgress(), imported(fixture()), NOW).progress;
    const later = '2030-01-01T00:00:00.000Z';
    const own = mergeCareerProgress(first, fixture(), later);
    expect(own.unlocked).toEqual([]);
    expect(own.progress.achievements['primeira-vitoria']).toEqual({ at: NOW, career: first.achievements['primeira-vitoria']?.career });
    expect(storeEligibleIds(own.progress)).toEqual(['primeira-largada', 'primeiro-podio', 'primeira-vitoria']);
    // O contrário não marca de volta: a conquista já pode ir para as lojas.
    expect(mergeCareerProgress(own.progress, imported(fixture()), later).progress).toEqual(own.progress);
  });

  it('o progresso gravado antes da Fase 9.1 (sem a marca) continua valendo para as lojas', () => {
    const old = mergeCareerProgress(emptyProgress(), fixture(), NOW).progress;
    expect(JSON.stringify(old)).not.toContain('imported');
    expect(storeEligibleIds(old)).toEqual(unlockedIds(old));
  });
});

describe('importar pela store', () => {
  afterEach(() => {
    sent.length = 0;
  });

  it('marca a carreira importada e não avisa a loja; a carreira do aparelho avisa', async () => {
    const { useGameStore } = await import('@/store/gameStore');
    const store = () => useGameStore.getState();
    const storage = new MemoryStorage();
    useGameStore.setState({ storage, progress: emptyProgress(), slots: SAVE_SLOTS.map((slot) => ({ slot, status: 'empty' as const })) });

    await store().importJson(readFileSync(FILE, 'utf8'));
    const career = store().career;
    expect(career?.importedAt).toEqual(expect.any(String));
    await vi.waitFor(() => expect(unlockedIds(store().progress)).toContain('primeira-vitoria'));
    // A marca vai junto para o save gravado: reabrir não a perde.
    expect((await loadCareer(storage, 'auto')).career.importedAt).toBe(career?.importedAt);
    expect(store().progress.reported).toEqual([]);
    expect(sent).toEqual([]);

    // Importar de novo um arquivo exportado guarda a data da primeira importação.
    const json = store().exportJson() ?? '';
    await store().importJson(json);
    expect(store().career?.importedAt).toBe(career?.importedAt);

    // Uma carreira que nasceu no aparelho (sem a marca) cumpre as mesmas: agora vão para a loja.
    await saveCareer(storage, 'slot1', fixture(), NOW);
    await store().loadSlot('slot1');
    await vi.waitFor(() => expect(store().progress.reported).toEqual(['primeira-largada', 'primeiro-podio', 'primeira-vitoria']));
    expect(sent).toHaveLength(3);
  });
});
