import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getLeagueWithMembers, isLeagueAdmin, isLeagueMember } from '@/lib/db/queries';
import { prisma } from '@/lib/db/client';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { oddsError } from '@/lib/utils/odds';

export async function GET(
  _req: Request,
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

    const league = await getLeagueWithMembers(leagueId);
    if (!league) {
      return NextResponse.json({ error: 'League not found' }, { status: 404 });
    }

    return NextResponse.json(league);
  } catch (error) {
    return handleError(error, 'Get League');
  }
}

/** League settings. Only the odds cap for now; null turns it off. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ leagueId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { leagueId } = await params;
    if (user.role !== 'ADMIN' && !(await isLeagueAdmin(leagueId, user.id))) {
      return NextResponse.json({ error: 'Only league admins can change this' }, { status: 403 });
    }

    const { maxOdds } = (await req.json()) as { maxOdds?: number | null };
    if (maxOdds === undefined) return handleValidationError('maxOdds is required');
    if (maxOdds !== null) {
      const problem = oddsError(maxOdds, null);
      if (problem) return handleValidationError(problem);
    }

    const league = await prisma.league.update({
      where: { id: leagueId },
      data: { maxOdds },
      select: { id: true, maxOdds: true },
    });
    return NextResponse.json(league);
  } catch (error) {
    return handleError(error, 'Update League');
  }
}
