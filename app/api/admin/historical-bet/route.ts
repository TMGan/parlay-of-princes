import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { rateLimit, createRateLimitResponse } from '@/lib/security/rate-limit';
import { sanitizeString } from '@/lib/security/validation';
import { oddsError } from '@/lib/utils/odds';
import { handleError } from '@/lib/security/error-handler';
import { getWeekNumber, weekName } from '@/lib/utils/format';

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();

    const rateLimitResult = rateLimit(`historical-bet-${admin.id}`, 20);
    if (!rateLimitResult.success) {
      return createRateLimitResponse('Too many historical bet additions. Please wait.');
    }

    const body = await req.json();
const { 
  userId, 
  weekNumber, 
  sport, 
  description, 
  oddsAmerican, 
  gameStartTime, 
  isKingLock 
} = body;

// Validate required fields
if (!userId || !weekNumber || !sport || !description || !oddsAmerican || !gameStartTime) {
  return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
}

// Ensure proper types
const userIdString = String(userId);
const isKingLockBoolean = Boolean(isKingLock);
const parsedWeek = Number(weekNumber);
const oddsValue = Number(oddsAmerican);

// Validate week number
const currentWeek = getWeekNumber(new Date());
const minWeek = Math.max(1, currentWeek - 26);
const maxWeek = currentWeek - 1;

if (isNaN(parsedWeek) || parsedWeek < minWeek || parsedWeek > maxWeek) {
  return NextResponse.json(
    { error: `Choose a week from ${weekName(minWeek)} to ${weekName(maxWeek)}` },
    { status: 400 }
  );
}

// Sanitize and validate
const sanitizedSport = sanitizeString(sport, 50);
const sanitizedDescription = sanitizeString(description, 500);

// Added by an admin, so the league's cap doesn't apply
const oddsProblem = oddsError(oddsValue, null);
if (oddsProblem) {
  return NextResponse.json({ error: oddsProblem }, { status: 400 });
}

// Verify user exists
const user = await prisma.user.findUnique({
  where: { id: userIdString },
});

if (!user) {
  return NextResponse.json({ error: 'User not found' }, { status: 404 });
}

// Check if user already has 3 regular bets or 1 King Lock for this week
const existingBets = await prisma.bet.findMany({
  where: {
    userId: userIdString,
    weekNumber: parsedWeek,
  },
});

const regularBets = existingBets.filter((bet) => !bet.isKingLock);
const hasKingLock = existingBets.some((bet) => bet.isKingLock);

if (isKingLockBoolean && hasKingLock) {
  return NextResponse.json(
    { error: `User already has a King Lock for ${weekName(parsedWeek)}` },
    { status: 400 }
  );
}

if (!isKingLockBoolean && regularBets.length >= 3) {
  return NextResponse.json(
    { error: `User already has 3 regular bets for ${weekName(parsedWeek)}` },
    { status: 400 }
  );
}

// Create the historical bet (status: PENDING)
const bet = await prisma.bet.create({
  data: {
    userId: userIdString,
    weekNumber: parsedWeek,
    sport: sanitizedSport,
    description: sanitizedDescription,
    oddsAmerican: oddsValue,
    oddsLocked: oddsValue,  // ← ADD THIS LINE
    gameStartTime: new Date(gameStartTime),
    isKingLock: isKingLockBoolean,
    status: 'PENDING',
  },
});

return NextResponse.json(bet, { status: 201 });
  } catch (error) {
    return handleError(error, 'Historical Bet Creation');
  }
}
