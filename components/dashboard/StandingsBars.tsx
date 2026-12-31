'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, ChevronsRight, CircleDashed, RotateCcw, X } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { formatOdds, formatPoints } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { PrinceMark } from '@/components/leagues/WeekAwards';

export interface InPlayPick {
  id: string;
  label: string;
  odds: number;
  /** Points it pays if it wins (King Lock already doubled). */
  value: number;
  isKingLock: boolean;
}

export interface BarPlayer {
  userId: string;
  username: string;
  points: number;
  pending: InPlayPick[];
}

type Outcome = 'hit' | 'miss';

/**
 * League standings as bars. The solid part is points banked; the outlined
 * extension is what that player's pending picks would add. Open a player to
 * mark their picks hit or miss and watch the order change.
 */
export function StandingsBars({
  players,
  meId,
  leagueId,
  princeId,
}: {
  players: BarPlayer[];
  meId: string;
  leagueId: string;
  /** Who is Prince of the Week right now. */
  princeId?: string | undefined;
}) {
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [open, setOpen] = useState<string | null>(meId);

  const rows = useMemo(
    () =>
      players
        .map((p) => {
          let banked = p.points;
          let inPlay = 0;
          for (const pick of p.pending) {
            const o = outcomes[pick.id];
            if (o === 'hit') banked += pick.value;
            else if (!o) inPlay += pick.value;
          }
          return { ...p, banked, inPlay, changed: banked !== p.points };
        })
        .sort((a, b) => b.banked - a.banked || a.username.localeCompare(b.username)),
    [players, outcomes]
  );

  // Bars are scaled to the leader. An in-play extension that would pass the leader runs to the
  // end of the track and ends in an arrow, so nobody else's bar gets squashed.
  const scale = Math.max(1, ...rows.map((r) => r.banked));
  // Before anyone scores in a new season there are no places yet
  const started = rows.some((r) => r.banked > 0);
  const anyPending = players.some((p) => p.pending.length > 0);
  const anyToggled = Object.keys(outcomes).length > 0;

  const cycle = (id: string) =>
    setOutcomes((prev) => {
      const next = { ...prev };
      if (!prev[id]) next[id] = 'hit';
      else if (prev[id] === 'hit') next[id] = 'miss';
      else delete next[id];
      return next;
    });

  return (
    <section aria-labelledby="standings-title">
      <div className="mb-3 flex h-6 items-center justify-between gap-3">
        <h2 id="standings-title" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
          Standings
        </h2>
        <div className="flex items-center gap-4 text-[11px] text-faint">
          {anyPending && (
            <>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-3 rounded-sm bg-soft/70" aria-hidden="true" />
                Banked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-3 rounded-sm border border-dashed border-soft/60" aria-hidden="true" />
                In play
              </span>
            </>
          )}
          {anyToggled && (
            <button
              type="button"
              onClick={() => setOutcomes({})}
              className="inline-flex items-center gap-1 text-dim transition-colors hover:text-foreground"
            >
              <RotateCcw size={12} strokeWidth={1.5} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      <ol>
        {rows.map((r, i) => {
          const isMe = r.userId === meId;
          const isOpen = open === r.userId && r.pending.length > 0;
          const bankedPct = (r.banked / scale) * 100;
          const fullInPlayPct = (r.inPlay / scale) * 100;
          const inPlayPct = Math.min(fullInPlayPct, 100 - bankedPct);
          const overflows = fullInPlayPct > inPlayPct + 0.5;

          return (
            <li
              key={r.userId}
              className={cn(
                'border-t border-line first:border-t-0',
                isMe && 'relative -mx-3 rounded-lg border-t-transparent bg-brass/10 px-3 shadow-[inset_3px_0_0_var(--brass)] [&+li]:border-t-transparent'
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : r.userId)}
                disabled={r.pending.length === 0}
                aria-expanded={r.pending.length > 0 ? isOpen : undefined}
                className={cn(
                  'grid w-full grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-2 py-3 text-left',
                  r.pending.length > 0 && 'cursor-pointer'
                )}
              >
                <span className={cn('row-span-2 font-display text-2xl font-bold tabular-nums', (started && i === 0) || isMe ? 'text-brass' : 'text-dim')}>{started ? i + 1 : '-'}</span>
                <span className={cn('truncate text-[15px]', isMe ? 'font-semibold text-foreground' : 'font-medium text-foreground')}>
                  {r.username}
                  {r.userId === princeId && <PrinceMark />}
                </span>
                <span className="row-span-2 self-start text-right">
                  <span className={cn('block font-display text-xl font-bold leading-none tabular-nums', r.changed ? 'text-win' : 'text-foreground')}>
                    {formatPoints(r.banked)}
                  </span>
                  {r.inPlay > 0 && (
                    <span className={cn('mt-1 block font-display text-sm font-semibold tabular-nums', isMe ? 'text-brass' : 'text-dim')}>
                      +{formatPoints(r.inPlay)}
                    </span>
                  )}
                </span>

                {/* The bar */}
                <span className="col-start-2 flex h-2.5 items-center pr-3" aria-hidden="true">
                  <span
                    className={cn(
                      'h-full rounded-l-sm transition-[width] duration-300 ease-[var(--ease-out)]',
                      inPlayPct === 0 && 'rounded-r-sm',
                      isMe ? 'bg-brass' : i === 0 ? 'bg-soft/70' : 'bg-soft/40'
                    )}
                    style={{ width: `${bankedPct}%` }}
                  />
                  {inPlayPct > 0 && (
                    <span
                      className={cn(
                        'h-full border border-l-0 border-dashed transition-[width] duration-300 ease-[var(--ease-out)]',
                        isMe ? 'border-brass/80' : 'border-soft/40',
                        !overflows && 'rounded-r-sm'
                      )}
                      style={{ width: `${inPlayPct}%` }}
                    />
                  )}
                  {overflows && (
                    <ChevronsRight size={12} strokeWidth={1.5} className={cn('-ml-0.5 shrink-0', isMe ? 'text-brass' : 'text-faint')} />
                  )}
                </span>
              </button>

              {isOpen && (
                <ul className="mb-3 ml-9 space-y-1">
                  {r.pending.map((pick) => {
                    const o = outcomes[pick.id];
                    return (
                      <li key={pick.id}>
                        <button
                          type="button"
                          onClick={() => cycle(pick.id)}
                          aria-label={`${pick.label}. ${o === 'hit' ? 'Marked hit' : o === 'miss' ? 'Marked miss' : 'Pending'}. Tap to change`}
                          className={cn(
                            'grid w-full grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors',
                            o === 'hit' && 'border-win/40 bg-win/5',
                            o === 'miss' && 'border-loss/30 bg-loss/5',
                            !o && 'border-line hover:border-line-strong'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex h-5 w-5 items-center justify-center rounded-full',
                              o === 'hit' && 'bg-win/15 text-win',
                              o === 'miss' && 'bg-loss/15 text-loss',
                              !o && 'text-faint'
                            )}
                          >
                            {o === 'hit' ? <Check size={12} strokeWidth={2} /> : o === 'miss' ? <X size={12} strokeWidth={2} /> : <CircleDashed size={16} strokeWidth={1.5} />}
                          </span>
                          <span className={cn('flex min-w-0 items-center gap-1.5 text-xs', o === 'miss' ? 'text-faint line-through' : 'text-soft')}>
                            {pick.isKingLock && <PadlockMark size={12} className="shrink-0 text-brass" />}
                            <span className="truncate">{pick.label}</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-dim">
                            {formatOdds(pick.odds)}
                            {pick.isKingLock && <span className="text-brass"> ×2</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>

      <Link
        href={`/leagues/${leagueId}`}
        className="mt-2 inline-flex h-8 items-center gap-1 text-xs text-dim transition-colors hover:text-foreground"
      >
        League page
        <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </section>
  );
}
