import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAuth } from '@/lib/auth/session';
import { getUserLeagues } from '@/lib/db/queries';
import { getLeagueLeaderboard } from '@/lib/db/league-queries';
import { prisma } from '@/lib/db/client';
import { getWeekNumber } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { StandingsTable, type StandingsRow } from '@/components/leagues/StandingsTable';

const FORM_WEEKS = 6;

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ leagueId?: string }>;
}) {
  const user = await requireAuth();
  const userLeagues = await getUserLeagues(user.id);

  if (userLeagues.length === 0) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <h1 className="text-2xl font-medium tracking-tight">Standings</h1>
        <p className="mt-2 text-sm text-dim">Join a league to see where you stand</p>
        <Link href="/leagues/join" className="btn-primary mt-6">
          Find a league
        </Link>
      </div>
    );
  }

  const { leagueId: param } = await searchParams;
  const membership = (param ? userLeagues.find((m) => m.league.id === param) : null) ?? userLeagues[0]!;
  const league = membership.league;

  // Last FORM_WEEKS finished weeks, oldest first
  const currentWeek = getWeekNumber(new Date());
  const formWeeks = Array.from({ length: FORM_WEEKS }, (_, i) => currentWeek - FORM_WEEKS + i).filter((w) => w >= 1);

  const [standings, weekly] = await Promise.all([
    getLeagueLeaderboard(league.id),
    prisma.bet.groupBy({
      by: ['userId', 'weekNumber'],
      where: { leagueId: league.id, weekNumber: { in: formWeeks }, status: 'WON' },
      _sum: { pointsAwarded: true },
    }),
  ]);

  const weekPoints = new Map(weekly.map((w) => [`${w.userId}:${w.weekNumber}`, w._sum.pointsAwarded ?? 0]));
  const rows: StandingsRow[] = standings.map((s) => ({
    userId: s.userId,
    username: s.username,
    points: s.totalPoints,
    won: s.betsWon,
    lost: s.betsLost,
    biggestOdds: s.biggestOdds,
    form: formWeeks.map((w) => weekPoints.get(`${s.userId}:${w}`) ?? 0),
  }));

  return (
    <div>
      <header className="mb-6 flex items-end justify-between gap-4 md:mb-8">
        <div className="min-w-0">
          <p className="font-mono text-xs text-faint">
            {league.name} · {rows.length} players
          </p>
          <h1 className="mt-2 text-2xl font-medium tracking-tight">Standings</h1>
        </div>
        <Link
          href={`/leagues/${league.id}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 text-xs text-dim transition-colors hover:text-foreground"
        >
          League page
          <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </header>

      {userLeagues.length > 1 && (
        <nav aria-label="League" className="-mt-2 mb-6 flex gap-1 overflow-x-auto">
          {userLeagues.map((m) => {
            const active = m.league.id === league.id;
            return (
              <Link
                key={m.league.id}
                href={`/leaderboard?leagueId=${m.league.id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'h-8 shrink-0 rounded-lg px-3 text-sm leading-8 transition-colors',
                  active
                    ? 'bg-raised text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
                    : 'text-dim hover:text-foreground'
                )}
              >
                {m.league.name}
              </Link>
            );
          })}
        </nav>
      )}

      <StandingsTable rows={rows} meId={user.id} formWeeks={formWeeks} />
    </div>
  );
}
