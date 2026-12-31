import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { getLeagueSeasons, getSeasonRecords } from '@/lib/leagues/season-records';
import { weekOf } from '@/lib/utils/format';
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
        select: { id: true, leagueId: true, season: true, amount: true, reason: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // One entry per league and season, newest season first
    const leagues = await Promise.all(
      memberships.map(async ({ league }) => {
        const seasons = await getLeagueSeasons(league.id);
        return Promise.all(
          seasons.map(async (season) => {
            const record = (await getSeasonRecords(league.id, season))(userId);
            return {
              id: league.id,
              name: league.name,
              season,
              points: record.points,
              wins: record.won,
              bestHit: record.bestHit,
              winsByHand: record.winsByHand,
              bestHitByHand: record.bestHitByHand,
            };
          })
        );
      })
    );

    return NextResponse.json({
      leagues: leagues.flat(),
      bets: bets.map(({ slip, ...bet }) => ({ ...bet, season: weekOf(bet.weekNumber).season, hasSlip: slip !== null })),
      adjustments,
    });
  } catch (error) {
    return handleError(error, 'Get Corrections');
  }
}
