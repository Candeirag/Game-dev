/**
 * O visual comprado na loja (Fase 9) aplicado ao piloto do jogador, do lado da interface: a ponte
 * entre o que está equipado nas compras do aparelho (`playerLook()`, em `src/store/shopStore.ts`) e
 * quem desenha o piloto e o carro (`src/ui/race/liveries.ts`, `PilotFigure`).
 *
 * É só aparência: nada daqui chega ao motor nem ao save. Com a flag `shop` desligada (o build
 * normal), `playerLook()` devolve o visual padrão e tudo fica como era: o capacete das conquistas, a
 * pintura da equipe e o número que o jogo dá.
 */
import { helmetDesign } from '@/data/cosmetics';
import type { PaintedShopItem } from '@/data/shop';
import type { CareerState } from '@/domain/schemas';
import { assignCarNumbers } from '@/engine';
import type { PlayerLook } from '@/store/shopStore';
import { type FigurePaint, helmetPaint } from '@/ui/kit';
import { type PlayerShopLook, chosenCarNumber } from '../race/liveries';

/** A pintura do capacete do jogador: a do item de loja equipado ou a do capacete das conquistas (null: o padrão). */
export function lookHelmetPaint(look: PlayerLook): FigurePaint | null {
  return look.helmet.source === 'shop' ? look.helmet.item.design : helmetPaint(helmetDesign(look.helmet.cosmetic));
}

/** Há alguma peça de loja no visual? Sem nenhuma, o desenho do jogo fica exatamente como era. */
export function hasShopLook(look: PlayerLook): boolean {
  return look.helmet.source === 'shop' || look.suit !== null || look.kartLivery !== null || look.carLivery !== null || look.number !== null;
}

/*
 * O número que o jogo deu ao piloto do jogador depende só da lista de pilotos do campeonato. A conta
 * ordena a lista inteira e roda a cada mudança das stores (a corrida muda a cada passo): guarda o
 * último resultado pela lista.
 */
let numbersFor: { drivers: CareerState['drivers']; numbers: Record<string, number> } | null = null;

function gameNumbers(career: CareerState): Record<string, number> {
  if (numbersFor?.drivers !== career.drivers) numbersFor = { drivers: career.drivers, numbers: assignCarNumbers(career.drivers.map((driver) => driver.id)) };
  return numbersFor.numbers;
}

/** O que o desenho dos carros precisa saber do visual do jogador nesta carreira; null sem peça de loja. */
export function shopLookFor(career: CareerState | null, look: PlayerLook): PlayerShopLook | null {
  if (!career || !hasShopLook(look)) return null;
  const piece = (item: PaintedShopItem | null) => (item ? { id: item.id, paint: item.design } : null);
  return {
    driverId: career.playerDriverId,
    helmet: look.helmet.source === 'shop' ? piece(look.helmet.item) : null,
    kartLivery: piece(look.kartLivery),
    carLivery: piece(look.carLivery),
    number: look.number,
    baseNumber: gameNumbers(career)[career.playerDriverId] ?? null,
  };
}

/**
 * Os números dos carros com o número escolhido pelo jogador (quem tinha esse número fica com o do
 * jogador). Sem número escolhido, a lista volta como veio.
 */
export function withChosenNumber(numbers: Record<string, number>, playerDriverId: string, chosen: number | null): Record<string, number> {
  if (chosen === null) return numbers;
  const look = { driverId: playerDriverId, number: chosen, baseNumber: numbers[playerDriverId] ?? null };
  return Object.fromEntries(Object.entries(numbers).map(([driverId, number]) => [driverId, chosenCarNumber(driverId, number, look)]));
}
