import fs from 'fs';
import path from 'path';

const SRC = path.resolve(__dirname, '../../..');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe('Expo Go compatibility', () => {
  it('never imports the expo-notifications entry point (it crashes Expo Go on Android)', () => {
    const offenders = sourceFiles(SRC).filter((file) =>
      /from 'expo-notifications'/.test(fs.readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('only deep-imports modules that exist and stay away from push/topic modules', () => {
    const barrel = fs.readFileSync(path.join(__dirname, '../expoNotifications.ts'), 'utf8');
    const modules = [...barrel.matchAll(/from '(expo-notifications\/build\/[^']+)'/g)].map(
      (m) => m[1],
    );
    expect(modules.length).toBeGreaterThan(5);
    for (const name of modules) {
      expect(() => require.resolve(name)).not.toThrow();
      const code = fs.readFileSync(require.resolve(name), 'utf8');
      expect(code).not.toMatch(/TopicSubscription|PushToken/);
    }
  });
});
