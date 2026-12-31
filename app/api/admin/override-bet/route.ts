import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { updateBetStatus, updateUserStats } from '@/lib/db/queries';
import { createBetResolvedActivities, updateLeagueMemberStats } from '@/lib/db/league-queries';

const RESULTS = ['WON', 'LOST', 'VOIDED'] as const;
type Result = (typeof RESULTS)[number];

/** Set the right result on a pick. Points, wins and standings follow from it. */
export async function POST(req: Request) {
  try {
    await requireAdmin();

    const { betId, status } = (await req.json()) as { betId?: string; status?: Result };
    if (!betId) return handleValidationError('Bet ID required');
    if (!status || !RESULTS.includes(status)) {
      return handleValidationError('Result must be WON, LOST or VOIDED');
    }

    const before = await prisma.bet.findUnique({
      where: { id: betId },
      include: { user: { select: { username: true } } },
    });
    if (!before) return NextResponse.json({ error: 'Bet not found' }, { status: 404 });
    if (before.status === status) return handleValidationError('That is already the result');

    const after = await updateBetStatus(betId, status, { keepResolvedAt: true });
    // Both the overall totals and the league standings are built from picks
    await Promise.all([updateUserStats(before.userId), updateLeagueMemberStats(before.userId)]);
    await createBetResolvedActivities(
      before.userId,
      before.user.username,
      before.description,
      status,
      after.pointsAwarded
    );

    return NextResponse.json({
      success: true,
      oldStatus: before.status,
      newStatus: status,
      pointsAdjustment: (after.pointsAwarded ?? 0) - (before.pointsAwarded ?? 0),
    });
  } catch (error) {
    return handleError(error, 'Override Bet');
  }
}
