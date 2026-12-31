import { prisma } from '@/lib/db/client';
import { seasonAt, seasonWeeks, weekOf } from '@/lib/utils/format';

export interface SeasonRecord {
  points: number;
  won: number;
  /** Any settled pick that didn't win: lost or voided. */
  lost: number;
  /** Highest odds on a winning pick. */
  biggestOdds: number;
  /** Most points from one pick, or what an admin set. */
  bestHit: number;
  winsByHand: number;
  bestHitByHand: boolean;
}

const EMPTY: SeasonRecord = {
  points: 0,
  won: 0,
  lost: 0,
  biggestOdds: 0,
  bestHit: 0,
  winsByHand: 0,
  bestHitByHand: false,
};

/**
 * Every player's record in a league for one season, worked out from their picks,
 * point changes and corrections. Nothing is stored, so a new season starts at
 * zero by itself and old seasons stay as they were.
 */
export async function getSeasonRecords(leagueId: string, season: number): Promise<(userId: string) => SeasonRecord> {
  const { first, last } = seasonWeeks(season);
  const [picks, changes, overrides] = await Promise.all([
    prisma.bet.groupBy({
      by: ['userId', 'status'],
      where: { leagueId, weekNumber: { gte: first, lte: last }, status: { not: 'PENDING' } },
      _count: { _all: true },
      _sum: { pointsAwarded: true },
      _max: { pointsAwarded: true, oddsLocked: true },
    }),
    // Point changes with no league predate leagues and count in all of them.
    prisma.pointAdjustment.groupBy({
      by: ['userId'],
      where: { season, OR: [{ leagueId }, { leagueId: null }] },
      _sum: { amount: true },
    }),
    prisma.seasonOverride.findMany({ where: { leagueId, season } }),
  ]);

  const records = new Map<string, SeasonRecord>();
  const record = (userId: string) => {
    let r = records.get(userId);
    if (!r) records.set(userId, (r = { ...EMPTY }));
    return r;
  };

  for (const group of picks) {
    const r = record(group.userId);
    if (group.status === 'WON') {
      r.points += group._sum.pointsAwarded ?? 0;
      r.won += group._count._all;
      r.biggestOdds = group._max.oddsLocked ?? 0;
      r.bestHit = group._max.pointsAwarded ?? 0;
    } else {
      r.lost += group._count._all;
    }
  }
  for (const c of changes) record(c.userId).points += c._sum.amount ?? 0;
  for (const o of overrides) {
    const r = record(o.userId);
    r.won += o.winsOffset;
    r.winsByHand = o.winsOffset;
    if (o.bestHit !== null) {
      r.bestHit = o.bestHit;
      r.bestHitByHand = true;
    }
  }

  return (userId) => records.get(userId) ?? EMPTY;
}

/** Seasons a league has played, newest first. The current one is always there. */
export async function getLeagueSeasons(leagueId: string): Promise<number[]> {
  const current = seasonAt();
  const { _min } = await prisma.bet.aggregate({ where: { leagueId }, _min: { weekNumber: true } });
  const first = _min.weekNumber === null ? current : Math.min(current, weekOf(_min.weekNumber).season);
  return Array.from({ length: current - first + 1 }, (_, i) => current - i);
}

/** A player's record in a league with all its seasons added up. Null in a league's first season. */
export async function getAllTimeRecord(leagueId: string, userId: string) {
  const seasons = await getLeagueSeasons(leagueId);
  if (seasons.length < 2) return null;
  const records = await Promise.all(seasons.map(async (s) => (await getSeasonRecords(leagueId, s))(userId)));
  const sum = (key: 'points' | 'won' | 'lost') => records.reduce((total, r) => total + r[key], 0);
  return { points: sum('points'), won: sum('won'), lost: sum('lost') };
}
