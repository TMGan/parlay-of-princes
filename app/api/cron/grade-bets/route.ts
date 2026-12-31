/**
 * Settles finished picks once a day (Vercel Cron) from ESPN's box scores.
 * Anything the stats can't answer stays open, with the reason, for an admin.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';
import { updateBetStatus, updateUserStats, getUserById } from '@/lib/db/queries';
import { createBetResolvedActivities } from '@/lib/db/league-queries';
import { openEspn } from '@/lib/grading/espn';
import { gradePick, type Verdict } from '@/lib/grading/grade';

export const maxDuration = 60;

const CRON_SECRET = process.env.CRON_SECRET;
const AT_ONCE = 8;
/** Leaves time to save what was graded before the function is cut off. */
const STOP_AFTER_MS = 35_000;

export async function GET(req: NextRequest) {
  // Verify this is a legitimate cron call
  const authHeader = req.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startedAt = Date.now();
  // Newest first, so old picks waiting on an admin never hold up last night's games
  const picks = await prisma.bet.findMany({
    where: { status: 'PENDING', gameStartTime: { lt: new Date() } },
    orderBy: { gameStartTime: 'desc' },
    take: 300,
    select: { id: true, sport: true, description: true, gameStartTime: true, createdAt: true, gradeNote: true },
  });

  const espn = openEspn();
  const errors: string[] = [];
  const graded: { pick: (typeof picks)[number]; verdict: Verdict }[] = [];
  const queue = [...picks];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let pick = queue.shift(); pick && Date.now() - startedAt < STOP_AFTER_MS; pick = queue.shift()) {
        try {
          graded.push({ pick, verdict: await gradePick(pick, espn) });
        } catch (err) {
          errors.push(`${pick.id}: ${err instanceof Error ? err.message : 'unknown error'}`);
        }
      }
    })
  );

  // Saved one at a time: a player's totals are recounted after each result
  let resolved = 0;
  for (const { pick, verdict } of graded) {
    try {
      if (verdict.status === 'WAIT') continue;
      if (verdict.status === 'ADMIN') {
        if (pick.gradeNote !== verdict.reason) {
          await prisma.bet.updateMany({ where: { id: pick.id, status: 'PENDING' }, data: { gradeNote: verdict.reason } });
        }
        continue;
      }
      // An admin may have settled it while we were looking things up
      const current = await prisma.bet.findUnique({ where: { id: pick.id }, select: { status: true } });
      if (current?.status !== 'PENDING') continue;

      const bet = await updateBetStatus(pick.id, verdict.status, { note: verdict.note });
      const [user] = await Promise.all([getUserById(bet.userId), updateUserStats(bet.userId)]);
      if (user) {
        await createBetResolvedActivities(bet.userId, user.username, bet.description, verdict.status, bet.pointsAwarded);
      }
      resolved++;
    } catch (err) {
      errors.push(`${pick.id}: ${err instanceof Error ? err.message : 'unknown error'}`);
    }
  }

  const count = (status: Verdict['status']) => graded.filter((g) => g.verdict.status === status).length;
  return NextResponse.json({
    message: 'Grading complete',
    total: picks.length,
    resolved,
    needAdmin: count('ADMIN'),
    notOver: count('WAIT'),
    errors: errors.length > 0 ? errors : undefined,
  });
}
