import { prisma } from '@/lib/db/client';
import type { Message } from '@/lib/types/chat';

const AUTHOR = { select: { id: true, username: true } } as const;

const MESSAGE = {
  id: true,
  kind: true,
  content: true,
  createdAt: true,
  user: AUTHOR,
  replyTo: { select: { id: true, kind: true, content: true, user: AUTHOR } },
  reactions: { select: { emoji: true, user: AUTHOR }, orderBy: { createdAt: 'asc' } },
} as const;

export const CHAT_PAGE = 50;

/** A league's latest messages, oldest first. `before` is the message to page back from. */
export async function getLeagueMessages(
  leagueId: string,
  { limit = CHAT_PAGE, before = null }: { limit?: number; before?: string | null } = {}
): Promise<Message[]> {
  const messages = await prisma.message.findMany({
    where: { leagueId },
    select: MESSAGE,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(before ? { cursor: { id: before }, skip: 1 } : {}),
  });
  return messages.reverse();
}

export async function createMessage(
  leagueId: string,
  userId: string,
  content: string,
  replyToId: string | null = null
): Promise<Message> {
  return prisma.message.create({ data: { leagueId, userId, content, replyToId }, select: MESSAGE });
}

export async function isLeagueMessage(leagueId: string, messageId: string): Promise<boolean> {
  return (await prisma.message.count({ where: { id: messageId, leagueId } })) > 0;
}

/** Add a reaction, or take it back if this player already left it. */
export async function toggleReaction(messageId: string, userId: string, emoji: string): Promise<void> {
  const { count } = await prisma.messageReaction.deleteMany({ where: { messageId, userId, emoji } });
  if (count === 0) {
    await prisma.messageReaction.createMany({ data: [{ messageId, userId, emoji }], skipDuplicates: true });
  }
}

export async function markChatRead(leagueId: string, userId: string): Promise<void> {
  await prisma.leagueMember.updateMany({
    where: { leagueId, userId, status: 'ACTIVE' },
    data: { chatReadAt: new Date() },
  });
}

/** Messages since this player last had each chat open, by league. Their own don't count. */
export async function getUnreadCounts(userId: string): Promise<Record<string, number>> {
  const memberships = await prisma.leagueMember.findMany({
    where: { userId, status: 'ACTIVE' },
    select: { leagueId: true, chatReadAt: true },
  });
  const counts = await Promise.all(
    memberships.map(async ({ leagueId, chatReadAt }) => {
      const unread = await prisma.message.count({
        where: {
          leagueId,
          NOT: { userId, kind: 'CHAT' },
          ...(chatReadAt ? { createdAt: { gt: chatReadAt } } : {}),
        },
      });
      return [leagueId, unread] as const;
    })
  );
  return Object.fromEntries(counts);
}

export async function deleteMessage(messageId: string): Promise<void> {
  await prisma.message.delete({ where: { id: messageId } });
}

/** A typed message can be deleted by who wrote it or a league admin. The app's own posts stay. */
export async function canDeleteMessage(
  messageId: string,
  userId: string
): Promise<boolean> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    include: {
      league: {
        include: {
          members: {
            where: { userId, status: 'ACTIVE' },
          },
        },
      },
    },
  });

  if (!message || message.kind !== 'CHAT') return false;
  if (message.userId === userId) return true;

  const membership = message.league.members[0];
  return membership?.role === 'ADMIN';
}
