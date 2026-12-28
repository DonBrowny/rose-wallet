CREATE TABLE `scan_links` (
	`sms_id` integer PRIMARY KEY NOT NULL,
	`transaction_id` integer NOT NULL,
	`scan_at` integer NOT NULL,
	`filled` text NOT NULL,
	FOREIGN KEY (`sms_id`) REFERENCES `sms_messages`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
