import fs from 'fs';
import path from 'path';

import { is } from 'drizzle-orm';
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core';

import {
  createTestDb,
  createTestDbAtMigration,
  MIGRATIONS_FOLDER,
  migrateToLatest,
} from '@/test-utils';

import { getSchemaVersion } from '../info';
import * as schema from '../schema';

const journal: { entries: { tag: string }[] } = JSON.parse(
  fs.readFileSync(path.join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8'),
);

// Every table exported by schema.ts — new tables are picked up automatically.
const schemaTables = Object.values(schema).filter((value) =>
  is(value, SQLiteTable),
) as unknown as SQLiteTable[];

describe('migrations', () => {
  it('apply cleanly on an empty database and create every table', () => {
    const db = createTestDb();
    const tables = db.$client
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all()
      .map((row) => (row as { name: string }).name)
      .sort();
    expect(tables).toEqual(
      [
        '__drizzle_migrations',
        'card_progress',
        'card_tags',
        'cards',
        'decks',
        'review_logs',
        'settings',
        'sync_outbox',
        'sync_state',
        'tags',
      ].sort(),
    );
  });

  it('record one row per migration (schema version)', () => {
    expect(getSchemaVersion(createTestDb())).toBe(journal.entries.length);
  });

  it('are all bundled for the app in migrations.js', () => {
    const bundle = fs.readFileSync(path.join(MIGRATIONS_FOLDER, 'migrations.js'), 'utf8');
    for (const { tag } of journal.entries) {
      expect(bundle).toContain(`./${tag}.sql`);
    }
  });

  // Guards against editing schema.ts without running `npm run db:generate`.
  it.each(schemaTables.map((table): [string, SQLiteTable] => [getTableConfig(table).name, table]))(
    'produce exactly the columns declared in schema.ts for "%s"',
    (name, table) => {
      const db = createTestDb();
      const dbColumns = db.$client
        .prepare(`PRAGMA table_info(${name})`)
        .all()
        .map((row) => (row as { name: string }).name)
        .sort();
      const declared = getTableConfig(table)
        .columns.map((column) => column.name)
        .sort();
      expect(dbColumns).toEqual(declared);
    },
  );

  describe('upgrades keep existing data', () => {
    it('0004 → latest: words survive and are not favorites', () => {
      const db = createTestDbAtMigration(5);
      const raw = db.$client;
      raw
        .prepare(
          `INSERT INTO decks (id, name, source_lang, target_lang, created_at, updated_at)
           VALUES ('d1', 'Deck', 'en', 'fr', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO cards (id, deck_id, term, translation, created_at, updated_at)
           VALUES ('c1', 'd1', 'apple', 'pomme', 1, 1)`,
        )
        .run();
      migrateToLatest(db);
      expect(raw.prepare('SELECT term, is_favorite FROM cards').get()).toEqual({
        term: 'apple',
        is_favorite: 0,
      });
    });

    it('0003 → latest: existing rows are queued for the first upload', () => {
      const db = createTestDbAtMigration(4);
      const raw = db.$client;
      raw
        .prepare(
          `INSERT INTO decks (id, name, source_lang, target_lang, created_at, updated_at)
           VALUES ('d1', 'Deck', 'en', 'fr', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO cards (id, deck_id, term, translation, created_at, updated_at)
           VALUES ('c1', 'd1', 'apple', 'pomme', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO card_progress (id, card_id, direction, due_at, created_at, updated_at)
           VALUES ('p1', 'c1', 'forward', 1, 1, 1)`,
        )
        .run();
      raw
        .prepare(`INSERT INTO tags (id, name, created_at, updated_at) VALUES ('t1', 'food', 1, 1)`)
        .run();
      raw.prepare(`INSERT INTO card_tags (card_id, tag_id) VALUES ('c1', 't1')`).run();

      migrateToLatest(db);

      expect(
        raw.prepare('SELECT table_name, row_key FROM sync_outbox ORDER BY table_name').all(),
      ).toEqual([
        { table_name: 'card_progress', row_key: 'c1:forward' },
        { table_name: 'card_tags', row_key: 'c1:t1' },
        { table_name: 'cards', row_key: 'c1' },
        { table_name: 'decks', row_key: 'd1' },
        { table_name: 'tags', row_key: 't1' },
      ]);
      expect(raw.prepare('SELECT term FROM cards').get()).toEqual({ term: 'apple' });
    });

    it('0000 → latest: decks, cards and progress survive; decks get study_direction = forward', () => {
      const db = createTestDbAtMigration(1);
      const raw = db.$client;
      raw
        .prepare(
          `INSERT INTO decks (id, name, source_lang, target_lang, created_at, updated_at)
           VALUES ('d1', 'Old deck', 'en', 'ar', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO cards (id, deck_id, term, translation, created_at, updated_at)
           VALUES ('c1', 'd1', 'apple', 'تفاحة', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO card_progress (id, card_id, direction, due_at, created_at, updated_at)
           VALUES ('p1', 'c1', 'forward', 1, 1, 1)`,
        )
        .run();

      migrateToLatest(db);

      expect(getSchemaVersion(db)).toBe(journal.entries.length);
      expect(raw.prepare('SELECT name, study_direction FROM decks').get()).toEqual({
        name: 'Old deck',
        study_direction: 'forward',
      });
      expect(raw.prepare('SELECT term, translation FROM cards').get()).toEqual({
        term: 'apple',
        translation: 'تفاحة',
      });
      expect(raw.prepare('SELECT count(*) AS n FROM card_progress').get()).toEqual({ n: 1 });
    });

    it('0001 → latest: cards survive and get an empty example translation', () => {
      const db = createTestDbAtMigration(2);
      const raw = db.$client;
      raw
        .prepare(
          `INSERT INTO decks (id, name, source_lang, target_lang, created_at, updated_at)
           VALUES ('d1', 'Deck', 'en', 'fr', 1, 1)`,
        )
        .run();
      raw
        .prepare(
          `INSERT INTO cards (id, deck_id, term, translation, example, created_at, updated_at)
           VALUES ('c1', 'd1', 'apple', 'pomme', 'I eat an apple.', 1, 1)`,
        )
        .run();

      migrateToLatest(db);

      expect(raw.prepare('SELECT term, example, example_translation FROM cards').get()).toEqual({
        term: 'apple',
        example: 'I eat an apple.',
        example_translation: null,
      });
    });
  });
});
