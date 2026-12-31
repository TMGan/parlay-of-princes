import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { sanitizeString } from '@/lib/security/validation';
import { DEFAULT_MAX_ODDS, oddsError } from '@/lib/utils/odds';
import { handleError, handleValidationError } from '@/lib/security/error-handler';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ betId: string }> }
) {
  try {
    const user = await requireAuth();
    const { betId } = await context.params;
    const { description, oddsAmerican } = await req.json();

    const bet = await prisma.bet.findUnique({
      where: { id: betId },
      include: { league: { select: { maxOdds: true } } },
    });
    if (!bet) return NextResponse.json({ error: 'Bet not found' }, { status: 404 });
    if (bet.userId !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (bet.status !== 'PENDING') return handleValidationError('Can only edit pending bets');
    if (new Date(bet.gameStartTime) <= new Date()) return handleValidationError('Game has already started');

    const updates: Record<string, string | number> = {};

    if (description !== undefined) {
      const clean = sanitizeString(description, 500).trim();
      if (!clean) return handleValidationError('Description cannot be empty');
      updates.description = clean;
    }

    if (oddsAmerican !== undefined) {
      const odds = Number(oddsAmerican);
      // A pick placed under a higher cap can still have its wording edited.
      const cap = bet.league ? bet.league.maxOdds : DEFAULT_MAX_ODDS;
      const oddsProblem = odds === bet.oddsLocked ? null : oddsError(odds, cap);
      if (oddsProblem) return handleValidationError(oddsProblem);
      updates.oddsAmerican = odds;
      updates.oddsLocked = odds;
    }

    if (Object.keys(updates).length === 0) return handleValidationError('No changes provided');

    const updated = await prisma.bet.update({ where: { id: betId }, data: { ...updates, gradeNote: null } });
    return NextResponse.json({ success: true, bet: updated });
  } catch (error) {
    return handleError(error, 'Edit Bet');
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ betId: string }> }
) {
  try {
    const user = await requireAuth();
    const { betId } = await context.params;

    // Verify the bet belongs to the user and is still pending
    const bet = await prisma.bet.findUnique({
      where: { id: betId },
    });

    if (!bet) {
      return NextResponse.json({ error: 'Bet not found' }, { status: 404 });
    }

    if (bet.userId !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (bet.status !== 'PENDING') {
      return NextResponse.json(
        { error: 'Can only delete pending bets' },
        { status: 400 }
      );
    }

    // A pick is locked once its game starts; deleting it then would let a player
    // drop a pick that is going badly and replace it.
    if (new Date(bet.gameStartTime) <= new Date()) {
      return NextResponse.json(
        { error: 'This game has started, so the pick is locked' },
        { status: 400 }
      );
    }

    // Same conditions inside the delete, so a game that starts mid-request can't slip through.
    const { count } = await prisma.bet.deleteMany({
      where: { id: betId, userId: user.id, status: 'PENDING', gameStartTime: { gt: new Date() } },
    });
    if (count === 0) {
      return NextResponse.json(
        { error: 'This game has started, so the pick is locked' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Delete bet error:', error);

    if (message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json(
      { error: 'Failed to delete bet' },
      { status: 500 }
    );
  }
}
