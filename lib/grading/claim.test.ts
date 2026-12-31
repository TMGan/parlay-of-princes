import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readClaim, type Claim, type Family } from './claim';
import { findPerson } from './names';

const reads: [Family, string, Claim | null][] = [
  ['football', 'Justice Hill Rushing Yards 25+', { kind: 'stat', players: ['Justice Hill'], stat: 'rushYds', line: { op: 'atLeast', n: 25 } }],
  ['football', "Ja'Marr Chase Receiving Yards Over 100", { kind: 'stat', players: ["Ja'Marr Chase"], stat: 'recYds', line: { op: 'over', n: 100 } }],
  ['football', 'RJ Harvey Rushing + Receiving Yards 60+', { kind: 'stat', players: ['RJ Harvey'], stat: 'rushRecYds', line: { op: 'atLeast', n: 60 } }],
  ['football', 'Mike Washington Jr. Yes Anytime TD', { kind: 'stat', players: ['Mike Washington Jr.'], stat: 'touchdowns', line: { op: 'atLeast', n: 1 } }],
  ['football', 'Hunter Henry First TD Scorer - NE Patriots @ SEA Seahawks', { kind: 'scorer', player: 'Hunter Henry', order: 'first', what: 'touchdown' }],
  ['football', 'Seattle Seahawks Defense Yes Anytime TD', { kind: 'teamTouchdown', team: 'Seattle Seahawks' }],
  ['football', 'GB Packers 24-7 ATL Falcons — Correct Score', { kind: 'correctScore', side: 'GB Packers', score: [24, 7] }],
  ['football', 'BAL Ravens +3 spread @ ATL Falcons', { kind: 'spread', side: 'BAL Ravens', n: 3 }],
  ['baseball', 'Cody Bellinger to Hit A Home Run - NY Yankees vs Athletics', { kind: 'stat', players: ['Cody Bellinger'], stat: 'homeRuns', line: { op: 'atLeast', n: 1 } }],
  ['baseball', 'NY Mets Moneyline @ NY Yankees', { kind: 'win', side: 'NY Mets' }],
  ['basketball', 'Payton Pritchard Points + Rebounds + Assists Over 25', { kind: 'stat', players: ['Payton Pritchard'], stat: 'pra', line: { op: 'over', n: 25 } }],
  ['soccer', 'France vs Morocco — Morocco Moneyline to Advance', { kind: 'win', side: 'Morocco', advance: true }],
  ['mma', 'Chidi Njokuani by KO/TKO vs Joel Alvarez', { kind: 'fight', side: 'Chidi Njokuani', methods: ['ko'] }],
  ['golf', 'Cameron Young Top 5 (Including Ties) - US Open 2026', { kind: 'finish', player: 'Cameron Young', top: 5 }],
  // Too unusual to settle safely: these stay open for an admin
  ['hockey', 'Vgk to win from behind', null],
  ['baseball', 'NY Yankees to Win by 3 Runs - CLE Guardians @ NY Yankees', null],
  ['soccer', 'Germany vs Ivory Coast — Germany Team Total Goals Over 2.5', null],
  ['soccer', 'Netherlands vs Sweden — Under 8.5 Total Corners', null],
  ['football', 'Courtland Sutton 25+ Receiving Yards on Drive 1', null],
  ['football', 'Rashid Shaheed Longest Reception 30+', null],
  ['football', 'Malachi Fields 1st NY Giants TD Scorer - NY Giants @ LA Rams', null],
  ['basketball', 'SGP: Fever Win, Mitchell 25+ Pts, Clark 8+ Ast', null],
];

for (const [family, text, claim] of reads) {
  test(text, () => assert.deepEqual(readClaim(text, family), claim));
}

test('names match despite accents and short forms, but never a different first name', () => {
  const find = (name: string, ...people: string[]) => findPerson(name, people, (p) => p);
  assert.equal(find('Gabriel Magalhaes', 'Gabriel Magalhães'), 'Gabriel Magalhães');
  assert.equal(find('Cameron Ward', 'Cam Ward'), 'Cam Ward');
  assert.equal(find('Josh Allen', 'Jonathan Allen'), null);
  assert.equal(find('J. Smith', 'Jon Smith', 'Jim Smith'), null);
});
