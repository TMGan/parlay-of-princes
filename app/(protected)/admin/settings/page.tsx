import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { getWeekNumber, weekName, weekOf, formatPoints, formatDateET } from '@/lib/utils/format';

export default async function AdminStatsPage() {
  await requireAdmin();

  const currentWeek = getWeekNumber(new Date());

  const [
    totalUsers,
    totalBets,
    totalPending,
    totalLeagues,
    totalMessages,
    topUser,
    sportBreakdown,
    weeklyActivity,
    recentSignups,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.bet.count(),
    prisma.bet.count({ where: { status: 'PENDING' } }),
    prisma.league.count(),
    prisma.message.count(),
    prisma.user.findFirst({
      orderBy: { totalPoints: 'desc' },
      select: { username: true, totalPoints: true, betsWon: true, betsLost: true },
    }),
    // Top 5 sports by bet volume
    prisma.bet.groupBy({
      by: ['sport'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    }),
    // Bets per week for the last 8 weeks
    prisma.bet.groupBy({
      by: ['weekNumber'],
      where: { weekNumber: { gte: Math.max(1, currentWeek - 7), lte: currentWeek } },
      _count: { id: true },
      orderBy: { weekNumber: 'asc' },
    }),
    // Last 5 signups
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { username: true, createdAt: true, totalPoints: true },
    }),
  ]);

  const totalResolved = await prisma.bet.count({ where: { status: { in: ['WON', 'LOST'] } } });
  const totalWon = await prisma.bet.count({ where: { status: 'WON' } });
  const siteWinRate = totalResolved > 0 ? Math.round((totalWon / totalResolved) * 100) : 0;

  const figures = [
    { label: 'Players', value: totalUsers.toLocaleString() },
    { label: 'Leagues', value: totalLeagues.toLocaleString() },
    { label: 'Picks', value: totalBets.toLocaleString() },
    { label: 'Open', value: totalPending.toLocaleString() },
    { label: 'Hit rate', value: `${siteWinRate}%` },
    { label: 'Chat messages', value: totalMessages.toLocaleString() },
  ];
  const weeklyMax = Math.max(1, ...weeklyActivity.map((r) => r._count.id));

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header>
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">{weekName(currentWeek)} · all leagues</p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Site stats</h1>
      </header>

      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-3">
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={`py-4 pr-3 ${i % 2 === 1 ? 'border-l border-line pl-4' : ''} sm:border-l-0 sm:pl-0 ${
              i % 3 !== 0 ? 'sm:border-l sm:pl-4' : ''
            } ${i >= 2 ? 'max-sm:border-t max-sm:border-line' : ''} ${i >= 3 ? 'sm:border-t sm:border-line' : ''}`}
          >
            <dt className="text-xs text-faint">{f.label}</dt>
            <dd className="mt-2 font-display text-[36px] font-bold leading-none tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-2">
        <section aria-labelledby="by-week">
          <h2 id="by-week" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
            Picks per week
          </h2>
          {weeklyActivity.length === 0 ? (
            <p className="text-sm text-faint">No picks yet</p>
          ) : (
            <div className="flex h-36 items-end gap-2">
              {weeklyActivity.map((row) => {
                const current = row.weekNumber === currentWeek;
                return (
                  <div key={row.weekNumber} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="font-mono text-[11px] tabular-nums text-dim">{row._count.id}</span>
                    <span
                      className={`w-full rounded-t-[3px] ${current ? 'bg-brass' : 'bg-soft/30'}`}
                      style={{ height: `${(row._count.id / weeklyMax) * 100}%` }}
                    />
                    <span className="font-mono text-[11px] text-faint">{weekOf(row.weekNumber).week}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="by-sport">
          <h2 id="by-sport" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
            Most picked sports
          </h2>
          {sportBreakdown.length === 0 ? (
            <p className="text-sm text-faint">No picks yet</p>
          ) : (
            <ul className="space-y-2.5">
              {sportBreakdown.map((row) => {
                const pct = Math.round((row._count.id / totalBets) * 100);
                return (
                  <li key={row.sport} className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                    <span className="truncate">{row.sport}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full bg-soft/50" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="text-right font-mono text-xs tabular-nums text-dim">
                      {row._count.id} <span className="text-faint">{pct}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="top-player">
          <h2 id="top-player" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
            Top player
          </h2>
          {topUser ? (
            <div className="flex items-baseline justify-between gap-4 border-y border-line py-3">
              <span className="truncate text-[15px] font-medium">{topUser.username}</span>
              <span className="font-mono text-sm tabular-nums">
                {formatPoints(topUser.totalPoints)}{' '}
                <span className="text-xs text-faint">
                  {topUser.betsWon}-{topUser.betsLost}
                </span>
              </span>
            </div>
          ) : (
            <p className="text-sm text-faint">No players yet</p>
          )}
        </section>

        <section aria-labelledby="signups">
          <h2 id="signups" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
            Newest players
          </h2>
          {recentSignups.length === 0 ? (
            <p className="text-sm text-faint">No players yet</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {recentSignups.map((u) => (
                <li key={u.username} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                  <span className="truncate">{u.username}</span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-dim">
                    {formatPoints(u.totalPoints)}{' '}
                    <span className="text-faint">{formatDateET(u.createdAt, { month: 'short', day: 'numeric' })}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
