ALTER TABLE `sms_messages` ADD `taken_back` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `transactions` ADD `added_by_scan_at` integer;