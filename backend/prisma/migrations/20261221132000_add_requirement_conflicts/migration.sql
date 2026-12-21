-- CreateEnum
CREATE TYPE "ConflictStatus" AS ENUM ('NEEDS_REVIEW', 'RESOLVED');

-- CreateTable
CREATE TABLE "requirement_conflicts" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "first_requirement_id" TEXT NOT NULL,
    "second_requirement_id" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "clarification_question" TEXT NOT NULL,
    "status" "ConflictStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "analysis_source" TEXT NOT NULL DEFAULT 'heuristic',
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requirement_conflicts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "requirement_conflicts_project_req_pair_key" ON "requirement_conflicts"("project_id", "first_requirement_id", "second_requirement_id");

-- CreateIndex
CREATE INDEX "requirement_conflicts_project_id_status_idx" ON "requirement_conflicts"("project_id", "status");

-- CreateIndex
CREATE INDEX "requirement_conflicts_first_requirement_id_idx" ON "requirement_conflicts"("first_requirement_id");

-- CreateIndex
CREATE INDEX "requirement_conflicts_second_requirement_id_idx" ON "requirement_conflicts"("second_requirement_id");

-- AddForeignKey
ALTER TABLE "requirement_conflicts" ADD CONSTRAINT "requirement_conflicts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_conflicts" ADD CONSTRAINT "requirement_conflicts_first_requirement_id_fkey" FOREIGN KEY ("first_requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_conflicts" ADD CONSTRAINT "requirement_conflicts_second_requirement_id_fkey" FOREIGN KEY ("second_requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
