import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { getLeagueWithMembers, isLeagueMember, isLeagueAdmin } from "@/lib/db/queries";
import { getLeagueActivity, getLeagueMemberBetsForWeek } from "@/lib/db/league-queries";
import { getWeekNumber, formatWeekRange, seasonAt, weekName } from "@/lib/utils/format";
import { getStandingsRows } from "@/lib/leagues/standings";
import { LeagueActivityFeed } from "@/components/leagues/LeagueActivityFeed";
import { LeagueOverview } from "@/components/leagues/LeagueOverview";
import { StandingsTable } from "@/components/leagues/StandingsTable";
import { LeagueWeeklyPicks } from "@/components/leagues/LeagueWeeklyPicks";
import { LeagueChat } from "@/components/leagues/LeagueChat";
import { LeagueOddsCap } from "@/components/leagues/LeagueOddsCap";
import { LeagueAdminPanel } from "@/components/leagues/LeagueAdminPanel";
import { ChatErrorBoundary } from "@/components/error-boundary/ChatErrorBoundary";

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

  const [league, standings, userIsAdmin, activities, weeklyPicks] = await Promise.all([
    getLeagueWithMembers(leagueId),
    getStandingsRows(leagueId),
    isLeagueAdmin(leagueId, user.id),
    getLeagueActivity(leagueId).catch(() => []),
    getLeagueMemberBetsForWeek(leagueId, currentWeek).catch(() => []),
  ]);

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

        <div className="min-w-0">
          <ChatErrorBoundary>
            <LeagueChat leagueId={leagueId} currentUserId={user.id} isLeagueAdmin={userIsAdmin} />
          </ChatErrorBoundary>
        </div>
      </div>

      <section aria-labelledby="league-standings">
        <div className="mb-3">
          <h2 id="league-standings" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
            {seasonAt()} standings
          </h2>
        </div>
        <StandingsTable rows={standings.rows} meId={user.id} formWeeks={standings.formWeeks} />
      </section>

      <LeagueActivityFeed activities={activities} />
    </div>
  );
}
