ALTER TABLE `clients` ADD COLUMN `avatar_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD COLUMN `avatar_mime` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD COLUMN `avatar_data` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `posts` SET `status` = 'agendado' WHERE `status` = 'grade';--> statement-breakpoint
UPDATE `posts` SET `status` = 'publicado' WHERE `status` = 'no-ar';
