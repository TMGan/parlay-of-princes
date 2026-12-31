'use client';

import { useEffect, useState } from 'react';

type Device = 'checking' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on';

const save = async (path: string, method: string, body: unknown) => {
  const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'That did not save. Try again.');
};

async function readDevice(): Promise<Device> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    // iPhones only allow notifications once the site is on the home screen
    const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
    return apple ? 'install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  return (await registration?.pushManager.getSubscription()) ? 'on' : 'off';
}

const HELP: Partial<Record<Device, string>> = {
  unsupported: 'This browser can’t show notifications.',
  install: 'On iPhone, add the app to your home screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page.',
  blocked: 'Notifications are blocked for this site. Allow them in your browser settings, then reload this page.',
};

function Switch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm">
      {label}
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative h-6 w-11 shrink-0 rounded-full bg-raised-strong ring-1 ring-line-hover transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-foreground after:transition-transform peer-checked:bg-brass peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brass peer-disabled:opacity-50"
      />
    </label>
  );
}

/** Free notifications on this device, and which alerts to get. */
export function AlertSettings({ publicKey, lastDay, bonus, hit }: { publicKey: string | null; lastDay: boolean; bonus: boolean; hit: boolean }) {
  const [device, setDevice] = useState<Device>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kinds, setKinds] = useState({ alertLastDay: lastDay, alertBonus: bonus, alertHit: hit });

  useEffect(() => {
    void readDevice().then(setDevice, () => setDevice('unsupported'));
  }, []);

  const attempt = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const turnOn = () =>
    attempt(async () => {
      if ((await Notification.requestPermission()) !== 'granted') {
        setDevice(await readDevice());
        return;
      }
      await navigator.serviceWorker.register('/sw.js');
      const { pushManager } = await navigator.serviceWorker.ready;
      const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey! });
      try {
        await save('/api/user/push', 'POST', subscription);
      } catch (err) {
        await subscription.unsubscribe();
        throw err;
      }
      setDevice('on');
    });

  const turnOff = () =>
    attempt(async () => {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await save('/api/user/push', 'DELETE', { endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
      setDevice('off');
    });

  const setKind = (kind: keyof typeof kinds, on: boolean) =>
    attempt(async () => {
      setKinds((prev) => ({ ...prev, [kind]: on }));
      try {
        await save('/api/user/alerts', 'PATCH', { [kind]: on });
      } catch (err) {
        setKinds((prev) => ({ ...prev, [kind]: !on }));
        throw err;
      }
    });

  return (
    <div className="px-4 py-3">
      <h3 className="text-sm">Alerts</h3>
      {publicKey &&
        (HELP[device] ? (
          <p className="my-2 text-sm text-dim">{HELP[device]}</p>
        ) : (
          <Switch label="Notifications on this device" checked={device === 'on'} disabled={busy || device === 'checking'} onChange={(on) => void (on ? turnOn() : turnOff())} />
        ))}
      <Switch label="Last day and I have no picks in" checked={kinds.alertLastDay} disabled={busy} onChange={(on) => void setKind('alertLastDay', on)} />
      <Switch label="New bonus pick" checked={kinds.alertBonus} disabled={busy} onChange={(on) => void setKind('alertBonus', on)} />
      {publicKey && <Switch label="My pick hit (notifications only, no texts)" checked={kinds.alertHit} disabled={busy} onChange={(on) => void setKind('alertHit', on)} />}
      {error && (
        <p className="mt-1 text-sm text-loss" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
