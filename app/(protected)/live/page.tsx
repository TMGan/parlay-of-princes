import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LiveProgress, liveLabel } from '@/components/live/LiveProgress';
import { LiveRefresh } from '@/components/live/LiveRefresh';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { requireAuth } from '@/lib/auth/session';
import { getUserLeagues } from '@/lib/db/queries';
import { getLiveBoard } from '@/lib/live/board';
import { cn } from '@/lib/utils/cn';
import { formatDateTimeET, formatOdds, formatPoints } from '@/lib/utils/format';

type Game = Awaited<ReturnType<typeof getLiveBoard>>['games'][number];

function PickLine({ pick, isMe }: { pick: Game['picks'][number]; isMe: boolean }) {
  const open = pick.status === 'PENDING';
  const { view } = pick;
  const sure = open ? view?.sure : undefined;
  const won = pick.status === 'WON' || sure === 'hit';
  const lost = pick.status === 'LOST' || sure === 'miss';
  const label = open ? liveLabel(view) : pick.status === 'WON' ? `+${formatPoints(pick.pointsAwarded ?? 0)}` : pick.status === 'LOST' ? 'Lost' : 'Void';
  return (
    <li className={cn('border-l-4 border-t border-t-line px-4 py-3.5 first:border-t-0', won ? 'border-l-win' : lost ? 'border-l-loss' : isMe ? 'border-l-brass' : 'border-l-transparent')}>
      <div className="flex items-baseline justify-between gap-3">
        <Link
          href={isMe ? '/profile' : `/players/${encodeURIComponent(pick.user.username)}`}
          className={cn('min-w-0 break-words font-display text-base font-bold uppercase leading-tight tracking-wide hover:underline', isMe && 'text-brass')}
        >
          {pick.user.username}
        </Link>
        <span className={cn('shrink-0 font-display text-base font-bold uppercase tabular-nums', won ? 'text-win' : lost ? 'text-loss' : 'text-foreground')}>{label}</span>
      </div>
      <p className="mt-0.5 break-words text-[15px] leading-snug">
        {pick.description} <span className="whitespace-nowrap font-display text-base font-semibold tabular-nums">{formatOdds(pick.oddsLocked)}</span>
      </p>
      {pick.isKingLock && (
        <p className="mt-1 inline-flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wide text-brass">
          <PadlockMark size={12} /> King Lock 2x
        </p>
      )}
      {open ? view && <LiveProgress view={view} /> : pick.gradeNote && <p className="mt-1 text-sm text-soft">{pick.gradeNote}</p>}
    </li>
  );
}

function GameCard({ game, meId }: { game: Game; meId: string }) {
  const { game: info, phase } = game;
  return (
    <section aria-label={info?.name ?? 'Other picks'} className="overflow-hidden rounded-[14px] border border-line bg-muted">
      <div className="flex items-stretch bg-raised-strong font-display text-base font-bold uppercase tracking-wide">
        {phase === 'live' && info && <span className="flex items-center bg-brass px-3 py-2 text-ink">Live</span>}
        <span className="min-w-0 flex-1 px-3 py-2 tabular-nums">{info ? (info.score ?? info.name) : 'Started, no live stats'}</span>
        {info && <span className="shrink-0 px-3 py-2 text-soft">{info.clock}</span>}
      </div>
      <ul>
        {game.picks.map((p) => (
          <PickLine key={p.id} pick={p} isMe={p.userId === meId} />
        ))}
      </ul>
    </section>
  );
}

export default async function LivePage({ searchParams }: { searchParams: Promise<{ leagueId?: string }> }) {
  const user = await requireAuth();
  const leagues = await getUserLeagues(user.id);
  if (leagues.length === 0) redirect('/leagues/onboarding');
  const { leagueId } = await searchParams;
  const { league } = leagues.find((m) => m.league.id === leagueId) ?? leagues[0]!;
  const { games, open, nextAt } = await getLiveBoard(league.id);

  return (
    <div>
      <LiveRefresh active={open > 0} nextAt={nextAt?.getTime()} />
      <header className="mb-6 md:mb-8">
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">{league.name}</p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Live picks</h1>
        {leagues.length > 1 && (
          <nav aria-label="League" className="mt-4 flex gap-1 overflow-x-auto">
            {leagues.map((m) => (
              <Link
                key={m.league.id}
                href={`/live?leagueId=${m.league.id}`}
                aria-current={m.league.id === league.id ? 'page' : undefined}
                className={cn('h-8 shrink-0 rounded-lg px-3 text-sm leading-8 transition-colors', m.league.id === league.id ? 'bg-raised text-foreground' : 'text-dim hover:text-foreground')}
              >
                {m.league.name}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {games.length === 0 ? (
        <div className="rounded-[14px] border border-line bg-muted px-4 py-5">
          <p className="text-[15px]">No games on right now</p>
          <p className="mt-1 text-sm text-soft">{nextAt ? `The next pick starts ${formatDateTimeET(nextAt)}` : 'Nobody has an open pick coming up'}</p>
        </div>
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {games.map((g) => (
              <GameCard key={g.key} game={g} meId={user.id} />
            ))}
          </div>
          <p className="mt-4 text-sm text-soft">Points are added about 10 minutes after a game ends</p>
        </>
      )}
    </div>
  );
}
