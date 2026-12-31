import { cn } from '@/lib/utils/cn';
import type { LiveView } from '@/lib/live/types';

/** How far along a live pick is: a line of words, and a bar when it counts up to a number. */
export function LiveProgress({ view, paper }: { view: LiveView; paper?: boolean }) {
  const { text, bar, ahead, sure } = view;
  if (!text) return null;
  const good = sure === 'hit' || (ahead && sure !== 'miss');
  return (
    <div className="mt-1.5">
      <p
        className={cn(
          'font-display text-base font-semibold leading-tight tabular-nums',
          good ? (paper ? 'text-ink-win' : 'text-win') : sure === 'miss' ? (paper ? 'text-ink-loss' : 'text-loss') : paper ? 'text-ink' : 'text-foreground'
        )}
      >
        {text}
      </p>
      {bar && (
        <div className={cn('mt-1.5 h-2 overflow-hidden rounded-full', paper ? 'bg-paper-line' : 'bg-raised-strong')} aria-hidden="true">
          <div
            className={cn('h-full rounded-full transition-[width] duration-500', good ? (paper ? 'bg-ink-win' : 'bg-win') : paper ? 'bg-ink-brass' : 'bg-brass')}
            style={{ width: `${Math.min(100, (bar.value / bar.target) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

/** One or two words for a started pick that isn't settled yet. */
export function liveLabel(view: LiveView | null): string {
  if (!view) return 'Live';
  if (view.phase === 'over') return 'Settling';
  if (view.phase === 'before') return 'Not started';
  if (view.sure) return view.sure === 'hit' ? 'Hit' : 'Can’t hit';
  return 'Live';
}
