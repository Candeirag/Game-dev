import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEATURE_FLAGS, FEATURE_FLAG_NAMES, SANDBOX_BUILD_MODE, activeFeatureFlags, isFeatureEnabled, resolveFeatureFlags } from '@/config/featureFlags';

const OFF = { premium: false, ads: false, storeAchievements: false, shop: false };

describe('feature flags', () => {
  it('existem as quatro flags da atualização: premium, anúncios, conquistas da loja e loja', () => {
    expect([...FEATURE_FLAG_NAMES].sort()).toEqual(['ads', 'premium', 'shop', 'storeAchievements']);
  });

  // Quando uma fase terminar a parte dela e ligar a flag, este teste muda junto, de propósito.
  it('tudo o que ainda não está pronto fica desligado', () => {
    expect(FEATURE_FLAGS).toEqual(OFF);
    for (const flag of FEATURE_FLAG_NAMES) expect(isFeatureEnabled(flag)).toBe(false);
  });

  it('a lista de fora liga flags pelo nome', () => {
    expect(resolveFeatureFlags('premium, ads')).toEqual({ ...OFF, premium: true, ads: true });
    expect(resolveFeatureFlags('shop')).toEqual({ ...OFF, shop: true });
    expect(resolveFeatureFlags(undefined)).toEqual(FEATURE_FLAGS);
    expect(resolveFeatureFlags('')).toEqual(FEATURE_FLAGS);
  });

  it('a lista de fora só vale fora da produção: um .env esquecido não publica o jogo com flag ligada', () => {
    expect(activeFeatureFlags({ PROD: false, VITE_FEATURE_FLAGS: 'premium,ads' })).toEqual({ ...OFF, premium: true, ads: true });
    expect(activeFeatureFlags({ PROD: true, VITE_FEATURE_FLAGS: 'premium,ads' })).toEqual(FEATURE_FLAGS);
    expect(activeFeatureFlags({ PROD: true })).toEqual(FEATURE_FLAGS);
    // O build normal (`npm run build`) roda no modo `production`: com a variável presente, nada liga.
    expect(activeFeatureFlags({ PROD: true, MODE: 'production', VITE_FEATURE_FLAGS: 'premium,ads,shop' })).toEqual(FEATURE_FLAGS);
  });

  it('nomes desconhecidos são ignorados e nada é desligado por fora', () => {
    expect(resolveFeatureFlags('loja,PREMIUM,-ads')).toEqual(FEATURE_FLAGS);
  });
});

describe('build de teste (Fase 9)', () => {
  it('aceita a lista de fora, mesmo sendo um build de produção', () => {
    expect(activeFeatureFlags({ PROD: true, MODE: SANDBOX_BUILD_MODE, VITE_FEATURE_FLAGS: 'premium,ads,shop' })).toEqual({
      ...OFF,
      premium: true,
      ads: true,
      shop: true,
    });
    // Sem a variável, o build de teste é igual ao de produção.
    expect(activeFeatureFlags({ PROD: true, MODE: SANDBOX_BUILD_MODE })).toEqual(FEATURE_FLAGS);
  });

  it('só o modo com o nome exato abre a porta', () => {
    for (const mode of ['production', 'Sandbox', 'sandbox ', 'test', 'staging', '']) {
      expect(activeFeatureFlags({ PROD: true, MODE: mode, VITE_FEATURE_FLAGS: 'premium,ads,shop' }), mode).toEqual(FEATURE_FLAGS);
    }
  });

  it('o .env.sandbox liga a monetização (premium, anúncios e loja) e só flags que existem', () => {
    const line = readFileSync('.env.sandbox', 'utf8')
      .split('\n')
      .find((entry) => entry.startsWith('VITE_FEATURE_FLAGS='));
    expect(line).toBe('VITE_FEATURE_FLAGS=premium,ads,shop');
    const names = (line ?? '').slice('VITE_FEATURE_FLAGS='.length).split(',');
    for (const name of names) expect(FEATURE_FLAG_NAMES, name).toContain(name);
    expect(activeFeatureFlags({ PROD: true, MODE: SANDBOX_BUILD_MODE, VITE_FEATURE_FLAGS: names.join(',') })).toEqual({
      ...OFF,
      premium: true,
      ads: true,
      shop: true,
    });
  });

  it('os scripts do build de teste pedem o modo pelo nome, e o build normal não', () => {
    const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;
    expect(scripts['build:teste']).toBe(`tsc -b && vite build --mode ${SANDBOX_BUILD_MODE}`);
    expect(scripts['app:sync:teste']).toBe('npm run build:teste && cap sync');
    expect(scripts.build).toBe('tsc -b && vite build');
    expect(scripts['app:sync']).toBe('npm run build && cap sync');
  });
});
