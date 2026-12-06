-- CreateTable
CREATE TABLE `HeroSlide` (
    `id` VARCHAR(191) NOT NULL,
    `layout` VARCHAR(10) NOT NULL DEFAULT 'cover',
    `eyebrow` VARCHAR(120) NOT NULL,
    `title` TEXT NOT NULL,
    `copy` TEXT NOT NULL,
    `image` VARCHAR(300) NULL,
    `imageAlt` VARCHAR(200) NULL,
    `primaryLabel` VARCHAR(60) NOT NULL,
    `primaryTo` VARCHAR(120) NOT NULL,
    `secondaryLabel` VARCHAR(60) NULL,
    `secondaryTo` VARCHAR(120) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `HeroSlide_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Seed the three slides the storefront used to hardcode, so the panel starts
-- from what is actually live instead of an empty list.
INSERT INTO `HeroSlide` (`id`,`layout`,`eyebrow`,`title`,`copy`,`image`,`imageAlt`,`primaryLabel`,`primaryTo`,`secondaryLabel`,`secondaryTo`,`active`,`sortOrder`,`createdAt`,`updatedAt`) VALUES
('slide_welcome','split','Sushi Chef · Phnom Penh','A little Japan\nIn your city','Fresh sushi, rolls and warm Japanese dishes across Phnom Penh. Order now and collect, or have it delivered.','/branding/chefs-table.png','Salmon nigiri and California rolls on a slate plate','Order now','/menu','Explore menu','/menu',true,0,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('slide_brand','brand','Live from the kitchen','Rolled\nFor you','The menu you see is the menu the kitchen is working from — prices, categories and availability all come from the same database.','/branding/chefs-table.png','Salmon nigiri and California rolls on a slate plate','See the menu','/menu','Find a branch','/contact',true,1,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('slide_order','cover','Delivery or pickup','However you like it','Delivery inside Phnom Penh, or order ahead and collect from the branch you choose. Pay in cash when it arrives.','/branding/chefs-table.png',NULL,'Start an order','/menu','Track an order','/orders',true,2,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3));
