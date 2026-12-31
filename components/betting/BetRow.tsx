import { formatDateTimeET, formatOdds, formatPoints, weekOf } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { BonusBadge, KingLockBadge, SportBadge, StatusBadge } from '@/components/ui/Badge';

export interface BetRowBet {
  id: string;
  sport: string;
  description: string;
  oddsLocked: number;
  isKingLock: boolean;
  isBonusBet: boolean;
  bonusBetName?: string | null | undefined;
  status: string;
  pointsAwarded: number | null;
  gameStartTime?: Date | string | undefined;
  weekNumber?: number | undefined;
  gradeNote?: string | null | undefined;
}

interface BetRowProps {
  bet: BetRowBet;
  /** Smaller row for long lists (history, player profiles). */
  compact?: boolean | undefined;
  /** Extra content after the odds/date line, e.g. a countdown. */
  extra?: React.ReactNode | undefined;
  /** Buttons shown at the far right, e.g. edit and delete. */
  actions?: React.ReactNode | undefined;
}

/** A single bet, laid out the same way on every screen. */
export function BetRow({ bet, compact = false, extra, actions }: BetRowProps) {
  const points = bet.pointsAwarded ?? 0;

  return (
    <div
      className={cn(
        'flex items-start justify-between gap-3 rounded-xl border border-line border-l-4 bg-muted',
        bet.status === 'WON' ? 'border-l-win' : bet.status === 'LOST' ? 'border-l-loss' : bet.isKingLock ? 'border-l-brass' : 'border-l-line-strong',
        compact ? 'p-3' : 'p-4'
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {bet.weekNumber !== undefined && (
            <span className="font-display text-sm font-bold uppercase text-dim">Wk {weekOf(bet.weekNumber).week}</span>
          )}
          <SportBadge sport={bet.sport} />
          {bet.isKingLock && <KingLockBadge compact={compact} />}
          {bet.isBonusBet && <BonusBadge name={bet.bonusBetName} compact={compact} />}
        </div>

        <p className={cn('font-semibold leading-snug', compact ? 'text-sm' : 'text-[15px]', bet.status === 'LOST' && 'text-dim')}>{bet.description}</p>

        {bet.gradeNote && bet.status !== 'PENDING' && <p className="mt-0.5 text-sm text-dim">{bet.gradeNote}</p>}

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-dim">
          <span className="font-display text-lg font-bold tabular-nums text-foreground">{formatOdds(bet.oddsLocked)}</span>
          {bet.gameStartTime && !compact && (
            <>
              <span aria-hidden="true" className="text-faint">·</span>
              <span>{formatDateTimeET(bet.gameStartTime)}</span>
            </>
          )}
          {extra}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge status={bet.status} />
        {points > 0 && (
          <span className="font-display text-lg font-bold tabular-nums text-win">+{formatPoints(points)}</span>
        )}
      </div>

      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  );
}
