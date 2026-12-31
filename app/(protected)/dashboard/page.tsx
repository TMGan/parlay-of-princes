import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserBetsForWeek, getUserLeagues } from "@/lib/db/queries";
import { getLeagueLeaderboard, getLeagueMemberBetsForWeek } from "@/lib/db/league-queries";
import { formatOdds, formatPoints, getWeekNumber, weekOf } from "@/lib/utils/format";
import { REGULAR_PICKS_PER_WEEK, ordinal, pickValue, timeUntilWeekCloses } from "@/lib/dashboard/week";
import { getSeasonResult } from "@/lib/leagues/standings";
import { getCurrentAwards, getSeasonWeeks } from "@/lib/leagues/season-weeks";
import { MatchupCard } from "@/components/leagues/MatchupCard";
import { WeekAwards } from "@/components/leagues/WeekAwards";
import { BetSlip } from "@/components/dashboard/BetSlip";
import { LiveRefresh } from "@/components/live/LiveRefresh";
import { getLiveBoard } from "@/lib/live/board";
import { StandingsBars, type BarPlayer } from "@/components/dashboard/StandingsBars";
import { Scoreboard, type ScoreFigure } from "@/components/dashboard/Scoreboard";
import { ResultsTicker, type TickerItem } from "@/components/dashboard/ResultsTicker";

const sumWon = (bets: { status: string; pointsAwarded: number | null }[]) =>
  bets.reduce((sum, b) => sum + (b.status === "WON" ? (b.pointsAwarded ?? 0) : 0), 0);

export default async function DashboardPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) return null;

  const userLeagues = await getUserLeagues(currentUser.id);
  if (userLeagues.length === 0) redirect("/leagues/onboarding");

  const now = new Date();
  const week = getWeekNumber(now);
  const { season, week: weekLabel } = weekOf(week);

  // The home screen follows one league: the most recently joined (getUserLeagues orders by joinedAt desc).
  const league = userLeagues[0]!.league;

  const [leagueBets, standings, lastWeekBets, lastWeekLeagueBets, lastSeason, { matchups, records }, awards, live] = await Promise.all([
    getLeagueMemberBetsForWeek(league.id, week),
    getLeagueLeaderboard(league.id),
    week > 1 ? getUserBetsForWeek(currentUser.id, week - 1, league.id) : Promise.resolve([]),
    week > 1 ? getLeagueMemberBetsForWeek(league.id, week - 1) : Promise.resolve([]),
    // Week 1 opens with who won last season
    weekLabel === 1 ? getSeasonResult(league.id, season - 1) : Promise.resolve(null),
    getSeasonWeeks(league.id, season),
    getCurrentAwards(league.id, season),
    getLiveBoard(league.id, now),
  ]);
  const matchup = matchups.find((m) => m.week === week && (m.home.userId === currentUser.id || m.away.userId === currentUser.id));

  // ── This week, from your side ─────────────────────────────────────────
  const mine = leagueBets.filter((b) => b.userId === currentUser.id);
  const regularCount = mine.filter((b) => !b.isKingLock && !b.isBonusBet).length;
  const picksLeft = Math.max(0, REGULAR_PICKS_PER_WEEK - regularCount);
  const kingLockLeft = !mine.some((b) => b.isKingLock && !b.isBonusBet);
  const slotsOpen = picksLeft > 0 || kingLockLeft;
  const myPending = mine.filter((b) => b.status === "PENDING").length;
  const weekTotal = sumWon(mine);

  const myRank = standings.findIndex((s) => s.userId === currentUser.id) + 1;
  const myPoints = standings[myRank - 1]?.totalPoints ?? 0;
  const myInPlay = mine
    .filter((b) => b.status === "PENDING")
    .reduce((sum, b) => sum + pickValue(b.oddsLocked, b.isKingLock), 0);
  // Best place you could reach if every pending pick of yours hits and nobody else scores.
  const ceilingRank = standings.filter((s) => s.userId !== currentUser.id && s.totalPoints > myPoints + myInPlay).length + 1;
  const openSlots = picksLeft + (kingLockLeft ? 1 : 0);

  const figures: ScoreFigure[] = [];
  if (myRank > 0 && standings[0]!.totalPoints > 0) {
    const rank = ordinal(myRank);
    figures.push({ label: "Place", value: String(myRank), suffix: rank.slice(-2), note: `of ${standings.length}` });
  }
  figures.push({ label: "Points", value: formatPoints(myPoints) });
  if (myInPlay > 0) {
    figures.push({
      label: "In play",
      value: `+${formatPoints(myInPlay)}`,
      accent: true,
      note: ceilingRank < myRank ? `Max ${ordinal(ceilingRank)}` : undefined,
    });
  } else if (mine.length > 0 && myPending === 0) {
    figures.push({ label: "This week", value: `+${formatPoints(weekTotal)}` });
  }
  if (slotsOpen) {
    figures.push({ label: "Week closes", value: timeUntilWeekCloses(now), note: `${openSlots} ${openSlots === 1 ? "slot" : "slots"} open` });
  }

  // ── The league ────────────────────────────────────────────────────────
  const players: BarPlayer[] = standings.map((s) => ({
    userId: s.userId,
    username: s.username,
    points: s.totalPoints,
    pending: leagueBets
      .filter((b) => b.userId === s.userId && b.status === "PENDING")
      .map((b) => ({
        id: b.id,
        label: b.description,
        odds: b.oddsLocked,
        value: pickValue(b.oddsLocked, b.isKingLock),
        isKingLock: b.isKingLock,
      })),
  }));

  const bestHit = leagueBets
    .filter((b) => b.status === "WON")
    .sort((a, b) => b.oddsLocked - a.oddsLocked)[0];

  const weekPointsByUser = new Map<string, { username: string; points: number }>();
  for (const b of leagueBets) {
    const entry = weekPointsByUser.get(b.userId) ?? { username: b.user.username, points: 0 };
    if (b.status === "WON") entry.points += b.pointsAwarded ?? 0;
    weekPointsByUser.set(b.userId, entry);
  }
  const weekLeader = [...weekPointsByUser.values()].sort((a, b) => b.points - a.points)[0];

  // Latest results in the league; early in a week, last week's results fill in.
  const ticker: TickerItem[] = [...leagueBets, ...lastWeekLeagueBets]
    .filter((b) => b.status === "WON" || b.status === "LOST")
    .sort((a, b) => new Date(b.resolvedAt ?? b.updatedAt).getTime() - new Date(a.resolvedAt ?? a.updatedAt).getTime())
    .slice(0, 5)
    .map((b) => ({ id: b.id, username: b.user.username, description: b.description, odds: b.oddsLocked, won: b.status === "WON" }));

  const initials = (currentUser.username ?? currentUser.name ?? "PP").slice(0, 2).toUpperCase();
  const lastWeekTotal = sumWon(lastWeekBets);

  return (
    <div>
      <h1 className="sr-only">Week {weekLabel} in {league.name}</h1>
      <Scoreboard tag={`Wk ${weekLabel}`} caption={`${league.name} · ${season}`} figures={figures} />
      <LiveRefresh active={live.open > 0} nextAt={live.nextAt?.getTime()} />

      {live.open > 0 && (
        <Link
          href={`/live?leagueId=${league.id}`}
          className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-brass/50 bg-brass/10 px-4 py-3 transition-colors hover:border-brass"
        >
          <span className="font-display text-lg font-bold uppercase leading-tight tracking-wide">
            {live.open} {live.open === 1 ? "pick" : "picks"} live in the league
          </span>
          <span className="shrink-0 font-display text-base font-bold uppercase tracking-wide text-brass">Follow</span>
        </Link>
      )}

      {lastSeason && (
        <Link
          href={`/leaderboard?leagueId=${league.id}&season=${season - 1}`}
          className="mb-8 flex items-center justify-between gap-4 rounded-xl border border-brass/50 bg-brass/10 px-4 py-3.5 transition-colors hover:border-brass"
        >
          <span className="min-w-0">
            <span className="block font-display text-sm font-semibold uppercase tracking-wider text-brass">
              {lastSeason.open === 0
                ? `${season - 1} champion`
                : `${season - 1} leader, ${lastSeason.open} ${lastSeason.open === 1 ? "pick" : "picks"} still open`}
            </span>
            <span className="mt-1 block break-words font-display text-2xl font-bold uppercase leading-none tracking-wide">
              {lastSeason.username}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block font-display text-2xl font-bold leading-none tabular-nums">{formatPoints(lastSeason.points)}</span>
            <span className="mt-1 block text-sm text-soft">{season - 1} standings</span>
          </span>
        </Link>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-12">
        <div className="space-y-4">
          <BetSlip
            bets={mine}
            weekNumber={week}
            ticketCode={`${String(weekLabel).padStart(4, "0")}-${initials}`}
            now={now}
          />

          {slotsOpen && (
            <Link href="/odds" className="btn-primary h-12 w-full font-display text-base font-bold uppercase tracking-wider">
              Browse this week&apos;s odds
            </Link>
          )}

          {mine.length === 0 && lastWeekBets.length > 0 && (
            <Link
              href="/bets"
              className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm transition-colors hover:border-line-strong"
            >
              <span className="font-display text-sm font-semibold uppercase tracking-wider text-dim">Your last week</span>
              <span className={`font-display text-2xl font-bold tabular-nums ${lastWeekTotal > 0 ? "text-win" : "text-foreground"}`}>+{formatPoints(lastWeekTotal)}</span>
            </Link>
          )}

          <ResultsTicker items={ticker} leagueId={league.id} />

          {(bestHit || (weekLeader && weekLeader.points > 0)) && (
            <section aria-labelledby="league-week">
              <h2 id="league-week" className="mb-2 mt-4 font-display text-base font-bold uppercase tracking-wider text-foreground">
                This week in the league
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {bestHit && (
                  <div className="card !p-3.5">
                    <p className="font-display text-xs font-semibold uppercase tracking-wider text-dim">Best hit</p>
                    <p className="mt-1.5 font-display text-[32px] font-bold leading-none tabular-nums text-win">{formatOdds(bestHit.oddsLocked)}</p>
                    <p className="mt-1.5 truncate text-sm text-dim">
                      {bestHit.user.username} · {bestHit.description}
                    </p>
                  </div>
                )}
                {weekLeader && weekLeader.points > 0 && (
                  <div className="card !p-3.5">
                    <p className="font-display text-xs font-semibold uppercase tracking-wider text-dim">Week leader</p>
                    <p className="mt-1.5 font-display text-[32px] font-bold leading-none tabular-nums text-win">+{formatPoints(weekLeader.points)}</p>
                    <p className="mt-1.5 truncate text-sm text-dim">{weekLeader.username}</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-6">
          {matchup && (
            <MatchupCard m={matchup} meId={currentUser.id} currentWeek={week} records={records} href={`/leagues/${league.id}/matchups`} />
          )}
          {awards && <WeekAwards awards={awards} />}
          <StandingsBars players={players} meId={currentUser.id} leagueId={league.id} princeId={awards?.prince.userId} />
        </div>
      </div>
    </div>
  );
}
