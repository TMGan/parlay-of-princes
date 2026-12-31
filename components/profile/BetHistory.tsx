'use client';

import { useState, useMemo } from 'react';
import { BetRow } from '@/components/betting/BetRow';

interface Bet {
  id: string;
  sport: string;
  description: string;
  oddsLocked: number;
  isKingLock: boolean;
  isBonusBet: boolean;
  status: string;
  weekNumber: number;
  pointsAwarded: number | null;
  gameStartTime: Date;
  createdAt: Date;
  gradeNote?: string | null;
}

const STATUS_LABEL: Record<string, string> = { ALL: 'All results', PENDING: 'Open', WON: 'Won', LOST: 'Lost', VOIDED: 'Void' };

export function BetHistory({ bets }: { bets: Bet[] }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sportFilter, setSportFilter] = useState('ALL');

  const sports = useMemo(() => {
    const set = new Set(bets.map((b) => b.sport));
    return ['ALL', ...Array.from(set).sort()];
  }, [bets]);

  const filtered = useMemo(() => {
    return bets.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (sportFilter !== 'ALL' && b.sport !== sportFilter) return false;
      return true;
    });
  }, [bets, statusFilter, sportFilter]);

  return (
    <section aria-labelledby="all-picks" className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 id="all-picks" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
          All picks <span className="font-mono text-xs text-faint">{bets.length}</span>
        </h2>

        <div className="flex gap-2 flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input h-8 py-0 pl-2.5 pr-7 text-sm"
          >
            {['ALL', 'PENDING', 'WON', 'LOST', 'VOIDED'].map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>

          <select
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            className="input h-8 py-0 pl-2.5 pr-7 text-sm"
          >
            {sports.map((s) => (
              <option key={s} value={s}>{s === 'ALL' ? 'All sports' : s}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-sm text-faint">No picks match</p>
      ) : (
        <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((bet) => (
            <BetRow key={bet.id} bet={bet} compact />
          ))}
        </div>
      )}
    </section>
  );
}
