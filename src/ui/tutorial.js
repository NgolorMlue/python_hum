import { ICONS } from './icons.js';

export const TUTORIAL_STEPS = Object.freeze([
  {
    id: 'welcome',
    target: '.canvas-diorama',
    title: 'Welcome to PyFarm!',
    body: 'Meet Pip, your floating AI Farmer robot, and the friendly Village Merchant! Drag the 3D land to look around anytime.',
    bullets: [
      'Real Python runs right inside your browser.',
      'Learn step by step from print() to a smart self-sustaining farm!',
    ],
    prefer: 'right',
  },
  {
    id: 'mission',
    target: '#mission-bar',
    title: 'Read Your Goal & Click Commands',
    body: 'Every stage gives you one clear goal — no guessing needed!',
    bullets: [
      'Click the helper command chips to insert Python right into your code.',
      'Need a nudge? Tap Hint or Guide anytime.',
    ],
    prefer: 'left',
  },
  {
    id: 'run',
    target: '#btn-run',
    title: 'Press Run to Watch Pip Go!',
    body: 'Click the big orange Run button to execute your code and watch Pip and the Merchant react live in 3D!',
    bullets: [
      'Every run starts cleanly from the stage starting spot.',
      'Type Hello! between the quotes in Stage 1.1, then press Run.',
    ],
    prefer: 'bottom',
    hasRunAction: true,
  },
  {
    id: 'stages',
    target: '#topbar-stage-strip',
    title: 'Level Up Stage by Stage',
    body: 'Complete each stage to unlock the next one — just like Hour of Code and CodeMonkey!',
    bullets: [
      'Finish all 10 stages in a topic to earn a Mastery Star ★ and unlock the next topic.',
      'Tap Tutorial in the top bar anytime to replay this tour.',
    ],
    prefer: 'bottom',
  },
]);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export class StartingTutorial {
  constructor({ onSwitchTab, onComplete, onRunFirstActivity }) {
    this.onSwitchTab = onSwitchTab;
    this.onComplete = onComplete;
    this.onRunFirstActivity = onRunFirstActivity;
    this.stepIndex = 0;
    this.openState = false;
    this.root = null;
    this.spotlightEl = null;
    this.cardEl = null;
    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._onResize = () => this.reposition();
  }

  isOpen() {
    return this.openState;
  }

  open(startStep = 0) {
    if (typeof this.onSwitchTab === 'function') {
      this.onSwitchTab('code');
    }
    this.stepIndex = clamp(startStep, 0, TUTORIAL_STEPS.length - 1);
    this.openState = true;
    this._mount();
    this._renderStep();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('resize', this._onResize);
  }

  close(markDone = true) {
    if (!this.openState) return;
    this.openState = false;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('resize', this._onResize);
    if (this.root) {
      this.root.remove();
      this.root = null;
      this.spotlightEl = null;
      this.cardEl = null;
    }
    if (markDone && typeof this.onComplete === 'function') {
      this.onComplete();
    }
  }

  next() {
    if (this.stepIndex < TUTORIAL_STEPS.length - 1) {
      this.stepIndex++;
      this._renderStep();
    } else {
      this.close(true);
    }
  }

  prev() {
    if (this.stepIndex > 0) {
      this.stepIndex--;
      this._renderStep();
    }
  }

  _handleKeyDown(e) {
    if (!this.openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close(true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.prev();
    }
  }

  _mount() {
    if (this.root) this.root.remove();
    const layer = document.createElement('div');
    layer.className = 'tutorial-layer';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', 'PyFarm Starting Tutorial');

    const backdrop = document.createElement('div');
    backdrop.className = 'tutorial-backdrop';
    backdrop.addEventListener('click', () => this.close(true));

    const spotlight = document.createElement('div');
    spotlight.className = 'tutorial-spotlight';

    const card = document.createElement('div');
    card.className = 'tutorial-card';

    layer.appendChild(backdrop);
    layer.appendChild(spotlight);
    layer.appendChild(card);
    document.body.appendChild(layer);

    this.root = layer;
    this.spotlightEl = spotlight;
    this.cardEl = card;
  }

  _renderStep() {
    if (!this.cardEl) return;
    const step = TUTORIAL_STEPS[this.stepIndex];
    const isFirst = this.stepIndex === 0;
    const isLast = this.stepIndex === TUTORIAL_STEPS.length - 1;

    const bulletsHtml = step.bullets.map((line) => `<li>${line}</li>`).join('');
    const dotsHtml = TUTORIAL_STEPS.map(
      (_, i) => `<button class="tutorial-dot ${i === this.stepIndex ? 'active' : i < this.stepIndex ? 'done' : ''}" data-step="${i}" aria-label="Go to step ${i + 1}"></button>`
    ).join('');

    const runCtaHtml = step.hasRunAction
      ? `<button class="btn btn-meadow btn-sm" id="tut-run-first">${ICONS.play} <span>Try Stage 1.1 Now!</span></button>`
      : '';

    this.cardEl.innerHTML = `
      <div class="tutorial-head">
        <div class="tutorial-avatar">${ICONS.aiFarmer}</div>
        <div class="tutorial-head-text">
          <div class="tutorial-kicker">Tutorial · Step ${this.stepIndex + 1} of ${TUTORIAL_STEPS.length}</div>
          <h2 class="tutorial-title">${step.title}</h2>
        </div>
        <button class="btn btn-ghost btn-sm tutorial-skip" id="tut-skip" title="Skip tutorial">Skip</button>
      </div>
      <p class="tutorial-body">${step.body}</p>
      <ul class="tutorial-bullets">${bulletsHtml}</ul>
      ${runCtaHtml ? `<div class="tutorial-try-row">${runCtaHtml}</div>` : ''}
      <div class="tutorial-footer">
        <div class="tutorial-dots">${dotsHtml}</div>
        <div class="tutorial-nav">
          <button class="btn btn-sm" id="tut-prev" ${isFirst ? 'disabled' : ''}>Back</button>
          <button class="btn btn-primary btn-sm" id="tut-next">${isLast ? 'Let’s Go!' : 'Next'}</button>
        </div>
      </div>
    `;

    this.cardEl.querySelector('#tut-skip')?.addEventListener('click', () => this.close(true));
    this.cardEl.querySelector('#tut-prev')?.addEventListener('click', () => this.prev());
    this.cardEl.querySelector('#tut-next')?.addEventListener('click', () => this.next());
    this.cardEl.querySelector('#tut-run-first')?.addEventListener('click', () => {
      this.close(true);
      if (typeof this.onRunFirstActivity === 'function') {
        this.onRunFirstActivity();
      }
    });
    this.cardEl.querySelectorAll('.tutorial-dot').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stepIndex = Number(btn.getAttribute('data-step'));
        this._renderStep();
      });
    });

    requestAnimationFrame(() => this.reposition());
  }

  reposition() {
    if (!this.openState || !this.cardEl || !this.spotlightEl) return;
    const step = TUTORIAL_STEPS[this.stepIndex];
    const target = document.querySelector(step.target);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 6;
    const margin = 12;

    const cardRect = this.cardEl.getBoundingClientRect();
    const cw = Math.min(cardRect.width || 360, vw - margin * 2);
    const ch = cardRect.height || 240;

    if (!target) {
      this.spotlightEl.style.opacity = '0';
      this.cardEl.style.left = `${Math.round((vw - cw) / 2)}px`;
      this.cardEl.style.top = `${Math.round((vh - ch) / 2)}px`;
      return;
    }

    const r = target.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      this.spotlightEl.style.opacity = '0';
      this.cardEl.style.left = `${Math.round((vw - cw) / 2)}px`;
      this.cardEl.style.top = `${Math.round((vh - ch) / 2)}px`;
      return;
    }

    const sx = clamp(r.left - pad, 4, vw - 8);
    const sy = clamp(r.top - pad, 4, vh - 8);
    const sw = clamp(r.width + pad * 2, 16, vw - sx - 4);
    const sh = clamp(r.height + pad * 2, 16, vh - sy - 4);

    this.spotlightEl.style.opacity = '1';
    this.spotlightEl.style.left = `${Math.round(sx)}px`;
    this.spotlightEl.style.top = `${Math.round(sy)}px`;
    this.spotlightEl.style.width = `${Math.round(sw)}px`;
    this.spotlightEl.style.height = `${Math.round(sh)}px`;

    const gap = 14;
    let left = margin;
    let top = margin;

    if (step.prefer === 'right' && sx + sw + gap + cw <= vw - margin) {
      left = sx + sw + gap;
      top = sy + (sh - ch) / 2;
    } else if (step.prefer === 'left' && sx - gap - cw >= margin) {
      left = sx - gap - cw;
      top = sy + (sh - ch) / 2;
    } else if (step.prefer === 'top' && sy - gap - ch >= margin) {
      left = sx + (sw - cw) / 2;
      top = sy - gap - ch;
    } else if (sy + sh + gap + ch <= vh - margin) {
      left = sx + (sw - cw) / 2;
      top = sy + sh + gap;
    } else if (sy - gap - ch >= margin) {
      left = sx + (sw - cw) / 2;
      top = sy - gap - ch;
    } else {
      left = (vw - cw) / 2;
      top = (vh - ch) / 2;
    }

    left = clamp(left, margin, Math.max(margin, vw - cw - margin));
    top = clamp(top, margin, Math.max(margin, vh - ch - margin));

    this.cardEl.style.left = `${Math.round(left)}px`;
    this.cardEl.style.top = `${Math.round(top)}px`;
  }
}
