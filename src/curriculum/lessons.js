import {
  ACTIVITY_STAGES,
  DEFAULT_HELPERS_CODE,
  TIERS,
  stripPythonComments,
} from './helpers.js';
import { SIMPLE_TOPICS } from './simpleTopics.js';

const RAW_TOPICS = SIMPLE_TOPICS;

let runningGlobalIndex = 0;

export const TOPICS = RAW_TOPICS.map((rawTopic, tIdx) => {
  const number = tIdx + 1;
  const activities = rawTopic.activities.map((act, aIdx) => {
    const activityNumber = aIdx + 1;
    const globalIndex = runningGlobalIndex++;
    return {
      ...act,
      topicId: rawTopic.id,
      topicNumber: number,
      topicTitle: rawTopic.title,
      topicBadge: rawTopic.topic,
      tier: rawTopic.tier,
      conceptBadge: rawTopic.conceptBadge,
      guideHtml: rawTopic.guideHtml,
      commands: Array.isArray(act.commands) ? act.commands : [],
      victoryText: act.victoryText || 'Awesome work — stage complete!',
      activityNumber,
      codeLabel: `${number}.${activityNumber}`,
      globalIndex,
    };
  });

  return {
    ...rawTopic,
    number,
    activities,
  };
});

export const LESSONS = TOPICS.flatMap((t) => t.activities);

export function getTopicMastery(topic, completedSet) {
  const total = topic.activities.length;
  let done = 0;
  for (const act of topic.activities) {
    if (completedSet.has(act.id)) done++;
  }
  return {
    done,
    total,
    mastered: total > 0 && done === total,
  };
}

export function findActivityLocation(activityId) {
  for (let ti = 0; ti < TOPICS.length; ti++) {
    const ai = TOPICS[ti].activities.findIndex((a) => a.id === activityId);
    if (ai >= 0) return { topicIndex: ti, activityIndex: ai };
  }
  return { topicIndex: 0, activityIndex: 0 };
}

export { ACTIVITY_STAGES, DEFAULT_HELPERS_CODE, TIERS, stripPythonComments };
