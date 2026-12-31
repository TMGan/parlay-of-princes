/**
 * Free notifications to phones and browsers (Web Push).
 * Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY; without them nothing is sent.
 */
import { sendNotification, WebPushError } from 'web-push';
import { prisma } from '@/lib/db/client';

const SITE = 'https://parlay-of-princes.vercel.app';

export interface Notice {
  title: string;
  body: string;
  /** Page to open when tapped. */
  url: string;
}

interface Device {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** The key browsers need to sign up, or null when notifications aren't set up. */
export function pushKey(): string | null {
  return process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PUBLIC_KEY || null : null;
}

const SERVICES = ['fcm.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];

/** The server posts to the address a browser gives it, so only accept the real push services. */
export function isPushService(endpoint: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    return protocol === 'https:' && port === '' && SERVICES.some((s) => hostname === s || hostname.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

/** Send to devices and forget the ones that no longer exist. Never throws. Returns how many were sent. */
export async function sendPush(devices: Device[], notice: Notice): Promise<number> {
  const publicKey = pushKey();
  if (!publicKey || devices.length === 0) return 0;

  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    devices.map(async ({ id, endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(notice), {
          vapidDetails: { subject: SITE, publicKey, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: 12 * 60 * 60, // a reminder is no use the next day
          timeout: 10_000,
        });
        sent++;
      } catch (err) {
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) gone.push(id);
        else console.error('[push] Failed to send:', err instanceof Error ? err.message : err);
      }
    })
  );
  if (gone.length > 0) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } }).catch(() => {});
  return sent;
}
