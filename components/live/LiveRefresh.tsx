'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

const EVERY_MS = 45_000;

/** Keeps the page current while picks are live, and wakes up when the next game starts. Shows nothing. */
export function LiveRefresh({ active, nextAt }: { active: boolean; nextAt?: number | undefined }) {
  const router = useRouter();
  useEffect(() => {
    let busy = false;
    const update = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      await fetch('/api/live', { method: 'POST' }).catch(() => null);
      busy = false;
      router.refresh();
    };
    const timers: number[] = [];
    if (active) {
      timers.push(window.setTimeout(update, 0), window.setInterval(update, EVERY_MS));
      document.addEventListener('visibilitychange', update);
    } else if (nextAt) {
      const wait = nextAt - Date.now() + 1000;
      // Browsers can't count further than about 24 days
      if (wait < 86_400_000) timers.push(window.setTimeout(update, Math.max(wait, 1000)));
    }
    return () => {
      timers.forEach((t) => window.clearInterval(t));
      document.removeEventListener('visibilitychange', update);
    };
  }, [active, nextAt, router]);
  return null;
}
