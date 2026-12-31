import Link from 'next/link';
import { formatOdds } from '@/lib/utils/format';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';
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
  gradeNote?: string | null;
  user: { id: string; username: string };
  slip?: { betId: string } | null;
};

interface Props {
  bets: Bet[];
  currentUserId: string;
  /** League and site admins can open everyone's slip screenshots. */
  canSeeSlips?: boolean;
}

/** Status mark: solid dot won, ring lost, dash void, dashed ring still open. */
function Mark({ status }: { status: string }) {
  if (status === 'WON') return <span className="h-2.5 w-2.5 rounded-full bg-win" aria-label="Won" />;
  if (status === 'LOST') return <span className="h-2.5 w-2.5 rounded-full bg-loss" aria-label="Lost" />;
  if (status === 'VOIDED') return <span className="h-px w-2 bg-faint" aria-label="Void" />;
  return <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-dim" aria-label="Open" />;
}

/** Everyone's picks this week, one block per player, you first. */
export function LeagueWeeklyPicks({ bets, currentUserId, canSeeSlips = false }: Props) {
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
                className="truncate font-display text-base font-bold uppercase tracking-wide hover:underline"
              >
                {username}
              </Link>
              <span className="font-display text-sm font-semibold uppercase tracking-wide text-dim">{userBets.length} picks</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {ordered.map((bet) => (
                <li key={bet.id} className="grid grid-cols-[0.75rem_minmax(0,1fr)_auto] items-start gap-x-2.5 text-sm">
                  <span className="mt-1.5 flex justify-center">
                    <Mark status={bet.status} />
                  </span>
                  <span className={cn('leading-snug', bet.status === 'LOST' ? 'text-dim' : 'font-medium text-foreground')}>
                    {bet.isBonusBet && <span className="text-faint">{bet.bonusBetName || 'Bonus'} · </span>}
                    {bet.description}
                    {bet.gradeNote && bet.status !== 'PENDING' && <span className="mt-0.5 block text-sm font-normal text-dim">{bet.gradeNote}</span>}
                    {bet.slip && (isMe || canSeeSlips) && (
                      <span className="mt-1.5 block">
                        <BetSlipPreview betId={bet.id} username={isMe ? undefined : username} />
                      </span>
                    )}
                  </span>
                  <span className={cn('flex items-center gap-1.5 font-display text-base font-bold tabular-nums', bet.status === 'WON' ? 'text-win' : bet.status === 'LOST' ? 'text-dim line-through' : 'text-foreground')}>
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
