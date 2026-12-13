import { getLeagueLeaderboard } from '@/lib/db/league-queries';
import { prisma } from '@/lib/db/client';
import type { StandingsRow } from '@/components/leagues/StandingsTable';

export const FORM_WEEKS = 6;

/**
 * Standings rows for a league, with each player's points in the last FORM_WEEKS
 * finished weeks (oldest first) for the form strip.
 */
export async function getStandingsRows(leagueId: string, currentWeek: number) {
  const formWeeks = Array.from({ length: FORM_WEEKS }, (_, i) => currentWeek - FORM_WEEKS + i).filter((w) => w >= 1);

  const [standings, weekly] = await Promise.all([
    getLeagueLeaderboard(leagueId),
    prisma.bet.groupBy({
      by: ['userId', 'weekNumber'],
      where: { leagueId, weekNumber: { in: formWeeks }, status: 'WON' },
      _sum: { pointsAwarded: true },
    }),
  ]);

  const weekPoints = new Map(weekly.map((w) => [`${w.userId}:${w.weekNumber}`, w._sum.pointsAwarded ?? 0]));
  const rows: StandingsRow[] = standings.map((s) => ({
    userId: s.userId,
    username: s.username,
    points: s.totalPoints,
    won: s.betsWon,
    lost: s.betsLost,
    biggestOdds: s.biggestOdds,
    form: formWeeks.map((w) => weekPoints.get(`${s.userId}:${w}`) ?? 0),
  }));

  return { rows, formWeeks };
}
