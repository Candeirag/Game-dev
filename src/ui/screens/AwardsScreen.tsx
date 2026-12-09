/**
 * Cerimônia de premiação (Fase 7): os quatro prêmios do ano na categoria (ultrapassagem do ano,
 * revelação, equipe do ano e piloto do ano), revelados em sequência, do menor ao maior. Curta: a
 * revelação inteira leva menos de um segundo e, com menos movimento, tudo aparece de uma vez.
 *
 * Abre pelo Painel no fechamento do ano e pelo Histórico (`?temporada=N`) para as temporadas passadas.
 */
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { SeasonAward } from '@/domain/schemas';
import { CATEGORY_NAMES } from '@/domain/categoryNames';
import { AWARD_INFO, AWARD_ORDER } from '@/data/awards';
import { familyDriverIds } from '@/engine';
import { AwardCard, EmptyState, PageHeader, RevealItem, useRevealSequence } from '@/ui/kit';
import { feedbackOnce } from '../feedback/feedback';
import { useCareerView } from '../hooks/useCareer';
import { ScreenAction } from '../layout/ScreenAction';
import { isWeeklyFinished } from '../modes/modeOutcome';
import { MODE_CARD_TEXTS } from '../modes/modeTexts';

interface Ceremony {
  season: number;
  year: number;
  categoryName: string;
  awards: readonly SeasonAward[];
  /** Equipe do jogador naquele ano (piloto: a dele; dirigente: a que comandava). */
  teamId: string | null;
}

export function AwardsScreen() {
  const { career } = useCareerView();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const asked = Number(params.get('temporada'));
  const past = Number.isInteger(asked) ? career.history.find((h) => h.season === asked) : undefined;
  const player = career.drivers.find((d) => d.id === career.playerDriverId);

  let ceremony: Ceremony | null = null;
  if (past)
    ceremony = { season: past.season, year: past.year, categoryName: CATEGORY_NAMES[past.categoryId].name, awards: past.awards, teamId: past.playerTeamId };
  else if (career.offseason)
    ceremony = {
      season: career.season,
      year: career.year,
      categoryName: CATEGORY_NAMES[career.categoryId].name,
      awards: career.offseason.awards,
      teamId: player?.teamId ?? null,
    };
  else if (career.executiveOffseason) {
    const s = career.executiveOffseason.summary;
    ceremony = { season: s.season, year: s.year, categoryName: CATEGORY_NAMES[s.categoryId].name, awards: s.awards, teamId: s.playerTeamId || null };
  } else {
    const last = [...career.history].reverse().find((h) => h.awards.length > 0);
    if (last)
      ceremony = { season: last.season, year: last.year, categoryName: CATEGORY_NAMES[last.categoryId].name, awards: last.awards, teamId: last.playerTeamId };
  }

  const family = familyDriverIds(career);
  const ordered = ceremony ? AWARD_ORDER.flatMap((kind) => ceremony.awards.filter((a) => a.kind === kind)) : [];
  const mine = (a: SeasonAward) => (a.kind === 'team' ? a.teamId === ceremony?.teamId : a.driverId !== null && family.has(a.driverId));
  const sequence = useRevealSequence(`${ceremony?.season ?? 0}`);
  const won = ordered.some(mine);

  // Prêmio da família: comemora uma vez por temporada, quando a cerimônia aparece.
  useEffect(() => {
    if (won && ceremony) feedbackOnce(`awards:${career.id}:${ceremony.season}`, 'podium');
  }, [won, ceremony, career.id]);

  const atClosing = !past && (career.offseason !== null || career.executiveOffseason !== null);
  const weeklyOver = isWeeklyFinished(career);
  return (
    <div className="space-y-4">
      <PageHeader title="Prêmios do ano" eyebrow={ceremony ? `${ceremony.categoryName} · ${ceremony.year}` : undefined} />
      {ordered.length === 0 ? (
        <EmptyState title="Sem prêmios registrados">
          Os prêmios de fim de temporada começaram nesta versão do jogo: a cerimônia acontece no próximo fechamento de temporada.
        </EmptyState>
      ) : (
        <ol className="grid gap-4 md:grid-cols-2">
          {ordered.map((award, index) => (
            <li key={award.kind}>
              <RevealItem index={index} sequence={sequence} className="h-full">
                <AwardCard
                  award={AWARD_INFO[award.kind].name}
                  winner={award.name}
                  team={award.teamName}
                  teamColor={award.teamColor}
                  detail={award.detail}
                  mine={mine(award)}
                />
              </RevealItem>
            </li>
          ))}
        </ol>
      )}
      {ordered.length > 0 && (
        <p className="text-sm text-ink-400">
          {won
            ? 'O prêmio entra no currículo, aumenta a reputação e chama a atenção das equipes nas propostas do ano.'
            : 'Prêmios contam no Hall da Fama e no currículo de cada piloto.'}
        </p>
      )}
      {/* No desafio semanal fechado não há próxima temporada: o passo é o resultado da semana. */}
      {atClosing && weeklyOver ? (
        <ScreenAction onClick={() => navigate('/dashboard')} title="Prêmios do ano" className="w-fit">
          {MODE_CARD_TEXTS.resultStep}
        </ScreenAction>
      ) : (
        <ScreenAction onClick={() => navigate(atClosing ? '/career' : '/history')} title="Prêmios do ano" className="w-fit">
          {atClosing ? 'Ir para a próxima temporada' : 'Voltar ao histórico'}
        </ScreenAction>
      )}
    </div>
  );
}
