-- AlterTable
ALTER TABLE "services" ADD COLUMN IF NOT EXISTS "group" TEXT NOT NULL DEFAULT 'other';

-- AlterTable
ALTER TABLE "testimonials" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "location" TEXT,
ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE IF NOT EXISTS "features" (
    "id" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '✓',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "process_steps" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "process_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "trust_badges" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'shield',
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "trust_badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "stats" (
    "id" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "hero_badges" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "hero_badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "gallery_items" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "blobId" TEXT,
    "alt" TEXT NOT NULL,
    "caption" TEXT,
    "type" TEXT NOT NULL DEFAULT 'أعمال متنوعة',
    "serviceId" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gallery_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "redirects" (
    "id" TEXT NOT NULL,
    "fromPath" TEXT NOT NULL,
    "toPath" TEXT NOT NULL,
    "permanent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "redirects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "features_isActive_order_idx" ON "features"("isActive", "order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "process_steps_isActive_order_idx" ON "process_steps"("isActive", "order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trust_badges_isActive_order_idx" ON "trust_badges"("isActive", "order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "stats_isActive_order_idx" ON "stats"("isActive", "order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "gallery_items_isActive_order_idx" ON "gallery_items"("isActive", "order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "gallery_items_type_idx" ON "gallery_items"("type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "gallery_items_serviceId_idx" ON "gallery_items"("serviceId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "redirects_fromPath_key" ON "redirects"("fromPath");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "services_slug_deletedAt_idx" ON "services"("slug", "deletedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "testimonials_isActive_order_idx" ON "testimonials"("isActive", "order");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

