import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { refreshLive } from '@/lib/live/refresh';
import { handleError } from '@/lib/security/error-handler';

export const maxDuration = 60;

/** Someone is watching: bring the live picks up to date. Picks checked moments ago are skipped. */
export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { checked, settled } = await refreshLive();
    return NextResponse.json({ checked, settled });
  } catch (error) {
    return handleError(error, 'Live Picks');
  }
}
