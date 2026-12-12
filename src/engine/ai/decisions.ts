/**
 * Decisões dos pilotos da IA. Todas seguem regras determinísticas a partir dos
 * atributos e da situação; nenhuma envolve sorteio. Assim, os rivais se
 * comportam de forma coerente com o próprio perfil.
 */
import type { DriverAttributes, PracticeProgram, QualifyingApproach, RaceMode, SessionWeather, Track, TrainingFocus, TyreCompound } from '@/domain/schemas';
import { TYRE_CURVE } from '@/config/balance';
import { TRAINING_GROUPS } from '../career/training';
import { RACE_MODE_EFFECTS } from '../simulation/constants';
import { tyreCliff, tyrePaceLoss } from '../simulation/performance';

export function chooseAiPracticeProgram(a: DriverAttributes, track: Track): PracticeProgram {
  // Pilotos inexperientes precisam de tempo de pista para acertar o kart.
  if (a.experience < 45) return 'setup';
  // Em pista abrasiva, quem não cuida bem dos pneus treina ritmo de corrida.
  if (track.tyreWear >= 1.1 && a.tyreManagement < 75) return 'longRun';
  // Onde ultrapassar é difícil, largar na frente vale mais.
  if (track.overtakingDifficulty >= 0.5) return 'qualifying';
  return 'setup';
}

export function chooseAiQualifyingApproach(a: DriverAttributes, weather: SessionWeather): QualifyingApproach {
  // Na chuva, quem não domina o molhado prefere garantir uma volta limpa.
  if (weather.wetness > 0.5 && a.wetSkill < 60) return 'safe';
  if (a.consistency >= 78) return 'attack';
  if (a.consistency < 62) return 'safe';
  return 'balanced';
}

export interface RaceSituation {
  /** Voltas que faltam, contando a que vai começar. */
  lapsRemaining: number;
  tyreWear: number;
  /** Composto em uso: diz onde fica o penhasco e quanto custa passar dele. */
  compound: TyreCompound;
  /** Desgaste por volta em ritmo equilibrado, nas condições desta volta. */
  wearPerLap: number;
  /** Voltas até o fim do stint, contando a que vai começar: até a próxima parada marcada ou a bandeirada. */
  stintLapsLeft: number;
  /** A categoria tem boxes: quando o pneu acabar, o carro pode parar para trocar. */
  canPit: boolean;
  /** Distância para o kart da frente, em segundos (null se for o líder). */
  gapAhead: number | null;
  /** Distância para o kart de trás, em segundos (null se for o último). */
  gapBehind: number | null;
}

/** Tempo perdido até o fim do stint neste ritmo, em frações de volta somadas: o do ritmo mais o do pneu. */
function stintLoss(s: RaceSituation, mode: 'balanced' | 'conservative'): number {
  const fx = RACE_MODE_EFFECTS[mode];
  let wear = s.tyreWear;
  let loss = 0;
  for (let lap = 0; lap < s.stintLapsLeft; lap++) {
    loss += fx.pace + tyrePaceLoss(s.compound, wear);
    wear = Math.min(1, wear + s.wearPerLap * fx.tyreWear);
  }
  return loss;
}

/**
 * A IA poupa pneu nesta volta? Só quando poupar fecha a conta do stint (Fase 8):
 *
 * - o pneu chega ao fim do stint no ritmo normal: não há o que poupar;
 * - não chega, mas chega no ritmo conservador: poupa (e volta ao normal assim que a conta fechar);
 * - não chega nem poupando, e ainda dá para trocar quando ele acabar: ritmo normal até a parada,
 *   porque poupar só a adiaria (é o caso da corrida que larga molhada, sem paradas marcadas: até a
 *   Fase 7 a IA passava a prova quase inteira no ritmo conservador);
 * - não chega nem poupando e não há mais parada (o kart, ou as últimas voltas): poupa se o que o
 *   pneu deixa de perder paga o ritmo mais lento.
 *
 * Nas últimas voltas do stint não adianta poupar: o que se economiza de pneu não volta em tempo.
 */
export function aiSavesTyres(s: RaceSituation): boolean {
  if (s.stintLapsLeft <= TYRE_CURVE.SAVE_MIN_STINT_LAPS || s.wearPerLap <= 0) return false;
  const room = tyreCliff(s.compound) - s.tyreWear;
  const stintWear = s.wearPerLap * s.stintLapsLeft;
  if (stintWear <= room) return false;
  if (stintWear * RACE_MODE_EFFECTS.conservative.tyreWear <= room) return true;
  // Nem poupando o pneu chega. Voltas que ele ainda aguenta e as que sobram depois: com corrida
  // suficiente pela frente, o carro para assim que o pneu acabar (`decidePit`).
  const lapsToCliff = Math.ceil(Math.max(0, room) / s.wearPerLap);
  if (s.canPit && s.lapsRemaining - lapsToCliff >= TYRE_CURVE.PIT_MIN_LAPS_LEFT) return false;
  return stintLoss(s, 'conservative') < stintLoss(s, 'balanced');
}

export function chooseAiRaceMode(a: DriverAttributes, s: RaceSituation): RaceMode {
  // Pneu que não fecha o stint no ritmo normal: poupar, se poupar resolve.
  if (aiSavesTyres(s)) return 'conservative';
  // Reta final com alguém ao alcance: atacar.
  if (s.lapsRemaining <= 4 && s.gapAhead !== null && s.gapAhead < 0.8) return 'aggressive';
  // Sozinho na pista: administrar o resultado.
  const isolatedAhead = s.gapAhead === null || s.gapAhead > 2.5;
  const isolatedBehind = s.gapBehind === null || s.gapBehind > 2.5;
  if (isolatedAhead && isolatedBehind) return 'conservative';
  // Pilotos de boa leitura de corrida atacam quando a chance aparece.
  if (a.racecraft >= 75 && s.gapAhead !== null && s.gapAhead < 0.5) return 'aggressive';
  // Pressionado no fim, quem defende bem fecha a porta com mais agressividade.
  if (s.lapsRemaining <= 5 && s.gapBehind !== null && s.gapBehind < 0.4 && a.defending >= 70) return 'aggressive';
  return 'balanced';
}

/**
 * A IA treina o grupo de atributos em que está mais fraca: é a escolha que um
 * preparador faria e mantém os rivais completos ao longo das temporadas.
 */
export function chooseAiTrainingFocus(a: DriverAttributes): TrainingFocus {
  const candidates: TrainingFocus[] = ['speed', 'racecraft', 'consistency', 'tyres', 'wet'];
  let best: TrainingFocus = 'balanced';
  let lowest = Infinity;
  for (const focus of candidates) {
    const keys = Object.keys(TRAINING_GROUPS[focus]) as (keyof DriverAttributes)[];
    const avg = keys.reduce((sum, key) => sum + a[key], 0) / keys.length;
    if (avg < lowest) {
      lowest = avg;
      best = focus;
    }
  }
  return best;
}
