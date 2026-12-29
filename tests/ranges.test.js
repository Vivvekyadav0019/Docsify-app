import assert from 'node:assert/strict';
import test from 'node:test';
import { pageSelection } from '../src/utils/ranges.js';

test('pageSelection parses single pages and ascending ranges without duplicates', () => {
  assert.deepEqual(pageSelection('1, 3-5, 4, 2', 6), [0, 2, 3, 4, 1]);
});

test('pageSelection rejects invalid, descending, or out-of-bounds ranges', () => {
  assert.throws(() => pageSelection('5-2', 6));
  assert.throws(() => pageSelection('0', 6));
  assert.throws(() => pageSelection('7', 6));
  assert.throws(() => pageSelection('abc', 6));
});
