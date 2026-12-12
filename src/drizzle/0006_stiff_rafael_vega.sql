CREATE TABLE `merchant_aliases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`alias_key` text NOT NULL,
	`merchant_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unique_merchant_aliases_alias_key` ON `merchant_aliases` (`alias_key`);--> statement-breakpoint
CREATE TABLE `statement_imports` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`template_id` text NOT NULL,
	`template_name` text NOT NULL,
	`bank` text,
	`account` text,
	`file_name` text NOT NULL,
	`period_start` integer,
	`period_end` integer,
	`row_count` integer DEFAULT 0 NOT NULL,
	`inserted_count` integer DEFAULT 0 NOT NULL,
	`duplicate_count` integer DEFAULT 0 NOT NULL,
	`imported_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `statement_templates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`bank` text,
	`definition` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `transactions` ADD `occurred_at` integer;--> statement-breakpoint
ALTER TABLE `transactions` ADD `source` text DEFAULT 'sms' NOT NULL;--> statement-breakpoint
ALTER TABLE `transactions` ADD `source_id` integer;--> statement-breakpoint
ALTER TABLE `transactions` ADD `bank` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `account` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `ref_number` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `parent_id` integer REFERENCES transactions(id);--> statement-breakpoint
ALTER TABLE `transactions` ADD `is_transfer` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `transactions` ADD `deleted_at` integer;--> statement-breakpoint
CREATE INDEX `transactions_occurred_at_idx` ON `transactions` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_ref_number_idx` ON `transactions` (`ref_number`);--> statement-breakpoint
UPDATE `transactions` SET `source_id` = `sms_id`, `occurred_at` = COALESCE((SELECT `date_time` FROM `sms_messages` WHERE `sms_messages`.`id` = `transactions`.`sms_id`), `created_at`) WHERE `sms_id` IS NOT NULL;--> statement-breakpoint
UPDATE `transactions` SET `source` = 'manual', `occurred_at` = `created_at` WHERE `sms_id` IS NULL;
