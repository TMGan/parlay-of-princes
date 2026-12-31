/**
 * What the app itself posts in a league's chat: winning picks and the weekly awards.
 * Each post has a key, so it goes up once and follows later corrections.
 */
import type { Bet } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { formatOdds, formatPoints, getWeekNumber, weekName, weekOf } from '@/lib/utils/format';
import { getSeasonWeeks } from './season-weeks';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Post a win, or take the post down if the pick turns out not to have won. */
export async function postResult(bet: Bet): Promise<void> {
  const eventKey = `win:${bet.id}`;
  if (bet.status !== 'WON') {
    await prisma.message.deleteMany({ where: { eventKey } });
    return;
  }
  // Settling an old pick isn't news
  if (!bet.leagueId || bet.weekNumber < getWeekNumber(new Date()) - 1) return;
  const what = bet.isKingLock ? 'King Lock hit' : 'Hit';
  const content = `${what} for ${formatPoints(bet.pointsAwarded ?? 0)} points: ${bet.description} (${formatOdds(bet.oddsLocked)})`;
  await prisma.message.upsert({
    where: { eventKey },
    create: { eventKey, kind: 'WIN', leagueId: bet.leagueId, userId: bet.userId, content },
    update: { content },
  });
}

const WEEKS_BACK = 3;

/** Post awards for recent weeks that are fully settled, and fix a post if a result changed since. */
export async function postAwards(now: Date = new Date()): Promise<number> {
  const current = getWeekNumber(now);
  const leagues = await prisma.league.findMany({ select: { id: true } });
  let posted = 0;
  for (const { id: leagueId } of leagues) {
    for (let week = Math.max(1, current - WEEKS_BACK); week < current; week++) {
      const { awards, names } = await getSeasonWeeks(leagueId, weekOf(week).season);
      const eventKey = `awards:${leagueId}:${week}`;
      const { prince = null, climber = null } = awards.get(week) ?? {};
      const old = await prisma.message.findUnique({ where: { eventKey }, select: { userId: true, content: true } });
      if (!prince) {
        if (old) await prisma.message.deleteMany({ where: { eventKey } });
        continue;
      }
      const content =
        `Prince of the Week, ${weekName(week, now)}: ${formatPoints(prince.points)} points.` +
        (climber ? ` Biggest climber: ${names.get(climber.userId)}, up ${plural(climber.places, 'place')}.` : '');
      if (old?.content === content && old.userId === prince.userId) continue;
      await prisma.message.upsert({
        where: { eventKey },
        create: { eventKey, kind: 'AWARDS', leagueId, userId: prince.userId, content },
        update: { userId: prince.userId, content },
      });
      posted++;
    }
  }
  return posted;
}
