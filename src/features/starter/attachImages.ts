import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { Asset } from 'expo-asset';

import { cards, decks } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { copyIntoCardImages } from '@/features/cards/images';

import {
  allStarterTitles,
  STARTER_DECKS,
  STARTER_LANGUAGES,
  wordIn,
  type StarterDeck,
  type StarterLanguage,
} from './decks';
import { STARTER_IMAGES } from './images';

const pairKey = (term: string, translation: string) => `${term}\u0000${translation}`;

const isPlainFile = (uri: string | null): uri is string =>
  !!uri && uri.startsWith('file://') && !uri.startsWith('file:///android_res/');

/**
 * A `file://` path to a bundled picture. In Android store builds an image asset only has a
 * resource name (no scheme) and already counts as "downloaded", so it cannot be copied as is:
 * asking expo-asset to download it again writes a real file into the cache.
 */
async function bundledFileUri(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  if (!isPlainFile(asset.localUri)) asset.downloaded = false;
  await asset.downloadAsync();
  if (!isPlainFile(asset.localUri)) throw new Error(`Bundled picture not on disk: ${asset.uri}`);
  return asset.localUri;
}

/**
 * Gives the cards of a just-added starter deck their bundled pictures (copied into the card
 * pictures folder, like a picture the user picked). Runs after the deck exists, so adding a deck
 * stays instant; cards that already have a picture are left alone. Returns how many got one.
 */
export async function attachStarterImages(
  db: AppDatabase,
  deckId: string,
  starter: StarterDeck,
  source: StarterLanguage,
  target: StarterLanguage,
): Promise<number> {
  // Word + translation → pictures, in deck order (two cards can have the same pair).
  const pictures = new Map<string, string[]>();
  for (const card of starter.cards) {
    if (!card.image) continue;
    const key = pairKey(wordIn(card, source), wordIn(card, target));
    pictures.set(key, [...(pictures.get(key) ?? []), card.image]);
  }
  const targets = db
    .select({ id: cards.id, term: cards.term, translation: cards.translation })
    .from(cards)
    .where(and(eq(cards.deckId, deckId), isNull(cards.imageUri), isNull(cards.deletedAt)))
    .orderBy(asc(cards.createdAt), asc(sql`${cards}.rowid`))
    .all();
  let attached = 0;
  for (const card of targets) {
    const id = pictures.get(pairKey(card.term, card.translation))?.shift();
    const module = id ? STARTER_IMAGES[id] : undefined;
    if (!module) continue;
    try {
      const uri = await copyIntoCardImages(await bundledFileUri(module), 'webp');
      // The picture stays on this phone (sync never sends imageUri), so updatedAt is not bumped.
      db.update(cards).set({ imageUri: uri }).where(eq(cards.id, card.id)).run();
      attached += 1;
    } catch {
      // One missing picture must not cost the others theirs.
    }
  }
  return attached;
}

const isStarterLanguage = (language: string): language is StarterLanguage =>
  (STARTER_LANGUAGES as readonly string[]).includes(language);

/** A starter deck found on the phone, with the languages it was added in. */
export type ExistingStarterDeck = {
  deckId: string;
  starter: StarterDeck;
  source: StarterLanguage;
  target: StarterLanguage;
};

/** The starter decks already on the phone, recognised by their name ("(2)" copies included). */
export function existingStarterDecks(db: AppDatabase): ExistingStarterDeck[] {
  const found: ExistingStarterDeck[] = [];
  const existing = db
    .select({
      id: decks.id,
      name: decks.name,
      sourceLang: decks.sourceLang,
      targetLang: decks.targetLang,
    })
    .from(decks)
    .where(isNull(decks.deletedAt))
    .all();
  for (const deck of existing) {
    const { sourceLang: source, targetLang: target } = deck;
    if (!isStarterLanguage(source) || !isStarterLanguage(target)) continue;
    const name = deck.name.replace(/ \(\d+\)$/, '');
    const starter = STARTER_DECKS.find((s) => allStarterTitles(s, source).includes(name));
    if (starter) found.push({ deckId: deck.id, starter, source, target });
  }
  return found;
}

/**
 * Gives the starter decks already on the phone the pictures they are missing (version 1.3.0 store
 * builds added them without any).
 */
export async function restoreStarterImages(db: AppDatabase): Promise<number> {
  let attached = 0;
  for (const { deckId, starter, source, target } of existingStarterDecks(db)) {
    attached += await attachStarterImages(db, deckId, starter, source, target);
  }
  return attached;
}
