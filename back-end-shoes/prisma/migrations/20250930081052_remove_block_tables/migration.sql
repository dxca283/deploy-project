/*
  Warnings:

  - You are about to drop the `blocked_ips` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `blocked_users` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `login_attempts` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `blocked_users` DROP FOREIGN KEY `blocked_users_ibfk_1`;

-- DropTable
DROP TABLE `blocked_ips`;

-- DropTable
DROP TABLE `blocked_users`;

-- DropTable
DROP TABLE `login_attempts`;
