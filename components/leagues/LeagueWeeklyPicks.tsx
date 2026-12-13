import Link from 'next/link';
import { formatOdds } from '@/lib/utils/format';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { cn } from '@/lib/utils/cn';

type Bet = {
  id: string;
  description: string;
  sport: string;
  oddsLocked: number;
  status: string;
  isKingLock: boolean;
  isBonusBet: boolean;
  bonusBetName?: string | null;
  gameStartTime: Date;
  user: { id: string; username: string };
};

interface Props {
  bets: Bet[];
  currentUserId: string;
}

/** Status mark: solid dot won, ring lost, dash void, dashed ring still open. */
function Mark({ status }: { status: string }) {
  if (status === 'WON') return <span className="h-2 w-2 rounded-full bg-win" aria-label="Won" />;
  if (status === 'LOST') return <span className="h-2 w-2 rounded-full border-[1.5px] border-loss/80" aria-label="Lost" />;
  if (status === 'VOIDED') return <span className="h-px w-2 bg-faint" aria-label="Void" />;
  return <span className="h-2 w-2 rounded-full border border-dashed border-faint" aria-label="Open" />;
}

/** Everyone's picks this week, one block per player, you first. */
export function LeagueWeeklyPicks({ bets, currentUserId }: Props) {
  const byUser = new Map<string, { username: string; userId: string; bets: Bet[] }>();
  for (const bet of bets) {
    const entry = byUser.get(bet.user.id) ?? { username: bet.user.username, userId: bet.user.id, bets: [] };
    entry.bets.push(bet);
    byUser.set(bet.user.id, entry);
  }

  const users = [...byUser.values()].sort((a, b) => {
    if (a.userId === currentUserId) return -1;
    if (b.userId === currentUserId) return 1;
    return a.username.localeCompare(b.username);
  });

  if (users.length === 0) {
    return (
      <p className="rounded-[14px] border border-dashed border-line-strong px-5 py-6 text-sm text-dim">No picks yet this week</p>
    );
  }

  return (
    <div className="grid gap-3 xl:grid-cols-2">
      {users.map(({ username, userId, bets: userBets }) => {
        const isMe = userId === currentUserId;
        // King Lock last, like on the slip
        const ordered = [...userBets].sort((a, b) => Number(a.isKingLock) - Number(b.isKingLock));
        return (
          <section
            key={userId}
            className={cn('rounded-[14px] border px-4 py-3', isMe ? 'border-brass/40 bg-raised' : 'border-line bg-muted')}
          >
            <div className="flex items-baseline justify-between gap-3">
              <Link
                href={isMe ? '/profile' : `/players/${username}`}
                className="truncate text-sm font-medium hover:underline"
              >
                {username}
              </Link>
              <span className="font-mono text-xs text-faint">{userBets.length} picks</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {ordered.map((bet) => (
                <li key={bet.id} className="grid grid-cols-[0.75rem_minmax(0,1fr)_auto] items-center gap-x-2.5 text-sm">
                  <span className="flex justify-center">
                    <Mark status={bet.status} />
                  </span>
                  <span className={cn('truncate', bet.status === 'LOST' ? 'text-faint' : 'text-soft')} title={bet.description}>
                    {bet.isBonusBet && <span className="text-faint">{bet.bonusBetName || 'Bonus'} · </span>}
                    {bet.description}
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-dim">
                    {bet.isKingLock && <PadlockMark size={12} className="text-brass" title="King Lock" />}
                    {formatOdds(bet.oddsLocked)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
