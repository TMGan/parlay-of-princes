import Link from 'next/link';
import { Star } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { formatDateTimeET, formatOdds, formatPoints } from '@/lib/utils/format';
import { REGULAR_PICKS_PER_WEEK, pickValue } from '@/lib/dashboard/week';
import { cn } from '@/lib/utils/cn';

export interface SlipBet {
  id: string;
  sport: string;
  description: string;
  oddsLocked: number;
  isKingLock: boolean;
  isBonusBet: boolean;
  bonusBetName?: string | null | undefined;
  status: string;
  pointsAwarded: number | null;
  gameStartTime: Date | string;
}

/** The perforated tear line, with half-circle notches cut into both edges. */
function Perforation() {
  return (
    <div className="relative mx-3.5 border-t-[1.5px] border-dashed border-paper-perf" aria-hidden="true">
      <span className="absolute -left-[22px] -top-2 h-4 w-4 rounded-full bg-background" />
      <span className="absolute -right-[22px] -top-2 h-4 w-4 rounded-full bg-background" />
    </div>
  );
}

function Stamp({ status }: { status: string }) {
  const s =
    status === 'WON'
      ? { label: 'Won', cls: 'text-ink-win border-ink-win' }
      : status === 'LOST'
        ? { label: 'Lost', cls: 'text-ink-loss border-ink-loss' }
        : { label: 'Void', cls: 'text-ink-muted border-ink-muted' };
  return (
    <span className={cn('inline-block -rotate-6 rounded border-[1.5px] px-1.5 text-[11px] font-semibold', s.cls)}>
      {s.label}
    </span>
  );
}

function SlipLine({ bet, now, actions }: { bet: SlipBet; now: Date; actions?: React.ReactNode }) {
  const started = new Date(bet.gameStartTime) <= now;
  return (
    <li className={cn('grid items-center gap-3 border-t border-paper-line px-3.5 py-2.5 first:border-t-0', actions ? 'grid-cols-[1fr_auto_auto]' : 'grid-cols-[1fr_auto]')}>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-mono text-[10px] text-ink-muted">
          {bet.sport}
          {bet.isKingLock && (
            <span className="inline-flex items-center gap-1 text-ink-brass">
              · <PadlockMark size={11} /> King Lock 2x
            </span>
          )}
          {bet.isBonusBet && (
            <span className="inline-flex items-center gap-1">
              · <Star size={10} strokeWidth={1.5} aria-hidden="true" /> {bet.bonusBetName || 'Bonus pick'}
            </span>
          )}
        </p>
        <p className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug">{bet.description}</p>
      </div>
      <div className="flex flex-col items-end gap-1 text-right">
        <span className="font-mono text-[13px] tabular-nums">{formatOdds(bet.oddsLocked)}</span>
        {bet.status === 'PENDING' ? (
          <span className="font-mono text-[10px] text-ink-muted">
            {started ? 'In play' : formatDateTimeET(bet.gameStartTime)}
          </span>
        ) : (
          <span className="flex items-center gap-2">
            {bet.status === 'WON' && (bet.pointsAwarded ?? 0) > 0 && (
              <span className="font-mono text-[10px] tabular-nums text-ink-win">+{formatPoints(bet.pointsAwarded ?? 0)}</span>
            )}
            <Stamp status={bet.status} />
          </span>
        )}
      </div>
      {actions && <div className="-mr-1.5 flex items-center">{actions}</div>}
    </li>
  );
}

function EmptySlot({ label, king, href }: { label: string; king?: boolean; href: string }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-paper-line px-3.5 py-2.5 first:border-t-0">
      <span className={cn('flex items-center gap-1.5 text-[13px]', king ? 'text-ink-brass' : 'text-ink-muted')}>
        {king && <PadlockMark size={12} />}
        {label}
      </span>
      <Link
        href={href}
        className="rounded-md border border-paper-perf px-2.5 py-1 text-xs text-ink transition-colors hover:bg-paper-line"
      >
        Add
      </Link>
    </li>
  );
}

/**
 * This week's picks as a printed ticket. Empty slots stay on the slip so it is
 * obvious what is still missing; settled picks get a stamp.
 */
export function BetSlip({
  bets,
  weekNumber,
  ticketCode,
  now = new Date(),
  addHref = '/odds',
  renderActions,
}: {
  bets: SlipBet[];
  weekNumber: number;
  ticketCode: string;
  now?: Date | undefined;
  /** Where the Add button on an empty slot goes. */
  addHref?: string | undefined;
  /** Edit or delete buttons for a line. Only usable from a client component. */
  renderActions?: ((bet: SlipBet) => React.ReactNode) | undefined;
}) {
  const kingLock = bets.find((b) => b.isKingLock && !b.isBonusBet);
  const regular = bets.filter((b) => !b.isKingLock && !b.isBonusBet);
  const bonus = bets.filter((b) => b.isBonusBet);
  const emptyRegular = Math.max(0, REGULAR_PICKS_PER_WEEK - regular.length);

  const won = bets.reduce((sum, b) => sum + (b.status === 'WON' ? (b.pointsAwarded ?? 0) : 0), 0);
  const pending = bets.filter((b) => b.status === 'PENDING');
  const ifAllHit = won + pending.reduce((sum, b) => sum + pickValue(b.oddsLocked, b.isKingLock), 0);
  const slotsOpen = emptyRegular > 0 || !kingLock;

  let footLabel = 'Week total';
  let footValue = `+${formatPoints(won)}`;
  if (bets.length === 0) {
    footLabel = 'No picks yet';
    footValue = '';
  } else if (pending.length > 0 && won > 0) {
    footLabel = 'Won so far';
    footValue = `+${formatPoints(won)} · ${pending.length} pending`;
  } else if (pending.length > 0) {
    footLabel = 'If all hit';
    footValue = `+${formatPoints(ifAllHit)}`;
  } else if (slotsOpen) {
    footLabel = 'So far';
  }

  return (
    <section aria-label={`Week ${weekNumber} bet slip`} className="rounded-xl bg-paper text-ink">
      <div className="flex justify-between px-3.5 pb-2 pt-2.5 font-mono text-[11px] text-ink-muted">
        <span>Parlay of Princes · Wk {weekNumber}</span>
        <span>No. {ticketCode}</span>
      </div>
      <Perforation />
      <ul>
        {[...regular, ...(kingLock ? [kingLock] : []), ...bonus].map((b) => (
          <SlipLine key={b.id} bet={b} now={now} actions={renderActions?.(b)} />
        ))}
        {Array.from({ length: emptyRegular }, (_, i) => (
          <EmptySlot key={`empty-${i}`} label={`Pick ${regular.length + i + 1}`} href={addHref} />
        ))}
        {!kingLock && <EmptySlot label="King Lock · 2x points" king href={addHref} />}
      </ul>
      <Perforation />
      <div className="flex justify-between px-3.5 py-2.5 font-mono text-xs tabular-nums">
        <span>{footLabel}</span>
        <span>{footValue}</span>
      </div>
    </section>
  );
}
