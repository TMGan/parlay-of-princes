'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { etWallClockToISO } from '@/lib/utils/format';
import { HARD_MAX_ODDS, oddsError } from '@/lib/utils/odds';
import type { SlipReading } from '@/lib/betting/scan-slip';
import { SlipUpload } from './SlipUpload';

type BetStatus = 'PENDING' | 'WON' | 'LOST' | 'VOIDED';

const STATUS_STYLES: Record<BetStatus, string> = {
  WON:    'text-win bg-win/10 border-win/40',
  LOST:   'text-loss bg-loss/10 border-loss/40',
  VOIDED: 'text-dim bg-faint/10 border-line-hover/30',
  PENDING:'text-dim bg-raised border-line-strong',
};

const STATUS_LABELS: Record<BetStatus, string> = {
  WON: 'Won',
  LOST: 'Lost',
  VOIDED: 'Void',
  PENDING: 'Pending',
};

interface Props {
  bonusBetId: string;
  sport: string;
  claimed: boolean;
  claimedBet: { status: BetStatus; description: string } | null;
  leagueId: string | undefined;
  /** The league's odds cap; null means no cap. */
  maxOdds: number | null;
}

export function BonusBetClaimButton({ bonusBetId, sport, claimed, claimedBet, leagueId, maxOdds }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'form' | 'done'>('idle');
  const [isClaiming, setIsClaiming] = useState(false);
  const [error, setError] = useState('');

  // Slip screenshot, saved with the pick
  const [slipImageDataUrl, setSlipImageDataUrl] = useState<string | null>(null);

  // User's pick fields
  const [description, setDescription] = useState('');
  const [odds, setOdds] = useState('');
  const [gameDate, setGameDate] = useState('');
  const [gameTime, setGameTime] = useState('');

  // The bonus pick already sets the sport, so only the rest is filled in.
  const fillFromSlip = (slip: SlipReading) => {
    if (slip.description) setDescription(slip.description);
    if (slip.oddsAmerican) setOdds(String(slip.oddsAmerican));
    setGameDate(slip.gameDate ?? '');
    setGameTime(slip.gameTime ?? '');
  };

  const handleClaim = async () => {
    if (!description.trim() || !odds || !gameDate || !gameTime) {
      setError('All fields are required');
      return;
    }
    const oddsNum = Number(odds);
    const oddsProblem = oddsError(oddsNum, maxOdds);
    if (oddsProblem) {
      setError(oddsProblem);
      return;
    }

    setIsClaiming(true);
    setError('');

    try {
      // Treat entered date/time as Eastern Time (AI returns ET; users enter in ET)
      const res = await fetch('/api/bets/place-bonus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bonusBetId,
          description: description.trim(),
          oddsAmerican: oddsNum,
          gameStartTime: etWallClockToISO(gameDate, gameTime),
          leagueId,
          betSlipImage: slipImageDataUrl ?? undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to claim');

      setStep('done');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim');
    } finally {
      setIsClaiming(false);
    }
  };

  if (step === 'done') {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-win/10 border border-win/40 text-win font-medium">
        <CheckCircle2 size={18} />
        You&apos;re in
      </div>
    );
  }

  if (claimed && claimedBet) {
    const s = claimedBet.status;
    return (
      <div className={`space-y-2 px-4 py-3 rounded-xl border ${STATUS_STYLES[s]}`}>
        <div className="flex items-center justify-between font-medium">
          <span>Your pick: <span className="font-normal">{claimedBet.description}</span></span>
          <span>{STATUS_LABELS[s]}</span>
        </div>
      </div>
    );
  }

  if (claimed) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-raised border border-line-strong text-dim font-medium">
        <CheckCircle2 size={18} />
        Claimed, waiting on the result
      </div>
    );
  }

  if (step === 'idle') {
    return (
      <button
        onClick={() => setStep('form')}
        className="btn-primary w-full text-base py-3"
      >
        Make my pick
      </button>
    );
  }

  // Form step — user fills in their specific pick
  return (
    <div className="space-y-4 border border-line-hover rounded-xl p-4 bg-raised">
      <div className="flex items-center justify-between">
        <p className="font-medium text-sm text-foreground">Your Pick ({sport})</p>
        <button onClick={() => { setStep('idle'); setError(''); }} className="text-xs text-dim hover:text-foreground">Cancel</button>
      </div>

      <SlipUpload onImage={setSlipImageDataUrl} onRead={fillFromSlip} />

      {error && <p className="text-sm text-loss">{error}</p>}

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-dim mb-1">Your specific pick *</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Aaron Judge to hit a home run"
            maxLength={300}
            className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-dim mb-1">Your odds (+) *</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-dim text-sm">+</span>
              <input
                type="number" value={odds} onChange={(e) => setOdds(e.target.value)}
                placeholder="300" min={100} max={maxOdds ?? HARD_MAX_ODDS}
                className="w-full pl-7 pr-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
              />
            </div>
            <p className="text-xs text-faint mt-0.5">From your sportsbook</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Game / Event Date *</label>
            <input
              type="date" value={gameDate} onChange={(e) => setGameDate(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-dim mb-1">Game Start Time (ET) *</label>
          <input
            type="time" value={gameTime} onChange={(e) => setGameTime(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-line-strong rounded-xl text-sm focus:border-brass focus:outline-none"
          />
        </div>
      </div>

      <button
        onClick={handleClaim}
        disabled={isClaiming}
        className="btn-primary w-full disabled:opacity-50"
      >
        {isClaiming ? (
          <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Submitting...</span>
        ) : 'Submit My Pick'}
      </button>
    </div>
  );
}
