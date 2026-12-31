import { NextResponse } from 'next/server';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { getCurrentUser } from '@/lib/auth/session';
import { addMember, LeagueAdminError, removeMember } from '@/lib/db/league-admin';
import { handleError } from '@/lib/security/error-handler';

type Params = { params: Promise<{ leagueId: string }> };

async function change(req: Request, { params }: Params, job: (leagueId: string, userId: string) => Promise<void>) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'ADMIN' || !isSuperAdmin(user.email)) return NextResponse.json({ error: 'Only the main admin can do this' }, { status: 403 });
    const { userId } = (await req.json()) as { userId?: unknown };
    if (typeof userId !== 'string' || !userId) return NextResponse.json({ error: 'Choose a player' }, { status: 400 });
    await job((await params).leagueId, userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof LeagueAdminError) return NextResponse.json({ error: error.message }, { status: 400 });
    return handleError(error, 'League Members');
  }
}

export const POST = (req: Request, ctx: Params) => change(req, ctx, addMember);
export const DELETE = (req: Request, ctx: Params) => change(req, ctx, removeMember);
