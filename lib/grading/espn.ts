/**
 * Scores and box scores from ESPN's public feed. It is free and needs no key, but
 * it is not an official product: if it changes or goes down, picks simply stay
 * open for an admin.
 */
import { todayET } from '@/lib/utils/format';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports';
const CORE = 'https://sports.core.api.espn.com/v2/sports';

export interface Team {
  id: string;
  displayName: string;
  shortDisplayName?: string;
  location?: string;
  name?: string;
  abbreviation?: string;
}
export interface Competitor {
  id: string;
  order?: number;
  homeAway?: 'home' | 'away';
  winner?: boolean;
  advance?: boolean;
  score?: string;
  team?: Team;
  athlete?: { displayName: string };
  linescores?: { displayValue?: string; value?: number }[];
}
interface Status {
  period: number;
  displayClock?: string;
  type: { name: string; completed: boolean; state?: 'pre' | 'in' | 'post'; shortDetail?: string };
}
export interface Competition {
  id: string;
  date?: string;
  status: Status;
  competitors: Competitor[];
  details?: { type?: { text?: string } }[];
}
export interface GameEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  status: Status;
  competitions?: Competition[];
  groupings?: { competitions: Competition[] }[];
  /** Added here: which league the event came from. */
  league: string;
}
interface Athlete {
  id: string;
  displayName: string;
}
export interface Play {
  text?: string;
  type: { text?: string; type?: string; abbreviation?: string };
  alternativeType?: { type?: string };
  scoringPlay?: boolean;
  scoreValue?: number;
  shootout?: boolean;
  period: { number: number };
  team?: { id: string };
  participants?: { athlete?: { id: string; displayName?: string }; type?: string }[];
}
export interface Summary {
  header: { competitions: Competition[] };
  boxscore?: {
    players?: {
      team: Team;
      statistics: {
        name?: string;
        type?: string;
        labels: string[];
        athletes: { athlete: Athlete; didNotPlay?: boolean; stats: string[] }[];
      }[];
    }[];
  };
  scoringPlays?: Play[];
  plays?: Play[];
  keyEvents?: Play[];
  rosters?: { team: Team; roster?: { athlete: Athlete; stats?: { name: string; value: number }[] }[] }[];
}

export type Espn = ReturnType<typeof openEspn>;

/** One grading run's view of ESPN: each address is fetched once and shared between picks. */
export function openEspn() {
  const seen = new Map<string, Promise<unknown>>();
  const get = <T>(url: string): Promise<T> => {
    let request = seen.get(url);
    if (!request) {
      request = fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12_000) }).then((res) => {
        if (!res.ok) throw new Error(`ESPN answered ${res.status}`);
        return res.json();
      });
      seen.set(url, request);
    }
    return request as Promise<T>;
  };

  return {
    /** Events for one Eastern calendar day. */
    async events(league: string, day: Date): Promise<GameEvent[]> {
      const extra = league.endsWith('college-football') ? '&groups=80&limit=300' : league.includes('college') ? '&groups=50&limit=400' : '';
      const date = todayET(day).replace(/-/g, '');
      const board = await get<{ events?: Omit<GameEvent, 'league'>[] }>(`${BASE}/${league}/scoreboard?dates=${date}${extra}`);
      return (board.events ?? []).map((e) => ({ ...e, league }));
    },
    summary: (game: GameEvent) => get<Summary>(`${BASE}/${game.league}/summary?event=${game.id}`),
    /** Last names of everyone who got on the field, for NFL players with no stats. */
    async played(game: GameEvent, teamId: string): Promise<string[]> {
      const [sport, league] = game.league.split('/');
      const { entries } = await get<{ entries: { displayName: string; didNotPlay: boolean; valid: boolean }[] }>(
        `${CORE}/${sport}/leagues/${league}/events/${game.id}/competitions/${game.id}/competitors/${teamId}/roster`
      );
      return entries.filter((e) => e.valid && !e.didNotPlay).map((e) => e.displayName);
    },
    /** Full names of the players on a team sheet whose listed name passes the test. The sheet itself shortens first names. */
    async onSheet(game: GameEvent, teamId: string, test: (listed: string) => boolean): Promise<string[]> {
      const [sport, league] = game.league.split('/');
      const { entries } = await get<{ entries: { playerId: number; displayName: string }[] }>(
        `${CORE}/${sport}/leagues/${league}/events/${game.id}/competitions/${game.id}/competitors/${teamId}/roster`
      );
      const people = entries.filter((e) => test(e.displayName));
      return Promise.all(people.map(async (e) => (await get<{ displayName: string }>(`${CORE}/${sport}/leagues/${league}/athletes/${e.playerId}`)).displayName));
    },
  };
}
