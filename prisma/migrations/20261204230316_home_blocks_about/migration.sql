-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "homeAbout" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "HomeBlock" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT,
    "buttonLabel" TEXT NOT NULL DEFAULT '',
    "buttonUrl" TEXT,
    "en" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeBlock_pkey" PRIMARY KEY ("id")
);
