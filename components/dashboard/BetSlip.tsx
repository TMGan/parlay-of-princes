import Link from 'next/link';
import { Star } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { formatDateTimeET, formatOdds, formatPoints, weekOf } from '@/lib/utils/format';
import { REGULAR_PICKS_PER_WEEK, pickValue } from '@/lib/dashboard/week';
import { cn } from '@/lib/utils/cn';
import { LiveProgress, liveLabel } from '@/components/live/LiveProgress';
import type { LiveView } from '@/lib/live/types';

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
  /** Where it stands while its game is on (saved by lib/live/refresh.ts). */
  live?: { view: unknown } | null | undefined;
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
      ? { label: 'Won', cls: 'bg-ink-win text-white' }
      : status === 'LOST'
        ? { label: 'Lost', cls: 'bg-ink-loss text-white' }
        : { label: 'Void', cls: 'bg-ink-muted text-white' };
  return (
    <span className={cn('inline-block -rotate-3 rounded-sm px-1.5 py-px font-display text-[13px] font-bold uppercase leading-tight tracking-wide', s.cls)}>
      {s.label}
    </span>
  );
}

/** Coloured edge on the left of each line, so results read at a glance. */
const EDGE: Record<string, string> = {
  WON: 'border-l-ink-win',
  LOST: 'border-l-ink-loss',
  VOIDED: 'border-l-ink-muted',
};

function SlipLine({ bet, now, actions }: { bet: SlipBet; now: Date; actions?: React.ReactNode }) {
  const started = new Date(bet.gameStartTime) <= now;
  const view = started && bet.status === 'PENDING' ? ((bet.live?.view as LiveView | null | undefined) ?? null) : null;
  return (
    <li
      className={cn(
        'grid items-center gap-3 border-l-4 border-t border-t-paper-line py-3 pl-3 pr-3.5 first:border-t-0',
        EDGE[bet.status] ?? (bet.isKingLock ? 'border-l-ink-brass' : 'border-l-transparent'),
        actions ? 'grid-cols-[1fr_auto_auto]' : 'grid-cols-[1fr_auto]'
      )}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wide text-ink-muted">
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
        <p className={cn('mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug', bet.status === 'LOST' && 'text-ink-muted')}>{bet.description}</p>
        {view?.game && (
          <p className="mt-1 font-display text-sm font-semibold tabular-nums text-ink-muted">
            {view.game.score ?? view.game.name} · {view.game.clock}
          </p>
        )}
        {view && <LiveProgress view={view} paper />}
      </div>
      <div className="flex flex-col items-end gap-1 text-right">
        <span className="font-display text-[22px] font-bold leading-none tabular-nums">{formatOdds(bet.oddsLocked)}</span>
        {bet.status === 'PENDING' ? (
          <span className={cn('font-display text-xs font-semibold uppercase tracking-wide', view?.sure === 'hit' ? 'text-ink-win' : view?.sure === 'miss' ? 'text-ink-loss' : started ? 'text-ink-brass' : 'text-ink-muted')}>
            {started ? liveLabel(view) : formatDateTimeET(bet.gameStartTime)}
          </span>
        ) : (
          <span className="flex items-center gap-2">
            {bet.status === 'WON' && (bet.pointsAwarded ?? 0) > 0 && (
              <span className="font-display text-base font-bold tabular-nums text-ink-win">+{formatPoints(bet.pointsAwarded ?? 0)}</span>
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
    <li className="flex items-center justify-between gap-3 border-l-4 border-t border-l-transparent border-t-paper-line py-3 pl-3 pr-3.5 first:border-t-0">
      <span className={cn('flex items-center gap-1.5 font-display text-base font-semibold uppercase tracking-wide', king ? 'text-ink-brass' : 'text-ink-muted')}>
        {king && <PadlockMark size={12} />}
        {label}
      </span>
      <Link
        href={href}
        className="rounded-md bg-ink px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide text-paper transition-colors hover:bg-ink/85"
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
    footLabel = `Won so far · ${pending.length} pending`;
    footValue = `+${formatPoints(won)}`;
  } else if (pending.length > 0) {
    footLabel = 'If all hit';
    footValue = `+${formatPoints(ifAllHit)}`;
  } else if (slotsOpen) {
    footLabel = 'So far';
  }

  return (
    <section aria-label={`Week ${weekOf(weekNumber).week} bet slip`} className="overflow-hidden rounded-xl bg-paper text-ink">
      <div className="flex items-center justify-between bg-ink px-3.5 py-2 text-paper">
        <span className="font-display text-sm font-bold uppercase tracking-wider">
          Parlay of Princes <span className="text-brass">· Wk {weekOf(weekNumber).week}</span>
        </span>
        <span className="font-mono text-[11px] text-paper/60">No. {ticketCode}</span>
      </div>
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
      <div className="flex items-baseline justify-between px-3.5 pb-3 pt-2.5">
        <span className="font-display text-sm font-semibold uppercase tracking-wide text-ink-muted">{footLabel}</span>
        <span className="font-display text-2xl font-bold tabular-nums">{footValue}</span>
      </div>
    </section>
  );
}
