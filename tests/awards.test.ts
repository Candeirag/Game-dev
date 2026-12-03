/**
 * Prêmios de fim de temporada e momentos marcantes (Fase 7): cada prêmio pelo critério dele, os
 * efeitos no fechamento (reputação e interesse das equipes), o currículo, e os momentos (uma vez por
 * personagem, contando o histórico).
 */
import { describe, expect, it } from 'vitest';
import { AWARDS } from '@/config/balance';
import type { CareerState, MomentRecord, RaceEvent } from '@/domain/schemas';
import {
  awardInterest,
  awardOvertakes,
  awardReputation,
  familyAwards,
  generateOffers,
  getPlayer,
  markMilestoneSeen,
  nextUnseenMilestone,
  playerAwardKinds,
  rankTeams,
  recordRoundMilestones,
  recordSeasonMilestones,
  seasonAwards,
  trackGain,
} from './engineApi';
import { botCareer, newCareer, playRound } from './helpers';
import { archived, entry, roundRecord, withHistory } from './phase7Helpers';

const base = newCareer(2027);
const P = base.playerDriverId;
const ranked = rankTeams(base.teams);
const strong = ranked[0]?.id ?? '';
const weak = ranked[ranked.length - 1]?.id ?? '';
/** Um piloto da equipe mais forte e um da mais fraca (a classificação usa a equipe de cada piloto). */
const starter = (teamId: string) => base.drivers.find((d) => !d.isPlayer && d.teamId === teamId && d.role !== 'reserve');
const ace = starter(strong);
const underdog = starter(weak);

function seasonWith(rounds: CareerState['rounds']): CareerState {
  return { ...base, rounds };
}

describe('prêmios de fim de temporada', () => {
  it('saem os quatro, um de cada, depois de uma temporada inteira, sempre iguais para a mesma carreira', () => {
    let c = botCareer(99, 4);
    while (!c.offseason) c = playRound(c);
    const kinds = c.offseason.awards.map((a) => a.kind).sort();
    expect(kinds).toEqual(['driver', 'overtake', 'rookie', 'team']);
    let again = botCareer(99, 4);
    while (!again.offseason) again = playRound(again);
    expect(again.offseason?.awards).toEqual(c.offseason.awards);
    // O fechamento arquiva os prêmios com a temporada.
    expect(seasonAwards(base)).toEqual([]);
  });

  it('piloto do ano: quem tirou muito de um carro fraco pode passar o campeão do carro forte', () => {
    if (!ace || !underdog) throw new Error('Grid sem pilotos.');
    const rounds = [1, 2, 3, 4].map((r) => roundRecord(1, r, [entry(ace.id, strong, 1, 1), entry(underdog.id, weak, 2, 18)]));
    const awards = seasonAwards(seasonWith(rounds));
    expect(awards.find((a) => a.kind === 'driver')?.driverId).toBe(underdog.id);
    expect(awards.find((a) => a.kind === 'driver')?.detail).toMatch(/2º no campeonato, 0 vitórias, com o \d+º carro do grid/);
    // Com o mesmo carro (o companheiro de equipe), o campeão leva.
    const mate = base.drivers.find((d) => d.teamId === strong && d.role !== 'reserve' && d.id !== ace.id);
    if (!mate) throw new Error('Equipe sem companheiro.');
    const even = [1, 2, 3, 4].map((r) => roundRecord(1, r, [entry(ace.id, strong, 1, 1), entry(mate.id, strong, 2, 2)]));
    expect(seasonAwards(seasonWith(even)).find((a) => a.kind === 'driver')?.driverId).toBe(ace.id);
  });

  it('revelação: o melhor no campeonato entre os mais jovens do grid', () => {
    const young = base.drivers
      .filter((d) => d.teamId && d.role !== 'reserve')
      .sort((a, b) => a.age - b.age || (a.id < b.id ? -1 : 1))
      .slice(0, AWARDS.ROOKIE_POOL);
    const old = base.drivers.filter((d) => d.teamId && d.role !== 'reserve' && !young.includes(d)).at(-1);
    const pick = young[young.length - 1];
    if (!pick || !old) throw new Error('Grid curto.');
    const rounds = [roundRecord(1, 1, [entry(old.id, old.teamId ?? '', 1, 1), entry(pick.id, pick.teamId ?? '', 2, 2)])];
    expect(seasonAwards(seasonWith(rounds)).find((a) => a.kind === 'rookie')?.driverId).toBe(pick.id);
  });

  it('ultrapassagem do ano: a maior escalada, com bônus para a chuva e para o pódio', () => {
    if (!ace || !underdog) throw new Error('Grid sem pilotos.');
    const rounds = [
      roundRecord(1, 1, [entry(ace.id, strong, 9, 20), entry(underdog.id, weak, 10, 12)]),
      roundRecord(1, 2, [entry(underdog.id, weak, 3, 13), entry(ace.id, strong, 4, 1)], { wetness: 0.8 }),
    ];
    // ace: 11 posições (11). underdog na chuva: 10 posições + pódio + chuva (13,5).
    const award = seasonAwards(seasonWith(rounds)).find((a) => a.kind === 'overtake');
    expect(award?.driverId).toBe(underdog.id);
    // A pista entra com a preposição contraída com o artigo do nome ("no Kartódromo…", "na Pista…").
    expect(award?.detail).toMatch(/^De 13º a 3º n[oa] .+, na chuva, com 10 ultrapassagens$/);
  });

  it('ultrapassagem do ano: só valem as posições ganhas na pista, em ultrapassagens (Fase 8)', () => {
    if (!ace || !underdog) throw new Error('Grid sem pilotos.');
    // O que conta é o menor entre o que o piloto subiu e as ultrapassagens que fez.
    expect(trackGain({ grid: 13, position: 2, overtakes: 1 })).toBe(1);
    expect(trackGain({ grid: 9, position: 8, overtakes: 8 })).toBe(1);
    expect(trackGain({ grid: 8, position: 3, overtakes: 5 })).toBe(5);
    expect(trackGain({ grid: 3, position: 6, overtakes: 2 })).toBe(0);
    // ace sobe de 13º a 2º porque os outros pararam nos boxes: passou um carro só (1 + 1,5 = 2,5).
    // underdog sobe de 8º a 3º passando cinco carros na pista (5 + 1,5 = 6,5): a ultrapassagem do ano é dele.
    const rounds = [roundRecord(1, 1, [entry(ace.id, strong, 2, 13, { overtakes: 1, pitStops: 1 }), entry(underdog.id, weak, 3, 8, { overtakes: 5 })])];
    const award = seasonAwards(seasonWith(rounds)).find((a) => a.kind === 'overtake');
    expect(award?.driverId).toBe(underdog.id);
    expect(award?.detail).toMatch(/^De 8º a 3º n[oa] .+, com 5 ultrapassagens$/);
    // Pela conta antiga (grid menos chegada), levaria quem subiu nos boxes.
    const old = (grid: number, position: number) => grid - position + AWARDS.OVERTAKE_PODIUM;
    expect(old(13, 2)).toBeGreaterThan(old(8, 3));
    // Sem nenhuma posição ganha na pista até o pódio, vale a maior escalada na pista de qualquer um.
    const noPodium = [roundRecord(1, 1, [entry(ace.id, strong, 1, 5, { overtakes: 0 }), entry(underdog.id, weak, 9, 12, { overtakes: 3 })])];
    expect(seasonAwards(seasonWith(noPodium)).find((a) => a.kind === 'overtake')?.driverId).toBe(underdog.id);
    // E sem nenhuma, quem mais ultrapassou no ano (sobe e desce, mas passou mais gente).
    const none = [roundRecord(1, 1, [entry(ace.id, strong, 1, 1, { overtakes: 2 }), entry(underdog.id, weak, 12, 9, { overtakes: 6 })])];
    const most = seasonAwards(seasonWith(none)).find((a) => a.kind === 'overtake');
    expect(most?.driverId).toBe(underdog.id);
    expect(most?.detail).toBe('6 ultrapassagens no ano');
  });

  it('ultrapassagem do ano: as disputas do jogador nas voltas de lance decisivo não contam, para nenhum dos lados (Fase 8)', () => {
    if (!ace || !underdog) throw new Error('Grid sem pilotos.');
    const me = getPlayer(base);
    const team = me.teamId ?? weak;
    const moment = (lap: number, kind: MomentRecord['kind'], success: boolean): MomentRecord => ({
      lap,
      kind,
      option: kind === 'start' ? 'inside' : 'dive',
      chance: 0.6,
      success,
      auto: true,
      outcome: success ? 'won' : 'lost',
      contact: false,
      penaltySeconds: 0,
      message: '',
    });
    const pass = (lap: number, by: string, on: string): RaceEvent => ({ lap, type: 'overtake', driverId: by, otherDriverId: on, message: '' });
    // Lances na largada (volta 1, deu certo) e na volta 6 (deu errado). Contam: a ultrapassagem do jogador
    // na volta 3 e a de ace sobre underdog na volta 6 (o jogador não está nela). Não contam: as duas do
    // jogador na largada e a de ace sobre o jogador na volta 6, seja qual for o desfecho do lance.
    const race = roundRecord(
      1,
      1,
      [entry(P, team, 2, 9, { overtakes: 3 }), entry(ace.id, strong, 1, 4, { overtakes: 2 }), entry(underdog.id, weak, 5, 3, { overtakes: 0 })],
      {
        moments: [moment(1, 'start', true), moment(6, 'attack', false)],
        events: [pass(1, P, underdog.id), pass(1, P, 'outro'), pass(3, P, 'mais-um'), pass(6, ace.id, P), pass(6, ace.id, underdog.id)],
      },
    ).race;
    const counts = awardOvertakes(race, P);
    expect(counts.get(P)).toBe(1);
    expect(counts.get(ace.id)).toBe(1);
    expect(counts.get(underdog.id)).toBe(0);
    // Corrida sem lances (a do reserva, a de save antigo) conta tudo.
    expect(awardOvertakes({ ...race, moments: [] }, P).get(P)).toBe(3);

    // O jogador sobe de 14º a 2º com 12 ultrapassagens, 5 delas na volta do lance de ataque que deu certo:
    // contam 7 (7 + 1,5 = 8,5). underdog sobe de 12º a 3º com 9, sem lance nenhum (9 + 1,5 = 10,5): o prêmio é dele.
    const attackLaps = [moment(1, 'start', false), moment(12, 'attack', true)];
    const fivePasses = Array.from({ length: 5 }, (_, i) => pass(12, P, `carro-${i}`));
    const season = [
      roundRecord(1, 1, [entry(P, team, 2, 14, { overtakes: 12 }), entry(underdog.id, weak, 3, 12, { overtakes: 9 })], {
        moments: attackLaps,
        events: fivePasses,
      }),
    ];
    const award = seasonAwards(seasonWith(season)).find((a) => a.kind === 'overtake');
    expect(award?.driverId).toBe(underdog.id);
    expect(award?.detail).toMatch(/^De 12º a 3º n[oa] .+, com 9 ultrapassagens$/);
    // Com as 12 na conta, como até a Fase 7, levaria o jogador.
    expect(12 + AWARDS.OVERTAKE_PODIUM).toBeGreaterThan(9 + AWARDS.OVERTAKE_PODIUM);
    // Quando o jogador leva, o detalhe diz quantas contaram e avisa que as dos lances ficaram fora.
    const mine = [roundRecord(1, 1, [entry(P, team, 1, 14, { overtakes: 12 })], { moments: attackLaps, events: fivePasses })];
    expect(seasonAwards(seasonWith(mine)).find((a) => a.kind === 'overtake')?.detail).toMatch(
      /^De 14º a 1º n[oa] .+, com 7 ultrapassagens, fora dos lances decisivos$/,
    );

    // Sucessão no meio do ano: os lances das etapas de antes são do personagem anterior, que ainda corria nelas.
    const founder = base.dynasty.lineage[0];
    if (!founder) throw new Error('Carreira sem fundador.');
    const heir = { ...base, playerDriverId: 'herdeiro', dynasty: { ...base.dynasty, lineage: [founder, { ...founder, driverId: 'herdeiro' }] } };
    const before = [
      roundRecord(1, 1, [entry(P, team, 2, 14, { overtakes: 12 }), entry(underdog.id, weak, 3, 12, { overtakes: 9 })], {
        moments: attackLaps,
        events: fivePasses,
      }),
    ];
    expect(seasonAwards({ ...heir, rounds: before }).find((a) => a.kind === 'overtake')?.driverId).toBe(underdog.id);
  });

  it('equipe do ano: pontos e o que a equipe tirou acima da força do carro', () => {
    if (!ace || !underdog) throw new Error('Grid sem pilotos.');
    const rounds = [1, 2, 3].map((r) => roundRecord(1, r, [entry(ace.id, strong, 1, 1), entry(underdog.id, weak, 2, 2)]));
    const team = seasonAwards(seasonWith(rounds)).find((a) => a.kind === 'team');
    expect(team?.teamId).toBe(weak);
    expect(team?.driverId).toBeNull();
  });

  it('os do jogador rendem reputação e interesse das equipes nas propostas do fechamento', () => {
    const player = getPlayer(base);
    const awards = [
      { kind: 'driver' as const, driverId: P, teamId: player.teamId ?? '', name: 'x', teamName: 'x', teamColor: '#123456', detail: 'x' },
      { kind: 'team' as const, driverId: null, teamId: player.teamId ?? '', name: 'x', teamName: 'x', teamColor: '#123456', detail: 'x' },
      { kind: 'rookie' as const, driverId: 'outro', teamId: 'y', name: 'y', teamName: 'y', teamColor: '#123456', detail: 'y' },
    ];
    const kinds = playerAwardKinds(awards, P, player.teamId);
    expect(kinds).toEqual(['driver', 'team']);
    expect(awardReputation(kinds)).toBe(AWARDS.REPUTATION.driver + AWARDS.REPUTATION.team);
    expect(awardInterest(kinds)).toBe(AWARDS.INTEREST.driver + AWARDS.INTEREST.team);
    let c = botCareer(41, 2);
    while (c.nextRoundIndex < c.calendar.length - 1) c = playRound(c);
    const plain = generateOffers(c, c.reputation, 'expired', 5, 0);
    const recognized = generateOffers(c, c.reputation, 'expired', 5, awardInterest(kinds));
    const interest = (offers: typeof plain) => offers.filter((o) => o.kind !== 'fallback' && o.kind !== 'continue').reduce((s, o) => s + o.interest, 0);
    expect(interest(recognized)).toBeGreaterThan(interest(plain));
  });

  it('a reputação do fechamento soma os prêmios do jogador, e a mensagem do prêmio chega', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let c = botCareer(seed, 9);
      while (!c.offseason) c = playRound(c);
      const kinds = playerAwardKinds(c.offseason.awards, P === c.playerDriverId ? P : c.playerDriverId, getPlayer(c).teamId);
      if (kinds.length === 0) continue;
      expect(c.inbox.some((m) => m.id === `s${c.season}-awards`)).toBe(true);
      expect(
        familyAwards(c)
          .map((a) => a.kind)
          .sort(),
      ).toEqual([...kinds].sort());
      return;
    }
    throw new Error('Nenhuma carreira com prêmio do jogador.');
  });

  it('o currículo junta os prêmios da família de todas as temporadas, do mais recente ao mais antigo', () => {
    const c = withHistory(base, [
      archived(1, 'kart-regional', [{ driverId: P, points: 100, wins: 3 }], {
        awards: [{ kind: 'driver', driverId: P, teamId: 'eq', name: 'x', teamName: 'eq', teamColor: '#123456', detail: 'x' }],
      }),
      archived(2, 'kart-national', [{ driverId: P, points: 100, wins: 3 }], {
        playerTeamId: 'eq2',
        awards: [{ kind: 'team', driverId: null, teamId: 'eq2', name: 'eq2', teamName: 'eq2', teamColor: '#123456', detail: 'x' }],
      }),
    ]);
    expect(familyAwards(c).map((a) => `${a.season}:${a.kind}`)).toEqual(['2:team', '1:driver']);
  });
});

describe('momentos marcantes', () => {
  const win = (c: CareerState, round: number) => roundRecord(c.season, round, [entry(P, getPlayer(c).teamId ?? '', 1, 4)]);

  it('a primeira vitória vira momento uma vez só; a segunda, não', () => {
    const first = win(base, 1);
    const after = recordRoundMilestones({ ...base, rounds: [first] }, first);
    expect(after.milestones.map((m) => m.kind)).toEqual(['firstWin']);
    expect(nextUnseenMilestone(after)?.detail).toMatch(/^Largou em 4º e venceu n[oa] /);
    const second = win(after, 2);
    expect(recordRoundMilestones({ ...after, rounds: [first, second] }, second).milestones).toHaveLength(1);
    // Visto, sai da fila.
    const seen = markMilestoneSeen(after, `firstWin:${P}`);
    expect(nextUnseenMilestone(seen)).toBeNull();
  });

  it('quem já venceu antes (no histórico) não ganha o momento de primeira vitória', () => {
    const veteran = withHistory(base, [archived(1, 'kart-regional', [{ driverId: P, points: 100, wins: 2 }])]);
    const record = win(veteran, 1);
    expect(recordRoundMilestones({ ...veteran, rounds: [record] }, record).milestones).toEqual([]);
  });

  it('estreia e primeira vitória no Grand Prix Mundial; o título, no fechamento', () => {
    const top: CareerState = { ...base, categoryId: 'f1' };
    const record = roundRecord(1, 1, [entry(P, getPlayer(base).teamId ?? '', 1, 2)]);
    const after = recordRoundMilestones({ ...top, rounds: [record] }, record);
    expect(after.milestones.map((m) => m.kind).sort()).toEqual(['firstWin', 'topDebut', 'topWin']);
    const titled = recordSeasonMilestones({ ...after, rounds: [record] });
    expect(titled.milestones.map((m) => m.kind)).toEqual(expect.arrayContaining(['firstTitle', 'topTitle']));
  });

  it('numa carreira de verdade, o robô vê a primeira vitória como momento, e o save continua coerente', () => {
    let c = botCareer(5, 8);
    for (let i = 0; i < 60 && !c.milestones.some((m) => m.kind === 'firstWin'); i++) {
      if (c.offseason) break;
      c = playRound(c);
    }
    const milestone = c.milestones.find((m) => m.kind === 'firstWin');
    if (!milestone) return;
    expect(milestone).toMatchObject({ driverId: c.playerDriverId, seen: false, round: expect.any(Number) });
  });
});
