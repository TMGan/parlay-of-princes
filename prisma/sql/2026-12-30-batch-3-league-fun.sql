-- Batch 3: weekly matchups, chat replies and reactions, phone notifications.
-- Run once, BEFORE the code that uses it goes live. Only adds: no existing row is changed.
--   npx prisma db execute --file prisma/sql/2026-12-30-batch-3-league-fun.sql --schema prisma/schema.prisma
BEGIN;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "alertBonus" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "alertLastDay" BOOLEAN NOT NULL DEFAULT true;
-- AlterTable
ALTER TABLE "LeagueMember" ADD COLUMN     "chatReadAt" TIMESTAMP(3);
-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "eventKey" TEXT,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'CHAT',
ADD COLUMN     "replyToId" TEXT;
-- CreateTable
CREATE TABLE "MessageReaction" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MessageReaction_pkey" PRIMARY KEY ("messageId","userId","emoji")
);
-- CreateTable
CREATE TABLE "Matchup" (
    "id" TEXT NOT NULL,
    "leagueId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "homeId" TEXT NOT NULL,
    "awayId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Matchup_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "MessageReaction_userId_idx" ON "MessageReaction"("userId");
-- CreateIndex
CREATE UNIQUE INDEX "Matchup_leagueId_weekNumber_homeId_key" ON "Matchup"("leagueId", "weekNumber", "homeId");
-- CreateIndex
CREATE UNIQUE INDEX "Matchup_leagueId_weekNumber_awayId_key" ON "Matchup"("leagueId", "weekNumber", "awayId");
-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
-- CreateIndex
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");
-- CreateIndex
CREATE UNIQUE INDEX "Message_eventKey_key" ON "Message"("eventKey");
-- CreateIndex
CREATE INDEX "Message_replyToId_idx" ON "Message"("replyToId");
-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "MessageReaction" ADD CONSTRAINT "MessageReaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "MessageReaction" ADD CONSTRAINT "MessageReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Matchup" ADD CONSTRAINT "Matchup_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Matchup" ADD CONSTRAINT "Matchup_homeId_fkey" FOREIGN KEY ("homeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Matchup" ADD CONSTRAINT "Matchup_awayId_fkey" FOREIGN KEY ("awayId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the new tables out of Supabase's public API. The app connects as the owner and is not affected.
ALTER TABLE "MessageReaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Matchup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushSubscription" ENABLE ROW LEVEL SECURITY;

COMMIT;
