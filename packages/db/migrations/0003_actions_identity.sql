CREATE TABLE `project_repositories` (
	`project_id` text NOT NULL,
	`repo` text NOT NULL,
	`team_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`project_id`, `repo`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `api_tokens` ADD `expires_at` integer;--> statement-breakpoint
ALTER TABLE `api_tokens` ADD `scope_project_id` text REFERENCES projects(id) ON DELETE cascade;--> statement-breakpoint
ALTER TABLE `api_tokens` ADD `scope_repo` text;