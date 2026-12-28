/* ==========================================================================
   Snow Box — Cozy Snow Removal & Winter Sandbox Builder
   - Mode 1: SHOVEL
       Clear realistic fluffy snow off 4 shaped winter yards/driveways:
       1. Cobblestone Driveway
       2. Brick Garden Walkway
       3. Timber Deck Patio
       4. Suburban Courtyard
       Drag to shovel snow, hear powdery crunch ASMR, watch snow spray,
       and collect real snow into your Snow Bucket (localStorage sb_snow_bank).
       Clearing a yard awards coins via window.SuiteCurrency and advances!
       Supports SuiteCurrency upgrades:
         - heated_shovel : wider clearing + warm melt edge + steam wisps
         - snow_blower   : wide high-power directional blast clearing
   - Mode 2: SANDBOX
       Wooden winter sandbox frame filled with packed snow under warm dusk
       lighting. Spend collected snow to sculpt & place 3D-shaded objects:
       SNOWBALL, SNOWMAN, IGLOO, CASTLE, PINGU, PINE TREE, or CLEAR.
       Persists your winter village in localStorage (sb_sandbox_v1).
   - Respects window.SoundFX.muted & unlock(); never creates AudioContext
     before a user gesture.
   ========================================================================== */
(function () {
  const VW = 520;
  const VH = 360;
  const STORAGE_BANK = 'sb_snow_bank';
  const STORAGE_SANDBOX = 'sb_sandbox_v1';
  const STORAGE_YARD = 'sb_yard_idx';

  const CLEAR_TARGET = 90; // % cleared to finish a yard

  const SANDBOX_ITEMS = [
    { id: 'snowball', name: 'SNOWBALL', cost: 5,  radius: 18 },
    { id: 'snowman',  name: 'SNOWMAN',  cost: 18, radius: 26 },
    { id: 'pingu',    name: 'PINGU',    cost: 22, radius: 24 },
    { id: 'pine',     name: 'PINE TREE',cost: 20, radius: 28 },
    { id: 'igloo',    name: 'IGLOO',    cost: 30, radius: 36 },
    { id: 'castle',   name: 'CASTLE',   cost: 40, radius: 42 },
    { id: 'clear',    name: 'CLEAR',    cost: 0,  radius: 24 }
  ];

  const YARDS = [
    {
      id: 'cobble',
      name: 'COBBLESTONE DRIVEWAY',
      pay: 24,
      bounds: { x: 84, y: 38, w: 352, h: 288 },
      shapeFn(ctx) {
        ctx.beginPath();
        ctx.moveTo(116, 38);
        ctx.lineTo(404, 38);
        ctx.quadraticCurveTo(436, 40, 436, 78);
        ctx.lineTo(436, 286);
        ctx.quadraticCurveTo(436, 326, 396, 326);
        ctx.lineTo(124, 326);
        ctx.quadraticCurveTo(84, 326, 84, 286);
        ctx.lineTo(84, 78);
        ctx.quadraticCurveTo(84, 40, 116, 38);
        ctx.closePath();
      }
    },
    {
      id: 'brick',
      name: 'BRICK GARDEN WALKWAY',
      pay: 26,
      bounds: { x: 64, y: 42, w: 392, h: 276 },
      shapeFn(ctx) {
        ctx.beginPath();
        ctx.moveTo(96, 48);
        ctx.quadraticCurveTo(260, 26, 424, 52);
        ctx.quadraticCurveTo(458, 120, 444, 182);
        ctx.quadraticCurveTo(462, 266, 412, 310);
        ctx.quadraticCurveTo(260, 330, 102, 312);
        ctx.quadraticCurveTo(60, 250, 74, 178);
        ctx.quadraticCurveTo(58, 106, 96, 48);
        ctx.closePath();
      }
    },
    {
      id: 'deck',
      name: 'TIMBER DECK PATIO',
      pay: 28,
      bounds: { x: 70, y: 44, w: 380, h: 272 },
      shapeFn(ctx) {
        ctx.beginPath();
        ctx.roundRect(70, 44, 380, 272, 16);
      }
    },
    {
      id: 'courtyard',
      name: 'SUBURBAN COURTYARD',
      pay: 32,
      bounds: { x: 64, y: 34, w: 392, h: 292 },
      shapeFn(ctx) {
        ctx.beginPath();
        ctx.ellipse(260, 180, 194, 142, 0, 0, Math.PI * 2);
        ctx.closePath();
      }
    }
  ];

  // Deterministic pseudo-random helper for crisp repeatable textures
  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function makeNoiseBuffer(ctx, seconds = 2.0) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /* ---------------- PROCEDURAL WEB AUDIO (GESTURE-GATED) ---------------- */
  class SnowAudio {
    constructor() {
      this.noiseBuf = null;
      this.scrapeStarted = false;
      this.scrapeGain = null;
      this.scrapeFilter = null;
      this.blowerStarted = false;
      this.blowerGain = null;
      this.blowerFilter = null;
      this.unlocked = false;
    }

    unlock() {
      this.unlocked = true;
      if (window.SoundFX && typeof window.SoundFX.unlock === 'function') {
        try { window.SoundFX.unlock(); } catch (_) {}
      }
    }

    _ctx() {
      if (!this.unlocked) return null;
      if (window.SoundFX && window.SoundFX.muted) return null;
      if (!window.SoundFX || typeof window.SoundFX.ensureContext !== 'function') return null;
      return window.SoundFX.ensureContext();
    }

    _noise(ctx) {
      if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 2.0);
      return this.noiseBuf;
    }

    _ensureScrape(ctx) {
      if (this.scrapeStarted) return;
      this.scrapeStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);

      this.scrapeFilter = bp;
      this.scrapeGain = g;
    }

    _ensureBlower(ctx) {
      if (this.blowerStarted) return;
      this.blowerStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);

      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);

      this.blowerFilter = lp;
      this.blowerGain = g;
    }

    setShovel(speed, hasBlower, hasHeated) {
      if (!this.scrapeStarted && !this.blowerStarted && speed <= 0.1) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.scrapeGain && window.SoundFX && window.SoundFX.ctx) {
          try { this.scrapeGain.gain.setTargetAtTime(0.0001, window.SoundFX.ctx.currentTime, 0.04); } catch (_) {}
        }
        if (this.blowerGain && window.SoundFX && window.SoundFX.ctx) {
          try { this.blowerGain.gain.setTargetAtTime(0.0001, window.SoundFX.ctx.currentTime, 0.05); } catch (_) {}
        }
        return;
      }

      const norm = Math.max(0, Math.min(1, speed / 18));
      this._ensureScrape(ctx);

      if (hasBlower) {
        this._ensureBlower(ctx);
        this.blowerFilter.frequency.setTargetAtTime(240 + norm * 320, ctx.currentTime, 0.06);
        this.blowerGain.gain.setTargetAtTime(norm > 0.03 ? (0.07 + norm * 0.14) : 0.0001, ctx.currentTime, 0.05);
        this.scrapeFilter.frequency.setTargetAtTime(1650 + norm * 1600, ctx.currentTime, 0.05);
        this.scrapeGain.gain.setTargetAtTime(norm > 0.03 ? (0.04 + norm * 0.10) : 0.0001, ctx.currentTime, 0.04);
      } else {
        if (this.blowerGain) this.blowerGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
        const baseFreq = hasHeated ? 1400 : 980;
        this.scrapeFilter.frequency.setTargetAtTime(baseFreq + norm * 1150, ctx.currentTime, 0.04);
        this.scrapeFilter.Q.setTargetAtTime(hasHeated ? 1.0 : 1.7, ctx.currentTime, 0.04);
        this.scrapeGain.gain.setTargetAtTime(norm > 0.03 ? (0.04 + norm * 0.15) : 0.0001, ctx.currentTime, 0.035);
      }
    }

    playCrunch() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900 + Math.random() * 1100, now);
      bp.Q.value = 1.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now, Math.random() * 1.4, 0.06);
    }

    playPlace(itemCost) {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Soft powdery pack thud
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const pitch = Math.max(95, 220 - itemCost * 2.1);
      osc.frequency.setValueAtTime(pitch * 1.25, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);

      // Soft sparkle pop
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(520 + Math.random() * 120, now + 0.02);
      osc2.frequency.exponentialRampToValueAtTime(780 + Math.random() * 160, now + 0.1);
      g2.gain.setValueAtTime(0.04, now + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc2.connect(g2);
      g2.connect(ctx.destination);
      osc2.start(now + 0.02);
      osc2.stop(now + 0.14);
    }

    playBrushRemove() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(600, now + 0.14);
      bp.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now, Math.random() * 1.2, 0.16);
    }

    playError() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.12);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    playClearChime() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.085;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.44);
      });
    }

    silenceAll() {
      this.setShovel(0, false, false);
    }
  }

  /* ---------------- MAIN GAME CLASS ---------------- */
  class SnowBoxGame {
    constructor() {
      this.screenEl = document.getElementById('screen-snow-box');
      this.canvas = document.getElementById('sb-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-snow-box-preview');

      this.btnShovel = document.getElementById('btn-sb-shovel');
      this.btnSandbox = document.getElementById('btn-sb-sandbox');
      this.itemSelect = document.getElementById('sb-item-select');
      this.snowValEl = document.getElementById('sb-snow-val');
      this.clearValEl = document.getElementById('sb-clear-val');
      this.btnReset = document.getElementById('btn-sb-reset');

      this.audio = new SnowAudio();
      this.mode = 'shovel'; // 'shovel' | 'sandbox'
      this.selectedItem = 'snowman';

      this.snowBank = this._loadNumber(STORAGE_BANK, 45); // starter snow so sandbox is immediately fun!
      this.yardIdx = this._loadNumber(STORAGE_YARD, 0) % YARDS.length;
      this.objects = this._loadObjects();

      this.clearPct = 0;
      this.initialSnowPixels = 1;
      this.clearedAwarded = false;
      this.nextYardTimer = 0;
      this.snowAccum = 0; // fractional snow collected

      this.particles = [];
      this.steam = [];
      this.flakes = [];
      this.bannerText = '';
      this.bannerTimer = 0;
      this.time = 0;
      this.rafId = null;
      this.lastFrame = 0;
      this.measureTick = 0;

      this.cw = VW;
      this.ch = VH;

      this.pointer = {
        down: false,
        inside: false,
        x: VW / 2,
        y: VH / 2,
        px: VW / 2,
        py: VH / 2,
        speed: 0,
        angle: -0.6
      };

      // Offscreen layers
      this.snowCanvas = document.createElement('canvas');
      this.snowCanvas.width = VW;
      this.snowCanvas.height = VH;
      this.snowCtx = this.snowCanvas.getContext('2d', { willReadFrequently: true });

      this.yardCache = {};
      this._initFlakes();
      this._populateSelect();
      this._buildSnowLayer();
      this._bindUI();
      this._updateHUD();
      this._resize();
      this.renderMenuPreview();
    }

    _loadNumber(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null || raw === undefined) return fallback;
        const n = parseInt(raw, 10);
        return Number.isFinite(n) && n >= 0 ? n : fallback;
      } catch (_) {
        return fallback;
      }
    }

    _saveBank() {
      try { localStorage.setItem(STORAGE_BANK, String(Math.floor(this.snowBank))); } catch (_) {}
    }

    _saveYard() {
      try { localStorage.setItem(STORAGE_YARD, String(this.yardIdx)); } catch (_) {}
    }

    _loadObjects() {
      try {
        const raw = localStorage.getItem(STORAGE_SANDBOX);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((o) => o && typeof o.type === 'string' && Number.isFinite(o.x) && Number.isFinite(o.y));
      } catch (_) {
        return [];
      }
    }

    _saveObjects() {
      try { localStorage.setItem(STORAGE_SANDBOX, JSON.stringify(this.objects)); } catch (_) {}
    }

    _hasTool(id) {
      try {
        return !!(window.SuiteCurrency && typeof window.SuiteCurrency.hasTool === 'function' && window.SuiteCurrency.hasTool(id));
      } catch (_) {
        return false;
      }
    }

    _initFlakes() {
      this.flakes = [];
      for (let i = 0; i < 42; i++) {
        this.flakes.push({
          x: Math.random() * VW,
          y: Math.random() * VH,
          r: 1.0 + Math.random() * 2.1,
          vx: -0.25 - Math.random() * 0.45,
          vy: 0.45 + Math.random() * 0.75,
          a: 0.35 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    _populateSelect() {
      if (!this.itemSelect) return;
      this.itemSelect.innerHTML = '';
      SANDBOX_ITEMS.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = item.cost > 0 ? `${item.name} (${item.cost})` : item.name;
        this.itemSelect.appendChild(opt);
      });
      this.itemSelect.value = this.selectedItem;
    }

    _showBanner(text, seconds = 1.9) {
      this.bannerText = text;
      this.bannerTimer = seconds;
    }

    /* ---------------- OFFSCREEN SURFACE ART ---------------- */
    _getYardCanvas(yard) {
      if (this.yardCache[yard.id]) return this.yardCache[yard.id];
      const c = document.createElement('canvas');
      c.width = VW;
      c.height = VH;
      const g = c.getContext('2d');
      const rng = seeded(yard.id.length * 991 + 137);

      // 1. Cozy snowy winter ground surroundings
      const bg = g.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#cfdceb');
      bg.addColorStop(0.5, '#dbe6f2');
      bg.addColorStop(1, '#c5d5e6');
      g.fillStyle = bg;
      g.fillRect(0, 0, VW, VH);

      // Subtle snowdrifts & pillow shadows around yard
      for (let i = 0; i < 24; i++) {
        const sx = rng() * VW;
        const sy = rng() * VH;
        const rx = 28 + rng() * 58;
        const ry = 14 + rng() * 28;
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, rx);
        sg.addColorStop(0, 'rgba(255,255,255,0.65)');
        sg.addColorStop(1, 'rgba(180,202,226,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Soft drop shadow beneath shaped yard border
      g.save();
      g.shadowColor = 'rgba(30, 52, 82, 0.25)';
      g.shadowBlur = 14;
      g.shadowOffsetY = 4;
      yard.shapeFn(g);
      g.fillStyle = '#475569';
      g.fill();
      g.restore();

      // Clip to yard shape & paint realistic surface texture
      g.save();
      yard.shapeFn(g);
      g.clip();

      if (yard.id === 'cobble') {
        this._paintCobblestone(g, rng);
      } else if (yard.id === 'brick') {
        this._paintBrickWalkway(g, rng);
      } else if (yard.id === 'deck') {
        this._paintTimberDeck(g, rng);
      } else {
        this._paintCourtyard(g, rng);
      }

      // Subtle inner ambient occlusion rim
      yard.shapeFn(g);
      g.strokeStyle = 'rgba(15, 23, 42, 0.34)';
      g.lineWidth = 10;
      g.stroke();
      g.restore();

      // Crisp stone / timber curb border
      g.save();
      yard.shapeFn(g);
      g.strokeStyle = yard.id === 'deck' ? '#5d4037' : '#94a3b8';
      g.lineWidth = 5;
      g.stroke();
      yard.shapeFn(g);
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();

      // Decorative winter corner shrubs / frosted pines outside the shape
      const decors = yard.id === 'courtyard'
        ? [[44, 58, 22], [476, 62, 24], [48, 308, 20], [474, 304, 22]]
        : [[38, 66, 20], [482, 68, 22], [36, 294, 18], [484, 292, 20], [40, 182, 16], [480, 180, 16]];
      decors.forEach(([x, y, r]) => this._drawSnowShrub(g, x, y, r, rng));

      // Warm porch lantern glow pools from top
      const lantern = g.createRadialGradient(260, 12, 6, 260, 12, 145);
      lantern.addColorStop(0, 'rgba(255, 214, 138, 0.28)');
      lantern.addColorStop(1, 'rgba(255, 214, 138, 0)');
      g.fillStyle = lantern;
      g.fillRect(0, 0, VW, 170);

      this.yardCache[yard.id] = c;
      return c;
    }

    _paintCobblestone(g, rng) {
      g.fillStyle = '#3f4854';
      g.fillRect(0, 0, VW, VH);
      const colors = ['#6b7480', '#77818e', '#5d6673', '#848e9c', '#636c79', '#7d7570'];
      const rowH = 22;
      for (let row = 0; row < Math.ceil(VH / rowH); row++) {
        const y = row * rowH;
        const offset = (row % 2) * 14;
        for (let x = -offset; x < VW + 20; x += 28 + Math.floor(rng() * 8)) {
          const w = 22 + rng() * 9;
          const h = rowH - 5 + rng() * 2;
          const tone = colors[Math.floor(rng() * colors.length)];
          g.fillStyle = tone;
          g.beginPath();
          g.roundRect(x + 2, y + 2, w, h, 5);
          g.fill();
          // Top bevel highlight
          g.fillStyle = 'rgba(255,255,255,0.14)';
          g.fillRect(x + 5, y + 3, w - 6, 3);
          // Bottom shadow
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.fillRect(x + 5, y + h - 1, w - 6, 2);
        }
      }
    }

    _paintBrickWalkway(g, rng) {
      g.fillStyle = '#4a3c35';
      g.fillRect(0, 0, VW, VH);
      const bricks = ['#9c503e', '#a95b46', '#8d4637', '#b2644e', '#944a39', '#7f4134'];
      const bh = 16;
      const bw = 34;
      for (let r = 0; r < Math.ceil(VH / bh); r++) {
        const y = r * bh;
        const shift = (r % 2) * (bw / 2);
        for (let x = -bw; x < VW + bw; x += bw) {
          g.fillStyle = bricks[Math.floor(rng() * bricks.length)];
          g.beginPath();
          g.roundRect(x + shift + 1.5, y + 1.5, bw - 3, bh - 3, 2.5);
          g.fill();
          g.fillStyle = 'rgba(255,230,210,0.12)';
          g.fillRect(x + shift + 3, y + 2.5, bw - 6, 2);
          if (rng() < 0.25) {
            g.fillStyle = 'rgba(255,255,255,0.08)';
            g.fillRect(x + shift + 4 + rng() * 14, y + 6, 6, 2);
          }
        }
      }
    }

    _paintTimberDeck(g, rng) {
      g.fillStyle = '#3b2416';
      g.fillRect(0, 0, VW, VH);
      const planks = ['#8a5a3c', '#966343', '#7d5035', '#9e6b4a', '#825438'];
      const ph = 24;
      for (let y = 0; y < VH; y += ph) {
        g.fillStyle = planks[Math.floor(rng() * planks.length)];
        g.fillRect(0, y + 1, VW, ph - 2.5);
        // Wood grain streaks
        for (let s = 0; s < 5; s++) {
          const gy = y + 3 + rng() * (ph - 7);
          g.strokeStyle = rng() < 0.5 ? 'rgba(48,26,14,0.2)' : 'rgba(240,198,160,0.11)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, gy);
          g.bezierCurveTo(160, gy + (rng() - 0.5) * 4, 340, gy + (rng() - 0.5) * 4, VW, gy);
          g.stroke();
        }
        // Subtle nail heads
        [104, 212, 320, 416].forEach((nx) => {
          g.fillStyle = 'rgba(28, 18, 12, 0.55)';
          g.beginPath();
          g.arc(nx, y + 6, 1.7, 0, Math.PI * 2);
          g.arc(nx, y + ph - 7, 1.7, 0, Math.PI * 2);
          g.fill();
        });
      }
    }

    _paintCourtyard(g, rng) {
      g.fillStyle = '#535b63';
      g.fillRect(0, 0, VW, VH);
      // Concentric sandstone rings
      const cx = 260, cy = 180;
      const tones = ['#9aa1a8', '#8d949c', '#a8a29a', '#848b94', '#9e978e'];
      for (let ring = 7; ring >= 1; ring--) {
        const rOuter = ring * 30;
        const rInner = (ring - 1) * 30 + 2;
        const segs = Math.max(6, ring * 6);
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.04;
          g.fillStyle = tones[Math.floor(rng() * tones.length)];
          g.beginPath();
          g.arc(cx, cy, rOuter, a0, a1);
          g.arc(cx, cy, rInner, a1, a0, true);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.12)';
          g.lineWidth = 1;
          g.stroke();
        }
      }
      // Center medallion
      const mg = g.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 26);
      mg.addColorStop(0, '#c8c0b4');
      mg.addColorStop(1, '#7a756e');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(cx, cy, 26, 0, Math.PI * 2);
      g.fill();
    }

    _drawSnowShrub(g, x, y, r, rng) {
      g.save();
      g.fillStyle = 'rgba(30,52,82,0.22)';
      g.beginPath();
      g.ellipse(x + 3, y + r * 0.45, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#33594a';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.3, r * 0.58, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f2f7fc';
      for (let i = 0; i < 5; i++) {
        const a = rng() * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * r * 0.25, y - r * 0.12 + Math.sin(a) * r * 0.2, r * 0.42, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    /* ---------------- FLUFFY SNOW MASK ---------------- */
    _buildSnowLayer() {
      const yard = YARDS[this.yardIdx];
      const sc = this.snowCtx;
      const rng = seeded(this.yardIdx * 431 + 77 + Math.floor(Math.random() * 1000));

      sc.clearRect(0, 0, VW, VH);
      sc.save();
      yard.shapeFn(sc);
      sc.clip();

      // Base fluffy snow gradient
      const grad = sc.createLinearGradient(0, 30, VW, VH - 20);
      grad.addColorStop(0, '#f8fbff');
      grad.addColorStop(0.5, '#edf4fb');
      grad.addColorStop(1, '#dce8f5');
      sc.fillStyle = grad;
      sc.fillRect(0, 0, VW, VH);

      // Soft pillowy snow mounds
      for (let i = 0; i < 95; i++) {
        const x = rng() * VW;
        const y = rng() * VH;
        const r = 16 + rng() * 34;
        const mg = sc.createRadialGradient(x - r * 0.22, y - r * 0.22, 2, x, y, r);
        mg.addColorStop(0, 'rgba(255,255,255,0.85)');
        mg.addColorStop(0.7, 'rgba(232,242,252,0.45)');
        mg.addColorStop(1, 'rgba(182,204,228,0)');
        sc.fillStyle = mg;
        sc.beginPath();
        sc.arc(x, y, r, 0, Math.PI * 2);
        sc.fill();
      }

      // Fine crystalline sparkle speckles
      for (let i = 0; i < 650; i++) {
        const x = rng() * VW;
        const y = rng() * VH;
        sc.fillStyle = rng() < 0.72 ? 'rgba(255,255,255,0.85)' : 'rgba(170,198,228,0.42)';
        const s = rng() < 0.85 ? 1.5 : 2.3;
        sc.fillRect(x, y, s, s);
      }

      // Crisp inner beveled snow lip
      yard.shapeFn(sc);
      sc.strokeStyle = 'rgba(255,255,255,0.9)';
      sc.lineWidth = 4;
      sc.stroke();
      sc.restore();

      this.initialSnowPixels = Math.max(1, this._countOpaqueSnow());
      this.clearPct = 0;
      this.clearedAwarded = false;
      this.nextYardTimer = 0;
      this._updateHUD();
    }

    _countOpaqueSnow() {
      const data = this.snowCtx.getImageData(0, 0, VW, VH).data;
      let count = 0;
      // Sample every 4th pixel in x and y (16x faster, super accurate)
      for (let y = 0; y < VH; y += 4) {
        for (let x = 0; x < VW; x += 4) {
          const idx = (y * VW + x) * 4 + 3;
          if (data[idx] > 48) count++;
        }
      }
      return count;
    }

    _measureClearPct() {
      const remain = this._countOpaqueSnow();
      const pct = Math.max(0, Math.min(100, Math.round((1 - remain / this.initialSnowPixels) * 100)));
      this.clearPct = pct;
      if (pct >= CLEAR_TARGET && !this.clearedAwarded) {
        this.clearedAwarded = true;
        this._onYardCleared();
      }
      this._updateHUD();
    }

    _onYardCleared() {
      const yard = YARDS[this.yardIdx];
      // Clear remaining wisps cleanly
      this.snowCtx.clearRect(0, 0, VW, VH);
      this.clearPct = 100;
      this.snowBank += 15;
      this._saveBank();

      // Award coins via SuiteCurrency
      let earned = yard.pay;
      if (window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
        window.SuiteCurrency.add(yard.pay, `snow-clear-${yard.id}`);
      }
      this.audio.playClearChime();
      this._showBanner(`CLEARED! +${earned}¢  +15 SNOW`, 2.2);

      // Celebratory sparkle snow burst
      for (let i = 0; i < 48; i++) {
        this.particles.push({
          x: 120 + Math.random() * 280,
          y: 90 + Math.random() * 180,
          vx: (Math.random() - 0.5) * 4.5,
          vy: -1.8 - Math.random() * 3.8,
          r: 2 + Math.random() * 3.5,
          life: 1.0,
          color: Math.random() < 0.35 ? '#fde047' : '#f8fbff'
        });
      }

      this.nextYardTimer = 2.1;
      this._updateHUD();
    }

    /* ---------------- SHOVELING ACTION ---------------- */
    _shovel(x1, y1, x2, y2, speed) {
      if (this.clearedAwarded) return;
      const hasBlower = this._hasTool('snow_blower');
      const hasHeated = this._hasTool('heated_shovel');

      const radius = hasBlower ? 38 : (hasHeated ? 28 : 20);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5) this.pointer.angle = Math.atan2(dy, dx);

      this.audio.setShovel(speed, hasBlower, hasHeated);

      // Erase snow mask cleanly
      const sc = this.snowCtx;
      sc.save();
      sc.globalCompositeOperation = 'destination-out';
      sc.lineCap = 'round';
      sc.lineJoin = 'round';

      if (hasHeated && !hasBlower) {
        // Soft warm melt halo
        sc.lineWidth = radius * 2.45;
        sc.strokeStyle = 'rgba(0,0,0,0.42)';
        sc.beginPath();
        sc.moveTo(x1, y1);
        sc.lineTo(x2, y2);
        sc.stroke();
      }

      sc.lineWidth = radius * 2;
      sc.strokeStyle = hasBlower ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0.92)';
      sc.beginPath();
      sc.moveTo(x1, y1);
      sc.lineTo(x2, y2);
      sc.stroke();
      sc.restore();

      // Accumulate real snow into bucket
      const rate = hasBlower ? 0.048 : (hasHeated ? 0.036 : 0.03);
      const gained = Math.min(1.6, Math.max(0.08, dist * rate));
      this.snowAccum += gained;
      if (this.snowAccum >= 1) {
        const whole = Math.floor(this.snowAccum);
        this.snowBank += whole;
        this.snowAccum -= whole;
        this._saveBank();
      }

      // Flying snow spray particles
      const sprayCount = hasBlower ? 8 : (hasHeated ? 4 : 3);
      const perp = this.pointer.angle + (Math.random() < 0.5 ? -1.1 : 1.1);
      for (let i = 0; i < sprayCount; i++) {
        const a = hasBlower
          ? this.pointer.angle + (Math.random() - 0.5) * 1.1 + Math.PI * 0.15
          : perp + (Math.random() - 0.5) * 0.9;
        const spd = (hasBlower ? 2.8 : 1.4) + Math.random() * (hasBlower ? 3.2 : 2.1);
        this.particles.push({
          x: x2 + (Math.random() - 0.5) * radius * 0.7,
          y: y2 + (Math.random() - 0.5) * radius * 0.7,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.9,
          r: 1.8 + Math.random() * (hasBlower ? 3.6 : 2.5),
          life: 0.75 + Math.random() * 0.35,
          color: '#ffffff'
        });
      }

      // Subtle warm steam wisps for Heated Shovel
      if (hasHeated && Math.random() < 0.45) {
        this.steam.push({
          x: x2 + (Math.random() - 0.5) * radius,
          y: y2 + (Math.random() - 0.5) * radius * 0.6,
          vy: -0.6 - Math.random() * 0.7,
          r: 6 + Math.random() * 8,
          life: 0.9
        });
      }

      if (dist > 4 && Math.random() < 0.38) {
        this.audio.playCrunch();
      }

      this.measureTick++;
      if (this.measureTick % 8 === 0) {
        this._measureClearPct();
      } else {
        this._updateHUD();
      }
    }

    /* ---------------- SANDBOX INTERACTION ---------------- */
    _handleSandboxTap(x, y) {
      // Keep inside wooden sandbox frame
      if (x < 36 || x > VW - 36 || y < 56 || y > VH - 36) return;

      const itemDef = SANDBOX_ITEMS.find((i) => i.id === this.selectedItem) || SANDBOX_ITEMS[1];
      if (itemDef.id === 'clear') {
        // Remove nearest object within 44px and refund 50% snow!
        let bestIdx = -1;
        let bestDist = 48;
        this.objects.forEach((o, i) => {
          const d = Math.hypot(o.x - x, o.y - y);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        if (bestIdx >= 0) {
          const removed = this.objects.splice(bestIdx, 1)[0];
          const def = SANDBOX_ITEMS.find((it) => it.id === removed.type);
          const refund = def ? Math.ceil(def.cost * 0.5) : 4;
          this.snowBank += refund;
          this._saveBank();
          this._saveObjects();
          this.audio.playBrushRemove();
          this._burstSnow(removed.x, removed.y, 14);
          this._showBanner(`CLEARED +${refund} SNOW`, 1.2);
          this._updateHUD();
        }
        return;
      }

      if (this.snowBank < itemDef.cost) {
        this.audio.playError();
        this._showBanner(`NEED ${itemDef.cost} SNOW — SHOVEL FIRST!`, 1.6);
        return;
      }

      this.snowBank -= itemDef.cost;
      this._saveBank();

      const obj = {
        id: `${Date.now()}_${Math.floor(Math.random() * 999)}`,
        type: itemDef.id,
        x: Math.round(x),
        y: Math.round(y),
        scale: 0.92 + Math.random() * 0.16,
        flip: Math.random() < 0.5 ? 1 : -1,
        pop: 0.01 // animates to 1.0
      };
      this.objects.push(obj);
      this._saveObjects();
      this.audio.playPlace(itemDef.cost);
      this._burstSnow(x, y + 6, 16);
      this._updateHUD();
    }

    _burstSnow(x, y, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.6;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 1.4,
          r: 1.8 + Math.random() * 3,
          life: 0.7 + Math.random() * 0.35,
          color: '#f8fbff'
        });
      }
    }

    /* ---------------- DOM & EVENTS ---------------- */
    _setMode(mode) {
      this.mode = mode === 'sandbox' ? 'sandbox' : 'shovel';
      if (this.btnShovel) this.btnShovel.classList.toggle('active', this.mode === 'shovel');
      if (this.btnSandbox) this.btnSandbox.classList.toggle('active', this.mode === 'sandbox');
      if (this.itemSelect) {
        this.itemSelect.disabled = this.mode !== 'sandbox';
        this.itemSelect.style.opacity = this.mode === 'sandbox' ? '1' : '0.45';
      }
      this.audio.silenceAll();
      this.pointer.down = false;
      this._updateHUD();
    }

    _bindUI() {
      if (this.btnShovel) {
        this.btnShovel.addEventListener('click', () => {
          this.audio.unlock();
          this._setMode('shovel');
        });
      }
      if (this.btnSandbox) {
        this.btnSandbox.addEventListener('click', () => {
          this.audio.unlock();
          this._setMode('sandbox');
        });
      }
      if (this.itemSelect) {
        this.itemSelect.addEventListener('change', () => {
          this.audio.unlock();
          this.selectedItem = this.itemSelect.value;
        });
      }
      if (this.btnReset) {
        this.btnReset.addEventListener('click', () => {
          this.audio.unlock();
          this.startGame();
        });
      }

      if (this.canvas) {
        const toVirtual = (e) => {
          const r = this.canvas.getBoundingClientRect();
          const scale = Math.min(r.width / VW, r.height / VH);
          const ox = (r.width - VW * scale) / 2;
          const oy = (r.height - VH * scale) / 2;
          return {
            x: ((e.clientX - r.left) - ox) / scale,
            y: ((e.clientY - r.top) - oy) / scale
          };
        };

        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
          const pt = toVirtual(e);
          this.pointer.down = true;
          this.pointer.inside = true;
          this.pointer.x = this.pointer.px = pt.x;
          this.pointer.y = this.pointer.py = pt.y;

          if (this.mode === 'shovel') {
            this._shovel(pt.x, pt.y, pt.x + 0.6, pt.y + 0.6, 8);
          } else {
            this._handleSandboxTap(pt.x, pt.y);
          }
        });

        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          const speed = Math.hypot(pt.x - this.pointer.x, pt.y - this.pointer.y);
          this.pointer.px = this.pointer.x;
          this.pointer.py = this.pointer.y;
          this.pointer.x = pt.x;
          this.pointer.y = pt.y;
          this.pointer.inside = true;
          this.pointer.speed = speed;

          if (this.pointer.down && this.mode === 'shovel') {
            this._shovel(this.pointer.px, this.pointer.py, pt.x, pt.y, speed);
          }
        });

        const release = () => {
          this.pointer.down = false;
          this.pointer.speed = 0;
          this.audio.silenceAll();
          if (this.mode === 'shovel') this._measureClearPct();
        };

        this.canvas.addEventListener('pointerup', release);
        this.canvas.addEventListener('pointercancel', release);
        this.canvas.addEventListener('pointerleave', () => {
          this.pointer.inside = false;
          release();
        });
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) {
          this._resize();
          this._render();
        }
      });

      this._setMode(this.mode);
    }

    _updateHUD() {
      if (this.snowValEl) this.snowValEl.textContent = String(Math.floor(this.snowBank));
      if (this.clearValEl) {
        this.clearValEl.textContent = this.mode === 'shovel'
          ? `${this.clearPct}%`
          : `${this.objects.length} OBJ`;
      }
    }

    /* ---------------- LIFECYCLE ---------------- */
    startGame() {
      this.audio.silenceAll();
      if (this.mode === 'shovel') {
        this.yardIdx = (this.yardIdx + 1) % YARDS.length;
        this._saveYard();
        this._buildSnowLayer();
        this._showBanner(YARDS[this.yardIdx].name, 1.4);
      } else {
        // Clear sandbox & refund 50% of snow
        let refund = 0;
        this.objects.forEach((o) => {
          const def = SANDBOX_ITEMS.find((it) => it.id === o.type);
          refund += def ? Math.ceil(def.cost * 0.5) : 5;
        });
        this.objects = [];
        this._saveObjects();
        if (refund > 0) {
          this.snowBank += refund;
          this._saveBank();
          this._showBanner(`SANDBOX CLEARED (+${refund} SNOW)`, 1.5);
        } else {
          this._showBanner('FRESH SNOW SANDBOX!', 1.2);
        }
      }
      this._updateHUD();
    }

    isGameOver() { return false; }

    _resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const r = this.canvas.parentElement.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = r.width;
      this.ch = r.height;
    }

    onActivate() {
      this._resize();
      this._updateHUD();
      this._startLoop();
    }

    onDeactivate() {
      this.audio.silenceAll();
      this.pointer.down = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        this._update(dt);
        this._render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _update(dt) {
      if (!this.pointer.down) this.audio.silenceAll();

      if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

      if (this.nextYardTimer > 0) {
        this.nextYardTimer -= dt;
        if (this.nextYardTimer <= 0) {
          this.yardIdx = (this.yardIdx + 1) % YARDS.length;
          this._saveYard();
          this._buildSnowLayer();
          this._showBanner(YARDS[this.yardIdx].name, 1.5);
        }
      }

      // Snowflakes drift
      this.flakes.forEach((f) => {
        f.x += f.vx + Math.sin(this.time * 1.4 + f.phase) * 0.28;
        f.y += f.vy;
        if (f.y > VH + 8) { f.y = -8; f.x = Math.random() * VW; }
        if (f.x < -8) f.x = VW + 8;
        if (f.x > VW + 8) f.x = -8;
      });

      // Snow spray particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.life -= dt * 1.5;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Heated shovel steam
      for (let i = this.steam.length - 1; i >= 0; i--) {
        const s = this.steam[i];
        s.y += s.vy;
        s.r += dt * 10;
        s.life -= dt * 1.1;
        if (s.life <= 0) this.steam.splice(i, 1);
      }

      // Pop-in spring for newly placed sandbox objects
      this.objects.forEach((o) => {
        if (o.pop !== undefined && o.pop < 1) {
          o.pop = Math.min(1, o.pop + dt * 5.2);
        }
      });
    }

    /* ---------------- RENDERING ---------------- */
    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const w = this.previewCanvas.width;
      const h = this.previewCanvas.height;
      ctx.save();
      ctx.scale(w / VW, h / VH);
      this._drawSandboxScene(ctx, false, [
        { type: 'pine', x: 118, y: 185, scale: 1.05, flip: 1, pop: 1 },
        { type: 'igloo', x: 256, y: 182, scale: 1.05, flip: 1, pop: 1 },
        { type: 'snowman', x: 374, y: 205, scale: 1.0, flip: 1, pop: 1 },
        { type: 'pingu', x: 192, y: 254, scale: 0.95, flip: 1, pop: 1 },
        { type: 'snowball', x: 308, y: 266, scale: 1.0, flip: 1, pop: 1 }
      ]);
      ctx.restore();
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = this.mode === 'sandbox' ? '#131d2f' : '#bfd0e2';
      ctx.fillRect(0, 0, this.cw, this.ch);

      const scale = Math.min(this.cw / VW, this.ch / VH);
      const ox = (this.cw - VW * scale) / 2;
      const oy = (this.ch - VH * scale) / 2;
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      if (this.mode === 'shovel') {
        this._drawShovelScene(ctx);
      } else {
        this._drawSandboxScene(ctx, true, this.objects);
      }

      // Soft falling snowflakes overlay
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      this.flakes.forEach((f) => {
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Flying snow spray
      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Heated shovel steam
      this.steam.forEach((s) => {
        ctx.globalAlpha = Math.max(0, s.life * 0.28);
        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Subtle floating notification banner
      if (this.bannerTimer > 0 && this.bannerText) {
        const a = Math.min(1, this.bannerTimer * 2.2);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = 'bold 12px "SF Mono", Menlo, monospace';
        const tw = ctx.measureText(this.bannerText).width;
        const bw = tw + 26;
        const bx = (VW - bw) / 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.beginPath();
        ctx.roundRect(bx, 12, bw, 26, 13);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.bannerText, VW / 2, 25.5);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawShovelScene(ctx) {
      const yard = YARDS[this.yardIdx];
      const base = this._getYardCanvas(yard);
      ctx.drawImage(base, 0, 0);
      ctx.drawImage(this.snowCanvas, 0, 0);

      // Clean yard label badge at bottom
      ctx.save();
      ctx.font = '700 10px "SF Mono", Menlo, monospace';
      const label = `${yard.name}  •  TARGET ${CLEAR_TARGET}%`;
      const lw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
      ctx.beginPath();
      ctx.roundRect((VW - lw) / 2, VH - 28, lw, 20, 10);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, VW / 2, VH - 17.5);
      ctx.restore();

      // Active tool cursor
      if (this.pointer.inside) {
        this._drawToolCursor(ctx, this.pointer.x, this.pointer.y);
      }
    }

    _drawToolCursor(ctx, x, y) {
      const hasBlower = this._hasTool('snow_blower');
      const hasHeated = this._hasTool('heated_shovel');
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.pointer.angle + Math.PI / 2);

      if (hasBlower) {
        // Twin-stage yellow/black snow blower head
        const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 42);
        glow.addColorStop(0, 'rgba(250,204,21,0.18)');
        glow.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(-28, -10, 56, 20, 5);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-24, -14, 48, 8);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-22, -4, 44, 6);
        // Handle stem
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.lineTo(0, 34);
        ctx.stroke();
      } else {
        // Classic shovel or Heated Shovel
        if (hasHeated) {
          const mg = ctx.createRadialGradient(0, -6, 4, 0, -6, 36);
          mg.addColorStop(0, 'rgba(251, 146, 60, 0.32)');
          mg.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(0, -6, 36, 0, Math.PI * 2);
          ctx.fill();
        }
        // Scoop blade
        ctx.fillStyle = hasHeated ? '#ea580c' : '#dc2626';
        ctx.beginPath();
        ctx.roundRect(hasHeated ? -23 : -18, -14, hasHeated ? 46 : 36, 22, 6);
        ctx.fill();
        ctx.strokeStyle = hasHeated ? '#fed7aa' : '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(hasHeated ? -21 : -16, -13);
        ctx.lineTo(hasHeated ? 21 : 16, -13);
        ctx.stroke();
        // Wooden shaft
        ctx.fillStyle = '#b47c4c';
        ctx.fillRect(-3.5, 6, 7, 28);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(-8, 30, 16, 6, 3);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSandboxScene(ctx, live, list) {
      // 1. Warm winter dusk sky backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#13203b');
      sky.addColorStop(0.28, '#293e66');
      sky.addColorStop(0.55, '#594b6b');
      sky.addColorStop(1, '#261e29');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Soft warm horizon glow
      const dusk = ctx.createRadialGradient(VW / 2, 70, 16, VW / 2, 70, 260);
      dusk.addColorStop(0, 'rgba(255, 196, 130, 0.28)');
      dusk.addColorStop(1, 'rgba(255, 160, 100, 0)');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, VW, 180);

      // Subtle dusk stars
      const starRng = seeded(771);
      for (let i = 0; i < 24; i++) {
        const sx = starRng() * VW;
        const sy = 6 + starRng() * 44;
        const twinkle = 0.45 + 0.45 * Math.sin(this.time * 2 + i);
        ctx.fillStyle = `rgba(255,248,220,${twinkle})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 0.8 + starRng() * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Cozy Wooden Sandbox Frame (with depth!)
      const fx = 24, fy = 52, fw = VW - 48, fh = VH - 76;
      // Outer drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(fx - 2, fy + 6, fw + 4, fh + 4, 14);
      ctx.fill();

      // Thick cedar border
      const wood = ctx.createLinearGradient(fx, fy, fx, fy + fh);
      wood.addColorStop(0, '#8d5d3b');
      wood.addColorStop(0.5, '#6e452a');
      wood.addColorStop(1, '#4c2d1b');
      ctx.fillStyle = wood;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 12);
      ctx.fill();
      ctx.strokeStyle = '#331d10';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Packed snowy bed inside frame
      const ix = fx + 12, iy = fy + 12, iw = fw - 24, ih = fh - 24;
      const bed = ctx.createLinearGradient(ix, iy, ix, iy + ih);
      bed.addColorStop(0, '#c8d8ec');
      bed.addColorStop(0.35, '#e8f1fa');
      bed.addColorStop(1, '#f4f8fc');
      ctx.fillStyle = bed;
      ctx.beginPath();
      ctx.roundRect(ix, iy, iw, ih, 8);
      ctx.fill();

      // Soft undulating snow contours inside sandbox
      const brng = seeded(2025);
      for (let i = 0; i < 20; i++) {
        const rx = ix + 30 + brng() * (iw - 60);
        const ry = iy + 20 + brng() * (ih - 40);
        const rad = 36 + brng() * 58;
        const mg = ctx.createRadialGradient(rx - 8, ry - 8, 4, rx, ry, rad);
        mg.addColorStop(0, 'rgba(255,255,255,0.65)');
        mg.addColorStop(1, 'rgba(190,210,235,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rad, rad * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner shadow along top wall of frame
      const innerShadow = ctx.createLinearGradient(0, iy, 0, iy + 22);
      innerShadow.addColorStop(0, 'rgba(24, 38, 66, 0.34)');
      innerShadow.addColorStop(1, 'rgba(24, 38, 66, 0)');
      ctx.fillStyle = innerShadow;
      ctx.fillRect(ix, iy, iw, 22);

      // Warm corner lantern dots on frame corners
      [[fx + 10, fy + 10], [fx + fw - 10, fy + 10]].forEach(([lx, ly]) => {
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 36);
        lg.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
        lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Depth-sorted 3D-shaded snow objects
      const sorted = list.slice().sort((a, b) => a.y - b.y);
      sorted.forEach((obj) => {
        const p = obj.pop !== undefined ? obj.pop : 1;
        const bounce = p < 1 ? (1 + Math.sin(p * Math.PI) * 0.22) * p : 1;
        ctx.save();
        ctx.translate(obj.x, obj.y);
        ctx.scale((obj.scale || 1) * bounce * (obj.flip || 1), (obj.scale || 1) * bounce);
        this._drawSnowObject(ctx, obj.type);
        ctx.restore();
      });

      // 4. Ghost placement preview under pointer
      if (live && this.pointer.inside && this.pointer.x > ix && this.pointer.x < ix + iw && this.pointer.y > iy && this.pointer.y < iy + ih) {
        const item = SANDBOX_ITEMS.find((i) => i.id === this.selectedItem) || SANDBOX_ITEMS[1];
        if (item.id === 'clear') {
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(this.pointer.x, this.pointer.y, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          const canAfford = this.snowBank >= item.cost;
          ctx.save();
          ctx.translate(this.pointer.x, this.pointer.y);
          ctx.globalAlpha = canAfford ? 0.55 : 0.25;
          this._drawSnowObject(ctx, item.id);
          ctx.strokeStyle = canAfford ? 'rgba(125,211,252,0.75)' : 'rgba(248,113,113,0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 6, item.radius * 0.8, item.radius * 0.3, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    _drawSnowObject(ctx, type) {
      // Soft elliptical contact shadow leaning right-down
      const shadowSizes = {
        snowball: [16, 6],
        snowman: [24, 9],
        pingu: [20, 8],
        pine: [28, 10],
        igloo: [38, 13],
        castle: [42, 14]
      };
      const [sw, sh] = shadowSizes[type] || [20, 8];
      ctx.fillStyle = 'rgba(30, 52, 86, 0.24)';
      ctx.beginPath();
      ctx.ellipse(4, 5, sw, sh, 0, 0, Math.PI * 2);
      ctx.fill();

      if (type === 'snowball') {
        const g = ctx.createRadialGradient(-5, -14, 2, 0, -9, 16);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, '#e2eef9');
        g.addColorStop(1, '#9db9d8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -9, 14, 0, Math.PI * 2);
        ctx.fill();
        // Little companion snowball
        const g2 = ctx.createRadialGradient(9, -7, 1, 11, -4, 8);
        g2.addColorStop(0, '#ffffff');
        g2.addColorStop(1, '#a7c1de');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(11, -4, 7, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      if (type === 'snowman') {
        const sphere = (y, r) => {
          const g = ctx.createRadialGradient(-r * 0.32, y - r * 0.32, r * 0.1, 0, y, r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.68, '#e6f0fa');
          g.addColorStop(1, '#9fb9d7');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, y, r, 0, Math.PI * 2);
          ctx.fill();
        };
        // Twig arms
        ctx.strokeStyle = '#5d3a22';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, -27); ctx.lineTo(-27, -36);
        ctx.moveTo(-22, -32); ctx.lineTo(-25, -40);
        ctx.moveTo(14, -27); ctx.lineTo(27, -37);
        ctx.moveTo(22, -33); ctx.lineTo(28, -32);
        ctx.stroke();

        sphere(-10, 17);
        sphere(-31, 13);
        sphere(-48, 9.5);

        // Knitted red scarf
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(-11, -42, 22, 6, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(4, -38, 6, 15, 2.5);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(4, -27, 6, 2);

        // Coal buttons & eyes
        ctx.fillStyle = '#1e293b';
        [[-3.2, -50], [3.2, -50]].forEach(([ex, ey]) => {
          ctx.beginPath(); ctx.arc(ex, ey, 1.35, 0, Math.PI * 2); ctx.fill();
        });
        [-30, -24, -14].forEach((by) => {
          ctx.beginPath(); ctx.arc(0, by, 1.6, 0, Math.PI * 2); ctx.fill();
        });

        // Carrot nose
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(10, -46);
        ctx.lineTo(0, -44.5);
        ctx.closePath();
        ctx.fill();

        // Cozy top hat
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(-12, -57, 24, 3.5, 1.5);
        ctx.fill();
        ctx.fillRect(-7.5, -69, 15, 12.5);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-7.5, -60, 15, 2.6);
        return;
      }

      if (type === 'igloo') {
        // Entrance tunnel behind/front
        const dome = ctx.createRadialGradient(-10, -26, 4, 0, -10, 38);
        dome.addColorStop(0, '#ffffff');
        dome.addColorStop(0.55, '#dbeaf7');
        dome.addColorStop(1, '#8fb0d4');
        ctx.fillStyle = dome;
        ctx.beginPath();
        ctx.arc(0, 0, 34, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        // Block seams
        ctx.strokeStyle = 'rgba(100, 136, 178, 0.45)';
        ctx.lineWidth = 1.2;
        [-10, -20, -28].forEach((y) => {
          const half = Math.sqrt(Math.max(0, 34 * 34 - y * y));
          ctx.beginPath();
          ctx.moveTo(-half, y);
          ctx.lineTo(half, y);
          ctx.stroke();
        });
        [[-16, 0, -10], [0, 0, -10], [16, 0, -10], [-8, -10, -20], [8, -10, -20], [0, -20, -28]].forEach(([x, y0, y1]) => {
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.lineTo(x, y1);
          ctx.stroke();
        });

        // Arched entrance
        ctx.fillStyle = '#d8e7f6';
        ctx.beginPath();
        ctx.roundRect(-14, -18, 28, 20, [14, 14, 3, 3]);
        ctx.fill();
        // Warm cozy candle glow inside doorway!
        const door = ctx.createRadialGradient(0, -6, 2, 0, -6, 12);
        door.addColorStop(0, '#fde68a');
        door.addColorStop(0.45, '#d97706');
        door.addColorStop(1, '#1e3a5f');
        ctx.fillStyle = door;
        ctx.beginPath();
        ctx.roundRect(-9, -14, 18, 16, [9, 9, 2, 2]);
        ctx.fill();
        return;
      }

      if (type === 'castle') {
        const wallGrad = ctx.createLinearGradient(-34, -40, 34, 4);
        wallGrad.addColorStop(0, '#ffffff');
        wallGrad.addColorStop(0.55, '#dce9f7');
        wallGrad.addColorStop(1, '#9ab5d4');
        // Central keep
        ctx.fillStyle = wallGrad;
        ctx.beginPath();
        ctx.roundRect(-24, -36, 48, 39, 3);
        ctx.fill();
        // Twin side turrets
        [-32, 16].forEach((tx) => {
          ctx.fillStyle = wallGrad;
          ctx.beginPath();
          ctx.roundRect(tx, -46, 16, 49, 2);
          ctx.fill();
          // Turret battlements
          for (let i = 0; i < 3; i++) {
            ctx.fillRect(tx + i * 6, -51, 4, 6);
          }
          // Pennant flags
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tx + 8, -51);
          ctx.lineTo(tx + 8, -63);
          ctx.stroke();
          ctx.fillStyle = tx < 0 ? '#ef4444' : '#3b82f6';
          ctx.beginPath();
          ctx.moveTo(tx + 8, -63);
          ctx.lineTo(tx + 18, -59.5);
          ctx.lineTo(tx + 8, -56);
          ctx.closePath();
          ctx.fill();
        });
        // Battlements across keep
        ctx.fillStyle = '#f8fbff';
        for (let bx = -14; bx <= 10; bx += 8) {
          ctx.fillRect(bx, -41, 5, 6);
        }
        // Arched castle gate
        ctx.fillStyle = '#334e70';
        ctx.beginPath();
        ctx.roundRect(-8, -19, 16, 22, [8, 8, 1, 1]);
        ctx.fill();
        // Subtle masonry lines
        ctx.strokeStyle = 'rgba(100,136,178,0.3)';
        ctx.lineWidth = 1;
        [-12, -22, -30].forEach((y) => {
          ctx.beginPath();
          ctx.moveTo(-22, y);
          ctx.lineTo(22, y);
          ctx.stroke();
        });
        return;
      }

      if (type === 'pingu') {
        // Adorable snow penguin
        // Orange feet
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(-6, 1, 5, 2.8, 0, 0, Math.PI * 2);
        ctx.ellipse(6, 1, 5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Chubby slate body
        const body = ctx.createRadialGradient(-5, -24, 2, 0, -18, 18);
        body.addColorStop(0, '#475569');
        body.addColorStop(1, '#1e293b');
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.ellipse(0, -17, 14, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        // Flippers
        ctx.beginPath();
        ctx.ellipse(-14, -17, 4, 10, 0.35, 0, Math.PI * 2);
        ctx.ellipse(14, -17, 4, 10, -0.35, 0, Math.PI * 2);
        ctx.fill();
        // Snowy white belly
        ctx.fillStyle = '#f8fbff';
        ctx.beginPath();
        ctx.ellipse(0, -14, 9.5, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-4.5, -26, 2, 0, Math.PI * 2);
        ctx.arc(4.5, -26, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-5, -26.8, 0.7, 0, Math.PI * 2);
        ctx.arc(4, -26.8, 0.7, 0, Math.PI * 2);
        ctx.fill();
        // Beak
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-4, -23);
        ctx.lineTo(4, -23);
        ctx.lineTo(0, -19);
        ctx.closePath();
        ctx.fill();
        // Red cozy scarf
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(-10, -21, 20, 4.5, 2.2);
        ctx.fill();
        return;
      }

      if (type === 'pine') {
        // Trunk
        ctx.fillStyle = '#5d3a22';
        ctx.fillRect(-4, -10, 8, 14);
        // 3 layered snow-laden evergreen tiers
        const tiers = [
          { y: -12, w: 28, h: 24 },
          { y: -28, w: 23, h: 22 },
          { y: -42, w: 16, h: 20 }
        ];
        tiers.forEach((t) => {
          ctx.fillStyle = '#1f5443';
          ctx.beginPath();
          ctx.moveTo(0, t.y - t.h);
          ctx.lineTo(-t.w, t.y);
          ctx.lineTo(t.w, t.y);
          ctx.closePath();
          ctx.fill();
          // Pillowy snow cap
          ctx.fillStyle = '#f2f8ff';
          ctx.beginPath();
          ctx.moveTo(0, t.y - t.h);
          ctx.lineTo(-t.w * 0.72, t.y - t.h * 0.28);
          ctx.quadraticCurveTo(-t.w * 0.3, t.y - t.h * 0.48, 0, t.y - t.h * 0.22);
          ctx.quadraticCurveTo(t.w * 0.3, t.y - t.h * 0.48, t.w * 0.72, t.y - t.h * 0.28);
          ctx.closePath();
          ctx.fill();
        });
        // Warm twinkle fairy lights
        const lights = [[-8, -16, '#fde047'], [9, -15, '#fb923c'], [-6, -32, '#93c5fd'], [6, -30, '#fde047'], [0, -48, '#fef08a']];
        lights.forEach(([lx, ly, c], idx) => {
          const glow = 0.65 + 0.35 * Math.sin(this.time * 3 + idx * 1.4);
          ctx.fillStyle = c;
          ctx.globalAlpha = glow;
          ctx.beginPath();
          ctx.arc(lx, ly, 2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
    }
  }

  window.SnowBoxGame = SnowBoxGame;
})();
