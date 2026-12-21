-- CreateEnum
CREATE TYPE "RequirementPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- AlterTable
ALTER TABLE "requirements" ADD COLUMN     "priority" "RequirementPriority",
ADD COLUMN     "priority_reason" TEXT,
ADD COLUMN     "priority_source" "RequirementSource";

-- CreateIndex
CREATE INDEX "requirements_project_id_priority_idx" ON "requirements"("project_id", "priority");
