import { MAX_GAME_AGE_MS, todayET } from '@/lib/utils/format';
import { plain, findPerson, hasWords } from './names';
import { readClaim, type Claim, type Family, type Line, type Stat } from './claim';
import type { Competition, Competitor, Espn, GameEvent, Play, Summary, Team } from './espn';

export type Verdict =
  | { status: 'WON' | 'LOST' | 'VOIDED'; note: string }
  /** The game isn't over yet: try again later. */
  | { status: 'WAIT' }
  /** Can't be settled from the stats: an admin has to. */
  | { status: 'ADMIN'; reason: string };

export interface PickToGrade {
  sport: string;
  description: string;
  gameStartTime: Date;
  createdAt: Date;
}

const HOUR = 3600_000;

export function leaguesFor(sport: string): { family: Family; leagues: string[] } | null {
  const s = plain(sport);
  const is = (...words: string[]) => words.some((w) => hasWords(s, w));
  if (is('ncaaf', 'cfb', 'college football')) return { family: 'football', leagues: ['football/college-football'] };
  if (is('ncaam', 'ncaab', 'college basketball')) return { family: 'basketball', leagues: ['basketball/mens-college-basketball'] };
  if (is('nfl')) return { family: 'football', leagues: ['football/nfl'] };
  if (is('wnba')) return { family: 'basketball', leagues: ['basketball/wnba'] };
  if (is('nba')) return { family: 'basketball', leagues: ['basketball/nba'] };
  if (is('mlb')) return { family: 'baseball', leagues: ['baseball/mlb'] };
  if (is('nhl')) return { family: 'hockey', leagues: ['hockey/nhl'] };
  if (is('mma', 'ufc')) return { family: 'mma', leagues: ['mma/ufc'] };
  if (is('golf', 'pga', 'lpga')) return { family: 'golf', leagues: ['golf/pga', 'golf/lpga', 'golf/eur', 'golf/liv'] };
  if (is('nascar')) return { family: 'racing', leagues: ['racing/nascar-premier'] };
  if (is('tennis')) return { family: 'tennis', leagues: ['tennis/atp', 'tennis/wta'] };
  if (is('soccer', 'mls', 'world cup')) return { family: 'soccer', leagues: ['soccer/all'] };
  return null;
}

const admin = (reason: string): Verdict => ({ status: 'ADMIN', reason });
const settle = (won: boolean, note: string): Verdict => ({ status: won ? 'WON' : 'LOST', note });

/** Over 3 with exactly 3 is a push, which gives the pick back. */
function check(line: Line, value: number, note: string): Verdict {
  if (line.op === 'atLeast') return settle(value >= line.n, note);
  if (value === line.n) return { status: 'VOIDED', note: `${note}, right on the number` };
  return settle(line.op === 'over' ? value > line.n : value < line.n, note);
}

export async function gradePick(pick: PickToGrade, espn: Espn): Promise<Verdict> {
  const sport = leaguesFor(pick.sport);
  if (!sport) return admin('No stats for this sport');
  const claim = readClaim(pick.description, sport.family);
  if (!claim) return admin("Couldn't read this kind of bet");

  // Dated well before the pick was made: the slip was misread, and we'd check the wrong game
  if (pick.gameStartTime.getTime() < pick.createdAt.getTime() - MAX_GAME_AGE_MS) return admin('The game date looks wrong');

  if (claim.kind === 'finish') return gradeFinish(claim, pick, sport.leagues, espn);
  if (claim.kind === 'fight' || claim.kind === 'fightRounds') return gradeFight(claim, pick, sport.leagues, espn);
  if (sport.family === 'tennis') return gradeTennis(claim, pick, sport.leagues, espn);

  const games = await findGames(pick, sport.leagues, espn);
  if (games.length === 0) return admin('No matching game found');

  if (claim.kind === 'stat') return gradeStat(claim, games, sport.family, espn);
  if (claim.kind === 'doubles') return gradeDoubles(claim, games, espn);
  if (claim.kind === 'scorer') return gradeScorer(claim, games, sport.family, espn);
  if (claim.kind === 'teamTouchdown') return gradeTeamTouchdown(claim, games, espn);

  const [game, ...others] = games;
  if (others.length > 0) return admin('Could be more than one game');
  if (sport.family === 'soccer') return gradeSoccer(claim, game!, espn);
  return gradeTeams(claim, game!, sport.family);
}

// ── Finding the game ────────────────────────────────────────────────────────

/** Schools and countries go by their place; pro teams go by their nickname. */
type Naming = 'pro' | 'college' | 'soccer';
export const namingOf = (league: string): Naming => (league.startsWith('soccer') ? 'soccer' : league.includes('college') ? 'college' : 'pro');

const ANOTHER_SCHOOL_BEFORE = /\b(?:north|south|east|west|northern|southern|eastern|western|central|new)$/;
const ANOTHER_SCHOOL_AFTER = /^(?:state|tech|southern|am|a m|city|united)\b/;

/** Ways a team is written on slips: "SF 49ers", "Giants", "Ohio State", "USA". */
function aliases(team: Team, kind: Naming): string[] {
  const names = kind !== 'pro' ? [team.displayName, team.location, team.shortDisplayName] : [team.displayName, team.name];
  const all = names.flatMap((n) => (n ? [plain(n)] : [])).filter((n) => n.length > 2);
  if (all.includes('united states')) all.push('usa');
  if (all.includes('bosnia herzegovina')) all.push('bosnia');
  if (all.includes('ole miss')) all.push('mississippi rebels');
  return [...new Set(all)].sort((a, b) => b.length - a.length);
}

export function mentions(text: string, team: Team, kind: Naming): boolean {
  const t = plain(text);
  // "Seattle Defense", "Dallas -3.5": a city on its own is fine, "New York Mets" is not the Yankees
  const city = plain(team.location ?? '');
  if (kind === 'pro' && city && new RegExp(`(?:^| )${city}(?:$| (?:vs|moneyline|defense|d st|dst|win|wins|to win|\\d))`).test(t)) return true;
  return aliases(team, kind).some((alias) => {
    const at = ` ${t} `.indexOf(` ${alias} `);
    if (at < 0) return false;
    if (alias === plain(team.displayName) && alias.includes(' ') && kind !== 'soccer') return true;
    const before = t.slice(0, at).trim();
    const after = t.slice(at + alias.length).trim();
    return !ANOTHER_SCHOOL_BEFORE.test(before) && !ANOTHER_SCHOOL_AFTER.test(after);
  });
}

export const teamsOf = (game: GameEvent) => (game.competitions?.[0]?.competitors ?? []).flatMap((c) => (c.team ? [c.team] : []));
export const startOf = (game: GameEvent) => new Date(game.date).getTime();

/** The game a pick is about. Several only when the pick names no team and more than one starts then. */
export async function findGames(pick: PickToGrade, leagues: string[], espn: Espn): Promise<GameEvent[]> {
  const start = pick.gameStartTime.getTime();
  const days = [0, -1, 1].map((d) => new Date(start + d * 24 * HOUR));
  const boards = await Promise.all(leagues.flatMap((l) => days.map((d) => espn.events(l, d))));
  const games = [...new Map(boards.flat().map((g) => [g.id, g])).values()].filter((g) => Math.abs(startOf(g) - start) <= 30 * HOUR);
  const gap = (g: GameEvent) => Math.abs(startOf(g) - start);

  const named = games.map((g) => ({ g, n: teamsOf(g).filter((t) => mentions(pick.description, t, namingOf(g.league))).length }));
  const most = Math.max(0, ...named.map((x) => x.n));
  const matchup = /\s(?:vs\.?|v|@)\s/i.test(pick.description);
  if (matchup && most < 2) return [];
  if (most > 0) {
    const best = named.filter((x) => x.n === most).map((x) => x.g).sort((a, b) => gap(a) - gap(b));
    // Same teams on back-to-back days or a doubleheader: only the one that starts when the pick says
    if (best.length > 1 && gap(best[0]!) > 1.5 * HOUR) {
      const sameDay = best.filter((g) => todayET(new Date(g.date)) === todayET(pick.gameStartTime));
      return sameDay.length === 1 && pick.gameStartTime.getUTCHours() !== 0 ? sameDay : best;
    }
    return best.slice(0, 1);
  }
  // The pick only names a player: games starting then, or the rest of that day if the player isn't in one of them
  return games.filter((g) => gap(g) <= 12 * HOUR).sort((a, b) => gap(a) - gap(b));
}

// ── Player stats ────────────────────────────────────────────────────────────

export interface Line_ {
  name: string;
  id: string;
  teamId: string;
  played: boolean;
  /** "rushing.YDS" -> "94" */
  stats: Map<string, string>;
}

export function playersIn(summary: Summary): Line_[] {
  const players = new Map<string, Line_>();
  for (const side of summary.boxscore?.players ?? []) {
    for (const group of side.statistics) {
      for (const a of group.athletes ?? []) {
        const p = players.get(a.athlete.id) ?? { name: a.athlete.displayName, id: a.athlete.id, teamId: side.team.id, played: false, stats: new Map() };
        if (!a.didNotPlay && a.stats.length > 0) p.played = true;
        group.labels.forEach((label, i) => {
          const value = a.stats[i];
          if (value !== undefined) p.stats.set(`${group.name ?? group.type ?? ''}.${label}`, value);
        });
        players.set(a.athlete.id, p);
      }
    }
  }
  for (const side of summary.rosters ?? []) {
    for (const a of side.roster ?? []) {
      if (players.has(a.athlete.id) || !a.stats?.some((s) => s.name === 'appearances')) continue;
      const stats = new Map(a.stats.map((s) => [`soccer.${s.name}`, String(s.value)]));
      players.set(a.athlete.id, { name: a.athlete.displayName, id: a.athlete.id, teamId: side.team.id, played: Number(stats.get('soccer.appearances')) > 0, stats });
    }
  }
  return [...players.values()];
}

export const LABELS: Record<Stat, string> = {
  passYds: 'passing yards', rushYds: 'rushing yards', recYds: 'receiving yards', rushRecYds: 'rushing and receiving yards',
  passRushYds: 'passing and rushing yards', receptions: 'receptions', passTds: 'passing TDs', rushTds: 'rushing TDs', recTds: 'receiving TDs',
  completions: 'completions', passAttempts: 'pass attempts', carries: 'carries', sacks: 'sacks', touchdowns: 'TDs',
  points: 'points', rebounds: 'rebounds', assists: 'assists', steals: 'steals', blocks: 'blocks', threes: 'threes',
  pra: 'points, rebounds and assists', pr: 'points and rebounds', pa: 'points and assists', ra: 'rebounds and assists',
  goals: 'goals', goalsAssists: 'goals and assists', shotsOnGoal: 'shots on goal', shots: 'shots', saves: 'saves',
  homeRuns: 'home runs', hits: 'hits', runs: 'runs', rbis: 'RBIs', hitsRunsRbis: 'hits, runs and RBIs', strikeouts: 'strikeouts',
  totalBases: 'total bases', stolenBases: 'stolen bases', extraBaseHits: 'extra-base hits', singles: 'singles', doubles: 'doubles',
  triples: 'triples', walks: 'walks',
};
const ONE: Partial<Record<Stat, string>> = {
  touchdowns: 'TD', passTds: 'passing TD', rushTds: 'rushing TD', recTds: 'receiving TD', receptions: 'reception', sacks: 'sack', goals: 'goal',
  assists: 'assist', points: 'point', homeRuns: 'home run', hits: 'hit', runs: 'run', rbis: 'RBI', strikeouts: 'strikeout', stolenBases: 'stolen base',
  totalBases: 'total base', extraBaseHits: 'extra-base hit', threes: 'three', shots: 'shot', walks: 'walk', shotsOnGoal: 'shot on goal',
};
export const say = (n: number, stat: Stat) => `${n} ${n === 1 ? (ONE[stat] ?? LABELS[stat]) : LABELS[stat]}`;

const isTouchdown = (p: Play) => /touchdown|reception|return/i.test(p.type.text ?? '') || p.type.abbreviation === 'TD';
/**
 * "Joe Burrow 5 Yd Rush (Kick)" -> "Joe Burrow".
 * During a game the feed shortens it: "D. Clark run for 6 yds, for a TD", "A. Philo pass to D. Wilson for 9 yds".
 * That is good enough to follow along when one player fits, but never to settle: the full name comes later.
 */
export function touchdownScorer(p: Play, s: Summary): string | null {
  const text = (p.text ?? '').split('(')[0]!;
  const full = /^(.+?)\s+-?\d+\s+(?:yd|yard)/i.exec(text)?.[1];
  if (full && !/^\p{L}\.\s/u.test(full) && !/\s(?:run|rush|pass|return|for|to)\b/.test(full)) return full;
  if (s.header.competitions[0]?.status.type.completed !== false) return null;
  const live = /\bpass(?: complete)? to (.+?) for\b/i.exec(text)?.[1] ?? /^(.+?) (?:run|rush) for\b/i.exec(text)?.[1];
  return live ? (findPerson(live, playersIn(s), (x) => x.name)?.name ?? null) : null;
}
const touchdowns = (s: Summary) => (s.scoringPlays ?? []).filter(isTouchdown);

/** A player's number for a stat, or null when the box score can't answer. */
export function readStat(p: Line_, stat: Stat, s: Summary, family: Family, claim: { firstHalf?: boolean; extraTime?: boolean }): number | null {
  // In football a missing group means zero: a receiver with no carries has no rushing line
  const num = (key: string, part = 0): number | null => {
    const raw = p.stats.get(key);
    if (raw === undefined) return family === 'football' ? 0 : null;
    const n = Number(raw.split(/[/-](?=\d)/)[part] ?? raw);
    return Number.isFinite(n) ? n : null;
  };
  const sum = (...values: (number | null)[]) => (values.some((v) => v === null) ? null : values.reduce<number>((a, b) => a + b!, 0));

  if (family === 'football') {
    if (stat === 'touchdowns') {
      const plays = touchdowns(s).filter((t) => !claim.firstHalf || t.period.number <= 2);
      if (!s.scoringPlays || plays.some((t) => !touchdownScorer(t, s))) return null;
      return plays.filter((t) => findPerson(touchdownScorer(t, s)!, [p], (x) => x.name)).length;
    }
    // Only quarterbacks have a passing line; without one this may be a different player of the same name
    if (/^(?:pass|completions)/.test(stat) && ![...p.stats.keys()].some((k) => k.startsWith('passing.'))) return null;
    const keys: Partial<Record<Stat, [string, number?]>> = {
      passYds: ['passing.YDS'], rushYds: ['rushing.YDS'], recYds: ['receiving.YDS'], receptions: ['receiving.REC'], passTds: ['passing.TD'],
      rushTds: ['rushing.TD'], recTds: ['receiving.TD'], completions: ['passing.C/ATT', 0], passAttempts: ['passing.C/ATT', 1],
      carries: ['rushing.CAR'], sacks: ['defensive.SACKS'],
    };
    if (stat === 'rushRecYds') return sum(num('rushing.YDS'), num('receiving.YDS'));
    if (stat === 'passRushYds') return sum(num('passing.YDS'), num('rushing.YDS'));
    const key = keys[stat];
    return key ? num(...key) : null;
  }

  if (family === 'basketball') {
    const [pts, reb, ast] = [num('.PTS'), num('.REB'), num('.AST')];
    switch (stat) {
      case 'points': return pts;
      case 'rebounds': return reb;
      case 'assists': return ast;
      case 'pra': return sum(pts, reb, ast);
      case 'pr': return sum(pts, reb);
      case 'pa': return sum(pts, ast);
      case 'ra': return sum(reb, ast);
      case 'steals': return num('.STL');
      case 'blocks': return num('.BLK');
      case 'threes': return num('.3PT', 0);
      default: return null;
    }
  }

  if (family === 'hockey') {
    const get = (label: string) => num(`forwards.${label}`) ?? num(`defenses.${label}`) ?? num(`skaters.${label}`);
    switch (stat) {
      case 'goals': return get('G');
      case 'assists': return get('A');
      case 'points': return sum(get('G'), get('A'));
      case 'shotsOnGoal': return get('S');
      case 'saves': return num('goalies.SV');
      default: return null;
    }
  }

  if (family === 'baseball') {
    if (stat === 'strikeouts') return num('pitching.K');
    const [h, r, rbi, hr] = [num('batting.H'), num('batting.R'), num('batting.RBI'), num('batting.HR')];
    const plays = (test: RegExp) =>
      s.plays
        ? s.plays.filter((x) => x.type.type === 'play-result' && test.test(x.alternativeType?.type ?? '') && x.participants?.some((a) => a.type === 'batter' && a.athlete?.id === p.id)).length
        : null;
    const [doubles, triples] = [plays(/^(?:ground-rule-)?double$/), plays(/^triple$/)];
    switch (stat) {
      case 'hits': return h;
      case 'runs': return r;
      case 'rbis': return rbi;
      case 'homeRuns': return hr;
      case 'walks': return num('batting.BB');
      case 'hitsRunsRbis': return sum(h, r, rbi);
      case 'doubles': return doubles;
      case 'triples': return triples;
      case 'extraBaseHits': return sum(doubles, triples, hr);
      case 'singles': return h === null || hr === null || doubles === null || triples === null ? null : h - doubles - triples - hr;
      case 'totalBases': return h === null || hr === null || doubles === null || triples === null ? null : h + doubles + 2 * triples + 3 * hr;
      case 'stolenBases': {
        if (!s.plays) return null;
        const last = plain(p.name).replace(/ (jr|sr|ii|iii)$/, '').split(' ').at(-1)!;
        return s.plays.filter((x) => x.type.type === 'stolen-base' && hasWords(plain(x.text ?? ''), last) && x.participants?.some((a) => a.athlete?.id === p.id)).length;
      }
      default: return null;
    }
  }

  if (family === 'soccer') {
    // Unless the pick says so, soccer bets are settled on 90 minutes
    const late = (s.keyEvents ?? []).some((e) => e.period.number > 2);
    const goals = (extra: boolean) => soccerGoals(s, extra).filter((g) => g.participants?.[0]?.athlete?.id === p.id).length;
    if (stat === 'goals') return claim.extraTime || goals(true) === goals(false) ? goals(true) : null;
    if (late && !claim.extraTime) return null;
    const get = (name: string) => num(`soccer.${name}`);
    switch (stat) {
      case 'assists': return get('goalAssists');
      case 'goalsAssists': return sum(get('totalGoals'), get('goalAssists'));
      case 'shotsOnGoal': return get('shotsOnTarget');
      case 'shots': return get('totalShots');
      default: return null;
    }
  }
  return null;
}

const soccerGoals = (s: Summary, extraTime: boolean) =>
  (s.keyEvents ?? []).filter((e) => e.scoringPlay && !e.shootout && !/own/i.test(e.type.type ?? '') && (extraTime || e.period.number <= 2));

type Found = { game: GameEvent; summary: Summary; player: Line_ } | { stop: Verdict };

/** Looks through the games in order, nearest start first, for one player. */
async function findPlayer(name: string, games: GameEvent[], family: Family, espn: Espn): Promise<Found> {
  let unfinished = false;
  // The pick's own start time first; the rest of the day only if they aren't there
  for (const game of games.slice(0, 40)) {
    if (!isOver(game)) {
      if (isLive(game)) unfinished = true;
      continue;
    }
    // The nearest game isn't over, so they may be in that one
    if (unfinished) break;
    const summary = await espn.summary(game);
    const player = findPerson(name, playersIn(summary), (p) => p.name);
    const again = games.some((g) => g !== game && g.name === game.name);
    if (player && again) return { stop: admin('Could be either game of a doubleheader') };
    if (player) return player.played ? { game, summary, player } : { stop: admin(`${player.name} didn't play`) };
    if (family === 'football' && games.length === 1) {
      const last = plain(name).replace(/ (jr|sr|ii|iii|iv)$/, '').split(' ').at(-1)!;
      const sides = await Promise.all(
        teamsOf(game).map(async (t) => ({ id: t.id, names: await espn.played(game, t.id).catch(() => [] as string[]) }))
      );
      const hits = sides.flatMap((t) => t.names.filter((n) => plain(n).replace(/ (jr|sr|ii|iii|iv)$/, '').split(' ').at(-1) === last).map(() => t.id));
      if (hits.length === 1) return { game, summary, player: { name, id: '', teamId: hits[0]!, played: true, stats: new Map() } };
    }
  }
  return { stop: unfinished ? { status: 'WAIT' } : admin(`No stats found for ${name}`) };
}

export const isOver = (game: { status: GameEvent['status'] }) => game.status.type.completed && !/postpon|cancel|suspend|abandon|forfeit/i.test(game.status.type.name);
export const isLive = (game: { status: GameEvent['status'] }) => !/postpon|cancel|suspend|abandon|forfeit/i.test(game.status.type.name) && !game.status.type.completed;

async function gradeStat(claim: Extract<Claim, { kind: 'stat' }>, games: GameEvent[], family: Family, espn: Espn): Promise<Verdict> {
  let total = 0;
  const parts: string[] = [];
  for (const name of claim.players) {
    const found = await findPlayer(name, games, family, espn);
    if ('stop' in found) return found.stop;
    const value = readStat(found.player, claim.stat, found.summary, family, claim);
    if (value === null) return admin(`No ${LABELS[claim.stat]} listed for ${name}`);
    total += value;
    parts.push(`${found.player.name}: ${say(value, claim.stat)}${claim.firstHalf ? ' in the 1st half' : ''}`);
  }
  return check(claim.line, total, parts.join(', '));
}

async function gradeDoubles(claim: Extract<Claim, { kind: 'doubles' }>, games: GameEvent[], espn: Espn): Promise<Verdict> {
  const found = await findPlayer(claim.player, games, 'basketball', espn);
  if ('stop' in found) return found.stop;
  const stats: Stat[] = ['points', 'rebounds', 'assists', 'steals', 'blocks'];
  const values = stats.map((s) => readStat(found.player, s, found.summary, 'basketball', {}));
  if (values.some((v) => v === null)) return admin(`Stats are missing for ${claim.player}`);
  const tens = values.filter((v) => v! >= 10).length;
  return settle(tens >= claim.categories, `${found.player.name}: ${values.slice(0, 3).map((v, i) => say(v!, stats[i]!)).join(', ')}`);
}

/** Who scored first or last, so far or in the end. Known with no scorer: nobody has. */
export function scorerIn(claim: Extract<Claim, { kind: 'scorer' }>, s: Summary, family: Family): { known: boolean; scorer: string | null } {
  const pickOut = <T>(list: T[]) => (claim.order === 'first' ? list[0] : list.at(-1));

  let scorer: string | null = null;
  let known = false;
  if (claim.what === 'touchdown' && family === 'football' && s.scoringPlays) {
    const play = pickOut(touchdowns(s));
    scorer = play ? touchdownScorer(play, s) : null;
    known = !play || scorer !== null;
  } else if (claim.what === 'goal' && family === 'hockey' && s.plays) {
    const play = pickOut(s.plays.filter((p) => p.scoringPlay && p.period.number <= 4));
    scorer = play?.participants?.find((p) => p.type === 'scorer')?.athlete?.displayName ?? null;
    known = !play || scorer !== null;
  } else if (claim.what === 'goal' && family === 'soccer' && s.keyEvents) {
    const play = pickOut(soccerGoals(s, claim.extraTime === true));
    scorer = play?.participants?.[0]?.athlete?.displayName ?? null;
    known = !play || scorer !== null;
  } else if ((claim.what === 'basket' || claim.what === 'point') && family === 'basketball' && s.plays) {
    const play = pickOut(s.plays.filter((p) => p.scoringPlay && (claim.what === 'point' || !/free throw/i.test(`${p.type.text} ${p.text}`))));
    const id = play?.participants?.[0]?.athlete?.id;
    scorer = playersIn(s).find((p) => p.id === id)?.name ?? null;
    known = scorer !== null;
  }
  return { known, scorer };
}

async function gradeScorer(claim: Extract<Claim, { kind: 'scorer' }>, games: GameEvent[], family: Family, espn: Espn): Promise<Verdict> {
  const found = await findPlayer(claim.player, games, family, espn);
  if ('stop' in found) return found.stop;
  const { summary, player } = found;
  const { known, scorer } = scorerIn(claim, summary, family);
  if (!known) return admin(`The ${claim.order} ${claim.what} isn't listed`);
  const what = claim.what === 'touchdown' ? 'TD' : claim.what;
  if (scorer === null) return settle(false, `No ${what} was scored`);
  return settle(findPerson(scorer, [player], (p) => p.name) !== null, `${claim.order === 'first' ? 'First' : 'Last'} ${what}: ${scorer}`);
}

/** Touchdowns a team's defense or special teams scored. */
export const returnTouchdowns = (s: Summary, teamId: string): Play[] =>
  (s.scoringPlays ?? []).filter((p) => p.team?.id === teamId && /\b(?:interception|fumble|punt|kickoff|kick|field goal)\b.*\b(?:return|recovery)\b/i.test(p.text?.split('(')[0] ?? ''));

async function gradeTeamTouchdown(claim: Extract<Claim, { kind: 'teamTouchdown' }>, games: GameEvent[], espn: Espn): Promise<Verdict> {
  const game = games.length === 1 ? games[0]! : null;
  if (!game) return admin('Could be more than one game');
  if (!isOver(game)) return isLive(game) ? { status: 'WAIT' } : admin('The game was called off');
  const teams = teamsOf(game).filter((t) => mentions(claim.team, t, namingOf(game.league)));
  if (teams.length !== 1) return admin("Couldn't tell which team");
  const s = await espn.summary(game);
  if (!s.scoringPlays) return admin('No scoring plays listed');
  const scored = returnTouchdowns(s, teams[0]!.id);
  return settle(scored.length > 0, scored[0]?.text ? `D/ST TD: ${scored[0].text}` : `${teams[0]!.displayName}: no D/ST TD`);
}

// ── Teams ───────────────────────────────────────────────────────────────────

/** Books settle soccer on 90 minutes, but slips rarely say so. When extra time changes the answer, an admin decides. */
async function gradeSoccer(claim: Claim, game: GameEvent, espn: Espn): Promise<Verdict> {
  if (!isOver(game)) return isLive(game) ? { status: 'WAIT' } : admin('The game was called off');
  const comp = (await espn.summary(game)).header.competitions[0];
  const regular = gradeTeams(claim, game, 'soccer', comp);
  if (!/AET|PEN/.test(game.status.type.name) || claim.kind === 'draw' || (claim.kind === 'win' && (claim.advance || claim.half))) return regular;
  const full = gradeTeams(claim, game, 'soccer', comp, true);
  return full.status === regular.status ? regular : admin('Extra time changed the result');
}

function gradeTeams(claim: Claim, game: GameEvent, family: Family, comp = game.competitions?.[0], extraTime = false): Verdict {
  if (!comp) return admin('No score listed');
  if (!isOver(game)) return isLive(game) ? { status: 'WAIT' } : admin('The game was called off');

  if (claim.kind === 'all') {
    const legs = claim.claims.map((c) => gradeTeams(c, game, family, comp, extraTime));
    const lost = legs.find((v) => v.status === 'LOST');
    if (lost) return lost;
    const stuck = legs.find((v) => v.status !== 'WON');
    if (stuck) return stuck.status === 'VOIDED' ? admin('One part landed right on the number') : stuck;
    return settle(true, legs.flatMap((v) => ('note' in v ? [v.note] : []))[0]!);
  }

  const [a, b] = comp.competitors;
  if (!a?.team || !b?.team) return admin('No score listed');
  const periods = (c: Competitor, n: number) => (c.linescores && c.linescores.length >= n ? c.linescores.slice(0, n).reduce((t, l) => t + Number(l.displayValue ?? l.value), 0) : NaN);
  // Soccer bets are settled on 90 minutes; everything else includes overtime
  const half = claim.kind === 'win' && claim.half;
  const points = (c: Competitor) => (half ? periods(c, family === 'soccer' ? 1 : 2) : family === 'soccer' && !extraTime ? periods(c, 2) : Number(c.score));
  if ([a, b].some((c) => !Number.isFinite(points(c)))) return admin('No score listed');
  const score = `${a.team.shortDisplayName ?? a.team.displayName} ${points(a)}, ${b.team.shortDisplayName ?? b.team.displayName} ${points(b)}${half ? ' at the half' : ''}`;

  if (claim.kind === 'draw') {
    // A draw means level when regular time ran out, whatever happened in overtime
    const regular = { soccer: 2, hockey: 3, football: 4, basketball: 4 }[family as string];
    const [x, y] = [a, b].map((c) => (regular ? periods(c, regular) : NaN));
    if (!Number.isFinite(x! + y!)) return admin('No score listed');
    return settle(x === y, `${a.team.shortDisplayName ?? a.team.displayName} ${x}, ${b.team.shortDisplayName ?? b.team.displayName} ${y} after regular time`);
  }
  if (claim.kind === 'total') return check(claim.line, points(a) + points(b), `${points(a) + points(b)} total: ${score}`);
  if (claim.kind !== 'win' && claim.kind !== 'spread' && claim.kind !== 'correctScore') return admin("Couldn't read this kind of bet");

  const sides = [a, b].filter((c) => mentions(claim.side, c.team!, namingOf(game.league)));
  if (sides.length !== 1) return admin("Couldn't tell which team");
  const mine = sides[0]!;
  const other = mine === a ? b : a;
  const margin = points(mine) - points(other);

  if (claim.kind === 'correctScore') return settle(points(mine) === claim.score[0] && points(other) === claim.score[1], score);
  if (claim.kind === 'spread') {
    const cover = margin + claim.n;
    return cover === 0 ? { status: 'VOIDED', note: `${score}, right on the number` } : settle(cover > 0, score);
  }
  if (claim.advance) {
    if (mine.advance === undefined && mine.winner === undefined) return admin('No winner listed');
    return settle(mine.advance ?? mine.winner ?? false, `${score}`);
  }
  if (margin === 0) return family === 'soccer' ? settle(false, `${score}, a draw`) : { status: 'VOIDED', note: `${score}, a tie` };
  return settle(margin > 0, score);
}

// ── Fights, tennis, golf and racing ─────────────────────────────────────────

const athleteName = (c: Competitor) => c.athlete?.displayName ?? '';

async function nearby(leagues: string[], start: Date, espn: Espn): Promise<GameEvent[]> {
  const days = [0, -1, 1].map((d) => new Date(start.getTime() + d * 24 * HOUR));
  // One tour being unavailable shouldn't hide the others
  const boards = await Promise.all(leagues.flatMap((l) => days.map((d) => espn.events(l, d).catch(() => [] as GameEvent[]))));
  return [...new Map(boards.flat().map((e) => [`${e.league}:${e.id}`, e])).values()];
}

async function gradeFight(claim: Extract<Claim, { kind: 'fight' | 'fightRounds' }>, pick: PickToGrade, leagues: string[], espn: Espn): Promise<Verdict> {
  const text = plain(pick.description);
  const bouts = (await nearby(leagues, pick.gameStartTime, espn)).flatMap((e) => e.competitions ?? []);
  const lastName = (c: Competitor) => plain(athleteName(c)).split(' ').at(-1)!;
  const named = (c: Competitor) => hasWords(text, lastName(c));
  const both = bouts.filter((b) => b.competitors.length === 2 && b.competitors.every(named));
  const matches = both.length > 0 ? both : / vs /.test(` ${text} `) ? [] : bouts.filter((b) => findPerson(claim.kind === 'fight' ? claim.side : '', b.competitors, athleteName));
  if (matches.length !== 1) return admin('No matching fight found');
  const bout = matches[0]!;
  if (!isOver(bout)) return isLive(bout) ? { status: 'WAIT' } : admin('The fight was called off');

  const winner = bout.competitors.find((c) => c.winner);
  const how = (bout.details ?? []).map((d) => d.type?.text ?? '').find((t) => /winner/i.test(t)) ?? '';
  const method = /kotko|ko\/tko/i.test(how) ? 'ko' : /submission/i.test(how) ? 'submission' : /decision/i.test(how) ? 'decision' : null;
  const { period } = bout.status;

  if (claim.kind === 'fightRounds') {
    const [min, sec] = (bout.status.displayClock ?? '').split(':').map(Number);
    if (min === undefined || sec === undefined || !Number.isFinite(min + sec)) return admin('No finish time listed');
    return check(claim.line, period - 1 + (min * 60 + sec) / 300, `Ended ${min}:${String(sec).padStart(2, '0')} of round ${period}`);
  }
  if (!winner) return admin('No winner listed');
  const mine = findPerson(claim.side, bout.competitors, athleteName) ?? bout.competitors.filter((c) => hasWords(plain(claim.side), lastName(c)))[0];
  if (!mine) return admin("Couldn't tell which fighter");
  const by = { ko: 'KO/TKO', submission: 'submission', decision: 'decision' };
  const note = `${athleteName(winner)} won${method ? ` by ${by[method]}` : ''}${method === 'decision' ? '' : `, round ${period}`}`;
  if (mine !== winner) return settle(false, note);
  if (claim.methods.length > 0 && !method) return admin("How the fight ended isn't listed");
  return settle((claim.methods.length === 0 || claim.methods.includes(method!)) && (claim.round === undefined || claim.round === period), note);
}

async function gradeTennis(claim: Claim, pick: PickToGrade, leagues: string[], espn: Espn): Promise<Verdict> {
  if (claim.kind !== 'win') return admin("Couldn't read this kind of bet");
  const text = plain(pick.description);
  const lastName = (c: Competitor) => plain(athleteName(c)).split(' ').at(-1)!;
  const all: Competition[] = (await nearby(leagues, pick.gameStartTime, espn)).flatMap((e) => (e.groupings ?? []).flatMap((g) => g.competitions));
  const matches = [...new Map(all.map((m) => [m.id, m])).values()].filter(
    (m) =>
      m.competitors.length === 2 &&
      m.competitors.every((c) => athleteName(c) !== '' && hasWords(text, lastName(c))) &&
      Math.abs(new Date(m.date ?? 0).getTime() - pick.gameStartTime.getTime()) < 48 * HOUR
  );
  if (matches.length !== 1) return admin('No matching match found');
  const match = matches[0]!;
  if (!isOver(match)) return isLive(match) ? { status: 'WAIT' } : admin('The match was called off');
  const winner = match.competitors.find((c) => c.winner);
  const mine = match.competitors.filter((c) => hasWords(plain(claim.side), lastName(c)));
  if (!winner || mine.length !== 1) return admin("Couldn't tell who won");
  if (/retire|walkover/i.test(match.status.type.name)) return admin('A player retired');
  return settle(mine[0] === winner, `${athleteName(winner)} won`);
}

/** Words that don't tell one tournament from another. */
const GENERIC = new Set('the pga tour championship open tournament classic invitational winner outright race series cup nascar top finish live to win ties including incl presented by golf lpga lap'.split(' '));

async function gradeFinish(claim: Extract<Claim, { kind: 'finish' }>, pick: PickToGrade, leagues: string[], espn: Espn): Promise<Verdict> {
  const events = (await nearby(leagues, pick.gameStartTime, espn)).filter((e) => e.competitions?.[0]?.competitors && findPerson(claim.player, e.competitions[0].competitors, athleteName));
  if (events.length === 0) return admin(`No event found with ${claim.player}`);
  // Two events in reach (one ending, one starting): the one the pick names
  const words = new Set(plain(pick.description).split(' '));
  const shared = (e: GameEvent) => plain(e.name).split(' ').filter((w) => words.has(w) && !GENERIC.has(w)).length;
  const text = plain(pick.description);
  const exact = events.filter((e) => hasWords(text, plain(e.name).replace(/^the /, '')));
  const named = exact.length > 0 ? exact : events.filter((e) => shared(e) > 0);
  const choices = named.length > 0 ? named : events;
  if (choices.length !== 1) return admin('Could be more than one event');
  const event = choices[0]!;
  const comp = event.competitions![0]!;
  if (!isOver(event)) return isLive(event) ? { status: 'WAIT' } : admin('The event was called off');

  let field = [...comp.competitors].sort((x, y) => (x.order ?? 999) - (y.order ?? 999));
  if (claim.without) {
    const out = findPerson(claim.without, field, athleteName);
    if (!out) return admin(`${claim.without} isn't in the results`);
    field = field.filter((c) => c !== out);
  }
  const me = findPerson(claim.player, field, athleteName)!;
  const at = field.indexOf(me);
  // Tied players share the best place, except first: level on score there means a lost playoff
  let place = at;
  if (claim.top > 1 || claim.without) while (place > 0 && me.score !== undefined && field[place - 1]!.score === me.score) place--;
  const tied = claim.without && place === 0 && field.filter((c) => c.score === me.score).length > 1 && me.score !== undefined;
  if (tied) return admin('Tied for first');
  if (place === 0 && at > 0) place = 1;
  const place1 = place + 1;
  const suffix = place1 % 100 >= 11 && place1 % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][place1 % 10] ?? 'th');
  return settle(place1 <= claim.top, `${athleteName(me)} finished ${place1}${suffix}${claim.without ? ` without ${claim.without}` : ''}`);
}
