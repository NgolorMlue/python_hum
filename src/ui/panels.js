import { Entities, Items, SEED_PRICES, SELL_PRICES, UPGRADES } from '../game/constants.js';
import { ICONS } from './icons.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function explainPythonError(errorObj) {
  const type = errorObj?.type || 'Error';
  const msg = errorObj?.message || '';

  if (type === 'IndentationError' || type === 'TabError') {
    return 'Python groups code inside ifs, loops, and functions using spaces. Use 4 spaces (press Tab).';
  }
  if (type === 'SyntaxError') {
    if (/expected ':'/i.test(msg)) {
      return 'Add a colon `:` at the end of your `if`, `elif`, `else`, `for`, `while`, or `def` line.';
    }
    if (/was never closed/i.test(msg) || /unterminated/i.test(msg)) {
      return 'Check that every `(`, `[`, `{`, or quote `"` has a matching closing mark.';
    }
    return 'Double-check spelling, colons `:`, quotes, and parentheses on the highlighted line.';
  }
  if (type === 'NameError') {
    const match = msg.match(/name '([^']+)'/);
    const bad = match ? match[1] : 'that name';
    return `Python doesn't recognize '${bad}'. Check spelling, capitalization (e.g. Entities.Carrot, North, True), or create the variable first.`;
  }
  if (type === 'TypeError') {
    return 'A command got the wrong kind of value (like mixing words and numbers without a comma).';
  }
  if (type === 'ValueError') {
    return 'Check directions (North, East, South, West) or crop names like Entities.Carrot.';
  }
  if (type === 'ZeroDivisionError') {
    return 'You divided by zero! Make sure the divisor is not 0.';
  }
  if (type === 'IndexError') {
    return 'That list position does not exist. Python lists start counting at 0.';
  }
  if (type === 'KeyError') {
    return 'That key is not in the dictionary yet. Add it with `d[key] = value`.';
  }
  return 'Check the highlighted line above and compare with the Hint or Guide.';
}

/**
 * Hour-of-Code / CodeMonkey style topbar stage progress strip.
 */
export function renderTopbarStageStrip(container, {
  topic,
  activeActivityIndex,
  highestUnlockedIndex,
  completedIds,
  teacherMode,
  onSelectActivity,
  onOpenLevels,
}) {
  if (!container || !topic) return;
  const bubblesHtml = topic.activities
    .map((act, idx) => {
      const isDone = completedIds.has(act.id);
      const isCurrent = idx === activeActivityIndex;
      const isLocked = !teacherMode && act.globalIndex > highestUnlockedIndex;
      return `<button
        class="stage-bubble ${isCurrent ? 'current' : ''} ${isDone ? 'done' : ''} ${isLocked ? 'locked' : ''}"
        data-stage-idx="${idx}"
        ${isLocked ? 'disabled' : ''}
        title="${escapeHtml(isLocked ? `Complete earlier stages to unlock ${act.codeLabel}` : `${act.codeLabel}: ${act.title}`)}"
        aria-label="${escapeHtml(`Stage ${act.codeLabel}${isLocked ? ' locked' : isDone ? ' complete' : ''}`)}"
      >${isLocked ? ICONS.lock : isDone ? ICONS.check : idx + 1}</button>`;
    })
    .join('');

  container.innerHTML = `
    <button class="stage-topic-btn" id="btn-strip-levels" title="Open all levels">
      ${escapeHtml(topic.topic)}
    </button>
    <div class="stage-bubbles" role="group" aria-label="Stages in this topic">
      ${bubblesHtml}
    </div>
  `;

  container.querySelector('#btn-strip-levels')?.addEventListener('click', onOpenLevels);
  container.querySelectorAll('.stage-bubble:not(:disabled)').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-stage-idx'));
      onSelectActivity(idx);
    });
  });
}

export function renderMissionBar(container, {
  topic,
  activity,
  globalIndex,
  totalActivities,
  nextActivity = null,
  objectivesState,
  completed,
  hintLevel,
  code = '',
  callbacks,
}) {
  const rowsHtml = activity.objectives
    .map((obj, idx) => {
      const raw = objectivesState[idx] || { done: false, current: 0, target: 1 };
      const st = completed
        ? { done: true, current: Math.max(raw.current, raw.target), target: raw.target }
        : raw;
      const pct = st.target > 0 ? Math.min(100, Math.round((st.current / st.target) * 100)) : st.done ? 100 : 0;
      return `
        <div class="objective-row ${st.done ? 'done' : ''}">
          <span class="obj-check">${st.done ? ICONS.check : ''}</span>
          <span class="obj-label">${escapeHtml(obj.label)}</span>
          <span class="obj-progress-wrap">
            <span class="obj-bar"><span class="obj-bar-fill" style="width:${pct}%"></span></span>
            <span class="obj-count">${st.current}/${st.target}</span>
          </span>
        </div>`;
    })
    .join('');

  const commands = activity.practiceMode === 'tutorial' && Array.isArray(activity.commands) ? activity.commands : [];
  const commandTrayHtml = commands.length
    ? `<div class="command-tray">
        <span class="command-tray-label">Commands:</span>
        <div class="command-chips">
          ${commands
            .map(
              (cmd) => `<button class="command-chip" data-cmd="${escapeHtml(cmd)}" title="Click to insert into your code">${escapeHtml(cmd)}</button>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const hintHtml =
    hintLevel > 0
      ? `<div class="hint-banner">
          <div><strong>Hint ${hintLevel}/${activity.hints.length}:</strong> ${activity.hints[hintLevel - 1]}</div>
          ${
            hintLevel < activity.hints.length
              ? `<button class="btn btn-sm" id="btn-next-hint">Next hint</button>`
              : `<button class="btn btn-sm" id="btn-hide-hint">Dismiss</button>`
          }
        </div>`
      : '';

  const suggestionHtml = activity.practiceMode === 'tutorial'
    ? `<div class="practice-help"><strong>${activity.chatChoices ? 'Choose a reply:' : 'Try this code:'}</strong><div class="practice-options">${activity.suggestedCodes
      .map((snippet, index) => `<button class="practice-code" data-suggestion="${index}" title="Use this code in the editor"><code>${escapeHtml(snippet.trim())}</code></button>`)
      .join('')}</div></div>`
    : '';
  const typedLines = code.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#'));
  const nextLine = activity.practiceMode === 'guided'
    ? activity.guidedLines.findIndex((line, index) => typedLines[index]?.trimEnd() !== line.trimEnd())
    : -1;
  const guidedHtml = activity.practiceMode === 'guided'
    ? `<div class="guided-tooltip" role="note"><strong>${nextLine < 0 ? 'All lines match. Press Run.' : `Type line ${nextLine + 1} exactly:`}</strong>${nextLine < 0 ? '' : `<code>${escapeHtml(activity.guidedLines[nextLine])}</code>`}<span>Line ${Math.min(nextLine + 1, activity.guidedLines.length)} of ${activity.guidedLines.length}</span></div>`
    : '';

  const completeCtaHtml =
    completed && nextActivity && globalIndex < totalActivities - 1
      ? `<div class="complete-cta-banner">
          <span>${ICONS.check} Stage ${escapeHtml(activity.codeLabel)} complete!</span>
          <button class="btn btn-meadow btn-sm" id="btn-next-activity-cta">Next Stage (${escapeHtml(nextActivity.codeLabel)}) →</button>
        </div>`
      : '';

  container.innerHTML = `
    <div class="mission-header">
      <div class="mission-title-block">
        <div class="mission-meta">
          <span class="lesson-num">Stage ${escapeHtml(activity.codeLabel)}${completed ? ' ✓' : ''}</span>
          <span class="lesson-topic">${escapeHtml(topic.topic)}</span>
        </div>
        <h2 class="mission-title">${escapeHtml(activity.title)}</h2>
      </div>
      <div class="mission-nav">
        ${activity.practiceMode === 'independent' ? '' : '<button class="btn btn-sm btn-ghost" id="btn-show-hint" title="Show a hint">Hint</button>'}
        <button class="btn btn-sm btn-ghost" id="btn-open-guide" title="Read topic guide">Guide</button>
      </div>
    </div>
    ${activity.prompt ? `<div class="activity-prompt">${escapeHtml(activity.prompt)}</div>` : ''}
    <div class="objectives-list">${rowsHtml}</div>
    ${suggestionHtml}
    ${guidedHtml}
    ${commandTrayHtml}
    ${hintHtml}
    ${completeCtaHtml}
  `;

  container.querySelector('#btn-open-guide')?.addEventListener('click', callbacks.onOpenGuide);
  container.querySelector('#btn-show-hint')?.addEventListener('click', callbacks.onShowHint);
  container.querySelector('#btn-next-hint')?.addEventListener('click', callbacks.onShowHint);
  container.querySelector('#btn-hide-hint')?.addEventListener('click', callbacks.onHideHint);
  container.querySelector('#btn-next-activity-cta')?.addEventListener('click', () => callbacks.onSelectGlobal(globalIndex + 1));
  container.querySelectorAll('[data-suggestion]').forEach((button) => {
    button.addEventListener('click', () => callbacks.onLoadSuggestedCode(activity.suggestedCodes[Number(button.dataset.suggestion)]));
  });
  container.querySelectorAll('.command-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onInsertCommand(btn.getAttribute('data-cmd'));
    });
  });
}

export function renderLessonsPanel(container, {
  tiers = [],
  topics = [],
  activeTopicIndex = 0,
  activeActivityIndex = 0,
  highestUnlockedIndex = 0,
  teacherMode = false,
  expandedTopicIds = new Set(),
  completedIds = new Set(),
  showGuide = false,
  callbacks,
}) {
  const totalActivities = topics.reduce((acc, t) => acc + t.activities.length, 0);
  const completedTotal = topics.reduce(
    (acc, t) => acc + t.activities.filter((a) => completedIds.has(a.id)).length,
    0
  );
  const masteredTopics = topics.filter(
    (t) => t.activities.every((a) => completedIds.has(a.id))
  ).length;

  const activeTopic = topics[activeTopicIndex];
  const activeActivity = activeTopic?.activities[activeActivityIndex];

  if (showGuide && activeTopic && activeActivity) {
    container.innerHTML = `
      <div class="guide-article">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <button class="btn btn-sm btn-ghost" id="btn-back-roadmap">${ICONS.chevronLeft} All Levels</button>
          <span class="lesson-topic">${escapeHtml(activeTopic.topic)}</span>
        </div>
        <div>
          <div class="mission-meta">
            <span class="lesson-num">Stage ${escapeHtml(activeActivity.codeLabel)}</span>
            <span class="lesson-topic">${escapeHtml(activeActivity.title)}</span>
          </div>
          <h2>${escapeHtml(activeTopic.title)}</h2>
        </div>
        <div class="guide-activity-box">
          <div class="guide-activity-head">Goal for Stage ${escapeHtml(activeActivity.codeLabel)}</div>
          <div class="guide-activity-prompt">${escapeHtml(activeActivity.prompt)}</div>
        </div>
        <div>${activeTopic.guideHtml}</div>
        <div class="guide-actions">
          <button class="btn btn-meadow" id="btn-guide-to-code">Back to Code</button>
          <button class="btn" id="btn-load-starter">Load Starter Code</button>
          <button class="btn btn-ghost" id="btn-load-solution">Load Example Solution</button>
        </div>
      </div>
    `;

    container.querySelector('#btn-back-roadmap')?.addEventListener('click', callbacks.onShowRoadmap);
    container.querySelector('#btn-guide-to-code')?.addEventListener('click', callbacks.onBackToCode);
    container.querySelector('#btn-load-starter')?.addEventListener('click', () =>
      callbacks.onLoadCode(activeActivity.starterCode, `Loaded starter code for Stage ${activeActivity.codeLabel}.`)
    );
    container.querySelector('#btn-load-solution')?.addEventListener('click', () =>
      callbacks.onLoadCode(activeActivity.solutionCode, `Loaded example solution for Stage ${activeActivity.codeLabel}. Press Run!`)
    );
    return;
  }

  const renderTopicCard = (topic, tIdx) => {
    const doneCount = topic.activities.filter((a) => completedIds.has(a.id)).length;
    const isMastered = doneCount === topic.activities.length;
    const isCurrentTopic = tIdx === activeTopicIndex;
    const topicFirstGlobal = topic.activities[0]?.globalIndex ?? 0;
    const isTopicLocked = !teacherMode && topicFirstGlobal > highestUnlockedIndex;
    const isExpanded = !isTopicLocked && expandedTopicIds.has(topic.id);

    const dotsHtml = topic.activities
      .map((act) => `<span class="topic-dot ${completedIds.has(act.id) ? 'done' : ''}"></span>`)
      .join('');

    const actRowsHtml = isExpanded
      ? `<div class="topic-activities">
          ${topic.activities
            .map((act, aIdx) => {
              const isDone = completedIds.has(act.id);
              const isCurrent = isCurrentTopic && aIdx === activeActivityIndex;
              const isLocked = !teacherMode && act.globalIndex > highestUnlockedIndex;
              return `<button
                class="topic-act-btn ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''} ${isLocked ? 'locked' : ''}"
                data-t-idx="${tIdx}"
                data-a-idx="${aIdx}"
                ${isLocked ? 'disabled' : ''}
              >
                <span class="topic-act-check">${isLocked ? ICONS.lock : isDone ? ICONS.check : escapeHtml(act.codeLabel)}</span>
                <span class="topic-act-title">${escapeHtml(act.title)}</span>
                <span class="stage-badge">${isLocked ? 'Locked' : isDone ? 'Done' : escapeHtml(act.stage)}</span>
              </button>`;
            })
            .join('')}
        </div>`
      : '';

    return `
      <div class="ladder-node ${isMastered ? 'completed' : ''} ${isCurrentTopic ? 'current' : ''} ${isTopicLocked ? 'locked' : ''}">
        <div class="topic-accordion ${isMastered ? 'mastered' : ''} ${isCurrentTopic ? 'current' : ''} ${isExpanded ? 'expanded' : ''} ${isTopicLocked ? 'locked' : ''}">
          <button
            class="topic-head-btn"
            data-toggle-topic="${topic.id}"
            aria-expanded="${isExpanded}"
            ${isTopicLocked ? 'disabled' : ''}
          >
            <span class="lesson-card-num">${isTopicLocked ? ICONS.lock : isMastered ? ICONS.check : topic.number}</span>
            <span class="lesson-card-body">
              <div class="lesson-card-topic">${escapeHtml(topic.topic)}${isMastered ? ' · Mastered ★' : isTopicLocked ? ' · Locked' : ''}</div>
              <div class="lesson-card-title">${escapeHtml(topic.title)}</div>
              <div class="lesson-card-desc">${escapeHtml(isTopicLocked ? 'Complete the previous topic to unlock these 10 stages.' : topic.summary)}</div>
            </span>
            <span class="topic-mastery-wrap">
              <span class="topic-mastery-dots">${dotsHtml}</span>
              <span class="topic-mastery-text">${doneCount}/${topic.activities.length}</span>
              ${isTopicLocked ? '' : `<span class="topic-chevron">${ICONS.chevronDown}</span>`}
            </span>
          </button>
          ${actRowsHtml}
        </div>
      </div>`;
  };

  const ladderHtml = tiers
    .map((tier) => {
      const items = topics
        .map((t, idx) => ({ t, idx }))
        .filter(({ t }) => t.tier === tier.id);
      if (!items.length) return '';
      return `
        <div class="ladder-tier">
          <div class="ladder-tier-head">
            <div class="ladder-tier-title">${escapeHtml(tier.name)}</div>
            <div class="ladder-tier-sub">${escapeHtml(tier.subtitle)}</div>
          </div>
          <div class="ladder-list">
            ${items.map(({ t, idx }) => renderTopicCard(t, idx)).join('')}
          </div>
        </div>`;
    })
    .join('');

  container.innerHTML = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-bottom:14px;gap:8px;">
      <div>
        <div style="font-family:var(--font-display);font-size:18px;font-weight:700;">Stage Map</div>
        <div style="font-size:12px;color:var(--text-secondary);">${completedTotal} of ${totalActivities} stages complete · ${masteredTopics} of ${topics.length} topics mastered</div>
      </div>
      <button class="btn btn-sm" id="btn-view-current-guide">Topic Guide</button>
    </div>
    ${ladderHtml}
    <div class="levels-footer">
      <label class="teacher-toggle">
        <input type="checkbox" id="chk-teacher-mode" ${teacherMode ? 'checked' : ''} />
        <span><strong>Teacher Mode</strong> — unlock all stages</span>
      </label>
      <div class="levels-footer-actions">
        <button class="btn btn-sm" id="btn-replay-tutorial">${ICONS.tutorial} <span>Replay Tutorial</span></button>
        <button class="btn btn-sm btn-ghost" id="btn-reset-all">Reset Progress</button>
      </div>
    </div>
  `;

  container.querySelector('#btn-view-current-guide')?.addEventListener('click', callbacks.onShowGuide);
  container.querySelector('#btn-replay-tutorial')?.addEventListener('click', callbacks.onReplayTutorial);
  container.querySelector('#btn-reset-all')?.addEventListener('click', callbacks.onResetProgress);
  container.querySelector('#chk-teacher-mode')?.addEventListener('change', (e) => {
    callbacks.onToggleTeacherMode(Boolean(e.target.checked));
  });
  container.querySelectorAll('[data-toggle-topic]:not(:disabled)').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onToggleTopic(btn.getAttribute('data-toggle-topic'));
    });
  });
  container.querySelectorAll('.topic-act-btn:not(:disabled)').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ti = Number(btn.getAttribute('data-t-idx'));
      const ai = Number(btn.getAttribute('data-a-idx'));
      callbacks.onSelectActivity(ti, ai, true);
    });
  });
}

export function renderMarketPanel(container, {
  engine,
  onBuySeed,
  onSellItem,
  onSellAll,
  onBuyUpgrade,
  onInsertSnippet,
}) {
  const coins = Math.floor(engine.inventory[Items.Coins] || 0);
  const seedList = [
    { entity: Entities.Carrot, icon: ICONS.Carrot, desc: 'Sells for 6g (3× profit!)' },
    { entity: Entities.Pumpkin, icon: ICONS.Pumpkin, desc: 'Sells for 14g or Mega-Pumpkin!' },
    { entity: Entities.Sunflower, icon: ICONS.Power, desc: 'Max-petal gives 25 Power!' },
    { entity: Entities.Wheat, icon: ICONS.Wheat, desc: 'Regrows free on Grassland' },
  ];

  const sellList = [
    { item: Items.Wheat, icon: ICONS.Wheat },
    { item: Items.Carrot, icon: ICONS.Carrot },
    { item: Items.Pumpkin, icon: ICONS.Pumpkin },
    { item: Items.Wood, icon: ICONS.Wood },
    { item: Items.Power, icon: ICONS.Power },
  ];

  const totalCrops =
    Math.floor(engine.inventory[Items.Wheat] || 0) +
    Math.floor(engine.inventory[Items.Carrot] || 0) +
    Math.floor(engine.inventory[Items.Pumpkin] || 0);

  const seedCards = seedList
    .map((s) => {
      const price = SEED_PRICES[s.entity];
      const owned = Math.floor(engine.seeds[s.entity] || 0);
      const snippet = `buy_seed(Entities.${s.entity}, 1)`;
      return `
        <div class="market-card">
          <div class="market-head">
            <span class="market-name">${s.icon} ${s.entity} Seed</span>
            <span class="market-price">${price}g</span>
          </div>
          <div class="market-meta">${escapeHtml(s.desc)} · Owned: <strong>${owned}</strong></div>
          <div class="market-actions">
            <button class="btn btn-sm btn-meadow btn-buy-seed" data-entity="${s.entity}" data-qty="1" ${coins < price ? 'disabled' : ''}>Buy 1</button>
            <button class="btn btn-sm btn-buy-seed" data-entity="${s.entity}" data-qty="5" ${coins < price * 5 ? 'disabled' : ''}>Buy 5</button>
          </div>
          <button class="market-code" data-snippet="${escapeHtml(snippet)}" title="Insert into main.py">${escapeHtml(snippet)}</button>
        </div>`;
    })
    .join('');

  const sellCards = sellList
    .map((s) => {
      const price = SELL_PRICES[s.item];
      const owned = Math.floor(engine.inventory[s.item] || 0);
      const snippet = `sell(Items.${s.item}, 1)`;
      return `
        <div class="market-card">
          <div class="market-head">
            <span class="market-name">${s.icon} ${s.item}</span>
            <span class="market-price">+${price}g</span>
          </div>
          <div class="market-meta">In basket: <strong>${owned}</strong></div>
          <div class="market-actions">
            <button class="btn btn-sm btn-primary btn-sell-item" data-item="${s.item}" data-qty="1" ${owned < 1 ? 'disabled' : ''}>Sell 1</button>
            <button class="btn btn-sm btn-sell-item" data-item="${s.item}" data-qty="${Math.max(1, owned)}" ${owned < 1 ? 'disabled' : ''}>Sell All (${owned})</button>
          </div>
          <button class="market-code" data-snippet="${escapeHtml(snippet)}" title="Insert into main.py">${escapeHtml(snippet)}</button>
        </div>`;
    })
    .join('');

  const upgradeCards = UPGRADES.map((up) => {
    const lvl = engine.upgrades[up.id] ?? 0;
    const current = up.levels[lvl];
    const next = up.levels[lvl + 1] || null;
    const canAfford = next ? engine.canAffordUpgrade(up.id) : false;

    const costHtml = next
      ? Object.entries(next.cost)
          .map(([item, qty]) => {
            const have = Math.floor(engine.inventory[item] || 0);
            const short = have < qty;
            return `<span class="cost-chip ${short ? 'short' : ''}">${have}/${qty} ${item}</span>`;
          })
          .join('')
      : `<span class="cost-chip">Max level</span>`;

    return `
      <div class="upgrade-card">
        <div class="upgrade-top">
          <div class="upgrade-name">${escapeHtml(up.name)}</div>
          <span class="upgrade-level">Lv ${lvl + 1}/${up.levels.length}</span>
        </div>
        <div class="upgrade-stat">${escapeHtml(current.label)}${next ? ` → ${escapeHtml(next.label)}` : ''}</div>
        <div class="upgrade-cost">${costHtml}</div>
        <button class="btn btn-sm ${canAfford ? 'btn-meadow' : ''} btn-buy-upgrade" data-id="${up.id}" ${!canAfford ? 'disabled' : ''}>
          ${next ? 'Upgrade' : 'Maxed'}
        </button>
      </div>`;
  }).join('');

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:6px;">
      <div>
        <div style="font-family:var(--font-display);font-size:18px;font-weight:700;">Village Market</div>
        <div style="font-size:12px;color:var(--text-secondary);">Trade with the Merchant or upgrade your homestead.</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="resource-pill coin-pill" style="cursor:default;">${ICONS.Coins} ${coins} Coins</span>
        <button class="btn btn-sm btn-primary" id="btn-market-sell-all" ${totalCrops < 1 ? 'disabled' : ''}>Sell All Crops (${totalCrops})</button>
      </div>
    </div>

    <h3 class="market-section-title">Buy Seeds</h3>
    <div class="market-grid">${seedCards}</div>

    <h3 class="market-section-title">Sell Harvest &amp; Goods</h3>
    <div class="market-grid">${sellCards}</div>

    <h3 class="market-section-title">Homestead Upgrades</h3>
    <div class="upgrades-grid">${upgradeCards}</div>
  `;

  container.querySelector('#btn-market-sell-all')?.addEventListener('click', onSellAll);
  container.querySelectorAll('.btn-buy-seed').forEach((btn) => {
    btn.addEventListener('click', () => onBuySeed(btn.getAttribute('data-entity'), Number(btn.getAttribute('data-qty'))));
  });
  container.querySelectorAll('.btn-sell-item').forEach((btn) => {
    btn.addEventListener('click', () => onSellItem(btn.getAttribute('data-item'), Number(btn.getAttribute('data-qty'))));
  });
  container.querySelectorAll('.btn-buy-upgrade').forEach((btn) => {
    btn.addEventListener('click', () => onBuyUpgrade(btn.getAttribute('data-id')));
  });
  container.querySelectorAll('.market-code').forEach((btn) => {
    btn.addEventListener('click', () => onInsertSnippet(btn.getAttribute('data-snippet')));
  });
}

/**
 * Joyful CodeMonkey / Hour-of-Code style Stage Complete Modal.
 */
export function renderVictoryModal(container, {
  topic,
  activity,
  nextActivity,
  topicJustMastered,
  rewardSummary,
  onNext,
  onStay,
}) {
  if (!container) return;
  const starCount = topicJustMastered ? 5 : 3;
  const starsHtml = Array.from({ length: starCount }, () => `<span class="victory-star">${ICONS.star}</span>`).join('');
  const isNewTopic = nextActivity && nextActivity.topicNumber !== topic.number;
  const nextLabel = nextActivity
    ? isNewTopic
      ? `Start Topic ${nextActivity.topicNumber} (${nextActivity.codeLabel}) →`
      : `Next Stage (${nextActivity.codeLabel}) →`
    : '';

  container.innerHTML = `
    <div class="victory-backdrop" id="victory-modal" role="dialog" aria-modal="true" aria-label="Stage complete">
      <div class="victory-card">
        <div class="victory-stars">${starsHtml}</div>
        <div class="victory-kicker">${topicJustMastered ? `Topic ${topic.number} Mastered!` : `Stage ${escapeHtml(activity.codeLabel)} Complete!`}</div>
        <h2 class="victory-title">${escapeHtml(activity.title)}</h2>
        <p class="victory-text">${escapeHtml(activity.victoryText || 'Awesome work — stage complete!')}</p>
        ${rewardSummary ? `<div class="victory-reward">${escapeHtml(rewardSummary)}</div>` : ''}
        <div class="victory-actions">
          ${nextActivity ? `<button class="btn btn-meadow" id="btn-victory-next">${escapeHtml(nextLabel)}</button>` : ''}
          <button class="btn ${nextActivity ? 'btn-ghost' : 'btn-primary'}" id="btn-victory-stay">${nextActivity ? 'Stay on Stage' : 'Keep Farming!'}</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-victory-next')?.addEventListener('click', () => {
    container.innerHTML = '';
    onNext();
  });
  container.querySelector('#btn-victory-stay')?.addEventListener('click', () => {
    container.innerHTML = '';
    onStay();
  });
  container.querySelector('#victory-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'victory-modal') {
      container.innerHTML = '';
      onStay();
    }
  });
}

export function appendConsoleEntry(logEl, kind, text, errorObj = null) {
  const entry = document.createElement('div');
  entry.className = `console-entry ${kind}`;
  entry.textContent = text;
  logEl.appendChild(entry);

  if (errorObj) {
    const card = document.createElement('div');
    card.className = 'error-card';
    const tip = explainPythonError(errorObj);
    card.innerHTML = `
      <div><strong>${escapeHtml(errorObj.type)}</strong> on <code>${escapeHtml(errorObj.file)}:${errorObj.line}</code> — ${escapeHtml(errorObj.message)}</div>
      <div class="error-tip">Tip: ${escapeHtml(tip)}</div>
    `;
    logEl.appendChild(card);
  }

  while (logEl.children.length > 220) {
    logEl.removeChild(logEl.firstChild);
  }
  logEl.scrollTop = logEl.scrollHeight;
}

export function showToast(container, title, subtitle) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `
    <span style="color:#96dfa9;display:grid;place-items:center;">${ICONS.check}</span>
    <div>
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-sub">${escapeHtml(subtitle)}</div>
    </div>
  `;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 260ms ease, transform 260ms ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 280);
  }, 4200);
}
