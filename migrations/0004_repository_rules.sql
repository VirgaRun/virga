ALTER TABLE `api_tokens` ADD `scope_preview_only` integer;--> statement-breakpoint
ALTER TABLE `project_repositories` ADD `repo_id` text;--> statement-breakpoint
ALTER TABLE `project_repositories` ADD `production_branch` text;