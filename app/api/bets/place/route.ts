import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { createBet, getUserBetsForWeek, getUserLeagues } from "@/lib/db/queries";
import { isLeagueMember } from "@/lib/db/league-queries";
import { MAX_GAME_AGE_MS, weekForPick, weekName } from "@/lib/utils/format";
import { rateLimit, createRateLimitResponse } from "@/lib/security/rate-limit";
import { sanitizeString } from "@/lib/security/validation";
import { DEFAULT_MAX_ODDS, oddsError } from "@/lib/utils/odds";
import { validSlipImage } from "@/lib/betting/slip-image";
import { handleError, handleValidationError } from "@/lib/security/error-handler";

export async function POST(req: Request) {
  try {
    const user = await requireAuth();

    const userLeagues = await getUserLeagues(user.id);
    if (userLeagues.length === 0) {
      return NextResponse.json(
        { error: 'You must join a league before placing bets' },
        { status: 403 }
      );
    }

    const rateLimitResult = rateLimit(`bet-place-${user.id}`, 20);
    if (!rateLimitResult.success) {
      return createRateLimitResponse("Too many bet attempts. Please wait 15 minutes.");
    }

    const { sport, description, oddsAmerican, gameStartTime, isKingLock, leagueId, betSlipImage } = await req.json();

    const sanitizedSport = sanitizeString(sport, 50);
    const sanitizedDescription = sanitizeString(description, 500);
    const odds = Number(oddsAmerican);

    if (!sanitizedSport || !sanitizedDescription) {
      return handleValidationError("Invalid input");
    }
    if (!gameStartTime || isNaN(new Date(gameStartTime).getTime())) {
      return handleValidationError("Invalid game time");
    }
    // A game date well in the past is almost always a wrong year from a scanned slip.
    // Left in, the pick shows the wrong date and the auto-grader checks the wrong game.
    if (new Date(gameStartTime).getTime() < Date.now() - MAX_GAME_AGE_MS) {
      return handleValidationError("The game date is in the past. Check the date and year, then try again.");
    }

    // Validate leagueId belongs to the user
    const resolvedLeagueId = leagueId ?? userLeagues[0]?.league.id;
    if (!resolvedLeagueId) {
      return handleValidationError("No league specified");
    }
    const memberCheck = await isLeagueMember(resolvedLeagueId, user.id);
    if (!memberCheck) {
      return NextResponse.json({ error: "You are not a member of this league" }, { status: 403 });
    }

    const league = userLeagues.find((m) => m.league.id === resolvedLeagueId)?.league;
    const oddsProblem = oddsError(odds, league ? league.maxOdds : DEFAULT_MAX_ODDS);
    if (oddsProblem) return handleValidationError(oddsProblem);

    const { week, error: weekProblem } = weekForPick(new Date(gameStartTime));
    if (weekProblem !== undefined) return handleValidationError(weekProblem);
    // Bet limits are now PER LEAGUE
    const leagueBets = await getUserBetsForWeek(user.id, week, resolvedLeagueId);
    const regularBets = leagueBets.filter((bet) => !bet.isKingLock && !bet.isBonusBet);
    const existingKingLock = leagueBets.find((bet) => bet.isKingLock);

    if (isKingLock && existingKingLock) {
      return NextResponse.json(
        { error: `You already have a King Lock for ${weekName(week)}` },
        { status: 400 }
      );
    }
    if (!isKingLock && regularBets.length >= 3) {
      return NextResponse.json(
        { error: `You already have 3 regular picks for ${weekName(week)}` },
        { status: 400 }
      );
    }

    const bet = await createBet({
      userId: user.id,
      leagueId: resolvedLeagueId,
      weekNumber: week,
      sport: sanitizedSport,
      description: sanitizedDescription,
      oddsAmerican: odds,
      oddsLocked: odds,
      isKingLock,
      gameStartTime: new Date(gameStartTime),
      slipImage: validSlipImage(betSlipImage),
    });

    return NextResponse.json({ success: true, bet });
  } catch (error: unknown) {
    return handleError(error, "Place Bet");
  }
}
