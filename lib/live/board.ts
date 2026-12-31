import { prisma } from '@/lib/db/client';
import { LIVE_FOR_MS } from './refresh';
import type { LiveView } from './types';

/** The saved view, for picks that haven't been settled yet. */
export const liveView = (row: { view: unknown } | null | undefined): LiveView | null => (row?.view as LiveView | null | undefined) ?? null;

/** Everyone's picks whose games started in the last 12 hours, and when the next one starts. */
export async function getLiveBoard(leagueId: string, now = new Date()) {
  const inLeague = { leagueId, user: { leagueMemberships: { some: { leagueId, status: 'ACTIVE' as const } } } };
  const [picks, next] = await Promise.all([
    prisma.bet.findMany({
      where: { ...inLeague, gameStartTime: { lte: now, gt: new Date(now.getTime() - LIVE_FOR_MS) } },
      orderBy: [{ gameStartTime: 'desc' }, { user: { username: 'asc' } }],
      select: {
        id: true, userId: true, sport: true, description: true, oddsLocked: true, isKingLock: true, status: true, pointsAwarded: true, gradeNote: true,
        user: { select: { username: true } },
        live: { select: { view: true } },
      },
    }),
    prisma.bet.findFirst({ where: { ...inLeague, status: 'PENDING', gameStartTime: { gt: now } }, orderBy: { gameStartTime: 'asc' }, select: { gameStartTime: true } }),
  ]);

  const games = new Map<string, { key: string; game: LiveView['game'] | null; phase: LiveView['phase']; picks: (Omit<(typeof picks)[number], 'live'> & { view: LiveView | null })[] }>();
  for (const { live, ...pick } of picks) {
    const view = liveView(live);
    const key = view?.game?.id ?? 'other';
    const group = games.get(key) ?? { key, game: view?.game ?? null, phase: view?.phase ?? 'live', picks: [] };
    // A settled pick keeps its last look at the game, which can be older than the others
    if (view?.phase === 'over') Object.assign(group, { game: view.game ?? null, phase: view.phase });
    group.picks.push({ ...pick, view });
    games.set(key, group);
  }
  const order = { live: 0, before: 1, over: 2 };
  return {
    games: [...games.values()].sort((a, b) => Number(a.key === 'other') - Number(b.key === 'other') || order[a.phase] - order[b.phase]),
    open: picks.filter((p) => p.status === 'PENDING').length,
    nextAt: next?.gameStartTime ?? null,
  };
}
