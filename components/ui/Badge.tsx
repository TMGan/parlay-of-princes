import { Star } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { PadlockMark } from './PadlockMark';

/*
 * One badge component for every small label in the app (sport, status,
 * King Lock, bonus). Broadcast caps. Results are solid green or red so
 * they read at a glance; the King Lock carries the brass accent.
 */

const TONES = {
  brass: 'bg-brass/10 text-brass border-brass/25',
  win: 'bg-win text-black border-win',
  loss: 'bg-loss text-white border-loss',
  neutral: 'bg-raised text-dim border-line',
} as const;

export type BadgeTone = keyof typeof TONES;

interface BadgeProps {
  tone?: BadgeTone | undefined;
  title?: string | undefined;
  className?: string | undefined;
  children: React.ReactNode;
}

export function Badge({ tone = 'neutral', title, className, children }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md border px-2 font-display text-[13px] font-bold uppercase tracking-wide whitespace-nowrap',
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS: Record<string, { tone: BadgeTone; label: string }> = {
  WON: { tone: 'win', label: 'Won' },
  LOST: { tone: 'loss', label: 'Lost' },
  VOIDED: { tone: 'neutral', label: 'Void' },
  PENDING: { tone: 'neutral', label: 'Pending' },
};

export function StatusBadge({ status, className }: { status: string; className?: string | undefined }) {
  const s = STATUS[status] ?? { tone: 'neutral' as const, label: status };
  return (
    <Badge tone={s.tone} className={className}>
      {s.label}
    </Badge>
  );
}

export function SportBadge({ sport }: { sport: string }) {
  return <Badge>{sport}</Badge>;
}

/** compact: just the padlock, for dense lists. */
export function KingLockBadge({ compact = false }: { compact?: boolean | undefined }) {
  return (
    <Badge tone="brass" title="King Lock: 2x points">
      <PadlockMark size={12} title="King Lock" />
      {!compact && 'King Lock'}
    </Badge>
  );
}

/** compact: just the star, for dense lists. */
export function BonusBadge({ name, compact = false }: { name?: string | null | undefined; compact?: boolean | undefined }) {
  const label = name || 'Bonus pick';
  return (
    <Badge title={`Bonus pick: ${label}`}>
      <Star size={12} strokeWidth={1.5} aria-hidden="true" />
      {!compact && label}
    </Badge>
  );
}
