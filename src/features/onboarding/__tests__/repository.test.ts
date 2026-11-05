import { createDeck, deleteDeck, listDecks } from '@/features/decks/repository';
import { listCards } from '@/features/cards/repository';
import { getSetting } from '@/features/settings/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { completeOnboarding, shouldOpenOnboarding, skipOnboarding } from '../repository';

const now = fixedNow();

describe('shouldOpenOnboarding', () => {
  it('opens on a fresh install', () => {
    expect(shouldOpenOnboarding(createTestDb())).toBe(true);
  });

  it('never again once done or skipped', () => {
    const db = createTestDb();
    skipOnboarding(db, now);
    expect(shouldOpenOnboarding(db)).toBe(false);
  });

  it('not for people updating who already have decks', () => {
    const db = createTestDb();
    createDeck(db, { name: 'Mine', sourceLang: 'en', targetLang: 'fr' }, now);
    expect(shouldOpenOnboarding(db)).toBe(false);
  });

  it('deleted decks do not count', () => {
    const db = createTestDb();
    const deck = createDeck(db, { name: 'Gone', sourceLang: 'en', targetLang: 'fr' }, now);
    deleteDeck(db, deck.id, now);
    expect(shouldOpenOnboarding(db)).toBe(true);
  });
});

describe('completeOnboarding', () => {
  it('saves the goal, adds the starter deck and marks it done', () => {
    const db = createTestDb();
    const deck = completeOnboarding(
      db,
      { dailyGoal: 30, starter: { source: 'en', target: 'fr' }, uiLanguage: 'fr' },
      now,
    );
    expect(getSetting(db, 'dailyGoal')).toBe(30);
    expect(getSetting(db, 'onboardingDone')).toBe(true);
    expect(deck?.name).toBe('Anglais A1 · Salutations');
    expect(deck?.targetLang).toBe('fr');
    expect(listCards(db, deck!.id)).toHaveLength(21);
  });

  it('can finish without a starter deck', () => {
    const db = createTestDb();
    expect(
      completeOnboarding(db, { dailyGoal: 20, starter: null, uiLanguage: 'en' }, now),
    ).toBeNull();
    expect(listDecks(db)).toEqual([]);
    expect(shouldOpenOnboarding(db)).toBe(false);
  });
});
