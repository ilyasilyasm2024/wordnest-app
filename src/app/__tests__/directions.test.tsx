import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { setSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

beforeEach(() => {
  mockDb = createTestDb();
  setSetting(mockDb, 'newCardsPerDay', 20, new Date()); // more than the 8 cards here
});

const WORDS: [string, string][] = [
  ['apple', 'pomme'],
  ['pear', 'poire'],
  ['plum', 'prune'],
  ['cherry', 'cerise'],
];

function deckWith(studyDirection: 'forward' | 'reverse' | 'both', words = WORDS) {
  const deck = createDeck(
    mockDb,
    { name: 'Fruits', sourceLang: 'en', targetLang: 'fr', studyDirection },
    new Date(),
  );
  words.forEach(([term, translation], i) =>
    createCard(
      mockDb,
      deck.id,
      { term, translation },
      new Date(Date.now() - (words.length - i) * 1000),
    ),
  );
  return deck;
}

describe('Study direction', () => {
  it('can be chosen in the deck form', async () => {
    const deck = deckWith('forward');
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('study-count')).toHaveTextContent('4 cards to study');
    await fireEvent.press(screen.getByTestId('edit-deck'));
    expect(await screen.findByTestId('deck-direction-forward')).toBeSelected();
    expect(screen.getByTestId('deck-direction-forward')).toHaveTextContent('English → French');
    expect(screen.getByTestId('deck-direction-reverse')).toHaveTextContent('French → English');
    await fireEvent.press(screen.getByTestId('deck-direction-both'));
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(await screen.findByTestId('study-count')).toHaveTextContent('8 cards to study');
  });

  it('reverse flashcards show the translation first', async () => {
    const deck = deckWith('reverse', [['apple', 'pomme']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('card-front-term')).toHaveTextContent('pomme');
    await fireEvent.press(screen.getByTestId('show-answer'));
    expect(screen.getByTestId('card-back-translation')).toHaveTextContent('apple');
  });

  it('reverse multiple choice offers terms as answers', async () => {
    const deck = deckWith('reverse');
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    const prompt = (await screen.findByTestId('choice-term')).props.children as string;
    expect(WORDS.map(([, fr]) => fr)).toContain(prompt);
    const texts = [0, 1, 2, 3].map(
      (i) => screen.getByTestId(`choice-option-${i}-text`).props.children,
    );
    expect(texts.sort()).toEqual(WORDS.map(([en]) => en).sort());
  });

  it('reverse writing asks for the translation', async () => {
    const deck = deckWith('reverse', [['apple', 'pomme']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    expect(await screen.findByTestId('write-prompt')).toHaveTextContent('apple');
    expect(screen.getByText('Type the translation')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('write-input'), 'pomme');
    await fireEvent.press(screen.getByTestId('write-check'));
    expect(screen.getByTestId('write-feedback')).toHaveTextContent('Correct!');
  });

  it('"both" studies each word in both directions, logged separately', async () => {
    const deck = deckWith('both', [['apple', 'pomme']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}` });
    expect(await screen.findByTestId('remaining-new')).toHaveTextContent('2 new');
    const fronts: string[] = [];
    while (!screen.queryByTestId('study-summary')) {
      fronts.push((await screen.findByTestId('card-front-term')).props.children as string);
      await fireEvent.press(screen.getByTestId('show-answer'));
      await fireEvent.press(screen.getByTestId('rate-easy'));
    }
    expect(fronts.sort()).toEqual(['apple', 'pomme']);
    const directions = mockDb
      .select()
      .from(reviewLogs)
      .all()
      .map((l) => l.direction)
      .sort();
    expect(directions).toEqual(['forward', 'reverse']);
  });
});
