import { cards, cardTags, tags } from '@/db/schema';
import { createCard, deleteCard } from '@/features/cards/repository';
import { getStudyQueue } from '@/features/study/repository';
import { createTestDb, fixedNow, makeDeck } from '@/test-utils';

import {
  cleanTagName,
  deleteTag,
  getCardTags,
  getDeckTags,
  getOrCreateTag,
  getTagsByCard,
  listTags,
  renameTag,
  setCardTags,
  TAG_NAME_MAX_LENGTH,
} from '../repository';

const now = fixedNow();

function setup() {
  const db = createTestDb();
  const deck = makeDeck(db);
  const add = (term: string) => createCard(db, deck.id, { term, translation: term }, now);
  return { db, deck, add };
}

describe('tag names', () => {
  it('are trimmed, single-spaced and length-limited', () => {
    expect(cleanTagName('  irregular   verbs ')).toBe('irregular verbs');
    expect(cleanTagName('x'.repeat(50))).toHaveLength(TAG_NAME_MAX_LENGTH);
  });

  it('are unique case-insensitively: the existing tag is reused', () => {
    const { db } = setup();
    const verbs = getOrCreateTag(db, 'Verbs', now);
    expect(getOrCreateTag(db, ' verbs ', now).id).toBe(verbs.id);
    expect(db.select().from(tags).all()).toHaveLength(1);
    expect(() => getOrCreateTag(db, '   ', now)).toThrow();
  });
});

describe('card tags', () => {
  it('replaces a card tags, creating missing ones and ignoring duplicates/blanks', () => {
    const { db, add } = setup();
    const card = add('apple');
    setCardTags(db, card.id, ['food', 'Fruit', 'FOOD', ' '], now);
    expect(getCardTags(db, card.id).map((t) => t.name)).toEqual(['food', 'Fruit']);

    setCardTags(db, card.id, ['fruit', 'red'], now);
    expect(getCardTags(db, card.id).map((t) => t.name)).toEqual(['Fruit', 'red']);
    setCardTags(db, card.id, [], now);
    expect(getCardTags(db, card.id)).toEqual([]);
  });

  it('lists tags with live card counts, A–Z', () => {
    const { db, add } = setup();
    const a = add('a');
    const b = add('b');
    setCardTags(db, a.id, ['zebra', 'apple'], now);
    setCardTags(db, b.id, ['apple'], now);
    deleteCard(db, b.id, now);
    getOrCreateTag(db, 'unused', now);
    expect(listTags(db).map((t) => [t.name, t.cardCount])).toEqual([
      ['apple', 1],
      ['unused', 0],
      ['zebra', 1],
    ]);
  });

  it('groups tags per card and per deck, without deleted cards', () => {
    const { db, deck, add } = setup();
    const a = add('a');
    const gone = add('gone');
    setCardTags(db, a.id, ['verbs'], now);
    setCardTags(db, gone.id, ['old'], now);
    deleteCard(db, gone.id, now);
    expect([...getTagsByCard(db, deck.id).keys()]).toEqual([a.id]);
    expect(getDeckTags(db, deck.id).map((t) => t.name)).toEqual(['verbs']);
  });
});

describe('managing tags', () => {
  it('renames, refusing duplicates (any case) and blank names', () => {
    const { db } = setup();
    const verbs = getOrCreateTag(db, 'verbs', now);
    getOrCreateTag(db, 'food', now);
    expect(renameTag(db, verbs.id, 'Food', now)).toEqual({ status: 'duplicate' });
    expect(renameTag(db, verbs.id, '  ', now)).toEqual({ status: 'empty' });
    expect(renameTag(db, verbs.id, 'Verbs', now)).toMatchObject({
      status: 'renamed',
      tag: { name: 'Verbs' },
    });
  });

  it('deleting a tag removes its links but keeps the cards', () => {
    const { db, add } = setup();
    const card = add('apple');
    setCardTags(db, card.id, ['food'], now);
    deleteTag(db, getCardTags(db, card.id)[0].id);
    expect(db.select().from(cardTags).all()).toEqual([]);
    expect(db.select().from(cards).all()).toHaveLength(1);
  });
});

describe('studying one tag', () => {
  it('limits the queue to cards with the tag (new and due)', () => {
    const { db, deck, add } = setup();
    const verb = add('run');
    const noun = add('table');
    setCardTags(db, verb.id, ['verbs'], now);
    setCardTags(db, noun.id, ['nouns'], now);
    const verbsTag = getCardTags(db, verb.id)[0];
    expect(
      getStudyQueue(db, { deckId: deck.id, tagId: verbsTag.id }, now).map((i) => i.cardId),
    ).toEqual([verb.id]);
    expect(getStudyQueue(db, { deckId: deck.id }, now)).toHaveLength(2);
    expect(getStudyQueue(db, { tagId: verbsTag.id }, now)).toHaveLength(1);
  });
});
