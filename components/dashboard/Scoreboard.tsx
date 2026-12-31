import { cn } from '@/lib/utils/cn';

export interface ScoreFigure {
  label: string;
  value: string;
  /** Smaller text set right after the value, e.g. "th" or "/10". */
  suffix?: string | undefined;
  /** One short line under the figure. */
  note?: string | undefined;
  accent?: boolean | undefined;
}

/**
 * The top of the home screen, styled like a TV score bug: a brass tag, a
 * caption in condensed caps, then a few big figures on a raised band.
 */
export function Scoreboard({
  caption,
  tag,
  figures,
}: {
  caption: string;
  /** Short brass block before the caption, e.g. "Wk 50". */
  tag?: string | undefined;
  figures: ScoreFigure[];
}) {
  return (
    <header className="mb-6 md:mb-8">
      <div className="flex items-stretch overflow-hidden rounded-t-lg font-display text-sm font-semibold uppercase tracking-wide">
        {tag && <span className="bg-brass px-2.5 py-1 font-bold text-black">{tag}</span>}
        <span className="min-w-0 flex-1 truncate bg-raised-strong px-3 py-1 text-foreground">{caption}</span>
      </div>
      <dl
        className={cn(
          'grid rounded-b-lg border-x border-b border-line bg-muted',
          figures.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : figures.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
        )}
      >
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={cn(
              'px-4 py-4',
              i > 0 && 'border-l border-line',
              figures.length === 4 && i === 2 && 'max-sm:border-l-0',
              figures.length === 4 && i >= 2 && 'max-sm:border-t max-sm:border-line'
            )}
          >
            <dt className="font-display text-xs font-semibold uppercase tracking-wider text-dim">{f.label}</dt>
            <dd
              className={cn(
                'mt-1.5 font-display font-bold leading-none tabular-nums',
                i === 0 ? 'text-[56px] sm:text-[64px]' : 'text-[36px] sm:text-[44px]',
                f.accent ? 'text-brass' : 'text-foreground'
              )}
            >
              {f.value}
              {f.suffix && <span className="ml-0.5 text-[0.4em] font-semibold uppercase text-dim">{f.suffix}</span>}
            </dd>
            {f.note && (
              <dd className="mt-1.5 font-display text-sm font-medium uppercase tracking-wide text-dim">{f.note}</dd>
            )}
          </div>
        ))}
      </dl>
    </header>
  );
}
