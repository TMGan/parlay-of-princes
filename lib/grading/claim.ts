/**
 * Reads a pick's wording into something that can be checked against real stats.
 * Strict on purpose: anything it doesn't fully understand returns null and is
 * left for an admin, because a wrong result is worse than a late one.
 */
export type Line = { op: 'atLeast' | 'over' | 'under'; n: number };

export type Stat =
  | 'passYds' | 'rushYds' | 'recYds' | 'rushRecYds' | 'passRushYds' | 'receptions' | 'passTds' | 'rushTds' | 'recTds'
  | 'completions' | 'passAttempts' | 'carries' | 'sacks' | 'touchdowns'
  | 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'threes' | 'pra' | 'pr' | 'pa' | 'ra'
  | 'goals' | 'goalsAssists' | 'shotsOnGoal' | 'shots' | 'saves'
  | 'homeRuns' | 'hits' | 'runs' | 'rbis' | 'hitsRunsRbis' | 'strikeouts' | 'totalBases' | 'stolenBases' | 'extraBaseHits'
  | 'singles' | 'doubles' | 'triples' | 'walks';

export type Claim =
  | { kind: 'stat'; players: string[]; stat: Stat; line: Line; firstHalf?: boolean; extraTime?: boolean }
  | { kind: 'teamTouchdown'; team: string }
  | { kind: 'scorer'; player: string; order: 'first' | 'last'; what: 'touchdown' | 'goal' | 'basket' | 'point'; extraTime?: boolean }
  | { kind: 'doubles'; player: string; categories: 2 | 3 }
  | { kind: 'win'; side: string; half?: boolean; advance?: boolean }
  | { kind: 'draw' }
  | { kind: 'spread'; side: string; n: number }
  | { kind: 'total'; line: Line }
  | { kind: 'correctScore'; side: string; score: [number, number] } // side's points first
  | { kind: 'fight'; side: string; methods: ('ko' | 'submission' | 'decision')[]; round?: number }
  | { kind: 'fightRounds'; line: Line }
  | { kind: 'finish'; player: string; top: number; without?: string }
  | { kind: 'all'; claims: Claim[] };

export type Family = 'football' | 'basketball' | 'baseball' | 'hockey' | 'soccer' | 'mma' | 'golf' | 'racing' | 'tennis';

const STATS: Partial<Record<Family, [RegExp, Stat][]>> = {
  football: [
    [/rush(?:ing)?\s*(?:\+|&|and)\s*rec(?:eiving)?\s+(?:yards|yds)/i, 'rushRecYds'],
    [/pass(?:ing)?\s*(?:\+|&|and)\s*rush(?:ing)?\s+(?:yards|yds)/i, 'passRushYds'],
    [/pass(?:ing)?\s+(?:touchdowns?|tds?)/i, 'passTds'],
    [/rush(?:ing)?\s+(?:touchdowns?|tds?)/i, 'rushTds'],
    [/rec(?:eiving)?\s+(?:touchdowns?|tds?)/i, 'recTds'],
    [/pass(?:ing)?\s+(?:yards|yds)/i, 'passYds'],
    [/rush(?:ing)?\s+(?:yards|yds)/i, 'rushYds'],
    [/rec(?:eiving)?\s+(?:yards|yds)/i, 'recYds'],
    [/passing\s+completions?|completions/i, 'completions'],
    [/passing\s+attempts?/i, 'passAttempts'],
    [/rushing\s+attempts?|carries/i, 'carries'],
    [/receptions?/i, 'receptions'],
    [/(?:total\s+)?sacks/i, 'sacks'],
    [/touchdowns?|tds?/i, 'touchdowns'],
  ],
  basketball: [
    [/(?:points|pts)\s*\+\s*(?:rebounds|rebs?)\s*\+\s*(?:assists|asts?)|\bPRA\b/i, 'pra'],
    [/(?:points|pts)\s*\+\s*(?:rebounds|rebs?)/i, 'pr'],
    [/(?:points|pts)\s*\+\s*(?:assists|asts?)/i, 'pa'],
    [/(?:rebounds|rebs?)\s*\+\s*(?:assists|asts?)/i, 'ra'],
    [/(?:made\s+)?(?:three[- ]pointers?|3[- ]pointers?|threes|3s)(?:\s+made)?/i, 'threes'],
    [/points|pts/i, 'points'],
    [/rebounds|rebs/i, 'rebounds'],
    [/assists|asts/i, 'assists'],
    [/steals/i, 'steals'],
    [/blocks/i, 'blocks'],
  ],
  baseball: [
    [/hits?\s*\+\s*runs?\s*\+\s*rbis?/i, 'hitsRunsRbis'],
    [/extra[- ]base\s+hits?/i, 'extraBaseHits'],
    [/home\s*runs?|homers?|\bHRs?\b/i, 'homeRuns'],
    [/total\s+bases/i, 'totalBases'],
    [/stolen\s+bases?/i, 'stolenBases'],
    [/strikeouts?(?:\s+thrown)?/i, 'strikeouts'],
    [/\brbis?\b/i, 'rbis'],
    [/singles?/i, 'singles'],
    [/doubles?/i, 'doubles'],
    [/triples?/i, 'triples'],
    [/walks?/i, 'walks'],
    [/hits?/i, 'hits'],
    [/runs?/i, 'runs'],
  ],
  hockey: [
    [/shots\s+on\s+goal/i, 'shotsOnGoal'],
    [/goals?/i, 'goals'],
    [/assists?/i, 'assists'],
    [/points?/i, 'points'],
    [/saves/i, 'saves'],
  ],
  soccer: [
    [/shots\s+on\s+(?:target|goal)/i, 'shotsOnGoal'],
    [/score\s+or\s+assist/i, 'goalsAssists'],
    [/shots/i, 'shots'],
    [/goal\s?scorer|goals?/i, 'goals'],
    [/assists?/i, 'assists'],
  ],
};

const LINE = /\b(over|under)\s*(\d+(?:\.\d+)?)(\+?)|\b(\d+)\s*(?:\+|or\s+more)(?=\s|$)/i;

function readLine(text: string): { line: Line; rest: string } | null {
  const m = LINE.exec(text);
  if (!m) return null;
  const rest = text.replace(m[0], ' ');
  if (LINE.test(rest)) return null; // two numbers: not a simple pick
  if (m[4]) return { line: { op: 'atLeast', n: Number(m[4]) }, rest };
  if (m[3]) return m[1]!.toLowerCase() === 'over' ? { line: { op: 'atLeast', n: Number(m[2]) }, rest } : null;
  return { line: { op: m[1]!.toLowerCase() as 'over' | 'under', n: Number(m[2]) }, rest };
}

const FILLER = /\b(?:to|hit|hits|record|score|scores|player|yes|alternate|alt|total|combined|thrown|made|a|an|over|the|of|any\s*time|scorer|live|prop|in|game)\b/gi;

/** What is left once the bet's own words are gone has to look like names, or we didn't understand it. */
function readNames(text: string): string[] | null {
  const names = text
    .replace(/\(\s*\)/g, ' ')
    .split(/\s*(?:&|\band\b)\s*/i)
    .map((n) => n.replace(FILLER, ' ').replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim());
  const ok = (n: string) => /^\p{Lu}[\p{L}.'’-]*(?: (?:\p{Lu}[\p{L}.'’-]*|de|da|van|von|der|la|le|st\.?|del|den|di))+$/u.test(n);
  return names.length > 0 && names.every(ok) ? names : null;
}

const one = (names: string[] | null) => (names?.length === 1 ? names[0]! : null);

export function readClaim(description: string, family: Family): Claim | null {
  let text = description.replace(/\s+/g, ' ').replace(/\((?:parlay leg|world cup[^)]*)\)/gi, '').trim();
  const extraTime = /\(?incl?(?:uding|\.)?\s+(?:extra time|OT)\)?/i.test(text);
  text = text.replace(/\(incl?(?:uding|\.)?\s+(?:extra time|ties|OT)\)/gi, '').trim();

  if (family === 'golf' || family === 'racing') return readFinish(text);
  if (family === 'mma') return readFight(text);

  // "Sun Win + Sun Win 1st Half + Over 173.5 Total Points": every part has to hit
  const afterDash = text.split(/\s[—–-]\s/).at(-1)!;
  if (/\bwins?\b.*\+\s|\+\s.*\bwins?\b/i.test(afterDash) && !/\d\+/.test(afterDash)) {
    const claims = afterDash.split(/\s\+\s/).map((part) => readTeamBet(part, extraTime));
    return claims.every((c) => c !== null) ? { kind: 'all', claims: claims as Claim[] } : null;
  }

  const firstHalf = /\b(?:1st|first)\s+half\b/i.test(text);
  if (/\b(?:1st|2nd|3rd|4th|first|second|third)\s+(?:quarter|period|inning|half|\d)|\beach\b|\bevery\b|longest|\bsgp\b|stage of/i.test(firstHalf ? text.replace(/\b(?:1st|first)\s+half\b/i, '') : text)) {
    return null;
  }
  if (firstHalf && !(family === 'football' && /td|touchdown/i.test(text))) return null;

  return readPlayerBet(text, family, firstHalf, extraTime) ?? (firstHalf ? null : readTeamBet(text, extraTime));
}

function readPlayerBet(text: string, family: Family, firstHalf: boolean, extraTime: boolean): Claim | null {
  // The bet comes first; the matchup follows a dash or a comma, or "vs"/"@"
  const head = text
    .split(/\s[—–-]\s|,\s/)[0]!
    .replace(/\s(?:vs\.?|@)\s.*$/i, '')
    .trim();

  if (family === 'football') {
    const defense = /^(.*?)\s+(?:D\/ST|DST|defen[sc]e)\b.*\b(?:td|touchdown)/i.exec(head);
    if (defense) return /first|1st|last|\d/i.test(head.slice(defense[1]!.length)) ? null : { kind: 'teamTouchdown', team: defense[1]! };
  }

  const scorer = /\b(first|1st|last)\s+(td|touchdown|goal|basket|points?)\s*(?:scorer)?\b/i.exec(head);
  if (scorer) {
    const player = one(readNames(head.replace(scorer[0], ' ')));
    const word = scorer[2]!.toLowerCase();
    const what = word === 'td' || word === 'touchdown' ? 'touchdown' : word.startsWith('point') ? 'point' : (word as 'goal' | 'basket');
    const order = scorer[1]!.toLowerCase() === 'last' ? 'last' : 'first';
    return player && !firstHalf ? { kind: 'scorer', player, order, what, ...(extraTime ? { extraTime } : {}) } : null;
  }

  const multi = /\b(double|triple)[- ]double\b/i.exec(head);
  if (multi && family === 'basketball') {
    const player = one(readNames(head.replace(multi[0], ' ')));
    return player ? { kind: 'doubles', player, categories: multi[1]!.toLowerCase() === 'double' ? 2 : 3 } : null;
  }

  const flags = { ...(firstHalf ? { firstHalf } : {}), ...(extraTime ? { extraTime } : {}) };
  const anytime = /\b(?:yes\s+)?any\s*time\s+(td|touchdown|goal)\s*(?:scorer)?\b/i.exec(head);
  if (anytime) {
    const player = one(readNames(head.replace(anytime[0], ' ')));
    const stat: Stat = anytime[1]!.toLowerCase() === 'goal' ? 'goals' : 'touchdowns';
    return player ? { kind: 'stat', players: [player], stat, line: { op: 'atLeast', n: 1 }, ...flags } : null;
  }
  const hatTrick = /\bto score a hat[- ]?trick\b/i.exec(head);
  if (hatTrick) {
    const player = one(readNames(head.replace(hatTrick[0], ' ')));
    return player ? { kind: 'stat', players: [player], stat: 'goals', line: { op: 'atLeast', n: 3 }, ...flags } : null;
  }

  for (const [pattern, stat] of STATS[family] ?? []) {
    const m = pattern.exec(head);
    if (!m) continue;
    let without = head.replace(m[0], ' ');
    if (stat === 'goals') without = without.replace(/\bgoal\s?scorer\b|\bgoals?\b/gi, ' ');
    const read = readLine(without);
    // "Ben Rice HR" and "to hit a home run" mean one or more; other stats need a number
    const line = read?.line ?? (stat === 'homeRuns' ? { op: 'atLeast' as const, n: 1 } : null);
    if (!line) return null;
    const players = readNames(read?.rest ?? without);
    if (!players || (players.length > 1 && !/combined/i.test(head))) return null;
    return { kind: 'stat', players, stat, line, ...flags };
  }
  return null;
}

/** The part of the text that names the side: after the dash if there is one, and before any "vs". */
function sideOf(text: string, bet: RegExp): string {
  const part = text.split(/\s[—–-]\s/).find((p) => bet.test(p)) ?? text;
  const at = part.search(bet);
  const before = part.slice(0, at).trim();
  // "Moneyline vs Bears": the side is before the bet. "Lions vs Bears Moneyline" doesn't say which.
  if (before !== '') return before;
  // "Daniel Hooker — h2h"
  return part.replace(bet, ' ').trim() || text.split(/\s[—–-]\s/)[0]!.trim();
}

function readTeamBet(raw: string, extraTime: boolean): Claim | null {
  const text = raw.trim();
  if (/3[- ]?way/i.test(text) && !/\bdraw\b/i.test(text)) return null;
  if (/\b(?:draw|tie)\b/i.test(text)) {
    return /no bet|or draw|double chance|half/i.test(text) ? null : { kind: 'draw' };
  }
  const exact = /correct score/i.test(text) ? /(\d+)\s*[-–]\s*(\d+)/.exec(text) : null;
  if (exact) {
    const part = text.split(/\s[—–-]\s/).find((p) => p.includes(exact[0])) ?? text;
    // "Packers 24-7 Falcons": the first number belongs to the first team
    const [before = '', after = ''] = part.split(exact[0]);
    const between = before.trim() !== '' && /^\s+\p{Lu}/u.test(after) && !/^\s*correct/i.test(after);
    const side = (between ? before : part.replace(exact[0], ' ')).replace(/correct score:?|\bto win\b/gi, ' ').trim();
    return side ? { kind: 'correctScore', side, score: [Number(exact[1]), Number(exact[2])] } : null;
  }
  const half = /\b(?:1st|first)\s+half\b/i.test(text);
  // The whole part has to be the total, so "Germany Team Total Goals Over 2.5" isn't read as one
  const parts = text.split(/\s[—–-]\s/);
  const total = parts.map((p) => /^(?:game total |total )?(over|under)\s+(\d+(?:\.\d+)?)\s*(?:total\s+)?(?:points|goals|runs)?\s*(?:\([^)]*\))?$/i.exec(p.trim())).find((m) => m);
  if (total) {
    return half ? null : { kind: 'total', line: { op: total[1]!.toLowerCase() as 'over' | 'under', n: Number(total[2]) } };
  }
  const spread = /(?:^|\s)([+-]\d+(?:\.\d+)?)(?=\s|$)/.exec(text);
  if (spread) {
    const side = sideOf(text, /[+-]\d+(?:\.\d+)?(?=\s|$)/);
    return side && !half ? { kind: 'spread', side, n: Number(spread[1]) } : null;
  }
  const advance = /\bto (?:advance|qualify)\b/i.test(text);
  const win = /\bmoney\s?line\b|\bto (?:win|beat|advance|qualify)\b|\bmatch[- ]winner\b|\bwins?\b|\bh2h\b/i;
  const said = win.exec(text);
  // Nothing else may follow: "to win from behind" and "win by 3" are different bets
  const after = said ? text.slice(said.index + said[0].length).replace(/\b(?:1st|first)\s+half\b/i, '').trim() : '';
  const plainWin = /^(?:$|vs\b|@|against\b|\(|[—–-]\s|to (?:advance|qualify)\b|winner\b|(?:the\s+)?(?:game|match)$)/i.test(after) || /beat$/i.test(said?.[0] ?? '');
  if (!said || !plainWin || /regulation|excl/i.test(text) || /\bby\b|champion|cup\b|tournament|\bopen (?:men|women)|outright/i.test(text)) return null;
  const side = sideOf(text, win);
  return side && !/\s(?:vs\.?|@)\s/i.test(side)
    ? { kind: 'win', side, ...(half ? { half } : {}), ...(advance || extraTime ? { advance: true } : {}) }
    : null;
}

function readFight(text: string): Claim | null {
  const rounds = /\b(over|under)\s+(\d+(?:\.\d+)?)\s+rounds?\b/i.exec(text);
  if (rounds) return { kind: 'fightRounds', line: { op: rounds[1]!.toLowerCase() as 'over' | 'under', n: Number(rounds[2]) } };

  const round = /\bround\s+(\d)\b/i.exec(text);
  if (/\brounds?\b/i.test(text) && !round) return null;
  const methods: ('ko' | 'submission' | 'decision')[] = [];
  if (/\bT?KO\b/i.test(text)) methods.push('ko');
  if (/\bsubmission\b/i.test(text)) methods.push('submission');
  if (/\bdecision\b|\bon points\b/i.test(text)) methods.push('decision');
  if (methods.length === 0 && !round && !/money\s?line|h2h|to win|to beat/i.test(text)) return null;
  const bet = /\bmoney\s?line\b|\bh2h\b|\bto (?:win|beat)\b|\bby\b|\bT?KO\b|\bsubmission\b|\bdecision\b|\bin round\b|\bround\b/i;
  const side = sideOf(text, bet);
  return side && !/\s(?:vs\.?|@)\s/i.test(side)
    ? { kind: 'fight', side, methods, ...(round ? { round: Number(round[1]) } : {}) }
    : null;
}

function readFinish(text: string): Claim | null {
  if (/\bball|round\s*\d|\d(?:st|nd|rd|th) round|\bvs\b|leader|make the cut|\bh2h\b/i.test(text)) return null;
  const top = /\btop[- ](\d+)\b/i.exec(text);
  const without = /\bwinner without ([\p{L}.'’ -]+?)(?=\s[—–-]\s|$)/iu.exec(text);
  const win = /\bwinner\b|\bto win\b|\boutright\b/i.exec(text);
  const at = top?.index ?? without?.index ?? win?.index;
  if (at === undefined) return null;
  const player = one(readNames(text.slice(0, at).replace(/\b(?:outright|race|tournament|to finish(?: in)?|to win)\s*$/i, '')));
  if (!player) return null;
  return { kind: 'finish', player, top: top ? Number(top[1]) : 1, ...(without ? { without: without[1]!.trim() } : {}) };
}
