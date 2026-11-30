/**
 * Hall da Fama (Fase 7): um teste para cada critério de entrada (título do topo, títulos de fórmula
 * com vitórias, vitórias no topo, prêmios, só kart não basta), a família e os pilotos do mundo, a
 * temporada que acabou de fechar, e a guarda no aparelho: fora dos saves, sobrevive a apagar um save.
 */
import { describe, expect, it } from 'vitest';
import { HALL_OF_FAME } from '@/config/balance';
import type { Offseason } from '@/domain/schemas';
import { emptyProgress, hallOfFameRanking, loadProgress, mergeCareerProgress, PROGRESS_KEY, saveProgress } from '@/persistence/progress';
import { deleteSave, listSaves, saveCareer } from '@/persistence/saveService';
import { MemoryStorage } from '@/persistence/storage';
import { hallOfFameCandidates, hallOfFamePoints, hallOfFameRecords } from './engineApi';
import { NOW, newCareer } from './helpers';
import { archived, award, withHistory } from './phase7Helpers';

const base = newCareer(777);
const P = base.playerDriverId;

const points = (
  titles: { categoryId: Parameters<typeof hallOfFamePoints>[0]['titles'][number]['categoryId'] }[],
  winsByTier: number[] = [],
  awards: { kind: 'driver' | 'rookie' | 'overtake' | 'team' }[] = [],
) => hallOfFamePoints({ titles: titles.map((t) => ({ ...t, year: 2030 })), winsByTier, awards: awards.map((a) => ({ ...a, year: 2030 })) });

describe('critérios do Hall da Fama', () => {
  it('um título do Grand Prix Mundial basta', () => {
    expect(points([{ categoryId: 'f1' }])).toBeGreaterThanOrEqual(HALL_OF_FAME.MIN_POINTS);
    const c = withHistory(base, [archived(1, 'f1', [{ driverId: 'lenda', points: 300, wins: 0 }])]);
    expect(hallOfFameCandidates(c).map((x) => x.driverId)).toEqual(['lenda']);
  });

  it('só títulos de kart não levam ninguém, nem três', () => {
    expect(points([{ categoryId: 'kart-regional' }, { categoryId: 'kart-national' }, { categoryId: 'kart-international' }], [0, 8, 8, 8])).toBeLessThan(
      HALL_OF_FAME.MIN_POINTS,
    );
    const c = withHistory(base, [
      archived(1, 'kart-regional', [{ driverId: 'kartista', points: 200, wins: 8 }]),
      archived(2, 'kart-national', [{ driverId: 'kartista', points: 200, wins: 8 }]),
      archived(3, 'kart-international', [{ driverId: 'kartista', points: 200, wins: 8 }]),
    ]);
    expect(hallOfFameCandidates(c)).toEqual([]);
  });

  it('dois títulos de fórmula de base com algumas vitórias entram; um só, não', () => {
    expect(points([{ categoryId: 'f2' }, { categoryId: 'f3' }], [0, 0, 0, 0, 0, 5, 5])).toBeGreaterThanOrEqual(HALL_OF_FAME.MIN_POINTS);
    expect(points([{ categoryId: 'f2' }], [0, 0, 0, 0, 0, 0, 5])).toBeLessThan(HALL_OF_FAME.MIN_POINTS);
    const two = withHistory(base, [
      archived(1, 'f3', [{ driverId: 'promessa', points: 200, wins: 5 }]),
      archived(2, 'f2', [{ driverId: 'promessa', points: 200, wins: 5 }]),
    ]);
    expect(hallOfFameCandidates(two).map((x) => x.driverId)).toEqual(['promessa']);
  });

  it('vitórias no topo sem título também levam, a partir de uma dúzia', () => {
    const wins = Math.ceil(HALL_OF_FAME.MIN_POINTS / (HALL_OF_FAME.WIN_POINTS[7] ?? 1));
    expect(wins).toBeLessThanOrEqual(12);
    const c = withHistory(base, [
      archived(1, 'f1', [
        { driverId: 'campeao', points: 300, wins: 1 },
        { driverId: 'vencedor', points: 290, wins: wins },
      ]),
    ]);
    expect(hallOfFameCandidates(c).map((x) => x.driverId)).toContain('vencedor');
  });

  it('prêmios de fim de temporada somam pontos (o de equipe não conta para o piloto)', () => {
    const without = points([{ categoryId: 'f2' }], [0, 0, 0, 0, 0, 0, 5]);
    expect(points([{ categoryId: 'f2' }], [0, 0, 0, 0, 0, 0, 5], [{ kind: 'driver' }])).toBe(without + HALL_OF_FAME.AWARD_POINTS.driver);
    expect(points([{ categoryId: 'f2' }], [0, 0, 0, 0, 0, 0, 5], [{ kind: 'team' }])).toBe(without);
    // Os prêmios do histórico entram no registro do piloto.
    const c = withHistory(base, [archived(1, 'f2', [{ driverId: 'x', points: 200, wins: 2 }], { awards: [award('driver', 'x'), award('overtake', 'x')] })]);
    expect(
      hallOfFameRecords(c)
        .find((r) => r.driverId === 'x')
        ?.awards.map((a) => a.kind),
    ).toEqual(['driver', 'overtake']);
  });

  it('a família entra marcada; os pilotos do mundo também entram', () => {
    const c = withHistory(base, [
      archived(1, 'f1', [
        { driverId: P, points: 300, wins: 6 },
        { driverId: 'rival', points: 250, wins: 5 },
      ]),
      archived(2, 'f1', [
        { driverId: 'rival', points: 300, wins: 7 },
        { driverId: P, points: 250, wins: 4 },
      ]),
    ]);
    const entries = hallOfFameCandidates(c);
    expect(entries.find((e) => e.driverId === P)?.family).toBe(true);
    expect(entries.find((e) => e.driverId === 'rival')?.family).toBe(false);
    expect(entries.find((e) => e.driverId === P)?.titles).toEqual([{ categoryId: 'f1', year: 2027 }]);
  });

  it('a temporada que acabou de fechar conta antes de ser arquivada', () => {
    const c = { ...base, offseason: { championDriverId: P, championTeamId: 'x', awards: [] } as unknown as Offseason, categoryId: 'f1' as const };
    expect(hallOfFameRecords(c).find((r) => r.driverId === P)?.titles).toEqual([{ categoryId: 'f1', year: base.year }]);
  });
});

describe('Hall da Fama no aparelho', () => {
  const legend = () =>
    withHistory(base, [
      archived(1, 'f1', [
        { driverId: P, points: 300, wins: 6 },
        { driverId: 'rival', points: 200, wins: 2 },
      ]),
    ]);

  it('entra uma vez por carreira e os números são atualizados, sem repetir', () => {
    const first = mergeCareerProgress(emptyProgress(), legend(), NOW);
    expect(first.inducted.map((e) => e.driverId)).toEqual([P]);
    const later = withHistory(legend(), [...legend().history, archived(2, 'f1', [{ driverId: P, points: 300, wins: 8 }])]);
    const second = mergeCareerProgress(first.progress, later, '2031-01-01T00:00:00.000Z');
    expect(second.inducted).toEqual([]);
    expect(second.progress.hallOfFame).toHaveLength(1);
    expect(second.progress.hallOfFame[0]).toMatchObject({ inductedAt: NOW, titles: [{ categoryId: 'f1' }, { categoryId: 'f1' }], wins: 14 });
    expect(hallOfFameRanking(second.progress)[0]?.careerLabel).toMatch(/^Família /);
  });

  it('sobrevive a apagar o save: fica numa chave própria, que a exclusão dos slots não toca', async () => {
    const storage = new MemoryStorage();
    // O save gravado é a carreira de verdade; a lenda é a mesma carreira com o histórico montado à mão.
    await saveCareer(storage, 'slot1', base, NOW);
    const { progress } = mergeCareerProgress(emptyProgress(), legend(), NOW);
    await saveProgress(storage, progress);
    expect((await listSaves(storage)).find((s) => s.slot === 'slot1')?.status).toBe('ok');

    await deleteSave(storage, 'slot1');
    expect((await listSaves(storage)).find((s) => s.slot === 'slot1')?.status).toBe('empty');
    const after = await loadProgress(storage);
    expect(after.hallOfFame.map((e) => e.driverId)).toEqual([P]);
    expect(await storage.keys()).toContain(PROGRESS_KEY);
    // O progresso não se parece com um save: a lista de slots não o vê.
    expect((await listSaves(storage)).map((s) => s.slot)).not.toContain(PROGRESS_KEY);
  });

  it('progresso ilegível começa vazio, sem travar o jogo', async () => {
    const storage = new MemoryStorage();
    storage.rawSet(PROGRESS_KEY, { versão: 'estranha' });
    expect(await loadProgress(storage)).toEqual(emptyProgress());
  });
});
