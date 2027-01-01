ALTER TABLE `patterns` ADD `decided_by` text;--> statement-breakpoint
UPDATE `patterns` SET `decided_by` = 'user' WHERE `status` IN ('approved', 'rejected');
