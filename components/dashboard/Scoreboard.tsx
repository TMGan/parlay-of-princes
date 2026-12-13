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
 * The top of the home screen, read like a scoreboard: a few big figures with
 * one-word labels, divided by hairlines. No sentences.
 */
export function Scoreboard({ caption, figures }: { caption: string; figures: ScoreFigure[] }) {
  return (
    <header className="mb-6 md:mb-8">
      <p className="font-mono text-xs text-faint">{caption}</p>
      <dl
        className={cn(
          'mt-4 grid border-y border-line',
          figures.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
        )}
      >
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={cn(
              'py-4 pr-3',
              i > 0 && 'border-l border-line pl-4',
              figures.length === 4 && i === 2 && 'max-sm:border-l-0 max-sm:pl-0',
              figures.length === 4 && i >= 2 && 'max-sm:border-t max-sm:border-line'
            )}
          >
            <dt className="text-xs text-faint">{f.label}</dt>
            <dd
              className={cn(
                'mt-2 font-mono font-medium leading-none tracking-tight tabular-nums',
                i === 0 ? 'text-[40px] sm:text-5xl' : 'text-2xl sm:text-[28px]',
                f.accent ? 'text-brass' : 'text-foreground'
              )}
            >
              {f.value}
              {f.suffix && <span className="ml-0.5 text-[0.45em] font-normal text-faint">{f.suffix}</span>}
            </dd>
            {f.note && <dd className="mt-2 text-xs text-dim">{f.note}</dd>}
          </div>
        ))}
      </dl>
    </header>
  );
}
