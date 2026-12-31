/**
 * Called by the timer inside the database (prisma/sql/2026-12-31-batch-4-timer.sql) every two
 * minutes while a picked game is on, so alerts and results don't wait for someone to open the app.
 */
import { NextResponse } from 'next/server';
import { refreshLive } from '@/lib/live/refresh';
import { refuseTimer } from '@/lib/security/cron';

export const maxDuration = 60;

export async function POST(req: Request) {
  const refused = await refuseTimer(req);
  if (refused) return refused;
  const { checked, settled, errors } = await refreshLive();
  return NextResponse.json({ checked, settled, errors: errors.length });
}
