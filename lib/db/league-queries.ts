import { prisma } from '@/lib/db/client';
import type { League, LeaderboardEntry } from '@/lib/types/league';
import { getSeasonRecords } from '@/lib/leagues/season-records';
import { seasonAt } from '@/lib/utils/format';

const SAFE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes confusing chars: 0/O, 1/I
const JOIN_CODE_LENGTH = 6;
const MAX_CODE_GENERATION_ATTEMPTS = 10;

/**
 * Generate a unique 6-character join code.
 * @throws Error if unable to generate a unique code after MAX_CODE_GENERATION_ATTEMPTS
 */
export async function generateUniqueJoinCode(): Promise<string> {
  for (let attempts = 0; attempts < MAX_CODE_GENERATION_ATTEMPTS; attempts++) {
    let code = '';
    for (let i = 0; i < JOIN_CODE_LENGTH; i++) {
      code += SAFE_CHARACTERS.charAt(Math.floor(Math.random() * SAFE_CHARACTERS.length));
    }

    const existing = await prisma.league.findUnique({ where: { joinCode: code } });
    if (!existing) return code;
  }

  throw new Error(
    `Failed to generate unique join code after ${MAX_CODE_GENERATION_ATTEMPTS} attempts`
  );
}

/**
 * Create a new league.
 * Creator is automatically added as an ADMIN member in a transaction.
 */
export async function createLeague(data: {
  name: string;
  description?: string | null;
  creatorId: string;
  isPublic?: boolean;
  minMembers?: number;
  maxMembers?: number;
}): Promise<League> {
  const joinCode = await generateUniqueJoinCode();

  return prisma.$transaction(async (tx) => {
    const league = await tx.league.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        creatorId: data.creatorId,
        joinCode,
        isPublic: data.isPublic ?? false,
        minMembers: data.minMembers ?? 3,
        maxMembers: data.maxMembers ?? 20,
      },
    });

    await tx.leagueMember.create({
      data: {
        leagueId: league.id,
        userId: data.creatorId,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });

    return league;
  });
}

/**
 * Get league by ID with its members and creator.
 * Every member can see the result, so it must not carry emails.
 */
export async function getLeagueWithMembers(leagueId: string) {
  return prisma.league.findUnique({
    where: { id: leagueId },
    include: {
      creator: {
        select: { id: true, username: true },
      },
      members: {
        include: {
          user: {
            select: { id: true, username: true, totalPoints: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      },
    },
  });
}

/**
 * Get league by join code.
 */
export async function getLeagueByJoinCode(joinCode: string) {
  return prisma.league.findUnique({
    where: { joinCode: joinCode.toUpperCase() },
    include: {
      creator: { select: { id: true, username: true } },
      members: { select: { userId: true, status: true } },
    },
  });
}

/**
 * Get all active leagues a user belongs to.
 */
export async function getUserLeagues(userId: string) {
  return prisma.leagueMember.findMany({
    where: { userId, status: 'ACTIVE' },
    include: {
      league: {
        include: {
          creator: { select: { id: true, username: true } },
          _count: {
            select: { members: { where: { status: 'ACTIVE' } } },
          },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });
}

/**
 * Request to join a league.
 * - Public leagues: instant ACTIVE status.
 * - Private leagues: PENDING until approved.
 * @throws Error if already a member, request pending, or league is full.
 */
export async function requestJoinLeague(leagueId: string, userId: string): Promise<void> {
  const existing = await prisma.leagueMember.findUnique({
    where: { leagueId_userId: { leagueId, userId } },
  });

  if (existing?.status === 'ACTIVE') throw new Error('Already a member of this league');
  if (existing?.status === 'PENDING') throw new Error('Join request already pending');

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: {
      _count: { select: { members: { where: { status: 'ACTIVE' } } } },
    },
  });

  if (!league) throw new Error('League not found');
  if (league._count.members >= league.maxMembers) throw new Error('League is full');

  const status = league.isPublic ? 'ACTIVE' : 'PENDING';

  if (existing) {
    await prisma.leagueMember.update({
      where: { id: existing.id },
      data: { status },
    });
  } else {
    await prisma.leagueMember.create({
      data: { leagueId, userId, role: 'MEMBER', status },
    });
  }
}

/**
 * Approve a pending join request.
 */
export async function approveJoinRequest(leagueId: string, userId: string): Promise<void> {
  await prisma.leagueMember.updateMany({
    where: { leagueId, userId, status: 'PENDING' },
    data: { status: 'ACTIVE' },
  });
}

/**
 * Remove a member from a league (soft delete).
 */
export async function removeMemberFromLeague(leagueId: string, userId: string): Promise<void> {
  await prisma.leagueMember.updateMany({
    where: { leagueId, userId },
    data: { status: 'REMOVED' },
  });
}

/**
 * Check if a user is an active admin of a league.
 */
export async function isLeagueAdmin(leagueId: string, userId: string): Promise<boolean> {
  const member = await prisma.leagueMember.findUnique({
    where: { leagueId_userId: { leagueId, userId } },
  });
  return member?.role === 'ADMIN' && member?.status === 'ACTIVE';
}

/**
 * Check if a user is an active member of a league.
 */
export async function isLeagueMember(leagueId: string, userId: string): Promise<boolean> {
  const member = await prisma.leagueMember.findUnique({
    where: { leagueId_userId: { leagueId, userId } },
  });
  return member?.status === 'ACTIVE';
}

/**
 * A league's standings for one season (the current one unless told otherwise).
 */
export async function getLeagueLeaderboard(leagueId: string, season: number = seasonAt()): Promise<LeaderboardEntry[]> {
  const [members, recordOf] = await Promise.all([
    prisma.leagueMember.findMany({
      where: { leagueId, status: 'ACTIVE' },
      select: { role: true, user: { select: { id: true, username: true } } },
    }),
    getSeasonRecords(leagueId, season),
  ]);

  return members
    .map(({ role, user }) => {
      const r = recordOf(user.id);
      const settled = r.won + r.lost;
      return {
        userId: user.id,
        username: user.username,
        totalPoints: r.points,
        betsWon: r.won,
        betsLost: r.lost,
        winRate: settled > 0 ? Math.round((r.won / settled) * 100) : 0,
        biggestOdds: r.biggestOdds,
        role: role as LeaderboardEntry['role'],
      };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints || a.username.localeCompare(b.username));
}

/**
 * Create a league activity event.
 */
export async function createLeagueActivity(data: {
  leagueId: string;
  userId: string;
  username: string;
  type: string;
  message: string;
  points?: number;
}): Promise<void> {
  await prisma.leagueActivity.create({ data });
}

/**
 * Get recent activity for a league (last 30 events).
 */
export async function getLeagueActivity(leagueId: string) {
  return prisma.leagueActivity.findMany({
    where: { leagueId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
}

/**
 * Create activity entries for all leagues a user is in (called on bet resolve).
 */
export async function createBetResolvedActivities(
  userId: string,
  username: string,
  betDescription: string,
  status: 'WON' | 'LOST' | 'VOIDED',
  pointsAwarded?: number | null
): Promise<void> {
  const memberships = await prisma.leagueMember.findMany({
    where: { userId, status: 'ACTIVE' },
  });

  if (memberships.length === 0) return;

  const type = `BET_${status}`;
  const message =
    status === 'WON'
      ? `${username} won +${pointsAwarded ?? 0} pts on "${betDescription}"`
      : status === 'LOST'
      ? `${username} lost their bet on "${betDescription}"`
      : `${username}'s bet was voided: "${betDescription}"`;

  await prisma.leagueActivity.createMany({
    data: memberships.map((m) => ({
      leagueId: m.leagueId,
      userId,
      username,
      type,
      message,
      points: status === 'WON' ? (pointsAwarded ?? 0) : null,
    })),
  });
}

/**
 * Get all members' bets for a specific week in a league.
 * Used to show "what everyone picked" on the league page.
 */
export async function getLeagueMemberBetsForWeek(leagueId: string, weekNumber: number) {
  const members = await prisma.leagueMember.findMany({
    where: { leagueId, status: 'ACTIVE' },
    select: { userId: true },
  });
  const memberIds = members.map((m) => m.userId);

  const bets = await prisma.bet.findMany({
    where: { userId: { in: memberIds }, weekNumber, leagueId },
    include: { user: { select: { id: true, username: true } }, slip: { select: { betId: true } }, live: { select: { view: true } } },
    orderBy: [{ user: { username: 'asc' } }, { isKingLock: 'desc' }, { createdAt: 'asc' }],
  });

  // Enrich bonus bets with their pick name so the league view can distinguish events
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

/**
 * Get all pending join requests for a league.
 */
export async function getPendingJoinRequests(leagueId: string) {
  return prisma.leagueMember.findMany({
    where: { leagueId, status: 'PENDING' },
    include: {
      user: { select: { id: true, username: true } },
    },
    orderBy: { joinedAt: 'desc' },
  });
}
