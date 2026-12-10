-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SharePermission" AS ENUM ('VIEWER', 'EDITOR');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "clerk_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "profile_image" TEXT,
    "storage_used" BIGINT NOT NULL DEFAULT 0,
    "storage_limit" BIGINT NOT NULL DEFAULT 5368709120,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folders" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "parent_folder_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" BIGINT NOT NULL,
    "s3_key" TEXT NOT NULL,
    "s3_bucket" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "folder_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_shares" (
    "id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "shared_by_id" UUID NOT NULL,
    "shared_with_id" UUID NOT NULL,
    "permission" "SharePermission" NOT NULL DEFAULT 'VIEWER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_shares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folder_shares" (
    "id" UUID NOT NULL,
    "folder_id" UUID NOT NULL,
    "shared_by_id" UUID NOT NULL,
    "shared_with_id" UUID NOT NULL,
    "permission" "SharePermission" NOT NULL DEFAULT 'VIEWER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "folder_shares_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_clerk_id_key" ON "users"("clerk_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_clerk_id_idx" ON "users"("clerk_id");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "folders_owner_id_idx" ON "folders"("owner_id");

-- CreateIndex
CREATE INDEX "folders_parent_folder_id_idx" ON "folders"("parent_folder_id");

-- CreateIndex
CREATE UNIQUE INDEX "folders_owner_id_parent_folder_id_name_key" ON "folders"("owner_id", "parent_folder_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "files_s3_key_key" ON "files"("s3_key");

-- CreateIndex
CREATE INDEX "files_owner_id_idx" ON "files"("owner_id");

-- CreateIndex
CREATE INDEX "files_folder_id_idx" ON "files"("folder_id");

-- CreateIndex
CREATE INDEX "files_mime_type_idx" ON "files"("mime_type");

-- CreateIndex
CREATE UNIQUE INDEX "files_owner_id_folder_id_name_key" ON "files"("owner_id", "folder_id", "name");

-- CreateIndex
CREATE INDEX "file_shares_file_id_idx" ON "file_shares"("file_id");

-- CreateIndex
CREATE INDEX "file_shares_shared_by_id_idx" ON "file_shares"("shared_by_id");

-- CreateIndex
CREATE INDEX "file_shares_shared_with_id_idx" ON "file_shares"("shared_with_id");

-- CreateIndex
CREATE UNIQUE INDEX "file_shares_file_id_shared_with_id_key" ON "file_shares"("file_id", "shared_with_id");

-- CreateIndex
CREATE INDEX "folder_shares_folder_id_idx" ON "folder_shares"("folder_id");

-- CreateIndex
CREATE INDEX "folder_shares_shared_by_id_idx" ON "folder_shares"("shared_by_id");

-- CreateIndex
CREATE INDEX "folder_shares_shared_with_id_idx" ON "folder_shares"("shared_with_id");

-- CreateIndex
CREATE UNIQUE INDEX "folder_shares_folder_id_shared_with_id_key" ON "folder_shares"("folder_id", "shared_with_id");

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_parent_folder_id_fkey" FOREIGN KEY ("parent_folder_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_shares" ADD CONSTRAINT "file_shares_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_shares" ADD CONSTRAINT "file_shares_shared_by_id_fkey" FOREIGN KEY ("shared_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_shares" ADD CONSTRAINT "file_shares_shared_with_id_fkey" FOREIGN KEY ("shared_with_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_shares" ADD CONSTRAINT "folder_shares_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_shares" ADD CONSTRAINT "folder_shares_shared_by_id_fkey" FOREIGN KEY ("shared_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_shares" ADD CONSTRAINT "folder_shares_shared_with_id_fkey" FOREIGN KEY ("shared_with_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Partial unique indexes for root-level items (where parent_folder_id / folder_id IS NULL)
CREATE UNIQUE INDEX "folders_root_owner_name_key" ON "folders" ("owner_id", "name") WHERE "parent_folder_id" IS NULL;
CREATE UNIQUE INDEX "files_root_owner_name_key" ON "files" ("owner_id", "name") WHERE "folder_id" IS NULL;

-- Check constraints for data integrity
ALTER TABLE "users"
  ADD CONSTRAINT "users_storage_non_negative_chk" CHECK ("storage_used" >= 0 AND "storage_limit" > 0);

ALTER TABLE "files"
  ADD CONSTRAINT "files_size_non_negative_chk" CHECK ("size" >= 0);

ALTER TABLE "folders"
  ADD CONSTRAINT "folders_no_self_parent_chk" CHECK ("id" <> "parent_folder_id");

ALTER TABLE "file_shares"
  ADD CONSTRAINT "file_shares_no_self_share_chk" CHECK ("shared_by_id" <> "shared_with_id");

ALTER TABLE "folder_shares"
  ADD CONSTRAINT "folder_shares_no_self_share_chk" CHECK ("shared_by_id" <> "shared_with_id");

-- Trigger function to prevent circular folder hierarchies at any depth
CREATE OR REPLACE FUNCTION prevent_circular_folder_hierarchy()
RETURNS TRIGGER AS $$
DECLARE
  has_cycle BOOLEAN;
BEGIN
  IF NEW.parent_folder_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.parent_folder_id = NEW.id THEN
    RAISE EXCEPTION 'Circular folder relationship detected: folder cannot be its own parent'
      USING ERRCODE = '23514';
  END IF;

  WITH RECURSIVE ancestors AS (
    SELECT id, parent_folder_id
    FROM folders
    WHERE id = NEW.parent_folder_id
    UNION ALL
    SELECT f.id, f.parent_folder_id
    FROM folders f
    INNER JOIN ancestors a ON f.id = a.parent_folder_id
  )
  SELECT EXISTS (
    SELECT 1 FROM ancestors WHERE id = NEW.id
  ) INTO has_cycle;

  IF has_cycle THEN
    RAISE EXCEPTION 'Circular folder relationship detected: cannot assign descendant folder as parent'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_circular_folder_hierarchy
BEFORE INSERT OR UPDATE OF parent_folder_id ON "folders"
FOR EACH ROW
EXECUTE FUNCTION prevent_circular_folder_hierarchy();
