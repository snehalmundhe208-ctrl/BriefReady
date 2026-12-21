-- CreateTable
CREATE TABLE "cost_estimates" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "min_cost" INTEGER NOT NULL,
    "max_cost" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "assumptions" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cost_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "time_estimates" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "min_days" INTEGER NOT NULL,
    "max_days" INTEGER NOT NULL,
    "phases" JSONB NOT NULL,
    "assumptions" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "time_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cost_estimates_project_id_created_at_idx" ON "cost_estimates"("project_id", "created_at");
CREATE INDEX "time_estimates_project_id_created_at_idx" ON "time_estimates"("project_id", "created_at");

-- AddForeignKey
ALTER TABLE "cost_estimates" ADD CONSTRAINT "cost_estimates_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "time_estimates" ADD CONSTRAINT "time_estimates_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
