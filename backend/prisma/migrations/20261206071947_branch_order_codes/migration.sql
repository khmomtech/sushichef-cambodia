-- Branch-prefixed order numbers: BKK1-261206-007.
--
-- Two changes:
--   1. each branch gets a short, unique prefix (`Store.code`), backfilled from
--      the names the shop already uses
--   2. the running-number counter becomes per branch per day, so every branch
--      starts its morning at 001
--
-- The old counter rows cannot be mapped to a branch (they were shared), so the
-- table is rebuilt rather than altered: today's numbers simply restart per
-- branch. Codes already printed keep working — they are strings on the order.

ALTER TABLE `Store` ADD COLUMN `code` VARCHAR(10) NULL;

-- Backfill from the names the branches already go by.
UPDATE `Store` SET `code` = 'BKK1' WHERE `name` = 'BKK1';
UPDATE `Store` SET `code` = 'BOK'  WHERE `name` = 'Boeng Kok';
UPDATE `Store` SET `code` = 'TLK'  WHERE `name` = 'Toul Kok';
UPDATE `Store` SET `code` = 'TTP'  WHERE `name` = 'Toul Tompoung';

-- Anything the shop added before this ran: first alphanumerics, upper-cased.
UPDATE `Store`
SET `code` = UPPER(REGEXP_REPLACE(`name`, '[^A-Za-z0-9]', ''))
WHERE `code` IS NULL AND LENGTH(REGEXP_REPLACE(`name`, '[^A-Za-z0-9]', '')) > 0;

-- Anything still unnamed falls back to its id so the unique index can hold.
UPDATE `Store` SET `code` = UPPER(LEFT(`id`, 10)) WHERE `code` IS NULL;

CREATE UNIQUE INDEX `Store_code_key` ON `Store`(`code`);

-- Rebuild the counter, keyed by branch and day.
DROP TABLE IF EXISTS `OrderCodeSequence`;

CREATE TABLE `OrderCodeSequence` (
    `branch` VARCHAR(10) NOT NULL,
    `day`    VARCHAR(8)  NOT NULL,
    `last`   INTEGER     NOT NULL DEFAULT 0,

    PRIMARY KEY (`branch`, `day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
