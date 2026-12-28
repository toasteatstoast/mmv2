/* ==========================================================================
   Purr & Brush — Cat Fur Combing & Stroking ASMR (v20 Real Photo Edition)
   - 5 real, openly licensed sleeping cat photos (images/cats/cat-1..5.jpg)
     with seamless procedural plush-cat fallback while loading or offline
   - Cozy framed blanket/room vignette, breathing zoom, warm sunbeam shafts,
     floating dust motes, stitched wooden felt tray with layered fur ball
   - Full-cat multi-strand wispy loose fur clumps, fallen drifting tufts,
     bliss hearts, ear-twitch wiggle badge, purr ripples & realistic tools
   - Pure HTML5 Canvas graphics + Web Audio API synthesis (gesture-guarded)
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const FRAME = { x: 20, y: 16, w: 480, h: 278, r: 16 };
  const TRAY = { x: 416, y: 262, w: 86, h: 86, r: 13 };

  const COATS = [
    {
      name: 'ORANGE TABBY',
      photo: 'images/cats/cat-1.jpg',
      credit: 'Public Domain',
      cropBiasY: 0.42,
      bodyCenter: { x: 256, y: 152 },
      headPos: { x: 404, y: 126 },
      earPos: { x: 358, y: 74 },
      noseSkip: { x: 416, y: 156, r: 28 },
      furBox: { x1: 58, x2: 454, y1: 52, y2: 248 },
      // Procedural fallback colors
      bodyTop: '#e39649', bodyBot: '#b86822', belly: '#f6d9b3',
      stripe: '#8f4714', earInner: '#e7a098', nose: '#d87d7d', patch: null,
      // Loose fur wisp palette
      furColor: '#f7dec0', furAlt: '#dc8a3f', furShadow: 'rgba(130, 72, 24, 0.34)', furLight: '#fff3e2',
      // Cozy room & blanket harmony
      blanketA: '#4e4135', blanketB: '#2d241c', blanketTrim: '#a88966',
      matColor: '#f4eadc', sunTint: 'rgba(255, 224, 158, 0.14)', moteColor: 'rgba(255, 238, 196, 0.72)'
    },
    {
      name: 'CALICO',
      photo: 'images/cats/cat-2.jpg',
      credit: 'CC BY-SA 4.0',
      cropBiasY: 0.46,
      bodyCenter: { x: 274, y: 160 },
      headPos: { x: 194, y: 162 },
      earPos: { x: 186, y: 58 },
      noseSkip: { x: 182, y: 182, r: 30 },
      furBox: { x1: 68, x2: 468, y1: 54, y2: 254 },
      bodyTop: '#f3ede3', bodyBot: '#d3c8b8', belly: '#fbf7f0',
      stripe: '#2e2a28', earInner: '#e8a6a6', nose: '#dd8585',
      patch: [
        { dx: -44, dy: -28, rx: 46, ry: 30, c: '#d97a2f' },
        { dx: 46, dy: -10, rx: 40, ry: 30, c: '#2e2a28' },
        { dx: -86, dy: -40, rx: 26, ry: 18, c: '#2e2a28' },
        { dx: 82, dy: 16, rx: 26, ry: 18, c: '#d97a2f' }
      ],
      furColor: '#f8efe3', furAlt: '#dc8b44', furShadow: 'rgba(64, 48, 36, 0.36)', furLight: '#fffaf3',
      blanketA: '#4e3e46', blanketB: '#2a2025', blanketTrim: '#9e7c86',
      matColor: '#f1e5de', sunTint: 'rgba(255, 214, 174, 0.13)', moteColor: 'rgba(255, 229, 200, 0.7)'
    },
    {
      name: 'FLUFFY WHITE',
      photo: 'images/cats/cat-3.jpg',
      credit: 'CC BY 3.0',
      cropBiasY: 0.48,
      bodyCenter: { x: 286, y: 162 },
      headPos: { x: 222, y: 168 },
      earPos: { x: 148, y: 80 },
      noseSkip: { x: 242, y: 184, r: 28 },
      furBox: { x1: 68, x2: 468, y1: 48, y2: 260 },
      bodyTop: '#f4f2ee', bodyBot: '#cec8be', belly: '#ffffff',
      stripe: null, earInner: '#ebb0b0', nose: '#e6979e', patch: null,
      furColor: '#fdfbf7', furAlt: '#dcd2c2', furShadow: 'rgba(130, 114, 96, 0.34)', furLight: '#ffffff',
      blanketA: '#3f5047', blanketB: '#232e28', blanketTrim: '#7e998a',
      matColor: '#f5f1ea', sunTint: 'rgba(255, 240, 204, 0.12)', moteColor: 'rgba(255, 248, 224, 0.75)'
    },
    {
      name: 'TUXEDO',
      photo: 'images/cats/cat-4.jpg',
      credit: 'CC BY-SA 4.0',
      cropBiasY: 0.34,
      bodyCenter: { x: 286, y: 144 },
      headPos: { x: 196, y: 170 },
      earPos: { x: 164, y: 108 },
      noseSkip: { x: 192, y: 176, r: 24 },
      furBox: { x1: 112, x2: 468, y1: 44, y2: 256 },
      bodyTop: '#2a2e36', bodyBot: '#14171c', belly: '#eef0f2',
      stripe: null, earInner: '#d89fa4', nose: '#2d2d30',
      patch: [{ dx: -68, dy: 18, rx: 32, ry: 20, c: '#f2f3f5' }, { dx: -98, dy: 10, rx: 18, ry: 14, c: '#f2f3f5' }],
      furColor: '#d9dfe6', furAlt: '#6d7582', furShadow: 'rgba(18, 22, 28, 0.45)', furLight: '#f8fafc',
      blanketA: '#493e36', blanketB: '#25201c', blanketTrim: '#98836f',
      matColor: '#eee8df', sunTint: 'rgba(255, 232, 186, 0.12)', moteColor: 'rgba(248, 238, 214, 0.68)'
    },
    {
      name: 'BRITISH SHORTHAIR',
      photo: 'images/cats/cat-5.jpg',
      credit: 'CC BY-SA 4.0',
      cropBiasY: 0.50,
      bodyCenter: { x: 266, y: 166 },
      headPos: { x: 344, y: 178 },
      earPos: { x: 434, y: 196 },
      noseSkip: { x: 288, y: 192, r: 26 },
      furBox: { x1: 52, x2: 454, y1: 68, y2: 258 },
      bodyTop: '#8e98a6', bodyBot: '#56606e', belly: '#c6cdd6',
      stripe: '#47505c', earInner: '#cf9ea4', nose: '#4a4e57', patch: null,
      furColor: '#d0d7e0', furAlt: '#828d9c', furShadow: 'rgba(42, 50, 62, 0.4)', furLight: '#f2f5f9',
      blanketA: '#3d4550', blanketB: '#22272f', blanketTrim: '#7e8c9e',
      matColor: '#e8eaee', sunTint: 'rgba(255, 232, 198, 0.11)', moteColor: 'rgba(235, 240, 250, 0.7)'
    }
  ];

  function makePinkNoiseBuffer(ctx, seconds = 2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    return buf;
  }

  class PurrBrushAudio {
    constructor() {
      this.pinkBuf = null;
      this.purrGain = null;
      this.purrStarted = false;
      this.brushGain = null;
      this.brushFilter = null;
      this.brushStarted = false;
    }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _ensurePink(ctx) {
      if (!this.pinkBuf) this.pinkBuf = makePinkNoiseBuffer(ctx, 2.2);
      return this.pinkBuf;
    }
    _ensurePurr(ctx) {
      if (this.purrStarted) return;
      this.purrStarted = true;
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(145, now);

      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(26.5, now);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle'; o2.frequency.setValueAtTime(53, now);
      const g1 = ctx.createGain(); g1.gain.value = 0.24;
      const g2 = ctx.createGain(); g2.gain.value = 0.18;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.setValueAtTime(1.6, now);
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.14;
      const ampMod = ctx.createGain(); ampMod.gain.value = 0.55;

      const ns = ctx.createBufferSource();
      ns.buffer = this._ensurePink(ctx); ns.loop = true;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass'; nFilter.frequency.value = 95; nFilter.Q.value = 1.4;
      const nGain = ctx.createGain(); nGain.gain.value = 0.2;

      lfo.connect(lfoGain); lfoGain.connect(ampMod.gain);
      o1.connect(g1); o2.connect(g2);
      g1.connect(ampMod); g2.connect(ampMod);
      ns.connect(nFilter); nFilter.connect(nGain); nGain.connect(ampMod);
      ampMod.connect(lp); lp.connect(master); master.connect(ctx.destination);

      o1.start(now); o2.start(now); lfo.start(now); ns.start(now);
      this.purrGain = master;
    }
    setPurr(level) {
      if (!this.purrStarted && level <= 0.001) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.purrGain) {
          try { this.purrGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.12); } catch (_) {}
        }
        return;
      }
      this._ensurePurr(ctx);
      const target = Math.max(0.0001, Math.min(0.42, level));
      this.purrGain.gain.setTargetAtTime(target, ctx.currentTime, target > 0.01 ? 0.14 : 0.28);
    }
    _ensureBrush(ctx) {
      if (this.brushStarted) return;
      this.brushStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._ensurePink(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(1400, now); bp.Q.setValueAtTime(1.1, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(now);
      this.brushFilter = bp;
      this.brushGain = g;
    }
    setBrush(speed) {
      if (!this.brushStarted && speed <= 0.05) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.brushGain) {
          try { this.brushGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.05); } catch (_) {}
        }
        return;
      }
      this._ensureBrush(ctx);
      const norm = Math.max(0, Math.min(1, speed / 18));
      const freq = 900 + norm * 1650;
      const vol = norm > 0.04 ? 0.05 + norm * 0.28 : 0.0001;
      this.brushFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.04);
      this.brushGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.04);
    }
    playPluck() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + Math.random() * 200, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.075);
    }
    playEarTwitch() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.1);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.12);
    }
    playTapePeel() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._ensurePink(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400 + Math.random() * 700, now);
      hp.frequency.exponentialRampToValueAtTime(4800, now + 0.09);
      hp.Q.value = 1.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(hp); hp.connect(g); g.connect(ctx.destination);
      src.start(now, Math.random() * 1.2, 0.12);
    }
    playCoatSwap() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.08);
        g.gain.setValueAtTime(0.0001, now + i * 0.08);
        g.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.45);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + i * 0.08); osc.stop(now + i * 0.08 + 0.48);
      });
    }
    silenceAll() {
      this.setPurr(0);
      this.setBrush(0);
    }
  }

  class PurrBrushGame {
    constructor() {
      this.screenEl = document.getElementById('screen-purr-brush');
      this.canvas = document.getElementById('pb-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-purr-brush-preview');
      this.btnBrush = document.getElementById('btn-pb-brush');
      this.btnHand = document.getElementById('btn-pb-hand');
      this.btnRoller = document.getElementById('btn-pb-roller');
      this.btnNext = document.getElementById('btn-pb-next');
      this.coatLabel = document.getElementById('pb-coat-label');
      this.feltLabel = document.getElementById('pb-felt-label');

      this.audio = new PurrBrushAudio();
      this.tool = 'brush';
      this.coatIdx = 0;
      this.status = 'idle';
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;

      this.bliss = 0;
      this.purrTarget = 0;
      this.purrLevel = 0;
      this.slowBlink = 0;
      this.earTwitch = 0;
      this.idleEarTimer = 2.8;
      this.coatFade = 0;
      this.nextCoatPending = false;
      this.feltBalls = parseInt(localStorage.getItem('pb_felt') || '0', 10) || 0;
      this.feltRadius = 4;
      this.feltLayers = [];
      this.brushLint = 0;
      this.rollerLint = 0;

      this.furPatches = [];
      this.tufts = [];
      this.hearts = [];
      this.sparkles = [];
      this.ripples = [];
      this.motes = [];
      this.pointer = { down: false, inside: false, x: 260, y: 180, px: 260, py: 180, speed: 0, vx: 0 };

      this.photos = [];
      this._preloadPhotos();
      this._initMotes();
      this._initFur();
      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
    }

    _preloadPhotos() {
      this.photos = COATS.map((coat, idx) => {
        const entry = { img: new Image(), loaded: false, failed: false };
        entry.img.decoding = 'async';
        entry.img.onload = () => {
          entry.loaded = entry.img.naturalWidth > 0;
          if (idx === this.coatIdx) {
            this.renderMenuPreview();
            if (this.screenEl && this.screenEl.classList.contains('active')) this._render();
          }
        };
        entry.img.onerror = () => {
          entry.failed = true;
        };
        entry.img.src = coat.photo;
        return entry;
      });
    }

    _initMotes() {
      this.motes = [];
      for (let i = 0; i < 24; i++) {
        this.motes.push({
          x: Math.random() * VW,
          y: Math.random() * VH,
          r: 0.7 + Math.random() * 1.9,
          vx: 3 + Math.random() * 5,
          vy: -2.5 - Math.random() * 4.5,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.55
        });
      }
    }

    _inCatBody(x, y) {
      const coat = COATS[this.coatIdx];
      const photo = this.photos[this.coatIdx];
      if (photo && photo.loaded && !photo.failed) {
        return x >= FRAME.x + 8 && x <= FRAME.x + FRAME.w - 8 &&
               y >= FRAME.y + 8 && y <= FRAME.y + FRAME.h - 8;
      }
      // Fallback procedural cat body + head + tail hitbox
      const bx = (x - 280) / 162, by = (y - 186) / 96;
      const hx = (x - 148) / 76, hy = (y - 168) / 68;
      const tx = (x - 418) / 56, ty = (y - 230) / 52;
      void coat;
      return (bx * bx + by * by <= 1.0) || (hx * hx + hy * hy <= 1.0) || (tx * tx + ty * ty <= 1.0);
    }

    _makeStrands(seed, count) {
      const strands = [];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.sin(seed * (i + 1.7)) * 0.45);
        const len = 10 + ((Math.sin(seed * (i + 3.1)) + 1) * 0.5) * 11;
        const bend = Math.sin(seed * (i + 5.3)) * 7;
        const thick = 1.1 + ((Math.cos(seed * (i + 2.4)) + 1) * 0.5) * 1.1;
        strands.push({ ang, len, bend, thick, alt: i % 3 === 1, light: i % 4 === 0 });
      }
      return strands;
    }

    _initFur() {
      const coat = COATS[this.coatIdx];
      this.furPatches = [];
      const b = coat.furBox;
      const cols = 9;
      const rows = 6;
      const stepX = (b.x2 - b.x1) / (cols - 1);
      const stepY = (b.y2 - b.y1) / (rows - 1);
      let seed = (this.coatIdx + 1) * 17.3;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          seed += 1.37;
          const jitterX = (Math.random() - 0.5) * stepX * 0.48 + (r % 2 ? stepX * 0.2 : -stepX * 0.12);
          const jitterY = (Math.random() - 0.5) * stepY * 0.46;
          const x = Math.max(b.x1 - 8, Math.min(b.x2 + 8, b.x1 + c * stepX + jitterX));
          const y = Math.max(b.y1 - 8, Math.min(b.y2 + 6, b.y1 + r * stepY + jitterY));
          // Keep the tiny nose tip clear so the sleeping face stays adorable
          if (coat.noseSkip && Math.hypot(x - coat.noseSkip.x, y - coat.noseSkip.y) < coat.noseSkip.r) continue;
          // Avoid overlapping the felt tray in bottom-right
          if (x > TRAY.x - 4 && y > TRAY.y - 4) continue;

          this.furPatches.push({
            x, y,
            health: 1.0,
            wispAngle: (Math.random() - 0.5) * 0.9,
            size: 15 + Math.random() * 8,
            strands: this._makeStrands(seed, 7 + Math.floor(Math.random() * 4))
          });
        }
      }
      this.tufts = [];
      this.feltRadius = 4;
      this.feltLayers = [];
      this.brushLint = 0;
      this.rollerLint = 0;
    }

    _bindUI() {
      const setTool = (t) => {
        this.tool = t;
        this.audio.silenceAll();
        if (this.btnBrush) this.btnBrush.classList.toggle('active', t === 'brush');
        if (this.btnHand) this.btnHand.classList.toggle('active', t === 'hand');
        if (this.btnRoller) this.btnRoller.classList.toggle('active', t === 'roller');
      };
      if (this.btnBrush) this.btnBrush.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('brush'); });
      if (this.btnHand) this.btnHand.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('hand'); });
      if (this.btnRoller) this.btnRoller.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('roller'); });
      if (this.btnNext) this.btnNext.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.nextCoat(); });

      if (this.canvas) {
        const toVirtual = (e) => {
          const r = this.canvas.getBoundingClientRect();
          const s = Math.min(r.width / VW, r.height / VH);
          const ox = (r.width - VW * s) / 2;
          const oy = (r.height - VH * s) / 2;
          return { x: (e.clientX - r.left - ox) / Math.max(0.01, s), y: (e.clientY - r.top - oy) / Math.max(0.01, s) };
        };
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          const pt = toVirtual(e);
          this.pointer.down = true;
          this.pointer.inside = true;
          this.pointer.x = this.pointer.px = pt.x;
          this.pointer.y = this.pointer.py = pt.y;
          this.pointer.speed = 0; this.pointer.vx = 0;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        });
        this.canvas.addEventListener('pointerenter', () => {
          this.pointer.inside = true;
        });
        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          this.pointer.inside = true;
          this.pointer.vx = pt.x - this.pointer.x;
          const vy = pt.y - this.pointer.y;
          this.pointer.speed = Math.hypot(this.pointer.vx, vy);
          this.pointer.px = this.pointer.x;
          this.pointer.py = this.pointer.y;
          this.pointer.x = pt.x;
          this.pointer.y = pt.y;
          if (this.pointer.down) this._handleDrag();
        });
        const release = (e) => {
          this.pointer.down = false;
          this.pointer.speed = 0;
          if (e && e.type === 'pointerleave') this.pointer.inside = false;
          this.audio.setBrush(0);
        };
        this.canvas.addEventListener('pointerup', release);
        this.canvas.addEventListener('pointercancel', release);
        this.canvas.addEventListener('pointerleave', release);
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _handleDrag() {
      const { x, y, vx, speed } = this.pointer;
      if (speed < 0.8) return;
      const coat = COATS[this.coatIdx];

      if (this.tool === 'brush') {
        if (this._inCatBody(x, y)) {
          this.audio.setBrush(speed);
          const eff = vx > -1 ? 1.15 : 0.45;
          for (const p of this.furPatches) {
            if (p.health <= 0) continue;
            if (Math.hypot(x - p.x, y - p.y) < 38) {
              p.health = Math.max(0, p.health - Math.min(0.45, speed * 0.03 * eff));
              if (p.health <= 0) {
                this.audio.playPluck();
                this.brushLint = Math.min(1, this.brushLint + 0.09);
                const tx = 44 + Math.random() * 344;
                const ty = 296 + Math.random() * 44;
                this.tufts.push({
                  x: p.x, y: p.y,
                  tx, ty,
                  vx: 0.7 + Math.random() * 1.1,
                  vy: -1.4 - Math.random() * 0.9,
                  landed: false,
                  rot: Math.random() * Math.PI * 2,
                  r: 7.5 + Math.random() * 5.5,
                  strands: this._makeStrands(Math.random() * 40, 6),
                  collected: false
                });
              }
            }
          }
        } else {
          this.audio.setBrush(0);
        }
      } else if (this.tool === 'hand') {
        if (this._inCatBody(x, y)) {
          if (Math.abs(vx) > 0.5 && speed < 24) {
            const goodDir = vx > 0.4 ? 1.0 : 0.55;
            this.bliss = Math.min(1, this.bliss + 0.017 * goodDir);
            this.purrTarget = Math.min(0.42, 0.14 + this.bliss * 0.28);
            if (Math.random() < 0.08) {
              this.ripples.push({ x, y, r: 8, life: 1.0 });
            }
            if (this.bliss > 0.18 && Math.random() < 0.11) {
              this.hearts.push({
                x: coat.headPos.x + (Math.random() - 0.5) * 66,
                y: Math.max(44, coat.headPos.y - 36) + (Math.random() - 0.5) * 18,
                vy: -0.58 - Math.random() * 0.35,
                life: 1.0,
                size: 8 + Math.random() * 5.5,
                wobble: Math.random() * Math.PI * 2
              });
            }
            if (this.slowBlink <= 0 && Math.random() < 0.025) this.slowBlink = 1.0;
          }
          if (vx < -2.6 && this.earTwitch <= 0.15) {
            this.earTwitch = 1.0;
            this.audio.playEarTwitch();
          }
        }
      } else if (this.tool === 'roller') {
        let picked = false;
        for (const tf of this.tufts) {
          if (tf.collected) continue;
          if (Math.hypot(x - tf.x, y - tf.y) < 40) {
            tf.collected = true;
            picked = true;
            this.rollerLint = Math.min(1, this.rollerLint + 0.08);
            this.feltRadius = Math.min(28, this.feltRadius + 0.62);
            this.feltLayers.push({
              ang: Math.random() * Math.PI * 2,
              dist: Math.random() * Math.max(3, this.feltRadius - 4),
              r: 4 + Math.random() * 5,
              alt: Math.random() < 0.42
            });
            if (this.feltLayers.length > 48) this.feltLayers.shift();
            this.sparkles.push({ x: tf.x, y: tf.y, life: 1.0 });
          }
        }
        if (picked) {
          this.audio.playTapePeel();
          this._checkAllCleared();
        }
      }
    }

    _checkAllCleared() {
      const remPatches = this.furPatches.some((p) => p.health > 0);
      const remTufts = this.tufts.some((t) => !t.collected);
      if (!remPatches && !remTufts && !this.nextCoatPending) {
        this.nextCoatPending = true;
        this.feltBalls++;
        localStorage.setItem('pb_felt', String(this.feltBalls));
        if (window.updateMenuStats) window.updateMenuStats();
        this.audio.playCoatSwap();
        this._updateHUD();
        setTimeout(() => {
          this.coatFade = 1.0;
          this.coatIdx = (this.coatIdx + 1) % COATS.length;
          this._initFur();
          this.bliss = 0.2;
          this.nextCoatPending = false;
          this._updateHUD();
          this.renderMenuPreview();
        }, 900);
      }
    }

    nextCoat() {
      this.coatFade = 1.0;
      this.coatIdx = (this.coatIdx + 1) % COATS.length;
      this.nextCoatPending = false;
      this._initFur();
      this.bliss = 0;
      this.audio.playCoatSwap();
      this._updateHUD();
      this.renderMenuPreview();
    }

    startGame() { this.nextCoat(); }

    _updateHUD() {
      if (this.coatLabel) this.coatLabel.textContent = COATS[this.coatIdx].name;
      if (this.feltLabel) this.feltLabel.textContent = String(this.feltBalls).padStart(2, '0');
    }

    _resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const r = this.canvas.parentElement.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = r.width; this.ch = r.height;
    }

    onActivate() { this._resize(); this._startLoop(); }
    onDeactivate() {
      this.audio.silenceAll();
      this.pointer.down = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        this.purrTarget = Math.max(0, this.purrTarget - dt * 0.22);
        this.bliss = Math.max(0, this.bliss - dt * 0.045);
        this.purrLevel += (this.purrTarget - this.purrLevel) * Math.min(1, dt * 4);
        this.brushLint = Math.max(0, this.brushLint - dt * 0.08);
        this.audio.setPurr(this.purrLevel);
        if (!this.pointer.down || this.tool !== 'brush') this.audio.setBrush(0);

        if (this.slowBlink > 0) this.slowBlink = Math.max(0, this.slowBlink - dt * 1.1);
        if (this.earTwitch > 0) this.earTwitch = Math.max(0, this.earTwitch - dt * 2.1);
        if (this.coatFade > 0) this.coatFade = Math.max(0, this.coatFade - dt * 1.8);

        this.idleEarTimer -= dt;
        if (this.idleEarTimer <= 0) {
          this.idleEarTimer = 4.2 + Math.random() * 5.2;
          if (this.earTwitch <= 0) this.earTwitch = 0.65;
        }

        // Gentle drifting dust motes
        for (const m of this.motes) {
          m.x += (m.vx + Math.sin(this.time * 0.7 + m.phase) * 2.2) * dt;
          m.y += m.vy * dt;
          if (m.y < -8) { m.y = VH + 6; m.x = Math.random() * VW; }
          if (m.x > VW + 8) m.x = -6;
        }

        for (const tf of this.tufts) {
          if (tf.collected || tf.landed) continue;
          tf.x += (tf.tx - tf.x) * Math.min(1, dt * 3.2) + Math.sin(this.time * 5.2 + tf.rot) * 0.38;
          tf.y += tf.vy;
          tf.vy += dt * 4.2;
          tf.rot += dt * 1.5;
          if (tf.y >= tf.ty && tf.vy > 0) { tf.y = tf.ty; tf.landed = true; }
        }

        this.hearts = this.hearts.filter((h) => {
          h.y += h.vy; h.x += Math.sin(this.time * 4 + h.wobble) * 0.28; h.life -= dt * 0.52; return h.life > 0;
        });
        this.ripples = this.ripples.filter((rp) => {
          rp.r += dt * 44; rp.life -= dt * 1.35; return rp.life > 0;
        });
        this.sparkles = this.sparkles.filter((s) => { s.life -= dt * 2.2; return s.life > 0; });

        this._render();
        if (this.screenEl && this.screenEl.classList.contains('active')) this.rafId = requestAnimationFrame(loop);
        else this.rafId = null;
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const cw = this.cw || VW, ch = this.ch || VH;
      const coat = COATS[this.coatIdx];
      ctx.fillStyle = coat.blanketB;
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, coat, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      const coat = COATS[this.coatIdx];
      ctx.fillStyle = coat.blanketB;
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, coat, false);
      ctx.restore();
    }

    _drawWispCluster(ctx, x, y, size, rot, coat, strands, alpha, shadowOnly) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;

      if (shadowOnly) {
        ctx.fillStyle = coat.furShadow;
        ctx.beginPath();
        ctx.ellipse(2, 3, size * 0.92, size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // Soft undercoat puff
      const ug = ctx.createRadialGradient(-2, -2, 1, 0, 0, size * 0.95);
      ug.addColorStop(0, coat.furLight);
      ug.addColorStop(0.55, coat.furColor);
      ug.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = ug;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.95, size * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      // Individual curved wispy fur strands
      ctx.lineCap = 'round';
      for (let i = 0; i < strands.length; i++) {
        const st = strands[i];
        const ex = Math.cos(st.ang) * st.len;
        const ey = Math.sin(st.ang) * st.len * 0.68;
        const cx = ex * 0.5 - Math.sin(st.ang) * st.bend * 0.45;
        const cy = ey * 0.5 + Math.cos(st.ang) * st.bend * 0.35;
        ctx.strokeStyle = st.light ? coat.furLight : (st.alt ? coat.furAlt : coat.furColor);
        ctx.lineWidth = st.thick;
        ctx.beginPath();
        ctx.moveTo(-ex * 0.25, -ey * 0.25);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPhotoInFrame(ctx, coat, photo, breath) {
      const fx = FRAME.x, fy = FRAME.y, fw = FRAME.w, fh = FRAME.h;
      const img = photo.img;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const scaleCover = Math.max(fw / iw, fh / ih);
      const breatheZoom = 1.0 + (breath * 0.013 + 0.015) + this.bliss * 0.012;
      const drawW = iw * scaleCover * breatheZoom;
      const drawH = ih * scaleCover * breatheZoom;

      const fxNorm = (coat.bodyCenter.x - fx) / fw;
      const cx = fx + fw * fxNorm;
      const cy = fy + fh * 0.5;
      const dx = Math.min(fx, Math.max(fx + fw - drawW, cx - drawW * fxNorm));
      const dyBase = fy + (fh - drawH) * coat.cropBiasY;
      const dy = Math.min(fy, Math.max(fy + fh - drawH, dyBase - breath * 1.4));
      void cy;

      ctx.drawImage(img, dx, dy, drawW, drawH);

      // Gentle warm color grade + bliss glow
      const warmG = ctx.createRadialGradient(
        coat.headPos.x, coat.headPos.y, 18,
        coat.headPos.x, coat.headPos.y, 260
      );
      warmG.addColorStop(0, `rgba(255, 226, 178, ${0.08 + this.bliss * 0.14})`);
      warmG.addColorStop(1, 'rgba(20, 14, 10, 0.24)');
      ctx.fillStyle = warmG;
      ctx.fillRect(fx, fy, fw, fh);
    }

    _drawProceduralCatFallback(ctx, coat, breath) {
      // Soft contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath(); ctx.ellipse(274, 240, 186, 52, 0, 0, Math.PI * 2); ctx.fill();

      // Big fluffy curled swaying tail
      const tailSway = Math.sin(this.time * 1.1) * 8;
      ctx.save();
      ctx.strokeStyle = coat.bodyBot; ctx.lineWidth = 38; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(404, 200);
      ctx.bezierCurveTo(466, 210, 458, 266, 360 + tailSway, 258);
      ctx.stroke();
      ctx.strokeStyle = coat.bodyTop; ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(404, 198);
      ctx.bezierCurveTo(462, 208, 452, 262, 360 + tailSway, 254);
      ctx.stroke();
      ctx.restore();

      // Breathing curled body
      const bScaleY = 1 + breath * 0.032;
      const bScaleX = 1 - breath * 0.012;
      ctx.save();
      ctx.translate(284, 182);
      ctx.scale(bScaleX, bScaleY);
      const bodyG = ctx.createRadialGradient(-30, -38, 18, 0, 0, 174);
      bodyG.addColorStop(0, coat.bodyTop);
      bodyG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = bodyG;
      ctx.beginPath(); ctx.ellipse(0, 0, 156, 84, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = coat.belly; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.ellipse(-36, 46, 84, 32, -0.05, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      if (coat.stripe && !coat.patch) {
        ctx.strokeStyle = coat.stripe; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.globalAlpha = 0.42;
        [-64, -22, 20, 62, 102].forEach((sx) => {
          ctx.beginPath(); ctx.moveTo(sx, -74); ctx.quadraticCurveTo(sx + 10, -32, sx - 4, -4); ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
      if (coat.patch) {
        coat.patch.forEach((pt) => {
          ctx.fillStyle = pt.c;
          ctx.beginPath(); ctx.ellipse(pt.dx, pt.dy, pt.rx, pt.ry, 0.2, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.restore();

      // Plush tucked paws
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(174, 238, 25, 14, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(226, 248, 21, 13, 0.12, 0, Math.PI * 2); ctx.fill();

      // Sleeping head + ears
      ctx.save();
      ctx.translate(152, 168 + breath * 1.8);
      const earLift = this.earTwitch * 0.28 + (this.bliss * -0.12);
      ctx.save(); ctx.translate(-44, -38); ctx.rotate(-0.28 - earLift);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(0, -34); ctx.lineTo(22, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-11, 14); ctx.lineTo(0, -21); ctx.lineTo(12, 11); ctx.closePath(); ctx.fill();
      ctx.restore();

      ctx.save(); ctx.translate(22, -42); ctx.rotate(0.24 + earLift * 0.8);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(2, -34); ctx.lineTo(22, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(2, -21); ctx.lineTo(12, 10); ctx.closePath(); ctx.fill();
      ctx.restore();

      const hG = ctx.createRadialGradient(-14, -22, 8, 0, 0, 80);
      hG.addColorStop(0, coat.bodyTop); hG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = hG;
      ctx.beginPath(); ctx.ellipse(0, 0, 70, 58, 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(-26, 20, 31, 21, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = '#1b1a19'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      const blinkCurve = this.slowBlink > 0 || this.bliss > 0.35 ? 4 : 8;
      ctx.beginPath(); ctx.moveTo(-48, -4); ctx.quadraticCurveTo(-32, blinkCurve, -16, -2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(14, blinkCurve, 28, -4); ctx.stroke();
      ctx.fillStyle = coat.nose;
      ctx.beginPath(); ctx.arc(-28, 12, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,25,22,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-28, 18); ctx.quadraticCurveTo(-36, 26, -40, 22); ctx.moveTo(-28, 18); ctx.quadraticCurveTo(-20, 26, -16, 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
      [[-48, 16, -84, 8], [-48, 22, -86, 24], [6, 16, 36, 10], [6, 22, 40, 26]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.restore();
    }

    _drawFeltTray(ctx, coat, live) {
      const tx = TRAY.x, ty = TRAY.y, tw = TRAY.w, th = TRAY.h, tr = TRAY.r;
      ctx.save();
      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.roundRect(tx + 4, ty + 6, tw, th, tr); ctx.fill();

      // Walnut wooden rim with bevel gradient
      const wg = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      wg.addColorStop(0, '#8d623e');
      wg.addColorStop(0.45, '#664327');
      wg.addColorStop(1, '#3d2514');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, tr); ctx.fill();

      // Subtle wood grain lines
      ctx.save();
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, tr); ctx.clip();
      ctx.strokeStyle = 'rgba(255,220,180,0.08)'; ctx.lineWidth = 1;
      for (let gy = ty + 6; gy < ty + th; gy += 7) {
        ctx.beginPath();
        ctx.moveTo(tx, gy);
        ctx.bezierCurveTo(tx + 24, gy - 2, tx + 58, gy + 2, tx + tw, gy - 1);
        ctx.stroke();
      }
      ctx.restore();

      // Corner brass studs
      ctx.fillStyle = '#e0be72';
      [[tx + 6, ty + 6], [tx + tw - 6, ty + 6], [tx + 6, ty + th - 6], [tx + tw - 6, ty + th - 6]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, Math.PI * 2); ctx.fill();
      });

      // Recessed inner felt bed
      const ix = tx + 9, iy = ty + 9, iw = tw - 18, ih = th - 18;
      const fg = ctx.createRadialGradient(ix + iw * 0.45, iy + ih * 0.4, 4, ix + iw * 0.5, iy + ih * 0.5, iw * 0.72);
      fg.addColorStop(0, '#4f3a2c');
      fg.addColorStop(1, '#2b1e16');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 8); ctx.fill();

      // Stitched cream saddle-stitch outline
      ctx.strokeStyle = 'rgba(244, 224, 192, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3.5]);
      ctx.beginPath(); ctx.roundRect(ix + 3, iy + 3, iw - 6, ih - 6, 6); ctx.stroke();
      ctx.setLineDash([]);

      // Growing layered fur ball
      const cx = ix + iw / 2, cy = iy + ih / 2;
      const fr = live ? this.feltRadius : 18;
      if (fr > 4 || !live) {
        // Ball contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        ctx.beginPath(); ctx.ellipse(cx + 1.5, cy + 3.5, fr * 0.96, fr * 0.88, 0, 0, Math.PI * 2); ctx.fill();

        const bg = ctx.createRadialGradient(cx - fr * 0.3, cy - fr * 0.32, 1.5, cx, cy, fr * 1.05);
        bg.addColorStop(0, coat.furLight);
        bg.addColorStop(0.55, coat.furColor);
        bg.addColorStop(1, coat.furAlt);
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(cx, cy, fr, 0, Math.PI * 2); ctx.fill();

        // Swirling felted fiber strands
        const layerCount = live ? this.feltLayers.length : 14;
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < layerCount; i++) {
          const fl = live ? this.feltLayers[i] : {
            ang: (i / 14) * Math.PI * 2,
            dist: (i % 4) * 3.8,
            r: 5 + (i % 3) * 2.2,
            alt: i % 3 === 0
          };
          const lx = cx + Math.cos(fl.ang) * fl.dist * 0.72;
          const ly = cy + Math.sin(fl.ang) * fl.dist * 0.72;
          ctx.strokeStyle = fl.alt ? coat.furAlt : coat.furLight;
          ctx.globalAlpha = fl.alt ? 0.52 : 0.65;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(lx, ly, fl.r, fl.ang, fl.ang + Math.PI * 1.15);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawEarTwitchBadge(ctx, coat) {
      if (this.earTwitch <= 0.02) return;
      const ex = coat.earPos.x;
      const ey = Math.max(46, coat.earPos.y);
      const wiggle = Math.sin(this.time * 42) * 0.24 * this.earTwitch;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.globalAlpha = Math.min(1, this.earTwitch * 1.6);

      // Soft warm badge pill
      ctx.rotate(wiggle);
      ctx.fillStyle = 'rgba(255, 245, 226, 0.92)';
      ctx.strokeStyle = 'rgba(130, 88, 52, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-24, -14, 48, 22, 11); ctx.fill(); ctx.stroke();

      // Tiny animated ear icon + wiggle waves
      ctx.fillStyle = coat.furAlt;
      ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-10, -8); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(10, -8); ctx.lineTo(14, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TWITCH', 0, 2);

      // Comic wiggle arcs on sides
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-28, -3, 7, Math.PI * 0.72, Math.PI * 1.28); ctx.stroke();
      ctx.beginPath(); ctx.arc(28, -3, 7, -Math.PI * 0.28, Math.PI * 0.28); ctx.stroke();
      ctx.restore();
    }

    _drawToolCursor(ctx, coat) {
      const active = this.pointer.down || this.pointer.inside;
      if (!active) return;

      const pressed = this.pointer.down;
      const tilt = Math.max(-0.34, Math.min(0.34, this.pointer.vx * 0.025));

      ctx.save();
      ctx.translate(this.pointer.x, this.pointer.y);
      ctx.globalAlpha = pressed ? 1 : 0.72;
      ctx.rotate(tilt);
      if (pressed) ctx.scale(0.95, 0.95);

      if (this.tool === 'brush') {
        // Wooden slicker brush with bristles
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(4, 15, 28, 8, 0, 0, Math.PI * 2); ctx.fill();

        // Contoured walnut handle (extending upper-right)
        ctx.save();
        ctx.rotate(-0.42);
        const hg = ctx.createLinearGradient(12, -16, 48, 0);
        hg.addColorStop(0, '#c8925a');
        hg.addColorStop(0.5, '#8c5a32');
        hg.addColorStop(1, '#5d371a');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.roundRect(12, -9, 38, 12, 6); ctx.fill();
        // Brass ferrule collar + rivet
        ctx.fillStyle = '#e2c27a';
        ctx.fillRect(10, -9.5, 6, 13);
        ctx.fillStyle = '#735325';
        ctx.beginPath(); ctx.arc(13, -3, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Brush head wood backing
        const bg = ctx.createLinearGradient(-26, -15, 26, 2);
        bg.addColorStop(0, '#d09b64');
        bg.addColorStop(0.55, '#9b683b');
        bg.addColorStop(1, '#684020');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.roundRect(-27, -15, 54, 16, 6); ctx.fill();

        // Dark rubber cushion pad
        ctx.fillStyle = '#2c2725';
        ctx.beginPath(); ctx.roundRect(-24, -1, 48, 5.5, 2.5); ctx.fill();

        // Rows of fine silver slicker bristles
        ctx.strokeStyle = '#e4e7ec';
        ctx.lineWidth = 1.15;
        ctx.lineCap = 'round';
        for (let bx = -21; bx <= 21; bx += 3.5) {
          ctx.beginPath();
          ctx.moveTo(bx, 3.5);
          ctx.lineTo(bx + (pressed ? -2 : 0.5), 13.5);
          ctx.stroke();
        }
        // Loose fur wisps caught on the brush bristles
        if (this.brushLint > 0.08) {
          ctx.fillStyle = coat.furColor;
          ctx.globalAlpha = Math.min(0.85, this.brushLint) * (pressed ? 1 : 0.7);
          ctx.beginPath(); ctx.ellipse(0, 10, 18 * Math.min(1, this.brushLint + 0.3), 4.5, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (this.tool === 'hand') {
        // Warm soft petting glow underneath
        if (pressed) {
          const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, 34);
          glow.addColorStop(0, 'rgba(255, 214, 178, 0.35)');
          glow.addColorStop(1, 'rgba(255, 214, 178, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(0, 2, 34, 0, Math.PI * 2); ctx.fill();
        }

        // Contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(2, 11, 22, 11, -0.05, 0, Math.PI * 2); ctx.fill();

        // Articulated soft hand silhouette
        const sg = ctx.createLinearGradient(-18, -14, 18, 12);
        sg.addColorStop(0, '#fde0c8');
        sg.addColorStop(0.6, '#f2c19e');
        sg.addColorStop(1, '#dc9f7a');
        ctx.fillStyle = sg;
        ctx.strokeStyle = 'rgba(130, 82, 56, 0.45)';
        ctx.lineWidth = 1.2;

        // Fingers
        [[-15, -6, 11, 4.5, -0.25], [-10, -10, 13, 4.6, -0.14], [-3, -12, 13.5, 4.6, -0.02], [4, -10, 11.5, 4.2, 0.14]].forEach(([fx, fy, fl, fw, rot]) => {
          ctx.save(); ctx.translate(fx, fy); ctx.rotate(rot);
          ctx.beginPath(); ctx.roundRect(-fw, -fl * 0.5, fw * 2, fl, fw); ctx.fill(); ctx.stroke();
          // Subtle nail highlight
          ctx.fillStyle = 'rgba(255,244,236,0.55)';
          ctx.beginPath(); ctx.ellipse(0, -fl * 0.32, fw * 0.55, 1.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = sg;
          ctx.restore();
        });

        // Palm + thumb
        ctx.beginPath(); ctx.ellipse(1, 3, 18, 11.5, -0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.translate(16, 4); ctx.rotate(0.55);
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else {
        // Sticky lint roller with chrome yoke & tape sheen
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(3, 15, 29, 8.5, 0, 0, Math.PI * 2); ctx.fill();

        // Handle + chrome wire axle
        ctx.save();
        ctx.rotate(0.28);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(-34, 0); ctx.lineTo(-34, 18); ctx.lineTo(-20, 26); ctx.stroke();
        const rh = ctx.createLinearGradient(-12, 22, 20, 32);
        rh.addColorStop(0, '#38bdf8'); rh.addColorStop(1, '#0284c7');
        ctx.fillStyle = rh;
        ctx.beginPath(); ctx.roundRect(-24, 21, 34, 11, 5.5); ctx.fill();
        ctx.restore();

        // Cylindrical adhesive tape roll
        const rg = ctx.createLinearGradient(0, -11, 0, 11);
        rg.addColorStop(0, '#f8fafc');
        rg.addColorStop(0.28, '#ffffff');
        rg.addColorStop(0.7, '#dbeafe');
        rg.addColorStop(1, '#93c5fd');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.roundRect(-26, -10, 52, 20, 6); ctx.fill();

        // Diagonal glossy tape sheen & tear line
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'; ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(2, 10); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(-20, -6.5, 40, 3.2);

        // End caps
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-27, -9.5, 3, 19);
        ctx.fillRect(24, -9.5, 3, 19);

        // Tiny lint flecks stuck to roll
        if (this.rollerLint > 0.05) {
          ctx.fillStyle = coat.furColor;
          const cnt = Math.min(10, Math.floor(this.rollerLint * 14));
          for (let i = 0; i < cnt; i++) {
            const lx = -18 + ((i * 17) % 36);
            const ly = -5 + ((i * 9) % 11);
            ctx.beginPath(); ctx.ellipse(lx, ly, 2.8, 1.4, i * 0.6, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    _drawScene(ctx, coat, live) {
      const breath = Math.sin(this.time * 1.45);
      const photo = this.photos[this.coatIdx];
      const hasPhoto = Boolean(photo && photo.loaded && !photo.failed);

      // 1. Cozy quilted blanket/room backdrop
      const bg = ctx.createRadialGradient(260, 150, 40, 260, 185, 360);
      bg.addColorStop(0, coat.blanketA);
      bg.addColorStop(1, coat.blanketB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle diamond quilt weave lines
      ctx.strokeStyle = 'rgba(255,255,255,0.038)';
      ctx.lineWidth = 1.6;
      for (let x = -40; x < VW + 40; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 24, VH); ctx.stroke();
      }
      for (let y = 0; y < VH; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y + 10); ctx.stroke();
      }

      // Outer stitched blanket border
      ctx.strokeStyle = coat.blanketTrim;
      ctx.globalAlpha = 0.52;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.8;
      ctx.strokeRect(8, 8, VW - 16, VH - 16);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // 2. Framed portrait card shadow + cream mat border
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.roundRect(FRAME.x + 2, FRAME.y + 5, FRAME.w, FRAME.h, FRAME.r + 2); ctx.fill();

      ctx.fillStyle = coat.matColor;
      ctx.beginPath(); ctx.roundRect(FRAME.x - 4, FRAME.y - 4, FRAME.w + 8, FRAME.h + 8, FRAME.r + 3); ctx.fill();

      // 3. Clipped cat photo (or procedural plush fallback) + atmospheric lighting
      ctx.save();
      ctx.beginPath(); ctx.roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, FRAME.r); ctx.clip();

      if (hasPhoto) {
        this._drawPhotoInFrame(ctx, coat, photo, breath);
      } else {
        // Warm cozy inner backdrop for procedural fallback
        const ibg = ctx.createRadialGradient(260, 160, 40, 260, 180, 310);
        ibg.addColorStop(0, coat.blanketA); ibg.addColorStop(1, coat.blanketB);
        ctx.fillStyle = ibg;
        ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
        this._drawProceduralCatFallback(ctx, coat, breath);
      }

      // Warm diagonal sunbeam shafts across the sleeping cat
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const shaftShift = Math.sin(this.time * 0.35) * 14;
      const sg1 = ctx.createLinearGradient(70 + shaftShift, 0, 260 + shaftShift, FRAME.h);
      sg1.addColorStop(0, coat.sunTint);
      sg1.addColorStop(0.65, 'rgba(255, 224, 158, 0.04)');
      sg1.addColorStop(1, 'rgba(255, 224, 158, 0)');
      ctx.fillStyle = sg1;
      ctx.beginPath();
      ctx.moveTo(76 + shaftShift, 0);
      ctx.lineTo(192 + shaftShift, 0);
      ctx.lineTo(356 + shaftShift, FRAME.h + 20);
      ctx.lineTo(208 + shaftShift, FRAME.h + 20);
      ctx.closePath();
      ctx.fill();

      const sg2 = ctx.createLinearGradient(290 - shaftShift * 0.6, 0, 440, FRAME.h);
      sg2.addColorStop(0, 'rgba(255, 232, 182, 0.09)');
      sg2.addColorStop(1, 'rgba(255, 232, 182, 0)');
      ctx.fillStyle = sg2;
      ctx.beginPath();
      ctx.moveTo(298 - shaftShift * 0.6, 0);
      ctx.lineTo(368 - shaftShift * 0.6, 0);
      ctx.lineTo(510, FRAME.h + 20);
      ctx.lineTo(418, FRAME.h + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Warm inner vignette around photo edges
      const vig = ctx.createRadialGradient(
        FRAME.x + FRAME.w * 0.5, FRAME.y + FRAME.h * 0.48, FRAME.h * 0.34,
        FRAME.x + FRAME.w * 0.5, FRAME.y + FRAME.h * 0.5, FRAME.w * 0.64
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(22, 14, 10, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);

      // 4. Purr ripple rings (during hand petting)
      if (live) {
        this.ripples.forEach((rp) => {
          ctx.save();
          ctx.strokeStyle = `rgba(255, 224, 178, ${rp.life * 0.45})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        });
      }

      // 5. FULL, RICH multi-strand wispy loose fur clumps over the cat
      if (live) {
        this.furPatches.forEach((p) => {
          if (p.health <= 0) return;
          const a = 0.32 + p.health * 0.64;
          const yBob = p.y + breath * 1.1;
          this._drawWispCluster(ctx, p.x, yBob, p.size, p.wispAngle, coat, p.strands, a * 0.65, true);
          this._drawWispCluster(ctx, p.x, yBob, p.size, p.wispAngle, coat, p.strands, a, false);
        });
      } else {
        // Gentle sunlit sample wisps on the menu preview so the photo still shines!
        const previewPts = [
          [116, 118, 0.3], [332, 110, -0.25], [220, 214, 0.15]
        ];
        previewPts.forEach(([px, py, rot], idx) => {
          const st = this._makeStrands(idx * 5 + 3, 6);
          this._drawWispCluster(ctx, px, py, 14, rot, coat, st, 0.36, true);
          this._drawWispCluster(ctx, px, py, 14, rot, coat, st, 0.68, false);
        });
      }

      // Subtle inner brass hairline around photo
      ctx.strokeStyle = 'rgba(255, 236, 200, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(FRAME.x + 1, FRAME.y + 1, FRAME.w - 2, FRAME.h - 2, FRAME.r - 1); ctx.stroke();

      ctx.restore(); // end photo clip

      // 6. Cozy tuft-catching blanket tray label strip (bottom-left below frame)
      if (live) {
        ctx.fillStyle = 'rgba(255, 240, 214, 0.38)';
        ctx.font = '700 9px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(hasPhoto ? `${coat.name} · ${coat.credit}` : `${coat.name} · COAT`, 24, 342);
      }

      // 7. Fallen wispy fur tufts settling on the blanket ledge
      this.tufts.forEach((tf) => {
        if (tf.collected) return;
        this._drawWispCluster(ctx, tf.x, tf.y, tf.r * 1.15, tf.rot, coat, tf.strands, 0.5, true);
        this._drawWispCluster(ctx, tf.x, tf.y, tf.r * 1.15, tf.rot, coat, tf.strands, 0.94, false);
      });

      // 8. Stitched wooden felt tray (bottom-right)
      this._drawFeltTray(ctx, coat, live);

      // 9. Floating sunlit dust motes (gentle atmospheric depth)
      ctx.save();
      this.motes.forEach((m) => {
        const pulse = 0.55 + Math.sin(this.time * 2.1 + m.phase) * 0.45;
        ctx.globalAlpha = m.alpha * pulse * (live ? 1 : 0.7);
        ctx.fillStyle = coat.moteColor;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();

      // 10. Floating bliss hearts
      this.hearts.forEach((h) => {
        ctx.save(); ctx.translate(h.x, h.y); ctx.globalAlpha = h.life;
        ctx.fillStyle = '#f472b6';
        ctx.shadowColor = 'rgba(244, 114, 182, 0.45)';
        ctx.shadowBlur = 8;
        const s = h.size;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.5, -s * 1.1, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 0.5, -s * 1.1, s, -s * 0.3, 0, s * 0.35);
        ctx.fill();
        ctx.restore();
      });

      // 11. Ear-twitch wiggle badge
      if (live) this._drawEarTwitchBadge(ctx, coat);

      // 12. Roller pickup sparkles
      this.sparkles.forEach((sp) => {
        ctx.save(); ctx.translate(sp.x, sp.y); ctx.globalAlpha = sp.life;
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
        const r = (1 - sp.life) * 15 + 4;
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
        ctx.restore();
      });

      // 13. Minimal zen HUD overlay + interactive tool cursor
      if (live) {
        const remF = this.furPatches.filter((p) => p.health > 0).length;
        const remT = this.tufts.filter((t) => !t.collected).length;
        ctx.fillStyle = 'rgba(17,19,21,0.68)';
        ctx.beginPath(); ctx.roundRect(28, 26, 178, 25, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(255,244,224,0.22)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#f5efe6';
        ctx.font = '700 10.5px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`FUR ${String(remF).padStart(2, '0')} · TUFTS ${String(remT).padStart(2, '0')}`, 38, 38.5);

        // Bliss indicator lamps
        ctx.fillStyle = 'rgba(17,19,21,0.58)';
        ctx.beginPath(); ctx.roundRect(VW - 102, 26, 74, 25, 12.5); ctx.fill();
        for (let i = 0; i < 4; i++) {
          const lit = this.bliss > i * 0.24;
          ctx.fillStyle = lit ? '#F5B700' : 'rgba(255,255,255,0.2)';
          ctx.beginPath(); ctx.arc(VW - 89 + i * 16, 38.5, 4.3, 0, Math.PI * 2); ctx.fill();
        }

        if (this.coatFade > 0) {
          ctx.fillStyle = `rgba(24,20,18,${this.coatFade * 0.52})`;
          ctx.fillRect(0, 0, VW, VH);
        }

        this._drawToolCursor(ctx, coat);
      }
    }
  }

  window.PurrBrushGame = PurrBrushGame;
})();
