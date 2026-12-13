'use client';

import { useState, useMemo } from 'react';
import { History } from 'lucide-react';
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
}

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
    <div className="card space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <History size={20} className="text-dim" />
          Bet History
          <span className="text-sm font-normal text-faint">({bets.length} total)</span>
        </h2>

        <div className="flex gap-2 flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-background border border-line rounded text-sm focus:border-primary focus:outline-none"
          >
            {['ALL', 'PENDING', 'WON', 'LOST', 'VOIDED'].map((s) => (
              <option key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s}</option>
            ))}
          </select>

          <select
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            className="px-3 py-1.5 bg-background border border-line rounded text-sm focus:border-primary focus:outline-none"
          >
            {sports.map((s) => (
              <option key={s} value={s}>{s === 'ALL' ? 'All Sports' : s}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-dim">No bets match your filters.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((bet) => (
            <BetRow key={bet.id} bet={bet} compact />
          ))}
        </div>
      )}
    </div>
  );
}
