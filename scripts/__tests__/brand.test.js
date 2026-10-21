const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;

/** Width and height from a PNG header. */
function pngSize(file) {
  const buffer = fs.readFileSync(path.join(ROOT, file));
  expect(buffer.subarray(1, 4).toString()).toBe('PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function imagePaths(value) {
  if (typeof value === 'string') return /\.png$/.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(imagePaths);
  if (value && typeof value === 'object') return Object.values(value).flatMap(imagePaths);
  return [];
}

describe('branding', () => {
  it('is named WordNest', () => {
    expect(app.name).toBe('WordNest');
    expect(app.slug).toBe('wordnest');
  });

  it('references only images that exist', () => {
    const paths = imagePaths(app);
    expect(paths.length).toBeGreaterThanOrEqual(6);
    for (const file of paths) expect(fs.existsSync(path.join(ROOT, file))).toBe(true);
  });

  it('has square 1024px icons and a 48px favicon', () => {
    for (const file of [
      'assets/images/icon.png',
      'assets/images/android-icon-foreground.png',
      'assets/images/android-icon-background.png',
      'assets/images/android-icon-monochrome.png',
      'assets/images/splash-icon.png',
    ]) {
      expect(pngSize(file)).toEqual({ width: 1024, height: 1024 });
    }
    expect(pngSize('assets/images/favicon.png')).toEqual({ width: 48, height: 48 });
  });

  it('keeps the generated SVG sources next to the PNGs', () => {
    for (const name of ['icon', 'splash-icon', 'android-icon-foreground']) {
      expect(fs.existsSync(path.join(ROOT, 'assets', 'brand', `${name}.svg`))).toBe(true);
    }
  });

  it('has a permanent Android package and EAS build profiles for APK and AAB', () => {
    expect(app.android.package).toBe('com.ilyasqb.wordnest');
    const eas = JSON.parse(fs.readFileSync(path.join(ROOT, 'eas.json'), 'utf8'));
    expect(eas.build.preview.android.buildType).toBe('apk');
    expect(eas.build.production.android.buildType).toBe('app-bundle');
    expect(eas.build.production.autoIncrement).toBe(true);
    expect(eas.build.base.node).toBe('22.20.0');
    expect(eas.build.preview.extends).toBe('base');
    expect(eas.build.production.extends).toBe('base');
  });

  it('has the Play Store graphics at the required sizes', () => {
    expect(pngSize('assets/store/play-icon-512.png')).toEqual({ width: 512, height: 512 });
    expect(pngSize('assets/store/feature-graphic.png')).toEqual({ width: 1024, height: 500 });
  });

  it('has 2–8 Play phone screenshots: PNG, 9:16, sides 320–3840 px, under 8 MB', () => {
    const dir = path.join(ROOT, 'assets', 'store', 'screenshots');
    const shots = fs.readdirSync(dir).filter((file) => file.endsWith('.png'));
    expect(shots.length).toBeGreaterThanOrEqual(2);
    expect(shots.length).toBeLessThanOrEqual(8);
    for (const file of shots) {
      const { width, height } = pngSize(path.join('assets', 'store', 'screenshots', file));
      expect(width * 16).toBe(height * 9);
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(320);
      expect(Math.max(width, height)).toBeLessThanOrEqual(3840);
      expect(fs.statSync(path.join(dir, file)).size).toBeLessThan(8 * 1024 * 1024);
    }
  });

  // Regression: 614 lockfile entries pointed at a private registry from the machine's global
  // ~/.npmrc; EAS couldn't download them ("Exit handler never called" in the install phase).
  it('resolves every locked package from the public npm registry', () => {
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const foreign = Object.entries(lock.packages)
      .filter(
        ([, info]) => info.resolved && !info.resolved.startsWith('https://registry.npmjs.org/'),
      )
      .map(([name, info]) => `${name} → ${info.resolved}`);
    expect(foreign).toEqual([]);
  });

  // The privacy policy promises no microphone use: pictures only, never video/audio.
  it('does not request the microphone (image picker without audio)', () => {
    const picker = app.plugins.find(
      (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-image-picker',
    );
    expect(picker[1].microphonePermission).toBe(false);
  });
});
