import { NextResponse } from 'next/server';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { getCurrentUser } from '@/lib/auth/session';
import { deleteLeague, LeagueAdminError } from '@/lib/db/league-admin';
import { handleError } from '@/lib/security/error-handler';

/** Delete a league and everything in it. Can't be undone. */
export async function DELETE(req: Request, { params }: { params: Promise<{ leagueId: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'ADMIN' || !isSuperAdmin(user.email)) return NextResponse.json({ error: 'Only the main admin can do this' }, { status: 403 });
    const { name } = (await req.json()) as { name?: unknown };
    const { picks } = await deleteLeague((await params).leagueId, typeof name === 'string' ? name : '');
    return NextResponse.json({ success: true, picks });
  } catch (error) {
    if (error instanceof LeagueAdminError) return NextResponse.json({ error: error.message }, { status: 400 });
    return handleError(error, 'Delete League');
  }
}
