import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/session';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { prisma } from '@/lib/db/client';
import { getStandingsRows } from '@/lib/leagues/standings';
import { LeagueOddsCap } from '@/components/leagues/LeagueOddsCap';
import { StandingsTable } from '@/components/leagues/StandingsTable';
import { LeagueWeeklyPicks } from '@/components/leagues/LeagueWeeklyPicks';
import { formatPoints, getWeekNumber, seasonAt, weekName } from '@/lib/utils/format';
import { Avatar } from '@/components/ui/Avatar';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default async function AdminLeagueDetailPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const admin = await requireAdmin();
  if (!isSuperAdmin(admin.email)) redirect('/admin');

  const { leagueId } = await params;
  const currentWeek = getWeekNumber(new Date());

  const [league, standings] = await Promise.all([
    prisma.league.findUnique({
      where: { id: leagueId },
      include: {
        creator: { select: { id: true, username: true, email: true } },
        members: {
          where: { status: 'ACTIVE' },
          include: {
            user: {
              select: {
                id: true,
                username: true,
                email: true,
                totalPoints: true,
                betsWon: true,
                betsLost: true,
              },
            },
          },
        },
      },
    }),
    getStandingsRows(leagueId),
  ]);

  if (!league) notFound();

  // Members in standings order, with this season's numbers
  const rank = new Map(standings.rows.map((r, i) => [r.userId, i]));
  const members = [...league.members].sort((a, b) => (rank.get(a.userId) ?? 0) - (rank.get(b.userId) ?? 0));

  // Get all members' bets for the current week
  const memberIds = league.members.map((m) => m.userId);
  const weeklyBets = await prisma.bet.findMany({
    where: { userId: { in: memberIds }, weekNumber: currentWeek },
    include: { user: { select: { id: true, username: true } }, slip: { select: { betId: true } } },
    orderBy: [{ user: { username: 'asc' } }, { createdAt: 'asc' }],
  });


  return (
    <div className="space-y-10">
      <div>
        <Link href="/admin/leagues" className="inline-flex items-center gap-1 text-xs text-dim transition-colors hover:text-foreground">
          <ArrowLeft size={14} strokeWidth={1.5} /> All leagues
        </Link>
        <header className="mt-4">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">
            {league.isPublic ? 'Public' : 'Private'} · {league.members.length} of {league.maxMembers} seats · run by{' '}
            {league.creator.username} · code {league.joinCode}
          </p>
          <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">{league.name}</h1>
          {league.description && <p className="mt-1.5 text-sm text-dim">{league.description}</p>}
        </header>
      </div>

      <LeagueOddsCap leagueId={league.id} maxOdds={league.maxOdds} />

      <section aria-labelledby="admin-week-picks">
        <h2 id="admin-week-picks" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          {weekName(currentWeek)} picks
        </h2>
        <LeagueWeeklyPicks bets={weeklyBets} currentUserId={admin.id} canSeeSlips />
      </section>

      <section aria-labelledby="admin-standings">
        <h2 id="admin-standings" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          {seasonAt()} standings
        </h2>
        <StandingsTable rows={standings.rows} meId={admin.id} formWeeks={standings.formWeeks} />
      </section>

      {/* All members */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold uppercase tracking-wider text-foreground">Members <span className="font-mono text-xs text-faint">{league.members.length}</span></h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-faint">
                <th className="pb-2 pr-4 font-normal">Player</th>
                <th className="pb-2 pr-4 font-normal">Email</th>
                <th className="pb-2 pr-4 font-normal text-right">{seasonAt()} points</th>
                <th className="pb-2 pr-4 font-normal text-right">All-time points</th>
                <th className="pb-2 text-center font-normal">W / L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {members.map((m) => (
                <tr key={m.userId} className="hover:bg-background-light transition-colors">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <Avatar username={m.user.username} size="sm" />
                      <Link href={`/players/${m.user.username}`} className="hover:underline">
                        {m.user.username}
                      </Link>
                      {m.role === 'ADMIN' && (
                        <span className="font-mono text-xs text-faint">admin</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-dim">{m.user.email}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {formatPoints(standings.rows[rank.get(m.userId)!]?.points ?? 0)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-dim">
                    {formatPoints(m.user.totalPoints)}
                  </td>
                  <td className="py-3 text-center font-mono tabular-nums text-dim">
                    {standings.rows[rank.get(m.userId)!]?.won ?? 0}-{standings.rows[rank.get(m.userId)!]?.lost ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
