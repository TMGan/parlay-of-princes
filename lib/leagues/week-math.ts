/**
 * The rules for weekly matchups and awards, with no database in them.
 * lib/leagues/season-weeks.ts loads the picks and calls these.
 */

export interface PlayerWeek {
  points: number;
  /** Most points from one pick. */
  bestHit: number;
  /** Regular picks and the King Lock. Bonus picks score but don't count here. */
  picks: number;
  /** Picks still waiting for a result. */
  open: number;
  /** Points the open picks would add if they all won. */
  inPlay: number;
}

export const NO_PICKS: PlayerWeek = { points: 0, bestHit: 0, picks: 0, open: 0, inPlay: 0 };

/** Every player's week, by week count and then by player. */
export type Weeks = Map<number, Map<string, PlayerWeek>>;

/**
 * Who plays who. Everyone meets everyone once before any pair repeats
 * (the circle method: one player stays put, the rest move round a place).
 * With an odd number of players, one sits out each week.
 */
export function pairings(ids: string[], round: number): [string, string][] {
  if (ids.length < 2) return [];
  const seats: (string | null)[] = ids.length % 2 === 0 ? [...ids] : [...ids, null];
  const [fixed, ...others] = seats as [string | null, ...(string | null)[]];
  const turn = ((round % others.length) + others.length) % others.length;
  const table = [fixed, ...others.slice(turn), ...others.slice(0, turn)];
  const pairs: [string, string][] = [];
  for (let i = 0; i < table.length / 2; i++) {
    const a = table[i];
    const b = table[table.length - 1 - i];
    if (a && b) pairs.push([a, b]);
  }
  return pairs;
}

/** More points wins. Level on points, more picks placed wins. */
export function compareWeeks(a: PlayerWeek, b: PlayerWeek): number {
  return a.points - b.points || a.picks - b.picks;
}

export interface Awards {
  prince: { userId: string; points: number } | null;
  climber: { userId: string; places: number } | null;
}

/**
 * Prince of the Week: most points in the week. A tie goes to the bigger single hit.
 * Biggest climber: most places gained in the standings. A tie goes to more points that week.
 *
 * @param extra points from outside picks (admin changes), counted before and after alike
 */
export function weekAwards(week: number, firstWeek: number, weeks: Weeks, players: string[], extra: Map<string, number>): Awards {
  const thisWeek = weeks.get(week);
  if (!thisWeek) return { prince: null, climber: null };
  const of = (id: string) => thisWeek.get(id) ?? NO_PICKS;
  const byWeek = (a: string, b: string) => of(b).points - of(a).points || of(b).bestHit - of(a).bestHit;

  const top = [...players].sort(byWeek)[0];
  const prince = top && of(top).points > 0 ? { userId: top, points: of(top).points } : null;

  const totalsThrough = (last: number) =>
    new Map(
      players.map((id) => {
        let total = extra.get(id) ?? 0;
        for (let w = firstWeek; w <= last; w++) total += weeks.get(w)?.get(id)?.points ?? 0;
        return [id, total];
      })
    );
  const placeIn = (totals: Map<string, number>, id: string) =>
    1 + players.filter((other) => totals.get(other)! > totals.get(id)!).length;

  let climber: Awards['climber'] = null;
  if (week > firstWeek) {
    const before = totalsThrough(week - 1);
    const after = totalsThrough(week);
    const best = players
      .map((userId) => ({ userId, places: placeIn(before, userId) - placeIn(after, userId) }))
      .sort((a, b) => b.places - a.places || byWeek(a.userId, b.userId))[0];
    if (best && best.places > 0) climber = best;
  }
  return { prince, climber };
}
