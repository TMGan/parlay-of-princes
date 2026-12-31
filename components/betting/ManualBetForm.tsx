'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, PenLine, X } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { MANUAL_SPORTS } from '@/lib/constants/sports';
import { etWallClockToISO } from '@/lib/utils/format';
import { formatCap, HARD_MAX_ODDS, oddsError } from '@/lib/utils/odds';
import type { SlipReading } from '@/lib/betting/scan-slip';
import { SlipUpload } from './SlipUpload';

interface ManualBetFormProps {
  userId: string;
  currentWeek: number;
  leagueId: string;
  canPlaceRegularBet: boolean;
  canPlaceKingLock: boolean;
  /** The league's odds cap; null means no cap. */
  maxOdds: number | null;
}

export function ManualBetForm(props: ManualBetFormProps) {
  const { canPlaceRegularBet, canPlaceKingLock, leagueId, maxOdds } = props;
  const router = useRouter();

  // Form state
  const [isExpanded, setIsExpanded] = useState(false);
  const [sport, setSport] = useState('');
  const [customSport, setCustomSport] = useState('');
  const [description, setDescription] = useState('');
  const [odds, setOdds] = useState('');
  const [gameDate, setGameDate] = useState('');
  const [gameTime, setGameTime] = useState('');
  const [isKingLock, setIsKingLock] = useState(false);

  // Slip screenshot, saved with the pick
  const [slipImageDataUrl, setSlipImageDataUrl] = useState<string | null>(null);

  // Loading & errors
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fillFromSlip = (slip: SlipReading) => {
    if (slip.sport) {
      const listed = (MANUAL_SPORTS as readonly string[]).includes(slip.sport);
      setSport(listed ? slip.sport : 'Other');
      setCustomSport(listed ? '' : slip.sport);
    }
    if (slip.description) setDescription(slip.description);
    if (slip.oddsAmerican) setOdds(String(slip.oddsAmerican));
    // Left blank when the slip didn't show it, so nobody submits a made-up time.
    setGameDate(slip.gameDate ?? '');
    setGameTime(slip.gameTime ?? '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const resolvedSport = sport === 'Other' ? customSport.trim() : sport;
      if (!resolvedSport || !description || !odds || !gameDate) {
        throw new Error('All fields are required');
      }

      const oddsNumber = parseInt(odds);
      const oddsProblem = oddsError(oddsNumber, maxOdds);
      if (oddsProblem) throw new Error(oddsProblem);

      if (description.length > 500) {
        throw new Error('Description must be 500 characters or less');
      }

      // Treat entered date/time as Eastern Time — the AI returns ET wall-clock times
      // and users enter times in ET. Using new Date() without a timezone suffix
      // would interpret the value as local time, which is wrong for non-ET browsers.
      const gameStartTimeISO = etWallClockToISO(gameDate, gameTime);
      if (gameStartTimeISO === new Date(0).toISOString()) {
        throw new Error('Invalid game time');
      }

      const response = await fetch('/api/bets/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sport: resolvedSport,
          description: description.trim(),
          oddsAmerican: oddsNumber,
          gameStartTime: gameStartTimeISO,
          isKingLock,
          leagueId,
          betSlipImage: slipImageDataUrl ?? undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to place bet');
      }

      // Reset form
      setSport('');
      setCustomSport('');
      setDescription('');
      setOdds('');
      setGameDate('');
      setGameTime('');
      setIsKingLock(false);
      setIsExpanded(false);
      setSlipImageDataUrl(null);

      router.refresh();
    } catch (err) {
      const error = err instanceof Error ? err : new Error('An error occurred');
      setError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit = (isKingLock ? canPlaceKingLock : canPlaceRegularBet);

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => setIsExpanded(true)}
        className="inline-flex h-9 items-center gap-1.5 text-sm text-dim transition-colors hover:text-foreground"
      >
        <PenLine size={14} strokeWidth={1.5} aria-hidden="true" />
        Can&apos;t find it? Enter a pick by hand
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm text-soft">Enter a pick by hand</h3>
        <button
          type="button"
          onClick={() => setIsExpanded(false)}
          aria-label="Close"
          className="flex h-8 w-8 items-center justify-center rounded-md text-dim transition-colors hover:bg-raised hover:text-foreground"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>

      <SlipUpload onImage={setSlipImageDataUrl} onRead={fillFromSlip} />

      {error && (
        <div className="bg-loss/10 border border-loss/40 text-loss px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Sport Dropdown */}
      <div>
        <label htmlFor="sport" className="block text-sm text-dim mb-1.5">
          Sport *
        </label>
        <select
          id="sport"
          value={sport}
          onChange={(e) => setSport(e.target.value)}
          className="w-full px-4 py-2 bg-background border border-line rounded-lg focus:border-brass focus:outline-none"
          required
        >
          <option value="">Select sport...</option>
          {MANUAL_SPORTS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          <option value="Other">Other</option>
        </select>
        {sport === 'Other' && (
          <input
            type="text"
            value={customSport}
            onChange={(e) => setCustomSport(e.target.value)}
            placeholder="Enter sport name..."
            maxLength={50}
            required
            className="w-full mt-2 px-4 py-2 bg-background border border-line rounded-lg focus:border-brass focus:outline-none"
          />
        )}
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm text-dim mb-1.5">
          Bet Description *
        </label>
        <input
          id="description"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g., Patrick Mahomes Over 2.5 TD Passes"
          maxLength={500}
          className="w-full px-4 py-2 bg-background border border-line rounded-lg focus:border-brass focus:outline-none"
          required
        />
        <p className="text-xs text-faint mt-1">{description.length}/500 characters</p>
      </div>

      {/* Odds */}
      <div>
        <label htmlFor="odds" className="block text-sm text-dim mb-1.5">
          Odds (American) *
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-dim">+</span>
          <input
            id="odds"
            type="number"
            value={odds}
            onChange={(e) => setOdds(e.target.value)}
            placeholder="150"
            min={100}
            max={maxOdds ?? HARD_MAX_ODDS}
            className="w-full pl-8 pr-4 py-2 bg-background border border-line rounded-lg focus:border-brass focus:outline-none"
            required
          />
        </div>
        <p className="text-xs text-faint mt-1">
          {maxOdds === null ? '+100 or higher, no cap in this league' : `+100 to ${formatCap(maxOdds)}`}
        </p>
      </div>

      {/* Game Date + Time (split for better UX) */}
      <div>
        <label className="block text-sm text-dim mb-1.5">Game Start (ET) *</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={gameDate}
            onChange={(e) => setGameDate(e.target.value)}
            className="px-3 py-2 bg-background border border-line rounded-xl text-sm focus:border-brass focus:outline-none"
            required
          />
          <input
            type="time"
            value={gameTime}
            onChange={(e) => setGameTime(e.target.value)}
            className="px-3 py-2 bg-background border border-line rounded-xl text-sm focus:border-brass focus:outline-none"
            required
          />
        </div>
      </div>

      {/* King Lock */}
      <label
        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-3 transition-colors ${
          isKingLock ? 'border-brass/50 bg-brass/10' : 'border-line hover:border-line-strong'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <PadlockMark size={16} className={isKingLock ? 'text-brass' : 'text-faint'} />
          <span className="text-sm">King Lock</span>
          <span className="font-mono text-xs text-faint">2x</span>
        </span>
        <input
          type="checkbox"
          checked={isKingLock}
          onChange={(e) => setIsKingLock(e.target.checked)}
          className="h-4 w-4 accent-[var(--brass)]"
        />
      </label>

      {/* Submit */}
      <button
        type="submit"
        disabled={!canSubmit || isSubmitting}
        className="btn-primary w-full disabled:opacity-50"
      >
        {isSubmitting ? (
          <span className="flex items-center justify-center">
            <Loader2 className="animate-spin mr-2" size={16} />
            Adding
          </span>
        ) : (
          'Add to slip'
        )}
      </button>

      {!canSubmit && (
        <p className="text-sm text-dim">
          {isKingLock ? 'Your King Lock is already on the slip' : 'Your 3 picks are already on the slip'}
        </p>
      )}
    </form>
  );
}
