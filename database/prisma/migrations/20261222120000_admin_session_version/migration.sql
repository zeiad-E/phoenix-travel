-- A password change raises AdminUser.sessionVersion. Refresh tokens (and access tokens) carry
-- the version they were issued under, so a session started before the change stops working,
-- even one saved a moment after it by a login or refresh that was already running.

-- Existing refresh tokens carry no version: everyone signs in once more.
DELETE FROM "RefreshToken";

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RefreshToken" ADD COLUMN "sessionVersion" INTEGER NOT NULL;
