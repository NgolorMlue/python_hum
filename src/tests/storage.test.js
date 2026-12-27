import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateSavedState } from '../ui/storage.js';

test('old progress stays completed without skipping new practice or concatenation', () => {
  const saved = migrateSavedState({
    completedActivities: ['t1-a1', 't1-a2', 't1-a3', 't1-a4', 't1-a5', 't3-a1'],
    codeByActivity: { 't1-a1': 'print("Hi!")', 't3-a1': 'move(East)' },
  });
  assert.deepEqual(saved.completedActivities, ['t1-a1', 't1-a2', 't1-a3', 't1-a4', 't1-a5', 't4-a1']);
  assert.equal(saved.codeByActivity['t4-a1'], 'move(East)');
  assert.equal(saved.highestUnlockedIndex, 5);
  assert.equal(saved.activeTopicIndex, 0);
  assert.equal(saved.activeActivityIndex, 5);
});
