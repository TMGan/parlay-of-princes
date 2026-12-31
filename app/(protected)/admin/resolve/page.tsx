import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { BetResolutionForm } from '@/components/admin/BetResolutionForm';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';
import { BulkResolvePanel } from '@/components/admin/BulkResolvePanel';
import { WeekSelector } from '@/components/admin/WeekSelector';
import { ResolveUserFilter } from '@/components/admin/ResolveUserFilter';
import { formatOdds, getWeekNumber, formatDateTimeET, weekName, weekOf } from '@/lib/utils/format';
import { KingLockBadge, BonusBadge } from '@/components/ui/Badge';

export default async function AdminResolvePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; user?: string }>;
}) {
  await requireAdmin();

  const { week, user } = await searchParams;
  const currentWeek = getWeekNumber(new Date());
  const selectedWeek = week ? Math.max(1, Number(week) || currentWeek) : currentWeek;
  const selectedUser = user ?? '';

  const pendingBets = await prisma.bet.findMany({
    where: {
      status: 'PENDING',
      weekNumber: selectedWeek,
      ...(selectedUser
        ? { user: { username: selectedUser } }
        : {}),
    },
    include: { user: { select: { username: true } }, slip: { select: { betId: true } } },
    orderBy: { gameStartTime: 'asc' },
  });

  // Get all usernames that have pending bets this week (for autocomplete hints)
  const usersWithPending = await prisma.bet.findMany({
    where: { status: 'PENDING', weekNumber: selectedWeek },
    select: { user: { select: { username: true } } },
    distinct: ['userId'],
    orderBy: { user: { username: 'asc' } },
  });
  const usernames = usersWithPending.map((b) => b.user.username);

  const weekOptions = Array.from({ length: currentWeek }, (_, i) => currentWeek - i);

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
            Resolve picks
          </h1>
          <p className="mt-1.5 text-sm text-dim">
            {weekName(selectedWeek)}
            {selectedUser && <> · <span className="text-foreground">{selectedUser}</span></>}
            {' '}· {pendingBets.length} open
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <ResolveUserFilter usernames={usernames} selectedUser={selectedUser} selectedWeek={selectedWeek} />
          <WeekSelector currentWeek={currentWeek} selectedWeek={selectedWeek} weekOptions={weekOptions} />
        </div>
      </div>

      {pendingBets.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line-strong px-5 py-6">
          <p className="font-medium">Nothing to settle</p>
          <p className="mt-0.5 text-sm text-dim">
            {selectedUser
              ? `No open picks for ${selectedUser} in week ${selectedWeek}`
              : `No open picks in week ${selectedWeek}`}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <BulkResolvePanel bets={pendingBets} />

          <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
            {pendingBets.map((bet) => (
              <li key={bet.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-mono text-xs text-faint">
                        {bet.sport} · Wk {weekOf(bet.weekNumber).week}
                      </span>
                      {bet.isKingLock && (
                        <KingLockBadge />
                      )}
                      {bet.isBonusBet && (
                        <BonusBadge />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="text-[15px] font-medium">{bet.description}</h3>
                      {bet.slip && (
                        <BetSlipPreview betId={bet.id} username={bet.user.username} />
                      )}
                    </div>
                    <p className="font-mono text-xs text-dim">
                      {bet.user.username} · {formatOdds(bet.oddsLocked)} ·{' '}
                      {formatDateTimeET(bet.gameStartTime)}
                    </p>
                    {bet.gradeNote && <p className="mt-1 text-sm text-dim">Needs you: {bet.gradeNote}</p>}
                  </div>
                  <BetResolutionForm betId={bet.id} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
