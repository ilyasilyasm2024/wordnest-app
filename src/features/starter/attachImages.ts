import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { Asset } from 'expo-asset';

import { cards } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { copyIntoCardImages } from '@/features/cards/images';

import { wordIn, type StarterDeck, type StarterLanguage } from './decks';
import { STARTER_IMAGES } from './images';

const pairKey = (term: string, translation: string) => `${term}\u0000${translation}`;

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
    const asset = Asset.fromModule(module);
    await asset.downloadAsync();
    const uri = await copyIntoCardImages(asset.localUri ?? asset.uri, 'webp');
    // The picture stays on this phone (sync never sends imageUri), so updatedAt is not bumped.
    db.update(cards).set({ imageUri: uri }).where(eq(cards.id, card.id)).run();
    attached += 1;
  }
  return attached;
}
