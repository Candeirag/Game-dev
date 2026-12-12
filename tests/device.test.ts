/**
 * Preparação para aplicativo: saves em arquivos do aparelho, migração do armazenamento antigo,
 * anotações com cópia no aparelho e o interruptor da vibração.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GOOGLE_TEST_AD_PUBLISHER, PRODUCTS, PRODUCT_IDS, type ProductId, adUnits, isSandboxStore, productName } from '@/config/store';
import { CASH_PACK_INFO, PREMIUM_INFO, shopCollection, shopItem } from '@/data/shop';
import { DeviceFileStorage, migrateStorage, type DeviceFiles } from '@/persistence/deviceStorage';
import { readPreference, resetPreferenceMirror, restorePreferences, writePreference, type PreferenceMirror } from '@/persistence/preferences';
import { loadCareer, listSaves, saveCareer } from '@/persistence/saveService';
import { IndexedDbStorage, MemoryStorage, probeStorage } from '@/persistence/storage';
import { deliverTextFile } from '@/platform/exportFile';
import { HAPTIC_PATTERNS, hapticsAvailable, vibrate } from '@/platform/haptics';
import { getSettings, parseSettings, resetSettings, updateSettings } from '@/ui/settings/settings';
import { isNativeApp } from '@/platform/native';
import { newCareer } from './helpers';

/** Todos os arquivos de código do jogo. */
function sourceFiles(dir = join(__dirname, '..', 'src')): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Sistema de arquivos em memória, com falhas programáveis para simular falta de espaço e o aplicativo fechado no meio de uma gravação. */
function fakeFiles() {
  const data = new Map<string, string>();
  let failRenames = false;
  /** Espaço total do "aparelho", em caracteres (null = sem limite). */
  let capacity: number | null = null;
  const files: DeviceFiles = {
    async read(name) {
      return data.get(name) ?? null;
    },
    async write(name, text) {
      if (capacity !== null) {
        let used = text.length;
        for (const [other, content] of data) if (other !== name) used += content.length;
        if (used > capacity) throw new Error('sem espaço');
      }
      data.set(name, text);
    },
    async rename(from, to) {
      if (failRenames) throw new Error('aplicativo fechado');
      const text = data.get(from);
      if (text === undefined) throw new Error('arquivo não existe');
      data.set(to, text);
      data.delete(from);
    },
    async remove(name) {
      data.delete(name);
    },
    async list() {
      return [...data.keys()];
    },
  };
  return {
    files,
    data,
    breakRenames: (value: boolean) => {
      failRenames = value;
    },
    /** Limita o espaço a `factor` vezes o que está ocupado agora (null tira o limite). */
    limitSpace: (factor: number | null) => {
      const used = [...data.values()].reduce((sum, content) => sum + content.length, 0);
      capacity = factor === null ? null : Math.floor(used * factor);
    },
  };
}

const NOW = '2026-11-15T12:00:00.000Z';

describe('saves em arquivos do aparelho', () => {
  it('grava, lê, lista e apaga, um arquivo por chave', async () => {
    const { files, data } = fakeFiles();
    const storage = new DeviceFileStorage(files);
    expect(storage.kind).toBe('device');
    await storage.setMany({ auto: { a: 1 }, 'slot1.backup': [1, 2, 3] });
    expect(await storage.get('auto')).toEqual({ a: 1 });
    expect(await storage.get('slot1.backup')).toEqual([1, 2, 3]);
    expect(await storage.get('slot2')).toBeUndefined();
    expect((await storage.keys()).sort()).toEqual(['auto', 'slot1.backup']);
    expect([...data.keys()].sort()).toEqual(['auto.json', 'slot1.backup.json']);
    await storage.delete(['auto']);
    expect(await storage.keys()).toEqual(['slot1.backup']);
  });

  it('é aceito pela escolha de armazenamento, antes dos do navegador', async () => {
    const storage = await probeStorage([() => new DeviceFileStorage(fakeFiles().files)]);
    expect(storage.kind).toBe('device');
  });

  it('guarda e reabre uma carreira inteira, com a cópia de segurança', async () => {
    const storage = new DeviceFileStorage(fakeFiles().files);
    const career = newCareer();
    await saveCareer(storage, 'auto', career, NOW);
    await saveCareer(storage, 'auto', { ...career, reputation: career.reputation + 1 }, NOW);
    const loaded = await loadCareer(storage, 'auto');
    expect(loaded.career.reputation).toBe(career.reputation + 1);
    expect(loaded.recoveredFromBackup).toBe(false);
    expect((await storage.keys()).sort()).toEqual(['auto', 'auto.backup']);
    expect((await listSaves(storage)).find((slot) => slot.slot === 'auto')?.status).toBe('ok');
  });

  it('sem espaço para tudo, nada é escrito: gravar várias chaves é tudo ou nada', async () => {
    const { files, data, limitSpace } = fakeFiles();
    const storage = new DeviceFileStorage(files);
    await storage.setMany({ auto: { versao: 1 }, 'auto.backup': { versao: 0 } });
    // Cabe o temporário da primeira chave, não o da segunda.
    limitSpace(1.6);
    await expect(storage.setMany({ auto: { versao: 2 }, 'auto.backup': { versao: 1 } })).rejects.toThrow('sem espaço');
    limitSpace(null);
    expect(await storage.get('auto')).toEqual({ versao: 1 });
    expect(await storage.get('auto.backup')).toEqual({ versao: 0 });
    expect([...data.keys()].sort()).toEqual(['auto.backup.json', 'auto.json']);
  });

  it('com o armazenamento quase cheio, o save abre mão da cópia de segurança e o progresso é gravado', async () => {
    const { files, limitSpace } = fakeFiles();
    const storage = new DeviceFileStorage(files);
    const career = newCareer();
    await saveCareer(storage, 'auto', career, NOW);
    // Cabem o save atual e um novo ao lado dele, mas não a cópia de segurança junto.
    limitSpace(2.5);
    await saveCareer(storage, 'auto', { ...career, reputation: career.reputation + 1 }, NOW);
    expect((await loadCareer(storage, 'auto')).career.reputation).toBe(career.reputation + 1);
    expect(await storage.keys()).toEqual(['auto']);
    // Sem espaço nem para o save novo, a gravação falha e o que estava no slot continua lá.
    limitSpace(1.2);
    await expect(saveCareer(storage, 'auto', { ...career, reputation: career.reputation + 2 }, NOW)).rejects.toThrow('sem espaço');
    limitSpace(null);
    expect((await loadCareer(storage, 'auto')).career.reputation).toBe(career.reputation + 1);
    expect(await storage.keys()).toEqual(['auto']);
  });

  it('aplicativo fechado depois da confirmação: a gravação é concluída na abertura seguinte', async () => {
    const { files, data, breakRenames } = fakeFiles();
    const storage = new DeviceFileStorage(files);
    await storage.setMany({ auto: { versao: 1 }, 'auto.backup': { versao: 0 } });
    breakRenames(true);
    await expect(storage.setMany({ auto: { versao: 2 }, 'auto.backup': { versao: 1 } })).rejects.toThrow();
    breakRenames(false);
    // Outra abertura do aplicativo: as duas chaves aparecem com os valores novos, nunca uma de cada.
    const reopened = new DeviceFileStorage(files);
    expect(await reopened.get('auto')).toEqual({ versao: 2 });
    expect(await reopened.get('auto.backup')).toEqual({ versao: 1 });
    expect([...data.keys()].sort()).toEqual(['auto.backup.json', 'auto.json']);
    // Na mesma sessão a troca também termina na operação seguinte.
    expect(await storage.get('auto')).toEqual({ versao: 2 });
  });

  it('aplicativo fechado antes da confirmação: os temporários são descartados e vale o que estava', async () => {
    const { files, data } = fakeFiles();
    await new DeviceFileStorage(files).setMany({ auto: { versao: 1 } });
    // Sobrou um temporário inteiro e outro cortado, sem arquivo de confirmação.
    data.set('auto.json.tmp', '{"versao":2}');
    data.set('slot1.json.tmp', '{"versao":');
    const reopened = new DeviceFileStorage(files);
    expect(await reopened.get('auto')).toEqual({ versao: 1 });
    expect(await reopened.get('slot1')).toBeUndefined();
    expect(await reopened.keys()).toEqual(['auto']);
    expect([...data.keys()]).toEqual(['auto.json']);
  });

  it('um valor que não vira JSON não deixa nada escrito', async () => {
    const { files, data } = fakeFiles();
    const storage = new DeviceFileStorage(files);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    await expect(storage.setMany({ auto: { ok: true }, slot1: circular })).rejects.toThrow();
    expect(data.size).toBe(0);
  });
});

describe('migração dos saves para o aparelho', () => {
  it('traz os saves do IndexedDB, confere e esvazia a origem', async () => {
    const old = new IndexedDbStorage(new IDBFactory(), 'migracao-1');
    const career = newCareer();
    await saveCareer(old, 'auto', career, NOW);
    await saveCareer(old, 'slot2', career, NOW);
    const target = new DeviceFileStorage(fakeFiles().files);
    const result = await migrateStorage(old, target);
    expect(result.moved).toBe(2);
    expect((await target.keys()).sort()).toEqual(['auto', 'slot2']);
    // A carreira que volta do aparelho é a mesma que voltaria do armazenamento antigo.
    const reference = new MemoryStorage();
    await saveCareer(reference, 'auto', career, NOW);
    expect((await loadCareer(target, 'auto')).career).toEqual((await loadCareer(reference, 'auto')).career);
    expect(await old.keys()).toEqual([]);
    // Rodar de novo não faz nada.
    expect((await migrateStorage(old, target)).moved).toBe(0);
  });

  it('não passa por cima do que o aparelho já tem', async () => {
    const old = new MemoryStorage();
    await old.setMany({ auto: { origem: 'antigo' }, slot1: { origem: 'antigo' } });
    const target = new DeviceFileStorage(fakeFiles().files);
    await target.setMany({ auto: { origem: 'aparelho' } });
    expect((await migrateStorage(old, target)).moved).toBe(1);
    expect(await target.get('auto')).toEqual({ origem: 'aparelho' });
    expect(await target.get('slot1')).toEqual({ origem: 'antigo' });
  });

  it('se a cópia falha, a origem fica intacta', async () => {
    const old = new MemoryStorage();
    await old.setMany({ auto: { origem: 'antigo' } });
    const { files, breakRenames } = fakeFiles();
    breakRenames(true);
    await expect(migrateStorage(old, new DeviceFileStorage(files))).rejects.toThrow();
    expect(await old.get('auto')).toEqual({ origem: 'antigo' });
  });
});

describe('anotações com cópia no aparelho', () => {
  function fakeMirror(initial: Record<string, string> = {}) {
    const saved = new Map(Object.entries(initial));
    const mirror: PreferenceMirror = {
      async all() {
        return Object.fromEntries(saved);
      },
      async set(key, value) {
        saved.set(key, value);
      },
      async remove(key) {
        saved.delete(key);
      },
    };
    return { mirror, saved };
  }

  beforeEach(() => resetPreferenceMirror());
  afterEach(() => resetPreferenceMirror());

  it('sem aplicativo e sem localStorage, ler devolve null e gravar não falha', () => {
    expect(readPreference('raceView')).toBeNull();
    expect(() => writePreference('raceView', 'timing')).not.toThrow();
  });

  it('restaura do aparelho o que o localStorage perdeu e copia cada gravação', async () => {
    const { mirror, saved } = fakeMirror({ raceView: 'timing', lastExport: NOW });
    await restorePreferences(mirror);
    expect(readPreference('raceView')).toBe('timing');
    expect(readPreference('lastExport')).toBe(NOW);
    writePreference('raceSpeed', '4');
    writePreference('raceView', null);
    await Promise.resolve();
    expect(saved.get('raceSpeed')).toBe('4');
    expect(saved.has('raceView')).toBe(false);
    expect(readPreference('raceSpeed')).toBe('4');
    expect(readPreference('raceView')).toBeNull();
  });

  it('uma falha na leitura do aparelho não impede o jogo de abrir', async () => {
    const broken: PreferenceMirror = {
      all: () => Promise.reject(new Error('sem acesso')),
      set: () => Promise.reject(new Error('sem acesso')),
      remove: () => Promise.reject(new Error('sem acesso')),
    };
    await expect(restorePreferences(broken)).resolves.toBeUndefined();
    expect(() => writePreference('raceSpeed', '2')).not.toThrow();
    expect(readPreference('raceSpeed')).toBe('2');
  });
});

describe('fora do aplicativo', () => {
  it('o jogo sabe que não está no aplicativo', () => {
    expect(isNativeApp()).toBe(false);
    expect(hapticsAvailable()).toBe(false);
  });

  it('o interruptor da vibração fica guardado nas anotações e começa ligado', async () => {
    resetPreferenceMirror();
    resetSettings();
    expect(getSettings().haptics).toBe(true);
    const saved = new Map<string, string>();
    await restorePreferences({
      all: async () => ({}),
      set: async (key, value) => void saved.set(key, value),
      remove: async (key) => void saved.delete(key),
    });
    updateSettings({ haptics: false });
    expect(getSettings().haptics).toBe(false);
    await Promise.resolve();
    expect(JSON.parse(saved.get('settings') ?? '{}')).toMatchObject({ haptics: false });
    updateSettings({ haptics: true });
    expect(getSettings().haptics).toBe(true);
    resetPreferenceMirror();
    resetSettings();
  });

  it('quem tinha desligado a vibração antes da tela Ajustes continua com ela desligada', () => {
    expect(parseSettings(null, 'off').haptics).toBe(false);
    expect(parseSettings(null, null).haptics).toBe(true);
    // O ajuste novo, quando existe, vale sobre a anotação antiga.
    expect(parseSettings(JSON.stringify({ haptics: true }), 'off').haptics).toBe(true);
  });

  it('nenhuma tela chama a vibração: o plugin só aparece no módulo único, e só o retorno ao jogador o usa', () => {
    const outside = sourceFiles().filter((file) => !file.endsWith(join('platform', 'haptics.ts')) && /@capacitor\/haptics/.test(readFileSync(file, 'utf8')));
    expect(outside).toEqual([]);
    // As telas não importam `platform/haptics` para vibrar: avisam `ui/feedback`, que decide o padrão.
    // (A tela Ajustes só pergunta se o aparelho pode vibrar.)
    const callers = sourceFiles().filter((file) => /\bvibrate\(/.test(readFileSync(file, 'utf8')));
    expect(callers.map((file) => relative(join(__dirname, '..', 'src'), file)).sort()).toEqual([
      join('platform', 'haptics.ts'),
      join('ui', 'feedback', 'feedback.ts'),
    ]);
  });

  it('fora do aplicativo, pedir uma vibração não faz nada (e não falha)', () => {
    for (const pattern of HAPTIC_PATTERNS) expect(() => vibrate(pattern)).not.toThrow();
  });

  it('exportar segue pelo caminho do navegador (download), não pelo compartilhamento do aparelho', async () => {
    // Em Node não há Blob URL nem documento: a tentativa de download falha, e é assim que se vê
    // que o caminho escolhido foi o do navegador.
    await expect(deliverTextFile('carreira.json', '{}')).rejects.toThrow();
  });
});

/* ---------------- Fase 9: compras, anúncios e sinal de idade nos projetos nativos ---------------- */

const ROOT = join(__dirname, '..');
const NATIVE = {
  packageJson: join(ROOT, 'package.json'),
  capacitorConfig: join(ROOT, 'capacitor.config.ts'),
  settingsGradle: join(ROOT, 'android', 'capacitor.settings.gradle'),
  buildGradle: join(ROOT, 'android', 'app', 'capacitor.build.gradle'),
  manifest: join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
  strings: join(ROOT, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
  packageSwift: join(ROOT, 'ios', 'App', 'CapApp-SPM', 'Package.swift'),
  infoPlist: join(ROOT, 'ios', 'App', 'App', 'Info.plist'),
  privacy: join(ROOT, 'ios', 'App', 'App', 'PrivacyInfo.xcprivacy'),
  storeKit: join(ROOT, 'ios', 'App', 'App', 'LojaDeTeste.storekit'),
  xcodeProject: join(ROOT, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj'),
} as const;

function nativeFile(name: keyof typeof NATIVE): string {
  return readFileSync(NATIVE[name], 'utf8');
}

/** Os plugins nativos do `package.json`: tudo das famílias de plugin, menos o próprio Capacitor. */
function nativePlugins(): string[] {
  const { dependencies } = JSON.parse(nativeFile('packageJson')) as { dependencies: Record<string, string> };
  const core = ['@capacitor/core', '@capacitor/android', '@capacitor/ios'];
  return Object.keys(dependencies)
    .filter((name) => /^@(?:capacitor|capacitor-community|capgo|capawesome)\//.test(name) && !core.includes(name))
    .sort();
}

/** `@capgo/native-purchases` → `capgo-native-purchases` (o nome do projeto no Gradle). */
function gradleName(plugin: string): string {
  return plugin.replace('@', '').replace('/', '-');
}

/** `@capgo/native-purchases` → `CapgoNativePurchases` (o nome do pacote no Swift). */
function swiftName(plugin: string): string {
  return gradleName(plugin)
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** O valor (texto) de uma chave do `Info.plist`, ou null se a chave não existir. */
function plistString(plist: string, key: string): string | null {
  return new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(plist)?.[1] ?? null;
}

/** O que a loja de teste do Xcode mostra de cada produto: o texto do catálogo do jogo. */
function productDescription(id: ProductId): string {
  const { grant } = PRODUCTS[id];
  if (grant.kind === 'premium') return PREMIUM_INFO.description;
  if (grant.kind === 'cash-pack') return CASH_PACK_INFO[grant.pack].description;
  return shopCollection(id)?.description ?? shopItem(id)?.description ?? '';
}

/**
 * O arquivo de loja de teste do Xcode (StoreKit), montado a partir de `PRODUCTS`: os ids da App
 * Store, o tipo de cada produto e o preço de referência. Sem relógio nem sorteio: os identificadores
 * internos saem da posição na lista, para o arquivo sair sempre igual.
 */
function storeKitFile(): string {
  const products = PRODUCT_IDS.map((id, index) => {
    const { appleId, type, referencePriceBRL } = PRODUCTS[id];
    return {
      displayPrice: (referencePriceBRL ?? 0).toFixed(2),
      familyShareable: false,
      internalID: `A9F1C2${(index + 1).toString(16).toUpperCase().padStart(2, '0')}`,
      localizations: [{ description: productDescription(id), displayName: productName(id), locale: 'pt_BR' }],
      productID: appleId,
      referenceName: productName(id),
      type: type === 'consumable' ? 'Consumable' : 'NonConsumable',
    };
  });
  const file = {
    identifier: 'A9F1C200',
    nonRenewingSubscriptions: [],
    products,
    settings: { _failTransactionsEnabled: false, _locale: 'pt_BR', _storefront: 'BRA', _storeKitErrors: [] },
    subscriptionGroups: [],
    version: { major: 3, minor: 0 },
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

describe('compras, anúncios e sinal de idade nos projetos nativos (Fase 9)', () => {
  it('todo plugin do package.json está nos dois projetos, e nenhum sobra (cap sync em dia)', () => {
    const plugins = nativePlugins();
    expect(plugins).toEqual(expect.arrayContaining(['@capacitor-community/admob', '@capawesome/capacitor-age-signals', '@capgo/native-purchases']));

    const settings = nativeFile('settingsGradle');
    const build = nativeFile('buildGradle');
    const swift = nativeFile('packageSwift');
    for (const plugin of plugins) {
      expect(settings, plugin).toContain(`include ':${gradleName(plugin)}'`);
      expect(settings, plugin).toContain(`new File('../node_modules/${plugin}/android')`);
      expect(build, plugin).toContain(`implementation project(':${gradleName(plugin)}')`);
      expect(swift, plugin).toContain(`.package(name: "${swiftName(plugin)}", path: "../../../node_modules/${plugin}")`);
      expect(swift, plugin).toContain(`.product(name: "${swiftName(plugin)}", package: "${swiftName(plugin)}")`);
    }
    // Nada além dos plugins do package.json (mais o próprio Capacitor) nos arquivos gerados.
    const included = [...settings.matchAll(/^include ':([^']+)'/gm)].map((match) => match[1]);
    expect(included.sort()).toEqual(['capacitor-android', ...plugins.map(gradleName)].sort());
    const packages = [...swift.matchAll(/\.package\(name: "([^"]+)"/g)].map((match) => match[1]);
    expect(packages.sort()).toEqual(plugins.map(swiftName).sort());
  });

  it('os três plugins das lojas têm versão fixa: atualizar é uma decisão, não um acaso', () => {
    const { dependencies } = JSON.parse(nativeFile('packageJson')) as { dependencies: Record<string, string> };
    for (const plugin of ['@capacitor-community/admob', '@capawesome/capacitor-age-signals', '@capgo/native-purchases']) {
      expect(dependencies[plugin], plugin).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('Android: cobrança permitida, id de anúncios no lugar e identificador de publicidade retirado', () => {
    const manifest = nativeFile('manifest');
    expect(manifest).toContain('xmlns:tools="http://schemas.android.com/tools"');
    expect(manifest).toMatch(/<uses-permission android:name="com\.android\.vending\.BILLING"\s*\/>/);
    // Sem este id a biblioteca de anúncios fecha o aplicativo na abertura, mesmo com os anúncios desligados.
    expect(manifest).toMatch(/<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value="@string\/admob_app_id"\s*\/>/);
    // A biblioteca de anúncios declara a permissão; o manifesto final sai sem ela.
    expect(manifest).toMatch(/<uses-permission\s+android:name="com\.google\.android\.gms\.permission\.AD_ID"\s+tools:node="remove"\s*\/>/);
    expect(manifest.match(/com\.google\.android\.gms\.permission\.AD_ID/g)).toHaveLength(1);
    // A medição da biblioteca de anúncios espera a inicialização, que só vem com anúncio ligado e consentimento.
    expect(manifest).toMatch(/android:name="com\.google\.android\.gms\.ads\.DELAY_APP_MEASUREMENT_INIT"\s+android:value="true"/);
    // A tela continua travada deitada.
    expect(manifest).toContain('android:screenOrientation="sensorLandscape"');

    const appId = /<string name="admob_app_id">([^<]*)<\/string>/.exec(nativeFile('strings'))?.[1];
    expect(appId).toBe(adUnits('android').appId);
  });

  it('iPhone: id de anúncios no lugar e nenhum pedido de rastreamento', () => {
    const plist = nativeFile('infoPlist');
    expect(plistString(plist, 'GADApplicationIdentifier')).toBe(adUnits('ios').appId);
    expect(plist).toMatch(/<key>GADDelayAppMeasurementInit<\/key>\s*<true\/>/);
    expect(plist).toMatch(/<key>SKAdNetworkItems<\/key>\s*<array>[\s\S]*?<string>cstr6suwn9\.skadnetwork<\/string>/);
    // O jogo não rastreia: sem o texto da permissão, o sistema nem deixa o pedido aparecer.
    expect(plist).not.toContain('NSUserTrackingUsageDescription');
    // A tela continua travada deitada, no iPhone e no iPad.
    expect(plist).not.toContain('UIInterfaceOrientationPortrait');
    expect(plist.match(/UIInterfaceOrientationLandscape(?:Left|Right)/g)).toHaveLength(4);
  });

  it('iPhone: o manifesto de privacidade declara que não há rastreamento e entra no aplicativo', () => {
    const privacy = nativeFile('privacy');
    expect(privacy).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(privacy).toMatch(/<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
    // As duas famílias de API com motivo obrigatório que o jogo usa: anotações do aparelho e data dos saves.
    expect(privacy).toMatch(/NSPrivacyAccessedAPICategoryUserDefaults<\/string>[\s\S]*?<string>CA92\.1<\/string>/);
    expect(privacy).toMatch(/NSPrivacyAccessedAPICategoryFileTimestamp<\/string>[\s\S]*?<string>C617\.1<\/string>/);

    // No projeto do Xcode: a referência do arquivo, a entrada no grupo App e a cópia para o aplicativo.
    const project = nativeFile('xcodeProject');
    const reference = /(\w{24}) \/\* PrivacyInfo\.xcprivacy \*\/ = \{isa = PBXFileReference;[^}]*path = PrivacyInfo\.xcprivacy;/.exec(project)?.[1];
    const build = /(\w{24}) \/\* PrivacyInfo\.xcprivacy in Resources \*\/ = \{isa = PBXBuildFile; fileRef = (\w{24})/.exec(project);
    expect(reference).toBeDefined();
    expect(build?.[2]).toBe(reference);
    const group = /\/\* App \*\/ = \{\s*isa = PBXGroup;\s*children = \(([\s\S]*?)\);/.exec(project)?.[1] ?? '';
    expect(group).toContain(`${reference} /* PrivacyInfo.xcprivacy */`);
    const resources = /isa = PBXResourcesBuildPhase;[\s\S]*?files = \(([\s\S]*?)\);/.exec(project)?.[1] ?? '';
    expect(resources).toContain(`${build?.[1]} /* PrivacyInfo.xcprivacy in Resources */`);
    // Os identificadores do projeto não se repetem.
    const ids = [...project.matchAll(/^\t\t(\w{24}) (?:\/\* [^*]* \*\/ )?= \{/gm)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('iPhone: a loja de teste do Xcode tem os produtos de PRODUCTS, com o id, o tipo e o preço de referência', () => {
    // Mudou um produto, um preço de referência ou um texto do catálogo? Regrave o arquivo:
    // UPDATE_STOREKIT=1 npx vitest run tests/device.test.ts
    if (process.env.UPDATE_STOREKIT === '1') writeFileSync(NATIVE.storeKit, storeKitFile());
    expect(existsSync(NATIVE.storeKit)).toBe(true);

    // Confere o que decide uma compra de teste (id, tipo e preço). O nome e a descrição são só o
    // que o Xcode mostra: um ajuste de texto no catálogo não derruba este teste.
    type StoreKitProduct = { productID: string; type: string; displayPrice: string; internalID: string };
    const essentials = (text: string) =>
      (JSON.parse(text) as { products: StoreKitProduct[] }).products.map(({ productID, type, displayPrice }) => ({ productID, type, displayPrice }));
    expect(essentials(nativeFile('storeKit'))).toEqual(essentials(storeKitFile()));

    const { products } = JSON.parse(nativeFile('storeKit')) as { products: StoreKitProduct[] };
    expect(products.map((entry) => entry.productID).sort()).toEqual(PRODUCT_IDS.map((id) => PRODUCTS[id].appleId).sort());
    expect(products.filter((entry) => entry.type === 'Consumable').map((entry) => entry.productID)).toEqual(
      PRODUCT_IDS.filter((id) => PRODUCTS[id].type === 'consumable').map((id) => PRODUCTS[id].appleId),
    );
    expect(new Set(products.map((entry) => entry.internalID)).size).toBe(products.length);
    for (const entry of products) expect(entry.displayPrice, entry.productID).toMatch(/^\d+\.\d{2}$/);
    // O arquivo aparece no Xcode (grupo App), mas não é copiado para dentro do aplicativo.
    const project = nativeFile('xcodeProject');
    expect(project).toMatch(/\/\* LojaDeTeste\.storekit \*\/ = \{isa = PBXFileReference;/);
    expect(project).not.toContain('LojaDeTeste.storekit in Resources');
  });

  it('nenhum id de anúncio de verdade está no código nem nos projetos enquanto a loja é de teste', () => {
    const files = [NATIVE.manifest, NATIVE.strings, NATIVE.infoPlist, NATIVE.capacitorConfig, ...sourceFiles()];
    const ids = files.flatMap((file) => readFileSync(file, 'utf8').match(/ca-app-pub-\d+/g) ?? []);
    // Os dois projetos nativos e a configuração têm os ids de demonstração (senão o teste não vê nada).
    expect(ids.length).toBeGreaterThanOrEqual(3);
    const real = ids.filter((id) => id !== GOOGLE_TEST_AD_PUBLISHER);
    if (isSandboxStore()) expect(real).toEqual([]);
    // Com a loja de verdade, os ids dos projetos são os da configuração (conferidos nos testes acima),
    // e os de demonstração não podem ir para a loja.
    else expect([NATIVE.strings, NATIVE.infoPlist].filter((file) => readFileSync(file, 'utf8').includes(GOOGLE_TEST_AD_PUBLISHER))).toEqual([]);
  });
});
