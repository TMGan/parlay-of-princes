import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { canAdjustUserPoints } from '@/lib/auth/permissions';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { prisma } from '@/lib/db/client';
import { updateUserStats } from '@/lib/db/queries';
import { getSeasonRecords } from '@/lib/leagues/season-records';
import { isSeason } from '@/lib/utils/format';

interface RequestBody {
  userId: string;
  leagueId: string;
  season: number;
  /** What the player's win total should read */
  betsWon?: number;
  /** What their best hit should read; null goes back to the one from their picks */
  biggestHit?: number | null;
}

const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 10_000_000;

/**
 * Set a player's win total or best hit for one season to the right number. The admin says what
 * it should be; we store the difference from their picks, so later results keep counting.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const { userId, leagueId, season, betsWon, biggestHit } = (await req.json()) as RequestBody;

    if (!userId || !leagueId) return handleValidationError('userId and leagueId are required');
    if (!isSeason(season)) return handleValidationError('Choose a season');
    if (betsWon === undefined && biggestHit === undefined) return handleValidationError('Nothing to change');
    if (betsWon !== undefined && !isCount(betsWon)) return handleValidationError('Wins must be 0 or more');
    if (biggestHit !== undefined && biggestHit !== null && !isCount(biggestHit)) {
      return handleValidationError('Best hit must be 0 or more');
    }

    const [targetUser, memberships] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.leagueMember.findMany({ where: { userId, status: 'ACTIVE' }, select: { leagueId: true } }),
    ]);
    if (!targetUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (!memberships.some((m) => m.leagueId === leagueId)) {
      return handleValidationError('User is not an active member of this league');
    }
    if (!canAdjustUserPoints(admin.email, targetUser.email, targetUser.role)) {
      return NextResponse.json({ error: "You cannot adjust this user's stats" }, { status: 403 });
    }

    const record = (await getSeasonRecords(leagueId, season))(userId);
    const change = {
      ...(betsWon !== undefined ? { winsOffset: betsWon - (record.won - record.winsByHand) } : {}),
      ...(biggestHit !== undefined ? { bestHit: biggestHit } : {}),
    };
    await prisma.seasonOverride.upsert({
      where: { leagueId_userId_season: { leagueId, userId, season } },
      create: { leagueId, userId, season, ...change },
      update: change,
    });

    // In one league, the all-time numbers follow from that league's seasons.
    if (memberships.length === 1) {
      const overrides = await prisma.seasonOverride.findMany({ where: { leagueId, userId } });
      const setByHand = overrides.flatMap((o) => (o.bestHit === null ? [] : [o.bestHit]));
      await prisma.user.update({
        where: { id: userId },
        data: {
          ...(betsWon !== undefined ? { betsWonOffset: overrides.reduce((sum, o) => sum + o.winsOffset, 0) } : {}),
          ...(biggestHit !== undefined ? { biggestHitOverride: setByHand.length > 0 ? Math.max(...setByHand) : null } : {}),
        },
      });
    }

    await updateUserStats(userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Adjust Stats');
  }
}
