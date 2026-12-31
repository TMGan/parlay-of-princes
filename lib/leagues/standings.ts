import { getLeagueLeaderboard } from '@/lib/db/league-queries';
import { prisma } from '@/lib/db/client';
import { getWeekNumber, seasonAt, seasonWeeks } from '@/lib/utils/format';
import type { StandingsRow } from '@/components/leagues/StandingsTable';

export const FORM_WEEKS = 6;

/**
 * Standings rows for a league in one season, with each player's points in its last
 * FORM_WEEKS finished weeks (oldest first) for the form strip.
 */
export async function getStandingsRows(leagueId: string, season: number = seasonAt()) {
  const { first, last } = seasonWeeks(season);
  const nextWeek = Math.min(getWeekNumber(new Date()), last + 1);
  const formWeeks = Array.from({ length: FORM_WEEKS }, (_, i) => nextWeek - FORM_WEEKS + i).filter((w) => w >= first);

  const [standings, weekly] = await Promise.all([
    getLeagueLeaderboard(leagueId, season),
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

/** Who finished first in a season, and how many of its picks still need a result. */
export async function getSeasonResult(leagueId: string, season: number) {
  const { first, last } = seasonWeeks(season);
  const [standings, open] = await Promise.all([
    getLeagueLeaderboard(leagueId, season),
    prisma.bet.count({ where: { leagueId, weekNumber: { gte: first, lte: last }, status: 'PENDING' } }),
  ]);
  const top = standings[0];
  return top && top.totalPoints > 0 ? { username: top.username, points: top.totalPoints, open } : null;
}
