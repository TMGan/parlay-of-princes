-- Batch 1 and yearly seasons. Run once, before deploying the code that uses it.
-- Only adds: no existing pick, player or point is changed.
--   npx prisma db execute --file prisma/sql/2026-12-30-batch-1-and-seasons.sql --schema prisma/schema.prisma
BEGIN;

-- AlterTable
ALTER TABLE "League" ADD COLUMN     "maxOdds" INTEGER DEFAULT 10000;
-- AlterTable
ALTER TABLE "PointAdjustment" ADD COLUMN     "season" INTEGER NOT NULL DEFAULT 2026;
-- CreateTable
CREATE TABLE "BetSlip" (
    "betId" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BetSlip_pkey" PRIMARY KEY ("betId")
);
-- CreateTable
CREATE TABLE "SeasonOverride" (
    "leagueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "winsOffset" INTEGER NOT NULL DEFAULT 0,
    "bestHit" INTEGER,
    CONSTRAINT "SeasonOverride_pkey" PRIMARY KEY ("leagueId","userId","season")
);
-- AddForeignKey
ALTER TABLE "BetSlip" ADD CONSTRAINT "BetSlip_betId_fkey" FOREIGN KEY ("betId") REFERENCES "Bet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SeasonOverride" ADD CONSTRAINT "SeasonOverride_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SeasonOverride" ADD CONSTRAINT "SeasonOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Corrections made by hand so far belong to the 2026 season
INSERT INTO "SeasonOverride" ("leagueId", "userId", "season", "winsOffset", "bestHit")
SELECT "leagueId", "userId", 2026, "leagueBetsWonOffset", "leagueBiggestHitOverride"
FROM "LeagueMember"
WHERE "leagueBetsWonOffset" <> 0 OR "leagueBiggestHitOverride" IS NOT NULL;

-- Keep the new tables out of Supabase's public API. The app connects as the owner and is not affected.
ALTER TABLE "BetSlip" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeasonOverride" ENABLE ROW LEVEL SECURITY;

COMMIT;
