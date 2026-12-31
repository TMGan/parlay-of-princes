import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readClaim, type Claim, type Family } from '@/lib/grading/claim';
import type { Competition, Play, Summary } from '@/lib/grading/espn';
import { touchdownScorer } from '@/lib/grading/grade';
import { scorerProgress, statProgress, teamProgress } from './progress';

const comp = (away: number, home: number, period = 2): Competition => ({
  id: '1',
  status: { period, type: { name: 'STATUS_IN_PROGRESS', completed: false } },
  competitors: [
    { id: 'h', homeAway: 'home', score: String(home), team: { id: 'h', displayName: 'Cincinnati Bengals', name: 'Bengals', location: 'Cincinnati', abbreviation: 'CIN' } },
    { id: 'a', homeAway: 'away', score: String(away), team: { id: 'a', displayName: 'Baltimore Ravens', name: 'Ravens', location: 'Baltimore', abbreviation: 'BAL' } },
  ],
});
const team = (text: string, away: number, home: number) => teamProgress(readClaim(text, 'football')!, comp(away, home), 'football', 'football/nfl');
const stat = (text: string, value: number, period = 2, family: Family = 'football') =>
  statProgress(readClaim(text, family) as Extract<Claim, { kind: 'stat' }>, value, period);

test('a count that reaches its number is certain, yards are not', () => {
  assert.deepEqual(stat('Joe Burrow 2+ TDs', 1), { text: '1 of 2 TDs', bar: { value: 1, target: 2 }, ahead: false });
  assert.equal(stat('Joe Burrow 2+ TDs', 2).sure, 'hit');
  const yards = stat('Justice Hill Rushing Yards 25+', 30);
  assert.equal(yards.ahead, true);
  assert.equal(yards.sure, undefined);
  assert.equal(stat("Ja'Marr Chase Receiving Yards Over 100", 100).ahead, false);
});

test('a first half pick is gone after halftime', () => {
  const claim: Claim = { kind: 'stat', players: ['Joe Burrow'], stat: 'touchdowns', line: { op: 'atLeast', n: 1 }, firstHalf: true };
  assert.equal(statProgress(claim, 0, 2).sure, undefined);
  assert.equal(statProgress(claim, 0, 3).sure, 'miss');
});

test('correct score', () => {
  const pick = 'CIN Bengals 31-17 BAL Ravens — Correct Score';
  assert.deepEqual(team(pick, 10, 14), { text: 'Needs CIN 31, BAL 17', ahead: false });
  assert.equal(team(pick, 20, 14).sure, 'miss');
  // Matching before the end can still change
  assert.deepEqual(team(pick, 17, 31), { text: 'Needs CIN 31, BAL 17', ahead: true });
});

test('winner, spread and total', () => {
  assert.equal(team('BAL Ravens Moneyline', 10, 14).text, 'Behind by 4');
  assert.equal(team('BAL Ravens +4.5', 10, 14).text, 'Covering by 0.5');
  assert.equal(team('Ravens @ Bengals — Over 45.5', 20, 26).sure, 'hit');
  assert.equal(team('Ravens @ Bengals — Under 45.5', 20, 26).sure, 'miss');
});

const box = (completed: boolean, text: string, ...names: string[]): Summary => ({
  header: { competitions: [{ ...comp(0, 6), status: { period: 1, type: { name: '', completed } } }] },
  boxscore: { players: [{ team: { id: 'h', displayName: 'Cincinnati Bengals' }, statistics: [{ name: 'rushing', labels: ['CAR'], athletes: names.map((displayName, i) => ({ athlete: { id: String(i), displayName }, stats: ['1'] })) }] }] },
  scoringPlays: [play(text)],
});
const play = (text: string): Play => ({ text, type: { text: 'Rushing Touchdown', abbreviation: 'TD' }, period: { number: 1 }, team: { id: 'h' } });
const who = (s: Summary) => touchdownScorer(s.scoringPlays![0]!, s);

test('shortened touchdown wording is read during a game, but never settles one', () => {
  const run = 'D. Clark run for 6 yds, for a TD (P. Durkin KICK)';
  assert.equal(who(box(false, run, 'Duke Clark', 'Aaron Philo')), 'Duke Clark');
  assert.equal(who(box(false, run, 'Duke Clark', 'Dan Clark')), null);
  assert.equal(who(box(false, 'A. Philo pass to D. Clark for 9 yds, for a TD', 'Duke Clark', 'Aaron Philo')), 'Duke Clark');
  assert.equal(who(box(true, run, 'Duke Clark')), null);
  assert.equal(who(box(true, 'T.J. Hockenson 5 Yd pass from J.J. McCarthy (Kick)', 'T.J. Hockenson')), 'T.J. Hockenson');
});

test('first scorer: a miss only counts when we know the player is in the game', () => {
  const s = box(false, 'D. Clark run for 6 yds, for a TD', 'Duke Clark');
  const claim = (player: string) => ({ kind: 'scorer', player, order: 'first', what: 'touchdown' }) as const;
  assert.equal(scorerProgress(claim('Duke Clark'), s, 'football', true).sure, 'hit');
  assert.equal(scorerProgress(claim('Aaron Philo'), s, 'football', true).sure, 'miss');
  assert.deepEqual(scorerProgress(claim('Aaron Philo'), s, 'football', false), {});
});
