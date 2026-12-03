-- CreateTable
CREATE TABLE "StudyPlanProposal" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "generatedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "rawOutput" TEXT NOT NULL DEFAULT '',
    "failureReason" TEXT,
    "missingBlocks" TEXT[],
    "appliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyPlanProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanReviewRequest" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "message" TEXT NOT NULL,
    "response" TEXT,
    "handledBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanReviewRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudyPlanProposal_studentId_createdAt_idx" ON "StudyPlanProposal"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "PlanReviewRequest_status_createdAt_idx" ON "PlanReviewRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PlanReviewRequest_studentId_status_idx" ON "PlanReviewRequest"("studentId", "status");

-- AddForeignKey
ALTER TABLE "StudyPlanProposal" ADD CONSTRAINT "StudyPlanProposal_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanReviewRequest" ADD CONSTRAINT "PlanReviewRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
