import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';

import { cards, cardTags, decks, tags, type Tag } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { newId } from '@/lib/id';
import { normalizeForCompare } from '@/lib/text';

export const TAG_NAME_MAX_LENGTH = 30;

export type TagWithCount = Tag & { cardCount: number };

/** Tag names are stored trimmed with single spaces; compared case-insensitively. */
export function cleanTagName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, TAG_NAME_MAX_LENGTH);
}

/** All tags, A–Z, with the number of live cards using each. */
export function listTags(db: AppDatabase): TagWithCount[] {
  return db
    .select({ tag: tags, cardCount: count(cards.id) })
    .from(tags)
    .leftJoin(cardTags, eq(cardTags.tagId, tags.id))
    .leftJoin(cards, and(eq(cards.id, cardTags.cardId), isNull(cards.deletedAt)))
    .groupBy(tags.id)
    .orderBy(asc(sql`lower(${tags.name})`))
    .all()
    .map(({ tag, cardCount }) => ({ ...tag, cardCount }));
}

export function findTagByName(db: AppDatabase, name: string): Tag | undefined {
  const target = normalizeForCompare(cleanTagName(name));
  return db
    .select()
    .from(tags)
    .all()
    .find((tag) => normalizeForCompare(tag.name) === target);
}

/** Returns the existing tag with that name (any case) or creates it. Blank names are rejected. */
export function getOrCreateTag(db: AppDatabase, name: string, now: Date): Tag {
  const clean = cleanTagName(name);
  if (!clean) throw new Error('Tag name is empty');
  const existing = findTagByName(db, clean);
  if (existing) return existing;
  return db
    .insert(tags)
    .values({ id: newId(), name: clean, createdAt: now, updatedAt: now })
    .returning()
    .get();
}

export type RenameResult = { status: 'renamed'; tag: Tag } | { status: 'duplicate' | 'empty' };

export function renameTag(db: AppDatabase, id: string, name: string, now: Date): RenameResult {
  const clean = cleanTagName(name);
  if (!clean) return { status: 'empty' };
  const other = findTagByName(db, clean);
  if (other && other.id !== id) return { status: 'duplicate' };
  const tag = db
    .update(tags)
    .set({ name: clean, updatedAt: now })
    .where(eq(tags.id, id))
    .returning()
    .get();
  return tag ? { status: 'renamed', tag } : { status: 'empty' };
}

export function setTagColor(db: AppDatabase, id: string, color: string | null, now: Date): void {
  db.update(tags).set({ color, updatedAt: now }).where(eq(tags.id, id)).run();
}

/** Deletes a tag and its links; the cards themselves are untouched. */
export function deleteTag(db: AppDatabase, id: string): void {
  db.delete(tags).where(eq(tags.id, id)).run();
}

/** Replaces a card's tags with `names` (creating missing tags), in one transaction. */
export function setCardTags(db: AppDatabase, cardId: string, names: readonly string[], now: Date) {
  db.transaction((tx) => {
    const ids = [
      ...new Set(
        names
          .map(cleanTagName)
          .filter(Boolean)
          .map((name) => getOrCreateTag(tx, name, now).id),
      ),
    ];
    tx.delete(cardTags).where(eq(cardTags.cardId, cardId)).run();
    if (ids.length > 0) {
      tx.insert(cardTags)
        .values(ids.map((tagId) => ({ cardId, tagId })))
        .run();
    }
  });
}

export function getCardTags(db: AppDatabase, cardId: string): Tag[] {
  return db
    .select({ tag: tags })
    .from(cardTags)
    .innerJoin(tags, eq(tags.id, cardTags.tagId))
    .where(eq(cardTags.cardId, cardId))
    .orderBy(asc(sql`lower(${tags.name})`))
    .all()
    .map(({ tag }) => tag);
}

/** Tags of every live card of a deck (or of all decks), keyed by card id. */
export function getTagsByCard(db: AppDatabase, deckId?: string): Map<string, Tag[]> {
  const rows = db
    .select({ cardId: cardTags.cardId, tag: tags })
    .from(cardTags)
    .innerJoin(tags, eq(tags.id, cardTags.tagId))
    .innerJoin(cards, eq(cards.id, cardTags.cardId))
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(
      and(
        isNull(cards.deletedAt),
        isNull(decks.deletedAt),
        deckId ? eq(cards.deckId, deckId) : undefined,
      ),
    )
    .orderBy(asc(sql`lower(${tags.name})`))
    .all();
  const byCard = new Map<string, Tag[]>();
  for (const { cardId, tag } of rows) byCard.set(cardId, [...(byCard.get(cardId) ?? []), tag]);
  return byCard;
}

/** Tags used by live cards of a deck (for the "study only…" filter), A–Z. */
export function getDeckTags(db: AppDatabase, deckId: string): Tag[] {
  const seen = new Map<string, Tag>();
  for (const list of getTagsByCard(db, deckId).values())
    list.forEach((tag) => seen.set(tag.id, tag));
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Card ids having the tag (used to filter study queues). */
export function cardIdsWithTag(db: AppDatabase, tagId: string): string[] {
  return db
    .select({ cardId: cardTags.cardId })
    .from(cardTags)
    .where(eq(cardTags.tagId, tagId))
    .all()
    .map((row) => row.cardId);
}
