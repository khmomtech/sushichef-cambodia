-- CreateTable
CREATE TABLE `OrderCodeSequence` (
    `day` VARCHAR(8) NOT NULL,
    `last` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
