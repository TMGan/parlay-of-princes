import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db/client';

const RESET_LINK_TTL_MS = 60 * 60 * 1000; // 1 hour

// We only store the hash. The raw token exists only in the link the admin sends.
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Create a one-time reset token for a user and return the raw token.
 * Any older unused tokens for that user stop working, so only the newest link is valid.
 */
export async function createPasswordResetToken(userId: string, adminId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.passwordResetToken.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        createdBy: adminId,
        expiresAt: new Date(now.getTime() + RESET_LINK_TTL_MS),
      },
    }),
  ]);

  return token;
}

export type ResetResult = { ok: true } | { ok: false; error: string };

/** Set a new password if the token is valid, unused and not expired. Uses the token up. */
export async function resetPasswordWithToken(token: string, newPassword: string): Promise<ResetResult> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return { ok: false, error: 'This reset link is invalid or has expired. Ask the admin for a new one.' };
  }

  const hashed = await bcrypt.hash(newPassword, 10);

  // Mark the token used in the same step as the update, and only if it is still unused,
  // so the same link can't be used twice even if two requests arrive at once.
  const claimed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (count === 0) return false;
    await tx.user.update({ where: { id: record.userId }, data: { password: hashed } });
    return true;
  });

  return claimed
    ? { ok: true }
    : { ok: false, error: 'This reset link has already been used. Ask the admin for a new one.' };
}
