/**
 * Last-day picks reminder. Runs daily at 4 PM UTC (around noon ET) and only sends on
 * the last day of a week: usually Sunday, but December 31 when a season ends.
 * Alerts every player who wants this reminder and hasn't placed ANY bets this week yet.
 */

import { NextRequest, NextResponse } from 'next/server';
import { refuseCron } from '@/lib/security/cron';
import { sendAlert } from '@/lib/services/alerts';
import { getWeekNumber, weekOf } from '@/lib/utils/format';

export async function GET(req: NextRequest) {
  const refused = refuseCron(req);
  if (refused) return refused;

  const now = new Date();
  const currentWeek = getWeekNumber(now);
  if (getWeekNumber(new Date(now.getTime() + 86400000)) === currentWeek) {
    return NextResponse.json({ message: 'Not the last day of the week', sent: 0 });
  }

  const sent = await sendAlert(
    'lastDay',
    {
      title: `Last day for Week ${weekOf(currentWeek).week}`,
      body: 'You have no picks in yet. Get them in before midnight ET.',
      url: '/odds',
    },
    { bets: { none: { weekNumber: currentWeek } } }
  );

  return NextResponse.json({
    message: sent.texts + sent.devices > 0 ? 'Reminder sent' : 'Nobody to remind',
    sent: sent.texts,
    devices: sent.devices,
    week: currentWeek,
  });
}
