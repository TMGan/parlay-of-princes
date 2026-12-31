/** What the main admin can do to any league: add and remove players, or delete it. */
import { prisma } from '@/lib/db/client';
import { updateUserStats } from '@/lib/db/queries';

/** A reason the admin can act on. Anything else is an unexpected error. */
export class LeagueAdminError extends Error {}

/** Add a player, or bring back one who left. Their old picks in the league count again. */
export async function addMember(leagueId: string, userId: string): Promise<void> {
  const [league, user] = await Promise.all([
    prisma.league.findUnique({
      where: { id: leagueId },
      select: { maxMembers: true, _count: { select: { members: { where: { status: 'ACTIVE', userId: { not: userId } } } } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
  ]);
  if (!league) throw new LeagueAdminError('That league no longer exists');
  if (!user) throw new LeagueAdminError('That player no longer exists');
  if (league._count.members >= league.maxMembers) throw new LeagueAdminError(`The league is full, with ${league.maxMembers} players`);
  await prisma.leagueMember.upsert({
    where: { leagueId_userId: { leagueId, userId } },
    create: { leagueId, userId, status: 'ACTIVE' },
    update: { status: 'ACTIVE' },
  });
}

/** Take a player out. Their picks are kept, so adding them again restores everything. */
export async function removeMember(leagueId: string, userId: string): Promise<void> {
  const league = await prisma.league.findUnique({ where: { id: leagueId }, select: { creatorId: true } });
  if (!league) throw new LeagueAdminError('That league no longer exists');
  if (league.creatorId === userId) throw new LeagueAdminError('This player runs the league, so they can’t be removed');
  const { count } = await prisma.leagueMember.updateMany({ where: { leagueId, userId, status: { not: 'REMOVED' } }, data: { status: 'REMOVED' } });
  if (count === 0) throw new LeagueAdminError('That player isn’t in this league');
}

/** Delete a league for good, with its picks and adjustments. `name` has to be typed exactly. */
export async function deleteLeague(leagueId: string, name: string): Promise<{ picks: number }> {
  const { picks, userIds } = await prisma.$transaction(
    async (tx) => {
      const league = await tx.league.findUnique({ where: { id: leagueId }, select: { name: true } });
      if (!league) throw new LeagueAdminError('That league no longer exists');
      if (league.name.trim() !== name.trim()) throw new LeagueAdminError('The name doesn’t match');
      const [bets, adjustments] = await Promise.all([
        tx.bet.findMany({ where: { leagueId }, distinct: ['userId'], select: { userId: true } }),
        tx.pointAdjustment.findMany({ where: { leagueId }, distinct: ['userId'], select: { userId: true } }),
      ]);
      // Left behind, these lose their league: adjustments without one count in every league
      const { count } = await tx.bet.deleteMany({ where: { leagueId } });
      await tx.pointAdjustment.deleteMany({ where: { leagueId } });
      await tx.league.delete({ where: { id: leagueId } });
      return { picks: count, userIds: [...new Set([...bets, ...adjustments].map((x) => x.userId))] };
    },
    { timeout: 20_000 }
  );
  // The league is gone either way: a total that fails here is recounted at the player's next result
  for (const id of userIds) await updateUserStats(id).catch((err) => console.error('[delete league] recount failed:', id, err));
  return { picks };
}
