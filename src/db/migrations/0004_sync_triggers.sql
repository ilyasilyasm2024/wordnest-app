-- Sync (Step 5.2): record every local change in sync_outbox, so the next sync uploads it.
-- `changed_at` is the real time of the change: it is the timestamp used for last-write-wins.
-- Changes applied FROM the server run with an 'applying' row in sync_state and are not recorded.
-- Existing rows are queued too, for the first upload.
CREATE TRIGGER `decks_sync_insert` AFTER INSERT ON `decks`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('decks', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `decks_sync_update` AFTER UPDATE ON `decks`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('decks', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `decks_sync_delete` AFTER DELETE ON `decks`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('decks', OLD.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `cards_sync_insert` AFTER INSERT ON `cards`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('cards', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `cards_sync_update` AFTER UPDATE ON `cards`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('cards', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `cards_sync_delete` AFTER DELETE ON `cards`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('cards', OLD.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_progress_sync_insert` AFTER INSERT ON `card_progress`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_progress', NEW.card_id || ':' || NEW.direction, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_progress_sync_update` AFTER UPDATE ON `card_progress`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_progress', NEW.card_id || ':' || NEW.direction, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_progress_sync_delete` AFTER DELETE ON `card_progress`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_progress', OLD.card_id || ':' || OLD.direction, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `review_logs_sync_insert` AFTER INSERT ON `review_logs`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('review_logs', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `review_logs_sync_update` AFTER UPDATE ON `review_logs`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('review_logs', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `review_logs_sync_delete` AFTER DELETE ON `review_logs`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('review_logs', OLD.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `tags_sync_insert` AFTER INSERT ON `tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('tags', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `tags_sync_update` AFTER UPDATE ON `tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('tags', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `tags_sync_delete` AFTER DELETE ON `tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('tags', OLD.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_tags_sync_insert` AFTER INSERT ON `card_tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_tags', NEW.card_id || ':' || NEW.tag_id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_tags_sync_update` AFTER UPDATE ON `card_tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_tags', NEW.card_id || ':' || NEW.tag_id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
CREATE TRIGGER `card_tags_sync_delete` AFTER DELETE ON `card_tags`
WHEN NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('card_tags', OLD.card_id || ':' || OLD.tag_id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
  ON CONFLICT (table_name, row_key) DO UPDATE SET changed_at = excluded.changed_at;
END;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'decks', decks.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `decks`;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'cards', cards.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `cards`;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'card_progress', card_progress.card_id || ':' || card_progress.direction, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `card_progress`;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'review_logs', review_logs.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `review_logs`;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'tags', tags.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `tags`;
--> statement-breakpoint
INSERT OR IGNORE INTO sync_outbox (table_name, row_key, changed_at) SELECT 'card_tags', card_tags.card_id || ':' || card_tags.tag_id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) FROM `card_tags`;
