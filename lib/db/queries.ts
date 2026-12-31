import { BetStatus, Role } from "@prisma/client";
import { prisma } from "./client";
import { postResult } from "@/lib/leagues/chat-posts";

function calculatePointsAwarded(oddsLocked: number, isKingLock: boolean) {
  const basePoints = Math.max(0, oddsLocked);
  const multiplier = isKingLock ? 2 : 1;
  return Math.round(basePoints * multiplier);
}

// User Queries
export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: { bets: true }
  });
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email }
  });
}

export async function getUserByUsername(username: string) {
  return prisma.user.findUnique({
    where: { username }
  });
}

export async function createUser(data: {
  email: string;
  username: string;
  password: string;
  inviteCodeUsed: string;
  role?: Role;
}) {
  return prisma.user.create({
    data
  });
}

// Leaderboard Query
export async function getLeaderboard() {
  return prisma.user.findMany({
    where: { role: "USER" },
    select: {
      id: true,
      username: true,
      totalPoints: true,
      betsWon: true,
      betsLost: true,
      biggestHit: true
    },
    orderBy: [{ totalPoints: "desc" }, { betsWon: "desc" }, { biggestHit: "desc" }]
  });
}

// Bet Queries
export async function getAllUserBets(userId: string) {
  return prisma.bet.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getUserBetsForWeek(userId: string, weekNumber: number, leagueId?: string) {
  const bets = await prisma.bet.findMany({
    where: {
      userId,
      weekNumber,
      ...(leagueId ? { leagueId } : {}),
    },
    include: { live: { select: { view: true } } },
    orderBy: { createdAt: 'desc' },
  });

  // Enrich bonus bets with their pick name so the UI can distinguish events
  const bonusBetIds = [...new Set(bets.flatMap((b) => (b.bonusBetId ? [b.bonusBetId] : [])))];
  let bonusBetNames: Record<string, string> = {};
  if (bonusBetIds.length > 0) {
    const bonusBets = await prisma.bonusBet.findMany({
      where: { id: { in: bonusBetIds } },
      select: { id: true, name: true },
    });
    bonusBetNames = Object.fromEntries(bonusBets.map((b) => [b.id, b.name]));
  }

  return bets.map((b) => ({
    ...b,
    bonusBetName: b.bonusBetId ? (bonusBetNames[b.bonusBetId] ?? null) : null,
  }));
}

export async function createBet(data: {
  userId: string;
  leagueId?: string;
  weekNumber: number;
  sport: string;
  description: string;
  oddsAmerican: number;
  oddsLocked: number;
  isKingLock: boolean;
  gameStartTime: Date;
  isBonusBet?: boolean;
  bonusBetId?: string;
  slipImage?: string | null;
}) {
  const { slipImage, ...bet } = data;
  return prisma.bet.create({
    data: { ...bet, ...(slipImage ? { slip: { create: { image: slipImage } } } : {}) },
  });
}

export async function updateBetStatus(
  betId: string,
  status: BetStatus,
  // A correction keeps the original date, so an old pick doesn't show up as a new result.
  // The note is what decided it. Settling by hand clears it, since it no longer explains the result.
  { keepResolvedAt = false, note = null }: { keepResolvedAt?: boolean; note?: string | null } = {}
) {
  const bet = await prisma.bet.findUnique({
    where: { id: betId }
  });

  if (!bet) {
    throw new Error("Bet not found");
  }

  let pointsAwarded: number | null = bet.pointsAwarded ?? null;

  if (status === "WON") {
    pointsAwarded = calculatePointsAwarded(bet.oddsLocked, bet.isKingLock);
  } else if (status === "LOST") {
    pointsAwarded = 0;
  } else if (status === "VOIDED") {
    pointsAwarded = null;
  }

  const updated = await prisma.bet.update({
    where: { id: betId },
    data: {
      status,
      pointsAwarded,
      gradeNote: note,
      resolvedAt: keepResolvedAt && bet.resolvedAt ? bet.resolvedAt : new Date()
    }
  });
  // The result is what matters: a chat post that fails must not undo or block it
  await postResult(updated).catch((err) => console.error("Chat post failed:", err));
  return updated;
}

// Update all-time user stats after bet resolution or point adjustment.
// totalPoints = sum of won bet points + all manual adjustments (never overwrite adjustments).
// betsWon and biggestHit respect admin-set offsets/overrides so corrections survive recalculations.
export async function updateUserStats(userId: string) {
  const [bets, adjustments, user] = await Promise.all([
    prisma.bet.findMany({ where: { userId } }),
    prisma.pointAdjustment.findMany({ where: { userId } }),
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { betsWonOffset: true, biggestHitOverride: true },
    }),
  ]);

  const betPoints = bets
    .filter((b) => b.status === "WON")
    .reduce((sum, b) => sum + (b.pointsAwarded ?? 0), 0);
  const adjustmentPoints = adjustments.reduce((sum, a) => sum + a.amount, 0);

  const totalPoints = betPoints + adjustmentPoints;
  // betsWonOffset lets admins add/subtract from the derived win count
  const betsWon = bets.filter((b) => b.status === "WON").length + user.betsWonOffset;
  // A "loss" is any resolved pick that didn't win — LOST or VOIDED both count.
  const betsLost = bets.filter((b) => b.status === "LOST" || b.status === "VOIDED").length;
  // biggestHitOverride replaces the derived value when set by an admin
  const derivedBiggestHit = Math.max(0, ...bets.map((b) => b.pointsAwarded ?? 0));
  const biggestHit = user.biggestHitOverride ?? derivedBiggestHit;

  return prisma.user.update({
    where: { id: userId },
    data: { totalPoints, betsWon, betsLost, biggestHit },
  });
}

// Public profile query — no email, no password, no pending bets
export async function getPublicProfile(username: string) {
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      role: true,
      totalPoints: true,
      betsWon: true,
      betsLost: true,
      biggestHit: true,
      createdAt: true,
      bets: {
        where: { status: { not: 'PENDING' } },
        orderBy: { resolvedAt: 'desc' },
        select: {
          id: true,
          sport: true,
          description: true,
          oddsLocked: true,
          isKingLock: true,
          isBonusBet: true,
          status: true,
          pointsAwarded: true,
          weekNumber: true,
          resolvedAt: true,
        },
      },
      leagueMemberships: {
        where: { status: 'ACTIVE' },
        include: {
          league: { select: { id: true, name: true } },
        },
      },
    },
  });
}

// Invite Code Queries
export async function createInviteCode(code: string) {
  return prisma.inviteCode.create({
    data: { code }
  });
}

export async function validateInviteCode(code: string) {
  const inviteCode = await prisma.inviteCode.findUnique({
    where: { code }
  });

  return Boolean(inviteCode && inviteCode.isActive && !inviteCode.usedBy);
}

export async function markInviteCodeAsUsed(code: string, userId: string) {
  return prisma.inviteCode.update({
    where: { code },
    data: {
      usedBy: userId,
      usedAt: new Date(),
      isActive: false
    }
  });
}

// Get all users for dropdown
export async function getAllUsersForAdmin() {
  return await prisma.user.findMany({
    where: {
      role: "USER" // Only show regular users, not admins
    },
    select: {
      id: true,
      username: true,
      email: true
    },
    orderBy: {
      username: "asc"
    }
  });
}

// Get all users with their stats
export async function getAllUsersWithStats() {
  const users = await prisma.user.findMany({
    include: {
      bets: {
        select: {
          status: true
        }
      }
    },
    orderBy: {
      totalPoints: "desc"
    }
  });

  return users.map((user) => {
    const betsWon = user.bets.filter((bet) => bet.status === "WON").length;
    const betsLost = user.bets.filter((bet) => bet.status === "LOST" || bet.status === "VOIDED").length;
    const totalBets = betsWon + betsLost;
    const winRate = totalBets > 0 ? Math.round((betsWon / totalBets) * 100) : 0;

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      totalPoints: user.totalPoints,
      betsWon,
      betsLost,
      winRate,
      createdAt: user.createdAt
    };
  });
}

// Get single user with full details
export async function getUserWithDetails(userId: string) {
  return await prisma.user.findUnique({
    where: { id: userId },
    include: {
      bets: {
        include: { slip: { select: { betId: true } } },
        orderBy: {
          createdAt: "desc"
        }
      }
    }
  });
}

// Adjust user points for a specific league and season.
// Creates the adjustment record then recalculates stats so the total is always
// derived from the full history — manual adjustments are never lost on the next resolution.
export async function adjustUserPoints(
  userId: string,
  amount: number,
  reason: string,
  adjustedBy: string,
  leagueId: string,
  season: number
) {
  await prisma.pointAdjustment.create({
    data: { userId, adjustedBy, amount, reason, leagueId, season },
  });

  await updateUserStats(userId);
}

// Change user role
export async function changeUserRole(userId: string, newRole: "USER" | "ADMIN") {
  return await prisma.user.update({
    where: { id: userId },
    data: { role: newRole }
  });
}

// Re-export league queries and types
export * from './league-queries';
export type * from '@/lib/types/league';

// Re-export chat queries and types
export * from './chat-queries';
export type * from '@/lib/types/chat';
