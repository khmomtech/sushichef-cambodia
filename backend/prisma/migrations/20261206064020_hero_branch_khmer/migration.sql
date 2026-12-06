-- AlterTable
ALTER TABLE `HeroSlide` ADD COLUMN `copyKm` TEXT NULL,
    ADD COLUMN `eyebrowKm` TEXT NULL,
    ADD COLUMN `primaryLabelKm` VARCHAR(60) NULL,
    ADD COLUMN `secondaryLabelKm` VARCHAR(60) NULL,
    ADD COLUMN `titleKm` TEXT NULL;

-- AlterTable
ALTER TABLE `Store` ADD COLUMN `addressKm` TEXT NULL,
    ADD COLUMN `nameKm` TEXT NULL;
