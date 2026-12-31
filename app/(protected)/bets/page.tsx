import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserBetsForWeek, getUserLeagues } from "@/lib/db/queries";
import { getActiveBonusBets, getUserClaimForBonusBet } from "@/lib/db/bonus-bet-queries";
import { getWeekNumber, formatWeekRange } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { StructuredBetForm } from "@/components/betting/StructuredBetForm";
import { ManualBetForm } from "@/components/betting/ManualBetForm";
import { InlineBonusPicks } from "@/components/betting/InlineBonusPicks";
import { EditableSlip } from "@/components/betting/EditableSlip";
import { PadlockMark } from "@/components/ui/PadlockMark";
import { PastWeeks } from "@/components/betting/PastWeeks";
import { prisma } from "@/lib/db/client";

export default async function BetsPage({
  searchParams,
}: {
  searchParams: Promise<{ leagueId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  const userLeagues = await getUserLeagues(user.id);
  if (userLeagues.length === 0) redirect("/leagues/onboarding");

  const { leagueId: paramLeagueId } = await searchParams;

  // Active league: URL param first, then the most recently joined
  const activeLeagueMembership =
    (paramLeagueId ? userLeagues.find((m) => m.league.id === paramLeagueId) : null) ??
    userLeagues[0]!;

  const { id: leagueId, maxOdds } = activeLeagueMembership.league;
  const now = new Date();
  const currentWeek = getWeekNumber(now);
  const weekRange = formatWeekRange(currentWeek);

  const [userBets, activeBonusBets, pastPicks, savedSlips] = await Promise.all([
    getUserBetsForWeek(user.id, currentWeek, leagueId),
    getActiveBonusBets(),
    prisma.bet.findMany({
      where: { userId: user.id, leagueId, weekNumber: { lt: currentWeek, gte: currentWeek - 12 } },
      select: {
        id: true,
        weekNumber: true,
        description: true,
        status: true,
        isKingLock: true,
        isBonusBet: true,
        pointsAwarded: true,
      },
      orderBy: { weekNumber: "desc" },
    }),
    prisma.betSlip.findMany({
      where: { bet: { userId: user.id, leagueId, weekNumber: currentWeek } },
      select: { betId: true },
    }),
  ]);

  // 3 regular picks + 1 King Lock per league per week; bonus picks are separate
  const regularBets = userBets.filter((bet) => !bet.isKingLock && !bet.isBonusBet);
  const kingLock = userBets.find((bet) => bet.isKingLock);
  const canPlaceRegularBet = regularBets.length < 3;
  const canPlaceKingLock = !kingLock;
  const slipFull = !canPlaceRegularBet && !canPlaceKingLock;

  // Active bonus picks the user hasn't claimed yet
  const claimStatuses = await Promise.all(
    activeBonusBets.map((b) => getUserClaimForBonusBet(user.id, b.id))
  );
  const unclaimedBonusPicks = activeBonusBets
    .filter((_, i) => claimStatuses[i] === null)
    .map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      sport: b.sport,
      expiryDate: b.expiryDate.toISOString(),
    }));

  const initials = (user.username ?? user.name ?? "PP").slice(0, 2).toUpperCase();

  return (
    <div>
      <header className="mb-6 md:mb-8">
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">
          Wk {currentWeek} · {weekRange}
        </p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">My bets</h1>

        {userLeagues.length > 1 && (
          <nav aria-label="League" className="mt-4 flex gap-1 overflow-x-auto">
            {userLeagues.map((m) => {
              const active = m.league.id === leagueId;
              return (
                <Link
                  key={m.league.id}
                  href={`/bets?leagueId=${m.league.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
"h-8 shrink-0 rounded-lg px-3 text-sm leading-8 transition-colors",
                    active
                      ? "bg-raised text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                      : "text-dim hover:text-foreground"
                  )}
                >
                  {m.league.name}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <EditableSlip
            bets={userBets}
            weekNumber={currentWeek}
            ticketCode={`${String(currentWeek).padStart(4, "0")}-${initials}`}
            maxOdds={maxOdds}
            slipBetIds={savedSlips.map((s) => s.betId)}
          />
          <p className="mt-3 text-xs text-faint">
            Open picks can be edited until their game starts
          </p>
        </div>

        <div className="space-y-8">
          <section id="new-pick" aria-labelledby="new-pick-title" className="scroll-mt-24">
            <h2 id="new-pick-title" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
              New pick
            </h2>
            {slipFull ? (
              <div className="flex items-start gap-3 rounded-xl border border-line px-4 py-4">
                <span className="mt-0.5 flex shrink-0 items-center gap-1" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2.5 w-2.5 rounded-full bg-soft/70" />
                  ))}
                  <PadlockMark size={13} className="ml-0.5 text-brass" />
                </span>
                <div>
                  <p className="text-sm">Slip full for week {currentWeek}</p>
                  <p className="mt-1 text-sm text-dim">
                    To swap a pick, delete an open one on your slip, then add the new one here
                  </p>
                </div>
              </div>
            ) : (
              <div className="card space-y-5">
                <StructuredBetForm
                  userId={user.id}
                  currentWeek={currentWeek}
                  leagueId={leagueId}
                  canPlaceRegularBet={canPlaceRegularBet}
                  canPlaceKingLock={canPlaceKingLock}
                />
                <div className="border-t border-line pt-3">
                  <ManualBetForm
                    userId={user.id}
                    currentWeek={currentWeek}
                    leagueId={leagueId}
                    canPlaceRegularBet={canPlaceRegularBet}
                    canPlaceKingLock={canPlaceKingLock}
                    maxOdds={maxOdds}
                  />
                </div>
              </div>
            )}
          </section>

          {unclaimedBonusPicks.length > 0 && (
            <section aria-labelledby="bonus-title">
              <h2 id="bonus-title" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
                Bonus picks
              </h2>
              <InlineBonusPicks picks={unclaimedBonusPicks} leagueId={leagueId} maxOdds={maxOdds} />
            </section>
          )}

          <PastWeeks picks={pastPicks} />
        </div>
      </div>
    </div>
  );
}
