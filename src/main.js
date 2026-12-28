import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/classroom.css';

import {
  DEFAULT_HELPERS_CODE,
  LESSONS,
  TIERS,
  TOPICS,
  getTopicMastery,
} from './curriculum/lessons.js';
import { Items } from './game/constants.js';
import { checkChatAnswer, checkChatCode } from './curriculum/simpleTopics.js';
import { FarmEngine } from './game/farmEngine.js';
import { FarmRenderer } from './game/farmRenderer.js';
import { FarmRenderer3D } from './game/farmRenderer3D.js';
import { SoundEngine } from './game/soundEngine.js';
import { PythonRunner } from './python/pythonRunner.js';
import { CodeEditor } from './ui/editor.js';
import { tokenizeChatText } from './ui/chatText.js';
import { ICONS } from './ui/icons.js';
import {
  appendConsoleEntry,
  explainPythonError,
  renderLessonsPanel,
  renderMarketPanel,
  renderMissionBar,
  renderTopbarStageStrip,
  renderVictoryModal,
  showToast,
} from './ui/panels.js';
import { clearSavedState, loadSavedState, saveState } from './ui/storage.js';
import { createClassroomPortal } from './classroom/classroomPortal.js';
import { StartingTutorial } from './ui/tutorial.js';

const SPEED_OPTIONS = [
  { value: 0.75, label: 'Slow' },
  { value: 2, label: 'Normal' },
  { value: Infinity, label: 'Fast' },
];

const RESOURCE_ORDER = [Items.Coins, Items.Wheat, Items.Wood, Items.Water];

// --- Load persisted state ---
const saved = loadSavedState();
const engine = new FarmEngine();
if (saved?.farm) {
  engine.deserialize(saved.farm);
}

const initTopicIdx = Math.max(0, Math.min(TOPICS.length - 1, saved?.activeTopicIndex ?? 0));
const initActIdx = Math.max(
  0,
  Math.min(TOPICS[initTopicIdx].activities.length - 1, saved?.activeActivityIndex ?? 0)
);
const initActivity = TOPICS[initTopicIdx].activities[initActIdx];
const savedCodeByActivity =
  saved?.codeByActivity && typeof saved.codeByActivity === 'object' ? { ...saved.codeByActivity } : {};
for (const activity of TOPICS[1].activities) {
  if (savedCodeByActivity[activity.id] && !savedCodeByActivity[activity.id].includes(activity.chatVariable)) {
    delete savedCodeByActivity[activity.id];
  }
}

const state = {
  activeTab: 'code',
  showGuide: false,
  activeTopicIndex: initTopicIdx,
  activeActivityIndex: initActIdx,
  highestUnlockedIndex: Math.max(0, Math.min(LESSONS.length - 1, saved?.highestUnlockedIndex ?? 0)),
  teacherMode: Boolean(saved?.teacherMode),
  expandedTopicIds: new Set([TOPICS[initTopicIdx].id]),
  completedActivities: new Set(Array.isArray(saved?.completedActivities) ? saved.completedActivities : []),
  codeByActivity: savedCodeByActivity,
  tutorialDone: Boolean(saved?.tutorialDone),
  files: {
    'main.py': savedCodeByActivity[initActivity.id] ?? initActivity.starterCode,
    'helpers.py': DEFAULT_HELPERS_CODE,
  },
  speed: saved?.speed === 'MAX' ? Infinity : saved?.speed === 'SLOW' ? 0.75 : 2,
  reducedMotion: saved?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  muted: Boolean(saved?.muted),
  hintLevel: 0,
  stdoutCount: 0,
  stdoutLines: [],
  userMeta: null,
  hoveredTile: null,
  lastInventoryDisplayed: {},
  runnerState: 'loading',
  runtimeVersion: '3.12',
  runtimeMode: 'sab',
  runPassedStage: false,
  runStarted: false,
  lastVictoryInfo: null,
};

const sound = new SoundEngine();
sound.setMuted(state.muted);

// --- Build simplified, distraction-free application shell ---
const app = document.getElementById('app');
app.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">${ICONS.brandHat}</div>
      <div class="brand-title-wrap">
        <h1>PyFarm</h1>
      </div>
    </div>

    <div class="topbar-stage-strip" id="topbar-stage-strip" aria-label="Stage progress"></div>

    <div class="resource-strip" id="resource-strip" aria-label="Homestead inventory">
      ${RESOURCE_ORDER.map((item) =>
        item === Items.Coins
          ? `<button class="resource-pill coin-pill" id="res-${item}" title="Coins — click to open Market">${ICONS[item]}<span class="res-val">10</span></button>`
          : `<div class="resource-pill" id="res-${item}" title="${item}">${ICONS[item]}<span class="res-val">0</span></div>`
      ).join('')}
    </div>

    <div class="topbar-actions">
      <span class="classroom-save-status" id="classroom-save-status" aria-live="polite"></span>
      <button class="btn btn-sm btn-meadow" id="btn-classroom">Classroom</button>
      <div class="runtime-badge" id="runtime-badge" title="Python runs locally in your browser via WebAssembly">
        <span class="runtime-dot"></span>
        <span id="runtime-text">Loading…</span>
      </div>
      <button class="btn btn-sm btn-ghost" id="btn-tutorial" title="Replay beginner tutorial">
        ${ICONS.tutorial}<span>Tutorial</span>
      </button>
      <button class="btn btn-icon btn-sm" id="btn-sound" title="Toggle sound" aria-label="Toggle sound">
        ${state.muted ? ICONS.soundOff : ICONS.soundOn}
      </button>
    </div>
  </header>

  <main class="workbench">
    <section class="farm-stage" aria-label="3D homestead simulation">
      <div class="sim-toolbar">
        <div class="sim-toolbar-group">
          <button class="btn btn-primary" id="btn-run" disabled>${ICONS.play} <span>Run</span></button>
          <button class="btn btn-danger" id="btn-stop" disabled>${ICONS.stop} <span>Stop</span></button>
          <button class="btn btn-ghost btn-sm" id="btn-step" disabled>Step</button>
          <button class="btn btn-ghost btn-sm" id="btn-pause" disabled>Pause</button>
          <button class="btn btn-ghost btn-sm" id="btn-reset-stage" title="Reset Pip and the valley to this stage start">${ICONS.reset} <span>Reset Stage</span></button>
        </div>

        <div class="sim-toolbar-group">
          <div class="segmented" id="speed-control" role="group" aria-label="Simulation speed">
            ${SPEED_OPTIONS.map(
              (opt) => `<button class="seg-btn ${state.speed === opt.value ? 'active' : ''}" data-speed="${opt.value}">${opt.label}</button>`
            ).join('')}
          </div>
          <label class="motion-toggle"><input type="checkbox" id="reduced-motion" ${state.reducedMotion ? 'checked' : ''}> Reduce motion</label>
        </div>
      </div>

      <div class="canvas-diorama">
        <canvas id="farm-canvas" aria-label="Interactive 3D Python homestead world"></canvas>
        <div class="viewport-overlay" id="viewport-overlay"></div>
        <div class="conversation-screen" id="conversation-screen" aria-label="Conversation with the Merchant">
          <div class="conversation-heading">
            <span class="conversation-kicker">VILLAGE CHAT</span>
            <strong>Talk with the Merchant</strong>
            <span class="conversation-progress" id="conversation-progress"></span>
          </div>
          <div class="conversation-log" id="conversation-log" role="log" aria-live="polite"></div>
          <div class="conversation-choices" id="conversation-choices"></div>
        </div>
        <div class="canvas-overlay-badge" id="farm-badge">Stage 1.1 · (1, 0)</div>
        <div class="canvas-compass" aria-hidden="true" title="3D Compass">
          <div class="canvas-compass-ring" id="compass-ring">
            <span class="n">N</span><span class="e">E</span><span class="s">S</span><span class="w">W</span>
          </div>
        </div>
        <div class="camera-controls" id="camera-controls" role="group" aria-label="3D camera controls">
          <button class="cam-btn active" id="cam-mode-pan" title="Left-drag pans across the land">Pan</button>
          <button class="cam-btn" id="cam-mode-orbit" title="Left-drag orbits the camera">Orbit</button>
          <span class="cam-sep"></span>
          <button class="cam-btn" id="cam-zoom-out" title="Zoom out" aria-label="Zoom out">−</button>
          <button class="cam-btn" id="cam-zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
          <span class="cam-sep"></span>
          <button class="cam-btn" id="cam-reset" title="Reset 3D view">Reset View</button>
        </div>
        <div class="camera-hint">Pan: drag · Orbit: right-drag · Zoom: scroll · Reset View</div>
        <div class="stage-markers-legend" id="stage-markers-legend" hidden><span>▣ Start</span><span>◇ Goal</span><span>North ↑</span></div>
      </div>

      <div class="telemetry-strip">
        <div class="telemetry-group">
          <span class="telemetry-item">Pip at <strong id="tel-pos">(1, 0)</strong></span>
        </div>
        <div class="telemetry-group">
          <span class="tile-badge" id="tel-tile">Hover a tile to inspect</span>
        </div>
      </div>
    </section>

    <section class="code-workbench" aria-label="Python editor, levels, and market">
      <div class="panel-tabs">
        <div class="tab-group" role="tablist">
          <button class="tab-btn active" data-tab="code" role="tab" aria-selected="true">Code</button>
          <button class="tab-btn" data-tab="lessons" role="tab" aria-selected="false">
            Levels <span class="tab-count" id="lessons-count">0/${LESSONS.length}</span>
          </button>
          <button class="tab-btn" data-tab="market" role="tab" aria-selected="false">Market</button>
        </div>
        <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);" id="shortcut-hint">Ctrl+Enter to run</span>
      </div>

      <div class="panel-body">
        <div class="panel-view active" id="view-code">
          <div class="mission-bar" id="mission-bar"></div>
          <div class="editor-shell">
            <div class="file-tabs-bar">
              <div class="file-tabs">
                <span class="file-tab active">main.py</span>
              </div>
              <div class="file-actions">
                <button class="editor-dark-btn" id="btn-reset-code" title="Reset code to this stage starter">Reset Code</button>
              </div>
            </div>
            <div class="editor-host" id="editor-host"></div>
          </div>
          <div class="console-pane" id="console-pane">
            <div class="console-header" id="console-header">
              <div class="console-header-left">
                <span>Console</span>
                <span id="console-status" style="color:#6d8576;font-weight:500;">Ready</span>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <button class="editor-dark-btn" id="btn-clear-console" style="padding:1px 6px;font-size:10px;">Clear</button>
                <span id="console-toggle-label">Hide</span>
              </div>
            </div>
            <div class="console-log dark-scroll" id="console-log"></div>
          </div>
        </div>

        <div class="panel-view" id="view-lessons">
          <div class="panel-scroll" id="lessons-scroll"></div>
        </div>

        <div class="panel-view" id="view-market">
          <div class="panel-scroll" id="market-scroll"></div>
        </div>
      </div>
    </section>
  </main>

  <div class="toast-container" id="toast-container" aria-live="polite"></div>
  <div id="victory-root"></div>
  <div class="classroom-overlay" id="classroom-root" role="dialog" aria-modal="true" aria-label="PyFarm Classroom" hidden></div>
`;

const el = {
  stageStrip: document.getElementById('topbar-stage-strip'),
  runtimeBadge: document.getElementById('runtime-badge'),
  runtimeText: document.getElementById('runtime-text'),
  resCoinsBtn: document.getElementById('res-Coins'),
  btnTutorial: document.getElementById('btn-tutorial'),
  btnRun: document.getElementById('btn-run'),
  btnStop: document.getElementById('btn-stop'),
  btnStep: document.getElementById('btn-step'),
  btnPause: document.getElementById('btn-pause'),
  btnResetStage: document.getElementById('btn-reset-stage'),
  btnSound: document.getElementById('btn-sound'),
  btnResetCode: document.getElementById('btn-reset-code'),
  btnClearConsole: document.getElementById('btn-clear-console'),
  farmBadge: document.getElementById('farm-badge'),
  telPos: document.getElementById('tel-pos'),
  telTile: document.getElementById('tel-tile'),
  lessonsCount: document.getElementById('lessons-count'),
  missionBar: document.getElementById('mission-bar'),
  consolePane: document.getElementById('console-pane'),
  consoleHeader: document.getElementById('console-header'),
  consoleToggleLabel: document.getElementById('console-toggle-label'),
  consoleStatus: document.getElementById('console-status'),
  consoleLog: document.getElementById('console-log'),
  conversationLog: document.getElementById('conversation-log'),
  conversationChoices: document.getElementById('conversation-choices'),
  conversationProgress: document.getElementById('conversation-progress'),
  lessonsScroll: document.getElementById('lessons-scroll'),
  marketScroll: document.getElementById('market-scroll'),
  toastContainer: document.getElementById('toast-container'),
  victoryRoot: document.getElementById('victory-root'),
};

let persistTimer = null;
let classroomPortal = null;
function persistNow() {
  if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
  const progress = {
      activeTopicIndex: state.activeTopicIndex,
      activeActivityIndex: state.activeActivityIndex,
      highestUnlockedIndex: state.highestUnlockedIndex,
      teacherMode: state.teacherMode,
      completedActivities: Array.from(state.completedActivities),
      codeByActivity: state.codeByActivity,
      tutorialDone: state.tutorialDone,
      speed: state.speed === Infinity ? 'MAX' : state.speed === 0.75 ? 'SLOW' : 'NORMAL',
      reducedMotion: state.reducedMotion,
      muted: state.muted,
      farm: engine.serialize(),
  };
  if (classroomPortal?.activeClassId) return classroomPortal.saveProgress(progress);
  if (!classroomPortal?.enabled) saveState(progress);
}
function schedulePersist() {
  if (persistTimer) return;
  persistTimer = setTimeout(persistNow, 450);
}

const farmCanvas = document.getElementById('farm-canvas');
const viewportOverlay = document.getElementById('viewport-overlay');
const compassRing = document.getElementById('compass-ring');
const camModePanBtn = document.getElementById('cam-mode-pan');
const camModeOrbitBtn = document.getElementById('cam-mode-orbit');
const camZoomOutBtn = document.getElementById('cam-zoom-out');
const camZoomInBtn = document.getElementById('cam-zoom-in');
const camResetBtn = document.getElementById('cam-reset');
const cameraControlsEl = document.getElementById('camera-controls');

let renderer;
let is3D = false;
try {
  renderer = new FarmRenderer3D(farmCanvas, engine, {
    overlayEl: viewportOverlay,
    avatar: 'ai_farmer',
    onHoverTile: (tile) => {
      state.hoveredTile = tile;
      updateTelemetry();
    },
    onCompassChange: (azDeg) => {
      if (compassRing) {
        compassRing.style.transform = `rotate(${azDeg}deg)`;
      }
    },
  });
  is3D = true;
  renderer.setReducedMotion(state.reducedMotion);
} catch (err) {
  console.warn('WebGL 3D renderer unavailable, falling back to 2D canvas:', err);
  if (cameraControlsEl) cameraControlsEl.style.display = 'none';
  renderer = new FarmRenderer(farmCanvas, engine, {
    avatar: 'ai_farmer',
    onHoverTile: (tile) => {
      state.hoveredTile = tile;
      updateTelemetry();
    },
  });
}

if (is3D) {
  camModePanBtn?.addEventListener('click', () => {
    renderer.setCameraMode('pan');
    camModePanBtn.classList.add('active');
    camModeOrbitBtn?.classList.remove('active');
  });
  camModeOrbitBtn?.addEventListener('click', () => {
    renderer.setCameraMode('orbit');
    camModeOrbitBtn.classList.add('active');
    camModePanBtn?.classList.remove('active');
  });
  camZoomInBtn?.addEventListener('click', () => renderer.zoomCamera(0.78));
  camZoomOutBtn?.addEventListener('click', () => renderer.zoomCamera(1.28));
  camResetBtn?.addEventListener('click', () => renderer.resetCamera(false));
}

const editor = new CodeEditor(document.getElementById('editor-host'), {
  initialCode: state.files['main.py'],
  onChange: (val) => {
    state.files['main.py'] = val;
    if (state.runnerState !== 'running') state.runStarted = false;
    const act = getActiveActivity();
    if (act) state.codeByActivity[act.id] = val;
    schedulePersist();
    evaluateObjectives();
  },
  onRun: () => startRun(),
});

document.getElementById('editor-host').addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault();
    event.stopPropagation();
    startRun();
  }
}, true);

function getActiveTopic() {
  return TOPICS[state.activeTopicIndex];
}

function getActiveActivity() {
  const topic = getActiveTopic();
  return topic ? topic.activities[state.activeActivityIndex] : LESSONS[0];
}

function appendConversationMessage(speaker, message) {
  const row = document.createElement('div');
  row.className = `conversation-message ${speaker === 'Merchant' ? 'from-merchant' : 'from-farmer'}`;
  const label = document.createElement('span');
  label.className = 'conversation-speaker';
  label.textContent = speaker;
  const text = document.createElement('span');
  text.className = 'conversation-text';
  if (speaker === 'Merchant') {
    for (const token of tokenizeChatText(message, getActiveActivity().chatChoices)) {
      if (token.type === 'text') {
        text.append(document.createTextNode(token.value));
      } else if (token.type === 'choice') {
        const choice = document.createElement('strong');
        choice.className = 'chat-choice-word';
        choice.textContent = token.value;
        text.append(choice);
      } else {
        const code = document.createElement('code');
        code.className = 'chat-code-example';
        if (token.answer === undefined) {
          code.textContent = token.value;
        } else {
          const answer = document.createElement('strong');
          answer.className = 'chat-choice-word';
          answer.textContent = token.answer;
          code.append('print("', answer, '")');
        }
        text.append(code);
      }
    }
  } else {
    text.textContent = message;
  }
  row.append(label, text);
  el.conversationLog.append(row);
  el.conversationLog.scrollTop = el.conversationLog.scrollHeight;
}

function prepareStageBoard(activity) {
  engine.clear();
  if (typeof activity?.setup === 'function') {
    activity.setup(engine);
  }
  engine.resetStats();
  const chatting = Boolean(activity?.chatChoices);
  renderer.setConversationMode(chatting);
  document.querySelector('.canvas-diorama')?.classList.toggle('conversation-mode', chatting);
  document.querySelector('.farm-stage')?.classList.toggle('is-chatting', chatting);
  if (chatting) {
    el.conversationProgress.textContent = `${activity.activityNumber} of ${getActiveTopic().activities.length}`;
    el.conversationLog.replaceChildren();
    appendConversationMessage('Merchant', activity.merchantMessage);
    const label = document.createElement('span');
    label.textContent = activity.chatFreeAnswer ? 'SUGGESTED REPLIES · YOUR OWN ANSWER IS OK' : 'CHOOSE ONE';
    el.conversationChoices.replaceChildren(label, ...activity.chatChoices.map((choice) => {
      const chip = document.createElement('span');
      chip.className = 'conversation-choice';
      chip.textContent = choice;
      return chip;
    }));
  }
  renderer.syncWorkerImmediate();
  const goal = activity.objectives.map((obj) => /^Reach \((\d+), (\d+)\)$/.exec(obj.label)).find(Boolean);
  renderer.setStageMarkers?.(chatting ? null : { x: engine.worker.x, y: engine.worker.y }, goal ? { x: Number(goal[1]), y: Number(goal[2]) } : null);
  document.getElementById('stage-markers-legend').hidden = chatting || !is3D;
  updateInventoryUI();
  updateTelemetry();
}

function updateInventoryUI() {
  for (const item of RESOURCE_ORDER) {
    const val = Math.floor(engine.inventory[item] || 0);
    const pill = document.getElementById(`res-${item}`);
    if (!pill) continue;
    const span = pill.querySelector('.res-val');
    const prev = state.lastInventoryDisplayed[item];
    if (prev !== val) {
      span.textContent = String(val);
      if (prev !== undefined && val > prev) {
        pill.classList.remove('bump');
        void pill.offsetWidth;
        pill.classList.add('bump');
        setTimeout(() => pill.classList.remove('bump'), 220);
      }
      state.lastInventoryDisplayed[item] = val;
    }
  }
}

function updateTelemetry() {
  const act = getActiveActivity();
  el.farmBadge.textContent = `Stage ${act.codeLabel} · (${engine.worker.x}, ${engine.worker.y})`;
  el.telPos.textContent = `(${engine.worker.x}, ${engine.worker.y})`;

  if (state.hoveredTile) {
    const t = engine.getTile(state.hoveredTile.x, state.hoveredTile.y);
    if (t.ground === 'Camp') {
      el.telTile.textContent = `(${t.x}, ${t.y}) Camp Lv ${engine.getCampLevel()}`;
    } else if (t.ground === 'Market') {
      el.telTile.textContent = `(${t.x}, ${t.y}) Village Market`;
    } else if (t.ground === 'Water') {
      el.telTile.textContent = `(${t.x}, ${t.y}) River · fetch_water()`;
    } else {
      const entityText = t.entity ? t.entity : 'Empty';
      const pct = t.entity && !t.dead ? ` ${Math.round(t.growth * 100)}%` : '';
      el.telTile.textContent = `(${t.x}, ${t.y}) ${t.ground} · ${entityText}${pct}`;
    }
  } else {
    el.telTile.textContent = 'Hover a tile to inspect';
  }
}

function updateRuntimeControls() {
  const s = state.runnerState;
  el.runtimeBadge.className = `runtime-badge ${s}`;
  el.btnStep.disabled = !['ready', 'paused'].includes(s);
  el.btnPause.disabled = !['running', 'paused'].includes(s);
  el.btnPause.textContent = s === 'paused' ? 'Continue' : 'Pause';

  if (s === 'loading') {
    el.runtimeText.textContent = 'Loading…';
    el.btnRun.disabled = true;
    el.btnStop.disabled = true;
  } else if (s === 'ready') {
    const modeTag = state.runtimeMode === 'sab' ? 'WASM Local' : 'WASM Compat';
    el.runtimeText.textContent = `Python ${state.runtimeVersion} · ${modeTag}`;
    el.btnRun.disabled = false;
    el.btnRun.innerHTML = `${ICONS.play} <span>Run</span>`;
    el.btnStop.disabled = true;
    el.consoleStatus.textContent = 'Ready';
  } else if (s === 'running' || s === 'paused') {
    el.runtimeText.textContent = s === 'paused' ? 'Paused' : 'Running…';
    el.btnRun.disabled = true;
    el.btnStop.disabled = false;
    el.consoleStatus.textContent = s === 'paused' ? 'Paused' : 'Running';
  } else {
    el.runtimeText.textContent = 'Error';
    el.btnRun.disabled = true;
    el.btnStop.disabled = true;
    el.consoleStatus.textContent = 'Error';
  }
}

function renderStageStrip() {
  renderTopbarStageStrip(el.stageStrip, {
    topic: getActiveTopic(),
    activeActivityIndex: state.activeActivityIndex,
    highestUnlockedIndex: state.highestUnlockedIndex,
    completedIds: state.completedActivities,
    teacherMode: state.teacherMode,
    onSelectActivity: (ai) => selectActivity(state.activeTopicIndex, ai, true),
    onOpenLevels: () => switchTab('lessons'),
  });
}

function formatRewardSummary(rewards) {
  if (!rewards) return '';
  const parts = [];
  if (rewards.items) {
    Object.entries(rewards.items).forEach(([k, v]) => parts.push(`+${v} ${k}`));
  }
  if (rewards.seeds) {
    Object.entries(rewards.seeds).forEach(([k, v]) => parts.push(`+${v} ${k} seed${v > 1 ? 's' : ''}`));
  }
  if (rewards.expandTo) parts.push(`Valley expanded to ${rewards.expandTo}×${rewards.expandTo}!`);
  return parts.join(' · ');
}

function evaluateObjectives() {
  const topic = getActiveTopic();
  const activity = getActiveActivity();
  const ctx = {
    engine,
    code: state.files['main.py'],
    stdoutCount: state.stdoutCount,
    stdoutLines: state.stdoutLines,
    userMeta: state.userMeta,
  };
  const states = activity.objectives.map((o) => state.runStarted
    ? o.check(ctx)
    : { done: false, current: 0, target: 1 });
  const allDone = states.every((s) => s.done);

  if (allDone && (state.runnerState === 'running' || state.stdoutCount > 0 || engine.stats.actionsCount > 0 || state.userMeta)) {
    state.runPassedStage = true;
  }

  if (allDone && !state.completedActivities.has(activity.id)) {
    const wasMastered = getTopicMastery(topic, state.completedActivities).mastered;
    state.completedActivities.add(activity.id);
    if (activity.globalIndex + 1 > state.highestUnlockedIndex && activity.globalIndex + 1 < LESSONS.length) {
      state.highestUnlockedIndex = activity.globalIndex + 1;
    }
    if (activity.rewards) {
      engine.grantRewards(activity.rewards);
      renderer.syncWorkerImmediate();
    }
    sound.play('complete');
    const rewardSummary = formatRewardSummary(activity.rewards);
    const nowMastered = getTopicMastery(topic, state.completedActivities).mastered;
    state.lastVictoryInfo = {
      topic,
      activity,
      topicJustMastered: !wasMastered && nowMastered,
      rewardSummary,
    };
    appendConsoleEntry(el.consoleLog, 'success', `Stage ${activity.codeLabel} complete! ${rewardSummary}`);
    if (!wasMastered && nowMastered) {
      showToast(el.toastContainer, `Topic ${topic.number} Mastered! ★`, topic.title);
    }
    updateInventoryUI();
    schedulePersist();
  }

  el.lessonsCount.textContent = `${state.completedActivities.size}/${LESSONS.length}`;
  renderStageStrip();

  const nextActivity =
    activity.globalIndex < LESSONS.length - 1 ? LESSONS[activity.globalIndex + 1] : null;

  renderMissionBar(el.missionBar, {
    topic,
    activity,
    globalIndex: activity.globalIndex,
    totalActivities: LESSONS.length,
    nextActivity,
    objectivesState: states,
    completed: state.completedActivities.has(activity.id),
    hintLevel: state.hintLevel,
    code: state.files['main.py'],
    callbacks: {
      onLoadSuggestedCode: (snippet) => {
        editor.setCode(snippet);
        state.files['main.py'] = snippet;
        state.codeByActivity[activity.id] = snippet;
        schedulePersist();
        evaluateObjectives();
      },
      onOpenGuide: () => {
        state.showGuide = true;
        switchTab('lessons');
      },
      onShowHint: () => {
        state.hintLevel = Math.min(activity.hints.length, state.hintLevel + 1);
        evaluateObjectives();
      },
      onHideHint: () => {
        state.hintLevel = 0;
        evaluateObjectives();
      },
      onInsertCommand: (cmd) => {
        editor.insertSnippet(cmd);
        appendConsoleEntry(el.consoleLog, 'system', `Inserted: ${cmd}`);
      },
      onSelectGlobal: (gIdx) => selectGlobalIndex(gIdx, true),
    },
  });
}

function refreshLessonsView() {
  renderLessonsPanel(el.lessonsScroll, {
    tiers: TIERS,
    topics: TOPICS,
    activeTopicIndex: state.activeTopicIndex,
    activeActivityIndex: state.activeActivityIndex,
    highestUnlockedIndex: state.highestUnlockedIndex,
    teacherMode: state.teacherMode,
    expandedTopicIds: state.expandedTopicIds,
    completedIds: state.completedActivities,
    showGuide: state.showGuide,
    callbacks: {
      onShowGuide: () => {
        state.showGuide = true;
        refreshLessonsView();
      },
      onShowRoadmap: () => {
        state.showGuide = false;
        refreshLessonsView();
      },
      onReplayTutorial: () => tutorial.open(0),
      onResetProgress: handleResetProgress,
      onToggleTeacherMode: (enabled) => {
        state.teacherMode = enabled;
        renderStageStrip();
        refreshLessonsView();
        schedulePersist();
      },
      onBackToCode: () => switchTab('code'),
      onToggleTopic: (topicId) => {
        if (state.expandedTopicIds.has(topicId)) {
          state.expandedTopicIds.delete(topicId);
        } else {
          state.expandedTopicIds.add(topicId);
        }
        refreshLessonsView();
      },
      onSelectActivity: (ti, ai, goToCode = true) => selectActivity(ti, ai, goToCode),
      onLoadCode: (code, msg) => {
        const act = getActiveActivity();
        state.files['main.py'] = code;
        if (act) state.codeByActivity[act.id] = code;
        editor.setCode(code);
        appendConsoleEntry(el.consoleLog, 'system', msg);
        switchTab('code');
        schedulePersist();
        evaluateObjectives();
      },
    },
  });
}

function refreshMarketView() {
  renderMarketPanel(el.marketScroll, {
    engine,
    onBuySeed: (entity, count) => {
      sound.unlock();
      const exec = engine.executeAction('buy_seed', [entity, count]);
      if (exec.event) {
        renderer.animateAction(exec.event, 0.25);
        sound.play(exec.result ? 'buy_seed' : 'error');
        if (exec.event.message) {
          appendConsoleEntry(el.consoleLog, exec.result ? 'success' : 'warning', exec.event.message);
        }
      }
      updateInventoryUI();
      refreshMarketView();
      schedulePersist();
    },
    onSellItem: (item, count) => {
      sound.unlock();
      const exec = engine.executeAction('sell', [item, count]);
      if (exec.event) {
        renderer.animateAction(exec.event, 0.25);
        sound.play(exec.result > 0 ? 'sell' : 'error');
        if (exec.event.message) {
          appendConsoleEntry(el.consoleLog, exec.result > 0 ? 'success' : 'warning', exec.event.message);
        }
      }
      updateInventoryUI();
      refreshMarketView();
      schedulePersist();
    },
    onSellAll: () => {
      sound.unlock();
      const exec = engine.executeAction('sell_all', []);
      if (exec.event) {
        renderer.animateAction(exec.event, 0.28);
        sound.play(exec.result > 0 ? 'sell' : 'error');
        if (exec.event.message) {
          appendConsoleEntry(el.consoleLog, exec.result > 0 ? 'success' : 'warning', exec.event.message);
        }
      }
      updateInventoryUI();
      refreshMarketView();
      schedulePersist();
    },
    onBuyUpgrade: (id) => {
      sound.unlock();
      const res = engine.applyUpgrade(id);
      if (res.ok) {
        if (id === 'camp') {
          renderer.animateAction({ type: 'upgrade_camp', level: res.level + 1, label: res.label });
          sound.play('upgrade_camp');
        } else {
          sound.play('upgrade');
        }
        renderer.syncWorkerImmediate();
        appendConsoleEntry(el.consoleLog, 'success', `Upgraded ${id} to ${res.label}!`);
        showToast(el.toastContainer, 'Upgrade Built', `${id.toUpperCase()} → ${res.label}`);
        updateInventoryUI();
        updateTelemetry();
        refreshMarketView();
        schedulePersist();
      }
    },
    onInsertSnippet: (snippet) => {
      switchTab('code');
      editor.insertSnippet(snippet);
      appendConsoleEntry(el.consoleLog, 'system', `Inserted: ${snippet}`);
    },
  });
}

function handleResetProgress() {
  if (!confirm('Reset all PyFarm progress, unlocks, and saved code back to Stage 1.1?')) {
    return;
  }
  runner.stop();
  if (!classroomPortal?.activeClassId) clearSavedState();
  engine.deserialize({
    size: 5,
    simTime: 0,
    upgrades: { camp: 0, expand: 0, speed: 0, yield: 0, watering: 0 },
    inventory: { Coins: 10, Wood: 0, Wheat: 0, Carrot: 0, Pumpkin: 0, Water: 2, Power: 0 },
    seeds: { Wheat: 0, Carrot: 0, Pumpkin: 0, Sunflower: 0 },
    worker: { x: 1, y: 0, facing: 'East' },
  });
  state.completedActivities.clear();
  state.codeByActivity = {};
  state.highestUnlockedIndex = 0;
  state.teacherMode = false;
  state.tutorialDone = false;
  state.activeTopicIndex = 0;
  state.activeActivityIndex = 0;
  state.expandedTopicIds = new Set([TOPICS[0].id]);
  state.hintLevel = 0;
  state.stdoutCount = 0;
  state.stdoutLines = [];
  state.userMeta = null;
  state.runPassedStage = false;
  state.runStarted = false;
  state.lastVictoryInfo = null;
  const firstAct = TOPICS[0].activities[0];
  state.files['main.py'] = firstAct.starterCode;
  editor.setCode(firstAct.starterCode);
  prepareStageBoard(firstAct);
  evaluateObjectives();
  refreshLessonsView();
  appendConsoleEntry(el.consoleLog, 'system', 'Progress reset to Stage 1.1.');
  schedulePersist();
}

function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-tab') === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.panel-view').forEach((view) => {
    view.classList.toggle('active', view.id === `view-${tab}`);
  });
  if (tab === 'lessons') refreshLessonsView();
  if (tab === 'market') refreshMarketView();
}

function selectActivity(topicIdx, actIdx, goToCode = false) {
  if (topicIdx < 0 || topicIdx >= TOPICS.length) return;
  const topic = TOPICS[topicIdx];
  if (actIdx < 0 || actIdx >= topic.activities.length) return;
  const activity = topic.activities[actIdx];

  if (!state.teacherMode && activity.globalIndex > state.highestUnlockedIndex) {
    showToast(el.toastContainer, 'Stage Locked', `Complete Stage ${LESSONS[state.highestUnlockedIndex].codeLabel} first!`);
    return;
  }

  runner.stop();
  el.victoryRoot.innerHTML = '';
  state.activeTopicIndex = topicIdx;
  state.activeActivityIndex = actIdx;
  state.expandedTopicIds = new Set([topic.id]);
  state.hintLevel = 0;
  state.stdoutCount = 0;
  state.stdoutLines = [];
  state.userMeta = null;
  state.runPassedStage = false;
  state.runStarted = false;
  state.lastVictoryInfo = null;

  prepareStageBoard(activity);

  const codeToLoad = state.codeByActivity[activity.id] ?? activity.starterCode;
  state.files['main.py'] = codeToLoad;
  editor.setCode(codeToLoad);
  editor.setErrorLine(null);
  editor.setActiveLine(null);

  evaluateObjectives();
  if (state.activeTab === 'lessons') refreshLessonsView();
  if (state.activeTab === 'market') refreshMarketView();
  if (goToCode) switchTab('code');
  if (topicIdx === 0) el.consoleLog.replaceChildren();
  appendConsoleEntry(el.consoleLog, 'system', `Loaded Stage ${activity.codeLabel}: ${activity.title}`);
  if (topicIdx === 0) appendConsoleEntry(el.consoleLog, 'system', `[Merchant] ${activity.merchantMessage}`);
  schedulePersist();
}

function selectGlobalIndex(gIdx, goToCode = false) {
  if (gIdx < 0 || gIdx >= LESSONS.length) return;
  const target = LESSONS[gIdx];
  selectActivity(target.topicNumber - 1, target.activityNumber - 1, goToCode);
}

// --- Boot Pyodide WebAssembly Worker ---
const runner = new PythonRunner(engine, {
  onBootProgress: (stage) => {
    el.runtimeText.textContent = stage;
  },
  onStateChange: (next, meta) => {
    state.runnerState = next;
    if (meta?.mode) state.runtimeMode = meta.mode;
    if (meta?.version) state.runtimeVersion = meta.version;
    updateRuntimeControls();
    if (next === 'ready' && !runner._welcomed) {
      runner._welcomed = true;
      appendConsoleEntry(
        el.consoleLog,
        'system',
        `Python ${state.runtimeVersion} ready locally in your browser!`
      );
    }
  },
  onIo: (stream, text) => {
    if (stream === 'stdout') {
      const cleaned = text.replace(/\n$/, '');
      if (cleaned.trim().length > 0) {
        state.stdoutCount++;
        state.stdoutLines.push(cleaned);
        if (state.stdoutLines.length > 200) state.stdoutLines.shift();
        appendConsoleEntry(el.consoleLog, 'stdout', cleaned);
        if (getActiveActivity().chatChoices) {
          appendConversationMessage('Farmer', cleaned);
        }
        evaluateObjectives();
      }
    } else if (stream === 'warning') {
      appendConsoleEntry(el.consoleLog, 'warning', text);
    } else {
      appendConsoleEntry(el.consoleLog, 'error', text);
    }
  },
  onHighlightLine: (file, line) => {
    if (file === 'main.py' && line) {
      editor.setActiveLine(line);
    } else {
      editor.setActiveLine(null);
    }
  },
  onAction: (fn, event, duration) => {
    if (event) {
      renderer.animateAction(event, state.reducedMotion ? 0 : Math.max(0.08, duration / Math.min(state.speed, 8)));
      if (
        [
          'move',
          'chop',
          'fetch_water',
          'buy_seed',
          'sell',
          'till',
          'plow',
          'plant',
          'harvest',
          'mega_harvest',
          'water',
          'upgrade_camp',
          'flip',
          'say',
        ].includes(event.type)
      ) {
        sound.play(event.type);
      }
      if (event.message) {
        const isBig =
          event.type === 'mega_harvest' ||
          event.type === 'upgrade_camp' ||
          event.type === 'sell' ||
          event.type === 'buy_seed' ||
          (event.type === 'harvest' && event.bonus);
        const isWarn =
          event.type === 'plant_fail' ||
          event.type === 'water_empty' ||
          event.type === 'water_miss' ||
          event.type === 'chop_miss' ||
          event.type === 'till_fail' ||
          event.type === 'trade_fail' ||
          event.type === 'upgrade_fail' ||
          event.type === 'use_item_fail';
        appendConsoleEntry(el.consoleLog, isBig ? 'success' : isWarn ? 'warning' : 'system', event.message);
      }
    }
    updateInventoryUI();
    updateTelemetry();
    evaluateObjectives();
    if (state.activeTab === 'market') refreshMarketView();
  },
  onError: (errorObj) => {
    sound.play('error');
    editor.setErrorLine(errorObj?.line || null);
    appendConsoleEntry(el.consoleLog, 'error', `Stopped with ${errorObj?.type || 'Error'}:`, errorObj);
    if (getActiveActivity().chatChoices) {
      const line = errorObj?.line ? ` on line ${errorObj.line}` : '';
      const reply = `Your code has a ${errorObj?.type || 'Python error'}${line}. ${explainPythonError(errorObj)}`;
      appendConversationMessage('Merchant', reply);
      renderer.showMerchantSpeech(reply);
    }
  },
  onRunComplete: ({ stopped, userMeta }) => {
    if (userMeta) {
      state.userMeta = userMeta;
    }
    const chatActivity = getActiveActivity();
    if (!stopped && userMeta && chatActivity.chatChoices) {
      const answer = checkChatAnswer(chatActivity, { code: state.files['main.py'], stdoutLines: state.stdoutLines, userMeta });
      appendConversationMessage('Merchant', answer.feedback);
      renderer.showMerchantSpeech(answer.feedback);
    }
    appendConsoleEntry(
      el.consoleLog,
      stopped ? 'warning' : 'system',
      stopped ? 'Execution stopped.' : 'Finished!'
    );
    evaluateObjectives();
    schedulePersist();

    if (!stopped && state.runPassedStage) {
      const topic = getActiveTopic();
      const activity = getActiveActivity();
      const nextActivity =
        activity.globalIndex < LESSONS.length - 1 ? LESSONS[activity.globalIndex + 1] : null;
      const vInfo = state.lastVictoryInfo && state.lastVictoryInfo.activity.id === activity.id
        ? state.lastVictoryInfo
        : {
            topic,
            activity,
            topicJustMastered: false,
            rewardSummary: '',
          };
      state.lastVictoryInfo = null;
      renderVictoryModal(el.victoryRoot, {
          topic: vInfo.topic,
          activity: vInfo.activity,
          nextActivity,
          topicJustMastered: vInfo.topicJustMastered,
          rewardSummary: vInfo.rewardSummary,
          onNext: () => {
            if (nextActivity) selectGlobalIndex(nextActivity.globalIndex, true);
          },
          onStay: () => {},
      });
    }
  },
});

runner.setSpeed(state.speed);

function startRun(startPaused = false) {
  if (classroomPortal?.enabled && !classroomPortal.activeClassId) return;
  sound.unlock();
  if (state.runnerState !== 'ready') return;
  const activity = getActiveActivity();
  el.victoryRoot.innerHTML = '';
  editor.setErrorLine(null);
  editor.setActiveLine(null);
  state.stdoutCount = 0;
  state.stdoutLines = [];
  state.userMeta = null;
  state.runPassedStage = false;
  state.runStarted = false;
  state.lastVictoryInfo = null;

  // Auto-reset board cleanly on every Run so stages are 100% predictable!
  prepareStageBoard(activity);

  state.files['main.py'] = editor.getCode();
  state.codeByActivity[activity.id] = state.files['main.py'];
  schedulePersist();
  const scopeMessage = checkChatCode(activity, state.files['main.py']);
  if (scopeMessage) {
    appendConversationMessage('Merchant', scopeMessage);
    renderer.showMerchantSpeech(scopeMessage);
    appendConsoleEntry(el.consoleLog, 'warning', `[Merchant] ${scopeMessage}`);
    return;
  }
  state.runStarted = true;
  appendConsoleEntry(el.consoleLog, 'system', `— Running Stage ${activity.codeLabel} —`);
  runner.run({ ...state.files }, 'main.py', { startPaused });
}

const tutorial = new StartingTutorial({
  onSwitchTab: (tab) => switchTab(tab),
  onComplete: () => {
    state.tutorialDone = true;
    schedulePersist();
  },
  onRunFirstActivity: () => {
    if (state.activeTopicIndex !== 0 || state.activeActivityIndex !== 0) {
      selectActivity(0, 0, true);
    } else {
      switchTab('code');
    }
    if (state.runnerState === 'ready') {
      startRun();
    } else {
      appendConsoleEntry(el.consoleLog, 'system', 'Python is finishing loading — click Run in a moment!');
    }
  },
});

el.btnTutorial?.addEventListener('click', () => tutorial.open(0));
el.btnRun.addEventListener('click', () => startRun());
el.btnStop.addEventListener('click', () => runner.stop());
el.btnStep.addEventListener('click', () => {
  if (state.runnerState === 'ready') startRun(true);
  runner.step();
});
el.btnPause.addEventListener('click', () => state.runnerState === 'paused' ? runner.resume() : runner.pause());
document.getElementById('reduced-motion').addEventListener('change', (event) => {
  state.reducedMotion = event.target.checked;
  renderer.setReducedMotion?.(state.reducedMotion);
  document.documentElement.classList.toggle('reduced-motion', state.reducedMotion);
  schedulePersist();
});
document.documentElement.classList.toggle('reduced-motion', state.reducedMotion);
el.resCoinsBtn?.addEventListener('click', () => switchTab('market'));

el.btnResetStage.addEventListener('click', () => {
  sound.unlock();
  runner.stop();
  prepareStageBoard(getActiveActivity());
  appendConsoleEntry(el.consoleLog, 'system', `Reset Stage ${getActiveActivity().codeLabel}.`);
});

el.btnSound.addEventListener('click', () => {
  state.muted = !state.muted;
  sound.setMuted(state.muted);
  el.btnSound.innerHTML = state.muted ? ICONS.soundOff : ICONS.soundOn;
  schedulePersist();
});

el.btnResetCode.addEventListener('click', () => {
  const activity = getActiveActivity();
  state.files['main.py'] = activity.starterCode;
  state.codeByActivity[activity.id] = activity.starterCode;
  editor.setCode(activity.starterCode);
  appendConsoleEntry(el.consoleLog, 'system', `Reset code for Stage ${activity.codeLabel}.`);
  schedulePersist();
  evaluateObjectives();
});

el.btnClearConsole.addEventListener('click', (e) => {
  e.stopPropagation();
  el.consoleLog.innerHTML = '';
});

el.consoleHeader.addEventListener('click', () => {
  const collapsed = el.consolePane.classList.toggle('collapsed');
  el.consoleToggleLabel.textContent = collapsed ? 'Show' : 'Hide';
});

document.querySelectorAll('#speed-control .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const raw = btn.getAttribute('data-speed');
    state.speed = raw === 'Infinity' ? Infinity : Number(raw);
    runner.setSpeed(state.speed);
    document.querySelectorAll('#speed-control .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    schedulePersist();
  });
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !tutorial.isOpen() && state.runnerState === 'running') {
    runner.stop();
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && state.activeTab !== 'code') {
    e.preventDefault();
    startRun();
  }
});

let lastFrame = performance.now();
let uiSyncAccum = 0;

function frame(now) {
  const realDt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;

  const simScale =
    state.runnerState === 'running'
      ? Math.min(state.speed === Infinity ? 12 : state.speed, 12)
      : 1;

  engine.tick(realDt * simScale);
  renderer.render(realDt);

  uiSyncAccum += realDt;
  if (uiSyncAccum >= 0.16) {
    uiSyncAccum = 0;
    updateInventoryUI();
    updateTelemetry();
  }

  requestAnimationFrame(frame);
}

prepareStageBoard(initActivity);
updateRuntimeControls();
evaluateObjectives();
if (state.activeTopicIndex === 0) appendConsoleEntry(el.consoleLog, 'system', `[Merchant] ${initActivity.merchantMessage}`);
appendConsoleEntry(el.consoleLog, 'system', 'Loading local Python WebAssembly…');
classroomPortal = createClassroomPortal({
  root: document.getElementById('classroom-root'),
  button: document.getElementById('btn-classroom'),
  status: document.getElementById('classroom-save-status'),
  onSaveNow: () => persistNow(),
  onEnter: (progress) => {
    if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
    runner.stop();
    engine.deserialize(progress?.farm || new FarmEngine().serialize());
    state.completedActivities = new Set((progress?.completedActivities || []).filter((id) => LESSONS.some((act) => act.id === id)));
    state.codeByActivity = progress?.codeByActivity && typeof progress.codeByActivity === 'object' ? { ...progress.codeByActivity } : {};
    state.highestUnlockedIndex = Math.max(0, Math.min(LESSONS.length - 1, Number(progress?.highestUnlockedIndex) || 0));
    state.teacherMode = false;
    state.tutorialDone = Boolean(progress?.tutorialDone);
    state.activeTopicIndex = 0;
    state.activeActivityIndex = 0;
    const topicIndex = Math.max(0, Math.min(TOPICS.length - 1, Number(progress?.activeTopicIndex) || 0));
    const activityIndex = Math.max(0, Math.min(9, Number(progress?.activeActivityIndex) || 0));
    selectActivity(topicIndex, activityIndex, true);
    if (!state.tutorialDone) setTimeout(() => tutorial.open(0), 250);
  },
  onLeave: () => {
    if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
    runner.stop();
    engine.deserialize(new FarmEngine().serialize());
    state.completedActivities.clear();
    state.codeByActivity = {};
    state.highestUnlockedIndex = 0;
    state.teacherMode = false;
    state.tutorialDone = true;
    selectActivity(0, 0, true);
  },
});
if (!state.tutorialDone && !classroomPortal.enabled) {
  setTimeout(() => tutorial.open(0), 250);
}
requestAnimationFrame(frame);
