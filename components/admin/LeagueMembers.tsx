'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/ui/Avatar';
import { formatPoints } from '@/lib/utils/format';

interface Member {
  userId: string;
  username: string;
  email: string;
  isAdmin: boolean;
  isCreator: boolean;
  points: number;
  totalPoints: number;
  record: string;
}

/** Everyone in a league, with buttons to add and remove players. */
export function LeagueMembers({ leagueId, season, members, others }: { leagueId: string; season: number; members: Member[]; others: { id: string; username: string }[] }) {
  const router = useRouter();
  const [chosen, setChosen] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const change = async (method: 'POST' | 'DELETE', userId: string) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/leagues/${leagueId}/members`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'That did not save. Try again.');
      setChosen('');
      setConfirming(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="members" className="space-y-3">
      <h2 id="members" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
        Members <span className="text-brass">{members.length}</span>
      </h2>

      {others.length > 0 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen) void change('POST', chosen);
          }}
          className="flex gap-2 sm:max-w-md"
        >
          <select aria-label="Player to add" value={chosen} onChange={(e) => setChosen(e.target.value)} className="input h-11 min-w-0 flex-1">
            <option value="">Choose a player to add</option>
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.username}
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy || !chosen} className="btn-primary h-11 shrink-0 px-5 text-sm disabled:opacity-50">
            Add
          </button>
        </form>
      ) : (
        <p className="text-sm text-soft">Everyone with an account is in this league</p>
      )}
      {error && (
        <p className="text-sm text-loss" role="alert">
          {error}
        </p>
      )}

      <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
        {members.map((m) => (
          <li key={m.userId} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar username={m.username} size="sm" />
                <div className="min-w-0">
                  <p className="break-words text-[15px] font-medium">
                    <Link href={`/players/${encodeURIComponent(m.username)}`} className="hover:underline">
                      {m.username}
                    </Link>
                    {m.isAdmin && <span className="ml-2 font-display text-sm font-semibold uppercase tracking-wide text-brass">League admin</span>}
                  </p>
                  <p className="break-all text-sm text-soft">{m.email}</p>
                  <p className="font-display text-base font-semibold tabular-nums">
                    {formatPoints(m.points)} in {season} · {formatPoints(m.totalPoints)} all time <span className="whitespace-nowrap">· {m.record}</span>
                  </p>
                </div>
              </div>
              {!m.isCreator && confirming !== m.userId && (
                <button type="button" onClick={() => setConfirming(m.userId)} aria-label={`Remove ${m.username}`} className="btn-secondary h-10 shrink-0 px-3 text-sm">
                  Remove
                </button>
              )}
            </div>
            {confirming === m.userId && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-sm">Remove {m.username}? Their picks are kept, so adding them again brings everything back.</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void change('DELETE', m.userId)} className="h-10 rounded-lg bg-loss px-4 font-display text-sm font-bold uppercase tracking-wide text-black disabled:opacity-50">
                    Remove
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className="btn-secondary h-10 px-4 text-sm">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
