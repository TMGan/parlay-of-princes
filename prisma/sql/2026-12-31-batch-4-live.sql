-- Batch 4: live picks. Run once, BEFORE the code that uses it goes live.
-- Only adds: no existing row is changed.
--   npx prisma db execute --file prisma/sql/2026-12-31-batch-4-live.sql --schema prisma/schema.prisma
BEGIN;

ALTER TABLE "User" ADD COLUMN "alertHit" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "LivePick" (
    "betId" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "view" JSONB,
    "verdict" TEXT,
    "verdictAt" TIMESTAMP(3),
    "hitAlertAt" TIMESTAMP(3),
    CONSTRAINT "LivePick_pkey" PRIMARY KEY ("betId"),
    CONSTRAINT "LivePick_betId_fkey" FOREIGN KEY ("betId") REFERENCES "Bet"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AppSecret" (
    "name" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    CONSTRAINT "AppSecret_pkey" PRIMARY KEY ("name")
);

-- Closed to Supabase's public API; the app connects as the owner and is not affected
ALTER TABLE "LivePick" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AppSecret" ENABLE ROW LEVEL SECURITY;

-- The timer's key: made here, read only by the timer and the app
INSERT INTO "AppSecret" ("name", "value")
VALUES ('live-timer', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

COMMIT;
