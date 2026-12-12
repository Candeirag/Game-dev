/**
 * Ajustes da monetização (Fase 9): os textos de "Privacidade e anúncios" (`src/data/legal.ts`), os
 * textos e contas da tela Responsáveis e do diálogo do PIN, o anúncio de teste e o cartão de
 * consentimento. Aqui fica o que dá para conferir sem navegador: funções puras, o que as telas
 * escrevem (desenhadas como texto) e travas no código-fonte. O comportamento na tela (PIN, bloqueio,
 * consentimento recusado, anúncio de teste, estorno simulado) é conferido em `e2e/loja/`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AD_POLICY, GUARDIAN_RULES, PLACEHOLDER, SUPPORT } from '@/config/store';
import { AD_CONSENT_TEXT, AD_REPORT_TEXT, DELETE_STEPS, DEVICE_DATA, NOT_COLLECTED, PRIVACY_SUMMARY, TERMS_SUMMARY, dataLeaving } from '@/data/legal';
import { defaultGuardian } from '@/persistence/guardian';
import type { AdContext } from '@/store/adPolicy';
import { interstitialWaitsForConsent } from '@/ui/ads/consent';
import { testAdCountdown, testAdResult, testAdSeconds } from '@/ui/ads/testAd';
import { lockedText, purchaseGateText, secondsUntil, waitText, wrongPinText } from '@/ui/guardian/guardianText';
import { monetizationUi } from '@/ui/monetization';
import { GuardianScreen } from '@/ui/screens/GuardianScreen';
import { PrivacyScreen } from '@/ui/screens/PrivacyScreen';
import { restoreText, storeSettingsRoutes } from '@/ui/screens/settings/StoreSettings';
import { supportAgeRating, supportContactLines, supportReportChannel, supportValue } from '@/ui/support';

const ROOT = join(__dirname, '..');
const source = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const withoutComments = (code: string): string => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

/** Todo texto que `src/data/legal.ts` mostra ao jogador. */
function legalTexts(): string[] {
  return [
    ...DEVICE_DATA.flatMap((item) => [item.title, item.detail]),
    NOT_COLLECTED,
    ...dataLeaving({ ranking: true }).flatMap((item) => [item.title, item.detail]),
    ...dataLeaving({ ranking: false }).flatMap((item) => [item.title, item.detail]),
    ...DELETE_STEPS,
    ...Object.values(AD_CONSENT_TEXT),
    ...Object.values(AD_REPORT_TEXT).map((value) => (typeof value === 'function' ? value('contato@exemplo') : value)),
    ...[...PRIVACY_SUMMARY, ...TERMS_SUMMARY].flatMap((section) => [section.title, ...section.paragraphs, ...(section.items ?? [])]),
    supportReportChannel(),
    ...supportContactLines().map((line) => line.label),
  ];
}

describe('textos de privacidade e termos dentro do jogo', () => {
  it('não têm gênero para "você" nem para quem joga', () => {
    const gendered = /\b(o jogador|a jogadora|os jogadores|sozinh[oa]|obrigad[oa]|bem-vind[oa]|cansad[oa]|campeão|campeã|o usuário|a usuária)\b/i;
    for (const text of legalTexts()) expect(text, text).not.toMatch(gendered);
  });

  it('não citam marca de loja, de empresa ou de serviço de anúncios', () => {
    const brands = /google|apple|app store|play store|admob|iphone|android|facebook|meta\b/i;
    for (const text of legalTexts()) expect(text, text).not.toMatch(brands);
  });

  it('não fazem apelo nem prometem sorte', () => {
    const appeal = /surpresa|\bsorte\b|última chance|só hoje|imperdível|oferta/i;
    for (const text of legalTexts()) expect(text, text).not.toMatch(appeal);
  });

  it('o resumo dos termos diz o que as regras da fase garantem', () => {
    const terms = TERMS_SUMMARY.flatMap((section) => section.paragraphs).join(' ');
    expect(terms).toContain('7 dias');
    expect(terms).toContain('Não expira');
    expect(terms).toContain('no máximo 3 pacotes');
    expect(terms).toContain('nada pago é sorteado');
    expect(terms).toContain('Só pela loja de aplicativos');
    // Nenhum texto pede renúncia ao reembolso.
    expect(legalTexts().join(' ')).not.toMatch(/renunci|abre mão|sem direito a reembolso/i);
  });

  it('o resumo da privacidade diz onde ficam os dados e como recusar os anúncios', () => {
    const privacy = PRIVACY_SUMMARY.flatMap((section) => [...section.paragraphs, ...(section.items ?? [])]).join(' ');
    expect(privacy).toContain('ficam guardados só neste aparelho');
    expect(privacy).toContain('Um toque basta');
    expect(privacy).toContain('PIN');
    expect(
      dataLeaving({ ranking: false })
        .map((item) => item.detail)
        .join(' '),
    ).toContain('não personalizados');
  });

  it('o consentimento não promete prêmio e diz o que muda sem ele', () => {
    expect(AD_CONSENT_TEXT.noPrize).toContain('Aceitar não dá prêmio');
    expect(AD_CONSENT_TEXT.without).toContain('Nada que é pago depende disso');
    expect(AD_CONSENT_TEXT.change).toContain('Ajustes > Privacidade e anúncios');
    // A recompensa encurta a volta de uma lesão que já aconteceu: "antes de uma lesão" daria a
    // entender que o anúncio previne lesões. O termo é o dos termos de uso e do botão da recompensa.
    expect(AD_CONSENT_TEXT.without).not.toContain('antes de uma lesão');
    expect(AD_CONSENT_TEXT.without).toContain('recuperar mais rápido de uma lesão');
  });

  it('o que sai do aparelho diz quando a loja é consultada: na abertura e em toda volta ao jogo, com ou sem compra', () => {
    // A store da loja pergunta os preços na abertura (`refreshProducts`) e, na abertura e a cada volta
    // ao jogo, as compras concluídas e estornadas (`syncRefunds`), para todo aparelho: o texto não
    // pode dizer que isso só acontece com quem já comprou.
    const purchases = dataLeaving({ ranking: false }).find((item) => item.title === 'Compras')?.detail ?? '';
    expect(purchases).toContain('Ao abrir o jogo, ele pergunta à loja os preços');
    expect(purchases).toContain('toda vez que você volta para ele');
    expect(purchases).toContain('concluída ou estornada');
    expect(purchases).toContain('mesmo que nada tenha sido comprado');
    expect(purchases).not.toMatch(/se você já comprou/);
  });

  it('os contatos vêm de SUPPORT (pela interface) e mostram a marca [PREENCHER] enquanto o dono não preencher', () => {
    expect(supportValue(null)).toBe(PLACEHOLDER);
    expect(supportValue(PLACEHOLDER)).toBe(PLACEHOLDER);
    expect(supportValue('contato@exemplo.invalid')).toBe('contato@exemplo.invalid');
    const pending = supportContactLines(SUPPORT);
    expect(pending.map((line) => line.value)).toEqual(Array(pending.length).fill(PLACEHOLDER));
    const filled = supportContactLines({ ...SUPPORT, email: 'contato@exemplo.invalid' });
    expect(filled[0]?.value).toBe('contato@exemplo.invalid');
    expect(supportReportChannel({ ...SUPPORT, email: 'contato@exemplo.invalid' })).toContain('contato@exemplo.invalid');
  });

  it('a classificação indicativa só aparece quando existe', () => {
    expect(supportAgeRating({ ...SUPPORT, ageRating: null })).toBeNull();
    expect(supportAgeRating({ ...SUPPORT, ageRating: PLACEHOLDER })).toBeNull();
    expect(supportAgeRating({ ...SUPPORT, ageRating: '12 anos' })).toBe('Classificação indicativa: 12 anos.');
  });

  it('o ranking só é contado como ligado quando está ligado', () => {
    const off = dataLeaving({ ranking: false }).find((item) => item.title.startsWith('Ranking'));
    const on = dataLeaving({ ranking: true }).find((item) => item.title.startsWith('Ranking'));
    expect(off?.detail).toContain('ainda estão desligados');
    expect(on?.detail).not.toContain('desligados');
  });
});

describe('textos da tela Responsáveis', () => {
  it('conta os segundos que faltam, para cima, e nunca negativo', () => {
    const now = Date.parse('2026-12-09T12:00:00.000Z');
    expect(secondsUntil('2026-12-09T12:00:30.200Z', now)).toBe(31);
    expect(secondsUntil('2026-12-09T11:59:00.000Z', now)).toBe(0);
    expect(secondsUntil(null, now)).toBe(0);
    expect(secondsUntil('data estragada', now)).toBe(0);
  });

  it('escreve a espera em palavras, com o plural certo', () => {
    expect(waitText(1)).toBe('1 segundo');
    expect(waitText(45)).toBe('45 segundos');
    expect(waitText(60)).toBe('1 minuto');
    expect(waitText(65)).toBe('1 minuto e 5 segundos');
    expect(waitText(GUARDIAN_RULES.RESET_WAIT_HOURS * 3600)).toBe(`${GUARDIAN_RULES.RESET_WAIT_HOURS} horas`);
    expect(waitText(3600 + 20 * 60 + 5)).toBe('1 hora e 20 minutos');
  });

  it('o PIN errado diz quantas tentativas restam; o bloqueio, quanto falta', () => {
    expect(wrongPinText(4)).toBe('PIN errado. Restam 4 tentativas antes do bloqueio.');
    expect(wrongPinText(1)).toBe('PIN errado. Resta 1 tentativa antes do bloqueio.');
    expect(lockedText(45)).toBe('Tentativas erradas demais. O PIN volta a ser aceito em 45 segundos.');
    for (const seconds of GUARDIAN_RULES.LOCK_STEPS_SECONDS) expect(lockedText(seconds)).toContain(waitText(seconds));
    expect(lockedText(5 * 60)).toBe('Tentativas erradas demais. O PIN volta a ser aceito em 5 minutos.');
    expect(lockedText(3600)).toBe('Tentativas erradas demais. O PIN volta a ser aceito em 1 hora.');
    expect(lockedText(0)).toContain('já pode ser digitado');
  });

  it('cada situação das compras tem a sua frase', () => {
    const texts = (['free', 'needs-pin', 'needs-setup', 'blocked'] as const).map(purchaseGateText);
    expect(new Set(texts).size).toBe(4);
    expect(purchaseGateText('needs-setup')).toContain('criar o PIN');
  });

  it('a tela diz para que serve e que o PIN é barreira, não cofre', () => {
    const page = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(GuardianScreen)));
    expect(page).toContain('controla as compras e os anúncios deste aparelho');
    expect(page).toContain('Toda mudança nesta tela pede esse PIN');
    expect(page).toContain('barreira para o dia a dia, não um cofre');
    expect(page).toContain('Criar PIN');
    expect(page).toContain('A loja não informou');
  });
});

describe('Privacidade e anúncios', () => {
  it('a tela mostra o que fica no aparelho, o que sai e como apagar', () => {
    const page = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PrivacyScreen)));
    expect(page).toContain('O que fica no aparelho');
    expect(page).toContain('O que sai do aparelho');
    expect(page).toContain('Como apagar os dados');
    // A primeira linha não contradiz o resto: as compras e o anúncio aceito saem do aparelho.
    expect(page).not.toMatch(/Tudo fica/);
    expect(page).toContain('O jogo não tem conta: o que fica e o que sai do aparelho');
    expect(page).toContain('Política e termos');
    expect(page).toContain('Contato e denúncia');
  });

  it('as abas de documentos e de contato trazem os resumos e o canal de denúncia', () => {
    const docs = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/privacidade?tab=documentos'] }, createElement(PrivacyScreen)));
    expect(docs).toContain('Privacidade em uma página');
    expect(docs).toContain('Termos em uma página');
    const contact = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/privacidade?tab=contato'] }, createElement(PrivacyScreen)));
    expect(contact).toContain('Canal de denúncia');
    expect(contact).toContain(PLACEHOLDER);
  });

  it('"Denunciar anúncio" mora em Privacidade e anúncios, e os textos dizem onde (o anúncio de verdade não tem botão do jogo)', () => {
    // O resumo dos termos (aba Política e termos) e o canal de denúncia (aba Contato e denúncia).
    const code = withoutComments(source('src/ui/screens/PrivacyScreen.tsx'));
    expect(code).toContain("report('interstitial')");
    expect(code).toContain("report('rewarded')");
    expect(code).toContain('AD_REPORT_TEXT.done(');
    // O canal de denúncia e o resumo da política apontam para o lugar que existe em todo build.
    expect(supportReportChannel()).toContain(`"${AD_REPORT_TEXT.title}", ${AD_REPORT_TEXT.where}`);
    const ads = TERMS_SUMMARY.find((section) => section.id === 'anuncios');
    expect(ads?.paragraphs.join(' ')).toContain(`"${AD_REPORT_TEXT.title}", ${AD_REPORT_TEXT.where}`);
    for (const text of [supportReportChannel(), ...[...PRIVACY_SUMMARY, ...TERMS_SUMMARY].flatMap((section) => section.paragraphs)]) {
      expect(text).not.toMatch(/botão "Denunciar anúncio"|na tela do anúncio/);
    }
  });

  it('nenhum endereço da internet vira link (o jogo não abre nada de fora)', () => {
    for (const file of ['src/ui/screens/PrivacyScreen.tsx', 'src/data/legal.ts', 'src/ui/support.ts']) expect(source(file)).not.toMatch(/href=|https?:\/\//);
  });
});

describe('anúncio de teste', () => {
  it('dura o que AD_POLICY manda', () => {
    expect(testAdSeconds('rewarded')).toBe(AD_POLICY.TEST_REWARDED_SECONDS);
    expect(testAdSeconds('interstitial')).toBe(AD_POLICY.TEST_INTERSTITIAL_SECONDS);
  });

  it('a contagem anda de segundo em segundo e termina no tempo certo', () => {
    const total = AD_POLICY.TEST_REWARDED_SECONDS;
    expect(testAdCountdown('rewarded', 0)).toEqual({ total, elapsed: 0, left: total, done: false });
    expect(testAdCountdown('rewarded', 1999).elapsed).toBe(1);
    expect(testAdCountdown('rewarded', total * 1000 - 1).done).toBe(false);
    expect(testAdCountdown('rewarded', total * 1000).done).toBe(true);
    expect(testAdCountdown('rewarded', total * 1000 + 60_000)).toEqual({ total, elapsed: total, left: 0, done: true });
    expect(testAdCountdown('rewarded', -500).elapsed).toBe(0);
  });

  it('fechar antes do fim não entrega a recompensa; depois do fim, entrega', () => {
    expect(testAdResult('rewarded', false)).toBe('dismissed');
    expect(testAdResult('rewarded', true)).toBe('earned');
    expect(testAdResult('interstitial', true)).toBe('dismissed');
  });

  it('é marcado, tem fechar sempre ativo e "Denunciar anúncio", e não toca som', () => {
    const code = withoutComments(source('src/ui/ads/TestAdDialog.tsx'));
    expect(code).toContain('title="Anúncio"');
    expect(code).toContain('kicker="Anúncio de teste"');
    expect(code).toContain('Denunciar anúncio');
    expect(code).toContain('fullscreen');
    // O botão de fechar nunca fica desativado (o diálogo só o desativa com `closable={false}`).
    expect(code).not.toContain('closable');
    expect(code).not.toMatch(/feedback\(|playSound|AudioContext|vibrate/);
  });

  it('aceitar e recusar os anúncios têm o mesmo peso no cartão', () => {
    const code = withoutComments(source('src/ui/ads/AdConsentDialog.tsx'));
    const buttons = [...code.matchAll(/<Button([^\n]*?)>(Aceitar anúncios|Recusar anúncios)<\/Button>/g)];
    expect(buttons.map((match) => match[2])).toEqual(['Aceitar anúncios', 'Recusar anúncios']);
    // Nenhum dos dois tem variante própria: os dois são o botão padrão do kit.
    for (const match of buttons) expect(match[1]).not.toContain('variant');
  });
});

describe('o cartão de consentimento na virada de temporada', () => {
  const base: AdContext = {
    adsEnabled: true,
    guardian: defaultGuardian(),
    premium: false,
    career: { id: 'carreira', season: 3, weekendOpen: false, succession: false, pendingMilestone: false, mode: 'career' },
    liveRace: false,
    raceResume: false,
    lastInterstitial: null,
  };

  it('aparece quando só falta a resposta para o anúncio entre temporadas', () => {
    expect(interstitialWaitsForConsent(base, 'opt-in')).toBe(true);
  });

  it('não aparece para quem já respondeu, nem no modelo de só aviso', () => {
    expect(interstitialWaitsForConsent({ ...base, guardian: { ...base.guardian, adConsent: 'granted' } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, guardian: { ...base.guardian, adConsent: 'denied' } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent(base, 'notice')).toBe(false);
  });

  it('não aparece quando o anúncio não viria de jeito nenhum', () => {
    const career = base.career;
    if (!career) throw new Error('carreira de teste');
    expect(interstitialWaitsForConsent({ ...base, adsEnabled: false }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, premium: true }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, liveRace: true }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, career: { ...career, weekendOpen: true } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, career: { ...career, pendingMilestone: true } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, career: { ...career, mode: 'weekly' } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, career: { ...career, season: 2 } }, 'opt-in')).toBe(false);
    expect(interstitialWaitsForConsent({ ...base, guardian: { ...base.guardian, ads: 'blocked' } }, 'opt-in')).toBe(false);
  });
});

describe('Ajustes', () => {
  it('sem as flags da monetização (o build normal), nada novo aparece', () => {
    expect(monetizationUi()).toEqual({ any: false, restore: false, ads: false, rewards: false, purchases: false, sandbox: false });
  });

  it('as entradas levam às telas do menu ou às da carreira', () => {
    expect(storeSettingsRoutes(true)).toEqual({ guardian: '/menu/responsaveis', privacy: '/menu/privacidade' });
    expect(storeSettingsRoutes(false)).toEqual({ guardian: '/responsaveis', privacy: '/privacidade' });
  });

  it('"Restaurar compras" diz o que voltou, ou que não havia nada, ou que a loja não respondeu', () => {
    expect(restoreText({ status: 'restored', products: [] })).toContain('não tem o Dinastia nem itens de visual');
    expect(restoreText({ status: 'restored', products: ['premium-dinastia', 'capacete-mare'] })).toMatch(/^Valendo neste aparelho: .+ e .+\.$/);
    expect(restoreText({ status: 'failed', message: 'A loja não respondeu.' })).toBe('A loja não respondeu.');
  });

  it('as rotas e a raiz dos anúncios só existem com as flags', () => {
    const app = source('src/ui/App.tsx');
    expect(app).toMatch(/GUARDIAN_ROUTES = monetizationUi\(\)\.any/);
    for (const route of ['/responsaveis', '/privacidade', '/menu/responsaveis', '/menu/privacidade']) {
      expect(app).toMatch(new RegExp(`GUARDIAN_ROUTES && <Route path="${route}"`));
    }
    expect(source('src/ui/ads/AdHost.tsx')).toContain('monetizationUi().ads ? <AdLayer /> : null');
  });
});
