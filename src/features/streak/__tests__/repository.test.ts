import { setSetting } from '@/features/settings/repository';
import { createTestDb, fixedNow, makeCard, makeDeck, makeReviewLog } from '@/test-utils';

import { getDailyProgress } from '../repository';

const DAY = 86_400_000;

describe('getDailyProgress', () => {
  it('uses the review logs and the daily goal setting', () => {
    const db = createTestDb();
    const card = makeCard(db, { deckId: makeDeck(db).id });
    setSetting(db, 'dailyGoal', 5, fixedNow());
    for (let i = 0; i < 5; i += 1)
      makeReviewLog(db, { cardId: card.id, reviewedAt: fixedNow(-DAY + i) });
    for (let i = 0; i < 3; i += 1) makeReviewLog(db, { cardId: card.id, reviewedAt: fixedNow(i) });

    expect(getDailyProgress(db, fixedNow(1000))).toEqual({
      today: 3,
      goal: 5,
      goalMet: false,
      remaining: 2,
      currentStreak: 1,
      longestStreak: 1,
    });
  });
});
