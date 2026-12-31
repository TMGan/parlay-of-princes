import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { handleError, handleValidationError } from '@/lib/security/error-handler';

/** Everything the corrections screen needs for one player: leagues, picks and past point changes. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const userId = req.nextUrl.searchParams.get('userId');
    if (!userId) return handleValidationError('userId is required');

    const [memberships, bets, adjustments] = await Promise.all([
      prisma.leagueMember.findMany({
        where: { userId, status: 'ACTIVE' },
        include: { league: { select: { id: true, name: true } } },
        orderBy: { joinedAt: 'desc' },
      }),
      prisma.bet.findMany({
        where: { userId },
        select: {
          id: true,
          leagueId: true,
          weekNumber: true,
          description: true,
          oddsLocked: true,
          isKingLock: true,
          isBonusBet: true,
          status: true,
          pointsAwarded: true,
          slip: { select: { betId: true } },
        },
        orderBy: [{ weekNumber: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.pointAdjustment.findMany({
        where: { userId },
        select: { id: true, leagueId: true, amount: true, reason: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      leagues: memberships.map((m) => ({
        id: m.league.id,
        name: m.league.name,
        points: m.leaguePoints,
        wins: m.leagueBetsWon,
        bestHit: m.leagueBiggestHit,
        winsByHand: m.leagueBetsWonOffset,
        bestHitByHand: m.leagueBiggestHitOverride !== null,
      })),
      bets: bets.map(({ slip, ...bet }) => ({ ...bet, hasSlip: slip !== null })),
      adjustments,
    });
  } catch (error) {
    return handleError(error, 'Get Corrections');
  }
}
