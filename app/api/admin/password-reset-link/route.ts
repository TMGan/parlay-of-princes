import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { canResetUserPassword } from '@/lib/auth/permissions';
import { createPasswordResetToken } from '@/lib/auth/password-reset';
import { handleError } from '@/lib/security/error-handler';
import { prisma } from '@/lib/db/client';

// Admin creates a one-time reset link for a player, then sends it to them by text.
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const { userId } = (await req.json()) as { userId?: unknown };

    if (typeof userId !== 'string' || !userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, username: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (!canResetUserPassword(admin.email, target.email, target.role)) {
      return NextResponse.json({ error: "You can't reset this user's password" }, { status: 403 });
    }

    const token = await createPasswordResetToken(target.id, admin.id);
    const url = new URL(`/reset-password?token=${token}`, req.url).toString();

    return NextResponse.json({ url, username: target.username, expiresInMinutes: 60 });
  } catch (error) {
    return handleError(error, 'Password Reset Link');
  }
}
