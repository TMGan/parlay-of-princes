import { cn } from '@/lib/utils/cn';

/*
 * One badge component for every small label in the app (sport, status,
 * King Lock, bonus). Colors come from the theme tokens in globals.css.
 */

const TONES = {
  primary: 'bg-primary/10 text-primary border-primary/20',
  secondary: 'bg-secondary/10 text-secondary border-secondary/20',
  bonus: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  win: 'bg-win/10 text-win border-win/20',
  loss: 'bg-loss/10 text-loss border-loss/20',
  pending: 'bg-pending/10 text-pending border-pending/20',
  neutral: 'bg-faint/10 text-dim border-line',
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
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, BadgeTone> = {
  WON: 'win',
  LOST: 'loss',
  VOIDED: 'neutral',
  PENDING: 'pending',
};

export function StatusBadge({ status, className }: { status: string; className?: string | undefined }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? 'pending'} className={className}>
      {status}
    </Badge>
  );
}

export function SportBadge({ sport }: { sport: string }) {
  return <Badge tone="secondary">{sport}</Badge>;
}

/** compact: just the crown, for dense lists. */
export function KingLockBadge({ compact = false }: { compact?: boolean }) {
  return (
    <Badge tone="primary" title="King Lock (2x points)">
      👑{!compact && ' King Lock'}
    </Badge>
  );
}

/** compact: just the star, for dense lists. */
export function BonusBadge({ name, compact = false }: { name?: string | null | undefined; compact?: boolean | undefined }) {
  const label = name || 'Bonus';
  return (
    <Badge tone="bonus" title={`Bonus Pick: ${label}`}>
      ⭐{!compact && ` ${label}`}
    </Badge>
  );
}
