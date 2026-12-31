/**
 * The morning job (Vercel Cron). Most picks settle soon after their game (lib/live/refresh.ts);
 * this catches the rest. Draws the week's matchups if it's a new week, settles
 * finished picks from ESPN's box scores, then posts the weekly awards in chat.
 * Anything the stats can't answer stays open, with the reason, for an admin.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';
import { refuseCron } from '@/lib/security/cron';
import { openEspn } from '@/lib/grading/espn';
import { gradePick, type Verdict } from '@/lib/grading/grade';
import { settlePick } from '@/lib/grading/settle';
import { drawMatchups } from '@/lib/leagues/season-weeks';
import { postAwards } from '@/lib/leagues/chat-posts';

export const maxDuration = 60;

const AT_ONCE = 8;
/** Leaves time to save what was graded before the function is cut off. */
const STOP_AFTER_MS = 35_000;

export async function GET(req: NextRequest) {
  const refused = refuseCron(req);
  if (refused) return refused;

  const startedAt = Date.now();
  const errors: string[] = [];
  /** These extras must never stop the grading. */
  const extra = (name: string, job: Promise<number>) =>
    job.catch((err) => {
      errors.push(`${name}: ${err instanceof Error ? err.message : 'unknown error'}`);
      return 0;
    });
  const matchupsDrawn = await extra('matchups', drawMatchups());

  // Newest first, so old picks waiting on an admin never hold up last night's games
  const picks = await prisma.bet.findMany({
    where: { status: 'PENDING', gameStartTime: { lt: new Date() } },
    orderBy: { gameStartTime: 'desc' },
    take: 300,
    select: { id: true, sport: true, description: true, gameStartTime: true, createdAt: true, gradeNote: true },
  });

  const espn = openEspn();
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
      if (await settlePick(pick.id, verdict)) resolved++;
    } catch (err) {
      errors.push(`${pick.id}: ${err instanceof Error ? err.message : 'unknown error'}`);
    }
  }

  const awardsPosted = await extra('awards', postAwards());

  const count = (status: Verdict['status']) => graded.filter((g) => g.verdict.status === status).length;
  return NextResponse.json({
    message: 'Grading complete',
    total: picks.length,
    resolved,
    needAdmin: count('ADMIN'),
    notOver: count('WAIT'),
    matchupsDrawn,
    awardsPosted,
    errors: errors.length > 0 ? errors : undefined,
  });
}
