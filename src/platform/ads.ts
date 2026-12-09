/**
 * Ponte de anúncios (Fase 9): o único módulo que fala com o plugin de anúncios
 * (`@capacitor-community/admob`).
 *
 * Quem decide SE um anúncio pode aparecer é a store (`src/store/adPolicy.ts`: flag, responsáveis,
 * consentimento, premium, nunca com corrida aberta). Aqui só se sabe COMO mostrar:
 * - anúncio de teste (`STORE_MODE === 'sandbox'`, o que vale hoje): uma tela do próprio jogo, que a
 *   interface registra com `connectSandboxAds`. Nenhum anúncio de verdade, nenhuma rede;
 * - plugin (`'live'` dentro do aplicativo), carregado só na hora, por `import()`;
 * - nenhum (`'live'` no navegador): o falso de navegador do plugin devolve recompensa vazia e
 *   rastreamento "autorizado", então ele nunca é carregado fora do aparelho.
 *
 * A privacidade é a mesma para todos os jogadores, seja qual for a idade (`adRequestOptions`):
 * anúncio não personalizado, tratamento de público infantil, classificação livre, sem identificador
 * de publicidade e sem pedido de rastreamento. O sinal de idade das lojas (`ageSignal.ts`) não entra
 * aqui de propósito: ele serve para proteger (compras), nunca para escolher anúncio, e os termos do
 * Google proíbem usá-lo para publicidade.
 *
 * A recompensa só existe quando o plugin diz que ela foi ganha (a promessa de mostrar o anúncio
 * resolve); fechar antes é `dismissed`, e qualquer falha é `unavailable`: sem anúncio, sem prêmio.
 *
 * Entre o pedido e a exibição passam segundos (o plugin é carregado, o consentimento consultado, o
 * anúncio baixado pela rede), e o jogo continua respondendo nesse meio-tempo. Por isso quem pede passa
 * `stillAllowed`, que a ponte confere logo antes de mostrar: se o jogador abriu o fim de semana,
 * retirou o consentimento ou a recompensa deixou de caber, o anúncio carregado é descartado sem
 * aparecer (`cancelled`). Assim nenhum anúncio cobre a abertura de uma etapa, e ninguém assiste a um
 * anúncio cuja recompensa já não pode ser entregue.
 */
import type { AdMobPlugin, MaxAdContentRating } from '@capacitor-community/admob';
import { AD_PRIVACY, type AdUnitIds, GOOGLE_TEST_AD_PUBLISHER, adUnits } from '@/config/store';
import type { NativePlatform } from './native';
import { type StoreEnvironment, storeBackend, storeEnvironment } from './storeBackend';

/** `cancelled`: carregado, mas descartado sem aparecer, porque `stillAllowed` respondeu falso. */
export type RewardedOutcome = 'earned' | 'dismissed' | 'unavailable' | 'cancelled';
export type InterstitialOutcome = 'shown' | 'unavailable' | 'cancelled';

/**
 * O anúncio ainda pode aparecer? A ponte pergunta logo antes de mostrar (depois de carregar) e, se a
 * resposta for não, descarta o anúncio. Quem pede (a store da loja) confere de novo a política e o que
 * mudou desde o toque.
 */
export type StillAllowed = () => boolean;

export interface AdsBridge {
  /** Prepara os anúncios (consentimento e inicialização). Pode ser chamado mais de uma vez. */
  prepare(): Promise<void>;
  /** Anúncio com recompensa, pedido pelo jogador. `earned` só quando a recompensa foi ganha. */
  showRewarded(stillAllowed: StillAllowed): Promise<RewardedOutcome>;
  /** Anúncio entre temporadas. */
  showInterstitial(stillAllowed: StillAllowed): Promise<InterstitialOutcome>;
}

/* ---------------- Opções de privacidade ---------------- */

/** As classificações de conteúdo do Google, pelo nome que `AD_PRIVACY.MAX_CONTENT_RATING` usa. */
const CONTENT_RATINGS = {
  G: 'General',
  PG: 'ParentalGuidance',
  T: 'Teen',
  MA: 'MatureAudience',
} as const satisfies Record<string, `${MaxAdContentRating}`>;

export interface AdRequestOptions {
  /** Vai na inicialização dos anúncios, antes de qualquer pedido. */
  initialize: { tagForChildDirectedTreatment: boolean; maxAdContentRating: `${MaxAdContentRating}` };
  /** Vai no pedido de informação de consentimento, a cada abertura. */
  consent: { tagForUnderAgeOfConsent: boolean };
  /** Vai em cada pedido de anúncio. `npa`: anúncio não personalizado. */
  request: { npa: boolean };
  /** Pedir a permissão de rastreamento do iPhone? Nunca, enquanto o jogo não rastrear. */
  requestTracking: boolean;
}

/**
 * O que o jogo pede ao serviço de anúncios. Não recebe idade nenhuma: vale igual para todo mundo.
 *
 * As duas marcações de idade vão em lugares diferentes, como o Google pede: a de público infantil na
 * inicialização e a de menor de idade só no pedido de consentimento (as duas juntas na configuração
 * dos pedidos de anúncio não são aceitas). Os dois parâmetros foram trocados pelo Google pelo
 * "tratamento por idade", que o plugin desta linha ainda não oferece (pendência em
 * `docs/fase-9/plataforma.md`).
 */
export function adRequestOptions(): AdRequestOptions {
  return {
    initialize: { tagForChildDirectedTreatment: AD_PRIVACY.CHILD_DIRECTED, maxAdContentRating: CONTENT_RATINGS[AD_PRIVACY.MAX_CONTENT_RATING] },
    consent: { tagForUnderAgeOfConsent: AD_PRIVACY.UNDER_AGE_OF_CONSENT },
    request: { npa: !AD_PRIVACY.PERSONALIZED },
    requestTracking: AD_PRIVACY.REQUEST_TRACKING,
  };
}

/* ---------------- Anúncio de teste ---------------- */

export type SandboxAdKind = 'rewarded' | 'interstitial';
/** Como o anúncio de teste terminou: `earned` (viu até a recompensa) ou `dismissed` (fechou). */
export type SandboxAdResult = 'earned' | 'dismissed';
export type SandboxAdPresenter = (kind: SandboxAdKind) => Promise<SandboxAdResult>;

let sandboxPresenter: SandboxAdPresenter | null = null;

/**
 * A interface registra aqui a tela do anúncio de teste (um componente montado na raiz do
 * aplicativo). Sem ela, não há anúncio: a ponte responde `unavailable` e nenhuma recompensa sai.
 */
export function connectSandboxAds(presenter: SandboxAdPresenter | null): void {
  sandboxPresenter = presenter;
}

/** Os anúncios de teste. `presenterOf` existe para os testes; o jogo usa a tela que a interface registrou. */
export function sandboxAds(presenterOf: () => SandboxAdPresenter | null = () => sandboxPresenter): AdsBridge {
  return {
    async prepare() {
      // Nada a preparar: o anúncio de teste é uma tela do jogo.
    },
    async showRewarded(stillAllowed) {
      const present = presenterOf();
      if (!present) return 'unavailable';
      // O anúncio de teste abre na hora, mas a conferência é a mesma do plugin: o build de teste
      // passa pelo mesmo caminho que o aparelho.
      if (!stillAllowed()) return 'cancelled';
      try {
        return (await present('rewarded')) === 'earned' ? 'earned' : 'dismissed';
      } catch {
        return 'unavailable';
      }
    },
    async showInterstitial(stillAllowed) {
      const present = presenterOf();
      if (!present) return 'unavailable';
      if (!stillAllowed()) return 'cancelled';
      try {
        await present('interstitial');
        return 'shown';
      } catch {
        return 'unavailable';
      }
    },
  };
}

/* ---------------- Plugin de anúncios ---------------- */

/** O que o jogo usa do plugin. Os testes passam um falso com estes métodos. */
export type NativeAdsApi = Pick<
  AdMobPlugin,
  | 'initialize'
  | 'requestConsentInfo'
  | 'trackingAuthorizationStatus'
  | 'requestTrackingAuthorization'
  | 'prepareRewardVideoAd'
  | 'showRewardVideoAd'
  | 'prepareInterstitial'
  | 'showInterstitial'
>;

export interface NativeAdsParts {
  plugin: NativeAdsApi;
  /** Os valores de classificação do plugin (o enum dele). */
  ratings: readonly MaxAdContentRating[];
  platform: NativePlatform;
  units: AdUnitIds;
  options: AdRequestOptions;
}

/** O código com que o plugin recusa quando o jogador fecha o anúncio antes da recompensa. */
const REWARDED_CANCELLED = 'REWARDED_AD_CANCELLED';

function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
}

/**
 * A ponte sobre o plugin. Função pura sobre o que recebe (o plugin vem por parâmetro), para os testes
 * conferirem com um plugin falso o que vai em cada chamada.
 */
export function nativeAds({ plugin, ratings, platform, units, options }: NativeAdsParts): AdsBridge {
  let prepared: Promise<boolean> | null = null;

  /** O pedido de rastreamento do iPhone: preparado, e só feito se um dia `REQUEST_TRACKING` for ligado. */
  const askTracking = async (): Promise<void> => {
    if (!options.requestTracking || platform !== 'ios') return;
    const { status } = await plugin.trackingAuthorizationStatus();
    if (status === 'notDetermined') await plugin.requestTrackingAuthorization();
  };

  /** Consentimento e inicialização, uma vez. Falso: os anúncios não podem ser pedidos agora. */
  const start = async (): Promise<boolean> => {
    const rating = ratings.find((value) => value === options.initialize.maxAdContentRating);
    // Sem a classificação máxima não há como garantir anúncio adequado à idade: melhor nenhum anúncio.
    if (rating === undefined) return false;
    // Com a marcação de menor de idade, o serviço de consentimento do Google não mostra formulário:
    // quem pergunta ao jogador é o cartão de consentimento do próprio jogo, antes de chegar aqui.
    const consent = await plugin.requestConsentInfo({ tagForUnderAgeOfConsent: options.consent.tagForUnderAgeOfConsent });
    if (!consent.canRequestAds) return false;
    await askTracking();
    await plugin.initialize({ tagForChildDirectedTreatment: options.initialize.tagForChildDirectedTreatment, maxAdContentRating: rating });
    return true;
  };

  const ready = (): Promise<boolean> => {
    if (prepared) return prepared;
    const attempt = start().catch(() => false);
    prepared = attempt;
    // Uma falha (sem rede na abertura, por exemplo) não fica guardada: a próxima chamada tenta de novo.
    void attempt.then((ok) => {
      if (!ok && prepared === attempt) prepared = null;
    });
    return attempt;
  };

  /** Bloco de anúncio de demonstração do Google? Então o pedido vai marcado como teste. */
  const request = (adId: string) => ({ adId, ...options.request, isTesting: adId.startsWith(GOOGLE_TEST_AD_PUBLISHER) });

  return {
    async prepare() {
      await ready();
    },

    async showRewarded(stillAllowed) {
      if (!(await ready())) return 'unavailable';
      // O consentimento e a inicialização podem ter levado segundos: nem baixa o anúncio se não cabe mais.
      if (!stillAllowed()) return 'cancelled';
      try {
        await plugin.prepareRewardVideoAd(request(units.rewarded));
      } catch {
        return 'unavailable';
      }
      // O download leva tempo e o jogo continua respondendo: confere de novo logo antes de mostrar. O
      // anúncio carregado e não mostrado fica para trás (o próximo pedido carrega outro).
      if (!stillAllowed()) return 'cancelled';
      try {
        // A promessa só resolve com a recompensa ganha; é o único lugar em que ela é concedida.
        await plugin.showRewardVideoAd({ adId: units.rewarded });
        return 'earned';
      } catch (error) {
        return errorCode(error) === REWARDED_CANCELLED ? 'dismissed' : 'unavailable';
      }
    },

    async showInterstitial(stillAllowed) {
      if (!(await ready())) return 'unavailable';
      if (!stillAllowed()) return 'cancelled';
      try {
        await plugin.prepareInterstitial(request(units.interstitial));
      } catch {
        return 'unavailable';
      }
      // Entre temporadas e nunca com o fim de semana aberto: abrir a etapa durante o download descarta o anúncio.
      if (!stillAllowed()) return 'cancelled';
      try {
        await plugin.showInterstitial({ adId: units.interstitial });
        return 'shown';
      } catch {
        return 'unavailable';
      }
    },
  };
}

/** Sem serviço de anúncios (modo de verdade no navegador): nenhum anúncio, nenhuma recompensa. */
export function unavailableAds(): AdsBridge {
  return {
    prepare: async () => {},
    showRewarded: async () => 'unavailable',
    showInterstitial: async () => 'unavailable',
  };
}

export type NativeAdsLoader = (platform: NativePlatform) => Promise<AdsBridge>;

let loadedNative: Promise<AdsBridge> | null = null;

/** Carrega o plugin na primeira vez em que ele é necessário (não entra no pacote inicial do jogo). */
const loadNativeAds: NativeAdsLoader = (platform) => {
  loadedNative ??= import('@capacitor-community/admob').then(({ AdMob, MaxAdContentRating: ratings }) =>
    nativeAds({ plugin: AdMob, ratings: Object.values(ratings), platform, units: adUnits(platform), options: adRequestOptions() }),
  );
  return loadedNative;
};

/** A ponte do plugin, carregada sob demanda. Se o plugin não carregar, não há anúncio. */
function lazyNativeAds(platform: NativePlatform, load: NativeAdsLoader): AdsBridge {
  const fallback = unavailableAds();
  const bridge = (): Promise<AdsBridge> => load(platform).catch(() => fallback);
  return {
    prepare: async () => (await bridge()).prepare(),
    showRewarded: async (stillAllowed) => (await bridge()).showRewarded(stillAllowed),
    showInterstitial: async (stillAllowed) => (await bridge()).showInterstitial(stillAllowed),
  };
}

/** A ponte de anúncios que vale agora. `env` e `load` existem para os testes. */
export function adsBridge(env: StoreEnvironment = storeEnvironment(), load: NativeAdsLoader = loadNativeAds): AdsBridge {
  const backend = storeBackend(env);
  if (backend === 'sandbox') return sandboxAds();
  if (backend === 'native' && env.platform !== null) return lazyNativeAds(env.platform, load);
  return unavailableAds();
}
