const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const E2E_DIR = path.join(ROOT, 'e2e');

function listFiles(dir, predicate) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, predicate);
    return predicate(full) ? [full] : [];
  });
}

const flows = listFiles(E2E_DIR, (file) => file.endsWith('.yaml'));

// Generated word lists (picture ids such as "purple"), not UI: they would look like testID values.
const GENERATED = [path.join(ROOT, 'src', 'features', 'starter', 'images.ts')];

// App source (no tests), where every testID used by a flow must be declared.
const appSource = listFiles(
  path.join(ROOT, 'src'),
  (file) =>
    /\.(ts|tsx)$/.test(file) &&
    !file.split(path.sep).includes('__tests__') &&
    !GENERATED.includes(file),
)
  .map((file) => fs.readFileSync(file, 'utf8'))
  .join('\n');

// Prefixes of template-literal testIDs, e.g. `theme-option-${value}` → 'theme-option-'.
const templatePrefixes = [...appSource.matchAll(/`([\w-]+)\$\{/g)].map((m) => m[1]);

// Suffixes of derived testIDs, e.g. `${testID}-action` → '-action' (EmptyState, TextField…).
const templateSuffixes = [...appSource.matchAll(/`\$\{\w+\}([\w-]+)`/g)].map((m) => m[1]);

const hasLiteral = (text) => appSource.includes(`'${text}'`) || appSource.includes(`"${text}"`);

/**
 * A testID exists if it is written literally, derived from a literal testID + a template suffix
 * (`${testID}-action`), or built from a template prefix + a literal value (`theme-option-${value}`)
 * or + a list index (`deck-color-${index}`).
 */
const testIdExists = (id) =>
  hasLiteral(id) ||
  templateSuffixes.some(
    (suffix) => id.endsWith(suffix) && hasLiteral(id.slice(0, id.length - suffix.length)),
  ) ||
  templatePrefixes.some((prefix) => {
    if (!id.startsWith(prefix)) return false;
    const suffix = id.slice(prefix.length);
    return hasLiteral(suffix) || /^\d+$/.test(suffix);
  });

const idsIn = (content) => [...content.matchAll(/\bid:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);

describe('E2E flows', () => {
  it('detects testIDs that do not exist (guard self-check)', () => {
    expect(testIdExists('screen-decks')).toBe(true);
    expect(testIdExists('theme-option-dark')).toBe(true);
    expect(testIdExists('screen-does-not-exist')).toBe(false);
    expect(testIdExists('theme-option-purple')).toBe(false);
    expect(testIdExists('deck-color-3')).toBe(true);
    expect(testIdExists('deck-colour-3')).toBe(false);
    expect(testIdExists('cards-empty-action')).toBe(true);
    expect(testIdExists('nothing-here-action')).toBe(false);
  });

  it('exist', () => {
    expect(flows.length).toBeGreaterThan(0);
  });

  it.each(flows.map((file) => [path.relative(ROOT, file), file]))(
    '%s declares an appId and only uses testIDs that exist in src/',
    (_name, file) => {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).toMatch(/^appId:\s*\S+/m);
      const missing = idsIn(content).filter((id) => !testIdExists(id));
      expect(missing).toEqual([]);
    },
  );

  it.each(flows.map((file) => [path.relative(ROOT, file), file]))(
    '%s only references subflows that exist',
    (_name, file) => {
      const content = fs.readFileSync(file, 'utf8');
      for (const [, ref] of content.matchAll(/runFlow:\s*(\S+\.yaml)/g)) {
        expect(fs.existsSync(path.resolve(path.dirname(file), ref))).toBe(true);
      }
    },
  );
});
