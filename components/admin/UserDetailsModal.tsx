'use client';

import { useEffect, useState } from 'react';
import { formatOdds, formatDateET, weekName } from '@/lib/utils/format';
import { Loader2, X } from 'lucide-react';
import { KingLockBadge } from '@/components/ui/Badge';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';

interface User {
  id: string;
  username: string;
  email: string;
}

interface Bet {
  id: string;
  weekNumber: number;
  sport: string;
  description: string;
  oddsAmerican: number;
  status: string;
  isKingLock: boolean;
  gameStartTime: string;
  slip: { betId: string } | null;
}

export function UserDetailsModal({ user, onClose }: { user: User; onClose: () => void }) {
  const [bets, setBets] = useState<Bet[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchUserBets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const fetchUserBets = async () => {
    try {
      const response = await fetch(`/api/admin/user-bets?userId=${user.id}`);
      if (!response.ok) throw new Error('Failed to fetch bets');
      const data = await response.json();
      setBets(data);
    } catch (error) {
      console.error('Error fetching user bets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-background-light border border-line rounded-lg max-w-4xl w-full max-h-[80vh] overflow-y-auto">
        <div className="sticky top-0 bg-background-light border-b border-line px-6 py-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">{user.username}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-dim transition-colors hover:text-foreground"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-dim">Email</p>
              <p className="font-medium">{user.email}</p>
            </div>
            <div>
              <p className="text-sm text-dim">Total Bets</p>
              <p className="font-medium">{bets.length}</p>
            </div>
          </div>

          <div>
            <h3 className="text-xl font-medium mb-4">Betting History</h3>

            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="animate-spin text-foreground" size={32} />
              </div>
            ) : bets.length === 0 ? (
              <p className="text-dim text-center py-8">No bets placed yet</p>
            ) : (
              <div className="space-y-2">
                {bets.map((bet) => (
                  <div
                    key={bet.id}
                    className="bg-background p-4 rounded border border-line"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-sm font-medium text-dim">{bet.sport}</span>
                          <span className="text-xs text-faint">{weekName(bet.weekNumber)}</span>
                          {bet.isKingLock && (
                            <KingLockBadge compact />
                          )}
                          {bet.slip && <BetSlipPreview betId={bet.id} username={user.username} />}
                        </div>
                        <p className="text-sm">{bet.description}</p>
                        <p className="text-xs text-dim mt-1">
                          {formatDateET(bet.gameStartTime)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-foreground">
                          {formatOdds(bet.oddsAmerican)}
                        </p>
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            bet.status === 'WON'
                              ? 'bg-win/20 text-win'
                              : bet.status === 'LOST'
                                ? 'bg-loss/20 text-loss'
                                : 'bg-raised text-dim'
                          }`}
                        >
                          {bet.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
