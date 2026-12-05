CREATE TABLE `blacklist_players` (
	`uid` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`reason` text NOT NULL,
	`evidence` text NOT NULL,
	`updated_at` text NOT NULL,
	`added_by` text NOT NULL
);
