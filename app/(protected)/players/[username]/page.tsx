import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAuth } from '@/lib/auth/session';
import { getPublicProfile } from '@/lib/db/queries';
import { Avatar } from '@/components/ui/Avatar';
import { BetRow } from '@/components/betting/BetRow';
import { Scoreboard } from '@/components/dashboard/Scoreboard';
import { ResultStrip, SportSplit } from '@/components/players/ResultStrip';
import { calculateBadges, getCurrentStreak } from '@/lib/utils/badges';
import { formatPoints, formatDateET, formatOdds } from '@/lib/utils/format';

export default async function PlayerProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const viewer = await requireAuth();
  const { username } = await params;

  // Your own page lives at /profile
  if (viewer.username === username) redirect('/profile');

  const profile = await getPublicProfile(username);
  if (!profile) notFound();

  const resolvedBets = profile.bets.filter((b) => b.status === 'WON' || b.status === 'LOST');
  const total = profile.betsWon + profile.betsLost;
  const winRate = total > 0 ? Math.round((profile.betsWon / total) * 100) : 0;
  const streak = getCurrentStreak(resolvedBets);
  const badges = calculateBadges(profile.bets, profile.totalPoints, profile.betsWon, profile.betsLost);
  const bestHit = resolvedBets.filter((b) => b.status === 'WON').reduce((m, b) => Math.max(m, b.oddsLocked), 0);

  const bestLeaguePoints = profile.leagueMemberships.reduce((max, m) => Math.max(max, m.leaguePoints), 0);
  const leagues = profile.leagueMemberships;

  const sportBreakdown: Record<string, { won: number; lost: number }> = {};
  for (const bet of resolvedBets) {
    const entry = (sportBreakdown[bet.sport] ??= { won: 0, lost: 0 });
    if (bet.status === 'WON') entry.won++;
    else entry.lost++;
  }
  const topSports = Object.entries(sportBreakdown)
    .sort((a, b) => b[1].won + b[1].lost - (a[1].won + a[1].lost))
    .slice(0, 5);

  const memberSince = formatDateET(profile.createdAt, { month: 'short', year: 'numeric' });

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <div className="flex items-center gap-4">
        <Avatar username={profile.username} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-[32px] font-bold uppercase leading-none tracking-wide">{profile.username}</h1>
          <p className="mt-0.5 font-mono text-xs text-faint">
            Since {memberSince}
            {profile.role === 'ADMIN' && ' · admin'}
            {streak.type && streak.count >= 2 && ` · ${streak.count} ${streak.type === 'W' ? 'hits' : 'misses'} in a row`}
          </p>
        </div>
      </div>

      <div className="-mb-4">
        <Scoreboard
          caption={`${total} settled picks`}
          figures={[
            { label: 'Points', value: formatPoints(bestLeaguePoints), note: leagues.length > 1 ? 'best league' : undefined },
            { label: 'Record', value: `${profile.betsWon}-${profile.betsLost}` },
            { label: 'Hit rate', value: `${winRate}`, suffix: '%' },
            { label: 'Best hit', value: bestHit > 0 ? formatOdds(bestHit) : '-', accent: bestHit > 0 },
          ]}
        />
      </div>

      <section aria-labelledby="recent-form">
        <h2 id="recent-form" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          Last {Math.min(resolvedBets.length, 30)} picks
        </h2>
        <ResultStrip bets={resolvedBets.slice(0, 30)} />
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-2">
        <section aria-labelledby="by-sport">
          <h2 id="by-sport" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
            By sport
          </h2>
          <SportSplit rows={topSports} />
        </section>

        <section aria-labelledby="leagues" className="space-y-6">
          <div>
            <h2 id="leagues" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
              Leagues
            </h2>
            {leagues.length === 0 ? (
              <p className="text-sm text-faint">Not in a league</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {leagues.map((m) => (
                  <li key={m.leagueId} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={`/leagues/${m.leagueId}`} className="truncate text-sm hover:underline">
                      {m.league.name}
                    </Link>
                    <span className="font-mono text-xs tabular-nums text-dim">{formatPoints(m.leaguePoints)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {badges.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm text-dim">Earned</h3>
              <ul className="flex flex-wrap gap-1.5">
                {badges.map((badge) => (
                  <li
                    key={badge.label}
                    title={badge.description}
                    className="rounded-md border border-line px-2 py-1 text-xs text-soft"
                  >
                    {badge.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="recent-bets">
        <h2 id="recent-bets" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          Recent picks
        </h2>
        {resolvedBets.length === 0 ? (
          <p className="text-sm text-faint">No settled picks yet</p>
        ) : (
          <div className="space-y-2">
            {resolvedBets.slice(0, 10).map((bet) => (
              <BetRow key={bet.id} bet={bet} compact />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
