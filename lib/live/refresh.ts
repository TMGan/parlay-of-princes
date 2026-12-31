/**
 * Checks picks whose games are on, saves where they stand, and settles them soon after the
 * final whistle. Run by the database timer every couple of minutes and by anyone watching.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { openEspn } from '@/lib/grading/espn';
import { gradePick } from '@/lib/grading/grade';
import { settlePick } from '@/lib/grading/settle';
import { sendHitAlert } from '@/lib/services/alerts';
import { formatOdds, formatPoints } from '@/lib/utils/format';
import { trackPick } from './track';
import type { LiveView } from './types';

/** Later than this the morning job takes over. */
export const LIVE_FOR_MS = 12 * 3600_000;
const CHECK_EVERY_S = 40;
/** Box scores are still being tidied up right after a game. */
const SETTLE_AFTER_MS = 10 * 60_000;
const AT_ONCE = 8;
/** The server allows 60 seconds; what isn't reached is picked up next time. */
const STOP_AFTER_MS = 30_000;

const PICK = {
  id: true, userId: true, sport: true, description: true, gameStartTime: true, createdAt: true, isKingLock: true, oddsLocked: true, live: true,
} satisfies Prisma.BetSelect;
type Pick = Prisma.BetGetPayload<{ select: typeof PICK }>;

/** Takes the picks nobody checked just now, in one step, so two visitors never do the same work. */
async function claim(ids: string[]): Promise<Set<string>> {
  const rows = await prisma.$queryRaw<{ betId: string }[]>`
    INSERT INTO "LivePick" ("betId", "checkedAt")
    SELECT "id", now() AT TIME ZONE 'utc' FROM "Bet" WHERE "id" IN (${Prisma.join(ids)})
    ON CONFLICT ("betId") DO UPDATE SET "checkedAt" = EXCLUDED."checkedAt"
    WHERE "LivePick"."checkedAt" < (now() AT TIME ZONE 'utc') - make_interval(secs => ${CHECK_EVERY_S}::int)
    RETURNING "betId"`;
  return new Set(rows.map((r) => r.betId));
}

async function alertHit(pick: Pick, points: number | null): Promise<void> {
  // Marked first, so it can only ever go out once
  const { count } = await prisma.livePick.updateMany({ where: { betId: pick.id, hitAlertAt: null }, data: { hitAlertAt: new Date() } });
  if (count === 0) return;
  await sendHitAlert(pick.userId, {
    title: pick.isKingLock ? 'Your King Lock hit' : 'Your pick hit',
    body: `${pick.description} (${formatOdds(pick.oddsLocked)})${points ? `, +${formatPoints(points)} points` : ''}`,
    url: '/live',
  });
}

async function check(pick: Pick, espn: ReturnType<typeof openEspn>): Promise<boolean> {
  const before = pick.live;
  const view = await trackPick(pick, espn);
  // While the game is clearly still on there is nothing to grade
  const verdict = view.game && view.phase !== 'over' ? null : await gradePick(pick, espn);
  const settled = verdict && 'note' in verdict ? verdict : null;
  const said = settled ? `${settled.status}: ${settled.note}` : null;
  const same = said !== null && before?.verdict === said;
  const verdictAt = said === null ? null : same && before.verdictAt ? before.verdictAt : new Date();

  await prisma.livePick.update({
    where: { betId: pick.id },
    data: { view: view as unknown as Prisma.InputJsonObject, verdict: said, verdictAt },
  });

  if (settled && same && verdictAt && Date.now() - verdictAt.getTime() >= SETTLE_AFTER_MS) {
    const bet = await settlePick(pick.id, settled);
    if (bet?.status === 'WON') await alertHit(pick, bet.pointsAwarded);
    return bet !== null;
  }
  // Seen twice in a row: a score taken back on review shouldn't send an alert
  const old = before?.view as LiveView | null | undefined;
  if (view.sure === 'hit' && old?.sure === 'hit') await alertHit(pick, null);
  return false;
}

export async function refreshLive(now = new Date()): Promise<{ checked: number; settled: number; errors: string[] }> {
  const picks = await prisma.bet.findMany({
    where: { status: 'PENDING', gameStartTime: { lte: now, gt: new Date(now.getTime() - LIVE_FOR_MS) } },
    orderBy: { gameStartTime: 'desc' },
    select: PICK,
  });
  if (picks.length === 0) return { checked: 0, settled: 0, errors: [] };

  const mine = await claim(picks.map((p) => p.id));
  // Longest since the last check first, in case time runs out
  const queue = picks.filter((p) => mine.has(p.id)).sort((a, b) => (a.live?.checkedAt.getTime() ?? 0) - (b.live?.checkedAt.getTime() ?? 0));
  const espn = openEspn();
  const errors: string[] = [];
  let checked = 0;
  let settled = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let pick = queue.shift(); pick && Date.now() - now.getTime() < STOP_AFTER_MS; pick = queue.shift()) {
        try {
          if (await check(pick, espn)) settled++;
          checked++;
        } catch (err) {
          errors.push(`${pick.id}: ${err instanceof Error ? err.message : 'unknown error'}`);
        }
      }
    })
  );
  if (errors.length > 0) console.error('[live]', errors.join('; '));
  return { checked, settled, errors };
}
