-- Preserve products already marked as sold before removing the boolean column.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'product'
      AND column_name = 'is_sold'
  ) THEN
    UPDATE "product" SET "status" = 'sold' WHERE "is_sold" = true;
  END IF;
END $$;

-- AlterTable
ALTER TABLE "product" DROP COLUMN IF EXISTS "is_sold";
