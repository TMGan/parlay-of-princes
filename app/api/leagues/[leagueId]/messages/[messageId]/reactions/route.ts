import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { isLeagueMember } from '@/lib/db/league-queries';
import { isLeagueMessage, toggleReaction } from '@/lib/db/chat-queries';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { REACTIONS } from '@/lib/types/chat';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ leagueId: string; messageId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { leagueId, messageId } = await params;
    if (!(await isLeagueMember(leagueId, user.id))) {
      return NextResponse.json({ error: 'Not a member of this league' }, { status: 403 });
    }

    const { emoji } = await req.json();
    if (!REACTIONS.includes(emoji)) return handleValidationError('Unknown reaction');
    if (!(await isLeagueMessage(leagueId, messageId))) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    await toggleReaction(messageId, user.id, emoji);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'React to Message');
  }
}
