import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getUnreadCounts } from '@/lib/db/chat-queries';
import { handleError } from '@/lib/security/error-handler';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json(await getUnreadCounts(user.id));
  } catch (error) {
    return handleError(error, 'Unread Messages');
  }
}
