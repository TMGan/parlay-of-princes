/** Follows one pick while its game is on, using the same reading of the pick and the stats as the grader. */
import { readClaim, type Family, type Stat } from '@/lib/grading/claim';
import type { Espn, GameEvent, Summary } from '@/lib/grading/espn';
import { findGames, isLive, isOver, leaguesFor, mentions, namingOf, playersIn, readStat, startOf, teamsOf, type Line_, type PickToGrade } from '@/lib/grading/grade';
import { findPerson, plain } from '@/lib/grading/names';
import { defenseProgress, doublesProgress, scorerProgress, statProgress, teamProgress, type Progress } from './progress';
import type { LiveView } from './types';

const HOUR = 3600_000;
const FOLLOWED = new Set<Family>(['football', 'basketball', 'baseball', 'hockey', 'soccer']);

const started = (game: GameEvent) => game.status.type.state !== 'pre';

function gameView(game: GameEvent): NonNullable<LiveView['game']> {
  const sides = [...(game.competitions?.[0]?.competitors ?? [])].sort((a) => (a.homeAway === 'away' ? -1 : 1));
  const name = (c: (typeof sides)[number]) => c.team?.abbreviation ?? c.team?.shortDisplayName ?? '';
  return {
    id: game.id,
    name: sides.map(name).join(' @ '),
    ...(started(game) ? { score: sides.map((c) => `${name(c)} ${c.score ?? 0}`).join(', ') } : {}),
    clock: started(game) ? (game.status.type.shortDetail ?? '') : 'Not started',
  };
}

const phaseOf = (game: GameEvent): LiveView['phase'] => (isOver(game) ? 'over' : isLive(game) && started(game) ? 'live' : 'before');

const lastName = (name: string) => plain(name).replace(/ (jr|sr|ii|iii|iv)$/, '').split(' ').at(-1)!;

interface Seat {
  game: GameEvent;
  summary: Summary | null;
  player: Line_ | null;
  /** False when the player isn't listed and this is only the one game it could be. */
  located: boolean;
}

/** The game a player is in. Players without a stat yet are looked up on the team sheets. */
async function locate(name: string, games: GameEvent[], family: Family, espn: Espn): Promise<Seat | null> {
  // The slot the pick names first, then the rest of the day
  const first = games.length > 0 ? startOf(games[0]!) : 0;
  const slot = games.filter((g) => Math.abs(startOf(g) - first) < 1.5 * HOUR);
  for (const group of [slot, games.filter((g) => !slot.includes(g)).slice(0, 12)]) {
    const open = group.filter(started);
    const seats = await Promise.all(
      open.map(async (game) => {
        const summary = await espn.summary(game).catch(() => null);
        return { game, summary, player: summary ? findPerson(name, playersIn(summary), (p) => p.name) : null, located: true };
      })
    );
    const found = seats.filter((s) => s.player);
    if (found.length === 1) return found[0]!;
    if (found.length > 1) return null;
    if (family === 'football') {
      const hits = await Promise.all(
        seats.flatMap((s) =>
          teamsOf(s.game).map(async (t) => {
            const names = await espn.onSheet(s.game, t.id, (n) => lastName(n) === lastName(name)).catch(() => []);
            return findPerson(name, names, (n) => n) ? { ...s, teamId: t.id } : null;
          })
        )
      );
      const mine = hits.filter((h) => h !== null);
      if (mine.length === 1) {
        const { teamId, ...seat } = mine[0]!;
        return { ...seat, player: { name, id: '', teamId, played: true, stats: new Map() } };
      }
    }
  }
  return games.length === 1 && started(games[0]!) ? { game: games[0]!, summary: await espn.summary(games[0]!).catch(() => null), player: null, located: false } : null;
}

export async function trackPick(pick: PickToGrade, espn: Espn): Promise<LiveView> {
  const sport = leaguesFor(pick.sport);
  if (!sport || !FOLLOWED.has(sport.family)) return { phase: 'live' };
  const { family } = sport;
  const games = await findGames(pick, sport.leagues, espn);
  if (games.length === 0) return { phase: 'live' };

  const show = (game: GameEvent, progress: Progress = {}): LiveView => {
    const phase = phaseOf(game);
    return { phase, game: gameView(game), ...(phase === 'before' ? {} : progress) };
  };
  const only = games.length === 1 ? games[0]! : null;
  if (only && !started(only)) return show(only);

  const claim = readClaim(pick.description, family);

  if (claim?.kind === 'stat' || claim?.kind === 'doubles' || claim?.kind === 'scorer') {
    const seats = await Promise.all((claim.kind === 'stat' ? claim.players : [claim.player]).map((n) => locate(n, games, family, espn)));
    const seat = seats[0];
    if (!seat || seats.some((s) => !s)) return only ? show(only) : { phase: 'live' };
    const { game, summary } = seat;
    if (!summary) return show(game);
    if (claim.kind === 'scorer') return show(game, scorerProgress(claim, summary, family, seat.located));

    const read = (s: Seat, stat: Stat, flags: { firstHalf?: boolean; extraTime?: boolean }) =>
      // Not in the box score yet: nothing so far
      s.player ? (readStat(s.player, stat, s.summary!, family, flags) ?? (stat === 'touchdowns' && !s.summary!.scoringPlays ? 0 : null)) : null;
    if (claim.kind === 'doubles') {
      const values = (['points', 'rebounds', 'assists', 'steals', 'blocks'] as const).map((stat) => read(seat, stat, {}));
      return show(game, values.some((v) => v === null) ? { text: 'No stats yet' } : doublesProgress(claim, values as number[]));
    }
    if (seats.some((s) => !s!.summary)) return show(game);
    const values = seats.map((s) => read(s!, claim.stat, claim));
    if (values.some((v) => v === null)) return show(game, claim.stat === 'touchdowns' ? {} : { text: 'No stats yet' });
    return show(game, statProgress(claim, (values as number[]).reduce((a, b) => a + b, 0), game.status.period));
  }

  if (!only) return { phase: 'live' };
  if (claim?.kind === 'teamTouchdown') {
    const teams = teamsOf(only).filter((t) => mentions(claim.team, t, namingOf(only.league)));
    const summary = teams.length === 1 ? await espn.summary(only).catch(() => null) : null;
    return show(only, summary ? defenseProgress(summary, teams[0]!.id) : {});
  }
  const comp = only.competitions?.[0];
  return show(only, claim && comp ? teamProgress(claim, { ...comp, status: only.status }, family, only.league) : {});
}
