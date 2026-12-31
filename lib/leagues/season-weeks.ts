import { cache } from 'react';
import { prisma } from '@/lib/db/client';
import { pickValue } from '@/lib/dashboard/week';
import { FIRST_SEASON, getWeekNumber, seasonWeeks, weekOf } from '@/lib/utils/format';
import { compareWeeks, NO_PICKS, pairings, weekAwards, type Awards, type PlayerWeek, type Weeks } from './week-math';

export interface MatchupSide extends PlayerWeek {
  userId: string;
  username: string;
}

export interface MatchupView {
  id: string;
  week: number;
  home: MatchupSide;
  away: MatchupSide;
  /** The week is over and both players' picks are settled. */
  final: boolean;
  /** Set once final. Null in a final matchup means a tie. */
  winnerId: string | null;
}

export interface MatchupRecord {
  won: number;
  lost: number;
  tied: number;
}

/**
 * A league's season week by week: matchups with scores, awards, and who holds them.
 * All worked out from picks when shown, so a corrected result corrects these too.
 */
export const getSeasonWeeks = cache(async (leagueId: string, season: number) => {
  const { first, last } = seasonWeeks(season);
  const [members, picks, changes, pairs] = await Promise.all([
    prisma.leagueMember.findMany({
      where: { leagueId, status: 'ACTIVE' },
      select: { userId: true, user: { select: { username: true } } },
    }),
    prisma.bet.findMany({
      where: { leagueId, weekNumber: { gte: first, lte: last } },
      select: { userId: true, weekNumber: true, status: true, pointsAwarded: true, oddsLocked: true, isKingLock: true, isBonusBet: true },
    }),
    // Same rule as the standings: point changes with no league count in all of them
    prisma.pointAdjustment.groupBy({
      by: ['userId'],
      where: { season, OR: [{ leagueId }, { leagueId: null }] },
      _sum: { amount: true },
    }),
    prisma.matchup.findMany({
      where: { leagueId, weekNumber: { gte: first, lte: last } },
      orderBy: { id: 'asc' },
      select: { id: true, weekNumber: true, home: { select: { id: true, username: true } }, away: { select: { id: true, username: true } } },
    }),
  ]);

  const weeks: Weeks = new Map();
  for (const p of picks) {
    let players = weeks.get(p.weekNumber);
    if (!players) weeks.set(p.weekNumber, (players = new Map()));
    let w = players.get(p.userId);
    if (!w) players.set(p.userId, (w = { ...NO_PICKS }));
    if (!p.isBonusBet) w.picks++;
    if (p.status === 'WON') {
      w.points += p.pointsAwarded ?? 0;
      w.bestHit = Math.max(w.bestHit, p.pointsAwarded ?? 0);
    } else if (p.status === 'PENDING') {
      w.open++;
      w.inPlay += pickValue(p.oddsLocked, p.isKingLock);
    }
  }

  const currentWeek = getWeekNumber(new Date());
  const playerWeek = (week: number, userId: string) => weeks.get(week)?.get(userId) ?? NO_PICKS;

  const matchups: MatchupView[] = pairs.map((m) => {
    const side = (u: { id: string; username: string }) => ({ userId: u.id, username: u.username, ...playerWeek(m.weekNumber, u.id) });
    const home = side(m.home);
    const away = side(m.away);
    const final = m.weekNumber < currentWeek && home.open === 0 && away.open === 0;
    const lead = compareWeeks(home, away);
    return { id: m.id, week: m.weekNumber, home, away, final, winnerId: !final || lead === 0 ? null : lead > 0 ? home.userId : away.userId };
  });

  const records = new Map<string, MatchupRecord>();
  for (const m of matchups) {
    if (!m.final) continue;
    for (const { userId } of [m.home, m.away]) {
      const r = records.get(userId) ?? { won: 0, lost: 0, tied: 0 };
      if (m.winnerId === null) r.tied++;
      else if (m.winnerId === userId) r.won++;
      else r.lost++;
      records.set(userId, r);
    }
  }

  const names = new Map(members.map((m) => [m.userId, m.user.username]));
  const extra = new Map(changes.map((c) => [c.userId, c._sum.amount ?? 0]));
  const awards = new Map<number, Awards>();
  const titles = new Map<string, number>();
  for (const [week, players] of [...weeks].sort(([a], [b]) => a - b)) {
    // Given out once every pick of a finished week has a result
    if (week >= currentWeek || [...players.values()].some((p) => p.open > 0)) continue;
    const a = weekAwards(week, first, weeks, [...names.keys()], extra);
    awards.set(week, a);
    if (a.prince) titles.set(a.prince.userId, (titles.get(a.prince.userId) ?? 0) + 1);
  }

  return { names, matchups, records, awards, titles };
});

export interface CurrentAwards {
  week: number;
  prince: { userId: string; username: string; points: number };
  climber: { username: string; places: number } | null;
}

/** The latest Prince of the Week. A new season keeps last season's until it has its own. */
export async function getCurrentAwards(leagueId: string, season: number): Promise<CurrentAwards | null> {
  for (const s of [season, season - 1]) {
    if (s < FIRST_SEASON) continue;
    const { awards, names } = await getSeasonWeeks(leagueId, s);
    for (const [week, { prince, climber }] of [...awards].reverse()) {
      if (!prince) continue;
      return {
        week,
        prince: { ...prince, username: names.get(prince.userId)! },
        climber: climber && { username: names.get(climber.userId)!, places: climber.places },
      };
    }
  }
  return null;
}

/** Draw this week's matchups for every league that doesn't have them yet. */
export async function drawMatchups(now: Date = new Date()): Promise<number> {
  const weekNumber = getWeekNumber(now);
  const { season, week } = weekOf(weekNumber);
  const leagues = await prisma.league.findMany({
    where: { matchups: { none: { weekNumber } } },
    select: {
      id: true,
      members: { where: { status: 'ACTIVE' }, orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }], select: { userId: true } },
    },
  });
  const data = leagues.flatMap((l) =>
    // The season shifts the start, so Week 1 isn't the same matchup every year
    pairings(l.members.map((m) => m.userId), season + week).map(([homeId, awayId]) => ({ leagueId: l.id, weekNumber, homeId, awayId }))
  );
  if (data.length === 0) return 0;
  // Two runs at once can't double up: a player has one matchup a week in the database
  return (await prisma.matchup.createMany({ data, skipDuplicates: true })).count;
}
