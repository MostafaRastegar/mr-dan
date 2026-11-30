-- AlterTable
ALTER TABLE "Exam" ADD COLUMN     "examDate" TIMESTAMP(3),
ADD COLUMN     "field" TEXT,
ADD COLUMN     "grade" TEXT,
ADD COLUMN     "publisher" TEXT,
ADD COLUMN     "volume" INTEGER;

-- AlterTable
ALTER TABLE "StudentExamResult" ADD COLUMN     "note" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "goalType" TEXT;

-- CreateTable
CREATE TABLE "ExamSubjectBudget" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "volume" INTEGER,
    "kind" TEXT NOT NULL,
    "topic" TEXT,
    "pagesFrom" INTEGER,
    "pagesTo" INTEGER,
    "status" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExamSubjectBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamSubjectWeight" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "weight" INTEGER NOT NULL,

    CONSTRAINT "ExamSubjectWeight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentExamSubjectResult" (
    "id" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "volume" INTEGER,
    "percent" INTEGER NOT NULL,
    "wrongCount" INTEGER,
    "totalCount" INTEGER,
    "blankCount" INTEGER,
    "timeStatus" TEXT NOT NULL,
    "errorType" TEXT,
    "weakChapterIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "StudentExamSubjectResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolGrade" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 20,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolGrade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Term" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Term_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExamSubjectBudget_examId_idx" ON "ExamSubjectBudget"("examId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamSubjectBudget_examId_subject_volume_kind_key" ON "ExamSubjectBudget"("examId", "subject", "volume", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ExamSubjectWeight_examId_subject_key" ON "ExamSubjectWeight"("examId", "subject");

-- CreateIndex
CREATE INDEX "StudentExamSubjectResult_resultId_idx" ON "StudentExamSubjectResult"("resultId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentExamSubjectResult_resultId_subject_volume_key" ON "StudentExamSubjectResult"("resultId", "subject", "volume");

-- CreateIndex
CREATE INDEX "SchoolGrade_studentId_term_idx" ON "SchoolGrade"("studentId", "term");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolGrade_studentId_term_subject_key" ON "SchoolGrade"("studentId", "term", "subject");

-- CreateIndex
CREATE UNIQUE INDEX "Term_label_key" ON "Term"("label");

-- AddForeignKey
ALTER TABLE "ExamSubjectBudget" ADD CONSTRAINT "ExamSubjectBudget_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSubjectWeight" ADD CONSTRAINT "ExamSubjectWeight_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentExamSubjectResult" ADD CONSTRAINT "StudentExamSubjectResult_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "StudentExamResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolGrade" ADD CONSTRAINT "SchoolGrade_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
