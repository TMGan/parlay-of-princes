'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckSquare, Square } from 'lucide-react';
import { formatOdds } from '@/lib/utils/format';
import { KingLockBadge } from '@/components/ui/Badge';

interface Bet {
  id: string;
  sport: string;
  description: string;
  oddsLocked: number;
  weekNumber: number;
  isKingLock: boolean;
  gameStartTime: Date;
  user: { username: string };
}

export function BulkResolvePanel({ bets }: { bets: Bet[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((prev) => prev.size === bets.length ? new Set() : new Set(bets.map((b) => b.id)));
  };

  const bulkResolve = async (status: 'WON' | 'LOST' | 'VOIDED') => {
    if (selected.size === 0) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/bulk-resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ betIds: [...selected], status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSelected(new Set());
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Bulk resolve failed');
    } finally {
      setIsLoading(false);
    }
  };

  if (bets.length === 0) return null;

  return (
    <div className="space-y-3 rounded-[14px] border border-line px-4 py-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium">Settle several at once</h3>
          {selected.size > 0 && (
            <span className="font-mono text-xs text-faint">{selected.size} selected</span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={toggleAll}
            className="text-xs text-dim hover:text-foreground transition-colors flex items-center gap-1"
          >
            {selected.size === bets.length ? <CheckSquare size={14} strokeWidth={1.5} /> : <Square size={14} strokeWidth={1.5} />}
            {selected.size === bets.length ? 'Deselect all' : 'Select all'}
          </button>
        </div>
      </div>

      <div className="space-y-2 max-h-60 overflow-y-auto">
        {bets.map((bet) => (
          <label
            key={bet.id}
            className={`flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 transition-colors ${
              selected.has(bet.id) ? 'bg-raised' : 'hover:bg-raised/50'
            }`}
          >
            <input
              type="checkbox"
              checked={selected.has(bet.id)}
              onChange={() => toggle(bet.id)}
              className="mt-0.5 accent-[var(--brass)]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs text-faint">{bet.sport} · {bet.user.username}</span>
                {bet.isKingLock && <KingLockBadge compact />}
              </div>
              <p className="text-sm mt-0.5 truncate">{bet.description}</p>
              <p className="font-mono text-xs text-faint">{formatOdds(bet.oddsLocked)}</p>
            </div>
          </label>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="flex gap-2 pt-2 border-t border-line">
          <span className="mr-2 flex items-center text-sm text-dim">Mark {selected.size} as</span>
          {(['WON', 'LOST', 'VOIDED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => bulkResolve(s)}
              disabled={isLoading}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors disabled:opacity-50 ${
                s === 'WON' ? 'border-win/40 text-win hover:bg-win/10'
                : s === 'LOST' ? 'border-loss/40 text-loss hover:bg-loss/10'
                : 'border-line-strong text-dim hover:bg-raised'
              }`}
            >
              {isLoading && <Loader2 size={13} className="animate-spin" />}
              {s === 'WON' ? 'Won' : s === 'LOST' ? 'Lost' : 'Void'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
