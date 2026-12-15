import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { formatOdds } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

export interface TickerItem {
  id: string;
  username: string;
  description: string;
  odds: number;
  won: boolean;
}

/**
 * The league's latest settled picks, broadcast style: a red "Final" tag, then
 * one row per pick with the full text so nothing is cut off.
 */
export function ResultsTicker({ items, leagueId }: { items: TickerItem[]; leagueId: string }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="latest-results" className="overflow-hidden rounded-lg border border-line bg-muted">
      <div className="flex items-stretch">
        <span className="bg-loss px-2.5 py-1 font-display text-sm font-bold uppercase tracking-wider text-white">Final</span>
        <h2
          id="latest-results"
          className="flex-1 bg-raised-strong px-3 py-1 font-display text-sm font-semibold uppercase tracking-wide text-foreground"
        >
          Latest in the league
        </h2>
      </div>
      <ul>
        {items.map((t) => (
          <li key={t.id} className="grid grid-cols-[auto_1fr_auto] items-start gap-3 border-t border-line px-3 py-2.5 first:border-t-0">
            <span aria-hidden="true" className={cn('mt-1.5 h-2.5 w-2.5 rounded-full', t.won ? 'bg-win' : 'bg-loss')} />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold uppercase tracking-wide text-foreground">
                {t.username}
                <span className={cn('ml-2', t.won ? 'text-win' : 'text-loss')}>{t.won ? 'Hit' : 'Miss'}</span>
              </p>
              <p className="mt-0.5 text-sm leading-snug text-dim">{t.description}</p>
            </div>
            <span className={cn('font-display text-lg font-bold leading-tight tabular-nums', t.won ? 'text-win' : 'text-faint line-through')}>
              {formatOdds(t.odds)}
            </span>
          </li>
        ))}
      </ul>
      <Link
        href={`/leagues/${leagueId}`}
        className="flex items-center justify-center gap-1 border-t border-line py-2 font-display text-sm font-semibold uppercase tracking-wide text-dim transition-colors hover:text-foreground"
      >
        All league picks
        <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </section>
  );
}
