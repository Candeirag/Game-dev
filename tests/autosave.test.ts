/**
 * Gravação e abertura sem trabalho repetido (Fase 8, desempenho no celular). A gravação automática
 * espera a tela nova ser desenhada, pedidos seguidos viram uma gravação só (da carreira mais
 * recente, que já contém os passos anteriores) e a lista de saves acompanha o que foi gravado sem
 * reler o armazenamento. A cópia de segurança só é lida enquanto pode guardar um save de formato
 * anterior, e o "Continuar" aproveita a validação que a lista de saves acabou de fazer.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CareerStateSchema } from '@/domain/schemas';
import { ENTITLEMENTS_KEY } from '@/persistence/entitlements';
import { PROGRESS_KEY } from '@/persistence/progress';
import { SAVE_SLOTS, listSaves, loadCareer, parseEnvelope, saveCareer } from '@/persistence/saveService';
import { MemoryStorage, type StorageAdapter } from '@/persistence/storage';

/**
 * O que fica no aparelho fora dos saves, cada um na sua chave: o progresso (Fase 7) e as compras
 * (Fase 9). São gravados à parte, só quando mudam, e não contam como gravação de save.
 */
const DEVICE_KEYS: readonly string[] = [PROGRESS_KEY, ENTITLEMENTS_KEY];

/** Armazenamento em memória que anota cada leitura e cada gravação. */
class CountingStorage implements StorageAdapter {
  readonly kind = 'memory' as const;
  /** Outro `CountingStorage` sobre o mesmo `inner` faz as vezes de outra sessão do jogo. */
  constructor(readonly inner = new MemoryStorage()) {}
  reads: string[] = [];
  /** As gravações de saves (o progresso e as compras do aparelho, gravados à parte, ficam de fora). */
  writes: string[][] = [];
  get(key: string): Promise<unknown> {
    this.reads.push(key);
    return this.inner.get(key);
  }
  setMany(entries: Record<string, unknown>): Promise<void> {
    const keys = Object.keys(entries);
    if (keys.some((key) => !DEVICE_KEYS.includes(key))) this.writes.push(keys);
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
    await store().importJson(readFileSync('tests/fixtures/v13/kart-na-largada.json', 'utf8'));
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
    await store().importJson(readFileSync('tests/fixtures/v13/kart-na-largada.json', 'utf8'));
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

const NOW = '2026-11-13T12:00:00.000Z';
const lerSave = (arquivo: string): unknown => JSON.parse(readFileSync(arquivo, 'utf8'));

describe('cópia de segurança', () => {
  it('a gravação só lê a cópia de segurança enquanto ela pode guardar um save de formato anterior', async () => {
    const storage = new CountingStorage();
    const antigo = lerSave('tests/fixtures/v11/kart-na-largada.json');
    storage.inner.rawSet('auto', antigo);
    const { career } = await loadCareer(storage, 'auto');
    // 1ª gravação: converte o slot; o original de formato 11 é o próprio save do slot.
    storage.reads = [];
    await saveCareer(storage, 'auto', career, NOW);
    expect(storage.reads).toEqual(['auto']);
    // 2ª: a cópia de segurança guarda o save de formato 11 e é lida (o original continua guardado).
    storage.reads = [];
    await saveCareer(storage, 'auto', career, NOW);
    expect(storage.reads).toEqual(['auto', 'auto.backup']);
    // Daí em diante, a cópia é um save do formato atual, gravado nesta sessão: não é relida.
    for (let i = 0; i < 2; i++) {
      storage.reads = [];
      await saveCareer(storage, 'auto', career, NOW);
      expect(storage.reads).toEqual(['auto']);
    }
    expect(await storage.inner.get('auto.original-v11')).toEqual(antigo);
    // Outra sessão não sabe o que há na cópia de segurança: lê.
    const outra = new CountingStorage(storage.inner);
    await saveCareer(outra, 'auto', career, NOW);
    expect(outra.reads).toEqual(['auto', 'auto.backup']);
  });

  it('uma cópia de formato anterior deixada por outra sessão continua sendo guardada', async () => {
    const storage = new CountingStorage();
    const antigo = lerSave('tests/fixtures/v11/kart-na-largada.json');
    storage.inner.rawSet('auto', lerSave('tests/fixtures/v13/kart-na-largada.json'));
    const { career } = await loadCareer(storage, 'auto');
    await saveCareer(storage, 'auto', career, NOW);
    await saveCareer(storage, 'auto', career, NOW);
    // Outra sessão (de uma versão anterior do jogo) deixa um save de formato 11 na cópia de segurança.
    storage.inner.rawSet('auto.backup', antigo);
    await saveCareer(new CountingStorage(storage.inner), 'auto', career, NOW);
    expect(await storage.inner.get('auto.original-v11')).toEqual(antigo);
  });
});

describe('abrir o save automático pelo menu', () => {
  it('o "Continuar" aproveita a validação que a lista de saves acabou de fazer sobre o mesmo conteúdo', async () => {
    const storage = new CountingStorage();
    storage.inner.rawSet('auto', lerSave('tests/fixtures/v13/kart-na-largada.json'));
    const validacoes = vi.spyOn(CareerStateSchema, 'safeParse');
    try {
      await listSaves(storage);
      expect(validacoes).toHaveBeenCalledTimes(1);
      const { career } = await loadCareer(storage, 'auto');
      expect(validacoes).toHaveBeenCalledTimes(1);
      // A carreira é a mesma de uma abertura completa.
      expect(career).toEqual(parseEnvelope(await storage.inner.get('auto')));
      // Vale uma vez: a abertura seguinte valida.
      await loadCareer(storage, 'auto');
      expect(validacoes).toHaveBeenCalledTimes(3);
      // Uma gravação no meio muda o conteúdo: o "Continuar" valida de novo.
      await listSaves(storage);
      await saveCareer(storage, 'auto', career, NOW);
      validacoes.mockClear();
      await loadCareer(storage, 'auto');
      expect(validacoes).toHaveBeenCalledTimes(1);
    } finally {
      validacoes.mockRestore();
    }
  });

  it('conteúdo mexido depois da lista não passa pelo atalho: o checksum é conferido de novo', async () => {
    const storage = new CountingStorage();
    const save = lerSave('tests/fixtures/v13/kart-na-largada.json') as { career: { reputation: number } };
    storage.inner.rawSet('auto', save);
    await listSaves(storage);
    // O mesmo envelope (o mesmo checksum anotado), com o conteúdo alterado.
    storage.inner.rawSet('auto', { ...save, career: { ...save.career, reputation: save.career.reputation + 1 } });
    await expect(loadCareer(storage, 'auto')).rejects.toThrow(/checksum/);
  });
});

describe('gravação em etapas', () => {
  it('a validação não roda no mesmo trecho do checksum: a gravação devolve a vez ao navegador entre os dois', async () => {
    const storage = new CountingStorage();
    storage.inner.rawSet('auto', lerSave('tests/fixtures/v13/kart-na-largada.json'));
    const { career } = await loadCareer(storage, 'auto');
    const validacoes = vi.spyOn(CareerStateSchema, 'safeParse');
    try {
      const gravando = saveCareer(storage, 'auto', career, NOW);
      expect(validacoes).not.toHaveBeenCalled();
      await gravando;
      expect(validacoes).toHaveBeenCalledTimes(1);
    } finally {
      validacoes.mockRestore();
    }
  });
});
