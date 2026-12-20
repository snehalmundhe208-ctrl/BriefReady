-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RequirementCategory" AS ENUM ('CONFIRMED', 'UNCLEAR', 'MISSING');

-- CreateEnum
CREATE TYPE "RequirementSource" AS ENUM ('AI', 'HEURISTIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "SuggestionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "client_name" TEXT,
    "description" TEXT,
    "raw_notes" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirements" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "original_text" TEXT,
    "original_quote" TEXT,
    "category" "RequirementCategory" NOT NULL DEFAULT 'UNCLEAR',
    "original_category" "RequirementCategory",
    "source" "RequirementSource" NOT NULL DEFAULT 'MANUAL',
    "is_edited" BOOLEAN NOT NULL DEFAULT false,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_questions" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "requirement_id" TEXT,
    "question_text" TEXT NOT NULL,
    "context" TEXT,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_responses" (
    "id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "requirement_id" TEXT,
    "response_text" TEXT NOT NULL,
    "original_response_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirement_update_suggestions" (
    "id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "response_id" TEXT NOT NULL,
    "suggested_text" TEXT NOT NULL,
    "suggested_category" "RequirementCategory" NOT NULL,
    "rationale" TEXT NOT NULL,
    "analysis_source" TEXT NOT NULL DEFAULT 'heuristic',
    "status" "SuggestionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requirement_update_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_briefs" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "confirmed_requirements" JSONB NOT NULL,
    "deliverables" JSONB NOT NULL,
    "unresolved_requirements" JSONB NOT NULL,
    "client_questions" JSONB NOT NULL,
    "generated_from_snapshot_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_briefs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "requirements_project_id_category_idx" ON "requirements"("project_id", "category");

-- CreateIndex
CREATE INDEX "client_questions_project_id_idx" ON "client_questions"("project_id");

-- CreateIndex
CREATE INDEX "client_questions_requirement_id_idx" ON "client_questions"("requirement_id");

-- CreateIndex
CREATE INDEX "client_responses_question_id_idx" ON "client_responses"("question_id");

-- CreateIndex
CREATE INDEX "client_responses_requirement_id_idx" ON "client_responses"("requirement_id");

-- CreateIndex
CREATE INDEX "requirement_update_suggestions_requirement_id_status_idx" ON "requirement_update_suggestions"("requirement_id", "status");

-- CreateIndex
CREATE INDEX "requirement_update_suggestions_response_id_idx" ON "requirement_update_suggestions"("response_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_briefs_project_id_key" ON "project_briefs"("project_id");

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_questions" ADD CONSTRAINT "client_questions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_questions" ADD CONSTRAINT "client_questions_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_responses" ADD CONSTRAINT "client_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "client_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_responses" ADD CONSTRAINT "client_responses_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_update_suggestions" ADD CONSTRAINT "requirement_update_suggestions_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_update_suggestions" ADD CONSTRAINT "requirement_update_suggestions_response_id_fkey" FOREIGN KEY ("response_id") REFERENCES "client_responses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_briefs" ADD CONSTRAINT "project_briefs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

