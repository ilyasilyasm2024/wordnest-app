/**
 * Database schema — single source of truth for tables (docs/01-ARCHITECTURE.md → Data model).
 * After changing this file: `npm run db:generate` to create a NEW migration (never edit old ones),
 * and extend src/db/__tests__/migrations.test.ts.
 */
import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
};

/** Soft delete marker — rows are hidden, not removed (needed for undo and sync). */
const softDelete = {
  deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
};

export const STUDY_DIRECTIONS = ['forward', 'reverse', 'both'] as const;
/** Which sides a deck is studied in: term → translation, translation → term, or both. */
export type StudyDirection = (typeof STUDY_DIRECTIONS)[number];

export const decks = sqliteTable('decks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  sourceLang: text('source_lang').notNull(),
  targetLang: text('target_lang').notNull(),
  color: text('color'),
  newCardsPerDay: integer('new_cards_per_day').notNull().default(20),
  studyDirection: text('study_direction', { enum: STUDY_DIRECTIONS }).notNull().default('forward'),
  ...timestamps,
  ...softDelete,
});

export const cards = sqliteTable(
  'cards',
  {
    id: text('id').primaryKey(),
    deckId: text('deck_id')
      .notNull()
      .references(() => decks.id, { onDelete: 'cascade' }),
    term: text('term').notNull(),
    translation: text('translation').notNull(),
    transcription: text('transcription'),
    example: text('example'),
    exampleTranslation: text('example_translation'),
    notes: text('notes'),
    imageUri: text('image_uri'),
    /** Starred by the user (word notifications can show only favorites). */
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
    ...softDelete,
  },
  (table) => [index('cards_deck_id_idx').on(table.deckId)],
);

export const DIRECTIONS = ['forward', 'reverse'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const PROGRESS_STATES = ['new', 'learning', 'review', 'relearning'] as const;
export type ProgressState = (typeof PROGRESS_STATES)[number];

/** Scheduling state — one row per card per direction. */
export const cardProgress = sqliteTable(
  'card_progress',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id')
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),
    direction: text('direction', { enum: DIRECTIONS }).notNull(),
    state: text('state', { enum: PROGRESS_STATES }).notNull().default('new'),
    easeFactor: real('ease_factor').notNull().default(2.5),
    intervalDays: real('interval_days').notNull().default(0),
    repetitions: integer('repetitions').notNull().default(0),
    lapses: integer('lapses').notNull().default(0),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }).notNull(),
    lastReviewedAt: integer('last_reviewed_at', { mode: 'timestamp_ms' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('card_progress_card_direction_idx').on(table.cardId, table.direction),
    index('card_progress_due_at_idx').on(table.dueAt),
  ],
);

export const STUDY_MODES = ['flashcard', 'choice', 'write', 'listen', 'match'] as const;
export type StudyMode = (typeof STUDY_MODES)[number];

export const RATINGS = ['again', 'hard', 'good', 'easy'] as const;
export type Rating = (typeof RATINGS)[number];

/** Append-only review history (stats, streaks). */
export const reviewLogs = sqliteTable(
  'review_logs',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id')
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),
    direction: text('direction', { enum: DIRECTIONS }).notNull(),
    mode: text('mode', { enum: STUDY_MODES }).notNull(),
    rating: text('rating', { enum: RATINGS }).notNull(),
    reviewedAt: integer('reviewed_at', { mode: 'timestamp_ms' }).notNull(),
    prevIntervalDays: real('prev_interval_days').notNull(),
    newIntervalDays: real('new_interval_days').notNull(),
    durationMs: integer('duration_ms').notNull().default(0),
  },
  (table) => [
    index('review_logs_reviewed_at_idx').on(table.reviewedAt),
    index('review_logs_card_id_idx').on(table.cardId),
  ],
);

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  color: text('color'),
  ...timestamps,
});

export const cardTags = sqliteTable(
  'card_tags',
  {
    cardId: text('card_id')
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.cardId, table.tagId] })],
);

/** Key/value app settings. `value` holds JSON. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type Deck = typeof decks.$inferSelect;
export type NewDeck = typeof decks.$inferInsert;
export type Card = typeof cards.$inferSelect;
export type NewCard = typeof cards.$inferInsert;
export type CardProgress = typeof cardProgress.$inferSelect;
export type NewCardProgress = typeof cardProgress.$inferInsert;
export type ReviewLog = typeof reviewLogs.$inferSelect;
export type NewReviewLog = typeof reviewLogs.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;

/**
 * Sync (Step 5.2): rows changed locally and not yet uploaded. Filled by SQLite triggers on every
 * insert / update / delete of a synced table (migration 0004), so no code path can forget it.
 * `row_key` is the row id, or `card_id:direction` / `card_id:tag_id` for keyless tables.
 */
export const syncOutbox = sqliteTable(
  'sync_outbox',
  {
    tableName: text('table_name').notNull(),
    rowKey: text('row_key').notNull(),
    changedAt: integer('changed_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.tableName, table.rowKey] })],
);

/** Sync bookkeeping: pull cursors, synced user, last sync time, and the `applying` flag. */
export const syncState = sqliteTable('sync_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
