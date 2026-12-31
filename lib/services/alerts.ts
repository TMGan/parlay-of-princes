import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { sendPush, type Notice } from './push';
import { sendSmsBulk } from './sms';

const SWITCH = { lastDay: 'alertLastDay', bonus: 'alertBonus' } as const;

/**
 * Send an alert to everyone who has that kind turned on, on every channel they use:
 * devices with notifications on, and texts if they opted in.
 *
 * @param who narrows it down, e.g. to players with no picks yet
 */
export async function sendAlert(kind: keyof typeof SWITCH, notice: Notice, who: Prisma.UserWhereInput = {}) {
  const users = await prisma.user.findMany({
    where: { AND: [who, { [SWITCH[kind]]: true }] },
    select: { phoneNumber: true, smsOptIn: true, pushSubscriptions: true },
  });
  const numbers = users.flatMap((u) => (u.smsOptIn && u.phoneNumber?.startsWith('+') ? [u.phoneNumber] : []));
  const [texts, devices] = await Promise.all([
    sendSmsBulk(numbers, `Parlay of Princes: ${notice.title}. ${notice.body}`),
    sendPush(users.flatMap((u) => u.pushSubscriptions), notice),
  ]);
  return { texts, devices };
}

/** Tell one player their pick hit, on the devices they turned on. Free, so never by text. */
export async function sendHitAlert(userId: string, notice: Notice): Promise<number> {
  const devices = await prisma.pushSubscription.findMany({ where: { userId, user: { alertHit: true } } });
  return sendPush(devices, notice);
}
