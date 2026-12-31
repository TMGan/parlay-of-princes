import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';

/**
 * Only Vercel's schedule may run the cron jobs: it sends CRON_SECRET with each call.
 * Returns the refusal to send back, or null when the call is allowed.
 */
export function refuseCron(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  // Without a secret anyone could run the job, so don't run it at all
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET is not set' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

/** The database's own timer proves itself with a key it made up, which nobody has to copy anywhere. */
export async function refuseTimer(req: Request): Promise<NextResponse | null> {
  const given = req.headers.get('authorization');
  const key = given ? await prisma.appSecret.findUnique({ where: { name: 'live-timer' } }) : null;
  return key && given === `Bearer ${key.value}` ? null : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
