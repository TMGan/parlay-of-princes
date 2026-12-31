import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { requireAuth } from '@/lib/auth/session';
import { prisma } from '@/lib/db/client';
import { getLeagueMemberBetsForWeek, isLeagueMember } from '@/lib/db/league-queries';
import { getSeasonWeeks } from '@/lib/leagues/season-weeks';
import { formatWeekRange, getWeekNumber, weekName, weekOf } from '@/lib/utils/format';
import { MatchupCard, MatchupLine, matchupStatus, recordText } from '@/components/leagues/MatchupCard';
import { cn } from '@/lib/utils/cn';

export default async function MatchupsPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const user = await requireAuth();
  const { leagueId } = await params;
  if (!(await isLeagueMember(leagueId, user.id))) redirect('/leagues/join');

  const currentWeek = getWeekNumber(new Date());
  const drawn = await prisma.matchup.findMany({
    where: { leagueId },
    distinct: ['weekNumber'],
    orderBy: { weekNumber: 'asc' },
    select: { weekNumber: true },
  });
  const weeks = drawn.map((w) => w.weekNumber);
  const { week: param } = await searchParams;
  const week = weeks.find((w) => String(w) === param) ?? weeks.at(-1) ?? currentWeek;
  const at = weeks.indexOf(week);

  const { matchups, records, names } = await getSeasonWeeks(leagueId, weekOf(week).season);
  const shown = matchups.filter((m) => m.week === week);
  const picks = shown.length > 0 ? await getLeagueMemberBetsForWeek(leagueId, week) : [];
  const mine = shown.find((m) => m.home.userId === user.id || m.away.userId === user.id);
  const others = shown.filter((m) => m !== mine);
  const table = [...names]
    .map(([userId, username]) => ({ userId, username, record: records.get(userId) }))
    .sort((a, b) => (b.record?.won ?? 0) - (a.record?.won ?? 0) || (a.record?.lost ?? 0) - (b.record?.lost ?? 0) || a.username.localeCompare(b.username));

  const step = (to: number | undefined, label: string, Icon: typeof ChevronLeft) =>
    to === undefined ? (
      <span className="h-11 w-11" />
    ) : (
      <Link
        href={`/leagues/${leagueId}/matchups?week=${to}`}
        aria-label={label}
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-line-strong text-foreground transition-colors hover:bg-raised"
      >
        <Icon size={20} strokeWidth={2} aria-hidden="true" />
      </Link>
    );

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">
            {weekName(week)} · {formatWeekRange(week)}
          </p>
          <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Matchups</h1>
        </div>
        {weeks.length > 1 && (
          <nav aria-label="Week" className="flex shrink-0 gap-2">
            {step(weeks[at - 1], 'Earlier week', ChevronLeft)}
            {step(weeks[at + 1], 'Later week', ChevronRight)}
          </nav>
        )}
      </header>

      {shown.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-line-strong px-5 py-6 text-sm text-dim">
          Matchups are drawn on the first morning of each week, around 5 AM ET. It takes two players.
        </p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            {mine ? (
              <MatchupCard m={mine} meId={user.id} currentWeek={currentWeek} records={records} slips={picks} />
            ) : (
              <p className="rounded-[14px] border border-line bg-muted px-4 py-3 text-sm text-foreground">You have no matchup this week</p>
            )}
            {others.map((m) => (
              <details key={m.id} className="group">
                <summary className="cursor-pointer list-none rounded-[14px] border border-line bg-muted px-4 py-3.5 transition-colors hover:border-line-hover group-open:hidden [&::-webkit-details-marker]:hidden">
                  <MatchupLine m={m} />
                  <span className="mt-1.5 block text-center text-sm text-dim">{matchupStatus(m, currentWeek)}</span>
                </summary>
                <MatchupCard m={m} meId={user.id} currentWeek={currentWeek} records={records} slips={picks} />
              </details>
            ))}
          </div>

          <section aria-labelledby="records">
            <h2 id="records" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
              {weekOf(week).season} records
            </h2>
            <ol className="border-t border-line">
              {table.map(({ userId, username, record }) => (
                <li
                  key={userId}
                  className={cn('flex items-center justify-between gap-3 border-b border-line px-2 py-2.5', userId === user.id && 'bg-brass/10 shadow-[inset_3px_0_0_var(--brass)]')}
                >
                  <span className="min-w-0 break-words text-[15px] font-medium">{username}</span>
                  <span className="font-display text-lg font-bold leading-none tabular-nums">{recordText(record)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-dim">More points wins. Level on points, more picks placed wins.</p>
          </section>
        </div>
      )}
    </div>
  );
}
