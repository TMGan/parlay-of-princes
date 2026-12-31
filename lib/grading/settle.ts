import { prisma } from '@/lib/db/client';
import { createBetResolvedActivities } from '@/lib/db/league-queries';
import { getUserById, updateBetStatus, updateUserStats } from '@/lib/db/queries';
import type { Verdict } from './grade';

/** Save a result and recount the player's totals. Returns the pick, or null if someone settled it first. */
export async function settlePick(id: string, verdict: Extract<Verdict, { note: string }>) {
  // An admin may have settled it while we were looking things up
  const current = await prisma.bet.findUnique({ where: { id }, select: { status: true } });
  if (current?.status !== 'PENDING') return null;

  const bet = await updateBetStatus(id, verdict.status, { note: verdict.note });
  const [user] = await Promise.all([getUserById(bet.userId), updateUserStats(bet.userId)]);
  if (user) await createBetResolvedActivities(bet.userId, user.username, bet.description, verdict.status, bet.pointsAwarded);
  return bet;
}
