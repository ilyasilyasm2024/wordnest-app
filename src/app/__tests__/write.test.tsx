import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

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

const lastLog = () => mockDb.select().from(reviewLogs).all().at(-1);

async function type(text: string) {
  await fireEvent.changeText(await screen.findByTestId('write-input'), text);
  await fireEvent.press(screen.getByTestId('write-check'));
}

describe('Write mode', () => {
  it('shows the translation and accepts the right word (case/space-insensitive)', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    expect(await screen.findByTestId('write-prompt')).toHaveTextContent('تفاحة');
    expect(screen.getByTestId('write-check')).toBeDisabled();

    await type(' Apple ');
    expect(screen.getByTestId('write-feedback')).toHaveTextContent('Correct!');
    expect(screen.queryByTestId('write-diff')).toBeNull();
    await fireEvent.press(screen.getByTestId('write-continue'));
    expect(lastLog()).toMatchObject({ mode: 'write', rating: 'easy' });
  });

  it('a small typo is "almost": accepted as Hard, with the spelling shown', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    await type('aple');
    expect(screen.getByTestId('write-feedback')).toHaveTextContent(
      'Almost! Watch the spelling: “apple”',
    );
    expect(screen.getByTestId('write-diff')).toHaveTextContent('apple');
    expect(screen.getByTestId('write-you-wrote')).toHaveTextContent('You wrote: aple');
    await fireEvent.press(screen.getByTestId('write-continue'));
    expect(lastLog()).toMatchObject({ rating: 'hard' });
  });

  it('a wrong answer shows the right word and rates Again', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    await type('banana');
    expect(screen.getByTestId('write-feedback')).toHaveTextContent('The answer is “apple”');
    expect(screen.getByTestId('write-input')).not.toBeEnabled();
    await fireEvent.press(screen.getByTestId('write-continue'));
    expect(lastLog()).toMatchObject({ rating: 'again' });
  });

  it('hints reveal letters and make a right answer count as Hard', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    await fireEvent.press(await screen.findByTestId('write-hint'));
    expect(screen.getByTestId('write-input')).toHaveDisplayValue('a');
    await fireEvent.press(screen.getByTestId('write-hint'));
    expect(screen.getByTestId('write-input')).toHaveDisplayValue('ap');
    await type('apple');
    await fireEvent.press(screen.getByTestId('write-continue'));
    expect(lastLog()).toMatchObject({ rating: 'hard' });
  });

  it('accepts alternatives and completes a session', async () => {
    const deck = deckWith([
      ['car, automobile', 'سيارة'],
      ['house', 'منزل'],
    ]);
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${deck.id}&mode=write` });
    await type('automobile');
    expect(screen.getByTestId('write-feedback')).toHaveTextContent('Correct!');
    await fireEvent.press(screen.getByTestId('write-continue'));
    await type('house');
    await fireEvent.press(screen.getByTestId('write-continue'));
    expect(await screen.findByTestId('study-summary')).toBeOnTheScreen();
  });

  it('is enabled in the mode picker', async () => {
    const deck = deckWith([['apple', 'تفاحة']]);
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    expect(await screen.findByTestId('mode-option-write')).toBeEnabled();
  });
});
