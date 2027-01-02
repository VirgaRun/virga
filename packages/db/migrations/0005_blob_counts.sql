CREATE TABLE `blob_tombstones` (
	`team_id` text NOT NULL,
	`sha256` text NOT NULL,
	`created_at` integer NOT NULL,
	`r2_deleted_at` integer,
	PRIMARY KEY(`team_id`, `sha256`),
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `blobs` ADD `refs` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `blobs` ADD `unreferenced_at` integer;--> statement-breakpoint
ALTER TABLE `deployments` ADD `blobs_counted` integer DEFAULT false NOT NULL;