'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { pickValue } from '@/lib/dashboard/week';
import { cn } from '@/lib/utils/cn';
import { formatOdds, formatPoints } from '@/lib/utils/format';

type Bet = {
  id: string;
  description: string;
  oddsLocked: number;
  status: string;
  pointsAwarded: number | null;
  isKingLock: boolean;
  isBonusBet: boolean;
  bonusBetName?: string | null;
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

const STATUS: Record<string, { label: string; text: string; dot: string }> = {
  PENDING: { label: 'Open', text: 'text-foreground', dot: 'border-[1.5px] border-soft' },
  WON: { label: 'Won', text: 'text-win', dot: 'bg-win' },
  LOST: { label: 'Lost', text: 'text-loss', dot: 'bg-loss' },
  VOIDED: { label: 'Void', text: 'text-dim', dot: 'bg-dim' },
};
const statusOf = (bet: Bet) => STATUS[bet.status] ?? STATUS.PENDING!;

/** Open picks first, since those can still change; the King Lock closes each group, like on the slip. */
const inOrder = (a: Bet, b: Bet) => Number(a.status !== 'PENDING') - Number(b.status !== 'PENDING') || Number(a.isKingLock) - Number(b.isKingLock);

function PickRow({ bet, slip }: { bet: Bet; slip: React.ReactNode }) {
  const status = statusOf(bet);
  const open = bet.status === 'PENDING';
  return (
    <li className="grid grid-cols-[0.625rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-2 first:border-t-0">
      <span className={cn('h-2.5 w-2.5 rounded-full', status.dot)} role="img" aria-label={status.label} />
      <div className="min-w-0">
        <p className={cn('break-words text-[15px] leading-snug', open ? 'text-foreground' : 'text-dim')}>
          {bet.description}{' '}
          {bet.isKingLock && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap font-display text-sm font-semibold uppercase tracking-wide text-brass">
              <PadlockMark size={11} /> King Lock
            </span>
          )}
          {bet.isBonusBet && (
            <span className="font-display text-sm font-semibold uppercase tracking-wide text-brass">{bet.bonusBetName || 'Bonus'}</span>
          )}
        </p>
        {bet.gradeNote && !open && <p className="mt-0.5 break-words text-sm text-dim">{bet.gradeNote}</p>}
      </div>
      <div className="flex items-center gap-1">
        {slip}
        <span className={cn('min-w-14 text-right font-display text-lg font-bold leading-none tabular-nums', status.text)}>{formatOdds(bet.oddsLocked)}</span>
      </div>
    </li>
  );
}

/** Everyone's picks this week as one list: a row per player, you first. Any row can be folded. */
export function LeagueWeeklyPicks({ bets, currentUserId, canSeeSlips = false }: Props) {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());

  const byUser = new Map<string, Bet[]>();
  for (const bet of bets) byUser.set(bet.user.id, [...(byUser.get(bet.user.id) ?? []), bet]);
  const players = [...byUser].map(([userId, picks]) => ({ userId, username: picks[0]!.user.username, picks: [...picks].sort(inOrder) }));
  players.sort((a, b) => Number(b.userId === currentUserId) - Number(a.userId === currentUserId) || a.username.localeCompare(b.username));

  if (players.length === 0) {
    return <p className="rounded-[14px] border border-line px-4 py-5 text-[15px]">No picks yet this week</p>;
  }

  const allFolded = players.every((p) => folded.has(p.userId));
  const toggle = (userId: string) =>
    setFolded((prev) => {
      const next = new Set(prev);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });

  return (
    <div className="@container overflow-hidden rounded-[14px] border border-line bg-muted">
      <div className="flex items-center justify-between gap-4 bg-raised-strong py-1 pl-4 pr-2">
        <ul className="flex gap-4 font-display text-sm font-semibold uppercase tracking-wide">
          {(['PENDING', 'WON', 'LOST'] as const).map((key) => (
            <li key={key} className="flex items-center gap-1.5">
              <span className={cn('h-2.5 w-2.5 rounded-full', STATUS[key]!.dot)} aria-hidden="true" />
              {bets.filter((b) => b.status === key).length} {STATUS[key]!.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setFolded(allFolded ? new Set() : new Set(players.map((p) => p.userId)))}
          className="h-10 shrink-0 rounded-lg px-2 font-display text-sm font-semibold uppercase tracking-wide transition-colors hover:text-brass"
        >
          {allFolded ? 'Show all' : 'Fold all'}
        </button>
      </div>

      {players.map(({ userId, username, picks }) => {
        const isMe = userId === currentUserId;
        const isFolded = folded.has(userId);
        const won = picks.reduce((sum, b) => sum + (b.status === 'WON' ? (b.pointsAwarded ?? 0) : 0), 0);
        const inPlay = picks.reduce((sum, b) => sum + (b.status === 'PENDING' ? pickValue(b.oddsLocked, b.isKingLock) : 0), 0);
        return (
          <section
            key={userId}
            aria-label={username}
            className={cn('border-l-4 border-t border-t-line px-4 pl-3 @2xl:grid @2xl:grid-cols-[11rem_minmax(0,1fr)] @2xl:gap-x-6', isMe ? 'border-l-brass' : 'border-l-transparent')}
          >
            <div className={cn('flex items-start justify-between gap-2 pt-3 @2xl:pb-3', isFolded && 'pb-3 @2xl:col-span-2')}>
              <div className="min-w-0">
                <Link
                  href={isMe ? '/profile' : `/players/${encodeURIComponent(username)}`}
                  className={cn('block break-words font-display text-lg font-bold uppercase leading-tight tracking-wide hover:underline', isMe && 'text-brass')}
                >
                  {username}
                </Link>
                <p className="mt-0.5 flex flex-wrap gap-x-3 font-display text-base font-semibold leading-tight tabular-nums">
                  {won > 0 && <span className="text-win">+{formatPoints(won)} won</span>}
                  {inPlay > 0 && <span className="text-foreground">+{formatPoints(inPlay)} in play</span>}
                  {won === 0 && inPlay === 0 && <span className="text-dim">No points</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {isFolded && (
                  <span className="flex gap-1.5" role="img" aria-label={picks.map((b) => statusOf(b).label).join(', ')}>
                    {picks.map((b) => (
                      <span key={b.id} className={cn('h-2.5 w-2.5 rounded-full', statusOf(b).dot)} />
                    ))}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggle(userId)}
                  aria-expanded={!isFolded}
                  aria-label={`${isFolded ? 'Show' : 'Fold'} ${username}'s picks`}
                  className="-mr-2 -mt-1 flex h-9 w-9 items-center justify-center rounded-lg text-soft transition-colors hover:bg-raised"
                >
                  <ChevronDown size={18} strokeWidth={2} aria-hidden="true" className={cn('transition-transform', !isFolded && 'rotate-180')} />
                </button>
              </div>
            </div>
            {!isFolded && (
              <ul className="pb-2 pt-1 @2xl:pt-2">
                {picks.map((bet) => (
                  <PickRow
                    key={bet.id}
                    bet={bet}
                    slip={bet.slip && (isMe || canSeeSlips) ? <BetSlipPreview betId={bet.id} username={isMe ? undefined : username} tone="icon" /> : null}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
