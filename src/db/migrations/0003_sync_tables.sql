CREATE TABLE `sync_outbox` (
	`table_name` text NOT NULL,
	`row_key` text NOT NULL,
	`changed_at` integer NOT NULL,
	PRIMARY KEY(`table_name`, `row_key`)
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
