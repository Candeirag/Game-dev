/**
 * Hall da Fama (Fase 7): os pilotos lendários vistos em todas as carreiras deste aparelho, inclusive
 * os da família. Guardado fora dos saves: continua aqui mesmo se a carreira de origem for apagada.
 * Abre pelo menu inicial e de dentro da carreira.
 */
import { ArrowLeft, Crown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORY_NAMES, TOP_CATEGORY_ID, categoryRef } from '@/domain/categoryNames';
import type { CategoryId } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { HALL_OF_FAME } from '@/config/balance';
import { hallOfFameRanking } from '@/persistence/progress';
import { useGameStore } from '@/store/gameStore';
import { Card, Chip, EmptyState, PageHeader, TableWrap, td, th } from '@/ui/kit';

const TOP: CategoryId = 'f1';

export function HallOfFameContent() {
  const progress = useGameStore((s) => s.progress);
  const entries = hallOfFameRanking(progress);
  const family = entries.filter((e) => e.family).length;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Hall da Fama"
        eyebrow={`${counted(entries.length, 'lenda', 'lendas')}${family > 0 ? `, ${family} da família` : ''} · guardado neste aparelho, entre carreiras`}
      />
      <Card title="Como se entra" bodyClassName="p-4">
        <p className="text-sm leading-snug text-ink-300">
          Títulos, vitórias e prêmios de fim de temporada somam pontos, mais nos degraus de cima: um título {categoryRef(TOP_CATEGORY_ID, 'de')} basta; nas
          fórmulas de base, são precisos dois títulos e algumas vitórias; só o kart não leva ninguém. Contam as temporadas que a sua família acompanhou. Apagar
          um save não tira ninguém daqui.
        </p>
      </Card>
      {entries.length === 0 ? (
        <EmptyState title="Ninguém ainda">
          O primeiro nome entra quando um piloto somar {HALL_OF_FAME.MIN_POINTS} pontos de glória numa das suas carreiras.
        </EmptyState>
      ) : (
        <Card title="Lendas" padded={false}>
          <TableWrap>
            <table className="w-full min-w-[40rem]">
              <thead>
                <tr className="border-b border-ink-700">
                  <th className={th}>Piloto</th>
                  <th className={th}>Carreira</th>
                  <th className={`${th} text-right`}>Títulos</th>
                  <th className={`${th} text-right`}>Vitórias</th>
                  <th className={`${th} text-right`}>Prêmios</th>
                  <th className={th}>Anos</th>
                  <th className={`${th} text-right`}>Pontos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-700/70">
                {entries.map((e) => {
                  const top = e.titles.filter((t) => t.categoryId === TOP).length;
                  return (
                    <tr key={e.key}>
                      <td className={td}>
                        <div className="flex flex-wrap items-center gap-2">
                          {top > 0 && <Crown size={14} aria-label={`Título ${categoryRef(TOP_CATEGORY_ID, 'de')}`} className="shrink-0 text-gold-400" />}
                          <span className="font-semibold text-ink-100">{e.name}</span>
                          {e.family && <Chip size="sm">Família</Chip>}
                        </div>
                        <div className="text-2xs text-ink-400">
                          Melhor degrau: {CATEGORY_NAMES[e.bestCategoryId as CategoryId]?.shortName ?? e.bestCategoryId}
                        </div>
                      </td>
                      <td className={`${td} text-ink-300`}>{e.careerLabel}</td>
                      <td className={`${td} text-right`}>
                        {e.titles.length}
                        {top > 0 && <span className="block text-2xs text-ink-400">{counted(top, 'mundial', 'mundiais')}</span>}
                      </td>
                      <td className={`${td} text-right`}>{e.wins}</td>
                      <td className={`${td} text-right`}>{e.awards.length}</td>
                      <td className={`${td} text-ink-300`}>{e.firstYear === e.lastYear ? e.firstYear : `${e.firstYear}–${e.lastYear}`}</td>
                      <td className={`${td} text-right font-semibold`}>{Math.round(e.points)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}

export function HallOfFameScreen() {
  return <HallOfFameContent />;
}

export function MenuHallOfFameScreen() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[1100px] pb-[calc(1.5rem+var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] pt-[calc(1rem+var(--safe-top))]">
      <Link to="/" className="mb-2 inline-flex min-h-11 items-center gap-2 pr-4 text-sm font-semibold text-ink-200 hover:text-ink-100">
        <ArrowLeft size={18} aria-hidden />
        Menu principal
      </Link>
      <HallOfFameContent />
    </main>
  );
}
