import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { getLeagueWithMembers, isLeagueMember, isLeagueAdmin } from "@/lib/db/queries";
import { getLeagueActivity, getLeagueMemberBetsForWeek } from "@/lib/db/league-queries";
import { getWeekNumber, formatWeekRange, seasonAt, weekName } from "@/lib/utils/format";
import { getStandingsRows } from "@/lib/leagues/standings";
import { LeagueActivityFeed } from "@/components/leagues/LeagueActivityFeed";
import { LeagueOverview } from "@/components/leagues/LeagueOverview";
import { StandingsTable } from "@/components/leagues/StandingsTable";
import { LeagueWeeklyPicks } from "@/components/leagues/LeagueWeeklyPicks";
import { MatchupLine, matchupStatus } from "@/components/leagues/MatchupCard";
import { WeekAwards } from "@/components/leagues/WeekAwards";
import { getCurrentAwards, getSeasonWeeks } from "@/lib/leagues/season-weeks";
import { LeagueOddsCap } from "@/components/leagues/LeagueOddsCap";
import { LeagueAdminPanel } from "@/components/leagues/LeagueAdminPanel";

export default async function LeaguePage({ params }: { params: Promise<{ leagueId: string }> }) {
  const user = await requireAuth();
  const { leagueId } = await params;

  const isMember = await isLeagueMember(leagueId, user.id);
  if (!isMember) {
    redirect("/leagues/join");
  }

  const now = new Date();
  const currentWeek = getWeekNumber(now);
  const weekRange = formatWeekRange(currentWeek);

  const [league, standings, userIsAdmin, activities, weeklyPicks, { matchups }, awards] = await Promise.all([
    getLeagueWithMembers(leagueId),
    getStandingsRows(leagueId),
    isLeagueAdmin(leagueId, user.id),
    getLeagueActivity(leagueId).catch(() => []),
    getLeagueMemberBetsForWeek(leagueId, currentWeek).catch(() => []),
    getSeasonWeeks(leagueId, seasonAt(now)),
    getCurrentAwards(leagueId, seasonAt(now)),
  ]);
  const weekMatchups = matchups.filter((m) => m.week === currentWeek);

  if (!league) {
    redirect("/dashboard");
  }

  const canManage = userIsAdmin || user.role === "ADMIN";

  return (
    <div className="space-y-10">
      <LeagueOverview league={league} currentUserId={user.id} />
      {userIsAdmin && <LeagueAdminPanel leagueId={leagueId} />}
      {canManage && <LeagueOddsCap leagueId={leagueId} maxOdds={league.maxOdds} />}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <section aria-labelledby="week-picks">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 id="week-picks" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
                {weekName(currentWeek)} picks{" "}
                <span className="font-display text-sm font-semibold text-dim">{weekRange}</span>
              </h2>
              <span className="font-display text-sm font-semibold uppercase tracking-wide text-dim">{weeklyPicks.length} placed</span>
            </div>
            <LeagueWeeklyPicks bets={weeklyPicks} currentUserId={user.id} canSeeSlips={canManage} />
          </section>
        </div>

        <div className="min-w-0 space-y-6 max-xl:-order-1">
          <Link href={`/leagues/${leagueId}/chat`} className="btn-primary h-12 w-full">
            <MessageSquare size={18} strokeWidth={2} aria-hidden="true" />
            Open chat
          </Link>
          {awards && <WeekAwards awards={awards} />}
          <section aria-labelledby="matchups">
            <h2 id="matchups" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
              Matchups
            </h2>
            {weekMatchups.length > 0 && (
              <ul className="border-t border-line">
                {weekMatchups.map((m) => (
                  <li key={m.id} className="border-b border-line py-3">
                    <MatchupLine m={m} />
                    <span className="sr-only">{matchupStatus(m, currentWeek)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/leagues/${leagueId}/matchups`} className="btn-secondary mt-3 w-full">
              {weekMatchups.length > 0 ? "Slips and records" : "See matchups"}
            </Link>
          </section>
        </div>
      </div>

      <section aria-labelledby="league-standings">
        <div className="mb-3">
          <h2 id="league-standings" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
            {seasonAt()} standings
          </h2>
        </div>
        <StandingsTable rows={standings.rows} meId={user.id} formWeeks={standings.formWeeks} princeId={awards?.prince.userId} />
      </section>

      <LeagueActivityFeed activities={activities} />
    </div>
  );
}
