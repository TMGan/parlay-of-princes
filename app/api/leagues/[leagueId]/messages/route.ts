import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { isLeagueMember } from '@/lib/db/league-queries';
import { getLeagueMessages, createMessage, isLeagueMessage, markChatRead } from '@/lib/db/chat-queries';
import { rateLimit, createRateLimitResponse } from '@/lib/security/rate-limit';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { sanitizeString } from '@/lib/security/validation';

/** The latest messages, oldest first. With ?before=<message id>, the ones before it. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ leagueId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { leagueId } = await params;

    const isMember = await isLeagueMember(leagueId, user.id);
    if (!isMember) {
      return NextResponse.json({ error: 'Not a member of this league' }, { status: 403 });
    }

    const before = new URL(req.url).searchParams.get('before');
    if (before && !(await isLeagueMessage(leagueId, before))) return handleValidationError('Message not found');

    return NextResponse.json(await getLeagueMessages(leagueId, { before }));
  } catch (error) {
    return handleError(error, 'Get Messages');
  }
}

/** Mark the chat as read up to now. */
export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ leagueId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { leagueId } = await params;
    await markChatRead(leagueId, user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Mark Chat Read');
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ leagueId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { leagueId } = await params;

    const isMember = await isLeagueMember(leagueId, user.id);
    if (!isMember) {
      return NextResponse.json({ error: 'Not a member of this league' }, { status: 403 });
    }

    const body = await req.json();
    const { content, replyToId } = body;

    if (!content || typeof content !== 'string') {
      return handleValidationError('Message content is required');
    }

    const sanitized = sanitizeString(content, 500);
    if (sanitized.length === 0) {
      return handleValidationError('Message cannot be empty');
    }

    if (replyToId != null && (typeof replyToId !== 'string' || !(await isLeagueMessage(leagueId, replyToId)))) {
      return handleValidationError('The message you are replying to is gone');
    }
    if (!rateLimit(`chat-${user.id}`, 60).success) {
      return createRateLimitResponse('Too many messages. Try again in a few minutes.');
    }

    const message = await createMessage(leagueId, user.id, sanitized, replyToId ?? null);

    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    return handleError(error, 'Send Message');
  }
}
