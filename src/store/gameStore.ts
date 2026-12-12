/**
 * Store global (Zustand). É uma camada fina: guarda o estado atual e chama o
 * motor do jogo (src/engine) e o serviço de saves (src/persistence). Nenhuma
 * regra de jogo vive aqui nem nos componentes React.
 */
import { create } from 'zustand';
import type {
  CareerState,
  CashPackId,
  CategoryId,
  DevArea,
  DevValues,
  FacilityKey,
  Lifestyle,
  PracticeProgram,
  Property,
  QualifyingApproach,
  RaceMode,
  ResearchSpend,
  SideJob,
  StaffRole,
  SupportLevel,
  TrainingFocus,
  TrainingIntensity,
  TransitionRole,
  TyreCompound,
} from '@/domain/schemas';
import * as engine from '@/engine';
import type {
  ExecutivePlan,
  InvestmentProduct,
  MomentChoice,
  NegotiationDemand,
  NewCareerInput,
  PlayerRaceInput,
  RaceSimState,
  RaceTimeline,
  StoryEffectView,
  StrategyPlan,
} from '@/engine';
import { readBirthDraft, readLastExport, writeBirthDraft, writeLastExport, type BirthDraft } from '@/persistence/preferences';
import {
  type DeviceProgress,
  chooseHelmet,
  emptyProgress,
  loadProgress,
  markReported,
  mergeCareerProgress,
  saveProgress,
  storeEligibleIds,
} from '@/persistence/progress';
import type { AchievementId } from '@/data/achievements';
import type { CosmeticId } from '@/data/cosmetics';
import { isFeatureEnabled } from '@/config/featureFlags';
import { BIRTH } from '@/config/balance';
import { connectedGameServices, reportToStore, storePlatform } from '@/platform/gameServices';
import { clearRaceResume, loadRaceResume, raceResumeKey, saveRaceResume, type RaceResume } from '@/persistence/raceResume';
import { reportError } from '@/monitoring/crashReporting';
import { DeviceFileStorage, migrateStorage } from '@/persistence/deviceStorage';
import { IndexedDbStorage, LocalStorageAdapter, createDefaultStorage, probeStorage, type StorageAdapter } from '@/persistence/storage';
import { capacitorFiles } from '@/platform/deviceFiles';
import { isNativeApp } from '@/platform/native';
import {
  NewerSaveError,
  type OriginalCopyInfo,
  SaveError,
  deleteSave,
  exportCareer,
  exportOriginalCopy,
  importCareer,
  isPremiumSlot,
  listOriginalCopies,
  listSaves,
  loadCareer,
  SAVE_SLOTS,
  saveCareer,
  type SaveSlotId,
  type SlotInfo,
  slotInfo,
} from '@/persistence/saveService';
import type { RewardedKind } from './adPolicy';
import { type AdRewardTicket, allowedBirthRerolls, currentWeek, hasPremium, premiumRequirement, redeemAdRewardTicket, useShopStore } from './shopStore';

/** O slot automático guarda algo que um desafio tiraria de lá, e para onde dá para guardá-lo antes. */
export interface AutosaveInUse {
  occupant: SlotInfo;
  /** O primeiro slot manual livre em que o jogador pode salvar; null: nenhum (a tela leva aos saves). */
  freeSlot: SaveSlotId | null;
}

export interface NewCareerOptions {
  /**
   * O jogador viu que o que está no slot automático sai de lá (ou já o guardou num slot,
   * `keepAutosaveInSlot`). Sem isto, `newCareer` recusa começar por cima.
   */
  replaceAutosave?: boolean;
}

/**
 * Uma carreira nova, um desafio ou o desafio semanal ia começar por cima do que está no slot
 * automático. Toda carreira nova grava no slot 'auto', onde mora a carreira que o jogador vinha
 * jogando: a cópia de segurança só guarda a gravação anterior, e o passo seguinte a tira de lá também.
 * Sem a confirmação, nada é gravado. A tela mostra o resumo (`autosaveInUse`) e oferece guardar a
 * carreira num slot antes (`keepAutosaveInSlot`). Valia só para os modos (Fase 9, achado codigo-1 da
 * revisão); por decisão do dono, vale também para a "Nova carreira" de sempre.
 */
export class AutosaveInUseError extends Error {
  readonly occupant: SlotInfo;

  constructor(occupant: SlotInfo, challenge: boolean) {
    const what = challenge ? 'O desafio' : 'A carreira nova';
    super(
      occupant.summary
        ? `${what} usa o salvamento automático, que guarda a carreira de ${occupant.summary.playerName}: ela sairia de lá. Guarde essa carreira num slot antes de começar.`
        : `${what} usa o salvamento automático, onde há um save que sairia de lá. Confirme antes de começar.`,
    );
    this.name = 'AutosaveInUseError';
    this.occupant = occupant;
  }
}

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: string; slot: SaveSlotId }
  | { kind: 'error'; message: string; problems?: string[] };

/** Desfecho da última decisão, como a tela mostra: a escolha, o que aconteceu e o que mudou. */
export interface EventOutcomeView {
  eventId: string;
  title: string;
  choiceLabel: string;
  text: string;
  /** O que de fato mudou na carreira (`describeEffects`, do motor). */
  effects: StoryEffectView[];
}

export interface GameStore {
  storage: StorageAdapter;
  career: CareerState | null;
  liveRace: RaceSimState | null;
  /**
   * Linha do tempo da corrida em andamento, para a transmissão visual. É derivada
   * das voltas que o motor já simulou; como a corrida ao vivo, não vai para o save.
   */
  raceTimeline: RaceTimeline | null;
  raceMode: RaceMode;
  /** Parada pedida pelo jogador para a próxima volta. */
  pitRequest: TyreCompound | null;
  /** Pular a parada planejada para a próxima volta. */
  skipPlannedStop: boolean;
  /** Engenheiro automático: decide paradas e protege o combustível. */
  autoEngineer: boolean;
  /** Comandos de cada volta já simulada e a estratégia da largada: é o que permite refazer a corrida depois de uma recarga. */
  raceSteps: PlayerRaceInput[];
  racePlan: StrategyPlan | null;
  /** Volta que a transmissão está mostrando (anotada pela tela). */
  raceShownLap: number;
  /** Instante exato da imagem, anotado quando a página é fechada ou escondida. */
  raceShownTime: number | null;
  /** Corrida desta etapa que foi interrompida por uma recarga da página, à espera da decisão do jogador. */
  raceResume: RaceResume | null;
  /** Depois de retomar a corrida: volta (e, se anotado, instante) em que a transmissão deve reabrir. A tela consome e limpa. */
  raceSeekLap: number | null;
  raceSeekTime: number | null;
  /** Data da última exportação da carreira para fora do navegador. */
  lastExportAt: string | null;
  saveStatus: SaveStatus;
  slots: SlotInfo[];
  /** Cópias intactas de saves de formato anterior, guardadas quando o slot foi convertido. */
  originalCopies: OriginalCopyInfo[];
  notice: string | null;
  /** Desfecho do último evento resolvido, para mostrar ao jogador. */
  lastOutcome: EventOutcomeView | null;
  /**
   * Progresso do aparelho (Fase 7): conquistas, capacete escolhido e Hall da Fama. Fica fora dos
   * saves; é lido na abertura e atualizado depois de cada passo da carreira.
   */
  progress: DeviceProgress;
  /** Conquistas desbloqueadas há pouco, para o aviso na tela (um aviso para todas; a tela limpa). */
  achievementToasts: AchievementId[];
  /** Pilotos que acabaram de entrar no Hall da Fama (nomes), para o aviso na tela. */
  hallOfFameToasts: string[];

  /** Testa o armazenamento do navegador e escolhe o que funciona (chamado uma vez, na abertura). */
  initStorage(): Promise<void>;
  refreshSlots(): Promise<void>;
  refreshOriginalCopies(): Promise<void>;
  /** Texto JSON de uma cópia de formato anterior, como o save foi gravado. */
  exportOriginalCopy(slot: SaveSlotId, version: number): Promise<string>;
  /** Anota que a carreira acabou de ser exportada. */
  markExported(): void;
  /** Nascimento da próxima carreira (semente e sorteio), guardado no aparelho até ela começar. */
  birthDraft: BirthDraft | null;
  /** Abre (ou retoma) o rascunho do nascimento: uma semente nova, no primeiro sorteio. */
  beginBirth(): BirthDraft;
  /** Passa ao sorteio seguinte, se ainda houver sorteios (`allowed` refeitos, conforme a versão do jogo). */
  rerollBirth(allowed: number): void;
  /**
   * Cria a carreira com o nascimento do rascunho e o apaga. Com algo no slot automático, pede
   * `replaceAutosave` (senão, `AutosaveInUseError`): vale para a carreira de sempre e para os modos.
   */
  newCareer(input: NewCareerInput, options?: NewCareerOptions): Promise<void>;
  /** O que o slot automático guarda (null: nada) e o primeiro slot manual livre. Para a tela avisar antes de começar. */
  autosaveInUse(): Promise<AutosaveInUse | null>;
  /**
   * Copia a carreira do slot automático para o primeiro slot manual livre, sem abri-la, e diz qual.
   * Null: nenhum slot livre (nada é gravado). Falha se o slot automático não abrir (vazio, danificado
   * sem cópia boa, de versão mais nova).
   */
  keepAutosaveInSlot(): Promise<SaveSlotId | null>;
  loadSlot(slot: SaveSlotId): Promise<void>;
  importJson(json: string): Promise<void>;
  exportJson(): string | null;
  saveToSlot(slot: SaveSlotId): Promise<void>;
  removeSlot(slot: SaveSlotId): Promise<void>;
  exitToMenu(): void;
  dismissNotice(): void;
  dismissOutcome(): void;

  setTrainingFocus(focus: TrainingFocus): void;
  /** Portas da carreira (tela Caminhos): trabalho paralelo a qualquer hora; academia, vaquinha e investidor no fechamento do ano. */
  setSideJob(job: SideJob): void;
  joinAcademy(): void;
  launchCrowdfund(): void;
  signInvestor(offerId: string): void;
  setTrainingIntensity(intensity: TrainingIntensity): void;
  invest(product: InvestmentProduct, amount: number): void;
  resolveEvent(eventId: string, choiceId: string): void;

  startWeekend(options?: { rest?: boolean }): void;
  runPractice(program: PracticeProgram): void;
  runQualifying(approach: QualifyingApproach): void;
  simulateAbsentWeekend(choices?: { program?: PracticeProgram; approach?: QualifyingApproach }): void;
  /**
   * Etapa sem o jogador no carro, para assistir: disputa treino e classificação, simula a corrida
   * inteira (com as mesmas entradas de simulateAbsentWeekend) e deixa a linha do tempo pronta para
   * a transmissão. O resultado só é gravado quando o jogador conclui a etapa.
   */
  watchAbsentWeekend(choices?: { program?: PracticeProgram; approach?: QualifyingApproach }): void;
  beginRace(plan?: StrategyPlan): void;
  setRaceMode(mode: RaceMode): void;
  requestPit(compound: TyreCompound | null): void;
  setSkipPlannedStop(skip: boolean): void;
  setAutoEngineer(auto: boolean): void;
  /**
   * Avança uma volta. `teamOrder` responde a uma ordem de equipe pendente. Com um lance decisivo
   * pendente, a volta só anda por `answerMoment`.
   */
  stepRace(teamOrder?: 'obey' | 'ignore'): void;
  /**
   * Responde ao lance decisivo pendente e avança a volta. `null` entrega a decisão ao piloto, que
   * escolhe pelo próprio estilo (é o que "simular até o fim" faz em todos os lances).
   */
  answerMoment(choice: MomentChoice | null): void;
  /** Refaz a corrida interrompida com os mesmos comandos; `toEnd` simula também o que faltava. */
  resumeRace(toEnd: boolean): void;
  noteLapShown(lap: number): void;
  noteTimeShown(time: number): void;
  clearRaceSeek(): void;
  simulateRestOfRace(): void;
  completeWeekend(): void;

  negotiateOffer(offerId: string, demand: NegotiationDemand): void;
  startNextSeason(offerId: string): void;
  retire(): void;
  /** Logo depois de parar de correr no meio do ano: começa o ano de transição no papel escolhido (vale pelo resto da temporada). */
  beginTransition(role: TransitionRole): void;

  /* Patrimônio pessoal */
  buyStock(stockId: string, shares: number): void;
  sellStock(stockId: string, shares: number): void;
  buyProperty(catalogId: string, use: Property['use']): void;
  setPropertyUse(propertyId: string, use: Property['use']): void;
  sellProperty(propertyId: string): void;
  openBusiness(catalogId: string): void;
  upgradeBusiness(businessId: string): void;
  sellBusiness(businessId: string): void;
  buyStake(teamId: string, share: number): void;
  sellStake(stakeId: string): void;
  takeLoan(amount: number, seasons: number): void;
  repayLoan(loanId: string): void;
  setLifestyle(lifestyle: Lifestyle): void;

  /* Família e sucessão */
  setKartFunding(childId: string, funding: SupportLevel): void;
  setChildSupport(childId: string, support: SupportLevel): void;
  beginHandover(): void;
  cancelHandover(): void;
  /** Escolhe quem assume a família e por qual caminho; pelas pistas, `seat` é a vaga da primeira temporada (padrão: a equipe em que já corria). */
  resolveSuccession(heirId: string, path: 'driver' | 'executive', seat?: engine.HeirSeat): void;

  /* Gestão de equipe */
  hireStaff(staffId: string): void;
  dismissStaff(role: StaffRole): void;
  setDepartment(department: 'engineers' | 'mechanics', level: number): void;
  upgradeFacility(key: FacilityKey): void;
  setDevelopment(change: { allocation?: DevValues; spend?: ResearchSpend }): void;
  setAreaShare(area: DevArea, share: number): void;
  ownerTransfer(amount: number): void;
  setLineup(driverIds: string[]): void;
  acceptTeamSponsor(sponsorId: string): void;
  dropTeamSponsor(sponsorId: string): void;
  leaveTeam(): void;
  startExecutiveSeason(plan: ExecutivePlan): void;
  foundTeam(categoryId: CategoryId, name: string, color: string): void;

  /* Tutorial */
  visit(route: string): void;
  dismissTutorial(): void;

  /* Metas, conquistas e Hall da Fama (Fase 7) */
  /** A tela do momento marcante foi mostrada. */
  seeMilestone(id: string): void;
  /** Escolhe o capacete (só os liberados pelas conquistas). */
  setHelmet(helmet: CosmeticId): void;
  dismissAchievementToasts(): void;
  dismissHallOfFameToasts(): void;

  /*
   * Loja (Fase 9). As telas usam a store da loja (`shopStore.ts`); estas ações são o lado da carreira,
   * chamado por ela depois de conferir a compra ou o anúncio.
   */
  /**
   * Revisão de lance em aberto: a corrida foi refeita até a decisão do lance e a resposta ainda não
   * veio. É o número que essa resposta leva (`PlayerRaceInput.momentRetry`). Fora do save, como a
   * corrida ao vivo; sobrevive a uma recarga pela corrida interrompida (`raceResume.pendingRetry`).
   */
  pendingMomentRetry: number | null;
  /**
   * Escolhe qual nascimento da semente vale. Com o premium de verdade, qualquer um até o último que
   * ele mostra; sem ele, só a volta a um dos gratuitos quando o rascunho ficou além deles (premium
   * estornado no meio do nascimento), para ninguém ficar preso num nascimento que não pode usar.
   */
  chooseBirthAttempt(attempt: number): void;
  /** Desconta da carreira aberta os pacotes de dinheiro que a loja estornou, e grava. */
  settleStoreRefunds(): Promise<void>;
  /** Põe na carreira aberta um pacote de dinheiro já confirmado pela loja e grava. Devolve o id da carreira que recebeu, ou null. */
  creditCashPack(purchase: { transactionId: string; packId: CashPackId }): Promise<string | null>;
  /** Entregam a recompensa de um anúncio, contra o comprovante que só a store da loja emite. Verdadeiro se entregou. */
  claimExtraSponsorOffer(ticket: AdRewardTicket): boolean;
  claimFasterRecovery(ticket: AdRewardTicket): boolean;
  grantMomentRetryToken(ticket: AdRewardTicket): boolean;
  /**
   * "Rever o lance": gasta a ficha, grava, refaz a corrida (como `resumeRace`) até a volta do último
   * lance, que deu errado, e reabre a decisão. A resposta (`answerMoment`) sai do sorteio da revisão.
   */
  retryMoment(): void;
}

const now = () => new Date().toISOString();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Espera o próximo quadro ser desenhado. O trabalho pesado que vem depois de uma jogada (a gravação
 * automática) passa a correr depois da pintura, e a tela nova aparece sem esperar por ele. Sem
 * quadros (página escondida, testes), segue logo.
 */
function afterNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || typeof document === 'undefined' || document.visibilityState === 'hidden') {
      setTimeout(resolve, 0);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    // O requestAnimationFrame roda logo antes da pintura do quadro; o setTimeout dentro dele, depois dela.
    requestAnimationFrame(() => setTimeout(finish, 0));
    // A página pode ser escondida antes do quadro (aí o requestAnimationFrame não vem): a gravação não espera por ele.
    setTimeout(finish, 250);
  });
}

/**
 * O primeiro slot manual sem nada gravado em que o jogador pode salvar: os do premium só com ele
 * (como `saveToSlot`). Só confere se há algo gravado; não abre nenhum save.
 */
async function freeManualSlot(storage: StorageAdapter): Promise<SaveSlotId | null> {
  for (const slot of SAVE_SLOTS) {
    if (slot === 'auto' || (isPremiumSlot(slot) && !hasPremium())) continue;
    if ((await storage.get(slot)) === undefined) return slot;
  }
  return null;
}

/** A lista de saves com um slot trocado (os outros ficam como estão). */
function withSlot(slots: SlotInfo[], info: SlotInfo): SlotInfo[] {
  return slots.some((s) => s.slot === info.slot) ? slots.map((s) => (s.slot === info.slot ? info : s)) : slots;
}

export const useGameStore = create<GameStore>((set, get) => {
  /** O aviso de "save de versão mais nova no slot automático" já foi mostrado nesta sessão. */
  let newerSaveWarned = false;

  /** As gravações do progresso do aparelho, em fila: uma de cada vez, na ordem em que foram pedidas. */
  let progressQueue: Promise<void> = Promise.resolve();

  /** Grava o progresso e, com a flag ligada, avisa a loja das conquistas pendentes. */
  async function persistProgress(progress: DeviceProgress): Promise<void> {
    await saveProgress(get().storage, progress);
    // Conquista que só uma carreira importada cumpriu não vai para as lojas (Fase 9.1).
    const reported = await reportToStore(storeEligibleIds(progress), progress.reported, {
      enabled: isFeatureEnabled('storeAchievements'),
      platform: storePlatform(),
      bridge: connectedGameServices(),
    });
    if (reported.length > 0) {
      const next = markReported(get().progress, reported);
      set({ progress: next });
      await saveProgress(get().storage, next);
    }
  }

  /**
   * Conquistas e Hall da Fama (Fase 7): o motor diz o que a carreira cumpre; aqui o que é novo vai
   * para o progresso do aparelho, fora dos saves. Falhar aqui nunca atrapalha o jogo.
   */
  function recordProgress(career: CareerState): void {
    progressQueue = progressQueue
      .then(async () => {
        const before = get().progress;
        const update = mergeCareerProgress(before, career, now());
        if (JSON.stringify(update.progress) === JSON.stringify(before)) return;
        set({
          progress: update.progress,
          achievementToasts: [...get().achievementToasts, ...update.unlocked],
          hallOfFameToasts: [...get().hallOfFameToasts, ...update.inducted.map((e) => e.name)],
        });
        await persistProgress(update.progress);
      })
      .catch((error: unknown) => reportError(error, { source: 'progresso do aparelho' }));
  }

  /** A carreira à espera da gravação automática: só a mais recente (uma mais nova toma o lugar). */
  let pendingAutosave: CareerState | null = null;
  /** As gravações automáticas em curso; resolve quando não sobra nenhuma à espera. */
  let autosaving: Promise<void> | null = null;

  /**
   * Salva no slot automático. Erros aparecem no indicador de save, sem interromper o jogo.
   *
   * A gravação (integridade, checksum, validação e armazenamento: centenas de milissegundos num
   * celular, com um save longo) espera a tela nova ser desenhada, para o toque responder na hora.
   * Pedidos que chegam enquanto uma gravação está em curso não se acumulam: grava-se a carreira mais
   * recente, que já contém os passos anteriores. A promessa resolve quando a carreira (ou uma mais
   * nova) estiver gravada.
   */
  function autosave(career: CareerState): Promise<void> {
    recordProgress(career);
    set({ saveStatus: { kind: 'saving' } });
    pendingAutosave = career;
    autosaving ??= runAutosaves();
    return autosaving;
  }

  async function runAutosaves(): Promise<void> {
    try {
      await afterNextPaint();
      while (pendingAutosave) {
        const career = pendingAutosave;
        pendingAutosave = null;
        await writeAutosave(career);
      }
    } finally {
      // Na mesma volta em que a fila esvaziou: um pedido que chegar depois abre uma gravação nova.
      autosaving = null;
    }
  }

  async function writeAutosave(career: CareerState): Promise<void> {
    try {
      const envelope = await saveCareer(get().storage, 'auto', career, now());
      newerSaveWarned = false;
      // A lista de saves fica em dia com o que acabou de ser gravado, sem reler nem revalidar o
      // armazenamento inteiro (os outros slots não mudaram).
      const auto: SlotInfo = { slot: 'auto', status: 'ok', savedAt: envelope.savedAt, summary: envelope.summary };
      set((state) => ({
        slots: withSlot(state.slots, auto),
        ...(pendingAutosave ? {} : { saveStatus: { kind: 'saved', at: now(), slot: 'auto' } as const }),
      }));
    } catch (error) {
      set({
        saveStatus: {
          kind: 'error',
          message: errorMessage(error),
          ...(error instanceof SaveError ? { problems: error.problems } : {}),
        },
        // O slot automático guarda um save de versão mais nova, que não é sobrescrito: o jogador
        // precisa saber por que a gravação automática parou. O aviso aparece uma vez; o indicador
        // de save continua mostrando a falha.
        ...(error instanceof NewerSaveError && !newerSaveWarned ? { notice: error.message } : {}),
      });
      if (error instanceof NewerSaveError) newerSaveWarned = true;
    }
  }

  /**
   * Aplica uma transição do motor, trata erros e opcionalmente salva. O aviso passageiro é da ação
   * anterior e sai, a não ser com `keepNotice` (passos que não são jogadas, como fechar o momento
   * marcante, que é justamente o que o aviso esperava).
   */
  function apply(transition: (career: CareerState) => CareerState, options: { save: boolean; keepNotice?: boolean }) {
    const career = get().career;
    if (!career) return;
    try {
      const next = transition(career);
      set(options.keepNotice ? { career: next } : { career: next, notice: null });
      if (options.save) void autosave(next);
      noteWeeklyFinish(career, next);
    } catch (error) {
      set({ notice: errorMessage(error) });
    }
  }

  /**
   * O desafio semanal acabou de fechar (Fase 9): a pontuação vai para as compras do aparelho e para a
   * fila do ranking da loja. Só na passagem para encerrado, nesta sessão: abrir ou importar um
   * semanal já encerrado não manda nada de novo.
   */
  function noteWeeklyFinish(before: CareerState, after: CareerState): void {
    const mode = after.gameMode;
    if (mode.kind !== 'weekly' || mode.status !== 'finished' || mode.score === null) return;
    if (before.gameMode.kind === 'weekly' && before.gameMode.status === 'finished') return;
    void useShopStore
      .getState()
      .recordWeeklyResult(mode.week, mode.score)
      .catch((error: unknown) => reportError(error, { source: 'pontuação do desafio semanal' }));
  }

  /**
   * Depois da virada para uma temporada nova (Fase 9): o anúncio entre temporadas, se a política
   * deixar (`adPolicy.ts`), e só depois de o ano novo estar gravado. `before` é a carreira de antes do
   * passo; trocar de carreira (abrir outro save) não é virada.
   */
  function afterSeasonStart(before: CareerState | null): void {
    const after = get().career;
    if (!isFeatureEnabled('ads') || !before || !after || get().notice) return;
    if (after.id !== before.id || after.season !== before.season + 1) return;
    void (autosaving ?? Promise.resolve())
      .then(() => useShopStore.getState().maybeShowInterstitial('season-start'))
      .catch((error: unknown) => reportError(error, { source: 'anúncio entre temporadas' }));
  }

  /**
   * Pacotes de dinheiro que a loja estornou e que esta carreira recebeu (Fase 9): saem do caixa
   * (`refundCashPacks`, que ignora o que esta cópia do save já devolveu). Volta a carreira acertada e
   * os ids a marcar como descontados. Nunca impede a carreira de abrir.
   */
  async function withStoreRefunds(career: CareerState): Promise<{ career: CareerState; settled: string[] }> {
    try {
      const ids = await useShopStore.getState().cashRefundsFor(career.id);
      return ids.length > 0 ? { career: engine.refundCashPacks(career, ids), settled: ids } : { career, settled: [] };
    } catch (error) {
      reportError(error, { source: 'estornos da loja' });
      return { career, settled: [] };
    }
  }

  function markRefundsSettled(settled: readonly string[]): Promise<void> {
    if (settled.length === 0) return Promise.resolve();
    return useShopStore
      .getState()
      .markRefundsSettled(settled)
      .catch((error: unknown) => reportError(error, { source: 'estornos da loja' }));
  }

  /** Entrega a recompensa de um anúncio, só contra o comprovante emitido pela store da loja (gasto aqui). */
  function claimAdReward(kind: RewardedKind, ticket: AdRewardTicket, transition: (career: CareerState) => CareerState): boolean {
    const before = get().career;
    if (!before) return false;
    if (!redeemAdRewardTicket(ticket, kind)) {
      set({ notice: 'A recompensa só é entregue depois do anúncio.' });
      return false;
    }
    apply(transition, { save: true });
    return get().career !== before && !get().notice;
  }

  /** Ação simples: chama uma função do motor com os argumentos dados e salva. */
  const action =
    <A extends unknown[]>(fn: (career: CareerState, ...args: A) => CareerState) =>
    (...args: A) =>
      apply((c) => fn(c, ...args), { save: true });

  const RACE_RESET = {
    liveRace: null,
    raceTimeline: null,
    raceMode: 'balanced' as RaceMode,
    pitRequest: null,
    skipPlannedStop: false,
    raceSteps: [] as PlayerRaceInput[],
    racePlan: null,
    raceShownLap: 0,
    raceShownTime: null,
    raceResume: null,
    raceSeekLap: null,
    raceSeekTime: null,
    pendingMomentRetry: null,
  };

  /** Guarda no navegador os comandos da corrida em andamento, para ela sobreviver a uma recarga. */
  function rememberRace(): void {
    const { career, liveRace, raceSteps, racePlan, raceMode, autoEngineer, raceShownLap, raceShownTime, pendingMomentRetry } = get();
    const key = career ? raceResumeKey(career) : null;
    // Sem volta nenhuma só há o que guardar com a revisão do lance da largada em aberto.
    if (!key || !liveRace || (raceSteps.length === 0 && pendingMomentRetry === null)) return;
    saveRaceResume({
      key,
      plan: racePlan,
      steps: raceSteps,
      mode: raceMode,
      autoEngineer,
      shownLap: Math.min(raceShownLap, raceSteps.length),
      shownTime: raceShownTime,
      totalLaps: liveRace.totalLaps,
      pendingRetry: pendingMomentRetry,
    });
  }

  /** Corrida interrompida da carreira recém-aberta, se o save está na hora da corrida. */
  /**
   * Simula a próxima volta com os comandos do jogador. `moment` é a resposta ao lance pendente
   * (`null` = o piloto decide pelo estilo); fica nos comandos gravados, para a retomada refazer a
   * mesma corrida.
   */
  function advanceLap(teamOrder: 'obey' | 'ignore' | undefined, moment: MomentChoice | null | undefined): void {
    const { career, liveRace, raceTimeline, raceMode, pitRequest, skipPlannedStop, autoEngineer, pendingMomentRetry } = get();
    if (!career || !liveRace || engine.isRaceFinished(liveRace)) return;
    // Uma ordem de equipe pendente exige resposta antes da próxima volta.
    if (liveRace.pendingTeamOrder && !teamOrder) return;
    const context = engine.buildRaceContext(career);
    // A resposta ao lance reaberto por uma revisão leva o número dela: sai do sorteio da revisão.
    const retry = moment !== undefined ? pendingMomentRetry : null;
    const input: PlayerRaceInput = {
      mode: raceMode,
      pit: pitRequest,
      skipPlannedStop,
      auto: autoEngineer,
      ...(teamOrder ? { teamOrder } : {}),
      ...(moment !== undefined ? { moment } : {}),
      ...(retry !== null ? { momentRetry: retry } : {}),
    };
    const next = engine.stepRaceLap(liveRace, context, input);
    set({
      liveRace: next,
      raceTimeline: raceTimeline && engine.appendRaceLap(raceTimeline, liveRace, next, context),
      pitRequest: null,
      skipPlannedStop: false,
      raceSteps: [...get().raceSteps, input],
      ...(retry !== null ? { pendingMomentRetry: null } : {}),
    });
    rememberRace();
  }

  function pendingResume(career: CareerState): RaceResume | null {
    return career.weekend && career.weekend.qualifying !== null ? loadRaceResume(career) : null;
  }

  return {
    storage: createDefaultStorage(),
    career: null,
    ...RACE_RESET,
    autoEngineer: false,
    saveStatus: { kind: 'idle' },
    slots: [],
    originalCopies: [],
    notice: null,
    lastOutcome: null,
    progress: emptyProgress(),
    achievementToasts: [],
    hallOfFameToasts: [],
    lastExportAt: readLastExport(),
    birthDraft: readBirthDraft(),

    beginBirth() {
      const current = get().birthDraft;
      if (current) return current;
      const draft: BirthDraft = { seed: engine.randomSeed(), attempt: 0 };
      writeBirthDraft(draft);
      set({ birthDraft: draft });
      return draft;
    },

    rerollBirth(allowed) {
      const current = get().birthDraft;
      // Os sorteios a mais dependem do premium de verdade (flag e compra), não só do que a tela pede.
      if (!current || current.attempt >= Math.min(allowed, allowedBirthRerolls(), engine.maxBirthRerolls())) return;
      const draft = { ...current, attempt: current.attempt + 1 };
      writeBirthDraft(draft);
      set({ birthDraft: draft });
    },

    chooseBirthAttempt(attempt) {
      const current = get().birthDraft;
      if (!current || !Number.isInteger(attempt) || attempt < 0 || attempt === current.attempt) return;
      const limit = hasPremium() ? allowedBirthRerolls() : current.attempt > BIRTH.FREE_REROLLS ? BIRTH.FREE_REROLLS : -1;
      if (attempt > Math.min(limit, engine.maxBirthRerolls())) return;
      const draft = { ...current, attempt };
      writeBirthDraft(draft);
      set({ birthDraft: draft });
    },

    async initStorage() {
      // No aplicativo, os saves ficam em arquivos do aparelho; no navegador, no IndexedDB.
      const storage = await probeStorage(isNativeApp() ? [() => new DeviceFileStorage(capacitorFiles())] : []);
      // Só troca se a carreira ainda não começou a ser gravada em outro lugar nesta sessão.
      if (storage.kind !== get().storage.kind) set({ storage });
      if (storage.kind === 'device') {
        // Saves que uma versão anterior do aplicativo deixou no IndexedDB ou no localStorage vêm para o aparelho.
        for (const old of [typeof indexedDB !== 'undefined' ? () => new IndexedDbStorage() : null, () => new LocalStorageAdapter()]) {
          try {
            if (old) await migrateStorage(old(), storage);
          } catch (error) {
            // A origem fica intacta e a migração é tentada de novo na próxima abertura.
            reportError(error, { source: 'migração dos saves' });
          }
        }
      }
      await get().refreshSlots();
      // O progresso do aparelho mora no mesmo armazenamento, fora dos saves.
      set({ progress: await loadProgress(storage) });
      const open = get().career;
      if (open) recordProgress(open);
      // As compras do aparelho moram no mesmo armazenamento. A loja nunca segura a abertura do jogo.
      void useShopStore.getState().init();
    },

    markExported() {
      const at = now();
      writeLastExport(at);
      set({ lastExportAt: at });
    },

    async refreshSlots() {
      // A lista mostra o que está gravado: a gravação automática em curso termina antes.
      await autosaving;
      set({ slots: await listSaves(get().storage) });
    },

    async refreshOriginalCopies() {
      set({ originalCopies: await listOriginalCopies(get().storage) });
    },

    exportOriginalCopy(slot, version) {
      return exportOriginalCopy(get().storage, slot, version);
    },

    async newCareer(input, options = {}) {
      // O desafio semanal não usa o rascunho do nascimento: a semente e o nascimento são os da semana.
      const weekly = input.mode?.kind === 'weekly' ? input.mode : null;
      const draft = get().birthDraft;
      const birthAttempt = weekly ? (input.birthAttempt ?? 0) : (draft?.attempt ?? 0);
      // O motor só confere a forma. O direito (origem, país, modos de jogo, nascimentos a mais) é conferido aqui.
      const requirement = premiumRequirement(input, birthAttempt);
      if (requirement && !hasPremium()) throw new Error(requirement);
      if (weekly && weekly.week !== currentWeek()) throw new Error('Este desafio semanal já terminou: o desta semana é outro.');
      // Toda carreira nova grava no slot automático: o que estiver lá só sai com a confirmação do jogador.
      if (!options.replaceAutosave) {
        const inUse = await get().autosaveInUse();
        if (inUse) throw new AutosaveInUseError(inUse.occupant, input.mode !== undefined && input.mode.kind !== 'career');
      }
      const seed = weekly ? engine.weeklyChallengeSeed(weekly.week) : (draft?.seed ?? engine.randomSeed());
      const career = engine.createCareer({ ...input, birthAttempt }, seed, now());
      if (!weekly) writeBirthDraft(null);
      set({ career, ...(weekly ? {} : { birthDraft: null }), ...RACE_RESET, notice: null, lastOutcome: null });
      await autosave(career);
    },

    async autosaveInUse() {
      // Uma gravação automática em curso mudaria o que o slot guarda.
      await autosaving;
      const storage = get().storage;
      const occupant = await slotInfo(storage, 'auto');
      if (occupant.status === 'empty') return null;
      return { occupant, freeSlot: await freeManualSlot(storage) };
    },

    async keepAutosaveInSlot() {
      await autosaving;
      const storage = get().storage;
      const slot = await freeManualSlot(storage);
      if (!slot) return null;
      // Pelo serviço de saves, como abrir e salvar: a carreira passa pela migração e pela validação, e
      // o slot automático fica como estava (a cópia de formato anterior dele também).
      const { career } = await loadCareer(storage, 'auto');
      await saveCareer(storage, slot, career, now());
      await get().refreshSlots();
      return slot;
    },

    async loadSlot(slot) {
      try {
        // Abrir o slot automático com uma gravação em curso leria o passo anterior.
        await autosaving;
        const loaded = await loadCareer(get().storage, slot);
        // Pacote de dinheiro estornado pela loja sai desta cópia da carreira ao abrir (Fase 9).
        const { career, settled } = await withStoreRefunds(loaded.career);
        set({
          career,
          ...RACE_RESET,
          raceResume: pendingResume(career),
          lastOutcome: null,
          saveStatus: { kind: 'idle' },
          notice: loaded.recoveredFromBackup ? 'O save principal estava danificado; a cópia de segurança foi carregada.' : null,
        });
        if (career === loaded.career) recordProgress(career);
        else void autosave(career).then(() => markRefundsSettled(settled));
      } catch (error) {
        set({ notice: errorMessage(error) });
        throw error;
      }
    },

    async importJson(json) {
      // Pacote de dinheiro estornado pela loja sai também de uma cópia exportada antes do estorno (Fase 9).
      const imported = await withStoreRefunds(importCareer(json));
      // A carreira fica marcada como importada (Fase 9.1), com a data da primeira importação: as
      // conquistas dela valem no jogo, mas não vão para as lojas (`storeEligibleIds`).
      const career: CareerState = { ...imported.career, importedAt: imported.career.importedAt ?? now() };
      const settled = imported.settled;
      set({ career, ...RACE_RESET, raceResume: pendingResume(career), lastOutcome: null, notice: 'Carreira importada com sucesso.' });
      await autosave(career);
      await markRefundsSettled(settled);
    },

    exportJson() {
      const career = get().career;
      return career ? exportCareer(career, now()) : null;
    },

    async saveToSlot(slot) {
      const career = get().career;
      if (!career) return;
      // Os espaços extras pedem o premium de verdade para gravar; carregar, exportar e apagar continuam valendo sem ele.
      if (isPremiumSlot(slot) && !hasPremium()) {
        set({ notice: 'Os espaços de save extras fazem parte do premium Dinastia.' });
        return;
      }
      set({ saveStatus: { kind: 'saving' } });
      try {
        await saveCareer(get().storage, slot, career, now());
        set({ saveStatus: { kind: 'saved', at: now(), slot } });
        await get().refreshSlots();
      } catch (error) {
        set({ saveStatus: { kind: 'error', message: errorMessage(error) } });
      }
    },

    async removeSlot(slot) {
      // Uma gravação automática em curso terminaria depois e traria o slot apagado de volta.
      await autosaving;
      await deleteSave(get().storage, slot);
      await get().refreshSlots();
    },

    exitToMenu() {
      set({ career: null, ...RACE_RESET, notice: null, lastOutcome: null, saveStatus: { kind: 'idle' } });
      void get().refreshSlots();
    },

    dismissNotice() {
      set({ notice: null });
    },

    dismissOutcome() {
      set({ lastOutcome: null });
    },

    setTrainingFocus(focus) {
      apply((c) => engine.setTrainingFocus(c, focus), { save: true });
    },

    setSideJob(job) {
      apply((c) => engine.setSideJob(c, job), { save: true });
    },

    joinAcademy() {
      apply(engine.joinAcademyDoor, { save: true });
    },

    launchCrowdfund() {
      apply(engine.launchCrowdfund, { save: true });
    },

    signInvestor(offerId) {
      apply((c) => engine.signInvestor(c, offerId), { save: true });
    },

    setTrainingIntensity(intensity) {
      apply((c) => engine.setTrainingIntensity(c, intensity), { save: true });
    },

    invest(product, amount) {
      apply((c) => engine.invest(c, { product, amount }), { save: true });
    },

    resolveEvent(eventId, choiceId) {
      const career = get().career;
      const event = career?.pendingEvents.find((e) => e.id === eventId);
      if (!career || !event) return;
      try {
        const result = engine.resolveEvent(career, eventId, choiceId);
        const lastOutcome: EventOutcomeView = {
          eventId,
          title: event.title,
          choiceLabel: result.choiceLabel,
          text: result.outcome,
          effects: engine.describeEffects(career, result.career, result.effects),
        };
        set({ career: result.career, lastOutcome, notice: null });
        void autosave(result.career);
      } catch (error) {
        set({ notice: errorMessage(error) });
      }
    },

    startWeekend(options) {
      // Um desfecho que ficou aberto não sobrevive ao fim de semana: depois da corrida, a vez é dos cartões novos.
      set({ lastOutcome: null });
      apply((c) => engine.startWeekend(c, options), { save: true });
    },

    runPractice(program) {
      apply((c) => engine.runPractice(c, program), { save: true });
    },

    runQualifying(approach) {
      apply((c) => engine.runQualifying(c, approach), { save: true });
    },

    simulateAbsentWeekend(choices) {
      apply((c) => engine.simulateAbsentWeekend(c, choices), { save: true });
    },

    watchAbsentWeekend(choices) {
      const career = get().career;
      if (!career) return;
      try {
        const prepared = engine.prepareAbsentWeekend(career, choices);
        const context = engine.buildRaceContext(prepared);
        let race = engine.createWeekendRace(prepared);
        let timeline = engine.createRaceTimeline(race, context);
        while (!engine.isRaceFinished(race)) {
          const next = engine.stepRaceLap(race, context, { mode: 'balanced', auto: true, pit: null });
          timeline = engine.appendRaceLap(timeline, race, next, context);
          race = next;
        }
        set({ career: prepared, ...RACE_RESET, liveRace: race, raceTimeline: timeline, notice: null });
        void autosave(prepared);
      } catch (error) {
        set({ notice: errorMessage(error) });
      }
    },

    beginRace(plan) {
      const career = get().career;
      if (!career) return;
      try {
        const race = engine.createWeekendRace(career, plan);
        // Uma largada nova substitui qualquer corrida interrompida desta etapa.
        clearRaceResume();
        set({
          ...RACE_RESET,
          liveRace: race,
          raceTimeline: engine.createRaceTimeline(race, engine.buildRaceContext(career)),
          racePlan: plan ?? null,
          notice: null,
        });
      } catch (error) {
        set({ notice: errorMessage(error) });
      }
    },

    setRaceMode(mode) {
      set({ raceMode: mode });
      rememberRace();
    },

    requestPit(compound) {
      set({ pitRequest: compound });
    },

    setSkipPlannedStop(skip) {
      set({ skipPlannedStop: skip });
    },

    setAutoEngineer(auto) {
      set({ autoEngineer: auto });
      rememberRace();
    },

    stepRace(teamOrder) {
      // Um lance decisivo pendente exige resposta (`answerMoment`) antes da próxima volta.
      if (get().liveRace?.pendingMoment) return;
      advanceLap(teamOrder, undefined);
    },

    answerMoment(choice) {
      if (!get().liveRace?.pendingMoment) return;
      advanceLap(undefined, choice);
    },

    resumeRace(toEnd) {
      const { career, raceResume } = get();
      if (!career || !raceResume) return;
      try {
        // O motor é determinístico: a mesma largada com os mesmos comandos devolve a mesma corrida.
        const context = engine.buildRaceContext(career);
        let race = engine.createWeekendRace(career, raceResume.plan ?? undefined);
        let timeline = engine.createRaceTimeline(race, context);
        const steps: PlayerRaceInput[] = [];
        const advance = (input: PlayerRaceInput) => {
          const next = engine.stepRaceLap(race, context, input);
          timeline = engine.appendRaceLap(timeline, race, next, context);
          race = next;
          steps.push(input);
        };
        for (const input of raceResume.steps) {
          if (engine.isRaceFinished(race)) break;
          advance(input);
        }
        // Uma revisão de lance que ficou em aberto: a ficha já foi gasta, e a resposta sai do sorteio da revisão.
        let pendingRetry = race.pendingMoment ? (raceResume.pendingRetry ?? null) : null;
        while (toEnd && !engine.isRaceFinished(race)) {
          advance({ mode: raceResume.mode, auto: true, pit: null, moment: null, ...(pendingRetry !== null ? { momentRetry: pendingRetry } : {}) });
          pendingRetry = null;
        }
        set({
          ...RACE_RESET,
          pendingMomentRetry: pendingRetry,
          liveRace: race,
          raceTimeline: timeline,
          raceMode: raceResume.mode,
          autoEngineer: raceResume.autoEngineer,
          raceSteps: steps,
          racePlan: raceResume.plan,
          raceShownLap: toEnd ? race.currentLap : raceResume.shownLap,
          raceSeekLap: toEnd ? null : raceResume.shownLap,
          raceSeekTime: toEnd ? null : raceResume.shownTime,
          notice: null,
        });
        rememberRace();
      } catch (error) {
        clearRaceResume();
        set({ raceResume: null, notice: `Não foi possível retomar a corrida interrompida (${errorMessage(error)}). Ela recomeça da largada.` });
      }
    },

    noteLapShown(lap) {
      if (lap === get().raceShownLap) return;
      // O instante anotado valia para a volta anterior.
      set({ raceShownLap: lap, raceShownTime: null });
      rememberRace();
    },

    noteTimeShown(time) {
      set({ raceShownTime: time });
      rememberRace();
    },

    clearRaceSeek() {
      if (get().raceSeekLap !== null || get().raceSeekTime !== null) set({ raceSeekLap: null, raceSeekTime: null });
    },

    simulateRestOfRace() {
      const { career, liveRace, raceMode } = get();
      if (!career || !liveRace) return;
      // Mesmas regras de simulateRemainingRace, volta a volta, para a linha do tempo acompanhar.
      const context = engine.buildRaceContext(career);
      let race = liveRace;
      let timeline = get().raceTimeline;
      const steps = [...get().raceSteps];
      // O lance reaberto por uma revisão, se houver, é o primeiro a ser resolvido: com o número dela.
      let retry = race.pendingMoment ? get().pendingMomentRetry : null;
      while (!engine.isRaceFinished(race)) {
        // Sem resposta a lance: daqui em diante o piloto decide pelo próprio estilo.
        const input: PlayerRaceInput = { mode: raceMode, auto: true, pit: null, moment: null, ...(retry !== null ? { momentRetry: retry } : {}) };
        retry = null;
        const next = engine.stepRaceLap(race, context, input);
        timeline = timeline && engine.appendRaceLap(timeline, race, next, context);
        race = next;
        steps.push(input);
      }
      set({
        liveRace: race,
        raceTimeline: timeline,
        pitRequest: null,
        skipPlannedStop: false,
        raceSteps: steps,
        raceShownLap: race.currentLap,
        pendingMomentRetry: null,
      });
      rememberRace();
    },

    completeWeekend() {
      const race = get().liveRace;
      if (!race) return;
      apply((c) => engine.completeWeekend(c, race), { save: true });
      if (!get().notice) {
        clearRaceResume();
        set({ ...RACE_RESET });
      }
    },

    negotiateOffer(offerId, demand) {
      const career = get().career;
      if (!career) return;
      try {
        const result = engine.negotiateOffer(career, offerId, demand);
        set({ career: result.career, notice: result.message });
        void autosave(result.career);
      } catch (error) {
        set({ notice: errorMessage(error) });
      }
    },

    startNextSeason(offerId) {
      const before = get().career;
      apply((c) => engine.startNextSeason(c, offerId), { save: true });
      afterSeasonStart(before);
    },

    retire() {
      apply(engine.retireFromDriving, { save: true });
    },
    beginTransition: action(engine.beginTransition),

    buyStock: action(engine.buyStock),
    sellStock: action(engine.sellStock),
    buyProperty: action(engine.buyProperty),
    setPropertyUse: action(engine.setPropertyUse),
    sellProperty: action(engine.sellProperty),
    openBusiness: action(engine.openBusiness),
    upgradeBusiness: action(engine.upgradeBusiness),
    sellBusiness: action(engine.sellBusiness),
    buyStake: action(engine.buyStake),
    sellStake: action(engine.sellStake),
    takeLoan: action(engine.takeLoan),
    repayLoan: action(engine.repayLoan),
    setLifestyle: action(engine.setLifestyle),

    setKartFunding: action(engine.setKartFunding),
    setChildSupport: action(engine.setChildSupport),
    beginHandover: action(engine.beginHandover),
    cancelHandover: action(engine.cancelHandover),
    resolveSuccession(heirId, path, seat) {
      const before = get().career;
      apply((c) => engine.resolveSuccession(c, heirId, path, seat), { save: true });
      if (!get().notice) set({ ...RACE_RESET, lastOutcome: null });
      // O herdeiro piloto começa uma temporada nova (o dirigente fica no mesmo ano: aí não há virada).
      afterSeasonStart(before);
    },

    hireStaff: action(engine.hireStaff),
    dismissStaff: action(engine.dismissStaff),
    setDepartment: action(engine.setDepartment),
    upgradeFacility: action(engine.upgradeFacility),
    setDevelopment: action(engine.setDevelopment),
    setAreaShare: action(engine.setAreaShare),
    ownerTransfer: action(engine.ownerTransfer),
    setLineup: action(engine.setLineup),
    acceptTeamSponsor: action(engine.acceptTeamSponsor),
    dropTeamSponsor: action(engine.dropTeamSponsor),
    leaveTeam: action(engine.leaveTeam),
    startExecutiveSeason(plan) {
      const before = get().career;
      apply((c) => engine.startExecutiveSeason(c, plan), { save: true });
      afterSeasonStart(before);
    },
    foundTeam(categoryId, name, color) {
      const before = get().career;
      apply((c) => engine.startExecutiveSeason(c, { kind: 'found', categoryId, name, color }), { save: true });
      afterSeasonStart(before);
    },

    visit(route) {
      const career = get().career;
      if (!career) return;
      const next = engine.visitTutorialRoute(career, route);
      if (next !== career) {
        set({ career: next });
        void autosave(next);
      }
    },
    dismissTutorial: action(engine.dismissTutorial),

    seeMilestone(id) {
      apply((c) => engine.markMilestoneSeen(c, id), { save: true, keepNotice: true });
    },
    setHelmet(helmet) {
      const next = chooseHelmet(get().progress, helmet);
      if (next === get().progress) return;
      set({ progress: next });
      progressQueue = progressQueue
        .then(() => saveProgress(get().storage, next))
        .catch((error: unknown) => reportError(error, { source: 'progresso do aparelho' }));
    },
    dismissAchievementToasts() {
      set({ achievementToasts: [] });
    },
    dismissHallOfFameToasts() {
      set({ hallOfFameToasts: [] });
    },

    async settleStoreRefunds() {
      const open = get().career;
      // Nada da loja mexe na carreira com a corrida aberta: o estorno entra na próxima consulta ou abertura.
      if (!open || get().liveRace) return;
      const { career, settled } = await withStoreRefunds(open);
      // A carreira mudou enquanto a loja respondia: a próxima consulta acerta.
      if (get().career !== open) return;
      if (career !== open) {
        set({ career });
        await autosave(career);
      }
      await markRefundsSettled(settled);
    },

    async creditCashPack(purchase) {
      const open = get().career;
      if (!open) return null;
      let next: CareerState;
      try {
        next = engine.applyCashPack(open, purchase);
      } catch (error) {
        set({ notice: errorMessage(error) });
        return null;
      }
      if (next !== open) set({ career: next, notice: null });
      await autosave(next);
      // Sem o save gravado, o crédito continua pendente no aparelho: o motor não credita duas vezes a
      // mesma transação nesta carreira, e uma cópia sem ela recebe quando for aberta.
      return get().saveStatus.kind === 'error' ? null : next.id;
    },

    claimExtraSponsorOffer(ticket) {
      return claimAdReward('sponsorOffer', ticket, engine.claimExtraSponsorOffer);
    },

    claimFasterRecovery(ticket) {
      return claimAdReward('recovery', ticket, engine.claimFasterRecovery);
    },

    grantMomentRetryToken(ticket) {
      // A ficha é ganha antes da corrida, nunca durante (nenhum anúncio com a corrida aberta).
      if (get().liveRace || get().raceResume) {
        set({ notice: 'A ficha de revisão se pede antes da corrida.' });
        return false;
      }
      return claimAdReward('momentRetry', ticket, engine.grantMomentRetryToken);
    },

    retryMoment() {
      const { career, liveRace, raceSteps, racePlan, raceMode, pendingMomentRetry } = get();
      if (!career || !liveRace || pendingMomentRetry !== null) return;
      const check = engine.momentRetryCheck(career, liveRace, raceSteps);
      if (!check.allowed) {
        set({ notice: check.reason });
        return;
      }
      try {
        // A ficha é gasta ao refazer, não ao responder: refazer e recarregar não vira um "desfazer" grátis.
        const spent = engine.spendMomentRetryToken(career);
        const context = engine.buildRaceContext(spent);
        let race = engine.createWeekendRace(spent, racePlan ?? undefined);
        let timeline = engine.createRaceTimeline(race, context);
        const steps = raceSteps.slice(0, check.keepSteps);
        for (const input of steps) {
          const next = engine.stepRaceLap(race, context, input);
          timeline = engine.appendRaceLap(timeline, race, next, context);
          race = next;
        }
        if (!race.pendingMoment) throw new Error('A corrida refeita não chegou ao lance.');
        // A volta do lance volta com os comandos que tinha (ritmo, parada); só a resposta ao lance é nova.
        const answered = raceSteps[check.keepSteps];
        set({
          career: spent,
          liveRace: race,
          raceTimeline: timeline,
          raceSteps: steps,
          raceMode: answered?.mode ?? raceMode,
          pitRequest: answered?.pit ?? null,
          skipPlannedStop: answered?.skipPlannedStop ?? false,
          raceShownLap: race.currentLap,
          raceShownTime: null,
          raceSeekLap: race.currentLap,
          raceSeekTime: null,
          pendingMomentRetry: check.retry,
          notice: null,
        });
        // Primeiro a corrida interrompida (com a revisão em aberto), depois o save com a ficha gasta.
        rememberRace();
        void autosave(spent);
      } catch (error) {
        set({ notice: errorMessage(error) });
      }
    },
  };
});
