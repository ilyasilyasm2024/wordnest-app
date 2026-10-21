import { eq } from 'drizzle-orm';

import { cardProgress } from '@/db/schema';
import { createCard, listCards } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getCardTags, setCardTags } from '@/features/tags/repository';
import { createTestDb, fixedNow } from '@/test-utils';

import { parseDeckPackage } from '../deckPackage';
import { buildDeckPackage, importDeckPackage } from '../repository';

const now = fixedNow();

describe('share repository', () => {
  it('a deck sent to a friend arrives as a fresh copy with its words and tags', () => {
    const me = createTestDb();
    const deck = createDeck(
      me,
      { name: 'Kitchen', sourceLang: 'en', targetLang: 'fr', studyDirection: 'both' },
      now,
    );
    const knife = createCard(
      me,
      deck.id,
      { term: 'knife', translation: 'couteau', example: 'A knife.' },
      now,
    );
    setCardTags(me, knife.id, ['tools'], now);
    me.update(cardProgress)
      .set({ state: 'review', intervalDays: 30 })
      .where(eq(cardProgress.cardId, knife.id))
      .run();

    const text = buildDeckPackage(me, deck.id, now)!;
    const parsed = parseDeckPackage(text);
    expect(parsed.ok).toBe(true);

    const friend = createTestDb();
    const copy = importDeckPackage(friend, parsed.ok ? parsed.value : (null as never), now);
    expect(copy).toMatchObject({
      name: 'Kitchen',
      sourceLang: 'en',
      targetLang: 'fr',
      studyDirection: 'both',
    });
    const [word] = listCards(friend, copy.id);
    expect(word).toMatchObject({ term: 'knife', translation: 'couteau', example: 'A knife.' });
    expect(getCardTags(friend, word.id).map((t) => t.name)).toEqual(['tools']);
    expect(
      friend
        .select()
        .from(cardProgress)
        .all()
        .every((p) => p.state === 'new'),
    ).toBe(true);
    expect(friend.select().from(cardProgress).all()).toHaveLength(2); // both directions
  });

  it('nothing to share for a missing deck', () => {
    expect(buildDeckPackage(createTestDb(), 'nope', now)).toBeNull();
  });
});
