import { and, eq, isNull } from 'drizzle-orm';
import { Asset } from 'expo-asset';

import { cards } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { copyIntoCardImages } from '@/features/cards/images';

import type { StarterDeck } from './decks';
import { STARTER_IMAGES } from './images';

/**
 * Gives the cards of a just-added starter deck their bundled pictures (copied into the card
 * pictures folder, like a picture the user picked). Runs after the deck exists, so adding a deck
 * stays instant; cards that already have a picture are left alone. Returns how many got one.
 */
export async function attachStarterImages(
  db: AppDatabase,
  deckId: string,
  starter: StarterDeck,
): Promise<number> {
  const pictureOf = new Map(
    starter.cards.filter((card) => card.image).map((card) => [card.term, card.image!]),
  );
  const targets = db
    .select({ id: cards.id, term: cards.term })
    .from(cards)
    .where(and(eq(cards.deckId, deckId), isNull(cards.imageUri), isNull(cards.deletedAt)))
    .all();
  let attached = 0;
  for (const card of targets) {
    const module = STARTER_IMAGES[pictureOf.get(card.term) ?? ''];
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
