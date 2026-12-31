import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { isLeagueAdmin } from '@/lib/db/league-queries';
import { decodeSlipImage } from '@/lib/betting/slip-image';
import { handleError } from '@/lib/security/error-handler';

/**
 * The slip screenshot saved with a pick. Slips can show stakes and balances, so
 * only the player, their league's admins and site admins can open one.
 */
export async function GET(_req: Request, context: { params: Promise<{ betId: string }> }) {
  try {
    const user = await requireAuth();
    const { betId } = await context.params;

    const bet = await prisma.bet.findUnique({
      where: { id: betId },
      select: { userId: true, leagueId: true },
    });
    const allowed =
      bet &&
      (bet.userId === user.id ||
        user.role === 'ADMIN' ||
        (bet.leagueId !== null && (await isLeagueAdmin(bet.leagueId, user.id))));
    // Same answer for "not yours" and "doesn't exist"
    if (!allowed) return NextResponse.json({ error: 'Screenshot not found' }, { status: 404 });

    const slip = await prisma.betSlip.findUnique({ where: { betId } });
    const image = slip && decodeSlipImage(slip.image);
    if (!image) return NextResponse.json({ error: 'Screenshot not found' }, { status: 404 });

    return new NextResponse(new Uint8Array(image.bytes), {
      headers: { 'Content-Type': image.contentType, 'Cache-Control': 'private, max-age=3600' },
    });
  } catch (error) {
    return handleError(error, 'Get Bet Slip');
  }
}
