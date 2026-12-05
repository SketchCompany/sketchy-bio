-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "alternateNames" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "genres" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "location" TEXT NOT NULL DEFAULT '';
