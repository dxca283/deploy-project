-- AlterTable
ALTER TABLE `users` ADD COLUMN `verify_token` VARCHAR(191) NULL,
    ADD COLUMN `verify_token_expires` DATETIME(3) NULL;
