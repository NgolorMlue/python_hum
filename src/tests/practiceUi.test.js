import assert from 'node:assert/strict';
import test from 'node:test';
import { TOPICS } from '../curriculum/lessons.js';
import { renderMissionBar } from '../ui/panels.js';

function render(activity, code = '') {
  const container = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  renderMissionBar(container, {
    topic: TOPICS[activity.topicNumber - 1], activity, globalIndex: activity.globalIndex,
    totalActivities: 160, objectivesState: [], completed: false, hintLevel: 0,
    code, callbacks: {},
  });
  return container.innerHTML;
}

test('tutorial offers clickable code, guided stage names the next line, independent stage hides both', () => {
  const topic = TOPICS[2];
  assert.match(render(topic.activities[0]), /data-suggestion="0"/);
  assert.match(render(topic.activities[3]), /Type line 1:/);
  assert.match(render(topic.activities[3], topic.activities[3].guidedLines[0]), /Type line 2:/);
  assert.match(render(topic.activities[3], topic.activities[3].guidedLines.join('\n')), /Ready to run/);
  assert.doesNotMatch(render(topic.activities[3], topic.activities[3].guidedLines.join('\n')), /Line 0/);
  assert.match(render(TOPICS[8].activities[3], TOPICS[8].activities[3].guidedLines.map((line) => line.replace(/^    /, '  ')).join('\n')), /Ready to run/);
  assert.doesNotMatch(render(topic.activities[5]), /data-suggestion|guided-tooltip/);
  assert.match(render(topic.activities[5]), /btn-show-hint/);
});
