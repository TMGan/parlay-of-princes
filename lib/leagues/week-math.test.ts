import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWeeks, NO_PICKS, pairings, weekAwards, type PlayerWeek, type Weeks } from './week-math';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const wk = (points: number, more: Partial<PlayerWeek> = {}): PlayerWeek => ({ ...NO_PICKS, points, bestHit: points, picks: 4, ...more });
const season = (...rows: Record<string, PlayerWeek>[]): Weeks => new Map(rows.map((r, i) => [i + 1, new Map(Object.entries(r))]));

for (const n of [2, 3, 11, 12, 20]) {
  test(`${n} players all meet once before anyone meets twice`, () => {
    const rounds = n % 2 ? n : n - 1;
    const met = new Set<string>();
    for (let round = 0; round < rounds; round++) {
      const pairs = pairings(ids(n), round);
      assert.equal(pairs.length, Math.floor(n / 2));
      assert.equal(new Set(pairs.flat()).size, pairs.length * 2, 'nobody plays twice in a week');
      for (const p of pairs) met.add([...p].sort().join('-'));
    }
    assert.equal(met.size, (n * (n - 1)) / 2);
    assert.deepEqual(pairings(ids(n), rounds), pairings(ids(n), 0), 'then it starts again');
  });
}

test('one player or none has nobody to play', () => {
  assert.deepEqual(pairings([], 0), []);
  assert.deepEqual(pairings(['a'], 3), []);
});

test('points decide a matchup, then picks placed', () => {
  assert.ok(compareWeeks(wk(200, { picks: 1 }), wk(100)) > 0);
  assert.ok(compareWeeks(wk(0, { picks: 4 }), wk(0, { picks: 2 })) > 0);
  assert.equal(compareWeeks(NO_PICKS, NO_PICKS), 0);
});

test('the prince has the most points, and a tie goes to the bigger hit', () => {
  const weeks = season({ a: wk(500, { bestHit: 300 }), b: wk(500, { bestHit: 400 }), c: wk(100) });
  assert.deepEqual(weekAwards(1, 1, weeks, ['a', 'b', 'c'], new Map()), { prince: { userId: 'b', points: 500 }, climber: null });
});

test('nobody is prince of a week without a winning pick', () => {
  const weeks = season({ a: wk(100) }, { a: wk(0), b: wk(0) });
  assert.deepEqual(weekAwards(2, 1, weeks, ['a', 'b'], new Map()), { prince: null, climber: null });
});

test('the climber gained the most places, not the most points', () => {
  const weeks = season({ a: wk(1000), b: wk(300), c: wk(200), d: wk(100) }, { a: wk(900), d: wk(250) });
  assert.deepEqual(weekAwards(2, 1, weeks, ['a', 'b', 'c', 'd'], new Map()), {
    prince: { userId: 'a', points: 900 },
    climber: { userId: 'd', places: 2 },
  });
});

test('points added by an admin count toward places', () => {
  const weeks = season({ a: wk(100), b: wk(50) }, { b: wk(80) });
  assert.equal(weekAwards(2, 1, weeks, ['a', 'b'], new Map()).climber?.userId, 'b');
  assert.equal(weekAwards(2, 1, weeks, ['a', 'b'], new Map([['a', 500]])).climber, null);
});
