import { Star } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { formatPoints, weekOf } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

export interface PastPick {
  id: string;
  weekNumber: number;
  description: string;
  status: string;
  isKingLock: boolean;
  isBonusBet: boolean;
  pointsAwarded: number | null;
}

/** One mark per pick: filled green for a win, red ring for a loss, grey dash for a void. */
function PickMark({ pick }: { pick: PastPick }) {
  const label = `${pick.description}: ${pick.status.toLowerCase()}`;
  const tone = pick.status === 'WON' ? 'text-win' : pick.status === 'LOST' ? 'text-loss' : 'text-dim';
  if (pick.isBonusBet) {
    return (
      <span role="img" aria-label={`Bonus: ${label}`} title={`Bonus: ${label}`} className={tone}>
        <Star size={13} strokeWidth={1.5} fill={pick.status === 'WON' ? 'currentColor' : 'none'} />
      </span>
    );
  }
  if (pick.isKingLock) {
    return (
      <PadlockMark
        size={14}
        title={label}
        className={cn(pick.status === 'WON' ? 'text-win' : pick.status === 'LOST' ? 'text-loss/70' : 'text-faint')}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'h-3 w-3 rounded-full',
        pick.status === 'WON' && 'bg-win',
        pick.status === 'LOST' && 'bg-loss',
        pick.status === 'VOIDED' && 'h-[3px] w-3 rounded-none bg-dim',
        pick.status === 'PENDING' && 'border-[1.5px] border-dashed border-dim'
      )}
    />
  );
}

/** Your previous weeks in this league, newest first: picks as marks, points on the right. */
export function PastWeeks({ picks }: { picks: PastPick[] }) {
  const weeks = new Map<number, PastPick[]>();
  for (const p of picks) weeks.set(p.weekNumber, [...(weeks.get(p.weekNumber) ?? []), p]);
  const rows = [...weeks.entries()].sort((a, b) => b[0] - a[0]);
  if (rows.length === 0) return null;

  const best = Math.max(...rows.map(([, ps]) => ps.reduce((s, p) => s + (p.pointsAwarded ?? 0), 0)));

  return (
    <section aria-labelledby="past-weeks-title">
      <h2 id="past-weeks-title" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
        Past weeks
      </h2>
      <ol className="divide-y divide-line border-y border-line">
        {rows.map(([week, ps]) => {
          const points = ps.reduce((s, p) => s + (p.pointsAwarded ?? 0), 0);
          // regular picks, then the King Lock, then bonus picks
          const rank = (p: PastPick) => (p.isBonusBet ? 2 : p.isKingLock ? 1 : 0);
          const ordered = [...ps].sort((a, b) => rank(a) - rank(b));
          return (
            <li key={week} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 py-3">
              <span className="font-display text-base font-bold uppercase text-dim">Wk {weekOf(week).week}</span>
              <span className="flex items-center gap-2">
                {ordered.map((p) => (
                  <PickMark key={p.id} pick={p} />
                ))}
              </span>
              <span
                className={cn(
                  'font-display text-xl font-bold tabular-nums',
                  points === 0 ? 'text-dim' : points === best ? 'text-brass' : 'text-win'
                )}
              >
                {points > 0 ? `+${formatPoints(points)}` : '0'}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
