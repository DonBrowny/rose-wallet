CREATE TABLE `merchant_alias_rejections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`alias_key` text NOT NULL,
	`merchant_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unique_merchant_alias_rejections` ON `merchant_alias_rejections` (`alias_key`,`merchant_id`);