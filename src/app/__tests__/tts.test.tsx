import * as Speech from 'expo-speech';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { reviewLogs } from '@/db/schema';
import { createCard } from '@/features/cards/repository';
import { createDeck } from '@/features/decks/repository';
import { getSetting, setSetting } from '@/features/settings/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { openSection } from '@/test-utils/settings';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});

const speakMock = jest.mocked(Speech.speak);

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

function deck(sourceLang = 'en', targetLang = 'fr') {
  const d = createDeck(mockDb, { name: 'D', sourceLang, targetLang }, new Date());
  const card = createCard(
    mockDb,
    d.id,
    { term: 'apple', translation: 'pomme' },
    new Date(Date.now() - 1000),
  );
  return { deck: d, card };
}

const lastSpoken = () => speakMock.mock.calls.at(-1);

describe('Pronunciation', () => {
  it('flashcards: speaker buttons read the prompt and the answer in their languages', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}` });
    await fireEvent.press(await screen.findByTestId('speak-prompt'));
    await waitFor(() =>
      expect(lastSpoken()).toEqual([
        'apple',
        expect.objectContaining({ language: 'en-US', rate: 1 }),
      ]),
    );
    await fireEvent.press(screen.getByTestId('show-answer'));
    await fireEvent.press(screen.getByTestId('speak-answer'));
    await waitFor(() => expect(lastSpoken()?.[0]).toBe('pomme'));
    expect(lastSpoken()?.[1]).toMatchObject({ language: 'fr-FR' });
  });

  it('uses the speed chosen in Settings', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: '/settings' });
    await openSection('pronunciation');
    await fireEvent.press(await screen.findByTestId('tts-rate-slow'));
    expect(getSetting(mockDb, 'ttsRate')).toBe('slow');
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}` });
    await fireEvent.press(await screen.findByTestId('speak-prompt'));
    await waitFor(() => expect(lastSpoken()?.[1]).toMatchObject({ rate: 0.75 }));
  });

  it('auto-plays the prompt when enabled, not otherwise', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}` });
    await screen.findByTestId('card-front-term');
    expect(speakMock).not.toHaveBeenCalled();
  });

  it('auto-play reads the prompt as soon as the card appears', async () => {
    const { deck: d } = deck();
    setSetting(mockDb, 'ttsAutoPlay', true, new Date());
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}` });
    await screen.findByTestId('card-front-term');
    expect(lastSpoken()?.[0]).toBe('apple');
  });

  it('explains when the device has no voice for the language', async () => {
    const { deck: d } = deck('ja', 'fr');
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}` });
    await fireEvent.press(await screen.findByTestId('speak-prompt'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith(
        'No voice available',
        expect.stringContaining('Japanese'),
      ),
    );
    expect(speakMock).not.toHaveBeenCalled();
  });

  it('card editor and card rows have speaker buttons for the word', async () => {
    const { deck: d, card } = deck();
    await renderRouter(appRoutes, { initialUrl: `/deck/${d.id}` });
    await fireEvent.press(await screen.findByTestId(`card-row-${card.id}-speak`));
    await waitFor(() => expect(lastSpoken()?.[0]).toBe('apple'));
    await fireEvent.press(screen.getByTestId(`card-row-${card.id}`));
    await fireEvent.press(await screen.findByTestId('card-speak-term'));
    await waitFor(() => expect(speakMock).toHaveBeenCalledTimes(2));
  });
});

describe('Listening mode', () => {
  it('plays the word on arrival, replays it, and accepts what was heard', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}&mode=listen` });
    await screen.findByTestId('study-mode-listen');
    expect(lastSpoken()).toEqual(['apple', expect.objectContaining({ language: 'en-US' })]);

    await fireEvent.press(screen.getByTestId('listen-replay'));
    expect(speakMock).toHaveBeenCalledTimes(2);
    await fireEvent.changeText(screen.getByTestId('listen-input'), 'apple');
    await fireEvent.press(screen.getByTestId('listen-check'));
    expect(screen.getByTestId('listen-feedback')).toHaveTextContent('Correct!');
    await fireEvent.press(screen.getByTestId('listen-continue'));
    expect(mockDb.select().from(reviewLogs).all()[0]).toMatchObject({
      mode: 'listen',
      rating: 'easy',
    });
  });

  it('slow replay plays at half speed and makes a right answer Hard', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}&mode=listen` });
    await fireEvent.press(await screen.findByTestId('listen-slow'));
    expect(lastSpoken()?.[1]).toMatchObject({ rate: 0.5 });
    await fireEvent.changeText(screen.getByTestId('listen-input'), 'apple');
    await fireEvent.press(screen.getByTestId('listen-check'));
    await fireEvent.press(screen.getByTestId('listen-continue'));
    expect(mockDb.select().from(reviewLogs).all()[0]).toMatchObject({ rating: 'hard' });
  });

  it('a wrong answer shows the word', async () => {
    const { deck: d } = deck();
    await renderRouter(appRoutes, { initialUrl: `/study?deckId=${d.id}&mode=listen` });
    await fireEvent.changeText(await screen.findByTestId('listen-input'), 'apricot');
    await fireEvent.press(screen.getByTestId('listen-check'));
    expect(screen.getByTestId('listen-feedback')).toHaveTextContent('The answer is “apple”');
  });
});
