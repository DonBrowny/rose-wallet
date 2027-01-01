CREATE TABLE `receipts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transaction_id` integer NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`file` text NOT NULL,
	`preview_file` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`page_count` integer NOT NULL,
	`name` text,
	`added_at` integer NOT NULL,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unique_receipts_position` ON `receipts` (`transaction_id`,`position`);