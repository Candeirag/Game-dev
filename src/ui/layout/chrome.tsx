/**
 * Comunicação entre as telas e a moldura da carreira (barra superior e navegação).
 *
 * - A tela de corrida avisa quando a barra fixa de comandos está aberta: a moldura esconde a
 *   navegação inferior do celular em pé e reserva o espaço no fim da página.
 * - As telas sabem se a moldura está no formato largo (trilho lateral, barra superior e a barra
 *   do passo principal, fixa no pé da tela) ou no formato em pé, em que o botão de avançar fica
 *   dentro da própria tela.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import type { CareerState } from '@/domain/schemas';
import { counted } from '@/domain/text';
import { getNextEvent, isSeasonComplete, transitionWindow } from '@/engine';
import { isWeeklyFinished } from '../modes/modeOutcome';
import { MODE_CARD_TEXTS } from '../modes/modeTexts';

export interface Chrome {
  setRaceBar(open: boolean): void;
  /** Formato largo: celular deitado, tablet ou computador. */
  wide: boolean;
  /**
   * Encaixe da barra superior (só no formato largo): a tela de corrida põe ali a volta, a
   * bandeira e os comandos da transmissão, no lugar dos números da carreira.
   */
  topSlot: HTMLElement | null;
  /**
   * Encaixe do botão principal (só no formato largo, na barra fixa do pé da tela): a tela põe ali
   * o passo que faz a carreira avançar (disputar o treino, largar, concluir a etapa), no lugar do
   * atalho padrão.
   */
  actionSlot: HTMLElement | null;
  /**
   * A tela avisa que pôs um passo no encaixe, com a linha de contexto dele para a barra (opcional);
   * a função devolvida desfaz o aviso.
   */
  registerAction(info?: string): () => void;
}

export const ChromeContext = createContext<Chrome>({ setRaceBar() {}, wide: true, topSlot: null, actionSlot: null, registerAction: () => () => {} });

/** Enquanto o componente estiver montado com `open`, a moldura abre espaço para a barra de corrida. */
export function useRaceBarSpace(open: boolean): void {
  const { setRaceBar } = useContext(ChromeContext);
  useEffect(() => {
    if (!open) return;
    setRaceBar(true);
    return () => setRaceBar(false);
  }, [open, setRaceBar]);
}

export function useChrome(): Chrome {
  return useContext(ChromeContext);
}

/** O aplicativo é feito para a tela deitada. Vale o trilho lateral a partir de 768 px, ou com o celular deitado. */
export const WIDE_QUERY = '(min-width: 768px), (orientation: landscape) and (min-width: 560px)';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? true : window.matchMedia(query).matches));
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export interface PrimaryAction {
  label: string;
  to: string;
  /** Âmbar quando o próximo passo é resolver uma pendência; vermelho quando é avançar. */
  tone: 'accent' | 'attention';
  /** Elemento da tela de destino para onde rolar (as decisões pendentes, no Painel). */
  anchor?: string;
}

/**
 * O próximo passo da carreira: é o que o botão principal (na barra fixa do pé da tela) faz.
 * Não decide nada do jogo; só aponta para a tela em que o jogador avança.
 */
export function primaryAction(career: CareerState): PrimaryAction | null {
  if (career.succession || career.status === 'retired') return null;
  const pending = career.pendingEvents.length;
  if (career.weekend) return { label: 'Continuar fim de semana', to: '/weekend', tone: 'accent' };
  // O desafio semanal (Fase 9) dura uma temporada: fechado, o passo é ver o resultado e voltar ao menu.
  // Vem antes das decisões: uma que tenha sobrado do fechamento não muda a pontuação nem leva a lugar
  // nenhum, e continua no Painel para quem quiser responder.
  if (isWeeklyFinished(career)) return { label: MODE_CARD_TEXTS.resultStep, to: '/dashboard', tone: 'accent', anchor: 'desafio' };
  if (pending > 0)
    return { label: pending === 1 ? 'Resolver decisão' : `Resolver ${pending} decisões`, to: '/dashboard', tone: 'attention', anchor: 'decisoes' };
  // Logo depois de parar no meio do ano, o ano de transição vale só até a próxima etapa: a escolha vem antes.
  if (transitionWindow(career) === 'midseason') return { label: 'Escolher o ano de transição', to: '/career', tone: 'accent' };
  if (career.executiveOffseason) return { label: 'Planejar a temporada', to: '/career', tone: 'accent' };
  if (career.offseason) return { label: 'Ver propostas', to: '/career', tone: 'accent' };
  if (isSeasonComplete(career)) return { label: 'Fechar a temporada', to: '/career', tone: 'accent' };
  return getNextEvent(career) ? { label: 'Ir para o fim de semana', to: '/weekend', tone: 'accent' } : null;
}

/**
 * A linha de contexto da barra do passo principal quando a tela não pôs a dela: a próxima pista; senão,
 * o que espera o jogador (o resultado do desafio semanal, uma decisão, as propostas); senão, o momento
 * da carreira. Tem de falar do mesmo passo que o botão ao lado (`primaryAction`).
 */
export function careerBarInfo(career: CareerState, stage: string, stageLong: string): string | undefined {
  if (stageLong !== stage) return stageLong;
  // O desafio semanal fechado não tem propostas nem próxima temporada: a linha diz isso, mesmo com uma
  // decisão do fechamento ainda aberta (o botão ao lado leva ao resultado da semana).
  if (isWeeklyFinished(career)) return MODE_CARD_TEXTS.barInfo;
  const pending = career.pendingEvents.length;
  if (pending > 0) return `${pending === 1 ? 'Uma decisão espera' : `${counted(pending, 'decisão', 'decisões')} esperam`} por você no Painel`;
  if (career.offseason) return `Temporada ${career.year} encerrada: escolha a equipe de ${career.year + 1}`;
  return stage || undefined;
}
