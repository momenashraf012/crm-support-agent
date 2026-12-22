-- AlterTable
-- التذاكر القديمة بتاخد كود عشوائي هي كمان.
ALTER TABLE "Ticket" ADD COLUMN     "publicCode" TEXT;
UPDATE "Ticket" SET "publicCode" = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
ALTER TABLE "Ticket" ALTER COLUMN "publicCode" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_publicCode_key" ON "Ticket"("publicCode");
