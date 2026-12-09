-- AlterTable
ALTER TABLE "SupportTicket" ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "assignedCounselorId" TEXT;

-- CreateIndex
CREATE INDEX "SupportTicket_assignedCounselorId_idx" ON "SupportTicket"("assignedCounselorId");

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_assignedCounselorId_fkey" FOREIGN KEY ("assignedCounselorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
