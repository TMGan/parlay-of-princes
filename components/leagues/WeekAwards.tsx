import Link from 'next/link';
import { Crown } from 'lucide-react';
import { formatPoints, weekName } from '@/lib/utils/format';
import type { CurrentAwards } from '@/lib/leagues/season-weeks';

/** The latest Prince of the Week, with the biggest climber underneath. */
export function WeekAwards({ awards }: { awards: CurrentAwards }) {
  const { prince, climber, week } = awards;
  return (
    <section aria-label={`Prince of the Week, ${weekName(week)}`} className="overflow-hidden rounded-[14px] border border-brass/50 bg-brass/10">
      <Link href={`/players/${encodeURIComponent(prince.username)}`} className="flex items-end justify-between gap-4 px-4 py-3.5">
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-brass">
            <Crown size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
            Prince of the Week
          </span>
          <span className="mt-1.5 block break-words font-display text-2xl font-bold uppercase leading-none tracking-wide">{prince.username}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-display text-2xl font-bold leading-none tabular-nums text-win">+{formatPoints(prince.points)}</span>
          <span className="mt-1 block text-sm text-foreground">{weekName(week)}</span>
        </span>
      </Link>
      {climber && (
        <p className="border-t border-brass/30 px-4 py-2.5 text-sm text-foreground">
          Biggest climber: <span className="font-semibold">{climber.username}</span>, up {climber.places} {climber.places === 1 ? 'place' : 'places'}
        </p>
      )}
    </section>
  );
}

/** Marks the current holder next to their name. */
export function PrinceMark() {
  return <Crown size={15} strokeWidth={2.25} className="ml-1.5 inline-block shrink-0 align-[-2px] text-brass" role="img" aria-label="Prince of the Week" />;
}
