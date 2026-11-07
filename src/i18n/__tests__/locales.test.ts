import ar from '../locales/ar.json';
import de from '../locales/de.json';
import en from '../locales/en.json';
import fr from '../locales/fr.json';

type Tree = { [key: string]: string | Tree };

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function flattenKeys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? [path] : flattenKeys(value, path);
  });
}

/** Keys with plural suffixes collapsed: languages need different plural forms (Arabic has 6). */
const baseKeys = (tree: Tree) =>
  [...new Set(flattenKeys(tree).map((key) => key.replace(PLURAL_SUFFIX, '')))].sort();

const pluralBases = (tree: Tree) =>
  [
    ...new Set(
      flattenKeys(tree)
        .filter((key) => PLURAL_SUFFIX.test(key))
        .map((key) => key.replace(PLURAL_SUFFIX, '')),
    ),
  ].sort();

const values = (tree: Tree): string[] =>
  Object.values(tree).flatMap((v) => (typeof v === 'string' ? [v] : values(v)));

describe.each([
  ['en', en],
  ['fr', fr],
  ['de', de],
  ['ar', ar],
] as [string, Tree][])('locale %s', (name, locale) => {
  if (name !== 'en') {
    it('has the same keys as English (plural forms aside)', () => {
      expect(baseKeys(locale)).toEqual(baseKeys(en));
    });

    it('pluralizes the same keys as English', () => {
      expect(pluralBases(locale)).toEqual(pluralBases(en));
    });
  }

  it('has an "_other" form for every plural key', () => {
    const keys = flattenKeys(locale);
    for (const base of pluralBases(locale)) expect(keys).toContain(`${base}_other`);
  });

  it('has no empty translations', () => {
    for (const value of values(locale)) expect(value.trim()).not.toBe('');
  });
});

describe('Arabic plural forms', () => {
  it('defines all six CLDR forms for plural keys', () => {
    const keys = flattenKeys(ar as Tree);
    for (const base of pluralBases(ar as Tree)) {
      for (const form of ['zero', 'one', 'two', 'few', 'many', 'other']) {
        expect(keys).toContain(`${base}_${form}`);
      }
    }
  });
});
