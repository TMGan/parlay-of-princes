import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openMention, splitMentions } from './mentions';

const players = ['Tim', 'Timothy', 'pturco90', 'big-oz'];
const tagged = (text: string) => splitMentions(text, players).flatMap((p) => p.player ?? []);

test('tags players by name, in any case', () => {
  assert.deepEqual(tagged('@tim and @Timothy, look: @big-oz!'), ['Tim', 'Timothy', 'big-oz']);
  assert.equal(splitMentions('hey @tim.', players).map((p) => p.text).join(''), 'hey @tim.');
});

test('leaves emails, longer names and strangers alone', () => {
  assert.deepEqual(tagged('me@tim.com @pturco901 @nobody @'), []);
});

test('finds the tag being typed', () => {
  assert.deepEqual(openMention('yo @ptu', 7), { from: 3, query: 'ptu' });
  assert.deepEqual(openMention('@', 1), { from: 0, query: '' });
  assert.equal(openMention('yo @ptu ', 8), null);
  assert.equal(openMention('a@b', 3), null);
});
