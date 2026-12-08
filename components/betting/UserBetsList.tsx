'use client';

import { useState } from 'react';
import { Pencil, Trophy } from 'lucide-react';
import { DeleteBetButton } from './DeleteBetButton';
import { EditBetModal } from './EditBetModal';
import { BetCountdown } from './BetCountdown';
import { BetRow } from './BetRow';

interface Bet {
  id: string;
  sport: string;
  description: string;
  oddsLocked: number;
  isKingLock: boolean;
  isBonusBet: boolean;
  bonusBetName?: string | null;
  status: string;
  gameStartTime: Date;
  pointsAwarded: number | null;
}

export function UserBetsList({ bets }: { bets: Bet[] }) {
  const [editingBet, setEditingBet] = useState<Bet | null>(null);

  if (bets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="p-4 bg-raised/50 rounded-full mb-4">
          <Trophy className="text-ghost" size={32} />
        </div>
        <p className="text-soft font-medium">No bets placed yet</p>
        <p className="text-sm text-faint mt-1">Use the form to place your first bet this week!</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {bets.map((bet) => {
          const isPending = bet.status === 'PENDING';
          const gameStarted = new Date(bet.gameStartTime) <= new Date();
          const canEdit = isPending && !gameStarted;

          return (
            <BetRow
              key={bet.id}
              bet={bet}
              extra={isPending && <BetCountdown gameStartTime={new Date(bet.gameStartTime)} />}
              actions={
                isPending && (
                  <>
                    {canEdit && (
                      <button
                        onClick={() => setEditingBet(bet)}
                        className="p-2 text-dim hover:text-white hover:bg-white/5 rounded transition-colors"
                        title="Edit bet"
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                    <DeleteBetButton betId={bet.id} />
                  </>
                )
              }
            />
          );
        })}
      </div>

      {editingBet && (
        <EditBetModal bet={editingBet} onClose={() => setEditingBet(null)} />
      )}
    </>
  );
}
