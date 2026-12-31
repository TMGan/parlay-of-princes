'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPoints } from '@/lib/utils/format';
import { DEFAULT_MAX_ODDS, formatCap, HARD_MAX_ODDS, MIN_ODDS } from '@/lib/utils/odds';
import { cn } from '@/lib/utils/cn';

/** League admin setting: the longest odds a pick can have. */
export function LeagueOddsCap({ leagueId, maxOdds }: { leagueId: string; maxOdds: number | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [capped, setCapped] = useState(maxOdds !== null);
  const [value, setValue] = useState(String(maxOdds ?? DEFAULT_MAX_ODDS));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const open = () => {
    setCapped(maxOdds !== null);
    setValue(String(maxOdds ?? DEFAULT_MAX_ODDS));
    setError('');
    setEditing(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/leagues/${leagueId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxOdds: capped ? Number(value) : null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save the cap');
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the cap');
    } finally {
      setSaving(false);
    }
  };

  const capNumber = Number(value);

  return (
    <section aria-labelledby="odds-cap" className="rounded-[14px] border border-line bg-muted px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id="odds-cap" className="font-display text-base font-bold uppercase tracking-wide">
          Odds cap{' '}
          <span className="ml-1 text-brass">{maxOdds === null ? 'None' : formatCap(maxOdds)}</span>
        </h2>
        {!editing && (
          <button type="button" onClick={open} className="btn-secondary h-9 px-3 text-sm">
            Change
          </button>
        )}
      </div>

      {editing && (
        <form onSubmit={save} className="mt-3 space-y-3 border-t border-line pt-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-background p-1 sm:max-w-xs" role="group" aria-label="Odds cap">
            {[true, false].map((option) => (
              <button
                key={String(option)}
                type="button"
                aria-pressed={capped === option}
                onClick={() => setCapped(option)}
                className={cn(
                  'h-9 rounded-md font-display text-sm font-bold uppercase tracking-wide transition-colors',
                  capped === option ? 'bg-raised text-foreground' : 'text-dim hover:text-foreground'
                )}
              >
                {option ? 'Set a cap' : 'No cap'}
              </button>
            ))}
          </div>

          {capped && (
            <div className="relative sm:max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-dim">+</span>
              <input
                type="number"
                inputMode="numeric"
                aria-label="Highest odds allowed"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                min={MIN_ODDS}
                max={HARD_MAX_ODDS}
                required
                className="input w-full pl-7"
              />
            </div>
          )}

          <p className="text-sm text-soft">
            {capped
              ? capNumber >= MIN_ODDS
                ? `A winning King Lock could pay up to ${formatPoints(capNumber * 2)} points`
                : ''
              : 'One winning long shot could decide the season'}
          </p>
          {error && (
            <p className="text-sm text-loss" role="alert">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary h-9 px-4 text-sm disabled:opacity-50">
              {saving ? 'Saving' : 'Save'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-secondary h-9 px-4 text-sm">
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
