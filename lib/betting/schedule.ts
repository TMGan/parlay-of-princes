import { dateET, etWallClockToISO } from '@/lib/utils/format';

const ODDS_API_BASE = 'https://api.the-odds-api.com/v4';
const DAY_MS = 86400000;

export interface ScheduledGame {
  home: string;
  away: string;
  /** ISO start time */
  start: string;
}

/** Odds API sport keys start with these for each sport the slip reader can name. */
function keyPrefixes(sport: string): string[] {
  const s = sport.toLowerCase();
  const college = s.includes('college') || s.includes('ncaa');
  if (s.includes('soccer') || s.includes('mls') || s.includes('world cup')) return ['soccer_'];
  if (s.includes('football') || s.includes('nfl')) return [college ? 'americanfootball_ncaaf' : 'americanfootball_nfl'];
  if (s.includes('wnba')) return ['basketball_wnba'];
  if (s.includes('basketball') || s.includes('nba')) return college ? ['basketball_ncaab', 'basketball_wncaab'] : ['basketball_nba'];
  if (s.includes('baseball') || s.includes('mlb')) return ['baseball_mlb'];
  if (s.includes('hockey') || s.includes('nhl')) return ['icehockey_nhl'];
  if (s.includes('mma') || s.includes('ufc')) return ['mma_'];
  if (s.includes('boxing')) return ['boxing_'];
  if (s.includes('tennis')) return ['tennis_'];
  return [];
}

async function getJson<T>(url: string, revalidate: number): Promise<T[]> {
  try {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

/** Live and upcoming games for a sport. Both lookups are free on The Odds API. */
export async function getSchedule(sport: string): Promise<ScheduledGame[]> {
  const apiKey = process.env.ODDS_API_KEY;
  const prefixes = keyPrefixes(sport);
  if (!apiKey || prefixes.length === 0) return [];

  const sports = await getJson<{ key: string; has_outrights: boolean }>(
    `${ODDS_API_BASE}/sports?apiKey=${apiKey}`,
    3600
  );
  const keys = sports
    .filter((s) => !s.has_outrights && prefixes.some((p) => s.key.startsWith(p)))
    .map((s) => s.key);

  const lists = await Promise.all(
    keys.map((key) =>
      getJson<{ home_team: string | null; away_team: string | null; commence_time: string }>(
        `${ODDS_API_BASE}/sports/${key}/events?apiKey=${apiKey}`,
        600
      )
    )
  );
  return lists.flat().flatMap((e) =>
    e.home_team && e.away_team ? [{ home: e.home_team, away: e.away_team, start: e.commence_time }] : []
  );
}

const words = (name: string): string[] =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

/** Football teams play once a week. */
export const isWeeklySport = (sport: string): boolean =>
  keyPrefixes(sport).some((p) => p.startsWith('americanfootball'));

/** How well a team name on a slip fits a team on the schedule. 0 means not at all. */
function teamScore(onSlip: string, onSchedule: string): number {
  const a = words(onSlip);
  const b = words(onSchedule);
  if (a.length === 0 || b.length === 0) return 0;
  const slip = a.join(' ');
  const real = b.join(' ');
  if (slip === real) return 4;
  if (real.endsWith(` ${slip}`)) return 3; // "Bills"
  if (a[a.length - 1] === b[b.length - 1]) return 2; // "BUF Bills", "LA Clippers"
  if (real.startsWith(`${slip} `)) return 1; // "Buffalo"
  return 0;
}

function gameScore(game: ScheduledGame, teams: string[]): number {
  const [one, two] = teams;
  if (!one) return 0;
  const home = teamScore(one, game.home);
  const away = teamScore(one, game.away);
  if (!two) return Math.max(home, away);
  const straight = home && teamScore(two, game.away);
  const swapped = away && teamScore(two, game.home);
  return Math.max(straight ? home + straight : 0, swapped ? away + swapped : 0);
}

/**
 * The scheduled game a slip is about, or null when it isn't clear. A wrong
 * game is worse than none, so anything ambiguous is left for the player.
 */
export function matchGame(
  games: ScheduledGame[],
  teams: string[],
  slipDate: string | null,
  slipTime: string | null,
  { now = new Date(), weekly = false }: { now?: Date; weekly?: boolean } = {}
): ScheduledGame | null {
  const scored = games.map((game) => ({ game, score: gameScore(game, teams) })).filter((g) => g.score > 0);
  if (scored.length === 0) return null;

  const best = Math.max(...scored.map((g) => g.score));
  let candidates = scored.filter((g) => g.score === best).map((g) => g.game);

  // With both teams the matchup is certain, so the slip's date only has to be
  // close. With one team the date is what picks the game, unless the sport is
  // played weekly, where a couple of days off still leaves only one game.
  const maxDaysOff = teams.length >= 2 ? 7 : weekly ? 3 : 1;
  const target = slipDate ? new Date(etWallClockToISO(slipDate, slipTime ?? '12:00')).getTime() : now.getTime();
  const startOf = (g: ScheduledGame) => new Date(g.start).getTime();

  candidates = slipDate
    ? candidates.filter((g) => Math.abs(Date.parse(dateET(g.start)) - Date.parse(slipDate)) <= maxDaysOff * DAY_MS)
    : candidates.filter((g) => startOf(g) > now.getTime() && startOf(g) - now.getTime() <= 8 * DAY_MS);
  if (candidates.length === 0) return null;

  const sameDay = slipDate ? candidates.filter((g) => dateET(g.start) === slipDate) : [];
  if (sameDay.length > 0) candidates = sameDay;

  // "Michigan" fits Michigan and Michigan State: different matchups, equally good.
  const matchup = (g: ScheduledGame) => [g.home, g.away].sort().join('|');
  const singleTeam = (g: ScheduledGame) => (teamScore(teams[0]!, g.home) >= teamScore(teams[0]!, g.away) ? g.home : g.away);
  const identity = teams.length >= 2 ? matchup : singleTeam;
  if (new Set(candidates.map(identity)).size > 1) return null;

  return candidates.sort((a, b) => Math.abs(startOf(a) - target) - Math.abs(startOf(b) - target))[0]!;
}
