/* ==========================================================================
   Lawn Mowing — Tactile Turf Cutting & Yard Care Simulation
   - Uses window.LawnArt (5 shaped client yards, striped cut & tall uncut turf,
     realistic litter sprites, and top-down 2.5D mower hardware)
   - Integrates with window.SuiteCurrency:
       * Job pay + speed tip bonus coins on contract completion
       * wide_deck     -> +45% wider cutting swath
       * turbo_mower   -> faster blade responsiveness & bigger clipping bursts
       * magnet_litter -> auto-pulls nearby litter even while mowing
   - Procedural Web Audio (engine hum, cutting rustle, litter clink, job chime)
     strictly respecting window.SoundFX.muted and never creating AudioContext
     before a user gesture.
   ========================================================================== */
(function () {
  'use strict';

  const VW = 560;
  const VH = 360;
  const GRID_W = 56;
  const GRID_H = 36;
  const CELL_W = VW / GRID_W;
  const CELL_H = VH / GRID_H;
  const TARGET_PCT = 92;

  const LITTER_TYPES = ['can', 'bottle', 'branch', 'leaves', 'ball', 'wrapper'];
  const CAN_COLORS = ['#d93d38', '#2563eb', '#16a34a', '#ea580c', '#7c3aed'];
  const FALLBACK_YARDS = [
    {
      id: 'suburban',
      name: 'Suburban Front Yard',
      pay: 45,
      tipBonus: 15,
      requireLitter: true,
      litterCount: 4,
      bounds: { x: 0.08, y: 0.12, w: 0.84, h: 0.76 },
      obstacles: [],
      decor: ['fence'],
      shapeFn(ctx, vw, vh) {
        ctx.beginPath();
        ctx.rect(vw * 0.08, vh * 0.12, vw * 0.84, vh * 0.76);
        ctx.closePath();
      }
    }
  ];

  function hasTool(id) {
    return !!(window.SuiteCurrency && typeof window.SuiteCurrency.hasTool === 'function' && window.SuiteCurrency.hasTool(id));
  }

  function makeNoiseBuffer(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(current, target, alpha) {
    const diff = normalizeAngle(target - current);
    return current + diff * alpha;
  }

  /* ---------------- Procedural Web Audio Engine ---------------- */
  class LawnAudio {
    constructor() {
      this.noiseBuf = null;
      this.engineStarted = false;
      this.engineOsc = null;
      this.engineSub = null;
      this.engineFilter = null;
      this.engineGain = null;
      this.cutStarted = false;
      this.cutFilter = null;
      this.cutGain = null;
    }

    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      if (!window.SoundFX || typeof window.SoundFX.ensureContext !== 'function') return null;
      return window.SoundFX.ensureContext();
    }

    _ensureEngine(ctx) {
      if (this.engineStarted) return;
      this.engineStarted = true;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(58, now);

      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(29, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.Q.setValueAtTime(1.8, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      sub.start(now);

      this.engineOsc = osc;
      this.engineSub = sub;
      this.engineFilter = lp;
      this.engineGain = g;
    }

    _ensureCut(ctx) {
      if (this.cutStarted) return;
      this.cutStarted = true;
      const now = ctx.currentTime;
      if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 2.0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.Q.setValueAtTime(1.4, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);

      this.cutFilter = bp;
      this.cutGain = g;
    }

    updateMow(speed, cuttingIntensity, turbo) {
      if (!this.engineStarted && !this.cutStarted && speed <= 0.1) return;
      const ctx = this._ctx();
      if (!ctx) {
        this._muteNodes();
        return;
      }
      this._ensureEngine(ctx);
      this._ensureCut(ctx);

      const now = ctx.currentTime;
      const active = speed > 0.15;
      const spdNorm = Math.max(0, Math.min(1, speed / 14));
      const baseHz = turbo ? 72 : 56;
      const targetHz = active ? (baseHz + spdNorm * (turbo ? 28 : 18) + cuttingIntensity * 8) : baseHz * 0.72;
      const engineVol = active ? (0.032 + spdNorm * 0.022 + cuttingIntensity * 0.015) : 0.0001;

      this.engineOsc.frequency.setTargetAtTime(targetHz, now, 0.05);
      this.engineSub.frequency.setTargetAtTime(targetHz * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(active ? (160 + spdNorm * 95 + (turbo ? 40 : 0)) : 120, now, 0.06);
      this.engineGain.gain.setTargetAtTime(engineVol, now, 0.06);

      const cutVol = active && cuttingIntensity > 0.02 ? Math.min(0.11, 0.025 + cuttingIntensity * 0.085) : 0.0001;
      const cutFreq = 1900 + cuttingIntensity * 900 + (turbo ? 350 : 0);
      this.cutFilter.frequency.setTargetAtTime(cutFreq, now, 0.04);
      this.cutGain.gain.setTargetAtTime(cutVol, now, 0.04);
    }

    playLitterPickup(type) {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const isMetal = type === 'can' || type === 'bottle';
      const baseFreq = isMetal ? 920 : (type === 'ball' ? 420 : 620);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isMetal ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.075);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);

      if (isMetal) {
        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'sine';
        ping.frequency.setValueAtTime(baseFreq * 2.1, now + 0.03);
        ping.frequency.exponentialRampToValueAtTime(baseFreq * 2.4, now + 0.12);
        pg.gain.setValueAtTime(0.045, now + 0.03);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        ping.connect(pg);
        pg.connect(ctx.destination);
        ping.start(now + 0.03);
        ping.stop(now + 0.15);
      }
    }

    playJobComplete() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.085;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }

    _muteNodes() {
      const ctx = window.SoundFX && window.SoundFX.ctx;
      const t = ctx ? ctx.currentTime : 0;
      if (this.engineGain) try { this.engineGain.gain.setTargetAtTime(0.0001, t, 0.05); } catch (_) {}
      if (this.cutGain) try { this.cutGain.gain.setTargetAtTime(0.0001, t, 0.05); } catch (_) {}
    }

    silenceAll() {
      this._muteNodes();
    }
  }

  /* ---------------- Main Game Class ---------------- */
  class LawnMowingGame {
    constructor() {
      this.screenEl = document.getElementById('screen-lawn-mowing');
      this.canvas = document.getElementById('lm-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-lawn-mowing-preview');

      this.btnMow = document.getElementById('btn-lm-mow');
      this.btnLitter = document.getElementById('btn-lm-litter');
      this.yardSelect = document.getElementById('lm-yard-select');
      this.pctVal = document.getElementById('lm-pct-val');
      this.litterVal = document.getElementById('lm-litter-val');
      this.btnReset = document.getElementById('btn-lm-reset');
      this.btnNext = document.getElementById('btn-lm-next');

      this.audio = new LawnAudio();
      this.tool = 'mow';
      this.active = false;
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;

      this.yards = this._getYards();
      const savedYard = parseInt(localStorage.getItem('lm_last_yard') || '0', 10);
      this.yardIndex = Number.isFinite(savedYard) && savedYard >= 0 && savedYard < this.yards.length ? savedYard : 0;
      this.yard = this.yards[this.yardIndex];

      this.status = 'playing'; // 'playing' | 'complete'
      this.jobElapsed = 0;
      this.earnedThisJob = 0;
      this.tipThisJob = 0;

      this.cutPct = 0;
      this.targetPct = TARGET_PCT;
      this.validCells = new Uint8Array(GRID_W * GRID_H);
      this.cutCells = new Uint8Array(GRID_W * GRID_H);
      this.totalValidCells = 0;
      this.totalCutCells = 0;

      this.cutLayer = null;
      this.uncutLayer = null;
      this.uncutCtx = null;

      this.litter = [];
      this.particles = [];
      this.popups = [];
      this.sparkleTimer = 0;

      this.pointer = { down: false, x: VW * 0.5, y: VH * 0.5, lastX: VW * 0.5, lastY: VH * 0.5, speed: 0 };
      this.mower = { x: VW * 0.25, y: VH * 0.5, angle: 0, bladeSpin: 0, active: false };
      this.cuttingIntensity = 0;

      this.view = { w: VW, h: VH, scale: 1, ox: 0, oy: 0 };
      this._resizeObserver = null;

      this._populateYardSelect();
      this._bindUI();
      this._loadYard(this.yardIndex);
      this._resize();
      this.renderMenuPreview();
    }

    _getYards() {
      if (window.LawnArt && Array.isArray(window.LawnArt.YARDS) && window.LawnArt.YARDS.length > 0) {
        return window.LawnArt.YARDS;
      }
      return FALLBACK_YARDS;
    }

    _populateYardSelect() {
      if (!this.yardSelect) return;
      this.yardSelect.innerHTML = '';
      this.yards.forEach((y, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        const litterTag = y.requireLitter && y.litterCount ? ` · ${y.litterCount}🗑` : '';
        opt.textContent = `${idx + 1}. ${y.name} ($${y.pay}${litterTag})`;
        this.yardSelect.appendChild(opt);
      });
      this.yardSelect.value = String(this.yardIndex);
    }

    _bindUI() {
      if (this.btnMow) {
        this.btnMow.addEventListener('click', () => {
          this._unlockAudio();
          this.setTool('mow');
        });
      }
      if (this.btnLitter) {
        this.btnLitter.addEventListener('click', () => {
          this._unlockAudio();
          this.setTool('litter');
        });
      }
      if (this.yardSelect) {
        this.yardSelect.addEventListener('change', () => {
          this._unlockAudio();
          const idx = parseInt(this.yardSelect.value, 10);
          if (Number.isFinite(idx) && idx >= 0 && idx < this.yards.length) {
            this._loadYard(idx);
          }
        });
      }
      if (this.btnReset) {
        this.btnReset.addEventListener('click', () => {
          this._unlockAudio();
          this.startGame();
        });
      }
      if (this.btnNext) {
        this.btnNext.addEventListener('click', () => {
          this._unlockAudio();
          this.nextYard();
        });
      }

      if (this.canvas) {
        this.canvas.style.touchAction = 'none';
        this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
        this.canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
        window.addEventListener('pointerup', () => this._onPointerUp());
        window.addEventListener('pointercancel', () => this._onPointerUp());
      }

      window.addEventListener('resize', () => this._resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 80));
    }

    _unlockAudio() {
      if (window.SoundFX && typeof window.SoundFX.unlock === 'function') {
        window.SoundFX.unlock();
      }
    }

    setTool(tool) {
      this.tool = tool === 'litter' ? 'litter' : 'mow';
      if (this.btnMow) {
        this.btnMow.classList.toggle('active', this.tool === 'mow');
        this.btnMow.setAttribute('aria-pressed', String(this.tool === 'mow'));
      }
      if (this.btnLitter) {
        this.btnLitter.classList.toggle('active', this.tool === 'litter');
        this.btnLitter.setAttribute('aria-pressed', String(this.tool === 'litter'));
      }
      if (this.tool !== 'mow') {
        this.mower.active = false;
        this.audio.silenceAll();
      }
    }

    startGame() {
      this._loadYard(this.yardIndex);
    }

    nextYard() {
      const nextIdx = (this.yardIndex + 1) % this.yards.length;
      this._loadYard(nextIdx);
    }

    silenceAll() {
      this.audio.silenceAll();
    }

    onActivate() {
      // Refresh yards in case LawnArt loaded after construction
      const latest = this._getYards();
      if (latest !== this.yards) {
        this.yards = latest;
        if (this.yardIndex >= this.yards.length) this.yardIndex = 0;
        this._populateYardSelect();
        this._loadYard(this.yardIndex);
      }
      this.active = true;
      this._resize();
      if (typeof ResizeObserver !== 'undefined' && this.canvas && this.canvas.parentElement && !this._resizeObserver) {
        this._resizeObserver = new ResizeObserver(() => this._resize());
        this._resizeObserver.observe(this.canvas.parentElement);
      }
      this.lastFrame = performance.now();
      if (!this.rafId) {
        const tick = (now) => {
          if (!this.active) { this.rafId = null; return; }
          const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
          this.lastFrame = now;
          this._update(dt);
          this._render();
          this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
      }
      requestAnimationFrame(() => this._resize());
    }

    onDeactivate() {
      this.active = false;
      this.pointer.down = false;
      this.mower.active = false;
      this.audio.silenceAll();
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.renderMenuPreview();
    }

    _resize() {
      if (!this.canvas) return;
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.floor(rect.width || (parent ? parent.clientWidth : 0) || VW));
      const ch = Math.max(1, Math.floor(rect.height || (parent ? parent.clientHeight : 0) || VH));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const targetW = Math.floor(cw * dpr);
      const targetH = Math.floor(ch * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
      const scale = Math.min(cw / VW, ch / VH);
      this.view = {
        w: cw,
        h: ch,
        dpr,
        scale,
        ox: (cw - VW * scale) * 0.5,
        oy: (ch - VH * scale) * 0.5
      };
    }

    _clientToVirtual(clientX, clientY) {
      if (!this.canvas) return { x: VW * 0.5, y: VH * 0.5 };
      const rect = this.canvas.getBoundingClientRect();
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      const scale = this.view.scale || 1;
      const x = (lx - this.view.ox) / scale;
      const y = (ly - this.view.oy) / scale;
      return {
        x: Math.max(0, Math.min(VW, x)),
        y: Math.max(0, Math.min(VH, y))
      };
    }

    _buildTurfLayers(yard) {
      const makeOffscreen = () => {
        const c = document.createElement('canvas');
        c.width = VW;
        c.height = VH;
        return c;
      };

      const cutCanvas = makeOffscreen();
      const cutCtx = cutCanvas.getContext('2d');
      const uncutCanvas = makeOffscreen();
      const uncutCtx = uncutCanvas.getContext('2d');

      const hasArt = !!(window.LawnArt && typeof window.LawnArt.buildGrassTexture === 'function');

      // Cut striped grass clipped to yard shape
      cutCtx.save();
      if (typeof yard.shapeFn === 'function') {
        yard.shapeFn(cutCtx, VW, VH);
        cutCtx.clip('evenodd');
      }
      if (hasArt) {
        const cutTex = window.LawnArt.buildGrassTexture(true, VW, VH);
        cutCtx.drawImage(cutTex, 0, 0, VW, VH);
      } else {
        this._drawFallbackGrass(cutCtx, true);
      }
      cutCtx.restore();

      // Uncut tall grass clipped to yard shape
      uncutCtx.save();
      if (typeof yard.shapeFn === 'function') {
        yard.shapeFn(uncutCtx, VW, VH);
        uncutCtx.clip('evenodd');
      }
      if (hasArt) {
        const uncutTex = window.LawnArt.buildGrassTexture(false, VW, VH);
        uncutCtx.drawImage(uncutTex, 0, 0, VW, VH);
      } else {
        this._drawFallbackGrass(uncutCtx, false);
      }
      uncutCtx.restore();

      this.cutLayer = cutCanvas;
      this.uncutLayer = uncutCanvas;
      this.uncutCtx = uncutCtx;

      // Build occupancy grid from yard shape once per contract
      this.validCells.fill(0);
      this.cutCells.fill(0);
      this.totalValidCells = 0;
      this.totalCutCells = 0;

      const probeCanvas = makeOffscreen();
      const probeCtx = probeCanvas.getContext('2d');
      if (typeof yard.shapeFn === 'function') {
        yard.shapeFn(probeCtx, VW, VH);
      }
      const canProbe = typeof probeCtx.isPointInPath === 'function';
      const b = yard.bounds || { x: 0.08, y: 0.1, w: 0.84, h: 0.8 };

      for (let gy = 0; gy < GRID_H; gy++) {
        const cy = (gy + 0.5) * CELL_H;
        for (let gx = 0; gx < GRID_W; gx++) {
          const cx = (gx + 0.5) * CELL_W;
          let inside = false;
          if (canProbe && typeof yard.shapeFn === 'function') {
            try {
              inside = probeCtx.isPointInPath(cx, cy, 'evenodd');
            } catch (_) {
              inside = cx >= b.x * VW && cx <= (b.x + b.w) * VW && cy >= b.y * VH && cy <= (b.y + b.h) * VH;
            }
          } else {
            inside = cx >= b.x * VW && cx <= (b.x + b.w) * VW && cy >= b.y * VH && cy <= (b.y + b.h) * VH;
          }
          if (inside) {
            this.validCells[gy * GRID_W + gx] = 1;
            this.totalValidCells++;
          }
        }
      }
      if (this.totalValidCells === 0) {
        this.totalValidCells = 1;
      }
    }

    _drawFallbackGrass(ctx, isCut) {
      ctx.fillStyle = isCut ? '#4aa348' : '#2d6a2e';
      ctx.fillRect(0, 0, VW, VH);
      if (isCut) {
        ctx.save();
        ctx.translate(VW / 2, VH / 2);
        ctx.rotate(-0.48);
        const stripeW = 34;
        for (let x = -VW; x < VW; x += stripeW * 2) {
          ctx.fillStyle = 'rgba(130, 215, 95, 0.25)';
          ctx.fillRect(x, -VH, stripeW, VH * 2);
        }
        ctx.restore();
      }
    }

    _spawnLitter(yard) {
      this.litter = [];
      const count = yard.requireLitter ? (yard.litterCount || 0) : 0;
      if (count <= 0) return;

      const candidates = [];
      for (let gy = 2; gy < GRID_H - 2; gy++) {
        for (let gx = 2; gx < GRID_W - 2; gx++) {
          const i = gy * GRID_W + gx;
          if (!this.validCells[i]) continue;
          // Prefer cells with valid neighbors so litter isn't right on the fence lip
          if (
            this.validCells[i - 1] &&
            this.validCells[i + 1] &&
            this.validCells[i - GRID_W] &&
            this.validCells[i + GRID_W]
          ) {
            candidates.push({ x: (gx + 0.5) * CELL_W, y: (gy + 0.5) * CELL_H });
          }
        }
      }
      // Shuffle deterministically-ish with Math.random
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidates[i];
        candidates[i] = candidates[j];
        candidates[j] = tmp;
      }

      const minDistSq = 48 * 48;
      for (let c = 0; c < candidates.length && this.litter.length < count; c++) {
        const pt = candidates[c];
        let tooClose = false;
        for (let k = 0; k < this.litter.length; k++) {
          const dx = this.litter[k].x - pt.x;
          const dy = this.litter[k].y - pt.y;
          if (dx * dx + dy * dy < minDistSq) { tooClose = true; break; }
        }
        if (tooClose) continue;
        const type = LITTER_TYPES[this.litter.length % LITTER_TYPES.length];
        this.litter.push({
          id: this.litter.length,
          x: pt.x,
          y: pt.y,
          type,
          color: CAN_COLORS[this.litter.length % CAN_COLORS.length],
          rot: Math.random() * Math.PI * 2,
          scale: 0.95 + Math.random() * 0.2,
          seed: Math.random() * 100,
          picked: false,
          pulling: false
        });
      }
    }

    _placeMowerStart() {
      // Find a clean valid lawn spot near the left side
      for (let gx = 4; gx < GRID_W - 4; gx++) {
        const gy = Math.floor(GRID_H * 0.5);
        if (this.validCells[gy * GRID_W + gx]) {
          this.mower.x = (gx + 0.5) * CELL_W;
          this.mower.y = (gy + 0.5) * CELL_H;
          this.mower.angle = 0;
          return;
        }
      }
      this.mower.x = VW * 0.25;
      this.mower.y = VH * 0.5;
      this.mower.angle = 0;
    }

    _loadYard(idx) {
      this.yardIndex = Math.max(0, Math.min(this.yards.length - 1, idx));
      this.yard = this.yards[this.yardIndex];
      localStorage.setItem('lm_last_yard', String(this.yardIndex));
      if (this.yardSelect) this.yardSelect.value = String(this.yardIndex);

      this.status = 'playing';
      this.jobElapsed = 0;
      this.earnedThisJob = 0;
      this.tipThisJob = 0;
      this.cutPct = 0;
      this.targetPct = this.yard.targetPct || TARGET_PCT;
      this.particles = [];
      this.popups = [];
      this.cuttingIntensity = 0;
      this.pointer.down = false;
      this.mower.active = false;

      this._buildTurfLayers(this.yard);
      this._spawnLitter(this.yard);
      this._placeMowerStart();
      this.setTool('mow');
      this._updateHUD();
      this.audio.silenceAll();
    }

    _onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      this._unlockAudio();
      const pt = this._clientToVirtual(e.clientX, e.clientY);
      this.pointer.down = true;
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.pointer.lastX = pt.x;
      this.pointer.lastY = pt.y;
      this.pointer.speed = 0;

      if (this.canvas && this.canvas.setPointerCapture) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }

      if (this.status === 'complete') return;

      if (this.tool === 'litter') {
        this._tryPickLitter(pt.x, pt.y, 34);
      } else {
        this.mower.active = true;
        // Snap lightly toward touch so initial tap feels immediate
        const dx = pt.x - this.mower.x;
        const dy = pt.y - this.mower.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 60) {
          this.mower.x = pt.x;
          this.mower.y = pt.y;
        }
        this._cutCircle(this.mower.x, this.mower.y);
      }
    }

    _onPointerMove(e) {
      const pt = this._clientToVirtual(e.clientX, e.clientY);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      if (!this.pointer.down || this.status === 'complete') return;

      if (this.tool === 'litter') {
        this._tryPickLitter(pt.x, pt.y, 34);
      }
    }

    _onPointerUp() {
      this.pointer.down = false;
      this.pointer.speed = 0;
      this.mower.active = false;
      this.cuttingIntensity = 0;
      this.audio.silenceAll();
    }

    _getCutRadius() {
      const base = 24;
      return hasTool('wide_deck') ? Math.round(base * 1.45) : base;
    }

    _cutCircle(cx, cy) {
      if (!this.uncutCtx) return 0;
      const r = this._getCutRadius();

      // Erase uncut turf mask cleanly
      this.uncutCtx.save();
      this.uncutCtx.globalCompositeOperation = 'destination-out';
      this.uncutCtx.fillStyle = '#000';
      this.uncutCtx.beginPath();
      this.uncutCtx.arc(cx, cy, r, 0, Math.PI * 2);
      this.uncutCtx.fill();
      this.uncutCtx.restore();

      // Update occupancy grid incrementally
      const minGx = Math.max(0, Math.floor((cx - r) / CELL_W));
      const maxGx = Math.min(GRID_W - 1, Math.floor((cx + r) / CELL_W));
      const minGy = Math.max(0, Math.floor((cy - r) / CELL_H));
      const maxGy = Math.min(GRID_H - 1, Math.floor((cy + r) / CELL_H));
      const rSq = (r + 1.5) * (r + 1.5);

      let newlyCut = 0;
      for (let gy = minGy; gy <= maxGy; gy++) {
        const py = (gy + 0.5) * CELL_H;
        const dy = py - cy;
        for (let gx = minGx; gx <= maxGx; gx++) {
          const idx = gy * GRID_W + gx;
          if (!this.validCells[idx] || this.cutCells[idx]) continue;
          const px = (gx + 0.5) * CELL_W;
          const dx = px - cx;
          if (dx * dx + dy * dy <= rSq) {
            this.cutCells[idx] = 1;
            this.totalCutCells++;
            newlyCut++;
          }
        }
      }

      if (newlyCut > 0) {
        const newPct = Math.min(100, Math.round((this.totalCutCells / this.totalValidCells) * 100));
        if (newPct !== this.cutPct) {
          this.cutPct = newPct;
          this._updateHUD();
        }
        this._spawnClippings(cx, cy, newlyCut);
        this._checkComplete();
      }
      return newlyCut;
    }

    _spawnClippings(cx, cy, count) {
      const turbo = hasTool('turbo_mower');
      const spawnCount = Math.min(turbo ? 16 : 9, Math.max(2, Math.ceil(count * (turbo ? 1.8 : 1.0))));
      const backAngle = this.mower.angle + Math.PI;

      for (let i = 0; i < spawnCount; i++) {
        const spread = (Math.random() - 0.5) * 1.9;
        const ang = backAngle + spread;
        const spd = (turbo ? 75 : 42) + Math.random() * (turbo ? 95 : 58);
        const colors = ['#4ec443', '#6ad654', '#2e8e30', '#8ee66c', '#3ea638'];
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 12,
          len: 3 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color: colors[(Math.random() * colors.length) | 0],
          kind: 'clip'
        });
      }
      if (this.particles.length > 260) {
        this.particles.splice(0, this.particles.length - 260);
      }
    }

    _spawnPickupBurst(x, y, color) {
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
        const spd = 40 + Math.random() * 55;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          len: 3 + Math.random() * 2.5,
          rot: ang,
          vrot: 4,
          life: 0.38,
          maxLife: 0.38,
          color: color || '#fef08a',
          kind: 'spark'
        });
      }
    }

    _addPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        text,
        color: color || '#fef08a',
        life: 1.0,
        maxLife: 1.0
      });
    }

    _tryPickLitter(px, py, radius) {
      const rSq = radius * radius;
      let pickedAny = false;
      for (let i = 0; i < this.litter.length; i++) {
        const item = this.litter[i];
        if (item.picked) continue;
        const dx = item.x - px;
        const dy = item.y - py;
        if (dx * dx + dy * dy <= rSq) {
          this._collectLitter(item);
          pickedAny = true;
        }
      }
      return pickedAny;
    }

    _collectLitter(item) {
      if (item.picked) return;
      item.picked = true;
      this.audio.playLitterPickup(item.type);
      this._spawnPickupBurst(item.x, item.y, item.type === 'can' ? '#f87171' : '#fef08a');
      if (window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
        window.SuiteCurrency.add(3, 'lawn-litter-bonus');
        this._addPopup(item.x, item.y - 10, '+3¢ CLEAN', '#fde047');
      } else {
        this._addPopup(item.x, item.y - 10, '+1 CLEAN', '#bbf7d0');
      }
      this._updateHUD();
      this._checkComplete();
    }

    _getLitterCounts() {
      const total = this.litter.length;
      let collected = 0;
      for (let i = 0; i < total; i++) {
        if (this.litter[i].picked) collected++;
      }
      return { collected, total };
    }

    _checkComplete() {
      if (this.status === 'complete') return;
      const { collected, total } = this._getLitterCounts();
      const litterOk = !this.yard.requireLitter || collected >= total;
      if (this.cutPct >= this.targetPct && litterOk) {
        this.status = 'complete';
        this.pointer.down = false;
        this.mower.active = false;
        this.audio.silenceAll();
        this.audio.playJobComplete();

        // Speed tip bonus: full bonus under 25s, tapering down to 0 at 85s
        const basePay = this.yard.pay || 45;
        const maxTip = this.yard.tipBonus || 15;
        const speedFactor = Math.max(0, Math.min(1, 1 - (this.jobElapsed - 25) / 60));
        this.tipThisJob = Math.round(maxTip * speedFactor);
        this.earnedThisJob = basePay + this.tipThisJob;

        if (window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
          const tipJar = typeof window.SuiteCurrency.getStack === 'function' ? window.SuiteCurrency.getStack('lawn_tip_jar') * 5 : 0;
          this.earnedThisJob += tipJar;
          window.SuiteCurrency.add(this.earnedThisJob, 'lawn-mowing');
        }

        const jobsDone = (parseInt(localStorage.getItem('lm_jobs_done') || '0', 10) || 0) + 1;
        localStorage.setItem('lm_jobs_done', String(jobsDone));
        const best = parseInt(localStorage.getItem('lm_best_earned') || '0', 10) || 0;
        if (this.earnedThisJob > best) {
          localStorage.setItem('lm_best_earned', String(this.earnedThisJob));
        }

        this._addPopup(VW * 0.5, VH * 0.42, `+${this.earnedThisJob}¢`, '#fde047');
        for (let i = 0; i < 28; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 140;
          this.particles.push({
            x: VW * 0.5,
            y: VH * 0.48,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            len: 4 + Math.random() * 3,
            rot: ang,
            vrot: (Math.random() - 0.5) * 12,
            life: 0.9 + Math.random() * 0.5,
            maxLife: 1.4,
            color: i % 2 === 0 ? '#fde047' : '#86efac',
            kind: 'spark'
          });
        }
        this._updateHUD();
        if (typeof window.updateMenuStats === 'function') {
          window.updateMenuStats();
        }
      }
    }

    _updateHUD() {
      if (this.pctVal) {
        const pctStr = String(this.cutPct).padStart(2, '0');
        this.pctVal.textContent = `${pctStr}%`;
        this.pctVal.classList.toggle('is-complete', this.cutPct >= this.targetPct);
      }
      if (this.litterVal) {
        const { collected, total } = this._getLitterCounts();
        this.litterVal.textContent = total > 0 ? `${collected}/${total}` : '—';
        this.litterVal.classList.toggle('is-complete', total > 0 && collected >= total);
      }
      if (this.btnNext) {
        this.btnNext.classList.toggle('is-ready', this.status === 'complete');
      }
    }

    _update(dt) {
      this.time += dt;
      if (this.status === 'playing') {
        this.jobElapsed += dt;
      }

      const turbo = hasTool('turbo_mower');
      const magnet = hasTool('magnet_litter');

      let speed = 0;
      let frameNewCut = 0;

      if (this.pointer.down && this.status === 'playing') {
        if (this.tool === 'mow') {
          const prevX = this.mower.x;
          const prevY = this.mower.y;
          const lerpRate = turbo ? Math.min(1, dt * 18) : Math.min(1, dt * 11.5);
          this.mower.x += (this.pointer.x - this.mower.x) * lerpRate;
          this.mower.y += (this.pointer.y - this.mower.y) * lerpRate;

          const dx = this.mower.x - prevX;
          const dy = this.mower.y - prevY;
          const dist = Math.hypot(dx, dy);
          speed = dist / Math.max(dt, 0.001) * 0.06;

          if (dist > 0.6) {
            const targetAngle = Math.atan2(dy, dx);
            this.mower.angle = lerpAngle(this.mower.angle, targetAngle, Math.min(1, dt * (turbo ? 16 : 11)));
          }

          // Interpolated cutting along path so fast swipes never leave gaps
          const step = Math.max(4, this._getCutRadius() * 0.35);
          const steps = Math.max(1, Math.ceil(dist / step));
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            const ix = prevX + dx * t;
            const iy = prevY + dy * t;
            frameNewCut += this._cutCircle(ix, iy);
          }

          this.mower.active = true;
          this.mower.bladeSpin += dt * (turbo ? 34 : 22);
        } else {
          // Litter mode dragging
          const dx = this.pointer.x - this.pointer.lastX;
          const dy = this.pointer.y - this.pointer.lastY;
          speed = Math.hypot(dx, dy) * 0.5;
          this._tryPickLitter(this.pointer.x, this.pointer.y, 34);
        }
      } else {
        this.mower.active = false;
      }

      this.pointer.lastX = this.pointer.x;
      this.pointer.lastY = this.pointer.y;
      this.pointer.speed = speed;

      // Magnet litter upgrade: automatically zips nearby litter to mower/cursor!
      if (magnet && this.status === 'playing') {
        const pullX = this.tool === 'mow' ? this.mower.x : this.pointer.x;
        const pullY = this.tool === 'mow' ? this.mower.y : this.pointer.y;
        const magnetRadius = 86;
        const magSq = magnetRadius * magnetRadius;
        for (let i = 0; i < this.litter.length; i++) {
          const item = this.litter[i];
          if (item.picked) continue;
          const dx = pullX - item.x;
          const dy = pullY - item.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < magSq) {
            item.pulling = true;
            const pull = Math.min(1, dt * 8.5);
            item.x += dx * pull;
            item.y += dy * pull;
            if (dSq < 20 * 20) {
              this._collectLitter(item);
            }
          } else {
            item.pulling = false;
          }
        }
      }

      // Smooth cutting audio intensity
      const targetCut = frameNewCut > 0 ? Math.min(1, frameNewCut / 10) : 0;
      this.cuttingIntensity += (targetCut - this.cuttingIntensity) * Math.min(1, dt * 10);
      if (this.tool === 'mow' && this.pointer.down && this.status === 'playing') {
        this.audio.updateMow(speed + 2.5, this.cuttingIntensity, turbo);
      } else {
        this.audio.updateMow(0, 0, turbo);
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.kind === 'clip') p.vy += 48 * dt;
        p.rot += p.vrot * dt;
      }

      // Update floating popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life -= dt;
        pop.y -= 26 * dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const { dpr, w, h, scale, ox, oy } = this.view;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Cohesive earthy surround outside letterboxed yard frame
      ctx.fillStyle = '#1b2618';
      ctx.fillRect(0, 0, w, h);

      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      // Clip to virtual stage
      ctx.beginPath();
      ctx.rect(0, 0, VW, VH);
      ctx.clip();

      this._drawScene(ctx, true);

      ctx.restore();
    }

    _drawScene(ctx, live) {
      const art = window.LawnArt;

      // 1. Yard backdrop (fence, concrete/flagstone walkways, pool, deck, fountain)
      if (art && typeof art.drawYardBackdrop === 'function') {
        art.drawYardBackdrop(ctx, this.yard, VW, VH, this.time);
      } else {
        ctx.fillStyle = '#5c4b3a';
        ctx.fillRect(0, 0, VW, VH);
      }

      // 2. Freshly cut diagonal-striped grass underneath
      if (this.cutLayer) {
        ctx.drawImage(this.cutLayer, 0, 0);
      }

      // 3. Tall uncut meadow grass mask on top (erased as player mows)
      if (this.uncutLayer) {
        ctx.drawImage(this.uncutLayer, 0, 0);
      }

      // 4. Optional crisp overlay (estate stepping stones, oak shadow, AO rim)
      if (art && typeof art.drawYardOverlay === 'function') {
        art.drawYardOverlay(ctx, this.yard, VW, VH, this.time);
      }

      // 5. Litter items
      for (let i = 0; i < this.litter.length; i++) {
        const item = this.litter[i];
        if (item.picked) continue;
        if (art && typeof art.drawLitterItem === 'function') {
          art.drawLitterItem(ctx, item, this.time);
        } else {
          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.arc(item.x, item.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Flying grass clippings & pickup sparkles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'clip') {
          ctx.fillRect(-p.len * 0.5, -1.2, p.len, 2.4);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.len * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 7. Lawn mower hardware sprite
      const wideDeck = hasTool('wide_deck');
      const turbo = hasTool('turbo_mower');
      if (art && typeof art.drawMower === 'function') {
        art.drawMower(ctx, this.mower.x, this.mower.y, this.mower.angle, this.mower.active, turbo, wideDeck, this.time);
      } else {
        ctx.save();
        ctx.translate(this.mower.x, this.mower.y);
        ctx.rotate(this.mower.angle);
        ctx.fillStyle = turbo ? '#f59e0b' : '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, wideDeck ? 26 : 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Litter grabber reticle when in LITTER mode
      if (live && this.tool === 'litter' && this.pointer.down && this.status === 'playing') {
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(this.pointer.x, this.pointer.y, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 9. Compact floating popups (+coins, +1 CLEAN)
      for (let i = 0; i < this.popups.length; i++) {
        const pop = this.popups[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // 10. Clean diegetic job-complete badge overlay
      if (live && this.status === 'complete') {
        ctx.save();
        const bw = 264;
        const bh = 96;
        const bx = (VW - bw) * 0.5;
        const by = (VH - bh) * 0.5;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 14);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#86efac';
        ctx.font = '800 18px system-ui, -apple-system, sans-serif';
        ctx.fillText('YARD COMPLETE!', VW * 0.5, by + 30);

        ctx.fillStyle = '#fde047';
        ctx.font = '700 15px system-ui, -apple-system, sans-serif';
        const tipPart = this.tipThisJob > 0 ? ` (+${this.tipThisJob}¢ tip)` : '';
        ctx.fillText(`PAY +${this.earnedThisJob}¢${tipPart}`, VW * 0.5, by + 56);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        ctx.fillText('TAP NEXT FOR NEW CONTRACT', VW * 0.5, by + 79);
        ctx.restore();
      }
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width;
      const ch = this.previewCanvas.height;
      ctx.fillStyle = '#1b2618';
      ctx.fillRect(0, 0, cw, ch);

      const scale = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * scale) * 0.5, (ch - VH * scale) * 0.5);
      ctx.scale(scale, scale);

      const art = window.LawnArt;
      const previewYard = this.yards[0] || this.yard;
      if (art && typeof art.drawYardBackdrop === 'function') {
        art.drawYardBackdrop(ctx, previewYard, VW, VH, 0);
      }
      if (this.cutLayer && this.uncutLayer) {
        // Show crisp diagonal half-mowed showcase
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, VW * 0.58, VH);
        ctx.clip();
        ctx.drawImage(this.cutLayer, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(VW * 0.58, 0, VW * 0.42, VH);
        ctx.clip();
        ctx.drawImage(this.uncutLayer, 0, 0);
        ctx.restore();
      }
      if (art && typeof art.drawYardOverlay === 'function') {
        art.drawYardOverlay(ctx, previewYard, VW, VH, 0);
      }
      if (art && typeof art.drawMower === 'function') {
        art.drawMower(ctx, VW * 0.58, VH * 0.5, -Math.PI * 0.5, true, false, false, 0);
      }
      ctx.restore();
    }
  }

  window.LawnMowingGame = LawnMowingGame;
})();
