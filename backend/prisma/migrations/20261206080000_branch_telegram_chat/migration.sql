-- Each branch gets its own Telegram staff group.
--
-- Alerts used to go to every chat in TELEGRAM_CHAT_IDS, so the BKK1 kitchen saw
-- Toul Kok's orders and had to read the branch name to know which ticket was
-- theirs. With a chat id per branch, an order is announced to its own group and
-- a button press can only move that branch's orders. Nullable: a branch with no
-- group keeps falling back to the global list, so nothing breaks on deploy.

ALTER TABLE `Store` ADD COLUMN `telegramChatId` VARCHAR(32) NULL;

CREATE UNIQUE INDEX `Store_telegramChatId_key` ON `Store`(`telegramChatId`);
