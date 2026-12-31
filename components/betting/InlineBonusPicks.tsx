'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown, Loader2, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { etWallClockToISO } from '@/lib/utils/format';
import { HARD_MAX_ODDS, oddsError } from '@/lib/utils/odds';
import type { SlipReading } from '@/lib/betting/scan-slip';
import { SlipUpload } from './SlipUpload';

interface ActiveBonusPick {
  id: string;
  name: string;
  description: string;
  sport: string;
  expiryDate: string; // ISO string — serialized from server
}

interface Props {
  picks: ActiveBonusPick[];
  leagueId: string;
  /** The league's odds cap; null means no cap. */
  maxOdds: number | null;
}

interface ClaimFormState {
  open: boolean;
  description: string;
  odds: string;
  gameDate: string;
  gameTime: string;
  error: string;
  submitting: boolean;
  done: boolean;
  slipImageDataUrl: string | null;
}

function BonusPickCard({ pick, leagueId, maxOdds }: { pick: ActiveBonusPick } & Omit<Props, 'picks'>) {
  const router = useRouter();
  const [form, setForm] = useState<ClaimFormState>({
    open: false,
    description: '',
    odds: '',
    gameDate: '',
    gameTime: '',
    error: '',
    submitting: false,
    done: false,
    slipImageDataUrl: null,
  });

  const set = (partial: Partial<ClaimFormState>) => setForm((prev) => ({ ...prev, ...partial }));

  // The bonus pick already sets the sport, so only the rest is filled in.
  const fillFromSlip = (slip: SlipReading) =>
    set({
      ...(slip.description ? { description: slip.description } : {}),
      ...(slip.oddsAmerican ? { odds: String(slip.oddsAmerican) } : {}),
      gameDate: slip.gameDate ?? '',
      gameTime: slip.gameTime ?? '',
    });

  const hoursLeft = Math.max(
    0,
    Math.round((new Date(pick.expiryDate).getTime() - Date.now()) / 3_600_000)
  );

  const handleSubmit = async () => {
    if (!form.description.trim() || !form.odds || !form.gameDate || !form.gameTime) {
      set({ error: 'All fields are required' });
      return;
    }
    const oddsNum = Number(form.odds);
    const oddsProblem = oddsError(oddsNum, maxOdds);
    if (oddsProblem) {
      set({ error: oddsProblem });
      return;
    }
    // Treat entered date/time as Eastern Time (AI returns ET; users enter in ET)
    const gameStartTimeISO = etWallClockToISO(form.gameDate, form.gameTime);
    if (new Date(gameStartTimeISO) <= new Date()) {
      set({ error: 'Game start time must be in the future' });
      return;
    }

    set({ submitting: true, error: '' });
    try {
      const res = await fetch('/api/bets/place-bonus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bonusBetId: pick.id,
          description: form.description.trim(),
          oddsAmerican: oddsNum,
          gameStartTime: gameStartTimeISO,
          leagueId,
          betSlipImage: form.slipImageDataUrl ?? undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to claim');
      set({ done: true });
      router.refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to claim', submitting: false });
    }
  };

  if (form.done) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-win/10 border border-win/40 text-win text-sm font-medium">
        <CheckCircle2 size={15} />
        <span>
          <span className="text-foreground">{pick.name}</span>: you&apos;re in
        </span>
      </div>
    );
  }

  return (
    <div className="border border-line rounded-2xl overflow-hidden bg-raised">
      {/* Header row — always visible */}
      <button
        type="button"
        onClick={() => set({ open: !form.open })}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Crown size={14} className="text-dim shrink-0" />
          <span className="text-sm font-medium text-dim truncate">{pick.name}</span>
          <span className="text-xs text-faint shrink-0">{pick.sport}</span>
          {hoursLeft <= 3 && (
            <span className="text-xs text-dim shrink-0">{hoursLeft}h left</span>
          )}
        </div>
        {form.open ? <ChevronUp size={14} className="text-dim shrink-0" /> : <ChevronDown size={14} className="text-dim shrink-0" />}
      </button>

      {/* Expandable claim form */}
      {form.open && (
        <div className="px-4 pb-4 space-y-3 border-t border-line">
          <p className="text-xs text-dim pt-3">{pick.description}</p>

          <SlipUpload onImage={(slipImageDataUrl) => set({ slipImageDataUrl })} onRead={fillFromSlip} />

          {form.error && <p className="text-xs text-loss">{form.error}</p>}

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Your specific pick *</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="e.g. Aaron Judge to hit a home run"
              maxLength={300}
              className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Odds (+) *</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-dim text-sm">+</span>
                <input
                  type="number"
                  value={form.odds}
                  onChange={(e) => set({ odds: e.target.value })}
                  placeholder="300"
                  min={100}
                  max={maxOdds ?? HARD_MAX_ODDS}
                  className="w-full pl-7 pr-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Game Date *</label>
              <input
                type="date"
                value={form.gameDate}
                onChange={(e) => set({ gameDate: e.target.value })}
                className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Game Start Time (ET) *</label>
            <input
              type="time"
              value={form.gameTime}
              onChange={(e) => set({ gameTime: e.target.value })}
              className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={form.submitting}
            className="btn-primary h-10 w-full gap-2 disabled:opacity-50"
          >
            {form.submitting && <Loader2 size={14} className="animate-spin" />}
            {form.submitting ? 'Submitting…' : 'Submit pick'}
          </button>
        </div>
      )}
    </div>
  );
}

export function InlineBonusPicks({ picks, leagueId, maxOdds }: Props) {
  if (picks.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-dim flex items-center gap-1.5">
        <Crown size={12} />
        {picks.length === 1 ? 'Bonus Pick Available' : `${picks.length} Bonus Picks Available`}
      </p>
      {picks.map((pick) => (
        <BonusPickCard key={pick.id} pick={pick} leagueId={leagueId} maxOdds={maxOdds} />
      ))}
    </div>
  );
}
