import { settings } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck, getDeck, setNewCardsPerDayForAllDecks } from '@/features/decks/repository';
import { remainingNewToday } from '@/features/study/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import {
  DAILY_GOAL_RANGE,
  getSetting,
  NEW_CARDS_RANGE,
  SETTING_DEFAULTS,
  setSetting,
} from '../repository';

const now = fixedNow();
const deckInput = { name: 'D', sourceLang: 'en', targetLang: 'fr' };

describe('Step 4.1 settings', () => {
  it('has defaults for language, daily goal and new words per day', () => {
    const db = createTestDb();
    expect(getSetting(db, 'language')).toBe('system');
    expect(getSetting(db, 'dailyGoal')).toBe(20);
    expect(getSetting(db, 'newCardsPerDay')).toBe(20);
    expect(SETTING_DEFAULTS.dailyGoal).toBe(20);
  });

  it('round-trips each new setting', () => {
    const db = createTestDb();
    setSetting(db, 'language', 'ar', now);
    setSetting(db, 'dailyGoal', 50, now);
    setSetting(db, 'newCardsPerDay', 0, now);
    expect(getSetting(db, 'language')).toBe('ar');
    expect(getSetting(db, 'dailyGoal')).toBe(50);
    expect(getSetting(db, 'newCardsPerDay')).toBe(0);
  });

  it.each([
    ['language', '"de"'],
    ['language', '1'],
    ['dailyGoal', '"20"'],
    ['dailyGoal', '2.5'],
    ['dailyGoal', String(DAILY_GOAL_RANGE.min - 1)],
    ['dailyGoal', String(DAILY_GOAL_RANGE.max + 1)],
    ['newCardsPerDay', '-1'],
    ['newCardsPerDay', String(NEW_CARDS_RANGE.max + 1)],
    ['newCardsPerDay', '{oops'],
  ] as const)('falls back to the default for %s = %s', (key, raw) => {
    const db = createTestDb();
    db.insert(settings).values({ key, value: raw, updatedAt: now }).run();
    expect(getSetting(db, key)).toBe(SETTING_DEFAULTS[key]);
  });
});

describe('new words per day', () => {
  it('new decks use the setting', () => {
    const db = createTestDb();
    setSetting(db, 'newCardsPerDay', 5, now);
    expect(createDeck(db, deckInput, now).newCardsPerDay).toBe(5);
  });

  it('applies to every existing deck and limits what is studied today', () => {
    const db = createTestDb();
    const a = createDeck(db, deckInput, now);
    const b = createDeck(db, { ...deckInput, name: 'E' }, now);
    for (let i = 0; i < 12; i += 1) createCard(db, a.id, { term: `w${i}`, translation: 't' }, now);

    setNewCardsPerDayForAllDecks(db, 10, fixedNow(1000));

    expect(getDeck(db, a.id)?.newCardsPerDay).toBe(10);
    expect(getDeck(db, b.id)?.newCardsPerDay).toBe(10);
    expect(remainingNewToday(db, a.id, now)).toBe(10);
  });
});

describe('reminder settings', () => {
  it('defaults to off at 19:00 and rejects invalid times', () => {
    const db = createTestDb();
    expect(getSetting(db, 'reminderEnabled')).toBe(false);
    expect(getSetting(db, 'reminderTime')).toEqual({ hour: 19, minute: 0 });
    for (const raw of ['{"hour":24,"minute":0}', '{"hour":8}', '"08:00"', 'null']) {
      db.delete(settings).run();
      db.insert(settings).values({ key: 'reminderTime', value: raw, updatedAt: now }).run();
      expect(getSetting(db, 'reminderTime')).toEqual({ hour: 19, minute: 0 });
    }
    setSetting(db, 'reminderTime', { hour: 7, minute: 45 }, now);
    expect(getSetting(db, 'reminderTime')).toEqual({ hour: 7, minute: 45 });
  });
});

describe('memorization setting', () => {
  it('defaults to SM-2 with default Leitner boxes, and rejects invalid boxes', () => {
    const db = createTestDb();
    expect(getSetting(db, 'memorization')).toEqual({
      method: 'sm2',
      leitnerDays: [1, 2, 4, 7, 14, 30, 60],
      leitnerUnit: 'days',
    });
    setSetting(
      db,
      'memorization',
      { method: 'leitner', leitnerDays: [1, 3, 5, 10, 20, 40, 90] },
      now,
    );
    expect(getSetting(db, 'memorization').method).toBe('leitner');
    db.update(settings).set({ value: '{"method":"leitner","leitnerDays":[1,1,1,1,1,1,1]}' }).run();
    expect(getSetting(db, 'memorization').method).toBe('sm2');
  });
});

describe('Leitner unit', () => {
  it('older settings without a unit mean days; unknown units are refused', () => {
    const db = createTestDb();
    db.insert(settings)
      .values({
        key: 'memorization',
        value: '{"method":"leitner","leitnerDays":[1,2,4,7,14,30,60]}',
        updatedAt: now,
      })
      .run();
    expect(getSetting(db, 'memorization').leitnerUnit).toBe('days');
    db.update(settings)
      .set({ value: '{"method":"leitner","leitnerDays":[1,2,4,7,14,30,60],"leitnerUnit":"weeks"}' })
      .run();
    expect(getSetting(db, 'memorization').method).toBe('sm2');
  });
});
