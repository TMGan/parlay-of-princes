import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { isPushService, sendPush } from '@/lib/services/push';
import { rateLimit, createRateLimitResponse } from '@/lib/security/rate-limit';
import { handleError, handleValidationError } from '@/lib/security/error-handler';

/** Turn notifications on for this device, and send one so the player sees it works. */
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!rateLimit(`push-${user.id}`, 20).success) return createRateLimitResponse();

    const { endpoint, keys } = (await req.json()) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
    const p256dh = keys?.p256dh;
    const auth = keys?.auth;
    if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') {
      return handleValidationError('Invalid subscription');
    }
    if (endpoint.length > 1000 || p256dh.length > 200 || auth.length > 100 || !isPushService(endpoint)) {
      return handleValidationError('This browser is not supported');
    }

    // A shared device belongs to whoever turned it on last
    const device = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { userId: user.id, endpoint, p256dh, auth },
      update: { userId: user.id, p256dh, auth },
    });
    const sent = await sendPush([device], {
      title: 'Notifications are on',
      body: 'This is how alerts from Parlay of Princes will look.',
      url: '/profile',
    });
    if (sent === 0) return NextResponse.json({ error: 'The test notification could not be sent' }, { status: 502 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Turn On Notifications');
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { endpoint } = (await req.json()) as { endpoint?: unknown };
    if (typeof endpoint !== 'string') return handleValidationError('Invalid subscription');
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, 'Turn Off Notifications');
  }
}
