import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { handleError, handleValidationError } from '@/lib/security/error-handler';

/** Turn a kind of alert on or off. */
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { alertLastDay, alertBonus, alertHit } = (await req.json()) as Record<string, unknown>;
    const data = {
      ...(typeof alertLastDay === 'boolean' ? { alertLastDay } : {}),
      ...(typeof alertBonus === 'boolean' ? { alertBonus } : {}),
      ...(typeof alertHit === 'boolean' ? { alertHit } : {}),
    };
    if (Object.keys(data).length === 0) return handleValidationError('No changes provided');

    await prisma.user.update({ where: { id: user.id }, data });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Update Alerts');
  }
}
