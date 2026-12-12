/**
 * As travas da interface da monetização (Fase 9), conferidas no código:
 *
 * a) as telas de aperto (Caminhos, Finanças, Carreira, caixa de entrada, cartões de evento, Vida,
 *    gestão) não importam a loja, não citam "/loja" nem os pacotes de dinheiro e não pedem anúncio com
 *    recompensa; o único pedaço da monetização que entra nelas é o aviso do anúncio entre temporadas;
 * b) nada da corrida (a transmissão, a cronometragem e o que elas importam da interface) chama um
 *    anúncio, e a tela do fim de semana não chama nenhum: as recompensas dela ficam entre etapas;
 * c) nenhum texto da monetização tem pressa, sorte ou apelo ("última chance", "só hoje", "oferta por
 *    tempo", caixa de recompensa, surpresa) nem pede para abrir mão do reembolso;
 * d) nenhuma recompensa depende de notificação ou de rastreamento.
 *
 * E os textos das recompensas de anúncio: o que se recebe escrito antes, com os números das tabelas.
 * O que depende do navegador (as telas, o anúncio de teste, a corrida sem anúncio) está em `e2e/loja/`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AD_REWARDS } from '@/config/balance';
import { AD_PRIVACY } from '@/config/store';
import { MOMENT_KIND_LABELS } from '@/domain/labels';
import type { MomentRecord } from '@/domain/schemas';
import { AD_BLOCK_TEXT } from '@/store/adPolicy';
import * as texts from '@/ui/rewards/rewardTexts';

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');

function files(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => {
    const child = join(path, name);
    return statSync(child).isDirectory() ? files(child) : /\.(ts|tsx)$/.test(name) ? [child] : [];
  });
}

const read = (file: string) => readFileSync(file, 'utf8');
const rel = (file: string) => relative(ROOT, file);

/** O código sem os comentários: o que conta é o que o jogo faz e mostra, não o que se explica. */
function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** Os módulos importados por um arquivo (estáticos, dinâmicos e reexportados). */
function importsOf(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(/(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const specifier = match[1] ?? match[2];
    if (specifier) found.push(specifier);
  }
  return found;
}

/** O arquivo de `src/ui` que um import aponta, ou null (pacotes, stores, motor, dados). */
function uiFileOf(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? join(SRC, specifier.slice(2)) : specifier.startsWith('.') ? resolve(dirname(from), specifier) : null;
  if (!base?.startsWith(join(SRC, 'ui'))) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Os arquivos da interface alcançados a partir destes, seguindo os imports dentro de `src/ui`. */
function uiClosure(starts: string[]): string[] {
  const seen = new Set<string>();
  const queue = [...starts];
  while (queue.length > 0) {
    const file = queue.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    for (const specifier of importsOf(read(file))) {
      const next = uiFileOf(file, specifier);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return [...seen].sort();
}

/* ---------------- a) As telas de aperto ---------------- */

/** As telas de aperto: onde falta dinheiro, chega uma decisão ou a carreira aperta. */
const TIGHT = [
  'src/ui/screens/PathsScreen.tsx',
  'src/ui/screens/FinanceScreen.tsx',
  'src/ui/screens/finance',
  'src/ui/screens/CareerScreen.tsx',
  'src/ui/components/EventsPanel.tsx',
  'src/ui/kit/StoryCard.tsx',
  'src/ui/screens/LifeScreen.tsx',
  'src/ui/screens/life',
  'src/ui/screens/ManagementScreen.tsx',
  'src/ui/screens/ExecutiveScreens.tsx',
  'src/ui/screens/executive',
];

/** O que leva à loja, aos pacotes de dinheiro ou a um anúncio com recompensa. */
const TIGHT_IMPORTS = [/\/shop\//, /ShopScreen/, /@\/data\/shop\b/, /@\/config\/store\b/, /shopStore/, /\/ads\//, /rewards\/(RewardCards|useRewardRequest)/];
const TIGHT_MENTIONS = [
  /['"`]\/(menu\/)?loja\b/,
  /\bcashPack|CASH_PACK|CashPack|cash-pack|pacote de dinheiro/i,
  /\b(watchRewarded|watchRewardedWithConsent|useRewarded|showRewarded|rewardedView)\b/,
  /\b(BetweenRoundsRewards|RecoveryReward|MomentRetryTokenCard)\b/,
];

describe('a) as telas de aperto ficam sem loja e sem anúncio com recompensa', () => {
  const tight = TIGHT.flatMap((entry) => files(join(ROOT, entry)));

  it('a lista de telas de aperto existe', () => {
    for (const entry of TIGHT) expect(existsSync(join(ROOT, entry)), entry).toBe(true);
    expect(tight.length).toBeGreaterThanOrEqual(TIGHT.length);
  });

  it('nenhuma importa a loja, os anúncios ou as recompensas', () => {
    const found = tight.flatMap((file) =>
      importsOf(read(file))
        .filter((specifier) => TIGHT_IMPORTS.some((pattern) => pattern.test(specifier)))
        .map((specifier) => `${rel(file)}: ${specifier}`),
    );
    expect(found).toEqual([]);
  });

  it('nenhuma cita "/loja", os pacotes de dinheiro ou um pedido de anúncio', () => {
    const found = tight.flatMap((file) =>
      withoutComments(read(file))
        .split('\n')
        .flatMap((line, index) => (TIGHT_MENTIONS.some((pattern) => pattern.test(line)) ? [`${rel(file)}:${index + 1}: ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it('o aviso do anúncio entre temporadas é o único pedaço da monetização nelas', () => {
    expect(importsOf(read(join(SRC, 'ui/screens/CareerScreen.tsx')))).toContain('../rewards/SeasonAdNotice');
    expect(importsOf(read(join(SRC, 'ui/screens/ExecutiveScreens.tsx')))).toContain('../rewards/SeasonAdNotice');
    const monetization = tight.flatMap((file) =>
      importsOf(read(file)).filter((specifier) => /rewards|monetization|adPolicy/.test(specifier) && specifier !== '../rewards/SeasonAdNotice'),
    );
    expect(monetization).toEqual([]);
  });

  it('o aviso do anúncio entre temporadas não pede nada: não importa loja nem anúncio', () => {
    const notice = read(join(SRC, 'ui/rewards/SeasonAdNotice.tsx'));
    expect(importsOf(notice).filter((specifier) => /\/shop\/|\/ads\/|RewardCards|useRewardRequest/.test(specifier))).toEqual([]);
    expect(withoutComments(notice)).not.toMatch(/\b(watchRewarded|showRewarded|showInterstitial|maybeShowInterstitial)\b/);
  });
});

/* ---------------- b) Nenhum anúncio com a corrida aberta ---------------- */

const AD_CALLS = /\b(showRewarded|showInterstitial|watchRewarded|watchRewardedWithConsent|maybeShowInterstitial|askAdConsent|useRewarded)\b/;

describe('b) nada da corrida chama um anúncio', () => {
  const race = uiClosure([...files(join(SRC, 'ui/race')), join(SRC, 'ui/components/RaceView.tsx')]);

  it('a transmissão, a cronometragem e tudo o que elas importam da interface', () => {
    expect(race.map(rel)).toContain('src/ui/race/MomentRetryOffer.tsx');
    expect(race.map(rel)).toContain('src/ui/rewards/rewardTexts.ts');
    expect(race.map(rel)).not.toContain('src/ui/screens/WeekendScreen.tsx');
    const found = race.filter((file) => AD_CALLS.test(withoutComments(read(file)))).map(rel);
    expect(found).toEqual([]);
    // Nem o cartão de consentimento nem as recompensas pedidas entre etapas entram na corrida.
    expect(race.map(rel).filter((file) => file.startsWith('src/ui/ads/') || /rewards\/(RewardCards|useRewardRequest)/.test(file))).toEqual([]);
  });

  it('a tela do fim de semana não chama anúncio; as recompensas dela só existem entre etapas', () => {
    expect(withoutComments(read(join(SRC, 'ui/screens/WeekendScreen.tsx')))).not.toMatch(AD_CALLS);
    // O pedido da ficha e da proposta some com o fim de semana aberto (a política também o bloqueia).
    const cards = withoutComments(read(join(SRC, 'ui/rewards/RewardCards.tsx')));
    expect(cards).toMatch(/career\.weekend !== null/);
    // A oferta de "Rever o lance" não pede anúncio: só gasta a ficha (`retryMoment`).
    const offer = withoutComments(read(join(SRC, 'ui/race/MomentRetryOffer.tsx')));
    expect(offer).toMatch(/retryMoment\(\)/);
    expect(offer).not.toMatch(AD_CALLS);
  });
});

/* ---------------- c) Sem pressa, sorte, apelo ou renúncia ao reembolso ---------------- */

/** Os arquivos com texto da monetização que o jogador lê. */
const MONETIZATION_TEXTS = [
  'src/ui/shop',
  'src/ui/ads',
  'src/ui/rewards',
  'src/ui/race/MomentRetryOffer.tsx',
  'src/ui/kit/Shop.tsx',
  'src/ui/screens/ShopScreen.tsx',
  'src/ui/screens/GuardianScreen.tsx',
  'src/ui/screens/PrivacyScreen.tsx',
  'src/ui/screens/settings',
  'src/ui/monetization.ts',
  'src/data/shop.ts',
  'src/data/legal.ts',
  'src/store/adPolicy.ts',
];

const PRESSURE_WORDS: Array<[string, RegExp]> = [
  ['última chance', /[úu]ltima chance/i],
  ['só hoje', /s[óo] hoje/i],
  ['oferta por tempo', /oferta (por|de) tempo|tempo limitado|por tempo limitado/i],
  ['surpresa', /surpresa/i],
  ['renúncia ao reembolso', /renunci|abr(ir|e|indo) m[ãa]o d[oa] (reembolso|estorno|direito)|sem direito (a|ao) (reembolso|estorno)/i],
];

/**
 * "Caixa" só como o caixa da carreira (o dinheiro: "no caixa", "do caixa") ou negada ("não tem caixas
 * de recompensa"); caixa de recompensa, caixa misteriosa e afins não existem no jogo.
 */
function lootBox(line: string): boolean {
  for (const match of line.matchAll(/\bcaixas?\b/gi)) {
    const before = line.slice(0, match.index).toLowerCase();
    if (/\b(o|no|do|ao|pelo|seu|o seu|um)\s+$/.test(before) && /^caixa\b/i.test(match[0])) continue;
    if (/(n[ãa]o tem|sem|nenhuma|nem)\s+$/.test(before)) continue;
    return true;
  }
  return false;
}

describe('c) nenhum texto da monetização tem pressa, sorte ou apelo', () => {
  const sources = MONETIZATION_TEXTS.flatMap((entry) => files(join(ROOT, entry)));

  it('sem "última chance", "só hoje", oferta por tempo, surpresa ou renúncia ao reembolso', () => {
    const found = sources.flatMap((file) =>
      withoutComments(read(file))
        .split('\n')
        .flatMap((line, index) =>
          PRESSURE_WORDS.filter(([, pattern]) => pattern.test(line)).map(([word]) => `${rel(file)}:${index + 1} (${word}): ${line.trim()}`),
        ),
    );
    expect(found).toEqual([]);
  });

  it('sem caixa de recompensa: "caixa" só como o dinheiro da carreira, ou negada', () => {
    expect(lootBox('mesmo que o caixa fique negativo')).toBe(false);
    expect(lootBox('Não tem caixas de recompensa: nada é sorteado.')).toBe(false);
    expect(lootBox('Abra a caixa misteriosa')).toBe(true);
    const found = sources.flatMap((file) =>
      withoutComments(read(file))
        .split('\n')
        .flatMap((line, index) => (lootBox(line) ? [`${rel(file)}:${index + 1}: ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it('os textos das recompensas também passam (com os valores montados)', () => {
    const moment = { kind: 'start', option: 'inside', chance: 0.465 } as const satisfies Pick<MomentRecord, 'kind' | 'option' | 'chance'>;
    const all = [
      ...Object.values(texts.MOMENT_RETRY_TOKEN_TEXT),
      ...Object.values(texts.MOMENT_RETRY_OFFER_TEXT),
      ...Object.values(texts.SPONSOR_OFFER_TEXT),
      ...Object.values(texts.RECOVERY_TEXT),
      ...Object.values(texts.REWARD_RESULT_TEXT),
      texts.SEASON_AD_NOTICE,
      texts.NOT_NOW,
      texts.momentRetryLimits(),
      texts.heldTokensLine(1),
      texts.momentRetryOfferDetail(moment, 1),
      texts.sponsorOfferLabel('Borracharia Pneu Amigo', 'R$ 10 mil', false),
      texts.sponsorOfferDetail('Padaria Pão da Vila'),
      texts.recoveryLabel(3, 2, false),
      texts.recoveryDetail(3, 2),
    ];
    for (const text of all) {
      for (const [word, pattern] of PRESSURE_WORDS) expect(pattern.test(text), `${word}: ${text}`).toBe(false);
      expect(lootBox(text), text).toBe(false);
      // Sem gênero para "você" e sem apelo.
      expect(text).not.toMatch(/\b(obrigad[oa]|sortud[oa]|aproveite|corra|imperd[íi]vel|grátis)\b/i);
    }
  });
});

/* ---------------- d) Nenhuma recompensa depende de notificação ou rastreamento ---------------- */

const PERMISSION_CALLS =
  /\b(requestNotificationPermission|notificationPermission|scheduleReminder|canNotify|requestTrackingAuthorization|trackingAuthorizationStatus|requestPermissions?)\b/;

/** O corpo de um método de objeto (`async nome(…) {` até o fecho), pela contagem de chaves. */
function methodBody(source: string, signature: string): string {
  const start = source.indexOf(signature);
  expect(start, signature).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start);
}

describe('d) nenhuma recompensa depende de notificação ou de rastreamento', () => {
  it('o caminho da recompensa na interface não importa avisos nem pede permissão', () => {
    const flow = uiClosure([...files(join(SRC, 'ui/rewards')), ...files(join(SRC, 'ui/ads')), join(SRC, 'ui/race/MomentRetryOffer.tsx')]);
    const found = flow.flatMap((file) => {
      const source = withoutComments(read(file));
      const imports = importsOf(source).filter((specifier) => /notifications|tracking/i.test(specifier));
      return [...imports.map((specifier) => `${rel(file)}: import ${specifier}`), ...(PERMISSION_CALLS.test(source) ? [`${rel(file)}: pede permissão`] : [])];
    });
    expect(found).toEqual([]);
  });

  it('a entrega na store e no motor também não', () => {
    const store = withoutComments(read(join(SRC, 'store/shopStore.ts')));
    expect(methodBody(store, 'async watchRewarded(kind)')).not.toMatch(PERMISSION_CALLS);
    expect(methodBody(store, 'async watchRewarded(kind)')).not.toMatch(/notification|tracking/i);
    const engine = withoutComments(read(join(SRC, 'engine/shop/adRewards.ts')));
    expect(engine).not.toMatch(/notification|tracking/i);
  });

  it('o pedido de rastreamento do iPhone fica desligado', () => {
    expect(AD_PRIVACY.REQUEST_TRACKING).toBe(false);
  });
});

/* ---------------- Os textos das recompensas ---------------- */

describe('os textos das recompensas de anúncio', () => {
  it('o botão diz o que se faz e o que se recebe; o premium recebe sem anúncio só o que tem resultado certo', () => {
    expect(texts.sponsorOfferLabel('Borracharia Pneu Amigo', 'R$ 10 mil', false)).toBe(
      'Assistir a um anúncio: receber a proposta de Borracharia Pneu Amigo, R$ 10 mil por temporada',
    );
    expect(texts.sponsorOfferLabel('Borracharia Pneu Amigo', 'R$ 10 mil', true)).toBe('Receber a proposta de Borracharia Pneu Amigo, R$ 10 mil por temporada');
    expect(texts.recoveryLabel(3, 2, false)).toBe('Assistir a um anúncio: voltar 1 etapa antes');
    expect(texts.recoveryLabel(4, 2, true)).toBe('Voltar 2 etapas antes');
    // A ficha de revisão é uma nova tentativa: sempre com anúncio, também no premium.
    expect(AD_REWARDS.PREMIUM_WITHOUT_AD.momentRetry).toBe(false);
    expect(texts.MOMENT_RETRY_TOKEN_TEXT.watch).toBe('Assistir a um anúncio: receber 1 ficha de revisão');
    expect(texts.NOT_NOW).toBe('Agora não');
  });

  it('os limites vêm das tabelas', () => {
    expect(texts.momentRetryLimits()).toBe(
      `Guarda ${AD_REWARDS.MOMENT_RETRY_TOKENS_MAX} ficha${AD_REWARDS.MOMENT_RETRY_TOKENS_MAX === 1 ? '' : 's'} de cada vez e revê ${AD_REWARDS.MOMENT_RETRIES_PER_RACE} lance${AD_REWARDS.MOMENT_RETRIES_PER_RACE === 1 ? '' : 's'} por corrida.`,
    );
    expect(texts.sponsorOfferLimit()).toContain(String(AD_REWARDS.SPONSOR_OFFERS_PER_SEASON));
    expect(texts.recoveryLimit()).toContain(String(AD_REWARDS.RECOVERIES_PER_SEASON));
    expect(texts.recoveryDetail(3, 2)).toBe(`A recuperação passa de 3 etapas para 2 etapas. ${texts.recoveryLimit()}`);
  });

  it('a proposta extra diz que o valor é dinheiro do jogo, que recusar vale e quem sai com as cotas cheias', () => {
    expect(texts.sponsorOfferDetail(null)).toContain('Valor em dinheiro do jogo.');
    expect(texts.sponsorOfferDetail(null)).toContain('assinar ou recusar');
    expect(texts.sponsorOfferDetail(null)).not.toContain('no lugar de');
    expect(texts.sponsorOfferDetail('Padaria Pão da Vila')).toContain('entra no lugar de Padaria Pão da Vila se você assinar');
  });

  it('"Rever o lance" mostra a chance que resolveu o lance e avisa que a ficha é gasta', () => {
    const moment = { kind: 'start', option: 'inside', chance: 0.465 } as const;
    const detail = texts.momentRetryOfferDetail(moment, 1);
    expect(detail.startsWith(`${MOMENT_KIND_LABELS.start}: "${texts.momentOptionLabel(moment)}" tinha 47% de chance e deu errado.`)).toBe(true);
    expect(texts.chancePercent(0.465)).toBe(47);
    expect(detail).toContain('com as mesmas chances de antes');
    expect(detail).toContain('Rever gasta a ficha de revisão (1 guardada agora).');
    // A opção sem texto conhecido aparece pelo id, sem quebrar.
    expect(texts.momentOptionLabel({ kind: 'start', option: 'desconhecida' })).toBe('desconhecida');
  });

  it('o resultado de cada pedido: o que chegou ou por que nada chegou', () => {
    const granted = 'Chegou.';
    expect(texts.rewardResultMessage({ status: 'granted', kind: 'recovery', withAd: true }, granted)).toBe(granted);
    expect(texts.rewardResultMessage({ status: 'dismissed' }, granted)).toBe(texts.REWARD_RESULT_TEXT.dismissed);
    expect(texts.rewardResultMessage({ status: 'no-ad' }, granted)).toBe(texts.REWARD_RESULT_TEXT.noAd);
    expect(texts.rewardResultMessage({ status: 'blocked', reason: 'no-consent' }, granted)).toBe(texts.REWARD_RESULT_TEXT.declined);
    expect(texts.rewardResultMessage({ status: 'blocked', reason: 'guardian-blocked' }, granted)).toBe(AD_BLOCK_TEXT['guardian-blocked']);
    expect(texts.rewardResultMessage({ status: 'unavailable', message: 'Agora não cabe.' }, granted)).toBe('Agora não cabe.');
    expect(texts.rewardResultMessage({ status: 'failed', message: '' }, granted)).toBe(texts.REWARD_RESULT_TEXT.failed);
    expect(texts.rewardResultMessage({ status: 'busy' }, granted)).toBeNull();
  });

  it('o aviso entre temporadas diz o que vem, sem pressa', () => {
    expect(texts.SEASON_AD_NOTICE).toBe('Antes da próxima temporada aparece um anúncio curto.');
  });
});
