import { Directions, Entities, Grounds, Items } from './constants.js';
import { ITEM_COLORS } from './soundEngine.js';

function roundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export class FarmRenderer {
  constructor(canvas, engine, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.avatar = options.avatar === 'human' ? 'human' : 'ai_farmer';
    this.onHoverTile = options.onHoverTile || null;
    this.merchantSpeech = '';
    this.merchantSpeechUntil = 0;
    this.conversationMode = false;
    this.conversationPrompt = '';
    this.farmerSpeech = '';
    this.farmerSpeechUntil = 0;

    this.width = 600;
    this.height = 500;
    this.dpr = 1;
    this.layout = { originX: 0, originY: 0, boardSize: 300, tileSize: 60, gap: 4, n: 5 };

    this.workerVis = {
      fromX: engine.worker.x,
      fromY: engine.worker.y,
      toX: engine.worker.x,
      toY: engine.worker.y,
      moveStart: 0,
      moveDuration: 0.18,
      wrapped: false,
      actionType: null,
      actionStart: 0,
      actionDuration: 0.25,
      x: engine.worker.x,
      y: engine.worker.y,
    };

    this.hoveredTile = null;
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.decorTufts = this._generateDecorTufts();
    this.time = 0;

    this._bindEvents();
    this._setupResizeObserver();
  }

  showMerchantSpeech(text) {
    this.merchantSpeech = String(text || '').slice(0, 56);
    this.merchantSpeechUntil = this.time + 3.6;
  }

  setConversationMode(active) {
    this.conversationMode = active;
    this.setAvatar(active ? 'human' : 'ai_farmer');
  }

  setConversationPrompt(text) {
    this.conversationPrompt = String(text || '');
    this.merchantSpeech = '';
    this.farmerSpeech = '';
  }

  showFarmerSpeech(text) {
    this.farmerSpeech = String(text || '').slice(0, 56);
    this.farmerSpeechUntil = this.time + 4.0;
  }

  _generateDecorTufts() {
    const tufts = [];
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * Math.PI * 2 + (i % 3) * 0.17;
      const dist = 0.62 + ((i * 37) % 100) / 360;
      tufts.push({
        angle,
        dist,
        size: 4 + (i % 4) * 1.4,
        flower: i % 5 === 0 ? '#f8f0dc' : i % 7 === 0 ? '#f2cc6b' : null,
      });
    }
    return tufts;
  }

  setAvatar(avatar) {
    this.avatar = avatar === 'human' ? 'human' : 'ai_farmer';
  }

  syncWorkerImmediate() {
    this.workerVis.fromX = this.engine.worker.x;
    this.workerVis.fromY = this.engine.worker.y;
    this.workerVis.toX = this.engine.worker.x;
    this.workerVis.toY = this.engine.worker.y;
    this.workerVis.x = this.engine.worker.x;
    this.workerVis.y = this.engine.worker.y;
    this.workerVis.actionType = null;
  }

  animateAction(event, durationSec = 0.22) {
    if (!event) return;
    const dur = clamp(durationSec, 0.08, 0.65);

    if (event.type === 'move') {
      const dx = Math.abs(event.x - event.fromX);
      const dy = Math.abs(event.y - event.fromY);
      this.workerVis.wrapped = dx > 1 || dy > 1;
      this.workerVis.fromX = event.fromX;
      this.workerVis.fromY = event.fromY;
      this.workerVis.toX = event.x;
      this.workerVis.toY = event.y;
      this.workerVis.moveStart = this.time;
      this.workerVis.moveDuration = dur;
      return;
    }

    this.workerVis.fromX = this.engine.worker.x;
    this.workerVis.fromY = this.engine.worker.y;
    this.workerVis.toX = this.engine.worker.x;
    this.workerVis.toY = this.engine.worker.y;
    this.workerVis.wrapped = false;

    this.workerVis.actionType = event.type;
    this.workerVis.actionStart = this.time;
    this.workerVis.actionDuration = event.type === 'flip' ? Math.max(0.45, dur) : Math.max(0.18, dur);

    const tileCenter = this._tileToCanvasCenter(event.x ?? this.engine.worker.x, event.y ?? this.engine.worker.y);

    if (event.type === 'chop') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#b47846', 11, 56);
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#e2b682', 6, 42);
      this._addPopup(tileCenter.cx, tileCenter.cy - 12, `+${event.amount} Wood`, '#f2ca94', false);
    } else if (event.type === 'fetch_water') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#62c2f5', 14, 52);
      this.ripples.push({ x: tileCenter.cx, y: tileCenter.cy, life: 0, maxLife: 0.72, maxR: 38 });
      this._addPopup(tileCenter.cx, tileCenter.cy - 12, `+${event.amount} Water`, '#8ad4ff', false);
    } else if (event.type === 'upgrade_camp') {
      const campCenter = this._tileToCanvasCenter(0, 0);
      this._spawnBurst(campCenter.cx, campCenter.cy, '#ffd66b', 24, 88);
      this._spawnBurst(campCenter.cx, campCenter.cy, '#e6916f', 12, 66);
      this._addPopup(campCenter.cx, campCenter.cy - 18, `Camp Lv ${event.level}!`, '#ffe382', true);
    } else if (event.type === 'till') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#734b2c', 9, 46);
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#a1734a', 5, 34);
    } else if (event.type === 'plant') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#f0d377', 7, 36);
    } else if (event.type === 'water') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#5bb5e8', 11, 44);
    } else if (event.type === 'harvest') {
      const col = ITEM_COLORS[event.item] || '#f0cf65';
      this._spawnBurst(tileCenter.cx, tileCenter.cy, col, event.bonus ? 18 : 10, event.bonus ? 68 : 48);
      this._addPopup(tileCenter.cx, tileCenter.cy - 10, `+${event.amount} ${event.item}`, col, event.bonus);
    } else if (event.type === 'mega_harvest') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#f59c3d', 28, 92);
      this._spawnBurst(tileCenter.cx, tileCenter.cy, '#fae178', 16, 75);
      this._addPopup(tileCenter.cx, tileCenter.cy - 14, `MEGA +${event.amount}!`, '#ffcf66', true);
    } else if (event.type === 'flip') {
      this._spawnBurst(tileCenter.cx, tileCenter.cy - 16, '#f6d463', 10, 52);
    } else if (event.type === 'clear') {
      this.syncWorkerImmediate();
      this.particles = [];
      this.ripples = [];
      this.popups = [];
    }
  }

  _spawnBurst(cx, cy, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const mag = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 24,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.34,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  }

  _addPopup(cx, cy, text, color, big = false) {
    this.popups.push({ x: cx, y: cy, text, color, big, life: 0, maxLife: big ? 1.55 : 0.98 });
  }

  _bindEvents() {
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const coord = this._canvasToTile(e.clientX - rect.left, e.clientY - rect.top);
      const changed =
        (coord?.x ?? -1) !== (this.hoveredTile?.x ?? -1) ||
        (coord?.y ?? -1) !== (this.hoveredTile?.y ?? -1);
      this.hoveredTile = coord;
      if (changed && this.onHoverTile) {
        this.onHoverTile(coord ? this.engine.getTile(coord.x, coord.y) : null);
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (this.hoveredTile !== null) {
        this.hoveredTile = null;
        if (this.onHoverTile) this.onHoverTile(null);
      }
    });
  }

  _setupResizeObserver() {
    this._resize();
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(this.canvas.parentElement || this.canvas);
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.width = Math.max(240, rect.width);
    this.height = Math.max(220, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _computeLayout() {
    const n = this.engine.size;
    const padX = Math.max(44, this.width * 0.09);
    const padY = Math.max(44, this.height * 0.1);
    const boardSize = Math.max(200, Math.min(this.width - padX * 2, this.height - padY * 2));
    const gap = Math.max(2, Math.min(5, 22 / n));
    const tileSize = (boardSize - gap * (n - 1)) / n;
    const originX = (this.width - boardSize) / 2;
    const originY = (this.height - boardSize) / 2 + 6;
    this.layout = { originX, originY, boardSize, tileSize, gap, n };
  }

  _tileToCanvasRect(x, y) {
    const { originX, originY, tileSize, gap, n } = this.layout;
    const drawRow = n - 1 - y;
    return {
      rx: originX + x * (tileSize + gap),
      ry: originY + drawRow * (tileSize + gap),
      size: tileSize,
    };
  }

  _tileToCanvasCenter(x, y) {
    const { rx, ry, size } = this._tileToCanvasRect(x, y);
    return { cx: rx + size / 2, cy: ry + size / 2, size };
  }

  _canvasToTile(px, py) {
    const { originX, originY, boardSize, tileSize, gap, n } = this.layout;
    if (px < originX || py < originY || px > originX + boardSize || py > originY + boardSize) {
      return null;
    }
    const col = Math.floor((px - originX) / (tileSize + gap));
    const drawRow = Math.floor((py - originY) / (tileSize + gap));
    if (col < 0 || col >= n || drawRow < 0 || drawRow >= n) return null;
    return { x: col, y: n - 1 - drawRow };
  }

  render(dt) {
    this.time += dt;
    this._computeLayout();
    if (this.conversationMode) {
      this._drawConversation();
      return;
    }

    const moveT = clamp((this.time - this.workerVis.moveStart) / this.workerVis.moveDuration, 0, 1);
    const eased = easeOutCubic(moveT);
    if (this.workerVis.wrapped) {
      this.workerVis.x = moveT < 0.5 ? this.workerVis.fromX : this.workerVis.toX;
      this.workerVis.y = moveT < 0.5 ? this.workerVis.fromY : this.workerVis.toY;
    } else {
      this.workerVis.x = this.workerVis.fromX + (this.workerVis.toX - this.workerVis.fromX) * eased;
      this.workerVis.y = this.workerVis.fromY + (this.workerVis.toY - this.workerVis.fromY) * eased;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) this.ripples.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y -= 28 * dt;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this._drawMeadowBackdrop(ctx);
    this._drawFence(ctx);
    this._drawTiles(ctx);
    this._drawCampLandmark(ctx);
    this._drawMegaPumpkins(ctx);
    this._drawCrops(ctx);
    this._drawHoverAndLabels(ctx);
    this._drawRipples(ctx);
    this._drawWorker(ctx);
    this._drawParticles(ctx);
    this._drawPopups(ctx);
    this._drawSpeechBubble(ctx);
  }

  _drawConversation() {
    const ctx = this.ctx;
    const { width: w, height: h } = this;
    const scale = Math.min(w / 180, h / 95);
    const background = ctx.createLinearGradient(0, 0, 0, h);
    background.addColorStop(0, '#f6e9d1');
    background.addColorStop(1, '#e4c89d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);

    const people = [w * 0.3, w * 0.7];
    for (const x of people) {
      ctx.fillStyle = 'rgba(75, 49, 28, 0.15)';
      ctx.beginPath();
      ctx.ellipse(x, h * 0.81, 35 * scale, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(people[0], h * 0.8);
    ctx.scale(scale, scale);
    this._drawFarmerSprite(ctx, Directions.South, 0, null, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(people[1], h * 0.8);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#b75f3e';
    roundedRect(ctx, -11, -11, 22, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#f4cfa9';
    ctx.beginPath();
    ctx.arc(0, -19, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d6b4a';
    roundedRect(ctx, -12, -30, 24, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#25221d';
    ctx.beginPath();
    ctx.arc(-4, -20, 1.4, 0, Math.PI * 2);
    ctx.arc(4, -20, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const merchantLine = this.merchantSpeech && this.time < this.merchantSpeechUntil
      ? this.merchantSpeech : this.conversationPrompt;
    const bubbles = [this.time < this.farmerSpeechUntil ? this.farmerSpeech : '', merchantLine];
    bubbles.forEach((line, index) => {
      if (!line) return;
      const bw = Math.min(w * 0.4, 260);
      const x = clamp(people[index] - bw / 2, 8, w - bw - 8);
      const y = Math.max(12, h * 0.8 - 40 * scale - 46);
      ctx.fillStyle = index ? '#fff7e8' : '#f4fff6';
      ctx.strokeStyle = '#b9a98d';
      roundedRect(ctx, x, y, bw, 40, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#24312a';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${index ? 'Merchant' : 'Farmer'}: ${line}`, x + bw / 2, y + 20, bw - 16);
    });
  }

  _drawMeadowBackdrop(ctx) {
    const cx = this.width / 2;
    const cy = this.height / 2 + 6;
    const radius = Math.max(this.width, this.height) * 0.52;
    for (const tuft of this.decorTufts) {
      const x = cx + Math.cos(tuft.angle) * radius * tuft.dist * 0.85;
      const y = cy + Math.sin(tuft.angle) * radius * tuft.dist * 0.62;
      const sway = Math.sin(this.time * 1.6 + tuft.angle * 3) * 1.5;

      ctx.strokeStyle = 'hsla(118, 30%, 40%, 0.38)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 3, y - tuft.size, x - 4 + sway, y - tuft.size * 1.2);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 3, y - tuft.size * 0.9, x + 4 + sway, y - tuft.size * 1.1);
      ctx.stroke();

      if (tuft.flower) {
        ctx.fillStyle = tuft.flower;
        ctx.beginPath();
        ctx.arc(x + sway * 0.6, y - tuft.size * 1.15, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawFence(ctx) {
    const { originX, originY, boardSize } = this.layout;
    const pad = 11;
    const fx = originX - pad;
    const fy = originY - pad;
    const fw = boardSize + pad * 2;
    const fh = boardSize + pad * 2;

    ctx.fillStyle = 'hsla(95, 22%, 34%, 0.24)';
    roundedRect(ctx, fx - 2, fy + 6, fw + 4, fh + 4, 18);
    ctx.fill();

    ctx.fillStyle = '#c5ad85';
    roundedRect(ctx, fx, fy, fw, fh, 16);
    ctx.fill();

    ctx.strokeStyle = '#92663e';
    ctx.lineWidth = 5;
    roundedRect(ctx, fx - 3, fy - 3, fw + 6, fh + 6, 18);
    ctx.stroke();

    ctx.strokeStyle = '#b9885a';
    ctx.lineWidth = 2;
    roundedRect(ctx, fx - 3, fy - 4, fw + 6, fh + 6, 18);
    ctx.stroke();

    const corners = [
      [fx - 4, fy - 4],
      [fx + fw + 4, fy - 4],
      [fx - 4, fy + fh + 4],
      [fx + fw + 4, fy + fh + 4],
    ];
    for (const [px, py] of corners) {
      ctx.fillStyle = '#734d2e';
      ctx.beginPath();
      ctx.arc(px, py + 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b48354';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTiles(ctx) {
    const n = this.engine.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const tile = this.engine.tiles[y][x];
        const { rx, ry, size } = this._tileToCanvasRect(x, y);
        const radius = clamp(size * 0.13, 4, 12);

        if (tile.ground === Grounds.Camp) {
          ctx.fillStyle = '#9c8c73';
          roundedRect(ctx, rx, ry + 3, size, size - 1, radius);
          ctx.fill();
          ctx.fillStyle = '#d9ccb4';
          roundedRect(ctx, rx, ry, size, size - 2, radius);
          ctx.fill();
          // Subtle cobblestones
          ctx.fillStyle = 'hsla(36, 18%, 62%, 0.45)';
          ctx.beginPath();
          ctx.ellipse(rx + size * 0.25, ry + size * 0.72, size * 0.12, size * 0.08, 0.2, 0, Math.PI * 2);
          ctx.ellipse(rx + size * 0.68, ry + size * 0.78, size * 0.13, size * 0.07, -0.1, 0, Math.PI * 2);
          ctx.ellipse(rx + size * 0.72, ry + size * 0.25, size * 0.1, size * 0.06, 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (tile.ground === Grounds.Forest) {
          ctx.fillStyle = '#385b37';
          roundedRect(ctx, rx, ry + 3, size, size - 1, radius);
          ctx.fill();
          const moss = (x + y) % 2 === 0 ? '#4e7a48' : '#477242';
          ctx.fillStyle = moss;
          roundedRect(ctx, rx, ry, size, size - 2, radius);
          ctx.fill();
          // Soft fern spots
          ctx.fillStyle = 'hsla(96, 38%, 68%, 0.15)';
          ctx.beginPath();
          ctx.arc(rx + size * 0.25, ry + size * 0.3, size * 0.14, 0, Math.PI * 2);
          ctx.arc(rx + size * 0.78, ry + size * 0.72, size * 0.12, 0, Math.PI * 2);
          ctx.fill();
        } else if (tile.ground === Grounds.Water) {
          // Sandy bank base under recessed river
          ctx.fillStyle = '#1f648e';
          roundedRect(ctx, rx, ry + 3, size, size - 1, radius);
          ctx.fill();
          ctx.fillStyle = '#3088b8';
          roundedRect(ctx, rx, ry, size, size - 2, radius);
          ctx.fill();

          // Animated shimmer waves
          const waveShift = Math.sin(this.time * 2.2 + y * 1.4) * 5;
          ctx.strokeStyle = 'hsla(194, 92%, 86%, 0.42)';
          ctx.lineWidth = Math.max(1.5, size * 0.036);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rx + size * 0.18 + waveShift * 0.5, ry + size * 0.3);
          ctx.quadraticCurveTo(rx + size * 0.38 + waveShift * 0.5, ry + size * 0.24, rx + size * 0.56 + waveShift * 0.5, ry + size * 0.3);
          ctx.moveTo(rx + size * 0.36 - waveShift * 0.5, ry + size * 0.68);
          ctx.quadraticCurveTo(rx + size * 0.58 - waveShift * 0.5, ry + size * 0.62, rx + size * 0.8 - waveShift * 0.5, ry + size * 0.68);
          ctx.stroke();

          // Tiny lily pad on y === 3
          if (y === 3) {
            ctx.fillStyle = '#53a355';
            ctx.beginPath();
            ctx.arc(rx + size * 0.68, ry + size * 0.42, size * 0.11, 0.2, Math.PI * 2 - 0.3);
            ctx.lineTo(rx + size * 0.68, ry + size * 0.42);
            ctx.closePath();
            ctx.fill();
          }

          // Wooden bucket pier dock at y === 2
          if (y === 2) {
            ctx.fillStyle = '#9c6e44';
            roundedRect(ctx, rx - 2, ry + size * 0.34, size * 0.52, size * 0.32, 4);
            ctx.fill();
            ctx.fillStyle = '#be8c5a';
            ctx.fillRect(rx + 2, ry + size * 0.37, size * 0.12, size * 0.26);
            ctx.fillRect(rx + size * 0.2, ry + size * 0.37, size * 0.12, size * 0.26);
            // Tiny blue bucket sitting on pier
            ctx.fillStyle = '#59aede';
            ctx.beginPath();
            ctx.arc(rx + size * 0.44, ry + size * 0.5, size * 0.08, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (tile.ground === Grounds.Grassland) {
          ctx.fillStyle = '#62904f';
          roundedRect(ctx, rx, ry + 3, size, size - 1, radius);
          ctx.fill();
          ctx.fillStyle = (x + y) % 2 === 0 ? '#88bc68' : '#7eb35f';
          roundedRect(ctx, rx, ry, size, size - 2, radius);
          ctx.fill();
          ctx.fillStyle = 'hsla(68, 60%, 92%, 0.16)';
          roundedRect(ctx, rx + 2, ry + 2, size - 4, size * 0.22, radius * 0.7);
          ctx.fill();
        } else {
          // Plowed Soil
          const wet = clamp(tile.water, 0, 1);
          const lBase = 37 - wet * 13;
          ctx.fillStyle = `hsl(28, 35%, ${lBase - 8}%)`;
          roundedRect(ctx, rx, ry + 3, size, size - 1, radius);
          ctx.fill();
          ctx.fillStyle = `hsl(28, 34%, ${lBase}%)`;
          roundedRect(ctx, rx, ry, size, size - 2, radius);
          ctx.fill();

          const rows = 4;
          const furrowGap = (size - 12) / rows;
          ctx.strokeStyle = `hsla(26, 40%, ${Math.max(12, lBase - 9)}%, 0.65)`;
          ctx.lineWidth = Math.max(1.5, size * 0.045);
          ctx.lineCap = 'round';
          for (let r = 0; r < rows; r++) {
            const fy = ry + 7 + r * furrowGap;
            ctx.beginPath();
            ctx.moveTo(rx + size * 0.13, fy);
            ctx.lineTo(rx + size * 0.87, fy);
            ctx.stroke();
          }

          if (wet > 0.28) {
            ctx.fillStyle = `hsla(202, 72%, 72%, ${0.22 + wet * 0.22})`;
            ctx.beginPath();
            ctx.arc(rx + size * 0.22, ry + size * 0.22, 2.2, 0, Math.PI * 2);
            ctx.arc(rx + size * 0.76, ry + size * 0.72, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (
          tile.ground !== Grounds.Water &&
          tile.ground !== Grounds.Camp &&
          tile.water > 0.25 &&
          size >= 42
        ) {
          const bw = (size - 14) * clamp(tile.water, 0, 1);
          ctx.fillStyle = 'hsla(204, 68%, 55%, 0.55)';
          roundedRect(ctx, rx + 7, ry + size - 7, bw, 3, 2);
          ctx.fill();
        }
      }
    }
  }

  _drawCampLandmark(ctx) {
    const { cx, cy, size } = this._tileToCanvasCenter(0, 0);
    const level = this.engine.getCampLevel(); // 1..4
    const s = clamp(size / 82, 0.56, 1.25);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    if (level === 1) {
      // Lv 1: Cozy Canvas Tent + Flickering Campfire
      ctx.fillStyle = 'hsla(30, 30%, 20%, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-6, 14, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tent
      ctx.fillStyle = '#c85a32';
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.lineTo(-8, -18);
      ctx.lineTo(10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2e8d4';
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.lineTo(-8, -4);
      ctx.lineTo(-2, 12);
      ctx.closePath();
      ctx.fill();

      // Campfire stones + wood logs
      ctx.fillStyle = '#6f482b';
      ctx.fillRect(10, 10, 15, 4);
      ctx.fillRect(14, 6, 4, 11);
      // Animated flame
      const f = Math.sin(this.time * 12) * 2.2;
      ctx.fillStyle = '#f07b29';
      ctx.beginPath();
      ctx.moveTo(11, 10);
      ctx.quadraticCurveTo(17 + f * 0.5, -8, 24, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffdc6b';
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.quadraticCurveTo(17 - f * 0.4, -1, 21, 10);
      ctx.closePath();
      ctx.fill();
    } else if (level === 2) {
      // Lv 2: Log Cabin + Woodpile
      ctx.fillStyle = 'hsla(30, 30%, 20%, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 16, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b5a34';
      roundedRect(ctx, -20, -4, 34, 20, 3);
      ctx.fill();
      // Roof
      ctx.fillStyle = '#a8472a';
      ctx.beginPath();
      ctx.moveTo(-25, -2);
      ctx.lineTo(-3, -24);
      ctx.lineTo(19, -2);
      ctx.closePath();
      ctx.fill();
      // Glowing warm window & door
      ctx.fillStyle = '#52341c';
      ctx.fillRect(-14, 4, 9, 12);
      ctx.fillStyle = '#ffdf78';
      ctx.fillRect(1, 2, 8, 8);
      // Mini woodpile
      ctx.fillStyle = '#6f482b';
      ctx.fillRect(15, 10, 10, 6);
      ctx.fillStyle = '#d4a672';
      ctx.beginPath();
      ctx.arc(17.5, 9, 2.5, 0, Math.PI * 2);
      ctx.arc(22.5, 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Chimney smoke puff
      const puffY = -28 - ((this.time * 10) % 14);
      ctx.fillStyle = `hsla(40, 20%, 96%, ${1 - ((this.time * 10) % 14) / 14})`;
      ctx.beginPath();
      ctx.arc(8, puffY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (level === 3) {
      // Lv 3: Stone Farmhouse + Red Barn
      ctx.fillStyle = '#d2c9bc';
      roundedRect(ctx, -24, -4, 30, 21, 3);
      ctx.fill();
      ctx.fillStyle = '#c85a32';
      ctx.beginPath();
      ctx.moveTo(-28, -2);
      ctx.lineTo(-9, -24);
      ctx.lineTo(10, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe07d';
      ctx.fillRect(-19, 3, 7, 7);
      ctx.fillRect(-6, 3, 7, 7);
      // Silo
      ctx.fillStyle = '#9aa8aa';
      roundedRect(ctx, 8, -16, 14, 33, 4);
      ctx.fill();
      ctx.fillStyle = '#b4c2c4';
      ctx.beginPath();
      ctx.arc(15, -15, 7, Math.PI, 0);
      ctx.fill();
    } else {
      // Lv 4: Grand Homestead + Spinning Windmill
      ctx.fillStyle = '#e8dfd1';
      roundedRect(ctx, -26, -6, 34, 23, 3);
      ctx.fill();
      ctx.fillStyle = '#2f6f4e';
      ctx.beginPath();
      ctx.moveTo(-30, -4);
      ctx.lineTo(-9, -25);
      ctx.lineTo(12, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe382';
      ctx.fillRect(-20, 2, 7, 7);
      ctx.fillRect(-5, 2, 7, 7);
      // Windmill tower
      ctx.fillStyle = '#f2e8d4';
      ctx.beginPath();
      ctx.moveTo(10, 17);
      ctx.lineTo(15, -18);
      ctx.lineTo(21, -18);
      ctx.lineTo(26, 17);
      ctx.closePath();
      ctx.fill();
      // Spinning blades
      ctx.save();
      ctx.translate(18, -15);
      ctx.rotate(this.time * 2.2);
      ctx.strokeStyle = '#9c6e44';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -16);
        ctx.stroke();
        ctx.fillStyle = '#fbf8f2';
        ctx.fillRect(1, -15, 4.5, 10);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawMegaPumpkins(ctx) {
    for (const group of this.engine.megaPumpkins) {
      const topLeftTile = this._tileToCanvasRect(group.x, group.y + group.size - 1);
      const bottomRightTile = this._tileToCanvasRect(group.x + group.size - 1, group.y);
      const x = topLeftTile.rx;
      const y = topLeftTile.ry;
      const w = bottomRightTile.rx + bottomRightTile.size - x;
      const h = bottomRightTile.ry + bottomRightTile.size - y;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.44;
      const pulse = 1 + Math.sin(this.time * 3.2) * 0.02;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = 'hsla(24, 42%, 14%, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.62, r * 1.02, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'hsla(42, 92%, 62%, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.05, r * 1.06, r * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#cf5417';
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, 0, r * 0.55, r * 0.72, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.42, 0, r * 0.55, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#df6520';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, 0, r * 0.48, r * 0.77, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.2, 0, r * 0.48, r * 0.77, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ea7b2d';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.36, r * 0.79, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#476a31';
      roundedRect(ctx, -r * 0.14, -r * 0.96, r * 0.28, r * 0.36, 5);
      ctx.fill();

      ctx.fillStyle = '#2d2318';
      roundedRect(ctx, -26, -r * 0.2, 52, 19, 9);
      ctx.fill();
      ctx.fillStyle = '#ffd66b';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${group.size}×${group.size}`, 0, -r * 0.2 + 10);

      ctx.restore();
    }
  }

  _drawCrops(ctx) {
    const n = this.engine.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const tile = this.engine.tiles[y][x];
        if (!tile.entity || tile.pumpkinGroupId) continue;

        const { cx, cy, size } = this._tileToCanvasCenter(x, y);
        const mature = tile.growth >= 1 && !tile.dead;
        const g = clamp(tile.growth, 0.14, 1);
        const sway = Math.sin(this.time * 2.1 + x * 1.1 + y * 0.9) * (mature ? 2.1 : 1.0);

        ctx.save();
        ctx.translate(cx, cy);

        switch (tile.entity) {
          case Entities.Wheat:
            this._drawWheat(ctx, size, g, mature, sway);
            break;
          case Entities.Bush:
            this._drawBush(ctx, size, g, mature);
            break;
          case Entities.Tree:
            this._drawTree(ctx, size, g, mature, sway);
            break;
          case Entities.Stump:
            this._drawStump(ctx, size, tile.growth);
            break;
          case Entities.Carrot:
            this._drawCarrot(ctx, size, g, mature, sway);
            break;
          case Entities.Pumpkin:
            this._drawPumpkin(ctx, size, g, mature);
            break;
          case Entities.Dead_Pumpkin:
            this._drawDeadPumpkin(ctx, size);
            break;
          case Entities.Sunflower:
            this._drawSunflower(ctx, size, g, mature, tile.petals, sway);
            break;
          default:
            break;
        }

        if (mature && tile.entity !== Entities.Wheat && tile.entity !== Entities.Stump) {
          const sp = 0.55 + 0.45 * Math.sin(this.time * 4 + x * 2 + y);
          ctx.fillStyle = `hsla(46, 98%, 74%, ${sp})`;
          ctx.beginPath();
          ctx.arc(size * 0.28, -size * 0.28, Math.max(2, size * 0.042), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }

  _drawWheat(ctx, size, g, mature, sway) {
    const blades = 5;
    const spread = size * 0.26;
    const h = size * (0.14 + g * 0.28);
    ctx.lineCap = 'round';
    for (let i = 0; i < blades; i++) {
      const bx = -spread + (spread * 2 * i) / (blades - 1);
      const lean = (i - 2) * 2.6 + sway;
      ctx.strokeStyle = mature ? (i % 2 === 0 ? '#d8aa38' : '#58943f') : '#4e8a3b';
      ctx.lineWidth = Math.max(2, size * 0.055);
      ctx.beginPath();
      ctx.moveTo(bx, size * 0.2);
      ctx.quadraticCurveTo(bx + lean * 0.4, size * 0.2 - h * 0.6, bx + lean, size * 0.2 - h);
      ctx.stroke();

      if (mature) {
        ctx.fillStyle = '#efc551';
        ctx.beginPath();
        ctx.ellipse(bx + lean, size * 0.2 - h, Math.max(2, size * 0.044), Math.max(3.2, size * 0.08), lean * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawBush(ctx, size, g, mature) {
    const r = size * (0.16 + g * 0.19);
    ctx.fillStyle = 'hsla(120, 30%, 16%, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.65, r * 1.15, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#366b38';
    ctx.beginPath();
    ctx.arc(-r * 0.52, r * 0.15, r * 0.72, 0, Math.PI * 2);
    ctx.arc(r * 0.52, r * 0.15, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c8e45';
    ctx.beginPath();
    ctx.arc(0, -r * 0.2, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    if (mature) {
      ctx.fillStyle = '#d45d3a';
      [[-r * 0.35, -r * 0.25], [r * 0.32, 0.08 * r], [0, r * 0.22]].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(2, size * 0.045), 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  _drawTree(ctx, size, g, mature, sway) {
    const scale = 0.5 + g * 0.5;
    ctx.fillStyle = 'hsla(120, 28%, 12%, 0.3)';
    ctx.beginPath();
    ctx.ellipse(3, size * 0.28, size * 0.3 * scale, size * 0.12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sturdy timber trunk
    ctx.fillStyle = '#714626';
    const tw = Math.max(5, size * 0.16 * scale);
    const th = size * 0.36 * scale;
    roundedRect(ctx, -tw / 2, size * 0.28 - th, tw, th, 3);
    ctx.fill();

    // Layered pine/forest canopy
    const w = size * 0.38 * scale;
    ctx.fillStyle = '#244d2a';
    ctx.beginPath();
    ctx.moveTo(-w, size * 0.04 * scale);
    ctx.lineTo(sway * 0.4, -size * 0.36 * scale);
    ctx.lineTo(w, size * 0.04 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = mature ? '#35743b' : '#408346';
    ctx.beginPath();
    ctx.moveTo(-w * 0.84, -size * 0.06 * scale);
    ctx.lineTo(sway * 0.6, -size * 0.44 * scale);
    ctx.lineTo(w * 0.84, -size * 0.06 * scale);
    ctx.closePath();
    ctx.fill();
  }

  _drawStump(ctx, size, growth) {
    const r = size * 0.18;
    ctx.fillStyle = '#5e3c22';
    roundedRect(ctx, -r, -r * 0.1, r * 2, r * 1.1, 3);
    ctx.fill();
    ctx.fillStyle = '#d3a572';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.06, r, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9b6f44';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.06, r * 0.55, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Regrowing sapling shoot
    if (growth > 0.25) {
      const sh = r * (0.4 + growth * 0.9);
      ctx.strokeStyle = '#5eb054';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.75, r * 0.3);
      ctx.lineTo(r * 0.95, r * 0.3 - sh);
      ctx.stroke();
      ctx.fillStyle = '#73cc66';
      ctx.beginPath();
      ctx.ellipse(r * 1.05, r * 0.3 - sh, 4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCarrot(ctx, size, g, mature, sway) {
    for (let i = 0; i < 2; i++) {
      const ox = (i === 0 ? -1 : 1) * size * 0.14;
      const oy = (i === 0 ? 1 : -1) * size * 0.06;
      if (g > 0.35) {
        const cr = size * (0.06 + g * 0.09);
        ctx.fillStyle = '#ea7b28';
        ctx.beginPath();
        ctx.ellipse(ox, oy + size * 0.06, cr, cr * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5a153';
        ctx.beginPath();
        ctx.ellipse(ox - cr * 0.22, oy + size * 0.02, cr * 0.32, cr * 0.24, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      const lh = size * (0.1 + g * 0.16);
      ctx.strokeStyle = mature ? '#479440' : '#58a84a';
      ctx.lineWidth = Math.max(2, size * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox - 4 + sway * 0.5, oy - lh);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + sway * 0.4, oy - lh * 1.15);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 4 + sway * 0.5, oy - lh);
      ctx.stroke();
    }
  }

  _drawPumpkin(ctx, size, g, mature) {
    const r = size * (0.12 + g * 0.2);
    ctx.fillStyle = 'hsla(24, 42%, 14%, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.58, r * 1.1, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (g < 0.45) {
      ctx.fillStyle = '#4c8e45';
      ctx.beginPath();
      ctx.arc(-r * 0.4, 0, r * 0.65, 0, Math.PI * 2);
      ctx.arc(r * 0.4, r * 0.1, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.fillStyle = mature ? '#d65d1e' : '#80a342';
    ctx.beginPath();
    ctx.ellipse(-r * 0.36, 0, r * 0.52, r * 0.72, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.36, 0, r * 0.52, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mature ? '#ea7a2a' : '#96ba52';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.44, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#476a31';
    roundedRect(ctx, -r * 0.16, -r * 0.94, r * 0.32, r * 0.36, 3);
    ctx.fill();
  }

  _drawDeadPumpkin(ctx, size) {
    const r = size * 0.24;
    ctx.fillStyle = '#5e5045';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, r * 0.1, r * 0.52, r * 0.48, -0.25, 0, Math.PI * 2);
    ctx.ellipse(r * 0.3, r * 0.12, r * 0.46, r * 0.42, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b3029';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.1);
    ctx.lineTo(r * 0.28, r * 0.25);
    ctx.moveTo(r * 0.28, -r * 0.12);
    ctx.lineTo(-r * 0.28, r * 0.24);
    ctx.stroke();
  }

  _drawSunflower(ctx, size, g, mature, petals, sway) {
    const stemH = size * (0.18 + g * 0.22);
    ctx.strokeStyle = '#3f7d3a';
    ctx.lineWidth = Math.max(2.5, size * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.24);
    ctx.quadraticCurveTo(sway * 0.4, size * 0.24 - stemH * 0.5, sway * 0.7, size * 0.24 - stemH);
    ctx.stroke();

    const hx = sway * 0.7;
    const hy = size * 0.24 - stemH - size * 0.05;
    const hr = size * (0.09 + g * 0.14);

    if (g >= 0.4) {
      const pCount = clamp(petals || 9, 7, 15);
      ctx.fillStyle = mature ? '#f4c430' : '#dfbf4c';
      for (let i = 0; i < pCount; i++) {
        const ang = (Math.PI * 2 * i) / pCount + this.time * 0.18;
        ctx.save();
        ctx.translate(hx + Math.cos(ang) * hr * 0.92, hy + Math.sin(ang) * hr * 0.92);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, hr * 0.52, hr * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 0.65, 0, Math.PI * 2);
    ctx.fill();

    if (size >= 44 && petals > 0) {
      ctx.fillStyle = 'hsla(34, 42%, 14%, 0.85)';
      roundedRect(ctx, -11, size * 0.12, 22, 14, 6);
      ctx.fill();
      ctx.fillStyle = '#ffe175';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(petals), 0, size * 0.12 + 7.5);
    }
  }

  _drawHoverAndLabels(ctx) {
    const n = this.engine.size;
    // Subtle zone tags on outer edges
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    const forestTile = this._tileToCanvasRect(1, n - 1);
    const riverTile = this._tileToCanvasRect(n - 1, Math.floor(n / 2));
    const campTile = this._tileToCanvasRect(0, 0);

    if (forestTile.size >= 42) {
      ctx.fillStyle = 'hsla(40, 42%, 97%, 0.85)';
      ctx.textAlign = 'left';
      ctx.fillText('FOREST', forestTile.rx + 4, forestTile.ry - 7);
      ctx.textAlign = 'right';
      ctx.fillText('RIVER', riverTile.rx + riverTile.size - 2, this._tileToCanvasRect(n - 1, n - 1).ry - 7);
      ctx.textAlign = 'left';
      ctx.fillText('CAMP (0,0)', campTile.rx + 2, campTile.ry + campTile.size + 8);
    }

    if (this.hoveredTile) {
      const { rx, ry, size } = this._tileToCanvasRect(this.hoveredTile.x, this.hoveredTile.y);
      const radius = clamp(size * 0.13, 4, 12);
      ctx.strokeStyle = 'hsla(40, 90%, 96%, 0.92)';
      ctx.lineWidth = 2.5;
      roundedRect(ctx, rx + 1, ry + 1, size - 2, size - 3, radius);
      ctx.stroke();
    }
  }

  _drawRipples(ctx) {
    for (const r of this.ripples) {
      const t = r.life / r.maxLife;
      ctx.strokeStyle = `hsla(194, 92%, 86%, ${1 - t})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + t * r.maxR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  _drawWorker(ctx) {
    const { cx, cy, size } = this._tileToCanvasCenter(this.workerVis.x, this.workerVis.y);
    const scale = clamp(size / 84, 0.54, 1.18);

    const actionAge = this.time - this.workerVis.actionStart;
    const inAction = this.workerVis.actionType && actionAge < this.workerVis.actionDuration;
    const actProgress = inAction ? actionAge / this.workerVis.actionDuration : 0;

    const moving = this.time - this.workerVis.moveStart < this.workerVis.moveDuration;
    const stride = moving ? Math.sin(this.time * 28) : 0;
    const bob = moving ? Math.abs(stride) * 3 : Math.sin(this.time * 3.4) * 1.4;

    let flipAngle = 0;
    let jumpOffset = 0;
    if (inAction && this.workerVis.actionType === 'flip') {
      flipAngle = actProgress * Math.PI * 2;
      jumpOffset = Math.sin(actProgress * Math.PI) * 34 * scale;
    }

    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = 'hsla(40, 82%, 60%, 0.62)';
    ctx.lineWidth = 2;
    roundedRect(ctx, -size * 0.44, -size * 0.44, size * 0.88, size * 0.88, 9);
    ctx.stroke();

    ctx.fillStyle = 'hsla(130, 30%, 10%, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 14 * scale, (16 - jumpOffset * 0.14) * scale, 6.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob - jumpOffset);
    ctx.rotate(flipAngle);
    ctx.scale(scale, scale);

    if (this.avatar === 'ai_farmer') {
      this._drawAiFarmerSprite(ctx, inAction ? this.workerVis.actionType : null, actProgress);
    } else {
      this._drawFarmerSprite(ctx, this.engine.worker.facing, stride, inAction ? this.workerVis.actionType : null, actProgress);
    }

    // Cozy carried resource bundle badge
    if (this.engine.worker.carrying) {
      this._drawCarriedBundle(ctx, this.engine.worker.carrying.item);
    }

    ctx.restore();
  }

  _drawCarriedBundle(ctx, item) {
    ctx.save();
    ctx.translate(-14, -4);
    if (item === Items.Wood) {
      ctx.fillStyle = '#7c4d2b';
      roundedRect(ctx, -6, -6, 12, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#b47846';
      roundedRect(ctx, -5, -1, 12, 5, 2);
      ctx.fill();
    } else if (item === Items.Water) {
      ctx.fillStyle = '#3e9ad0';
      roundedRect(ctx, -5, -5, 10, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#bfe9ff';
      ctx.fillRect(-3, -3, 6, 3);
    } else if (item === Items.Food) {
      ctx.fillStyle = '#a06c38';
      roundedRect(ctx, -6, -2, 12, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ecc24d';
      ctx.beginPath();
      ctx.arc(-2, -3, 3.2, 0, Math.PI * 2);
      ctx.arc(2.5, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFarmerSprite(ctx, facing, stride, actionType, actProgress) {
    const faceLeft = facing === Directions.West;
    const facingBack = facing === Directions.North;
    if (faceLeft) ctx.scale(-1, 1);

    ctx.fillStyle = '#4e3524';
    ctx.beginPath();
    ctx.ellipse(-5.5, 11 + stride * 3, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, 11 - stride * 3, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#33638d';
    roundedRect(ctx, -10.5, -6, 21, 16, 6);
    ctx.fill();

    ctx.fillStyle = '#f8f2e4';
    roundedRect(ctx, -11, -9, 22, 8, 4);
    ctx.fill();

    ctx.fillStyle = '#3e74a3';
    ctx.fillRect(-7.5, -8, 3.6, 8);
    ctx.fillRect(3.9, -8, 3.6, 8);
    ctx.fillStyle = '#e5b94c';
    ctx.beginPath();
    ctx.arc(-5.7, -1, 1.3, 0, Math.PI * 2);
    ctx.arc(5.7, -1, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f4cfa9';
    ctx.beginPath();
    ctx.arc(0, -17, 11, 0, Math.PI * 2);
    ctx.fill();

    if (!facingBack) {
      ctx.fillStyle = 'hsla(12, 72%, 68%, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-5.5, -14.2, 2.3, 1.4, 0, 0, Math.PI * 2);
      ctx.ellipse(5.5, -14.2, 2.3, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      const blink = Math.sin(this.time * 0.9) > 0.97;
      ctx.fillStyle = '#26231f';
      if (blink) {
        ctx.fillRect(-5.5, -17.5, 3, 1.2);
        ctx.fillRect(2.5, -17.5, 3, 1.2);
      } else {
        ctx.beginPath();
        ctx.arc(-3.8, -17.2, 1.7, 0, Math.PI * 2);
        ctx.arc(3.8, -17.2, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#6c4935';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -14.6, 2.7, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#5c3c24';
      ctx.beginPath();
      ctx.arc(0, -17, 10, 0.2, Math.PI - 0.2);
      ctx.fill();
    }

    // Straw sunhat
    ctx.fillStyle = '#dfae48';
    ctx.beginPath();
    ctx.ellipse(0, -24, 18, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecc05a';
    ctx.beginPath();
    ctx.arc(0, -24.5, 10.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c85a32';
    roundedRect(ctx, -10.5, -26.5, 21, 3.6, 1.5);
    ctx.fill();

    // Tools!
    if (actionType === 'chop') {
      const swing = Math.sin(actProgress * Math.PI) * 1.65;
      ctx.save();
      ctx.translate(10, -2);
      ctx.rotate(-0.8 + swing);
      ctx.strokeStyle = '#754d2b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, -15);
      ctx.stroke();
      ctx.fillStyle = '#bcc8cc';
      ctx.beginPath();
      ctx.moveTo(10, -17);
      ctx.lineTo(20, -13);
      ctx.lineTo(16, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (actionType === 'fetch_water' || actionType === 'water') {
      ctx.save();
      ctx.translate(11, -2);
      ctx.rotate(actionType === 'fetch_water' ? Math.sin(actProgress * Math.PI) * 0.65 : 0.45);
      ctx.fillStyle = '#4798cc';
      roundedRect(ctx, 0, -5, 12, 10, 3);
      ctx.fill();
      ctx.strokeStyle = '#cdeaff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(6, -5, 4.5, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    } else if (actionType === 'till') {
      const swing = Math.sin(actProgress * Math.PI) * 1.35;
      ctx.save();
      ctx.translate(10, -2);
      ctx.rotate(-0.4 + swing);
      ctx.strokeStyle = '#754d2b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, -14);
      ctx.stroke();
      ctx.strokeStyle = '#9aa6aa';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(11, -16);
      ctx.lineTo(18, -9);
      ctx.stroke();
      ctx.restore();
    } else if (actionType === 'harvest' || actionType === 'mega_harvest') {
      const sweep = -0.8 + actProgress * 2.1;
      ctx.save();
      ctx.translate(8, -2);
      ctx.rotate(sweep);
      ctx.strokeStyle = '#f5f1e6';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(8, -4, 14, -0.8, 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawAiFarmerSprite(ctx, actionType, actProgress) {
    const hover = Math.sin(this.time * 5) * 2.5;
    ctx.translate(0, -10 + hover);

    // Glowing cyan hover ring underneath
    ctx.fillStyle = 'hsla(186, 92%, 62%, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 13, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#52ecff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 11, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (actionType && actionType !== 'say' && actionType !== 'flip') {
      const beamColor =
        actionType === 'water' || actionType === 'fetch_water'
          ? 'hsla(202, 85%, 64%, 0.42)'
          : actionType === 'sell' || actionType === 'buy_seed'
          ? 'hsla(46, 95%, 62%, 0.42)'
          : 'hsla(152, 78%, 68%, 0.38)';
      ctx.fillStyle = beamColor;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(6, 4);
      ctx.lineTo(15 * (1 - actProgress * 0.2), 26);
      ctx.lineTo(-15 * (1 - actProgress * 0.2), 26);
      ctx.closePath();
      ctx.fill();
    }

    // Robot torso with denim overalls bib
    ctx.fillStyle = '#f4f2ec';
    roundedRect(ctx, -10, -5, 20, 15, 5);
    ctx.fill();
    ctx.fillStyle = '#33638d';
    roundedRect(ctx, -8.5, -2, 17, 11, 3);
    ctx.fill();

    // Robot head & dark visor + cyan LED eyes
    ctx.fillStyle = '#f4f2ec';
    roundedRect(ctx, -11, -21, 22, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#1b2930';
    roundedRect(ctx, -9, -17.5, 18, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#5cf0ff';
    ctx.beginPath();
    ctx.arc(-4.2, -13, 2, 0, Math.PI * 2);
    ctx.arc(4.2, -13, 2, 0, Math.PI * 2);
    ctx.fill();

    // Straw farmer sunhat + terracotta band
    ctx.fillStyle = '#e5b645';
    ctx.beginPath();
    ctx.ellipse(0, -21, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecc862';
    ctx.beginPath();
    ctx.arc(0, -21.5, 10, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c85a32';
    roundedRect(ctx, -10, -23.5, 20, 3.2, 1.5);
    ctx.fill();
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawPopups(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of this.popups) {
      const alpha = 1 - Math.pow(pop.life / pop.maxLife, 1.8);
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.font = pop.big
        ? '700 13.5px "JetBrains Mono", monospace'
        : '700 11.5px "JetBrains Mono", monospace';
      ctx.strokeStyle = 'hsla(150, 22%, 10%, 0.78)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawSpeechBubble(ctx) {
    const text = this.engine.worker.speech;
    if (!text) return;
    const { cx, cy, size } = this._tileToCanvasCenter(this.workerVis.x, this.workerVis.y);
    const scale = clamp(size / 84, 0.56, 1.25);

    ctx.save();
    ctx.font = '600 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
    const textW = ctx.measureText(text).width;
    const bw = Math.min(220, textW + 20);
    const bh = 26;
    const bx = clamp(cx - bw / 2, 10, this.width - bw - 10);
    const by = Math.max(12, cy - 54 * scale - bh);

    ctx.fillStyle = '#fbf8f2';
    ctx.strokeStyle = '#c8beaa';
    ctx.lineWidth = 1.5;
    roundedRect(ctx, bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();

    const tx = clamp(cx, bx + 12, bx + bw - 12);
    ctx.fillStyle = '#fbf8f2';
    ctx.beginPath();
    ctx.moveTo(tx - 5, by + bh - 1);
    ctx.lineTo(tx, by + bh + 6);
    ctx.lineTo(tx + 5, by + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1f2b23';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5, bw - 14);
    ctx.restore();
  }

  destroy() {
    if (this._ro) this._ro.disconnect();
  }
}
