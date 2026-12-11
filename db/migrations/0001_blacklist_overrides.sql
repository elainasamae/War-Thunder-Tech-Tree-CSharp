CREATE TABLE `blacklist_overrides` (
	`uid` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`aliases` text NOT NULL,
	`reason` text NOT NULL,
	`evidence` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	`deleted` integer DEFAULT 0 NOT NULL
);
