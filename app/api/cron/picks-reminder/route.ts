/**
 * Last-day picks reminder. Runs daily at 4 PM UTC (around noon ET) and only texts on
 * the last day of a week: usually Sunday, but December 31 when a season ends.
 * Texts every opted-in user who hasn't placed ANY bets this week yet.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';
import { sendSmsBulk } from '@/lib/services/sms';
import { getWeekNumber, weekOf } from '@/lib/utils/format';

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: NextRequest) {
  // Verify legitimate cron call
  const authHeader = req.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const currentWeek = getWeekNumber(now);
  if (getWeekNumber(new Date(now.getTime() + 86400000)) === currentWeek) {
    return NextResponse.json({ message: 'Not the last day of the week', sent: 0 });
  }

  // Find all opted-in users with a phone number
  const optedIn = await prisma.user.findMany({
    where: { smsOptIn: true, phoneNumber: { not: null } },
    select: { id: true, phoneNumber: true },
  });

  if (optedIn.length === 0) {
    return NextResponse.json({ message: 'No opted-in users', sent: 0 });
  }

  // Find which of those users already placed at least one bet this week
  const alreadyBet = await prisma.bet.findMany({
    where: {
      userId: { in: optedIn.map((u) => u.id) },
      weekNumber: currentWeek,
    },
    select: { userId: true },
    distinct: ['userId'],
  });

  const alreadyBetIds = new Set(alreadyBet.map((b) => b.userId));

  // Only text users who haven't placed picks yet
  const toRemind = optedIn
    .filter((u) => !alreadyBetIds.has(u.id))
    .map((u) => u.phoneNumber!)
    .filter((n) => n.startsWith('+'));

  if (toRemind.length === 0) {
    return NextResponse.json({ message: 'All opted-in users have placed picks', sent: 0 });
  }

  const body =
    `Parlay of Princes: last day for Week ${weekOf(currentWeek).week} and you have no picks in yet. ` +
    `Get them in before midnight ET.`;

  await sendSmsBulk(toRemind, body);

  return NextResponse.json({
    message: 'Reminder sent',
    sent: toRemind.length,
    week: currentWeek,
  });
}
