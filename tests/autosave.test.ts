/**
 * Gravação automática (Fase 8, desempenho no celular). A gravação espera a tela nova ser desenhada,
 * pedidos seguidos viram uma gravação só (da carreira mais recente, que já contém os passos
 * anteriores) e a lista de saves acompanha o que foi gravado sem reler o armazenamento.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_KEY } from '@/persistence/progress';
import { SAVE_SLOTS, listSaves, loadCareer } from '@/persistence/saveService';
import { MemoryStorage, type StorageAdapter } from '@/persistence/storage';

/** Armazenamento em memória que anota cada leitura e cada gravação. */
class CountingStorage implements StorageAdapter {
  readonly kind = 'memory' as const;
  readonly inner = new MemoryStorage();
  reads: string[] = [];
  /** As gravações de saves (o progresso do aparelho, gravado à parte, fica de fora). */
  writes: string[][] = [];
  get(key: string): Promise<unknown> {
    this.reads.push(key);
    return this.inner.get(key);
  }
  setMany(entries: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(entries);
    if (keys.some((key) => key !== PROGRESS_KEY)) this.writes.push(keys);
    return this.inner.setMany(entries);
  }
  delete(keys: string[]): Promise<void> {
    return this.inner.delete(keys);
  }
  keys(): Promise<string[]> {
    return this.inner.keys();
  }
}

describe('gravação automática', () => {
  it('jogadas seguidas viram uma gravação só, da carreira mais recente, e a lista de saves acompanha sem reler', async () => {
    const { useGameStore } = await import('@/store/gameStore');
    const store = () => useGameStore.getState();
    const storage = new CountingStorage();
    useGameStore.setState({ storage, slots: SAVE_SLOTS.map((slot) => ({ slot, status: 'empty' as const })) });
    await store().importJson(readFileSync('tests/fixtures/v12/kart-na-largada.json', 'utf8'));
    expect(storage.writes).toEqual([['auto']]);

    // Três jogadas sem esperar: enquanto a tela nova é desenhada, nada é gravado.
    storage.reads = [];
    storage.writes = [];
    store().setTrainingFocus('speed');
    store().setTrainingFocus('wet');
    store().setTrainingFocus('tyres');
    expect(store().saveStatus.kind).toBe('saving');
    expect(storage.writes).toEqual([]);
    await vi.waitFor(() => expect(store().saveStatus.kind).toBe('saved'));

    // Uma gravação, com a última escolha; a anterior vira a cópia de segurança.
    expect(storage.writes).toEqual([['auto', 'auto.backup']]);
    const gravada = (await loadCareer(storage.inner, 'auto')).career;
    expect(gravada.drivers.find((d) => d.id === gravada.playerDriverId)?.trainingFocus).toBe('tyres');
    // Nenhuma releitura da lista: o slot automático foi lido uma vez (o save anterior, que vira a cópia).
    expect(storage.reads.filter((key) => key === 'auto')).toHaveLength(1);
    // E a lista mostra o mesmo que uma leitura completa mostraria.
    const lida = await listSaves(storage.inner);
    expect(store().slots.find((s) => s.slot === 'auto')).toEqual(lida.find((s) => s.slot === 'auto'));
  });

  it('a lista de saves e a abertura de um slot esperam a gravação em curso', async () => {
    const { useGameStore } = await import('@/store/gameStore');
    const store = () => useGameStore.getState();
    const storage = new CountingStorage();
    useGameStore.setState({ storage, slots: [] });
    await store().importJson(readFileSync('tests/fixtures/v12/kart-na-largada.json', 'utf8'));
    store().setTrainingFocus('wet');
    // Sem esperar a gravação: a lista relida já traz o passo novo.
    await store().refreshSlots();
    expect(store().saveStatus.kind).toBe('saved');
    const gravada = (await loadCareer(storage.inner, 'auto')).career;
    expect(gravada.drivers.find((d) => d.id === gravada.playerDriverId)?.trainingFocus).toBe('wet');
    store().setTrainingFocus('speed');
    await store().loadSlot('auto');
    expect(store().career?.drivers.find((d) => d.id === store().career?.playerDriverId)?.trainingFocus).toBe('speed');
  });
});
