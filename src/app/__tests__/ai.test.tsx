import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { AppDatabase } from '@/db';
import { getSupabase } from '@/features/account/client';
import { listCards } from '@/features/cards/repository';
import { createDeck, listDecks } from '@/features/decks/repository';
import { createTestDb } from '@/test-utils';
import { appRoutes } from '@/test-utils/appRoutes';
import { fakeSession, fakeSupabase } from '@/test-utils/fakeSupabase';

let mockDb: AppDatabase;
jest.mock('@/db/DatabaseGate', () => {
  const { createElement } = jest.requireActual('react');
  const { DbProvider } = jest.requireActual('@/db/DbProvider');
  return {
    DatabaseGate: ({ children }: { children: unknown }) =>
      createElement(DbProvider, { db: mockDb }, children),
  };
});
// Keep background sync out of these tests.
jest.mock('@/features/sync/hooks', () => ({
  ...jest.requireActual('@/features/sync/hooks'),
  useSyncRunner: () => {},
}));

const mockedGetSupabase = jest.mocked(getSupabase);

beforeEach(() => {
  mockDb = createTestDb();
});
// These tests cover AI through the account (server AI enabled in this build).
beforeAll(() => {
  process.env.EXPO_PUBLIC_AI_SERVER = 'true';
});
afterAll(() => {
  delete process.env.EXPO_PUBLIC_AI_SERVER;
});
afterEach(() => mockedGetSupabase.mockReturnValue(null));

function signedIn() {
  const fake = fakeSupabase(fakeSession());
  mockedGetSupabase.mockReturnValue(fake.client);
  return fake;
}

describe('AI assist in the card editor', () => {
  it('when AI is off, the ✨ buttons explain it and open Settings → AI assistant', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Open Settings')?.onPress?.();
    });
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('ai-suggest'));
    expect(alert).toHaveBeenCalledWith(
      'AI is off',
      expect.stringContaining('Settings'),
      expect.any(Array),
    );
    expect(await screen.findByTestId('screen-settings')).toBeOnTheScreen();
    expect(screen.getByTestId('ai-provider-gemini')).toBeOnTheScreen(); // AI section opened
    alert.mockRestore();
  });

  it('suggests a translation + example; Use fills the form, the user saves', async () => {
    const fake = signedIn();
    fake.functions.invoke.mockResolvedValueOnce({
      data: {
        result: {
          translation: 'pomme',
          example: 'I eat an apple.',
          exampleTranslation: 'Je mange une pomme.',
        },
      },
      error: null,
    });
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    expect(await screen.findByTestId('ai-suggest')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('ai-suggest'));
    expect(await screen.findByTestId('ai-suggestion-translation')).toHaveTextContent('pomme');
    expect(listCards(mockDb, deck.id)).toEqual([]); // nothing saved by the AI
    expect(fake.functions.invoke).toHaveBeenCalledWith('ai-assist', {
      body: { action: 'suggestTranslation', term: 'apple', sourceLang: 'en', targetLang: 'fr' },
    });

    await fireEvent.press(screen.getByTestId('ai-use-suggestion'));
    expect(screen.getByTestId('card-translation-input')).toHaveDisplayValue('pomme');
    expect(screen.getByTestId('card-example-input')).toHaveDisplayValue('I eat an apple.');
    await fireEvent.press(screen.getByTestId('card-save'));
    await waitFor(() =>
      expect(listCards(mockDb, deck.id)).toEqual([
        expect.objectContaining({
          term: 'apple',
          translation: 'pomme',
          example: 'I eat an apple.',
        }),
      ]),
    );
  });

  it('shows a clear error', async () => {
    const fake = signedIn();
    fake.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        context: new Response('{"error":"rateLimited"}', { status: 429 }),
      },
    });
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('ai-examples'));
    expect(await screen.findByTestId('ai-error')).toHaveTextContent(/today's AI limit/);
  });
});

describe('Create a deck with AI', () => {
  it('asks to sign in when signed out', async () => {
    await renderRouter(appRoutes, { initialUrl: '/ai-deck' });
    expect(await screen.findByTestId('ai-deck-signed-out')).toBeOnTheScreen();
  });

  it('generates from a topic, lets the user edit and remove words, then saves a deck', async () => {
    const fake = signedIn();
    fake.functions.invoke.mockResolvedValueOnce({
      data: {
        result: {
          cards: [
            { term: 'knife', translation: 'couteau', example: 'A sharp knife.' },
            { term: 'fork', translation: 'fourchete', example: '' },
            { term: 'oven', translation: 'four', example: '' },
          ],
        },
      },
      error: null,
    });
    await renderRouter(appRoutes, { initialUrl: '/ai-deck' });
    await fireEvent.changeText(await screen.findByTestId('ai-topic'), 'Kitchen');
    await fireEvent.press(screen.getByTestId('ai-target-fr'));
    await fireEvent.press(screen.getByTestId('ai-generate'));

    expect(await screen.findByTestId('ai-card-2')).toBeOnTheScreen();
    expect(listDecks(mockDb)).toEqual([]); // preview only
    await fireEvent.changeText(screen.getByTestId('ai-card-1-translation'), 'fourchette');
    await fireEvent.press(screen.getByTestId('ai-card-2-remove'));
    expect(screen.getByTestId('ai-save')).toHaveTextContent(/Save 2 words/);
    await fireEvent.press(screen.getByTestId('ai-save'));

    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({
      name: 'Kitchen',
      sourceLang: 'en',
      targetLang: 'fr',
      cardCount: 2,
    });
    expect(
      listCards(mockDb, deck.id)
        .map((c) => [c.term, c.translation])
        .sort(),
    ).toEqual([
      ['fork', 'fourchette'],
      ['knife', 'couteau'],
    ]);
  });
});

describe('AI decks never repeat words you already have', () => {
  it('adds new words to an existing deck, sending the known words and filtering repeats', async () => {
    const fake = signedIn();
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    const { createCard } = jest.requireActual('@/features/cards/repository');
    createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    fake.functions.invoke
      .mockResolvedValueOnce({
        data: {
          result: {
            cards: [
              { term: 'Door', translation: 'porte', example: '' }, // repeated by the AI
              { term: 'roof', translation: 'toit', example: '' },
            ],
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { result: { cards: [{ term: 'wall', translation: 'mur', example: '' }] } },
        error: null,
      });

    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}` });
    await fireEvent.press(await screen.findByTestId('ai-add-words'));
    expect(await screen.findByTestId('ai-avoid')).toHaveTextContent(/1 word you already have/);
    await fireEvent.changeText(screen.getByTestId('ai-topic'), 'house');
    await fireEvent.press(screen.getByTestId('ai-generate'));

    expect(await screen.findByTestId('ai-card-0-term')).toHaveDisplayValue('roof');
    expect(screen.queryByTestId('ai-card-1')).toBeNull(); // "Door" filtered out
    const first = fake.functions.invoke.mock.calls[0][1] as { body: { exclude: string[] } };
    expect(first.body.exclude).toEqual(['door']);

    await fireEvent.press(screen.getByTestId('ai-more'));
    expect(await screen.findByTestId('ai-card-1-term')).toHaveDisplayValue('wall');
    const second = fake.functions.invoke.mock.calls[1][1] as { body: { exclude: string[] } };
    expect(second.body.exclude).toEqual(['roof', 'door']);

    await fireEvent.press(screen.getByTestId('ai-save'));
    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    expect(
      listCards(mockDb, deck.id)
        .map((c) => c.term)
        .sort(),
    ).toEqual(['door', 'roof', 'wall']);
    expect(listDecks(mockDb)).toHaveLength(1); // added to the deck, no new deck
  });

  it('says so when every suggestion was a word you already have', async () => {
    const fake = signedIn();
    const deck = createDeck(
      mockDb,
      { name: 'House', sourceLang: 'en', targetLang: 'fr' },
      new Date(),
    );
    const { createCard } = jest.requireActual('@/features/cards/repository');
    createCard(mockDb, deck.id, { term: 'door', translation: 'porte' }, new Date());
    fake.functions.invoke.mockResolvedValueOnce({
      data: { result: { cards: [{ term: 'door', translation: 'porte', example: '' }] } },
      error: null,
    });
    await renderRouter(appRoutes, { initialUrl: `/ai-deck?deckId=${deck.id}` });
    await fireEvent.changeText(await screen.findByTestId('ai-topic'), 'house');
    await fireEvent.press(screen.getByTestId('ai-generate'));
    expect(await screen.findByTestId('ai-error')).toHaveTextContent(/No new words/);
  });
});

describe('New deck → fill with AI', () => {
  it('without AI, the new deck form says how to turn it on; creating a deck works as before', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRouter(appRoutes, { initialUrl: '/deck/new' });
    expect(await screen.findByTestId('deck-name-input')).toBeOnTheScreen();
    expect(screen.queryByTestId('new-deck-ai-topic')).toBeNull();
    await fireEvent.press(screen.getByTestId('new-deck-ai-off'));
    expect(alert).toHaveBeenCalledWith('AI is off', expect.any(String), expect.any(Array));
    await fireEvent.changeText(screen.getByTestId('deck-name-input'), 'Plain');
    await fireEvent.press(screen.getByTestId('deck-save'));
    await waitFor(() => expect(listDecks(mockDb).map((d) => d.name)).toEqual(['Plain']));
    alert.mockRestore();
  });

  it('creates the deck, then opens the generator for it with the topic filled in', async () => {
    const fake = signedIn();
    fake.functions.invoke.mockResolvedValueOnce({
      data: { result: { cards: [{ term: 'sofa', translation: 'canapé', example: '' }] } },
      error: null,
    });
    await renderRouter(appRoutes, { initialUrl: '/deck/new' });
    await fireEvent.changeText(await screen.findByTestId('deck-name-input'), 'My house');
    await fireEvent.press(screen.getByTestId('target-lang-fr'));
    await fireEvent.changeText(screen.getByTestId('new-deck-ai-topic'), 'living room');
    expect(screen.getByTestId('deck-save')).toHaveTextContent(/Create & add words with AI/);
    await fireEvent.press(screen.getByTestId('deck-save'));

    expect(await screen.findByTestId('ai-topic')).toHaveDisplayValue('living room');
    const [deck] = listDecks(mockDb);
    expect(deck).toMatchObject({ name: 'My house', cardCount: 0 });
    expect(screen.getByTestId(`ai-to-${deck.id}`)).toBeSelected();
    await fireEvent.press(screen.getByTestId('ai-generate'));
    await fireEvent.press(await screen.findByTestId('ai-save'));
    expect(await screen.findByTestId('screen-deck')).toBeOnTheScreen();
    expect(listCards(mockDb, deck.id).map((c) => c.term)).toEqual(['sofa']);
    expect(listDecks(mockDb)).toHaveLength(1);
  });
});

describe('Signed in without a Gemini key (server AI not enabled)', () => {
  it('says AI is off instead of "not available"', async () => {
    delete process.env.EXPO_PUBLIC_AI_SERVER;
    const fake = signedIn();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('ai-suggest'));
    expect(alert).toHaveBeenCalledWith('AI is off', expect.any(String), expect.any(Array));
    expect(fake.functions.invoke).not.toHaveBeenCalled();
    alert.mockRestore();
    process.env.EXPO_PUBLIC_AI_SERVER = 'true';
  });
});

describe('Reporting AI answers', () => {
  it('a reported suggestion disappears and is sent to ai_reports', async () => {
    const fake = signedIn();
    const insert = jest.fn(async () => ({ error: null }));
    (fake.client as unknown as { from: unknown }).from = jest.fn(() => ({ insert }));
    fake.functions.invoke.mockResolvedValueOnce({
      data: { result: { translation: 'bad word', example: '', exampleTranslation: '' } },
      error: null,
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Offensive or harmful')?.onPress?.();
    });
    const deck = createDeck(mockDb, { name: 'D', sourceLang: 'en', targetLang: 'fr' }, new Date());
    await renderRouter(appRoutes, { initialUrl: `/deck/${deck.id}/card/new` });
    await fireEvent.changeText(await screen.findByTestId('card-term-input'), 'apple');
    await fireEvent.press(screen.getByTestId('ai-suggest'));
    await fireEvent.press(await screen.findByTestId('ai-report-suggestion'));
    expect(screen.queryByTestId('ai-suggestion')).toBeNull();
    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: 'offensive',
          action: 'suggestTranslation',
          input: 'apple',
          output: 'bad word',
        }),
      ),
    );
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Thank you', expect.any(String)));
    alert.mockRestore();
  });

  it('a word in an AI deck preview can be reported and is removed', async () => {
    const fake = signedIn();
    (fake.client as unknown as { from: unknown }).from = jest.fn(() => ({
      insert: jest.fn(async () => ({ error: null })),
    }));
    fake.functions.invoke.mockResolvedValueOnce({
      data: {
        result: {
          cards: [
            { term: 'knife', translation: 'couteau', example: '' },
            { term: 'oops', translation: 'bad', example: '' },
          ],
        },
      },
      error: null,
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Wrong or misleading')?.onPress?.();
    });
    await renderRouter(appRoutes, { initialUrl: '/ai-deck' });
    await fireEvent.changeText(await screen.findByTestId('ai-topic'), 'kitchen');
    await fireEvent.press(screen.getByTestId('ai-generate'));
    await fireEvent.press(await screen.findByTestId('ai-card-1-report'));
    expect(screen.queryByTestId('ai-card-1')).toBeNull();
    expect(screen.getByTestId('ai-card-0-term')).toHaveDisplayValue('knife');
    alert.mockRestore();
  });
});
