-- Accounts that predate the identity table: every one of them signed in by phone,
-- so give each a `phone` identity. Without this, a returning customer's first
-- social sign-in would create a second account instead of finding theirs.
--
-- Ids are derived from the user id so re-running is a no-op (ON DUPLICATE KEY),
-- which matters because this file is applied to a database with live rows.
INSERT INTO `AuthIdentity`
  (`id`, `provider`, `providerUserId`, `userId`, `email`, `verified`, `createdAt`, `lastLoginAt`)
SELECT
  CONCAT('phone_', `id`), 'phone', `phone`, `id`, NULL, TRUE, `createdAt`, `updatedAt`
FROM `User`
WHERE `phone` IS NOT NULL
ON DUPLICATE KEY UPDATE `userId` = VALUES(`userId`);
