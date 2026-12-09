/**
 * Peças da loja no kit (Fase 9): o diálogo, o teclado de PIN, a etiqueta de preço, o cartão de
 * produto, a tarja do modo de teste e o piloto desenhado. Aqui fica o que dá para conferir sem
 * abrir o navegador: as regras puras (o Tab dentro do diálogo, as teclas do PIN) e o que cada
 * componente escreve na página (desenhado como texto, sem navegador).
 *
 * O que depende da tela (foco preso, Esc, toque fora, áreas de toque, contraste) é conferido no
 * navegador, pelas telas que usam estas peças (`e2e/loja/`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ReactElement, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GUARDIAN_RULES } from '@/config/store';
import { HELMET_DESIGNS } from '@/data/cosmetics';
import { type CelebrationShopItem, type PaintedShopItem, SHOP_ITEMS, SHOP_PATTERNS, type ShopPaint } from '@/data/shop';
import * as kit from '@/ui/kit';
import {
  CelebrationPreview,
  DEFAULT_HELMET_PAINT,
  DEFAULT_LIVERY_PAINT,
  DEFAULT_SUIT_PAINT,
  Dialog,
  LiveryPreview,
  PilotFigure,
  PinPad,
  PriceTag,
  SandboxBanner,
  ShopCard,
  type ShopCardState,
  dialogTabTarget,
  helmetPaint,
  pinAfterKey,
  pinKeyFromKeyboard,
} from '@/ui/kit';

const ROOT = join(__dirname, '..');
const source = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const html = (element: ReactElement): string => renderToStaticMarkup(element);
const count = (text: string, pattern: RegExp): number => [...text.matchAll(pattern)].length;
const noop = (): void => undefined;

describe('diálogo', () => {
  it('o Tab dá a volta dentro do diálogo, para a frente e para trás', () => {
    // Três elementos focáveis: do último volta ao primeiro, e do primeiro ao último.
    expect(dialogTabTarget(0, 3, false)).toBe(1);
    expect(dialogTabTarget(2, 3, false)).toBe(0);
    expect(dialogTabTarget(0, 3, true)).toBe(2);
    expect(dialogTabTarget(1, 3, true)).toBe(0);
    // Logo depois de abrir, o foco está no próprio diálogo (-1): entra pelo começo ou pelo fim.
    expect(dialogTabTarget(-1, 3, false)).toBe(0);
    expect(dialogTabTarget(-1, 3, true)).toBe(2);
    // Um elemento só: o foco não sai dele. Nenhum: fica no diálogo.
    expect(dialogTabTarget(0, 1, false)).toBe(0);
    expect(dialogTabTarget(0, 1, true)).toBe(0);
    expect(dialogTabTarget(-1, 0, false)).toBeNull();
  });

  it('fechado, não põe nada na página', () => {
    const closed = { open: false, onClose: noop, title: 'Título', children: 'corpo' };
    expect(html(createElement(Dialog, closed))).toBe('');
  });

  it('é um modal acessível, na camada do token, sem foco automático que role a página', () => {
    const code = source('src/ui/kit/Dialog.tsx');
    expect(code).toContain('role="dialog"');
    expect(code).toContain('aria-modal="true"');
    expect(code).toContain('aria-labelledby={titleId}');
    expect(code).toContain('z-(--layer-dialog)');
    // O foco entra e volta sem rolar a página.
    expect(count(code, /focus\(\{ preventScroll: true \}\)/g)).toBe(2);
    expect(code).not.toMatch(/autoFocus|autofocus=/);
    // A entrada desliza pelo token, que é zero para quem pede menos movimento.
    expect(code).toContain('translate-y-(--enter-shift)');
    // A camada do diálogo fica acima das barras e gavetas das telas (20 a 50).
    const layer = /--layer-dialog:\s*(\d+);/.exec(source('src/ui/tokens.css'))?.[1];
    expect(Number(layer)).toBeGreaterThan(50);
  });
});

describe('teclado de PIN', () => {
  const length = GUARDIAN_RULES.PIN_LENGTH;

  it('o algarismo entra enquanto couber e o apagar tira o último', () => {
    expect(pinAfterKey('', '7', length)).toBe('7');
    expect(pinAfterKey('73', '0', length)).toBe('730');
    expect(pinAfterKey('7'.repeat(length), '1', length)).toBe('7'.repeat(length));
    expect(pinAfterKey('739', 'backspace', length)).toBe('73');
    expect(pinAfterKey('', 'backspace', length)).toBe('');
  });

  it('do teclado físico só valem os algarismos e o apagar', () => {
    for (const digit of '0123456789') expect(pinKeyFromKeyboard(digit)).toBe(digit);
    expect(pinKeyFromKeyboard('Backspace')).toBe('backspace');
    expect(pinKeyFromKeyboard('Delete')).toBe('backspace');
    for (const key of ['a', 'Enter', ' ', 'Tab', 'Escape', '12', '', 'ArrowLeft', '٣']) expect(pinKeyFromKeyboard(key)).toBeNull();
  });

  it('os dígitos nunca aparecem: viram pontos, e o leitor de tela ouve só a contagem', () => {
    const out = html(createElement(PinPad, { value: '739', onChange: noop, length, label: 'Digite o PIN' }));
    expect(count(out, /data-filled="true"/g)).toBe(3);
    expect(count(out, /data-filled="false"/g)).toBe(length - 3);
    expect(out).not.toContain('739');
    expect(out).toContain(`3 de ${length} dígitos digitados`);
    // Dez algarismos e o apagar, com nome.
    expect(count(out, /<button/g)).toBe(11);
    expect(out).toContain('aria-label="Apagar o último dígito"');
    // Sem campo de texto e sem foco automático: nada sobe o teclado do aparelho nem rola a página.
    expect(out).not.toMatch(/<input|autofocus/i);
    expect(out).not.toContain('disabled');
  });

  it('o erro e o bloqueio vêm em texto com ícone; bloqueado, as teclas ficam desativadas', () => {
    const wrong = html(createElement(PinPad, { value: '', onChange: noop, length, label: 'Digite o PIN', error: 'PIN incorreto.' }));
    expect(wrong).toMatch(/role="alert"[^>]*>.*<svg.*PIN incorreto\./s);
    expect(count(wrong, /<button[^>]* disabled/g)).toBe(0);
    const locked = html(createElement(PinPad, { value: '', onChange: noop, length, label: 'Digite o PIN', locked: 'Tente de novo em 60 segundos.' }));
    expect(locked).toMatch(/role="alert"[^>]*>.*<svg.*Tente de novo em 60 segundos\./s);
    expect(count(locked, /<button[^>]* disabled/g)).toBe(11);
  });

  it('dentro de um diálogo, pede o foco ao diálogo em vez de usar autofocus', () => {
    const out = html(createElement(PinPad, { value: '', onChange: noop, length, label: 'Digite o PIN', autoFocus: true }));
    expect(out).toContain('data-autofocus');
    expect(out).not.toMatch(/ autofocus/i);
    expect(html(createElement(PinPad, { value: '', onChange: noop, length, label: 'Digite o PIN' }))).not.toContain('data-autofocus');
  });
});

describe('etiqueta de preço', () => {
  it('mostra o texto da loja como veio, com o rótulo "Preço"', () => {
    const out = html(createElement(PriceTag, { price: 'R$ 4,90' }));
    expect(out).toContain('Preço');
    expect(out).toContain('R$ 4,90');
    expect(out).not.toContain('referência');
    // Um preço em outra moeda sai igual: quem formata é a loja.
    expect(html(createElement(PriceTag, { price: 'US$ 0.99' }))).toContain('US$ 0.99');
  });

  it('no modo de teste diz que o preço é de referência; sem resposta da loja, não inventa preço', () => {
    expect(html(createElement(PriceTag, { price: 'R$ 4,90', reference: true }))).toContain('Preço de referência do modo de teste');
    const waiting = html(createElement(PriceTag, { price: null, reference: true }));
    expect(waiting).toContain('Indisponível agora');
    expect(waiting).not.toMatch(/R\$|referência/);
  });

  it('as peças da loja não usam o formatador do dinheiro do jogo', () => {
    const code = source('src/ui/kit/Shop.tsx');
    expect(code).not.toMatch(/formatMoney|from '\.\.\/format'|@\/ui\/format|@\/domain\/money/);
    // Nem formatam número nenhum: o preço chega pronto.
    expect(code).not.toMatch(/toFixed|toLocaleString|Intl\./);
  });
});

describe('cartão de produto', () => {
  const card = (state: ShopCardState, extra: Partial<Parameters<typeof ShopCard>[0]> = {}): string =>
    html(
      createElement(ShopCard, {
        name: 'Coleção Brasa',
        kind: 'Coleção',
        includes: ['Capacete Brasa', 'Macacão Brasa', 'Pintura Brasa'],
        price: 'R$ 12,90',
        state,
        action: { label: 'Comprar', onClick: noop },
        ...extra,
      }),
    );

  it('mostra a lista fixa do que entrega e o preço à parte', () => {
    const out = card('available');
    expect(out).toContain('O que entrega');
    expect(count(out, /<li/g)).toBe(3);
    for (const line of ['Capacete Brasa', 'Macacão Brasa', 'Pintura Brasa']) expect(out).toContain(line);
    expect(out).toContain('Preço');
    expect(out).toContain('R$ 12,90');
    // À venda não leva selo nenhum.
    expect(out).not.toMatch(/Comprado|Em uso|Bloqueado/);
  });

  it('cada estado vem em palavra e ícone, não só na cor', () => {
    const words: Record<Exclude<ShopCardState, 'available'>, string> = { owned: 'Comprado', equipped: 'Em uso', blocked: 'Bloqueado' };
    for (const [state, word] of Object.entries(words) as [ShopCardState, string][]) {
      const out = card(state);
      expect(out, state).toMatch(new RegExp(`<svg[^>]*>.*?</svg>${word}`, 's'));
      for (const other of Object.values(words)) if (other !== word) expect(out, state).not.toContain(`</svg>${other}`);
    }
    expect(card('blocked')).toContain('Compras bloqueadas pelos responsáveis neste aparelho.');
  });

  it('comprado, o preço some; bloqueado, o preço continua à vista', () => {
    for (const state of ['owned', 'equipped'] as const) expect(card(state), state).not.toContain('R$');
    expect(card('blocked')).toContain('R$ 12,90');
  });

  it('as ações são botões do kit, e a desativada usa o atributo nativo', () => {
    const out = card('blocked', { action: { label: 'Comprar', onClick: noop, disabled: true }, secondaryAction: { label: 'Ver os itens', onClick: noop } });
    expect(count(out, /<button/g)).toBe(2);
    expect(out).toMatch(/<button[^>]* disabled[^>]*>Comprar/);
    expect(out).toMatch(/<button(?![^>]* disabled)[^>]*>Ver os itens/);
  });

  it('não tem contagem regressiva, preço riscado nem apelo', () => {
    const code = source('src/ui/kit/Shop.tsx').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code).not.toMatch(/line-through|<del|<s>|setInterval|setTimeout|Date\.now/);
    expect(code.toLowerCase()).not.toMatch(/oferta|última chance|só hoje|imperdível|desconto|promoção/);
  });
});

describe('tarja do modo de teste', () => {
  it('diz que nada é cobrado, com ícone', () => {
    const out = html(createElement(SandboxBanner));
    expect(out).toContain('Modo de teste: nada é cobrado');
    expect(out).toContain('<svg');
    expect(html(createElement(SandboxBanner, { detail: 'Nenhum anúncio de verdade aparece.' }))).toContain('Nenhum anúncio de verdade aparece.');
  });
});

describe('piloto e pinturas desenhados', () => {
  const painted = SHOP_ITEMS.filter((item): item is PaintedShopItem => item.kind === 'helmet' || item.kind === 'suit' || item.kind === 'livery');
  const celebrations = SHOP_ITEMS.filter((item): item is CelebrationShopItem => item.kind === 'celebration');
  const paintWith = (pattern: ShopPaint['pattern']): ShopPaint => ({ pattern, colors: { base: '#111111', accent: '#222222', detail: '#333333' } });
  /** Tudo o que o desenho usa de fora dele mesmo. */
  const external = /<image|<use|xlink:href|href=|<foreignObject|url\((?!#)/;

  it('sem item, vale o padrão do jogo, nas cores dos tokens', () => {
    const pilot = html(createElement(PilotFigure, { helmet: null, suit: null }));
    expect(pilot).toContain(`fill:${DEFAULT_HELMET_PAINT.colors.base}`);
    expect(pilot).toContain(`fill:${DEFAULT_SUIT_PAINT.colors.base}`);
    expect(pilot).toContain(`fill:${DEFAULT_SUIT_PAINT.colors.accent}`);
    for (const vehicle of ['kart', 'car'] as const) {
      expect(html(createElement(LiveryPreview, { vehicle, livery: null })), vehicle).toContain(`fill:${DEFAULT_LIVERY_PAINT.colors.base}`);
    }
    for (const paint of [DEFAULT_HELMET_PAINT, DEFAULT_SUIT_PAINT, DEFAULT_LIVERY_PAINT]) {
      for (const color of [paint.colors.base, paint.colors.accent]) expect(color).toMatch(/^var\(--color-[a-z]+-\d+\)$/);
    }
  });

  it('cada padrão da loja é desenhado no capacete, no macacão, no kart e no carro, com as cores do item', () => {
    for (const pattern of SHOP_PATTERNS) {
      const paint = paintWith(pattern);
      const drawings = {
        capacete: html(createElement(PilotFigure, { helmet: paint, suit: null })),
        macacão: html(createElement(PilotFigure, { helmet: null, suit: paint })),
        kart: html(createElement(LiveryPreview, { vehicle: 'kart', livery: paint })),
        carro: html(createElement(LiveryPreview, { vehicle: 'car', livery: paint })),
      };
      for (const [where, out] of Object.entries(drawings)) {
        for (const color of ['#111111', '#222222', '#333333']) expect(out, `${pattern} no ${where}`).toContain(`fill:${color}`);
        expect(out, `${pattern} no ${where}`).not.toMatch(external);
      }
    }
    // Padrões diferentes dão desenhos diferentes.
    const helmets = SHOP_PATTERNS.map((pattern) => html(createElement(PilotFigure, { helmet: paintWith(pattern), suit: null })).replace(/fig\w+/g, ''));
    expect(new Set(helmets).size).toBe(SHOP_PATTERNS.length);
  });

  it('todo item pintado do catálogo tem prévia, e toda comemoração também', () => {
    expect(painted.length).toBeGreaterThanOrEqual(11);
    for (const item of painted) {
      if (item.kind === 'livery') {
        for (const vehicle of ['kart', 'car'] as const) {
          const out = html(createElement(LiveryPreview, { vehicle, livery: item.design, label: item.name }));
          expect(out, item.id).toContain(`fill:${item.design.colors.accent}`);
          expect(out, item.id).toContain(`aria-label="${item.name}"`);
        }
      } else {
        const out = html(
          createElement(PilotFigure, {
            helmet: item.kind === 'helmet' ? item.design : null,
            suit: item.kind === 'suit' ? item.design : null,
            label: item.name,
          }),
        );
        expect(out, item.id).toContain(`fill:${item.design.colors.base}`);
        expect(out, item.id).toContain(`fill:${item.design.colors.accent}`);
      }
    }
    expect(celebrations.length).toBe(3);
    for (const item of celebrations) {
      const out = html(createElement(CelebrationPreview, { celebration: item.design, label: item.name }));
      expect(out, item.id).toContain(`fill:${item.design.colors.base}`);
      expect(out, item.id).not.toMatch(external);
      // A comemoração é um desenho parado, na loja e no pódio (`PodiumLook`): não há animação nenhuma.
      expect(out, item.id).not.toMatch(/<animate|animation|transition/);
    }
  });

  it('a descrição de cada comemoração diz o que a compra entrega: um desenho ao lado do piloto, no pódio', () => {
    const celebrations = SHOP_ITEMS.filter((item) => item.kind === 'celebration');
    expect(celebrations.length).toBe(3);
    for (const item of celebrations) {
      // Não existe tela de comemoração nem efeito animado: a descrição não pode prometer movimento
      // (regra 1 da loja: mostrar antes exatamente o que a compra entrega).
      expect(item.description, item.id).not.toMatch(/tela de comemoração|caindo|subindo|tremulando|anima/i);
      expect(item.description, item.id).toContain('pódio');
      expect(item.description, item.id).toContain('resultado da corrida');
    }
  });

  it('o capacete aceita os enfeites dos capacetes das conquistas; o de sempre é o padrão', () => {
    for (const design of HELMET_DESIGNS) {
      const paint = helmetPaint(design);
      if (!design.shell) {
        expect(paint, design.id).toBeNull();
        continue;
      }
      expect(paint?.pattern, design.id).toBe(design.pattern);
      const out = html(createElement(PilotFigure, { helmet: paint, suit: null }));
      expect(out, design.id).toContain(`fill:${design.shell}`);
      if (design.stripe) expect(out, design.id).toContain(`fill:${design.stripe}`);
    }
    expect(HELMET_DESIGNS.some((design) => helmetPaint(design) === null)).toBe(true);
  });

  it('com nome é uma imagem para o leitor de tela; sem nome, é enfeite', () => {
    const named = html(createElement(PilotFigure, { helmet: null, suit: null, label: 'Piloto com o visual padrão' }));
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="Piloto com o visual padrão"');
    expect(named).not.toContain('aria-hidden');
    const plain = html(createElement(PilotFigure, { helmet: null, suit: null }));
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).not.toContain('role="img"');
  });

  it('o tamanho pedido vale para o piloto (quadrado) e para a pintura (o dobro de largura)', () => {
    for (const size of [48, 160]) {
      expect(html(createElement(PilotFigure, { helmet: null, suit: null, size }))).toMatch(new RegExp(`<svg[^>]* width="${size}" height="${size}"`));
      expect(html(createElement(LiveryPreview, { vehicle: 'car', livery: null, size }))).toMatch(new RegExp(`<svg[^>]* width="${size}" height="${size / 2}"`));
    }
  });

  it('dois desenhos na mesma página não dividem recorte nem padrão', () => {
    const paint = paintWith('checker');
    const out = html(
      createElement('div', null, createElement(PilotFigure, { helmet: paint, suit: paint }), createElement(PilotFigure, { helmet: paint, suit: paint })),
    );
    const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThanOrEqual(8);
    expect(new Set(ids).size).toBe(ids.length);
    // Toda referência aponta para um id que existe, e o id serve dentro de `url(#…)`.
    for (const id of ids) expect(id).toMatch(/^[a-zA-Z][\w-]*$/);
    for (const [, ref] of out.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref);
  });
});

describe('kit e catálogo', () => {
  it('as peças novas saem pelo índice do kit', () => {
    for (const name of ['Dialog', 'PinPad', 'PriceTag', 'ShopCard', 'SandboxBanner', 'PilotFigure', 'LiveryPreview', 'CelebrationPreview']) {
      expect(kit, name).toHaveProperty(name);
    }
  });

  it('cada peça nova tem a sua seção no catálogo, com os estados', () => {
    const catalog = source('src/ui/dev/CatalogScreen.tsx');
    for (const title of [
      'Diálogo (modal)',
      'Teclado de PIN',
      'Etiqueta de preço e tarja do modo de teste',
      'Cartão de produto',
      'Piloto e pinturas desenhados',
    ]) {
      expect(catalog, title).toContain(`<Section title="${title}"`);
    }
    const demos = source('src/ui/dev/ShopKitDemos.tsx');
    for (const state of ['available', 'owned', 'equipped', 'blocked']) expect(demos, state).toMatch(new RegExp(`state=(\\{[^}]*)?["']${state}["']`));
    for (const prop of ['dismissable={false}', 'fullscreen', 'closable=', 'locked=', 'error=', 'reference', 'price={null}'])
      expect(demos, prop).toContain(prop);
  });

  it('nenhuma peça da loja importa a store nem fala com a loja de verdade', () => {
    for (const file of ['Dialog.tsx', 'PinPad.tsx', 'Shop.tsx', 'PilotFigure.tsx']) {
      const code = source(`src/ui/kit/${file}`);
      expect(code, file).not.toMatch(/@\/store|@\/platform|@\/persistence|@\/engine/);
    }
  });
});
