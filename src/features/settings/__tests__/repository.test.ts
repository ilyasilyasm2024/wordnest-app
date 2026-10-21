import { settings } from '@/db/schema';
import { createTestDb, fixedNow } from '@/test-utils';

import { getSetting, SETTING_DEFAULTS, setSetting } from '../repository';

describe('settings repository', () => {
  it('returns the default when nothing is stored', () => {
    expect(getSetting(createTestDb(), 'themePreference')).toBe('system');
    expect(SETTING_DEFAULTS.themePreference).toBe('system');
  });

  it('round-trips a value', () => {
    const db = createTestDb();
    setSetting(db, 'themePreference', 'dark', fixedNow());
    expect(getSetting(db, 'themePreference')).toBe('dark');
  });

  it('overwrites an existing value', () => {
    const db = createTestDb();
    setSetting(db, 'themePreference', 'dark', fixedNow());
    setSetting(db, 'themePreference', 'light', fixedNow(1000));
    expect(getSetting(db, 'themePreference')).toBe('light');
    expect(db.select().from(settings).all()).toHaveLength(1);
  });

  it.each([
    ['invalid JSON', '{not json'],
    ['unknown value', '"purple"'],
    ['wrong type', '42'],
  ])('falls back to the default on %s', (_label, raw) => {
    const db = createTestDb();
    db.insert(settings).values({ key: 'themePreference', value: raw }).run();
    expect(getSetting(db, 'themePreference')).toBe('system');
  });
});

describe('lastStudyModes setting', () => {
  it('defaults to an empty map and round-trips', () => {
    const db = createTestDb();
    expect(getSetting(db, 'lastStudyModes')).toEqual({});
    setSetting(db, 'lastStudyModes', { deckA: 'choice', __all__: 'write' }, fixedNow());
    expect(getSetting(db, 'lastStudyModes')).toEqual({ deckA: 'choice', __all__: 'write' });
  });

  it('drops unknown modes and rejects non-objects', () => {
    const db = createTestDb();
    db.insert(settings)
      .values({ key: 'lastStudyModes', value: '{"a":"flashcard","b":"dance","c":3}' })
      .run();
    expect(getSetting(db, 'lastStudyModes')).toEqual({ a: 'flashcard' });
    db.update(settings).set({ value: '["flashcard"]' }).run();
    expect(getSetting(db, 'lastStudyModes')).toEqual({});
  });
});

describe('difficulty setting', () => {
  it('defaults to 2/4/7 mistakes, 7/3/1 days, streak 3 and round-trips', () => {
    const db = createTestDb();
    expect(getSetting(db, 'difficulty')).toEqual({
      badges: [
        { mistakes: 2, maxDays: 7 },
        { mistakes: 4, maxDays: 3 },
        { mistakes: 7, maxDays: 1 },
      ],
      exitStreak: 3,
    });
    const custom = {
      badges: [
        { mistakes: 1, maxDays: 9 },
        { mistakes: 3, maxDays: 4 },
        { mistakes: 5, maxDays: 2 },
      ] as const,
      exitStreak: 2,
    };
    setSetting(db, 'difficulty', custom, fixedNow());
    expect(getSetting(db, 'difficulty')).toEqual(custom);
  });

  it('falls back to defaults on invalid stored settings', () => {
    const db = createTestDb();
    db.insert(settings)
      .values({
        key: 'difficulty',
        value: '{"badges":[{"mistakes":5,"maxDays":1}],"exitStreak":3}',
      })
      .run();
    expect(getSetting(db, 'difficulty').badges).toHaveLength(3);
  });
});

describe('pronunciation settings', () => {
  it('default to normal speed and no auto-play; invalid values fall back', () => {
    const db = createTestDb();
    expect(getSetting(db, 'ttsRate')).toBe('normal');
    expect(getSetting(db, 'ttsAutoPlay')).toBe(false);
    setSetting(db, 'ttsRate', 'fast', fixedNow());
    setSetting(db, 'ttsAutoPlay', true, fixedNow());
    expect(getSetting(db, 'ttsRate')).toBe('fast');
    expect(getSetting(db, 'ttsAutoPlay')).toBe(true);
    db.update(settings).set({ value: '"warp"' }).run();
    expect(getSetting(db, 'ttsRate')).toBe('normal');
  });
});
