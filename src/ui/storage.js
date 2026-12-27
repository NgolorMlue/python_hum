const STORAGE_KEY = 'pyfarm_v8';
const PREVIOUS_KEY = 'pyfarm_v7';

export function migrateSavedState(saved) {
  const remap = (id) => {
    const match = /^t(\d+)-a([1-5])$/.exec(id);
    if (!match) return null;
    const oldTopic = Number(match[1]);
    if (oldTopic < 1 || oldTopic > 15) return null;
    return `t${oldTopic >= 3 ? oldTopic + 1 : oldTopic}-a${match[2]}`;
  };
  const completedActivities = (saved.completedActivities || []).map(remap).filter(Boolean);
  const completed = new Set(completedActivities);
  let next = 0;
  while (next < 160 && completed.has(`t${Math.floor(next / 10) + 1}-a${next % 10 + 1}`)) next++;
  const codeByActivity = {};
  for (const [id, code] of Object.entries(saved.codeByActivity || {})) {
    const mapped = remap(id);
    if (mapped) codeByActivity[mapped] = code;
  }
  return {
    ...saved, completedActivities, codeByActivity,
    highestUnlockedIndex: Math.min(next, 159),
    activeTopicIndex: Math.floor(Math.min(next, 159) / 10),
    activeActivityIndex: Math.min(next, 159) % 10,
  };
}

export function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREVIOUS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return localStorage.getItem(STORAGE_KEY) ? parsed : migrateSavedState(parsed);
  } catch {
    return null;
  }
}

export function saveState(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PREVIOUS_KEY);
  } catch {
    // Ignore
  }
}
