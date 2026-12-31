/** What a claim looks like part way through a game. No fetching here, so it can be tested on its own. */
import type { Claim, Family, Line, Stat } from '@/lib/grading/claim';
import type { Competition, Competitor, Summary } from '@/lib/grading/espn';
import { LABELS, mentions, namingOf, returnTouchdowns, say, scorerIn } from '@/lib/grading/grade';
import { findPerson } from '@/lib/grading/names';
import type { LiveView } from './types';

export type Progress = Pick<LiveView, 'text' | 'bar' | 'ahead' | 'sure'>;

/** Yards can be lost again on a later play, so reaching the number isn't final. */
const CAN_DROP = new Set<Stat>(['passYds', 'rushYds', 'recYds', 'rushRecYds', 'passRushYds']);

/** The first whole number that wins: 80 for "80+", 101 for "over 100", 46 for "over 45.5". */
const targetOf = (line: Line) => (line.op === 'atLeast' ? Math.ceil(line.n) : Math.floor(line.n) + 1);

function counting(line: Line, value: number, unit: string, one: string, canDrop: boolean): Progress {
  if (line.op === 'under') {
    const ahead = value < line.n;
    return { text: `${value} ${value === 1 ? one : unit}, needs under ${line.n}`, ahead, ...(value > line.n && !canDrop ? { sure: 'miss' as const } : {}) };
  }
  const target = targetOf(line);
  const ahead = value >= target;
  return {
    text: `${value} of ${target} ${target === 1 ? one : unit}`,
    bar: { value: Math.max(0, value), target },
    ahead,
    ...(ahead && !canDrop ? { sure: 'hit' as const } : {}),
  };
}

export function statProgress(claim: Extract<Claim, { kind: 'stat' }>, value: number, period: number): Progress {
  const one = say(1, claim.stat).slice(2);
  const progress = counting(claim.line, value, LABELS[claim.stat], one, CAN_DROP.has(claim.stat));
  if (!claim.firstHalf) return progress;
  const text = `${progress.text} in the 1st half`;
  return { ...progress, text, ...(period > 2 && !progress.ahead ? { sure: 'miss' as const } : {}) };
}

export function doublesProgress(claim: Extract<Claim, { kind: 'doubles' }>, values: number[]): Progress {
  const ahead = values.filter((v) => v >= 10).length >= claim.categories;
  const [points = 0, rebounds = 0, assists = 0] = values;
  return { text: `${say(points, 'points')}, ${say(rebounds, 'rebounds')}, ${say(assists, 'assists')}`, ahead, ...(ahead ? { sure: 'hit' as const } : {}) };
}

/**
 * @param located whether we know the player is in this game. If not, somebody else scoring proves nothing.
 */
export function scorerProgress(claim: Extract<Claim, { kind: 'scorer' }>, s: Summary, family: Family, located: boolean): Progress {
  const what = claim.what === 'touchdown' ? 'TD' : claim.what;
  const { known, scorer } = scorerIn(claim, s, family);
  if (scorer === null) {
    // Before the first score the feed leaves the list out
    const none = known || (family === 'football' && !s.scoringPlays);
    return none ? { text: `No ${what} yet` } : {};
  }
  const mine = findPerson(scorer, [claim.player], (n) => n) !== null;
  if (!mine && !located) return {};
  if (claim.order === 'last') return { text: `Latest ${what}: ${scorer}`, ahead: mine };
  return { text: `First ${what}: ${scorer}`, ahead: mine, sure: mine ? 'hit' : 'miss' };
}

export function defenseProgress(s: Summary, teamId: string): Progress {
  const scored = returnTouchdowns(s, teamId).length > 0;
  return scored ? { text: 'D/ST TD scored', ahead: true, sure: 'hit' } : { text: 'No D/ST TD yet' };
}

const short = (c: Competitor) => c.team?.abbreviation ?? c.team?.shortDisplayName ?? c.team?.displayName ?? '';

/** Bets on the score itself: winner, spread, total, correct score. */
export function teamProgress(claim: Claim, comp: Competition, family: Family, league: string): Progress {
  const [a, b] = comp.competitors;
  if (!a?.team || !b?.team) return {};
  const points = (c: Competitor) => Number(c.score);
  if (!Number.isFinite(points(a) + points(b))) return {};
  // Soccer is settled on 90 minutes, so a goal in extra time proves nothing
  const counts = family !== 'soccer' || comp.status.period <= 2;
  const sure = (result: 'hit' | 'miss') => (counts ? { sure: result } : {});

  if (claim.kind === 'all') {
    const parts = claim.claims.map((c) => teamProgress(c, comp, family, league));
    if (parts.some((p) => p.ahead === undefined)) return {};
    const good = parts.filter((p) => p.ahead).length;
    return {
      text: `${good} of ${parts.length} parts winning`,
      ahead: good === parts.length,
      ...(parts.some((p) => p.sure === 'miss') ? sure('miss') : {}),
    };
  }
  if (claim.kind === 'total') {
    const { sure: known, ...rest } = counting(claim.line, points(a) + points(b), family === 'soccer' || family === 'hockey' ? 'goals' : family === 'baseball' ? 'runs' : 'points', family === 'soccer' || family === 'hockey' ? 'goal' : family === 'baseball' ? 'run' : 'point', false);
    return { ...rest, ...(known ? sure(known) : {}) };
  }
  if (claim.kind === 'draw') return points(a) === points(b) ? { text: 'Level', ahead: true } : { text: 'Not level', ahead: false };
  if (claim.kind !== 'win' && claim.kind !== 'spread' && claim.kind !== 'correctScore') return {};
  if (claim.kind === 'win' && claim.half) return {};

  const sides = [a, b].filter((c) => mentions(claim.side, c.team!, namingOf(league)));
  if (sides.length !== 1) return {};
  const mine = sides[0]!;
  const other = mine === a ? b : a;

  if (claim.kind === 'correctScore') {
    const [want, against] = claim.score;
    const gone = points(mine) > want || points(other) > against;
    return {
      text: `Needs ${short(mine)} ${want}, ${short(other)} ${against}`,
      ahead: points(mine) === want && points(other) === against,
      ...(gone ? sure('miss') : {}),
    };
  }
  const margin = points(mine) - points(other) + (claim.kind === 'spread' ? claim.n : 0);
  const by = Math.abs(margin);
  if (claim.kind === 'spread') return { text: margin > 0 ? `Covering by ${by}` : margin < 0 ? `Short by ${by}` : 'Right on the number', ahead: margin > 0 };
  return { text: margin > 0 ? `Ahead by ${by}` : margin < 0 ? `Behind by ${by}` : 'Level', ahead: margin > 0 };
}
