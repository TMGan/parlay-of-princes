-- Batch 2: a short note on each pick saying what decided it, or why it needs an admin.
-- Only adds an empty column. Run BEFORE the new code goes live.
ALTER TABLE "Bet" ADD COLUMN IF NOT EXISTS "gradeNote" TEXT;
