import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createTestDb, makeDeck } from '@/test-utils';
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
});

const WORDS: [string, string][] = [
  ['apple', 'pomme'],
  ['pear', 'poire'],
  ['plum', 'prune'],
  ['cherry', 'cerise'],
  ['melon', 'melon jaune'],
];
const translationOf = (term: string) => WORDS.find(([t]) => t === term)![1];

function deckWith(words: [string, string][]) {
  const deck = makeDeck(mockDb);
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

/** The option buttons and their labels. */
function options() {
  return [0, 1, 2, 3].map((i) => {
    const button = screen.getByTestId(`choice-option-${i}`);
    const text = screen.getByTestId(`choice-option-${i}-text`).props.children as string;
    return { button, text };
  });
}

async function answer(correct: boolean) {
  const term = (await screen.findByTestId('choice-term')).props.children as string;
  const target = translationOf(term);
  const option = options().find((o) => (o.text === target) === correct)!;
  await fireEvent.press(option.button);
  return { term, target };
}

describe('Multiple choice mode', () => {
  it('asks for more cards in the picker below 4 cards', async () => {
    const small = deckWith(WORDS.slice(0, 3));
    await renderRouter(appRoutes, { initialUrl: `/deck/${small.id}` });
    expect(await screen.findByTestId('mode-option-choice')).toBeDisabled();
    expect(screen.getByTestId('mode-option-choice-reason')).toHaveTextContent(
      'Needs at least 4 cards',
    );
  });

  it('can be picked with 4+ cards and starts a multiple-choice session', async () => {
    const big = deckWith(WORDS);
    await renderRouter(appRoutes, { initialUrl: `/deck/${big.id}` });
    await fireEvent.press(await screen.findByTestId('mode-option-choice'));
    expect(screen.getByTestId('mode-option-choice')).toBeSelected();
    await fireEvent.press(screen.getByTestId('study-deck'));
    expect(await screen.findByTestId('study-mode-choice')).toBeOnTheScreen();
  });

  it('shows the word and 4 options including the right translation', async () => {
    const deck = deckWith(WORDS);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    const term = (await screen.findByTestId('choice-term')).props.children as string;
    const texts = options().map((o) => o.text);
    expect(texts).toHaveLength(4);
    expect(new Set(texts).size).toBe(4);
    expect(texts).toContain(translationOf(term));
  });

  it('a right answer shows "Correct!", then Continue rates it and moves on', async () => {
    const deck = deckWith(WORDS);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    const { term } = await answer(true);
    expect(screen.getByTestId('choice-feedback')).toHaveTextContent('Correct!');
    for (const { button } of options()) expect(button).toBeDisabled();

    await fireEvent.press(screen.getByTestId('choice-continue'));
    expect(screen.getByTestId('choice-term')).not.toHaveTextContent(term);
    const [log] = mockDb.select().from(reviewLogs).all();
    expect(log).toMatchObject({ mode: 'choice', rating: 'good' }); // instant, but choice is capped at Good
  });

  it('a wrong answer shows the right one, rates "again" and the word is offered again at the end', async () => {
    const deck = deckWith(WORDS);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    const { term, target } = await answer(false);
    expect(screen.getByTestId('choice-feedback')).toHaveTextContent(
      `Not quite — the answer is “${target}”`,
    );
    await fireEvent.press(screen.getByTestId('choice-continue'));
    expect(mockDb.select().from(reviewLogs).all()[0]).toMatchObject({
      mode: 'choice',
      rating: 'again',
    });

    // The other words come first; the missed one is offered again at the end.
    while (!screen.queryByTestId('study-summary')) {
      await answer(true);
      await fireEvent.press(screen.getByTestId('choice-continue'));
    }
    await fireEvent.press(screen.getByTestId('study-retry'));
    expect(await screen.findByTestId('choice-term')).toHaveTextContent(term);
  });

  it('completes a whole session to the summary', async () => {
    const deck = deckWith(WORDS);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    while (!screen.queryByTestId('study-summary')) {
      await answer(true);
      await fireEvent.press(screen.getByTestId('choice-continue'));
    }
    expect(screen.getByTestId('summary-cards')).toHaveTextContent('5');
    expect(screen.getByTestId('summary-accuracy')).toHaveTextContent('100%');
  });
  it('options and answer details (picture, example) share one scrollable column, without overlap', async () => {
    const deck = makeDeck(mockDb);
    WORDS.forEach(([term, translation], i) =>
      createCard(
        mockDb,
        deck.id,
        {
          term,
          translation,
          example: `An example with ${term}.`,
          imageUri: 'file:///document/card-images/x.jpg',
        },
        new Date(Date.now() - (WORDS.length - i) * 1000),
      ),
    );
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=choice` });
    await answer(true);
    const column = within(screen.getByTestId('choice-scroll'));
    expect(column.getByTestId('choice-option-3')).toBeOnTheScreen();
    expect(column.getByTestId('choice-feedback')).toHaveTextContent('Correct!');
    expect(column.getByText(/An example with/)).toBeOnTheScreen();
    expect(column.getByTestId('choice-continue')).toBeOnTheScreen();
  });
});
