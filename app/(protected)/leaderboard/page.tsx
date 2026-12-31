import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAuth } from '@/lib/auth/session';
import { getUserLeagues } from '@/lib/db/queries';
import { getStandingsRows } from '@/lib/leagues/standings';
import { getLeagueSeasons } from '@/lib/leagues/season-records';
import { getCurrentAwards } from '@/lib/leagues/season-weeks';
import { seasonAt } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { StandingsTable } from '@/components/leagues/StandingsTable';

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ leagueId?: string; season?: string }>;
}) {
  const user = await requireAuth();
  const userLeagues = await getUserLeagues(user.id);

  if (userLeagues.length === 0) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">Standings</h1>
        <p className="mt-2 text-sm text-dim">Join a league to see where you stand</p>
        <Link href="/leagues/join" className="btn-primary mt-6">
          Find a league
        </Link>
      </div>
    );
  }

  const { leagueId: param, season: seasonParam } = await searchParams;
  const membership = (param ? userLeagues.find((m) => m.league.id === param) : null) ?? userLeagues[0]!;
  const league = membership.league;

  const seasons = await getLeagueSeasons(league.id);
  const season = seasons.find((s) => String(s) === seasonParam) ?? seasonAt();
  const [{ rows, formWeeks }, awards] = await Promise.all([
    getStandingsRows(league.id, season),
    season === seasonAt() ? getCurrentAwards(league.id, season) : null,
  ]);

  return (
    <div>
      <header className="mb-6 flex items-end justify-between gap-4 md:mb-8">
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">
            {league.name} · {rows.length} players
          </p>
          <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">{season} standings</h1>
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

      {seasons.length > 1 && (
        <nav aria-label="Season" className="mb-6 flex gap-1 overflow-x-auto">
          {seasons.map((s) => (
            <Link
              key={s}
              href={`/leaderboard?leagueId=${league.id}&season=${s}`}
              aria-current={s === season ? 'page' : undefined}
              className={cn(
                'h-10 shrink-0 rounded-lg px-4 font-display text-base font-bold tabular-nums leading-10 transition-colors',
                s === season ? 'bg-raised text-foreground' : 'text-dim hover:text-foreground'
              )}
            >
              {s}
            </Link>
          ))}
        </nav>
      )}

      <StandingsTable rows={rows} meId={user.id} formWeeks={formWeeks} princeId={awards?.prince.userId} />
    </div>
  );
}
