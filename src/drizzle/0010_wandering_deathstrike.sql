ALTER TABLE `merchants` ADD `always_ask` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `merchants` ADD `chosen_category_id` integer REFERENCES categories(id);