import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth/session';
import { getUserLeagues, isLeagueAdmin } from '@/lib/db/league-queries';
import { prisma } from '@/lib/db/client';
import { LeagueChat } from '@/components/leagues/LeagueChat';
import { ChatErrorBoundary } from '@/components/error-boundary/ChatErrorBoundary';
import { cn } from '@/lib/utils/cn';

export default async function ChatPage({ params }: { params: Promise<{ leagueId: string }> }) {
  const user = await requireAuth();
  const { leagueId } = await params;

  const leagues = (await getUserLeagues(user.id)).map((m) => m.league);
  const league = leagues.find((l) => l.id === leagueId);
  if (!league) redirect('/leagues/join');

  const [admin, members] = await Promise.all([
    isLeagueAdmin(leagueId, user.id),
    prisma.leagueMember.findMany({
      where: { leagueId, status: 'ACTIVE' },
      select: { user: { select: { username: true } } },
      orderBy: { user: { username: 'asc' } },
    }),
  ]);

  return (
    // Fills the screen between the phone's top and tab bars, so only the messages scroll
    <div className="-mx-4 -mb-[calc(env(safe-area-inset-bottom)+96px)] -mt-6 flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] flex-col sm:-mx-6 md:mx-0 md:mb-0 md:mt-0 md:h-[calc(100dvh-5.5rem)]">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-4 py-3 md:px-0 md:pt-0">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold uppercase leading-none tracking-wide">Chat</h1>
          <p className="mt-1 break-words text-sm text-dim">{league.name}</p>
        </div>
        {leagues.length > 1 && (
          <nav aria-label="League" className="flex min-w-0 gap-1 overflow-x-auto">
            {leagues.map((l) => (
              <Link
                key={l.id}
                href={`/leagues/${l.id}/chat`}
                aria-current={l.id === leagueId ? 'page' : undefined}
                className={cn('h-9 shrink-0 rounded-lg px-3 text-sm leading-9', l.id === leagueId ? 'bg-raised text-foreground' : 'text-dim hover:text-foreground')}
              >
                {l.name}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <ChatErrorBoundary>
        <LeagueChat
          key={leagueId}
          leagueId={leagueId}
          me={{ id: user.id, username: user.username ?? '' }}
          isLeagueAdmin={admin}
          players={members.map((m) => m.user.username)}
        />
      </ChatErrorBoundary>
    </div>
  );
}
