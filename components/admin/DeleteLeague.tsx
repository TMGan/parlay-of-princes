'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const some = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Delete a league for good. The admin sees what goes with it and types its name first. */
export function DeleteLeague({ leagueId, name, picks, messages, adjustments }: { leagueId: string; name: string; picks: number; messages: number; adjustments: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/leagues/${leagueId}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: typed }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'The league was not deleted. Try again.');
      router.replace('/admin/leagues');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The league was not deleted. Try again.');
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="delete-league" className="rounded-[14px] border border-loss/50 px-4 py-4">
      <h2 id="delete-league" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
        Delete league
      </h2>
      <p className="mt-1 text-sm">
        This also deletes its {some(picks, 'pick', 'picks')}, {some(messages, 'chat message', 'chat messages')} and {some(adjustments, 'point adjustment', 'point adjustments')}, and takes those points off
        players&apos; all-time totals. It can&apos;t be undone.
      </p>
      {open ? (
        <form onSubmit={remove} className="mt-3 space-y-3 sm:max-w-md">
          <label className="block text-sm">
            Type <strong className="break-words">{name}</strong> to confirm
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="input mt-1.5 h-11 w-full" />
          </label>
          {error && (
            <p className="text-sm text-loss" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || typed.trim() !== name.trim()} className="h-10 rounded-lg bg-loss px-4 font-display text-sm font-bold uppercase tracking-wide text-black disabled:opacity-40">
              {busy ? 'Deleting' : 'Delete for good'}
            </button>
            <button type="button" onClick={() => { setOpen(false); setTyped(''); setError(''); }} className="btn-secondary h-10 px-4 text-sm">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 h-10 rounded-lg border border-loss/60 px-4 font-display text-sm font-bold uppercase tracking-wide text-loss transition-colors hover:bg-loss/10">
          Delete league
        </button>
      )}
    </section>
  );
}
