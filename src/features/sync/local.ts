import { and, eq, inArray } from 'drizzle-orm';

import {
  cardProgress,
  cards,
  cardTags,
  decks,
  reviewLogs,
  syncOutbox,
  syncState,
  tags,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { newId } from '@/lib/id';

import type { RemoteRow, SyncTable } from './remote';

/** Local side of sync: the outbox, bookkeeping state and per-table row mapping. */

export type OutboxEntry = { table: SyncTable; key: string; changedAt: number };

const CHUNK = 500;
const ms = (value: Date | null | undefined) => (value ? value.getTime() : null);
const toDate = (value: unknown) =>
  value === null || value === undefined ? null : new Date(Number(value));
const text = (value: unknown) => (value === null || value === undefined ? null : String(value));
const chunks = <T>(items: readonly T[]) =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) =>
    items.slice(i * CHUNK, (i + 1) * CHUNK),
  );
const splitKey = (key: string) => {
  const at = key.indexOf(':');
  return [key.slice(0, at), key.slice(at + 1)] as const;
};

// ——— outbox & state ———

export function readOutbox(db: AppDatabase): OutboxEntry[] {
  return db
    .select()
    .from(syncOutbox)
    .all()
    .map((row) => ({
      table: row.tableName as SyncTable,
      key: row.rowKey,
      changedAt: row.changedAt,
    }));
}

/** Removes uploaded entries, unless the row changed again meanwhile. */
export function clearOutbox(db: AppDatabase, entries: readonly OutboxEntry[]): void {
  db.transaction((tx) => {
    for (const entry of entries) {
      tx.delete(syncOutbox)
        .where(
          and(
            eq(syncOutbox.tableName, entry.table),
            eq(syncOutbox.rowKey, entry.key),
            eq(syncOutbox.changedAt, entry.changedAt),
          ),
        )
        .run();
    }
  });
}

export function dropPending(db: AppDatabase, table: SyncTable, key: string): void {
  db.delete(syncOutbox)
    .where(and(eq(syncOutbox.tableName, table), eq(syncOutbox.rowKey, key)))
    .run();
}

/** Records a local change by hand (for rows the triggers can't see, e.g. a merged-away tag). */
export function queueChange(db: AppDatabase, table: SyncTable, key: string, at: number): void {
  db.insert(syncOutbox)
    .values({ tableName: table, rowKey: key, changedAt: at })
    .onConflictDoUpdate({
      target: [syncOutbox.tableName, syncOutbox.rowKey],
      set: { changedAt: at },
    })
    .run();
}

export function getState(db: AppDatabase, key: string): string | undefined {
  return db.select().from(syncState).where(eq(syncState.key, key)).get()?.value;
}

export function setState(db: AppDatabase, key: string, value: string): void {
  db.insert(syncState)
    .values({ key, value })
    .onConflictDoUpdate({ target: syncState.key, set: { value } })
    .run();
}

export function clearCursors(db: AppDatabase): void {
  for (const row of db.select().from(syncState).all()) {
    if (row.key.startsWith('cursor:')) db.delete(syncState).where(eq(syncState.key, row.key)).run();
  }
}

/** Runs `apply` with the triggers muted: rows written from the server aren't re-uploaded. */
export function applyingRemote<T>(db: AppDatabase, apply: (tx: AppDatabase) => T): T {
  return db.transaction((tx) => {
    tx.insert(syncState).values({ key: 'applying', value: '1' }).onConflictDoNothing().run();
    try {
      return apply(tx);
    } finally {
      tx.delete(syncState).where(eq(syncState.key, 'applying')).run();
    }
  });
}

/**
 * Queues every local row for upload (first sign-in, or another account on this phone), stamped
 * with its own last change so newer server edits still win.
 */
export function queueEverything(db: AppDatabase): void {
  db.transaction((tx) => {
    const queue = (table: SyncTable, key: string, at: number) => queueChange(tx, table, key, at);
    for (const row of tx.select({ id: decks.id, at: decks.updatedAt }).from(decks).all()) {
      queue('decks', row.id, row.at.getTime());
    }
    for (const row of tx.select({ id: cards.id, at: cards.updatedAt }).from(cards).all()) {
      queue('cards', row.id, row.at.getTime());
    }
    for (const row of tx.select({ id: tags.id, at: tags.updatedAt }).from(tags).all()) {
      queue('tags', row.id, row.at.getTime());
    }
    for (const row of tx.select().from(cardTags).all()) {
      queue('card_tags', `${row.cardId}:${row.tagId}`, 0);
    }
    for (const row of tx
      .select({
        cardId: cardProgress.cardId,
        direction: cardProgress.direction,
        at: cardProgress.updatedAt,
      })
      .from(cardProgress)
      .all()) {
      queue('card_progress', `${row.cardId}:${row.direction}`, row.at.getTime());
    }
    for (const row of tx
      .select({ id: reviewLogs.id, at: reviewLogs.reviewedAt })
      .from(reviewLogs)
      .all()) {
      queue('review_logs', row.id, row.at.getTime());
    }
  });
}

// ——— per-table mapping ———

type TableSync = {
  keyOf: (row: RemoteRow) => string;
  exists: (db: AppDatabase, key: string) => boolean;
  apply: (db: AppDatabase, row: RemoteRow) => void;
  remove: (db: AppDatabase, key: string) => void;
  /** Local rows for these keys, as server rows (rows missing locally are left out). */
  read: (db: AppDatabase, keys: readonly string[]) => Map<string, Omit<RemoteRow, 'updated_at'>>;
  /** A "deleted" marker row for a key that no longer exists locally. */
  tombstone: (key: string) => Omit<RemoteRow, 'updated_at'>;
};

const idKey = (row: RemoteRow) => String(row.id);
const pairKey = (a: string, b: string) => (row: RemoteRow) => `${row[a]}:${row[b]}`;

export const TABLES: Record<SyncTable, TableSync> = {
  decks: {
    keyOf: idKey,
    exists: (db, key) =>
      Boolean(db.select({ id: decks.id }).from(decks).where(eq(decks.id, key)).get()),
    apply: (db, row) => {
      const values = {
        name: String(row.name),
        description: text(row.description),
        sourceLang: String(row.source_lang),
        targetLang: String(row.target_lang),
        color: text(row.color),
        newCardsPerDay: Number(row.new_cards_per_day),
        studyDirection: row.study_direction as 'forward' | 'reverse' | 'both',
        createdAt: new Date(Number(row.created_at)),
        updatedAt: new Date(row.updated_at),
        deletedAt: toDate(row.deleted_at),
      };
      db.insert(decks)
        .values({ id: String(row.id), ...values })
        .onConflictDoUpdate({ target: decks.id, set: values })
        .run();
    },
    remove: (db, key) => db.delete(decks).where(eq(decks.id, key)).run(),
    read: (db, keys) =>
      new Map(
        chunks(keys).flatMap((part) =>
          db
            .select()
            .from(decks)
            .where(inArray(decks.id, part))
            .all()
            .map((d) => [
              d.id,
              {
                id: d.id,
                name: d.name,
                description: d.description,
                source_lang: d.sourceLang,
                target_lang: d.targetLang,
                color: d.color,
                new_cards_per_day: d.newCardsPerDay,
                study_direction: d.studyDirection,
                created_at: ms(d.createdAt),
                deleted_at: ms(d.deletedAt),
                purged: false,
              },
            ]),
        ),
      ),
    tombstone: (key) => ({
      id: key,
      name: '',
      source_lang: '',
      target_lang: '',
      created_at: 0,
      purged: true,
    }),
  },

  cards: {
    keyOf: idKey,
    exists: (db, key) =>
      Boolean(db.select({ id: cards.id }).from(cards).where(eq(cards.id, key)).get()),
    // Images stay on the phone that added them: imageUri is never sent nor overwritten.
    apply: (db, row) => {
      const values = {
        deckId: String(row.deck_id),
        term: String(row.term),
        translation: String(row.translation),
        transcription: text(row.transcription),
        example: text(row.example),
        exampleTranslation: text(row.example_translation),
        notes: text(row.notes),
        isFavorite: row.is_favorite === true,
        createdAt: new Date(Number(row.created_at)),
        updatedAt: new Date(row.updated_at),
        deletedAt: toDate(row.deleted_at),
      };
      db.insert(cards)
        .values({ id: String(row.id), ...values })
        .onConflictDoUpdate({ target: cards.id, set: values })
        .run();
    },
    remove: (db, key) => db.delete(cards).where(eq(cards.id, key)).run(),
    read: (db, keys) =>
      new Map(
        chunks(keys).flatMap((part) =>
          db
            .select()
            .from(cards)
            .where(inArray(cards.id, part))
            .all()
            .map((c) => [
              c.id,
              {
                id: c.id,
                deck_id: c.deckId,
                term: c.term,
                translation: c.translation,
                transcription: c.transcription,
                example: c.example,
                example_translation: c.exampleTranslation,
                notes: c.notes,
                is_favorite: c.isFavorite,
                created_at: ms(c.createdAt),
                deleted_at: ms(c.deletedAt),
                purged: false,
              },
            ]),
        ),
      ),
    tombstone: (key) => ({
      id: key,
      deck_id: '',
      term: '',
      translation: '',
      created_at: 0,
      purged: true,
    }),
  },

  tags: {
    keyOf: idKey,
    exists: (db, key) =>
      Boolean(db.select({ id: tags.id }).from(tags).where(eq(tags.id, key)).get()),
    apply: (db, row) => {
      const values = {
        name: String(row.name),
        color: text(row.color),
        createdAt: new Date(Number(row.created_at)),
        updatedAt: new Date(row.updated_at),
      };
      db.insert(tags)
        .values({ id: String(row.id), ...values })
        .onConflictDoUpdate({ target: tags.id, set: values })
        .run();
    },
    remove: (db, key) => db.delete(tags).where(eq(tags.id, key)).run(),
    read: (db, keys) =>
      new Map(
        chunks(keys).flatMap((part) =>
          db
            .select()
            .from(tags)
            .where(inArray(tags.id, part))
            .all()
            .map((t) => [
              t.id,
              {
                id: t.id,
                name: t.name,
                color: t.color,
                created_at: ms(t.createdAt),
                purged: false,
              },
            ]),
        ),
      ),
    tombstone: (key) => ({ id: key, name: '', created_at: 0, purged: true }),
  },

  card_tags: {
    keyOf: pairKey('card_id', 'tag_id'),
    exists: (db, key) => {
      const [cardId, tagId] = splitKey(key);
      return Boolean(
        db
          .select({ cardId: cardTags.cardId })
          .from(cardTags)
          .where(and(eq(cardTags.cardId, cardId), eq(cardTags.tagId, tagId)))
          .get(),
      );
    },
    apply: (db, row) => {
      db.insert(cardTags)
        .values({ cardId: String(row.card_id), tagId: String(row.tag_id) })
        .onConflictDoNothing()
        .run();
    },
    remove: (db, key) => {
      const [cardId, tagId] = splitKey(key);
      db.delete(cardTags)
        .where(and(eq(cardTags.cardId, cardId), eq(cardTags.tagId, tagId)))
        .run();
    },
    read: (db, keys) => {
      const found = new Map<string, Omit<RemoteRow, 'updated_at'>>();
      for (const key of keys) {
        const [cardId, tagId] = splitKey(key);
        if (TABLES.card_tags.exists(db, key)) {
          found.set(key, { card_id: cardId, tag_id: tagId, purged: false });
        }
      }
      return found;
    },
    tombstone: (key) => {
      const [cardId, tagId] = splitKey(key);
      return { card_id: cardId, tag_id: tagId, purged: true };
    },
  },

  card_progress: {
    keyOf: pairKey('card_id', 'direction'),
    exists: (db, key) => {
      const [cardId, direction] = splitKey(key);
      return Boolean(
        db
          .select({ id: cardProgress.id })
          .from(cardProgress)
          .where(
            and(
              eq(cardProgress.cardId, cardId),
              eq(cardProgress.direction, direction as 'forward' | 'reverse'),
            ),
          )
          .get(),
      );
    },
    apply: (db, row) => {
      const values = {
        state: row.state as 'new' | 'learning' | 'review' | 'relearning',
        easeFactor: Number(row.ease_factor),
        intervalDays: Number(row.interval_days),
        repetitions: Number(row.repetitions),
        lapses: Number(row.lapses),
        dueAt: new Date(Number(row.due_at)),
        lastReviewedAt: toDate(row.last_reviewed_at),
        createdAt: new Date(Number(row.created_at)),
        updatedAt: new Date(row.updated_at),
      };
      db.insert(cardProgress)
        .values({
          id: newId(),
          cardId: String(row.card_id),
          direction: row.direction as 'forward' | 'reverse',
          ...values,
        })
        .onConflictDoUpdate({ target: [cardProgress.cardId, cardProgress.direction], set: values })
        .run();
    },
    remove: (db, key) => {
      const [cardId, direction] = splitKey(key);
      db.delete(cardProgress)
        .where(
          and(
            eq(cardProgress.cardId, cardId),
            eq(cardProgress.direction, direction as 'forward' | 'reverse'),
          ),
        )
        .run();
    },
    read: (db, keys) => {
      const cardIds = [...new Set(keys.map((key) => splitKey(key)[0]))];
      const wanted = new Set(keys);
      return new Map(
        chunks(cardIds).flatMap((part) =>
          db
            .select()
            .from(cardProgress)
            .where(inArray(cardProgress.cardId, part))
            .all()
            .filter((p) => wanted.has(`${p.cardId}:${p.direction}`))
            .map((p) => [
              `${p.cardId}:${p.direction}`,
              {
                card_id: p.cardId,
                direction: p.direction,
                state: p.state,
                ease_factor: p.easeFactor,
                interval_days: p.intervalDays,
                repetitions: p.repetitions,
                lapses: p.lapses,
                due_at: ms(p.dueAt),
                last_reviewed_at: ms(p.lastReviewedAt),
                created_at: ms(p.createdAt),
                purged: false,
              },
            ]),
        ),
      );
    },
    tombstone: (key) => {
      const [cardId, direction] = splitKey(key);
      return {
        card_id: cardId,
        direction,
        state: 'new',
        ease_factor: 2.5,
        interval_days: 0,
        repetitions: 0,
        lapses: 0,
        due_at: 0,
        created_at: 0,
        purged: true,
      };
    },
  },

  review_logs: {
    keyOf: idKey,
    exists: (db, key) =>
      Boolean(
        db.select({ id: reviewLogs.id }).from(reviewLogs).where(eq(reviewLogs.id, key)).get(),
      ),
    apply: (db, row) => {
      db.insert(reviewLogs)
        .values({
          id: String(row.id),
          cardId: String(row.card_id),
          direction: row.direction as 'forward' | 'reverse',
          mode: row.mode as 'flashcard',
          rating: row.rating as 'good',
          reviewedAt: new Date(Number(row.reviewed_at)),
          prevIntervalDays: Number(row.prev_interval_days),
          newIntervalDays: Number(row.new_interval_days),
          durationMs: Number(row.duration_ms ?? 0),
        })
        .onConflictDoNothing()
        .run();
    },
    remove: (db, key) => db.delete(reviewLogs).where(eq(reviewLogs.id, key)).run(),
    read: (db, keys) =>
      new Map(
        chunks(keys).flatMap((part) =>
          db
            .select()
            .from(reviewLogs)
            .where(inArray(reviewLogs.id, part))
            .all()
            .map((r) => [
              r.id,
              {
                id: r.id,
                card_id: r.cardId,
                direction: r.direction,
                mode: r.mode,
                rating: r.rating,
                reviewed_at: ms(r.reviewedAt),
                prev_interval_days: r.prevIntervalDays,
                new_interval_days: r.newIntervalDays,
                duration_ms: r.durationMs,
                purged: false,
              },
            ]),
        ),
      ),
    tombstone: (key) => ({
      id: key,
      card_id: '',
      direction: 'forward',
      mode: 'flashcard',
      rating: 'good',
      reviewed_at: 0,
      prev_interval_days: 0,
      new_interval_days: 0,
      purged: true,
    }),
  },
};
