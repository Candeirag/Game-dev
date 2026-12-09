/**
 * A Loja dentro do jogo (Fase 9): os textos (o que cada compra entrega, a confirmação, o direito de
 * desistir, os limites do investimento), o resultado de cada resposta da loja, as abas por flag, o
 * número escolhido no lugar do número do jogo e o "pacote quieto": nenhuma tela de pressão fala da
 * loja nem leva até ela.
 *
 * O que depende do navegador (as telas desenhadas, a compra de ponta a ponta) está em `e2e/loja/`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CASH_PACKS } from '@/config/balance';
import type { FeatureFlag } from '@/config/featureFlags';
import { PREMIUM_PRODUCT_ID, PRODUCT_IDS, PRODUCTS, type ProductId } from '@/config/store';
import { CASH_PACK_INFO, PREMIUM_INFO, SHOP_COLLECTIONS, SHOP_ITEMS, shopItem } from '@/data/shop';
import { CASH_PACK_IDS } from '@/domain/schemas';
import { lockedText } from '@/ui/guardian/guardianText';
import { LockCountdown } from '@/ui/guardian/LockCountdown';
import { chosenCarNumber } from '@/ui/race/liveries';
import { withChosenNumber } from '@/ui/shop/playerLook';
import { purchaseOutcome } from '@/ui/shop/PurchaseFlow';
import { shopPath, shopRouteEnabled, shopTabs } from '@/ui/shop/shopAccess';
import * as texts from '@/ui/shop/shopTexts';

const ROOT = join(__dirname, '..');

/** Todo texto que a loja pode mostrar, com cada produto e cada resultado. */
function allShopTexts(): string[] {
  const out: string[] = [];
  const collect = (value: unknown): void => {
    if (typeof value === 'string') out.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (typeof value === 'function') {
      // As frases que recebem um número ou um valor: escritas com exemplos.
      for (const sample of [0, 1, 2, 3]) {
        try {
          collect((value as (arg: unknown) => unknown)(sample));
        } catch {
          // Funções que pedem outro tipo de argumento ficam para as chamadas abaixo.
        }
      }
    } else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  collect(texts);
  for (const id of PRODUCT_IDS) {
    out.push(
      texts.productTitle(id),
      texts.productKind(id),
      texts.refundEffect(id),
      ...texts.productDelivers(id, 'R$ 15 mil'),
      ...texts.productDelivers(id, null),
    );
  }
  for (const item of SHOP_ITEMS) out.push(texts.itemDelivers(item));
  for (const pack of CASH_PACK_IDS)
    out.push(texts.pendingCreditLine(pack, '01/02/2026 10:00'), texts.pendingCreditValue(pack, 'R$ 15 mil'), texts.pendingCreditValue(pack, null));
  out.push(texts.cashPackLine('R$ 15 mil'), texts.RESULT_TEXTS.cashCredited('R$ 15 mil'));
  return out.filter((line) => line.trim().length > 0);
}

describe('textos da loja', () => {
  const lines = allShopTexts();

  it('sem pressa, sorte nem apelo: nada de contagem, "última chance", oferta, preço riscado ou desconto', () => {
    const banned =
      /última chance|ultima chance|só hoje|apenas hoje|corra|agora ou nunca|não perca|imperdível|oferta|promoç|desconto|de graça por|tempo limitado|acaba em|termina em|restam apenas|últimas unidades|exclusiv|sorte|aleatóri|caixa surpresa/i;
    expect(lines.filter((line) => banned.test(line))).toEqual([]);
  });

  it('nunca pede para abrir mão do reembolso', () => {
    expect(lines.filter((line) => /abr(ir|e) mão|renunci|sem reembolso|não reembols|sem direito/i.test(line))).toEqual([]);
  });

  it('sem marcas: a loja é "a loja de aplicativos", sem nome de loja de verdade', () => {
    expect(lines.filter((line) => /google|apple|app store|play store|itunes/i.test(line))).toEqual([]);
  });

  it('texto sem gênero para "você"', () => {
    const gendered = /\b(bem-vind[oa]|obrigad[oa]|pront[oa] para|sozinh[oa]|preparad[oa]|convidad[oa]|sortud[oa]|campeã|o comprador|a compradora)\b/i;
    expect(lines.filter((line) => gendered.test(line))).toEqual([]);
  });

  it('a confirmação diz quem cobra e o direito de desistir em 7 dias, com o que sai do jogo', () => {
    expect(texts.PURCHASE_TERMS.store).toMatch(/loja de aplicativos/);
    expect(texts.PURCHASE_TERMS.withdraw).toMatch(/7 dias/);
    expect(texts.PURCHASE_TERMS.withdraw).toMatch(/reembolso/);
    expect(texts.refundEffect(PREMIUM_PRODUCT_ID)).toMatch(/premium deixa de valer/);
    expect(texts.refundEffect('capacete-mare')).toMatch(/item sai deste aparelho/);
    expect(texts.refundEffect('colecao-mare')).toMatch(/itens saem deste aparelho/);
    for (const pack of CASH_PACK_IDS) expect(texts.refundEffect(pack)).toMatch(/dinheiro do jogo sai da carreira/);
  });

  it('cada compra mostra a lista exata do que entrega', () => {
    expect(texts.productDelivers(PREMIUM_PRODUCT_ID, null)).toEqual([...PREMIUM_INFO.includes]);
    for (const collection of SHOP_COLLECTIONS) {
      expect(texts.productDelivers(collection.id, null)).toEqual(collection.items.map((id) => shopItem(id)?.name));
    }
    for (const item of SHOP_ITEMS) expect(texts.productDelivers(item.id, null)).toEqual([texts.itemDelivers(item)]);
    for (const pack of CASH_PACK_IDS) {
      expect(texts.productDelivers(pack, 'R$ 15 mil')).toEqual(['Dinheiro do jogo nesta carreira: R$ 15 mil']);
      expect(texts.productDelivers(pack, null)).toEqual([CASH_PACK_INFO[pack].description]);
    }
  });

  it('o dinheiro do jogo vem sempre rotulado como dinheiro do jogo', () => {
    expect(texts.cashPackLine('R$ 15 mil')).toMatch(/^Dinheiro do jogo/);
    expect(texts.RESULT_TEXTS.cashCredited('R$ 15 mil')).toMatch(/^Dinheiro do jogo/);
  });

  it('o investimento diz o que o dinheiro não faz e o limite do save, a partir da tabela', () => {
    const limits = texts.CASH_LIMITS.join(' ');
    expect(limits).toMatch(/licença/);
    expect(limits).toMatch(/reputação/);
    expect(limits).toMatch(/idade/);
    expect(limits).toMatch(/interesse das equipes/);
    expect(limits).toMatch(/[Nn]ão expira/);
    expect(limits).toMatch(/desafio/);
    expect(limits).toContain(`no máximo ${CASH_PACKS.MAX_PER_SAVE} pacotes`);
    expect(texts.cashPacksLeft(1)).toBe(`Resta 1 de ${CASH_PACKS.MAX_PER_SAVE} neste save.`);
    expect(texts.cashPacksLeft(2)).toBe(`Restam 2 de ${CASH_PACKS.MAX_PER_SAVE} neste save.`);
  });

  it('a folha da loja simulada diz que nada é cobrado, com Confirmar e Cancelar', () => {
    expect(texts.SANDBOX_SHEET_TEXTS.notice).toBe('Compra de teste: nada é cobrado.');
    expect(texts.SANDBOX_SHEET_TEXTS.confirm).toBe('Confirmar');
    expect(texts.SANDBOX_SHEET_TEXTS.cancel).toBe('Cancelar');
  });
});

describe('resultado de cada resposta da loja', () => {
  it('compra concluída: premium, item e pacote (no caixa ou guardado como crédito)', () => {
    expect(purchaseOutcome({ status: 'purchased', productId: PREMIUM_PRODUCT_ID, transactionId: 't1', applied: true }, null)).toEqual({
      title: texts.RESULT_TEXTS.purchasedTitle,
      lines: [texts.RESULT_TEXTS.premium],
      tone: 'good',
    });
    expect(purchaseOutcome({ status: 'purchased', productId: 'capacete-mare', transactionId: 't2', applied: true }, null)?.lines).toEqual([
      texts.RESULT_TEXTS.items,
    ]);
    expect(purchaseOutcome({ status: 'purchased', productId: 'investimento', transactionId: 't3', applied: true }, 'R$ 15.000')?.lines).toEqual([
      texts.RESULT_TEXTS.cashCredited('R$ 15.000'),
    ]);
    expect(purchaseOutcome({ status: 'purchased', productId: 'investimento', transactionId: 't4', applied: false }, 'R$ 15.000')?.lines).toEqual([
      texts.RESULT_TEXTS.cashPending,
    ]);
  });

  it('o crédito guardado mostra quanto vale antes de aplicar, e toda compra que pode virar crédito avisa de onde sai o valor', () => {
    // Com a carreira aberta, o valor nela; sem carreira, a regra do valor.
    for (const pack of CASH_PACK_IDS) {
      expect(texts.pendingCreditValue(pack, 'R$ 24.000.000')).toBe('Dinheiro do jogo nesta carreira: R$ 24.000.000');
      expect(texts.pendingCreditValue(pack, null)).toBe(CASH_PACK_INFO[pack].description);
      expect(texts.pendingCreditValue(pack, null)).toMatch(/categoria em que a carreira está/);
    }
    expect(texts.CREDIT_VALUE_NOTE).toMatch(/categoria da carreira em que ele entrar/);
    expect(texts.RESULT_TEXTS.cashPending).toContain(texts.CREDIT_VALUE_NOTE);
    // O pagamento em análise de um pacote vira crédito quando a loja confirmar: o aviso vem junto.
    expect(purchaseOutcome({ status: 'pending', message: 'Em análise.' }, null, 'patrocinador-da-familia')?.lines).toEqual([
      'Em análise.',
      texts.CREDIT_VALUE_NOTE,
    ]);
    expect(purchaseOutcome({ status: 'pending', message: 'Em análise.' }, null, PREMIUM_PRODUCT_ID)?.lines).toEqual(['Em análise.']);
    expect(purchaseOutcome({ status: 'pending', message: 'Em análise.' }, null, 'capacete-mare')?.lines).toEqual(['Em análise.']);
  });

  it('cancelada, pendente, falha e bloqueio têm título e frase próprios', () => {
    expect(purchaseOutcome({ status: 'cancelled' }, null)).toMatchObject({ title: texts.RESULT_TEXTS.cancelledTitle, lines: ['Nada foi cobrado.'] });
    expect(purchaseOutcome({ status: 'pending', message: 'Em análise.' }, null)).toMatchObject({ title: texts.RESULT_TEXTS.pendingTitle, tone: 'attention' });
    expect(purchaseOutcome({ status: 'failed', message: 'Recusada.' }, null)).toMatchObject({ title: texts.RESULT_TEXTS.failedTitle, lines: ['Recusada.'] });
    expect(purchaseOutcome({ status: 'blocked', reason: 'guardian-blocked', message: 'Bloqueado.' }, null)?.title).toBe(texts.RESULT_TEXTS.guardianTitle);
    expect(purchaseOutcome({ status: 'blocked', reason: 'limit', message: 'Limite.' }, null)?.title).toBe(texts.RESULT_TEXTS.blockedTitle);
  });

  it('PIN e convite não são resultado: o fluxo pede o passo seguinte', () => {
    expect(purchaseOutcome({ status: 'needs-pin' }, null)).toBeNull();
    expect(purchaseOutcome({ status: 'needs-setup' }, null)).toBeNull();
    expect(purchaseOutcome({ status: 'pin-wrong', attemptsLeft: 2 }, null)).toBeNull();
    expect(purchaseOutcome({ status: 'pin-locked', lockedUntil: null }, null)).toBeNull();
  });
});

describe('o bloqueio do PIN na compra', () => {
  it('a contagem anda sozinha, com a mesma frase dos Responsáveis', () => {
    vi.useFakeTimers();
    try {
      const until = new Date(Date.UTC(2026, 11, 9, 12, 1, 0)).toISOString();
      vi.setSystemTime(Date.UTC(2026, 11, 9, 12, 0, 0));
      const first = renderToStaticMarkup(createElement(LockCountdown, { until }));
      vi.setSystemTime(Date.UTC(2026, 11, 9, 12, 0, 30));
      const later = renderToStaticMarkup(createElement(LockCountdown, { until }));
      expect(first).toBe(lockedText(60));
      expect(later).toBe(lockedText(30));
      expect(later).not.toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a compra não tem mais uma frase própria do bloqueio (a que ficava parada)', () => {
    expect('locked' in texts.PIN_TEXTS).toBe(false);
    expect(readFileSync(join(ROOT, 'src/ui/shop/PurchaseFlow.tsx'), 'utf8')).toContain('<LockCountdown until=');
  });
});

describe('abas e rota por flag', () => {
  const flags =
    (...on: FeatureFlag[]) =>
    (flag: FeatureFlag) =>
      on.includes(flag);

  it('sem premium nem loja, a Loja não existe', () => {
    expect(shopTabs(flags())).toEqual([]);
    expect(shopRouteEnabled(flags())).toBe(false);
    // Os anúncios sozinhos não abrem a loja.
    expect(shopRouteEnabled(flags('ads'))).toBe(false);
  });

  it('Dinastia só com o premium; Visual e Investimento só com a loja', () => {
    expect(shopTabs(flags('premium')).map((tab) => tab.value)).toEqual(['dinastia']);
    expect(shopTabs(flags('shop')).map((tab) => tab.value)).toEqual(['visual', 'investimento']);
    expect(shopTabs(flags('premium', 'shop', 'ads')).map((tab) => tab.value)).toEqual(['dinastia', 'visual', 'investimento']);
  });

  it('o caminho depende de haver carreira aberta', () => {
    expect(shopPath(true)).toBe('/loja');
    expect(shopPath(false, 'visual')).toBe('/menu/loja?tab=visual');
  });
});

describe('número escolhido', () => {
  const numbers = { eu: 14, rival: 7, outro: 22 };

  it('o jogador fica com o número escolhido e quem o tinha fica com o do jogador', () => {
    expect(withChosenNumber(numbers, 'eu', 7)).toEqual({ eu: 7, rival: 14, outro: 22 });
    expect(withChosenNumber(numbers, 'eu', null)).toBe(numbers);
  });

  it('aplicar duas vezes dá o mesmo (a transmissão confere de novo os números já trocados)', () => {
    const look = { driverId: 'eu', number: 7, baseNumber: 14 };
    const once = withChosenNumber(numbers, 'eu', 7);
    for (const [driverId, number] of Object.entries(once)) expect(chosenCarNumber(driverId, number, look)).toBe(number);
  });
});

/* ---------------- O pacote fica quieto na loja ---------------- */

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/**
 * As telas de pressão: onde falta dinheiro, chega uma decisão ou a carreira aperta (Caminhos, Finanças,
 * Carreira, Painel e caixa de entrada, cartões de evento, Vida, gestão do dirigente) e o conteúdo dos
 * eventos. Nenhuma delas mostra, cita ou leva à loja.
 */
const PRESSURE = [
  'src/ui/screens/PathsScreen.tsx',
  'src/ui/screens/FinanceScreen.tsx',
  'src/ui/screens/finance',
  'src/ui/screens/CareerScreen.tsx',
  'src/ui/screens/DashboardScreen.tsx',
  'src/ui/screens/LifeScreen.tsx',
  'src/ui/screens/life',
  'src/ui/screens/FamilyScreen.tsx',
  'src/ui/screens/ManagementScreen.tsx',
  'src/ui/screens/ExecutiveScreens.tsx',
  'src/ui/screens/executive',
  'src/ui/screens/WeekendScreen.tsx',
  'src/ui/screens/SuccessionScreen.tsx',
  'src/ui/components/EventsPanel.tsx',
  'src/ui/components/GoalsPanel.tsx',
  'src/ui/kit/StoryCard.tsx',
  'src/data/events',
  'src/data/managementEvents.ts',
  'src/data/familyTexts.ts',
  'src/engine/story',
  'src/engine/career/paths.ts',
];

const SHOP_MENTION = [
  /['"`]\/(menu\/)?loja\b/,
  /\bshopPath\b|\bShopScreen\b|\bMenuShopScreen\b|PurchaseFlow|usePurchaseFlow/,
  /\bcashPack|CASH_PACK|CashPack|cash-pack/,
  /investimento-grande|patrocinador-da-familia|Patrocinador da família|Investimento grande/,
  /['"`>]\s*Loja\s*['"`<]/,
  // "loja" sozinha é comum nos eventos (a loja de motos de um patrocinador): o que não pode é a loja do jogo.
  /loja do jogo|\bLoja do\b|a Loja\b/,
  /compr(e|ar) (dinheiro|um pacote)|pacote de dinheiro/i,
];

describe('o pacote de dinheiro fica quieto na loja', () => {
  it('nenhuma tela de pressão mostra, cita ou leva à loja', () => {
    const found: string[] = [];
    for (const entry of PRESSURE) {
      const path = join(ROOT, entry);
      for (const file of statSync(path).isDirectory() ? files(path) : [path]) {
        for (const [index, line] of readFileSync(file, 'utf8').split('\n').entries()) {
          if (SHOP_MENTION.some((pattern) => pattern.test(line))) found.push(`${relative(ROOT, file)}:${index + 1}: ${line.trim()}`);
        }
      }
    }
    expect(found).toEqual([]);
  });

  it('a lista de produtos tem os três pacotes, e só a loja os vende', () => {
    const packs = (Object.keys(PRODUCTS) as ProductId[]).filter((id) => PRODUCTS[id].grant.kind === 'cash-pack');
    expect(packs).toEqual([...CASH_PACK_IDS]);
  });
});
