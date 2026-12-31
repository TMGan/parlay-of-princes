import Link from 'next/link';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { REGULAR_PICKS_PER_WEEK } from '@/lib/dashboard/week';
import { cn } from '@/lib/utils/cn';
import { formatOdds, formatPoints, weekOf } from '@/lib/utils/format';
import type { MatchupRecord, MatchupSide, MatchupView } from '@/lib/leagues/season-weeks';

const SLOTS = REGULAR_PICKS_PER_WEEK + 1; // and the King Lock

export interface SlipPick {
  id: string;
  userId: string;
  description: string;
  oddsLocked: number;
  status: string;
  isKingLock: boolean;
}

export const recordText = (r: MatchupRecord | undefined) =>
  r ? `${r.won}-${r.lost}${r.tied > 0 ? `-${r.tied}` : ''}` : '0-0';

/** Where a matchup stands, in a word or two. */
export function matchupStatus(m: MatchupView, currentWeek: number): string {
  if (m.final) return m.winnerId ? 'Final' : 'Final, tied';
  if (m.week >= currentWeek) return 'This week';
  const open = m.home.open + m.away.open;
  return `${open} ${open === 1 ? 'pick' : 'picks'} to settle`;
}

/** Said out loud only when the score alone doesn't show who won. */
function decidedBy(m: MatchupView): string | null {
  if (!m.final || !m.winnerId || m.home.points !== m.away.points) return null;
  const [w, l] = m.winnerId === m.home.userId ? [m.home, m.away] : [m.away, m.home];
  return `${w.username} wins on picks placed, ${w.picks} to ${l.picks}`;
}

function Side({ side, m, isMe, record, right }: { side: MatchupSide; m: MatchupView; isMe: boolean; record: MatchupRecord | undefined; right?: boolean }) {
  const won = m.winnerId === side.userId;
  const lost = m.winnerId !== null && !won;
  return (
    <div className={cn('min-w-0', right && 'text-right')}>
      <Link
        href={isMe ? '/profile' : `/players/${encodeURIComponent(side.username)}`}
        className={cn('block break-words font-display text-lg font-bold uppercase leading-tight tracking-wide hover:underline', isMe && 'text-brass')}
      >
        {side.username}
      </Link>
      <p className="font-display text-sm font-semibold tabular-nums text-dim">{recordText(record)}</p>
      <p className={cn('mt-2 font-display text-[44px] font-bold leading-none tabular-nums', won ? 'text-win' : lost ? 'text-dim' : 'text-foreground')}>
        {formatPoints(side.points)}
      </p>
      <p className="mt-1.5 text-sm text-dim">
        {Math.min(side.picks, SLOTS)} of {SLOTS} picks
      </p>
      {side.inPlay > 0 && <p className="font-display text-base font-semibold tabular-nums text-foreground">+{formatPoints(side.inPlay)} in play</p>}
    </div>
  );
}

function Slip({ picks, over, right }: { picks: SlipPick[]; over: boolean; right?: boolean }) {
  if (picks.length === 0) return <p className={cn('text-sm text-dim', right && 'text-right')}>{over ? 'No picks' : 'No picks yet'}</p>;
  return (
    <ul className="space-y-3">
      {picks.map((p) => (
        <li key={p.id} className={cn('text-sm leading-snug', right && 'text-right')}>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-display text-base font-bold tabular-nums',
              p.status === 'WON' ? 'text-win' : p.status === 'LOST' ? 'text-loss' : 'text-foreground'
            )}
          >
            {p.isKingLock && <PadlockMark size={12} className="text-brass" />}
            {formatOdds(p.oddsLocked)}
            {p.status === 'WON' ? ' Hit' : p.status === 'LOST' ? ' Miss' : p.status === 'VOIDED' ? ' Void' : ''}
          </span>
          <span className="block break-words text-dim">{p.description}</span>
        </li>
      ))}
    </ul>
  );
}

/** Two players, one week. With `slips`, both sets of picks sit underneath side by side. */
export function MatchupCard({
  m,
  meId,
  currentWeek,
  records,
  slips,
  href,
}: {
  m: MatchupView;
  meId: string;
  currentWeek: number;
  records: Map<string, MatchupRecord>;
  slips?: SlipPick[] | undefined;
  /** Adds a link to every matchup. */
  href?: string | undefined;
}) {
  // You are always on the left
  const [left, right] = m.away.userId === meId ? [m.away, m.home] : [m.home, m.away];
  const mine = left.userId === meId;
  const note = decidedBy(m);
  const picksOf = (userId: string) => (slips ?? []).filter((p) => p.userId === userId).sort((a, b) => Number(a.isKingLock) - Number(b.isKingLock));

  return (
    <section
      aria-label={`${left.username} against ${right.username}`}
      className={cn('overflow-hidden rounded-[14px] border bg-muted', mine ? 'border-brass/50' : 'border-line')}
    >
      <div className="flex items-stretch bg-raised-strong font-display text-sm font-bold uppercase tracking-wider">
        <span className={cn('px-3 py-1.5', mine ? 'bg-brass text-ink' : 'bg-raised text-foreground')}>Wk {weekOf(m.week).week}</span>
        <span className="flex-1 px-3 py-1.5">{mine ? 'Your matchup' : 'Matchup'}</span>
        <span className="px-3 py-1.5 text-dim">{matchupStatus(m, currentWeek)}</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 px-4 py-4">
        <Side side={left} m={m} isMe={mine} record={records.get(left.userId)} />
        <span className="self-center font-display text-lg font-bold uppercase text-dim">vs</span>
        <Side side={right} m={m} isMe={false} record={records.get(right.userId)} right />
      </div>

      {note && <p className="px-4 pb-4 text-center text-sm text-foreground">{note}</p>}

      {slips && (
        <div className="grid grid-cols-2 gap-5 border-t border-line px-4 py-4">
          <Slip picks={picksOf(left.userId)} over={m.week < currentWeek} />
          <Slip picks={picksOf(right.userId)} over={m.week < currentWeek} right />
        </div>
      )}

      {href && (
        <Link
          href={href}
          className="block border-t border-line py-2.5 text-center font-display text-sm font-semibold uppercase tracking-wide text-dim transition-colors hover:text-foreground"
        >
          Compare slips
        </Link>
      )}
    </section>
  );
}

/** A matchup on one line, for lists. */
export function MatchupLine({ m }: { m: MatchupView }) {
  const points = (s: MatchupSide) => (
    <span className={cn('font-display text-xl font-bold leading-none tabular-nums', m.winnerId === s.userId ? 'text-win' : 'text-foreground')}>
      {formatPoints(s.points)}
    </span>
  );
  const name = (s: MatchupSide) => <span className="min-w-0 break-words text-[15px] font-medium leading-tight">{s.username}</span>;
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(0,1fr)] items-center gap-2.5">
      {name(m.home)}
      {points(m.home)}
      <span className="font-display text-sm font-semibold uppercase text-dim">vs</span>
      {points(m.away)}
      <span className="min-w-0 text-right">{name(m.away)}</span>
    </span>
  );
}
