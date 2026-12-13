import { PadlockMark } from '@/components/ui/PadlockMark';
import { formatOdds } from '@/lib/utils/format';

interface StripBet {
  id: string;
  status: string;
  isKingLock: boolean;
  oddsLocked: number;
  description: string;
}

/**
 * Recent results as a row of ticks, oldest on the left. A hit stands tall and
 * green, a miss sits short. King Locks carry the padlock above.
 */
export function ResultStrip({ bets }: { bets: StripBet[] }) {
  const ordered = [...bets].reverse();
  if (ordered.length === 0) return <p className="text-sm text-faint">No settled picks yet</p>;

  return (
    <div className="flex h-12 items-end gap-1" role="img" aria-label={`Last ${ordered.length} picks: ${ordered.filter((b) => b.status === 'WON').length} hit`}>
      {ordered.map((b) => {
        const won = b.status === 'WON';
        return (
          <span
            key={b.id}
            title={`${won ? 'Hit' : 'Miss'} ${formatOdds(b.oddsLocked)}: ${b.description}`}
            className="flex w-2.5 flex-col items-center justify-end gap-1 sm:w-3"
          >
            {b.isKingLock && <PadlockMark size={9} className={won ? 'text-brass' : 'text-faint'} />}
            <span className={won ? 'h-8 w-full rounded-[2px] bg-win' : 'h-2.5 w-full rounded-[2px] bg-loss/50'} />
          </span>
        );
      })}
    </div>
  );
}

/** Wins and losses per sport, most picked first, as thin split bars. */
export function SportSplit({ rows }: { rows: [string, { won: number; lost: number }][] }) {
  if (rows.length === 0) return <p className="text-sm text-faint">No settled picks yet</p>;
  const most = Math.max(...rows.map(([, r]) => r.won + r.lost));
  return (
    <ul className="space-y-3">
      {rows.map(([sport, { won, lost }]) => {
        const n = won + lost;
        return (
          <li key={sport} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3">
            <span className="truncate text-sm">{sport}</span>
            <span className="flex h-1.5 overflow-hidden rounded-full bg-raised" style={{ width: `${Math.max(12, (n / most) * 100)}%` }}>
              <span className="h-full bg-win/80" style={{ width: `${(won / n) * 100}%` }} />
              <span className="h-full bg-loss/40" style={{ width: `${(lost / n) * 100}%` }} />
            </span>
            <span className="font-mono text-xs tabular-nums text-dim">
              {won}-{lost}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
