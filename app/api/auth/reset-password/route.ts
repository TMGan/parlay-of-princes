import { NextResponse } from 'next/server';
import { registerSchema } from '@/lib/validations/auth';
import { resetPasswordWithToken } from '@/lib/auth/password-reset';
import { rateLimit, createRateLimitResponse } from '@/lib/security/rate-limit';
import { handleError, handleValidationError } from '@/lib/security/error-handler';

// Public: the player opens the link the admin sent and picks a new password.
export async function POST(req: Request) {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const ip = forwardedFor ? forwardedFor.split(',')[0] : 'unknown';
    if (!rateLimit(`reset-password-${ip}`, 10, 15 * 60 * 1000).success) {
      return createRateLimitResponse('Too many attempts. Please try again in 15 minutes.');
    }

    const { token, password } = (await req.json()) as { token?: unknown; password?: unknown };

    if (typeof token !== 'string' || !token) {
      return handleValidationError('Missing reset token');
    }

    // Same password rules as registration
    const parsed = registerSchema.shape.password.safeParse(password);
    if (!parsed.success) {
      return handleValidationError(parsed.error.issues[0]?.message ?? 'Invalid password');
    }

    const result = await resetPasswordWithToken(token, parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Reset Password');
  }
}
