/* ==========================================================================
   Agriculture — Tactile Botanical Farming Game (Self-Contained Module)
   - Uses window.AgriArt (20 progressive crops, sunlit farm environment, soil)
   - Uses window.SuiteCurrency (coins, golden_can, auto_water, fertilizer)
   - Auto-rotating field: Landscape 560x340 (6x3) <-> Portrait 360x540 (3x6)
     with lossless canonical plot indexing (0..17)
   - Drag controls: PLANT | WATER | HARVEST
   - LocalStorage persistence: agri_state_v1 (level/xp/plots), agri_log_v1
   - Respects window.SoundFX.muted & unlock(); no AudioContext before gesture
   ========================================================================== */
(function () {
  const LAND_VW = 560;
  const LAND_VH = 340;
  const PORT_VW = 360;
  const PORT_VH = 540;
  const PLOT_COUNT = 18;
  const STATE_KEY = 'agri_state_v1';
  const LOG_KEY = 'agri_log_v1';
  const MAX_LEVEL = 20;

  // Fallback crop metadata if AgriArt hasn't loaded yet
  const FALLBACK_CROPS = [
    { id: 'carrots', name: 'Carrots', unlockLevel: 1, growTime: 6, value: 4, xp: 8 },
    { id: 'radish', name: 'Radish', unlockLevel: 1, growTime: 5, value: 4, xp: 7 },
    { id: 'bok_choy', name: 'Bok Choy', unlockLevel: 2, growTime: 7, value: 5, xp: 10 },
    { id: 'potatoes', name: 'Potatoes', unlockLevel: 2, growTime: 8, value: 6, xp: 11 },
    { id: 'onions', name: 'Onions', unlockLevel: 3, growTime: 9, value: 7, xp: 12 },
    { id: 'tomatoes', name: 'Tomatoes', unlockLevel: 4, growTime: 11, value: 9, xp: 15 },
    { id: 'beetroots', name: 'Beetroots', unlockLevel: 5, growTime: 10, value: 8, xp: 14 },
    { id: 'morning_glory', name: 'Morning Glory', unlockLevel: 6, growTime: 12, value: 11, xp: 17 },
    { id: 'strawberries', name: 'Strawberries', unlockLevel: 7, growTime: 13, value: 12, xp: 19 },
    { id: 'wheat', name: 'Wheat', unlockLevel: 8, growTime: 12, value: 10, xp: 18 },
    { id: 'rice', name: 'Rice', unlockLevel: 9, growTime: 14, value: 13, xp: 20 },
    { id: 'broccoli', name: 'Broccoli', unlockLevel: 10, growTime: 14, value: 14, xp: 22 },
    { id: 'sweet_potatoes', name: 'Sweet Potatoes', unlockLevel: 11, growTime: 15, value: 15, xp: 23 },
    { id: 'corn', name: 'Corn', unlockLevel: 12, growTime: 16, value: 17, xp: 25 },
    { id: 'blueberries', name: 'Blueberries', unlockLevel: 13, growTime: 17, value: 18, xp: 27 },
    { id: 'chillies', name: 'Chillies', unlockLevel: 14, growTime: 16, value: 19, xp: 28 },
    { id: 'pumpkins', name: 'Pumpkins', unlockLevel: 16, growTime: 20, value: 24, xp: 34 },
    { id: 'melons', name: 'Melons', unlockLevel: 17, growTime: 21, value: 26, xp: 36 },
    { id: 'watermelons', name: 'Watermelons', unlockLevel: 18, growTime: 23, value: 30, xp: 40 },
    { id: 'golden_wheat', name: 'Golden Wheat', unlockLevel: 20, growTime: 25, value: 65, xp: 55 }
  ];

  function xpForLevel(lv) {
    return Math.floor(24 + (lv - 1) * 20 + Math.pow(Math.max(0, lv - 1), 1.32) * 5);
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function makeNoiseBuffer(ctx, seconds = 0.6) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function formatRelTime(ts) {
    if (!ts) return '—';
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 10) return 'just now';
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  class AgriAudio {
    constructor() {
      this.noiseBuf = null;
      this.lastPlantAt = 0;
      this.lastWaterAt = 0;
      this.lastHarvestAt = 0;
    }

    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      if (window.SoundFX && window.SoundFX.ensureContext) {
        return window.SoundFX.ensureContext();
      }
      return null;
    }

    _noise(ctx) {
      if (!this.noiseBuf || this.noiseBuf.sampleRate !== ctx.sampleRate) {
        this.noiseBuf = makeNoiseBuffer(ctx, 0.5);
      }
      return this.noiseBuf;
    }

    playPlant() {
      const nowMs = performance.now();
      if (nowMs - this.lastPlantAt < 65) return;
      this.lastPlantAt = nowMs;
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Soft soil pat thump
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145 + Math.random() * 35, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.085);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);

      // Tiny gritty dirt rustle
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100 + Math.random() * 500;
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.055, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.075);
    }

    playWater(isGolden) {
      const nowMs = performance.now();
      if (nowMs - this.lastWaterAt < 90) return;
      this.lastWaterAt = nowMs;
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Filtered mist / pour
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isGolden ? 2600 : 2000, now);
      bp.frequency.exponentialRampToValueAtTime(isGolden ? 1400 : 1100, now + 0.13);
      bp.Q.value = 2.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.075, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.16);

      // Gentle droplet plink
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = isGolden ? 760 : 540;
      osc.frequency.setValueAtTime(base + Math.random() * 180, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.09);
      g.gain.setValueAtTime(0.038, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 0.015);
      osc.stop(now + 0.11);
    }

    playHarvest(isGolden) {
      const nowMs = performance.now();
      if (nowMs - this.lastHarvestAt < 55) return;
      this.lastHarvestAt = nowMs;
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;

      const notes = isGolden ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = isGolden ? 'triangle' : 'sine';
        const t = now + idx * (isGolden ? 0.045 : 0.04);
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(isGolden ? 0.09 : 0.075, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (isGolden ? 0.24 : 0.15));
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + (isGolden ? 0.26 : 0.16));
      });
    }

    playLevelUp() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.085, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }

    playReset() {
      const ctx = this._ctx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }
  }

  class AgricultureGame {
    constructor() {
      this.screenEl = document.getElementById('screen-agriculture');
      this.canvas = document.getElementById('ag-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-agriculture-preview');

      this.btnPlant = document.getElementById('btn-ag-plant');
      this.btnWater = document.getElementById('btn-ag-water');
      this.btnHarvest = document.getElementById('btn-ag-harvest');
      this.cropSelect = document.getElementById('ag-crop-select');
      this.levelValEl = document.getElementById('ag-level-val');
      this.coinsValEl = document.getElementById('ag-coins-val');
      this.btnLog = document.getElementById('btn-ag-log');
      this.btnReset = document.getElementById('btn-ag-reset');

      this.logModal = document.getElementById('agri-log-modal');
      this.logGrid = document.getElementById('agri-log-grid');
      this.btnLogClose = document.getElementById('btn-agri-log-close');

      this.audio = new AgriAudio();
      this.tool = 'plant';
      this.active = false;
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;
      this.lastSaveAt = 0;
      this.autoWaterTick = 0;

      // Viewport / layout state (auto-rotates cleanly between landscape & portrait)
      this.isPortrait = false;
      this.vw = LAND_VW;
      this.vh = LAND_VH;
      this.cols = 6;
      this.rows = 3;
      this.plotRects = [];
      this.dpr = 1;
      this.canvasCssW = LAND_VW;
      this.canvasCssH = LAND_VH;
      this.viewScale = 1;
      this.viewOffX = 0;
      this.viewOffY = 0;

      // Pointer / drag state
      this.isDown = false;
      this.pointerX = -100;
      this.pointerY = -100;
      this.pointerInside = false;
      this.hoverIndex = -1;
      this.lastToolPlot = -1;

      // Particles & floating text
      this.particles = [];
      this.popups = [];
      this.levelBanner = null; // { text, sub, timer }

      // Game progression state
      this.level = 1;
      this.xp = 0;
      this.selectedCrop = 'carrots';
      this.plots = this._createEmptyPlots();
      this.harvestLog = {};

      this._loadState();
      this._loadLog();
      this._bindEvents();
      this._populateCropSelect();
      this._updateToolButtons();
      this._updateHUD();
      this._computeLayout();
      this._subscribeCurrency();
      this.renderMenuPreview();
    }

    _getCrops() {
      if (window.AgriArt && Array.isArray(window.AgriArt.CROPS) && window.AgriArt.CROPS.length > 0) {
        return window.AgriArt.CROPS;
      }
      return FALLBACK_CROPS;
    }

    _getCropDef(id) {
      const crops = this._getCrops();
      for (let i = 0; i < crops.length; i++) {
        if (crops[i].id === id) return crops[i];
      }
      return crops[0];
    }

    _createEmptyPlots() {
      const arr = [];
      for (let i = 0; i < PLOT_COUNT; i++) {
        arr.push({
          cropId: null,
          progress: 0, // 0..1
          moisture: 0.42, // 0..1
          plowed: true,
          plantedAt: 0,
          bounce: 0
        });
      }
      return arr;
    }

    _seedStarterPlots() {
      // Give first-time players a welcoming little starter patch
      this.plots[0] = { cropId: 'carrots', progress: 1.0, moisture: 0.72, plowed: true, plantedAt: Date.now() - 10000, bounce: 0 };
      this.plots[1] = { cropId: 'radish', progress: 0.72, moisture: 0.65, plowed: true, plantedAt: Date.now() - 5000, bounce: 0 };
      this.plots[2] = { cropId: 'carrots', progress: 0.35, moisture: 0.25, plowed: true, plantedAt: Date.now() - 2000, bounce: 0 };
    }

    _loadState() {
      try {
        const raw = localStorage.getItem(STATE_KEY);
        if (!raw) {
          this._seedStarterPlots();
          return;
        }
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          this.level = Math.max(1, parseInt(data.level, 10) || 1);
          this.xp = Math.max(0, parseInt(data.xp, 10) || 0);
          if (typeof data.selectedCrop === 'string') {
            this.selectedCrop = data.selectedCrop;
          }
          if (Array.isArray(data.plots)) {
            const loaded = this._createEmptyPlots();
            const elapsedSec = data.savedAt ? clamp((Date.now() - data.savedAt) / 1000, 0, 3600) : 0;
            const hasFert = this._hasTool('fertilizer');
            const hasAuto = this._hasTool('auto_water');
            for (let i = 0; i < PLOT_COUNT; i++) {
              const p = data.plots[i];
              if (!p || typeof p !== 'object') continue;
              let moisture = clamp(Number(p.moisture) || 0, 0, 1);
              let progress = clamp(Number(p.progress) || 0, 0, 1);
              const cropId = typeof p.cropId === 'string' ? p.cropId : null;
              if (cropId && elapsedSec > 0 && progress < 1) {
                const def = this._getCropDef(cropId);
                const effMoist = hasAuto ? Math.max(moisture, 0.7) : Math.max(0.2, moisture - elapsedSec * 0.015);
                const growRate = (hasFert ? 1.7 : 1.0) * (effMoist > 0.2 ? 1.0 : 0.25);
                progress = clamp(progress + (elapsedSec * growRate) / Math.max(1, def.growTime || 8), 0, 1);
                moisture = hasAuto ? clamp(moisture + elapsedSec * 0.03, 0, 0.85) : clamp(moisture - elapsedSec * 0.012, 0.05, 1);
              }
              loaded[i] = {
                cropId,
                progress,
                moisture,
                plowed: p.plowed !== false,
                plantedAt: Number(p.plantedAt) || 0,
                bounce: 0
              };
            }
            this.plots = loaded;
          } else {
            this._seedStarterPlots();
          }
        }
      } catch (_) {
        this._seedStarterPlots();
      }
      // Ensure selectedCrop is unlocked
      const selDef = this._getCropDef(this.selectedCrop);
      if (!selDef || selDef.unlockLevel > this.level) {
        this.selectedCrop = this._getCrops()[0].id;
      }
    }

    _saveState() {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify({
          level: this.level,
          xp: Math.floor(this.xp),
          selectedCrop: this.selectedCrop,
          savedAt: Date.now(),
          plots: this.plots.map((p) => ({
            cropId: p.cropId,
            progress: Math.round(p.progress * 1000) / 1000,
            moisture: Math.round(p.moisture * 1000) / 1000,
            plowed: p.plowed,
            plantedAt: p.plantedAt
          }))
        }));
      } catch (_) {}
    }

    _loadLog() {
      try {
        const raw = localStorage.getItem(LOG_KEY);
        this.harvestLog = raw ? JSON.parse(raw) : {};
        if (!this.harvestLog || typeof this.harvestLog !== 'object') this.harvestLog = {};
      } catch (_) {
        this.harvestLog = {};
      }
    }

    _saveLog() {
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(this.harvestLog));
      } catch (_) {}
    }

    _hasTool(id) {
      return !!(window.SuiteCurrency && typeof window.SuiteCurrency.hasTool === 'function' && window.SuiteCurrency.hasTool(id));
    }

    _subscribeCurrency() {
      if (window.SuiteCurrency && typeof window.SuiteCurrency.onChange === 'function') {
        window.SuiteCurrency.onChange(() => {
          this._syncCoinsUI();
        });
      }
      this._syncCoinsUI();
    }

    _syncCoinsUI() {
      if (!this.coinsValEl) return;
      const bal = window.SuiteCurrency && typeof window.SuiteCurrency.get === 'function'
        ? window.SuiteCurrency.get()
        : 0;
      this.coinsValEl.textContent = String(bal);
    }

    _updateHUD() {
      if (this.levelValEl) {
        const need = xpForLevel(this.level);
        this.levelValEl.textContent = `LV ${this.level} (${Math.floor(this.xp)}/${need})`;
      }
      this._syncCoinsUI();
    }

    _populateCropSelect() {
      if (!this.cropSelect) return;
      const crops = this._getCrops();
      const prev = this.selectedCrop;
      this.cropSelect.innerHTML = '';
      let validPrev = false;

      crops.forEach((c) => {
        const opt = document.createElement('option');
        const unlocked = this.level >= c.unlockLevel;
        opt.value = c.id;
        opt.disabled = !unlocked;
        const label = unlocked
          ? `${c.name} (+${c.value}¢)`
          : `🔒 ${c.name} (Lv${c.unlockLevel})`;
        opt.textContent = label;
        if (c.id === prev && unlocked) validPrev = true;
        this.cropSelect.appendChild(opt);
      });

      this.selectedCrop = validPrev ? prev : crops[0].id;
      this.cropSelect.value = this.selectedCrop;
    }

    _updateToolButtons() {
      const map = [
        [this.btnPlant, 'plant'],
        [this.btnWater, 'water'],
        [this.btnHarvest, 'harvest']
      ];
      map.forEach(([btn, name]) => {
        if (!btn) return;
        btn.classList.toggle('active', this.tool === name);
        btn.setAttribute('aria-pressed', this.tool === name ? 'true' : 'false');
      });
    }

    setTool(tool) {
      if (tool !== 'plant' && tool !== 'water' && tool !== 'harvest') return;
      this.tool = tool;
      this._updateToolButtons();
    }

    _bindEvents() {
      const unlock = () => {
        if (window.SoundFX && typeof window.SoundFX.unlock === 'function') {
          window.SoundFX.unlock();
        }
      };

      if (this.btnPlant) {
        this.btnPlant.addEventListener('click', () => {
          unlock();
          this.setTool('plant');
        });
      }
      if (this.btnWater) {
        this.btnWater.addEventListener('click', () => {
          unlock();
          this.setTool('water');
        });
      }
      if (this.btnHarvest) {
        this.btnHarvest.addEventListener('click', () => {
          unlock();
          this.setTool('harvest');
        });
      }

      if (this.cropSelect) {
        this.cropSelect.addEventListener('change', () => {
          unlock();
          const def = this._getCropDef(this.cropSelect.value);
          if (def && this.level >= def.unlockLevel) {
            this.selectedCrop = def.id;
            this.setTool('plant');
            this._saveState();
          }
        });
      }

      if (this.btnLog) {
        this.btnLog.addEventListener('click', () => {
          unlock();
          this.openLogModal();
        });
      }
      if (this.btnLogClose) {
        this.btnLogClose.addEventListener('click', () => this.closeLogModal());
      }
      if (this.logModal) {
        this.logModal.addEventListener('click', (e) => {
          if (e.target === this.logModal) this.closeLogModal();
        });
      }

      if (this.btnReset) {
        this.btnReset.addEventListener('click', () => {
          unlock();
          this.reset();
        });
      }

      if (this.canvas) {
        this.canvas.style.touchAction = 'none';
        this.canvas.addEventListener('pointerdown', (e) => {
          unlock();
          this.isDown = true;
          this.lastToolPlot = -1;
          this.pointerInside = true;
          this._updatePointer(e);
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
          this._applyToolAt(this.pointerX, this.pointerY, true);
        });
        this.canvas.addEventListener('pointermove', (e) => {
          this.pointerInside = true;
          this._updatePointer(e);
          if (this.isDown) {
            this._applyToolAt(this.pointerX, this.pointerY, false);
          }
        });
        const endDrag = (e) => {
          this.isDown = false;
          this.lastToolPlot = -1;
          if (e && e.pointerType === 'touch') this.pointerInside = false;
          this._saveState();
        };
        this.canvas.addEventListener('pointerup', endDrag);
        this.canvas.addEventListener('pointercancel', endDrag);
        this.canvas.addEventListener('pointerleave', () => {
          this.pointerInside = false;
          this.hoverIndex = -1;
        });
      }

      this._onResize = () => {
        if (this.active) this._resizeCanvas();
      };
      window.addEventListener('resize', this._onResize);
      window.addEventListener('orientationchange', this._onResize);

      if (typeof ResizeObserver !== 'undefined' && this.canvas) {
        this._ro = new ResizeObserver(() => {
          if (this.active) this._resizeCanvas();
        });
        if (this.canvas.parentElement) this._ro.observe(this.canvas.parentElement);
      }
    }

    _resizeCanvas() {
      if (!this.canvas) return;
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
      const cw = Math.max(240, Math.floor(rect.width || window.innerWidth - 20));
      const ch = Math.max(220, Math.floor(rect.height || window.innerHeight - 140));

      const shouldPortrait = ch > cw * 1.06;
      this.isPortrait = shouldPortrait;
      this.vw = shouldPortrait ? PORT_VW : LAND_VW;
      this.vh = shouldPortrait ? PORT_VH : LAND_VH;
      this.cols = shouldPortrait ? 3 : 6;
      this.rows = shouldPortrait ? 6 : 3;

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvasCssW = cw;
      this.canvasCssH = ch;
      this.canvas.width = Math.round(cw * this.dpr);
      this.canvas.height = Math.round(ch * this.dpr);
      this.canvas.style.width = `${cw}px`;
      this.canvas.style.height = `${ch}px`;

      // Compute uniform aspect-fit scaling inside canvas
      this.viewScale = Math.min(cw / this.vw, ch / this.vh);
      this.viewOffX = (cw - this.vw * this.viewScale) * 0.5;
      this.viewOffY = (ch - this.vh * this.viewScale) * 0.5;

      this._computeLayout();
    }

    _computeLayout() {
      const vw = this.vw;
      const vh = this.vh;
      const cols = this.cols;
      const rows = this.rows;

      // Plots flush edge-to-edge so crops sit densely touching in farm rows!
      const padX = this.isPortrait ? 8 : 10;
      const topY = this.isPortrait ? 64 : 56;
      const botPad = this.isPortrait ? 12 : 10;
      const gapX = 0;
      const gapY = 0;

      const availW = vw - padX * 2 - gapX * (cols - 1);
      const availH = vh - topY - botPad - gapY * (rows - 1);
      const plotW = availW / cols;
      const plotH = availH / rows;

      // Remap canonical plot indices 0..17 cleanly with zero data loss!
      const rects = [];
      for (let i = 0; i < PLOT_COUNT; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        rects.push({
          x: padX + col * (plotW + gapX),
          y: topY + row * (plotH + gapY),
          w: plotW,
          h: plotH,
          cx: padX + col * (plotW + gapX) + plotW * 0.5,
          cy: topY + row * (plotH + gapY) + plotH * 0.5
        });
      }
      this.plotRects = rects;
    }

    _updatePointer(e) {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      this.pointerX = (cx - this.viewOffX) / Math.max(0.0001, this.viewScale);
      this.pointerY = (cy - this.viewOffY) / Math.max(0.0001, this.viewScale);
      this.hoverIndex = this._hitTestPlot(this.pointerX, this.pointerY);
    }

    _hitTestPlot(vx, vy) {
      for (let i = 0; i < this.plotRects.length; i++) {
        const r = this.plotRects[i];
        if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
          return i;
        }
      }
      return -1;
    }

    _applyToolAt(vx, vy, isTap) {
      if (this.tool === 'water') {
        const golden = this._hasTool('golden_can');
        const radius = golden ? 82 : 42;
        let wateredAny = false;
        for (let i = 0; i < PLOT_COUNT; i++) {
          const r = this.plotRects[i];
          const dist = Math.hypot(vx - r.cx, vy - r.cy);
          const inside = vx >= r.x - 4 && vx <= r.x + r.w + 4 && vy >= r.y - 4 && vy <= r.y + r.h + 4;
          if (inside || dist <= radius) {
            const p = this.plots[i];
            if (p.moisture < 0.99) {
              p.moisture = clamp(p.moisture + (golden ? 0.55 : 0.42), 0, 1);
              p.bounce = Math.max(p.bounce, 0.35);
              wateredAny = true;
              this._spawnWaterBurst(r.cx, r.cy, golden);
            }
          }
        }
        if (wateredAny || isTap) {
          this.audio.playWater(golden);
        }
        return;
      }

      const idx = this._hitTestPlot(vx, vy);
      if (idx === -1) return;
      if (!isTap && idx === this.lastToolPlot) return;
      this.lastToolPlot = idx;

      const p = this.plots[idx];
      const r = this.plotRects[idx];

      if (this.tool === 'plant') {
        if (!p.cropId) {
          const def = this._getCropDef(this.selectedCrop);
          if (!def || this.level < def.unlockLevel) {
            this._spawnPopup(r.cx, r.cy - 10, `LOCKED Lv${def ? def.unlockLevel : 1}`, '#fbbf24');
            return;
          }
          p.cropId = def.id;
          p.progress = 0;
          p.plowed = true;
          p.plantedAt = Date.now();
          p.bounce = 0.85;
          this.audio.playPlant();
          this._spawnDirtBurst(r.cx, r.cy + r.h * 0.14);
          this._saveState();
        } else if (isTap && p.progress >= 1) {
          // Helpful hint if player taps a ripe crop in plant mode
          this._spawnPopup(r.cx, r.cy - 12, 'USE HARVEST!', '#fde68a');
        }
      } else if (this.tool === 'harvest') {
        if (p.cropId && p.progress >= 1) {
          this._harvestPlot(idx);
        } else if (isTap && p.cropId && p.progress < 1) {
          const pct = Math.floor(p.progress * 100);
          this._spawnPopup(r.cx, r.cy - 12, `${pct}% GROWN`, '#f1f5f9');
        }
      }
    }

    _harvestPlot(idx) {
      const p = this.plots[idx];
      const r = this.plotRects[idx];
      const def = this._getCropDef(p.cropId);
      const isGolden = def.id === 'golden_wheat';

      // Clear plot
      p.cropId = null;
      p.progress = 0;
      p.plantedAt = 0;
      p.moisture = Math.max(0.12, p.moisture - 0.18);
      p.bounce = 1.0;

      // Coin reward (+ golden_wheat + prestige past Lv20 + infinite shop boosters + lucky drop!)
      const coinBonus = isGolden ? 75 : 0;
      const prestigeMult = this.level > 20 ? (1 + (this.level - 20) * 0.05) : 1;
      const getStack = (id) => (window.SuiteCurrency && typeof window.SuiteCurrency.getStack === 'function')
        ? window.SuiteCurrency.getStack(id) : 0;
      const yieldMult = 1 + getStack('yield_booster') * 0.10;
      const luckyChance = Math.min(0.95, 0.25 + getStack('golden_seed_pack') * 0.12);
      const luckyBonus = Math.random() < luckyChance ? 5 : 0;
      const coinsEarned = Math.max(1, Math.round(((def.value || 4) + coinBonus) * prestigeMult * yieldMult) + luckyBonus);
      if (window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
        window.SuiteCurrency.add(coinsEarned, isGolden ? 'golden-wheat-harvest' : 'agriculture-harvest');
      }
      if (luckyBonus > 0) {
        this._spawnPopup(r.cx + 12, r.cy - 28, 'LUCKY +5¢!', '#F5B700');
      }

      // Log harvest locally
      const now = Date.now();
      if (!this.harvestLog[def.id]) {
        this.harvestLog[def.id] = { count: 0, firstAt: now, lastAt: now };
      }
      this.harvestLog[def.id].count += 1;
      this.harvestLog[def.id].lastAt = now;
      this._saveLog();

      // XP & Level-Up progression (scaled by infinite XP booster!)
      const xpMult = 1 + getStack('xp_booster') * 0.20;
      const xpEarned = Math.max(1, Math.round((def.xp || 8) * xpMult));
      this._grantXP(xpEarned);

      // Audio & juicy visuals
      this.audio.playHarvest(isGolden);
      this._spawnHarvestBurst(r.cx, r.cy, isGolden);
      this._spawnPopup(r.cx, r.cy - 14, `+${coinsEarned}¢`, isGolden ? '#fde047' : '#86efac');
      this._spawnPopup(r.cx, r.cy - 2, `+${xpEarned} XP`, isGolden ? '#fef08a' : '#bae6fd');

      this._updateHUD();
      this._saveState();
    }

    _grantXP(amount) {
      // Infinite leveling! Every level grants bonus coins & prestige speed/yield past Lv20.
      this.xp += amount;
      let leveled = false;
      let newlyUnlocked = [];
      let levelCoins = 0;
      const crops = this._getCrops();

      while (true) {
        const need = xpForLevel(this.level);
        if (this.xp >= need) {
          this.xp -= need;
          this.level += 1;
          leveled = true;
          levelCoins += 10 + Math.min(80, this.level * 2);
          crops.forEach((c) => {
            if (c.unlockLevel === this.level) newlyUnlocked.push(c.name);
          });
        } else {
          break;
        }
      }

      if (leveled) {
        if (window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
          window.SuiteCurrency.add(levelCoins, 'agriculture-level-up');
        }
        this._populateCropSelect();
        this.audio.playLevelUp();
        const sub = newlyUnlocked.length > 0
          ? `Unlocked: ${newlyUnlocked.join(', ')} (+${levelCoins}¢)`
          : `+${levelCoins}¢ · Prestige +5% yield!`;
        this.levelBanner = { text: `LEVEL UP! LV ${this.level}`, sub, timer: 3.2 };
        this._spawnHarvestBurst(this.vw * 0.5, this.vh * 0.42, true);
      }
    }

    _spawnDirtBurst(x, y) {
      const colors = ['#6b4423', '#8b5e34', '#4e321a', '#a47148'];
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const sp = 28 + Math.random() * 68;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 24,
          size: 2.2 + Math.random() * 2.8,
          color: colors[i % colors.length],
          life: 0.38 + Math.random() * 0.22,
          maxLife: 0.6,
          gravity: 220,
          kind: 'dirt'
        });
      }
    }

    _spawnWaterBurst(x, y, isGolden) {
      const colors = isGolden
        ? ['#7dd3fc', '#bae6fd', '#fde047', '#e0f2fe']
        : ['#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'];
      const count = isGolden ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 16 + Math.random() * 44;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 20,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 28,
          size: 1.8 + Math.random() * 2.4,
          color: colors[i % colors.length],
          life: 0.32 + Math.random() * 0.2,
          maxLife: 0.52,
          gravity: 165,
          kind: 'drop'
        });
      }
    }

    _spawnHarvestBurst(x, y, isGolden) {
      const colors = isGolden
        ? ['#fef08a', '#facc15', '#fbbf24', '#ffffff']
        : ['#fde047', '#86efac', '#fef9c3', '#fb923c'];
      const count = isGolden ? 20 : 12;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const sp = (isGolden ? 45 : 30) + Math.random() * 75;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 38,
          size: isGolden ? 3.2 + Math.random() * 3.0 : 2.5 + Math.random() * 2.4,
          color: colors[i % colors.length],
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          gravity: 110,
          kind: 'sparkle'
        });
      }
    }

    _spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: -34,
        text,
        color,
        life: 0.95,
        maxLife: 0.95
      });
    }

    /* ---------------- LOCAL HARVEST LOG MODAL ---------------- */
    openLogModal() {
      if (!this.logModal || !this.logGrid) return;
      const crops = this._getCrops();
      this.logGrid.innerHTML = '';

      let totalHarvested = 0;
      let uniqueHarvested = 0;
      crops.forEach((c) => {
        const entry = this.harvestLog[c.id];
        if (entry && entry.count > 0) {
          totalHarvested += entry.count;
          uniqueHarvested += 1;
        }
      });

      const summary = document.createElement('div');
      summary.style.cssText = 'grid-column: 1 / -1; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:10px; background:rgba(255,255,255,0.06); font-size:12px; color:#e2e8f0; margin-bottom:2px;';
      summary.innerHTML = `<span><b>LV ${this.level}</b> · ${uniqueHarvested}/${crops.length} Crops</span><span>Total Harvested: <b>${totalHarvested}</b></span>`;
      this.logGrid.appendChild(summary);

      crops.forEach((c) => {
        const entry = this.harvestLog[c.id] || { count: 0, lastAt: 0 };
        const unlocked = this.level >= c.unlockLevel;
        const card = document.createElement('div');
        card.style.cssText = `display:flex; flex-direction:column; align-items:center; gap:3px; padding:8px 6px; border-radius:10px; background:${entry.count > 0 ? 'rgba(74,222,128,0.09)' : 'rgba(255,255,255,0.04)'}; border:1px solid ${c.id === 'golden_wheat' ? 'rgba(250,204,21,0.45)' : 'rgba(255,255,255,0.09)'}; opacity:${unlocked ? '1' : '0.52'}; text-align:center;`;

        const thumb = document.createElement('canvas');
        thumb.width = 48;
        thumb.height = 48;
        thumb.style.cssText = 'width:40px; height:40px; border-radius:8px; background:rgba(22,38,24,0.45);';
        const tctx = thumb.getContext('2d');
        if (window.AgriArt && typeof window.AgriArt.drawCrop === 'function') {
          try {
            window.AgriArt.drawCrop(tctx, c.id, 1, 24, 30, 32, 0.5);
          } catch (_) {
            this._drawFallbackCrop(tctx, c.id, 1, 24, 28, 24);
          }
        } else {
          this._drawFallbackCrop(tctx, c.id, 1, 24, 28, 24);
        }

        const nameEl = document.createElement('div');
        nameEl.style.cssText = 'font-size:11px; font-weight:600; color:#f1f5f9; line-height:1.15;';
        nameEl.textContent = unlocked ? c.name : `🔒 Lv${c.unlockLevel}`;

        const metaEl = document.createElement('div');
        metaEl.style.cssText = 'font-size:10px; color:#cbd5e1;';
        metaEl.textContent = entry.count > 0 ? `×${entry.count} · ${formatRelTime(entry.lastAt)}` : '×0';

        card.appendChild(thumb);
        card.appendChild(nameEl);
        card.appendChild(metaEl);
        this.logGrid.appendChild(card);
      });

      this.logModal.classList.add('active');
      this.logModal.style.display = 'flex';
    }

    closeLogModal() {
      if (!this.logModal) return;
      this.logModal.classList.remove('active');
      this.logModal.style.display = 'none';
    }

    /* ---------------- LIFECYCLE ---------------- */
    reset() {
      this.audio.playReset();
      this.plots = this._createEmptyPlots();
      this._seedStarterPlots();
      this.particles = [];
      this.popups = [];
      this._saveState();
      this._updateHUD();
    }

    onActivate() {
      this.active = true;
      this._populateCropSelect();
      this._updateHUD();
      this._resizeCanvas();
      this.lastFrame = performance.now();
      if (!this.rafId) {
        const loop = (ts) => {
          if (!this.active) {
            this.rafId = null;
            return;
          }
          const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrame) / 1000));
          this.lastFrame = ts;
          this._update(dt);
          this._render();
          this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
      }
    }

    onDeactivate() {
      this.active = false;
      this.isDown = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this._saveState();
      this.closeLogModal();
    }

    /* ---------------- UPDATE LOOP ---------------- */
    _update(dt) {
      this.time += dt;

      const hasFert = this._hasTool('fertilizer');
      const hasAuto = this._hasTool('auto_water');
      const growthBoost = (window.SuiteCurrency && typeof window.SuiteCurrency.getStack === 'function')
        ? (1 + window.SuiteCurrency.getStack('growth_booster') * 0.15) : 1;
      const speedMult = (hasFert ? 1.7 : 1.0) * growthBoost;

      if (hasAuto) {
        this.autoWaterTick += dt;
      }

      for (let i = 0; i < PLOT_COUNT; i++) {
        const p = this.plots[i];
        const r = this.plotRects[i];

        if (p.bounce > 0) {
          p.bounce = Math.max(0, p.bounce - dt * 3.8);
        }

        // Moisture evaporation or auto-sprinkler replenishment
        if (hasAuto && p.moisture < 0.86) {
          p.moisture = clamp(p.moisture + dt * 0.085, 0, 1);
          if (r && this.autoWaterTick > 0.65 && Math.random() < 0.25) {
            this._spawnWaterBurst(r.cx, r.cy, false);
          }
        } else {
          const evap = p.cropId ? 0.018 : 0.009;
          p.moisture = clamp(p.moisture - dt * evap, 0.04, 1);
        }

        // Crop growth
        if (p.cropId && p.progress < 1) {
          const def = this._getCropDef(p.cropId);
          const moistFactor = p.moisture >= 0.55 ? 1.0 : (p.moisture >= 0.2 ? 0.65 : 0.18);
          p.progress = clamp(p.progress + (dt * speedMult * moistFactor) / Math.max(1, def.growTime || 8), 0, 1);
          if (p.progress >= 1) {
            p.bounce = 0.7;
            if (r) this._spawnHarvestBurst(r.cx, r.cy - 4, p.cropId === 'golden_wheat');
          }
        }
      }

      if (this.autoWaterTick > 0.65) this.autoWaterTick = 0;

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      // Update floating text popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
          continue;
        }
        pop.y += pop.vy * dt;
        pop.vy *= 0.96;
      }

      if (this.levelBanner) {
        this.levelBanner.timer -= dt;
        if (this.levelBanner.timer <= 0) this.levelBanner = null;
      }

      if (this.time - this.lastSaveAt > 2.5) {
        this.lastSaveAt = this.time;
        this._saveState();
      }
    }

    /* ---------------- RENDERING ---------------- */
    _render() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Matte deep earth frame around letterboxed aspect area
      ctx.fillStyle = '#2d4628';
      ctx.fillRect(0, 0, this.canvasCssW, this.canvasCssH);

      ctx.translate(this.viewOffX, this.viewOffY);
      ctx.scale(this.viewScale, this.viewScale);

      // Clip to virtual viewport
      ctx.beginPath();
      ctx.rect(0, 0, this.vw, this.vh);
      ctx.clip();

      // 1. Environment backdrop from AgriArt
      if (window.AgriArt && typeof window.AgriArt.drawEnvironment === 'function') {
        try {
          window.AgriArt.drawEnvironment(ctx, this.vw, this.vh, this.isPortrait, this.time);
        } catch (_) {
          this._drawFallbackEnv(ctx, this.vw, this.vh);
        }
      } else {
        this._drawFallbackEnv(ctx, this.vw, this.vh);
      }

      // 2. Plots & Crops
      const hasFert = this._hasTool('fertilizer');
      for (let i = 0; i < PLOT_COUNT; i++) {
        const p = this.plots[i];
        const r = this.plotRects[i];
        if (!r) continue;
        const hover = i === this.hoverIndex && this.pointerInside;

        if (window.AgriArt && typeof window.AgriArt.drawPlotSoil === 'function') {
          try {
            window.AgriArt.drawPlotSoil(ctx, r.x, r.y, r.w, r.h, {
              moisture: p.moisture,
              plowed: p.plowed,
              fertilized: hasFert,
              hover
            });
          } catch (_) {
            this._drawFallbackSoil(ctx, r.x, r.y, r.w, r.h, p.moisture, hover);
          }
        } else {
          this._drawFallbackSoil(ctx, r.x, r.y, r.w, r.h, p.moisture, hover);
        }

        // Crop sprite — render a dense 3-plant cluster per plot so crops touch lushly!
        if (p.cropId) {
          const ripe = p.progress >= 1;
          const sway = ripe ? Math.sin(this.time * 4.2 + i) * 0.05 : 0;
          const scaleBump = 1 + p.bounce * 0.16 + (ripe ? Math.sin(this.time * 3.5 + i * 0.8) * 0.04 : 0);
          const cropSize = Math.min(r.w, r.h) * 0.92 * scaleBump;
          const offsets = [
            { dx: -r.w * 0.24, dy: r.h * 0.10, sc: 0.82 },
            { dx:  r.w * 0.24, dy: r.h * 0.10, sc: 0.82 },
            { dx:  0,          dy: r.h * 0.02, sc: 1.04 }
          ];

          for (let oi = 0; oi < offsets.length; oi++) {
            const off = offsets[oi];
            ctx.save();
            ctx.translate(r.cx + off.dx, r.cy + off.dy);
            ctx.rotate(sway * (oi === 2 ? 1 : -0.7));
            if (window.AgriArt && typeof window.AgriArt.drawCrop === 'function') {
              try {
                window.AgriArt.drawCrop(ctx, p.cropId, p.progress, 0, 0, cropSize * off.sc, this.time + oi * 0.4);
              } catch (_) {
                this._drawFallbackCrop(ctx, p.cropId, p.progress, 0, 0, cropSize * off.sc * 0.7);
              }
            } else {
              this._drawFallbackCrop(ctx, p.cropId, p.progress, 0, 0, cropSize * off.sc * 0.7);
            }
            ctx.restore();
          }

          // Ripe sparkle ring or compact growth progress bar
          if (ripe) {
            const pulse = 0.55 + 0.45 * Math.sin(this.time * 5 + i);
            ctx.save();
            ctx.strokeStyle = p.cropId === 'golden_wheat'
              ? `rgba(250,204,21,${0.55 + pulse * 0.45})`
              : `rgba(253,224,71,${0.35 + pulse * 0.45})`;
            ctx.lineWidth = p.cropId === 'golden_wheat' ? 2.6 : 1.8;
            ctx.beginPath();
            ctx.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 7);
            ctx.stroke();
            ctx.restore();
          } else {
            const bw = r.w - 14;
            const bx = r.x + 7;
            const by = r.y + r.h - 8;
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.fillRect(bx, by, bw, 4);
            ctx.fillStyle = p.moisture < 0.22 ? '#f59e0b' : '#4ade80';
            ctx.fillRect(bx, by, bw * p.progress, 4);
          }
        }

        // Low moisture subtle indicator droplet dot on top-right corner
        if (p.moisture < 0.25) {
          ctx.save();
          ctx.fillStyle = `rgba(56,189,248,${0.45 + 0.4 * Math.sin(this.time * 6 + i)})`;
          ctx.beginPath();
          ctx.arc(r.x + r.w - 9, r.y + 9, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Tool cursor ring when hovering inside canvas
      if (this.pointerInside && this.pointerX >= 0 && this.pointerX <= this.vw && this.pointerY >= 0 && this.pointerY <= this.vh) {
        this._drawToolCursor(ctx, this.pointerX, this.pointerY);
      }

      // 4. Particles
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const a = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'sparkle') {
          ctx.translate(pt.x, pt.y);
          ctx.rotate(this.time * 4 + i);
          ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Floating popups
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.popups.length; i++) {
        const pop = this.popups[i];
        const a = clamp(pop.life / pop.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 3;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // 6. Subtle upgrade badge strip (top-left of sky)
      const badges = [];
      if (this._hasTool('golden_can')) badges.push('CAN+');
      if (this._hasTool('auto_water')) badges.push('AUTO');
      if (this._hasTool('fertilizer')) badges.push('1.7×');
      if (badges.length > 0) {
        ctx.save();
        ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
        const txt = badges.join(' · ');
        const tw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = 'rgba(20,30,20,0.62)';
        ctx.beginPath();
        ctx.roundRect(10, 10, tw, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'left';
        ctx.fillText(txt, 17, 20.5);
        ctx.restore();
      }

      // 7. Level-up banner
      if (this.levelBanner) {
        const a = clamp(this.levelBanner.timer, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        const bw = Math.min(this.vw - 36, 260);
        const bx = (this.vw - bw) * 0.5;
        const by = this.vh * 0.5 - 30;
        ctx.fillStyle = 'rgba(24,38,24,0.9)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 56, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.levelBanner.text, this.vw * 0.5, by + 22);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '11px system-ui, -apple-system, sans-serif';
        ctx.fillText(this.levelBanner.sub, this.vw * 0.5, by + 41);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawToolCursor(ctx, x, y) {
      ctx.save();
      if (this.tool === 'water') {
        const golden = this._hasTool('golden_can');
        const rad = golden ? 48 : 26;
        ctx.strokeStyle = golden ? 'rgba(250,204,21,0.72)' : 'rgba(56,189,248,0.68)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (this.tool === 'harvest') {
        ctx.strokeStyle = 'rgba(253,224,71,0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(134,239,172,0.82)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFallbackEnv(ctx, vw, vh) {
      const sky = ctx.createLinearGradient(0, 0, 0, 72);
      sky.addColorStop(0, '#93c5fd');
      sky.addColorStop(1, '#fef3c7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, 72);
      ctx.fillStyle = '#5c9145';
      ctx.fillRect(0, 60, vw, vh - 60);
    }

    _drawFallbackSoil(ctx, x, y, w, h, moisture, hover) {
      const m = clamp(moisture, 0, 1);
      const r = Math.round(145 - m * 68);
      const g = Math.round(104 - m * 50);
      const b = Math.round(68 - m * 34);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = hover ? '#fde047' : 'rgba(55,35,20,0.45)';
      ctx.lineWidth = hover ? 2.2 : 1.5;
      ctx.stroke();
    }

    _drawFallbackCrop(ctx, id, progress, cx, cy, size) {
      const s = size * (0.28 + 0.72 * clamp(progress, 0, 1));
      ctx.fillStyle = id === 'golden_wheat' ? '#facc15' : '#22c55e';
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.15, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const pctx = this.previewCanvas.getContext('2d');
      const w = this.previewCanvas.width;
      const h = this.previewCanvas.height;
      pctx.clearRect(0, 0, w, h);

      if (window.AgriArt && typeof window.AgriArt.drawEnvironment === 'function') {
        try {
          window.AgriArt.drawEnvironment(pctx, w, h, false, 1.2);
        } catch (_) {
          this._drawFallbackEnv(pctx, w, h);
        }
      } else {
        this._drawFallbackEnv(pctx, w, h);
      }

      const sample = ['carrots', 'tomatoes', 'pumpkins', 'golden_wheat'];
      const pw = (w - 28) / 4;
      const py = h * 0.42;
      const ph = h * 0.46;
      sample.forEach((id, i) => {
        const px = 8 + i * (pw + 4);
        if (window.AgriArt && typeof window.AgriArt.drawPlotSoil === 'function') {
          try {
            window.AgriArt.drawPlotSoil(pctx, px, py, pw, ph, { moisture: 0.7, plowed: true, fertilized: false, hover: false });
          } catch (_) {
            this._drawFallbackSoil(pctx, px, py, pw, ph, 0.7, false);
          }
        } else {
          this._drawFallbackSoil(pctx, px, py, pw, ph, 0.7, false);
        }
        if (window.AgriArt && typeof window.AgriArt.drawCrop === 'function') {
          try {
            window.AgriArt.drawCrop(pctx, id, 1, px + pw * 0.5, py + ph * 0.52, Math.min(pw, ph) * 0.9, 1.2);
          } catch (_) {
            this._drawFallbackCrop(pctx, id, 1, px + pw * 0.5, py + ph * 0.52, pw * 0.6);
          }
        } else {
          this._drawFallbackCrop(pctx, id, 1, px + pw * 0.5, py + ph * 0.52, pw * 0.6);
        }
      });
    }
  }

  window.AgricultureGame = AgricultureGame;
})();
