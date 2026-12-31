import Link from 'next/link';
import { formatOdds, formatPoints, weekOf } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { PrinceMark } from '@/components/leagues/WeekAwards';

export interface StandingsRow {
  userId: string;
  username: string;
  points: number;
  won: number;
  lost: number;
  biggestOdds: number;
  /** Points per recent week, oldest first. */
  form: number[];
}

/**
 * One square per recent week. Empty outline = no points that week; the fill gets
 * stronger the bigger the week was, against the biggest week anyone in the league had.
 */
function FormStrip({ form, max, weeks, isMe }: { form: number[]; max: number; weeks: number[]; isMe: boolean }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`Last ${form.length} weeks: ${form.map((p) => formatPoints(p)).join(', ')} points`}>
      {form.map((p, i) => {
        const level = p <= 0 ? 0 : p >= max * 0.5 ? 3 : p >= max * 0.15 ? 2 : 1;
        return (
          <span
            key={weeks[i]}
            title={`Wk ${weekOf(weeks[i]!).week}: ${p > 0 ? `+${formatPoints(p)}` : '0'}`}
            className={cn(
              'h-3 w-3 rounded-[3px]',
              level === 0 && 'border border-line-strong',
              level === 1 && (isMe ? 'bg-brass/35' : 'bg-soft/25'),
              level === 2 && (isMe ? 'bg-brass/65' : 'bg-soft/50'),
              level === 3 && (isMe ? 'bg-brass' : 'bg-soft/85')
            )}
          />
        );
      })}
    </span>
  );
}

export function StandingsTable({
  rows,
  meId,
  formWeeks,
  princeId,
}: {
  rows: StandingsRow[];
  meId: string;
  formWeeks: number[];
  /** Who is Prince of the Week right now. */
  princeId?: string | undefined;
}) {
  const leader = Math.max(1, ...rows.map((r) => r.points));
  // Before anyone scores in a new season there are no places yet
  const started = rows.some((r) => r.points > 0);
  const formMax = Math.max(1, ...rows.flatMap((r) => r.form));

  return (
    <div>
      {/* Column labels, desktop only */}
      <div className="hidden grid-cols-[2rem_minmax(8rem,1fr)_minmax(10rem,1.4fr)_5rem_5.5rem_5rem_6rem] items-end gap-4 border-b border-line pb-2 font-display text-xs font-semibold uppercase tracking-wider text-dim md:grid">
        <span>#</span>
        <span>Player</span>
        <span>Points</span>
        <span className="text-right">Gap</span>
        <span className="text-right">Record</span>
        <span className="text-right">Best hit</span>
        <span className="text-right">{formWeeks.length > 0 ? `Last ${formWeeks.length} ${formWeeks.length === 1 ? 'wk' : 'wks'}` : ''}</span>
      </div>

      <ol>
        {rows.map((r, i) => {
          const isMe = r.userId === meId;
          const gap = i === 0 ? null : rows[i - 1]!.points - r.points;
          const pct = (r.points / leader) * 100;

          const bar = (
            <span className="flex h-2.5 w-full items-center" aria-hidden="true">
              <span className={cn('h-full rounded-sm', isMe ? 'bg-brass' : i === 0 ? 'bg-soft/70' : 'bg-soft/40')} style={{ width: `${r.points > 0 ? Math.max(pct, 1) : 0}%` }} />
            </span>
          );

          return (
            <li
              key={r.userId}
              aria-current={isMe ? 'true' : undefined}
              className={cn(
                'border-b border-line',
                isMe && 'relative bg-brass/10 shadow-[inset_3px_0_0_var(--brass)]'
              )}
            >
              <Link
                href={`/players/${encodeURIComponent(r.username)}`}
                className="block px-2 py-3 transition-colors hover:bg-raised/40 md:grid md:grid-cols-[2rem_minmax(8rem,1fr)_minmax(10rem,1.4fr)_5rem_5.5rem_5rem_6rem] md:items-center md:gap-4"
              >
                {/* Phone: rank, name, points on one line; bar; then meta and form */}
                <span className="grid grid-cols-[2rem_1fr_auto] items-baseline md:contents">
                  <span className={cn('font-display text-2xl font-bold leading-none tabular-nums', (started && i === 0) || isMe ? 'text-brass' : 'text-dim')}>{started ? i + 1 : '-'}</span>
                  <span className={cn('truncate text-[15px] text-foreground', isMe ? 'font-semibold' : 'font-medium')}>
                    {r.username}
                    {r.userId === princeId && <PrinceMark />}
                    {isMe && <span className="ml-2 font-display text-xs font-bold uppercase tracking-wide text-brass">You</span>}
                  </span>
                  <span className="font-display text-xl font-bold leading-none tabular-nums md:hidden">{formatPoints(r.points)}</span>
                </span>

                <span className="mt-2 block pl-8 md:mt-0 md:flex md:items-center md:gap-3 md:pl-0">
                  <span className="hidden w-20 shrink-0 text-right font-display text-xl font-bold tabular-nums md:block">
                    {formatPoints(r.points)}
                  </span>
                  {bar}
                </span>

                <span className="mt-2 flex items-center justify-between gap-3 pl-8 font-display text-sm font-semibold tabular-nums text-dim md:contents">
                  <span className="md:text-right md:text-xs">{!started ? '' : gap === null ? 'Leader' : gap === 0 ? 'Tied' : `−${formatPoints(gap)}`}</span>
                  <span className="md:text-right md:text-xs">
                    {r.won}–{r.lost}
                  </span>
                  <span className="hidden md:block md:text-right md:text-xs">{r.biggestOdds > 0 ? formatOdds(r.biggestOdds) : '·'}</span>
                  <span className="md:flex md:justify-end">
                    {r.form.length > 0 && <FormStrip form={r.form} max={formMax} weeks={formWeeks} isMe={isMe} />}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
