/* ==========================================================================
   CHEF // FP-24 â€” Hybrid Kitchen Foley & CC0 Sample Audio Engine
   - Loads real CC0 Kenney WAV samples into Web Audio AudioBuffers for
     zero-latency iOS/iPadOS playback
   - Layers real-time procedural frying sizzle bursts, cat formant meows,
     and mouse squeaks (with full procedural fallback if opened offline)
   ========================================================================== */

(function () {
  const SAMPLE_MAP = {
    pan:    './sounds/chef/metal-clang.wav',
    bell:   './sounds/chef/bell-ding.wav',
    fork:   './sounds/chef/glass-clink.wav',
    drop:   './sounds/chef/punch-soft.wav',
    step1:  './sounds/chef/footstep-wood-1.wav',
    step2:  './sounds/chef/footstep-wood-2.wav',
    whoosh: './sounds/chef/cloth-1.wav',
    bonus:  './sounds/chef/coin-drop.wav'
  };

  class ChefAudio {
    constructor() {
      this.ctx = null;
      this.buffers = new Map();
      this.noiseBuffer = null;
      this.loadingStarted = false;
      this.muted = localStorage.getItem('mm_muted') === '1';
      this.style = localStorage.getItem('chef_style') === 'classic' ? 'classic' : 'modern';
      this.stepAlt = false;
    }

    setStyle(style) {
      this.style = style === 'classic' ? 'classic' : 'modern';
    }

    _piezo(freq, dur, delay = 0, vol = 0.11) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(4800, freq * 1.15), t);
      filter.Q.setValueAtTime(1.5, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.003);
      gain.gain.setValueAtTime(vol, t + Math.max(0.005, dur - 0.006));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
          this._buildNoiseBuffer();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.loadingStarted && this.ctx) {
        this.loadingStarted = true;
        this._preloadAll();
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem('mm_muted', this.muted ? '1' : '0');
      return this.muted;
    }

    _buildNoiseBuffer() {
      const ctx = this.ctx;
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * 0.45);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    _preloadAll() {
      Object.entries(SAMPLE_MAP).forEach(([key, url]) => {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab.slice(0)) : null))
          .then((decoded) => {
            if (decoded) this.buffers.set(key, decoded);
          })
          .catch(() => {});
      });
    }

    _playSample(key, volume = 0.7, rate = 1.0, delay = 0) {
      if (this.muted) return false;
      const ctx = this.ensureContext();
      if (!ctx) return false;
      const buf = this.buffers.get(key);
      if (!buf) return false;

      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(rate, t);
      gain.gain.setValueAtTime(volume, t);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      return true;
    }

    /* ---------------- KITCHEN GAME SOUND EVENTS ---------------- */

    playStep() {
      if (this.muted) return;
      if (this.style === 'classic') {
        this._piezo(2200, 0.018, 0, 0.055);
        return;
      }
      this.ensureContext();
      this.stepAlt = !this.stepAlt;
      const key = this.stepAlt ? 'step1' : 'step2';
      if (!this._playSample(key, 0.34, 1.15 + Math.random() * 0.12)) {
        this._synthTick(520, 0.025, 0.05);
      }
    }

    playFlip(laneIdx = 0, streak = 0, golden = false) {
      if (this.muted) return;
      if (this.style === 'classic') {
        const freqs = [1760, 2093, 2349, 2637];
        const f = freqs[laneIdx % freqs.length];
        this._piezo(f, 0.032, 0, 0.11);
        if (golden) this._piezo(f * 1.25, 0.04, 0.04, 0.1);
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx) return;

      // Pitch scales cleanly across the 4 lanes + climbs subtly with heat streak
      const laneSemis = [0, 2, 4, 7][laneIdx % 4];
      const streakBoost = Math.min(8, Math.floor(streak / 5));
      const rate = Math.pow(2, (laneSemis + streakBoost) / 12) * 1.18;

      // 1. Cast-iron skillet metallic pop
      if (!this._playSample('pan', 0.42, rate)) {
        this._synthPanPing(460 * rate);
      }
      // 2. Soft upward toss air whoosh
      this._playSample('whoosh', 0.24, 1.25 + laneIdx * 0.08);
      // 3. Hot frying oil sizzle burst!
      this._synthSizzle(golden ? 0.22 : 0.14, golden ? 0.18 : 0.12);
      // 4. Crisp harmonic sear note
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const noteFreq = notes[(laneIdx + Math.min(2, Math.floor(streak / 8))) % notes.length];
      this._synthTone(noteFreq, 0.09, 'triangle', golden ? 0.16 : 0.10, 0);

      if (golden) {
        this._playSample('bonus', 0.38, 1.25, 0.03);
      }
    }

    playCatSnag() {
      if (this.muted) return;
      if (this.style === 'classic') {
        this._piezo(2960, 0.045, 0, 0.11);
        this._piezo(2349, 0.055, 0.055, 0.1);
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Metallic fork clink + cheeky cat meow!
      this._playSample('fork', 0.52, 1.35);
      this._synthMeow();
    }

    playCatDrop() {
      if (this.muted) return;
      if (this.style === 'classic') {
        this._piezo(1975, 0.03, 0, 0.09);
        return;
      }
      this.ensureContext();
      this._synthTone(680, 0.07, 'sine', 0.1, 0);
      this._synthTone(440, 0.11, 'sine', 0.1, 0.05);
    }

    playMiss() {
      if (this.muted) return;
      if (this.style === 'classic') {
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1397, 0.09, 0.09, 0.13);
        this._piezo(987, 0.18, 0.19, 0.14);
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Floor splat + scurrying mouse double-squeak!
      if (!this._playSample('drop', 0.68, 0.92)) {
        this._synthThud();
      }
      this._synthMouseSqueak(0.18);
      this._synthMouseSqueak(0.32);
    }

    playBell() {
      if (this.muted) return;
      if (this.style === 'classic') {
        this._piezo(2637, 0.045, 0, 0.11);
        this._piezo(3136, 0.06, 0.055, 0.11);
        return;
      }
      this.ensureContext();
      if (!this._playSample('bell', 0.55, 1.0)) {
        this._synthTone(1318.5, 0.32, 'sine', 0.18, 0);
      }
    }

    playMilestone() {
      if (this.muted) return;
      if (this.style === 'classic') {
        [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.065, i * 0.08, 0.12));
        return;
      }
      this.ensureContext();
      this._playSample('bell', 0.6, 1.05, 0);
      this._playSample('bell', 0.6, 1.26, 0.14);
      this._playSample('bonus', 0.5, 1.0, 0.24);
    }

    playGameOver() {
      if (this.muted) return;
      if (this.style === 'classic') {
        [1760, 1568, 1397, 1318, 1046].forEach((f, i) => this._piezo(f, 0.12, i * 0.14, 0.14));
        return;
      }
      this.ensureContext();
      [440, 392, 349.23, 293.66].forEach((f, i) => {
        this._synthTone(f, 0.2, 'triangle', 0.15, i * 0.14);
      });
    }

    /* ---------------- PROCEDURAL KITCHEN FOLEY SYNTHS ---------------- */

    _synthSizzle(duration = 0.15, vol = 0.12) {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(5200, t);
      hp.Q.setValueAtTime(1.1, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + duration + 0.02);
    }

    _synthMeow() {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime + 0.05;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(560, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.11);
      osc.frequency.exponentialRampToValueAtTime(490, t + 0.29);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1300, t);
      filter.frequency.exponentialRampToValueAtTime(2100, t + 0.12);
      filter.frequency.exponentialRampToValueAtTime(1050, t + 0.29);
      filter.Q.setValueAtTime(4.2, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.31);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.33);
    }

    _synthMouseSqueak(delay = 0) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, t);
      osc.frequency.exponentialRampToValueAtTime(3400, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(2200, t + 0.09);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    _synthPanPing(freq) {
      this._synthTone(freq, 0.09, 'triangle', 0.16, 0);
      this._synthTone(freq * 1.48, 0.06, 'sine', 0.08, 0);
    }

    _synthThud() {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }

    _synthTick(freq, dur, vol) {
      this._synthTone(freq, dur, 'square', vol, 0);
    }

    _synthTone(freq, dur, type = 'triangle', vol = 0.12, delay = 0) {
      const ctx = this.ctx;
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  window.ChefSFX = new ChefAudio();
})();


/* ==========================================================================
   CHEF // FP-24 â€” Modern 60fps Kitchen Juggling Game
   Inspired by Nintendo Game & Watch: Chef (Wide Screen, 1981)
   - Game A (3 lanes: Sausage, Fish, Steak) & Game B (4 lanes: + Drumstick)
   - Fair anti-overlap parabolic flight physics, golden sear progression,
     mischievous top-left Cat with fork mid-air snag, floor Mouse miss steal,
     kettle steam milestones at 200 & 500 points (clears misses!)
   ========================================================================== */

(function () {
  const VW = 640;
  const VH = 400;

  const FLOOR_Y = 336;
  const PAN_Y = 278;
  const APEX_MIN_Y = 64;

  // Lane X coordinates (3 centered lanes in Game A, 4 lanes in Game B)
  const LANES_A = [215, 330, 445];
  const LANES_B = [185, 278, 372, 465];

  const FOOD_TYPES = ['sausage', 'fish', 'steak', 'drumstick'];

  class ChefGame {
    constructor() {
      this.screenEl = document.getElementById('screen-chef');
      this.canvas = document.getElementById('ch-canvas');
      this.ctx = this.canvas.getContext('2d');

      this.scoreEl = document.getElementById('ch-score');
      this.bestEl = document.getElementById('ch-best');
      this.heatEl = document.getElementById('ch-heat');
      this.heatBox = this.heatEl.closest('.heat-box');
      this.missLeds = Array.from(document.querySelectorAll('#hud-misses .miss-led'));
      this.missWrap = document.getElementById('ch-misses');

      this.btnModeA = document.getElementById('btn-ch-mode-a');
      this.btnModeB = document.getElementById('btn-ch-mode-b');
      this.btnStyle = document.getElementById('btn-ch-style');
      this.btnSound = document.getElementById('btn-ch-sound');
      this.btnPause = document.getElementById('btn-ch-pause');
      this.btnReset = document.getElementById('btn-ch-reset');
      this.btnLeft = document.getElementById('btn-ch-left');
      this.btnRight = document.getElementById('btn-ch-right');

      this.overlayEl = document.getElementById('ch-overlay');
      this.overlayBanner = document.getElementById('ch-overlay-banner');
      this.overlayTitle = document.getElementById('ch-overlay-title');
      this.overlayNote = document.getElementById('ch-overlay-note');
      this.ovModeEl = document.getElementById('ch-ov-mode');
      this.ovScoreEl = document.getElementById('ch-ov-score');
      this.btnStartA = document.getElementById('btn-ch-start-a');
      this.btnStartB = document.getElementById('btn-ch-start-b');

      this.installModal = null;
      this.btnInstall = null;

      this.mode = 'A'; // 'A' (3 foods) | 'B' (4 foods)
      this.style = localStorage.getItem('chef_style') === 'classic' ? 'classic' : 'modern';
      this.status = 'idle'; // 'idle' | 'playing' | 'paused' | 'miss' | 'gameover'
      this.score = 0;
      this.bestA = parseInt(localStorage.getItem('chef_best_A') || '0', 10) || 0;
      this.bestB = parseInt(localStorage.getItem('chef_best_B') || '0', 10) || 0;
      this.misses = 0;
      this.streak = 0;
      this.milestone200 = false;
      this.milestone500 = false;

      // Chef state
      this.chefLane = 1;
      this.chefX = LANES_A[1];
      this.chefVelX = 0;
      this.chefFacing = 1;
      this.panKick = 0; // 0..1 upward flip animation

      // Entities & FX
      this.foods = [];
      this.particles = [];
      this.popups = [];
      this.nextLaunchQueue = [];

      // Cat (top-left shelf fork mischief)
      this.cat = {
        state: 'idle', // 'idle' | 'telegraph' | 'holding' | 'retract'
        timer: 0,
        cooldown: 9.0,
        forkExt: 0,
        heldFood: null,
        holdDuration: 1.35
      };

      // Mouse (bottom-left floor food stealer)
      this.mouse = {
        active: false,
        phase: 'out', // 'out' | 'back'
        x: 52,
        targetX: 215,
        foodType: 'sausage'
      };

      // Kettle steam milestone celebration
      this.kettleTimer = 0;
      this.missPauseTimer = 0;
      this.time = 0;
      this.lastFrame = performance.now();

      this._bindUI();
      this._syncSoundBtn();
      this._syncStyleBtn();
      this._syncModeButtons();
      this._updateHUD();
      this._resize();
      this._setupIdleScene();
      this._startLoop();
    }

    get lanes() {
      return this.mode === 'B' ? LANES_B : LANES_A;
    }

    get currentBest() {
      return this.mode === 'B' ? this.bestB : this.bestA;
    }

    _bindUI() {
      // Unlock iOS audio on first gesture
      const unlockOnce = () => {
        window.ChefSFX.unlock();
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('touchstart', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce, { passive: true });
      window.addEventListener('touchstart', unlockOnce, { passive: true });
      window.addEventListener('keydown', unlockOnce);

      // Left / Right tactile paddles (pointerdown = zero latency on iOS!)
      const bindPaddle = (btn, dir) => {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          window.ChefSFX.unlock();
          btn.classList.add('pressed');
          if (this.status === 'idle' || this.status === 'gameover') {
            this.startGame(this.mode);
            return;
          }
          if (this.status === 'paused') {
            this.togglePause();
            return;
          }
          this.moveChef(dir);
        });
        const release = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
      };
      bindPaddle(this.btnLeft, -1);
      bindPaddle(this.btnRight, 1);

      // Direct tap on canvas snaps chef cleanly to tapped lane!
      this.canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        window.ChefSFX.unlock();
        if (this.status === 'idle' || this.status === 'gameover') {
          this.startGame(this.mode);
          return;
        }
        if (this.status !== 'playing') return;
        const rect = this.canvas.getBoundingClientRect();
        const scale = Math.min(rect.width / VW, rect.height / VH);
        const offsetX = (rect.width - VW * scale) / 2;
        const vx = (e.clientX - rect.left - offsetX) / scale;

        // Pick closest lane
        let bestIdx = 0;
        let bestDist = Infinity;
        this.lanes.forEach((lx, i) => {
          const d = Math.abs(vx - lx);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        });
        this.setChefLane(bestIdx);
      });

      // Mode switchers
      this.btnModeA.addEventListener('click', () => {
        window.ChefSFX.unlock();
        this.startGame('A');
      });
      this.btnModeB.addEventListener('click', () => {
        window.ChefSFX.unlock();
        this.startGame('B');
      });

      this.btnStartA.addEventListener('click', () => {
        window.ChefSFX.unlock();
        this.startGame('A');
      });
      this.btnStartB.addEventListener('click', () => {
        window.ChefSFX.unlock();
        this.startGame('B');
      });

      this.btnPause.addEventListener('click', () => this.togglePause());
      this.btnReset.addEventListener('click', () => {
        window.ChefSFX.unlock();
        this.startGame(this.mode);
      });

      if (this.btnStyle) {
        this.btnStyle.addEventListener('click', () => {
          window.ChefSFX.unlock();
          this.style = this.style === 'classic' ? 'modern' : 'classic';
          localStorage.setItem('chef_style', this.style);
          window.ChefSFX.setStyle(this.style);
          this._syncStyleBtn();
        });
      }

      

      // iOS Add to Home Screen modal
      const isStandalone = window.navigator.standalone === true ||
        window.matchMedia('(display-mode: standalone)').matches;
      if (isStandalone && this.btnInstall) {
        this.btnInstall.classList.add('hidden');
      }
      if (this.btnInstall) {
        this.btnInstall.addEventListener('click', () => this.installModal.classList.remove('hidden'));
      }
      

      // Keyboard controls
      window.addEventListener('keydown', (e) => {
        if (!this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') {
          e.preventDefault();
          this.btnLeft.classList.add('pressed');
          if (this.status === 'playing') this.moveChef(-1);
        } else if (k === 'arrowright' || k === 'd') {
          e.preventDefault();
          this.btnRight.classList.add('pressed');
          if (this.status === 'playing') this.moveChef(1);
        } else if (k >= '1' && k <= '4') {
          const idx = parseInt(k, 10) - 1;
          if (idx < this.lanes.length && this.status === 'playing') {
            this.setChefLane(idx);
          }
        } else if (k === 'p' || k === ' ') {
          if (this.status === 'playing' || this.status === 'paused') {
            e.preventDefault();
            this.togglePause();
          }
        } else if (k === 'r') {
          this.startGame(this.mode);
        } else if (k === 'enter') {
          if (this.status === 'idle' || this.status === 'gameover') {
            this.startGame(this.mode);
          } else if (this.status === 'paused') {
            this.togglePause();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (!this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') this.btnLeft.classList.remove('pressed');
        if (k === 'arrowright' || k === 'd') this.btnRight.classList.remove('pressed');
      });

      window.addEventListener('resize', () => this._resize());

      // Service worker registration
      
    }

    _resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = rect.width;
      this.ch = rect.height;
    }

    _syncSoundBtn() {
      const muted = window.ChefSFX.muted;
      if (this.btnSound) { this.btnSound.classList.toggle('is-muted', muted); }
    }

    _syncStyleBtn() {
      if (!this.btnStyle) return;
      this.btnStyle.textContent = this.style === 'classic' ? 'MODERN' : 'CLASSIC';
      this.btnStyle.classList.toggle('is-active', this.style === 'classic');
      window.ChefSFX.setStyle(this.style);
    }

    _syncModeButtons() {
      this.btnModeA.classList.toggle('active', this.mode === 'A');
      this.btnModeA.setAttribute('aria-selected', String(this.mode === 'A'));
      this.btnModeB.classList.toggle('active', this.mode === 'B');
      this.btnModeB.setAttribute('aria-selected', String(this.mode === 'B'));
    }

    _setupIdleScene() {
      // Static inviting preview positions behind the initial start card
      this.chefLane = 1;
      this.chefX = this.lanes[1];
      this.foods = [
        { lane: 0, type: 'sausage', y: 148, vy: 0, g: 520, angle: -0.35, vAngle: 0, flips: 2, state: 'air' },
        { lane: 1, type: 'fish',    y: 96,  vy: 0, g: 520, angle: 0.25,  vAngle: 0, flips: 4, state: 'air' },
        { lane: 2, type: 'steak',   y: 175, vy: 0, g: 520, angle: 0.5,   vAngle: 0, flips: 1, state: 'air' }
      ];
    }

    /* ---------------- GAME LIFECYCLE ---------------- */

    startGame(mode = 'A') {
      this.mode = mode === 'B' ? 'B' : 'A';
      this.status = 'playing';
      this.score = 0;
      this.misses = 0;
      this.streak = 0;
      this.milestone200 = false;
      this.milestone500 = false;

      this.chefLane = Math.floor(this.lanes.length / 2);
      this.chefX = this.lanes[this.chefLane];
      this.chefVelX = 0;
      this.panKick = 0;

      this.foods = [];
      this.particles = [];
      this.popups = [];
      this.kettleTimer = 0;
      this.missPauseTimer = 0;

      this.cat = {
        state: 'idle',
        timer: 0,
        cooldown: this.mode === 'B' ? 7.5 : 10.0,
        forkExt: 0,
        heldFood: null,
        holdDuration: 1.3
      };
      this.mouse.active = false;

      // Stagger initial food launches cleanly so player immediately gets into rhythm
      this.nextLaunchQueue = [];
      const count = this.lanes.length;
      for (let i = 0; i < count; i++) {
        this.nextLaunchQueue.push({
          lane: i,
          type: FOOD_TYPES[i],
          delay: 0.35 + i * (this.mode === 'B' ? 0.85 : 1.05)
        });
      }

      this.overlayEl.classList.add('hidden');
      this.overlayBanner.classList.remove('gameover');
      this.btnPause.textContent = 'PAUSE';
      this.btnPause.classList.remove('is-active');

      this._syncModeButtons();
      this._updateHUD();
      window.ChefSFX.playBell();
    }

    togglePause() {
      if (this.status === 'playing') {
        this.status = 'paused';
        this.btnPause.textContent = 'RESUME';
        this.btnPause.classList.add('is-active');
        this.overlayBanner.classList.remove('gameover');
        this.overlayTitle.textContent = 'PAUSED';
        this.ovModeEl.textContent = this.mode === 'B' ? 'GAME B (4)' : 'GAME A (3)';
        this.ovScoreEl.textContent = String(this.score).padStart(4, '0');
        this.overlayNote.textContent = 'PRESS PAUSE OR ANY PADDLE TO RESUME.';
        this.overlayEl.classList.remove('hidden');
      } else if (this.status === 'paused') {
        this.status = 'playing';
        this.btnPause.textContent = 'PAUSE';
        this.btnPause.classList.remove('is-active');
        this.overlayEl.classList.add('hidden');
      }
    }

    moveChef(delta) {
      const next = Math.max(0, Math.min(this.lanes.length - 1, this.chefLane + delta));
      if (next !== this.chefLane) {
        this.chefFacing = delta > 0 ? 1 : -1;
        this.chefLane = next;
        window.ChefSFX.playStep();
      }
    }

    setChefLane(idx) {
      const clamped = Math.max(0, Math.min(this.lanes.length - 1, idx));
      if (clamped !== this.chefLane) {
        this.chefFacing = clamped > this.chefLane ? 1 : -1;
        this.chefLane = clamped;
        window.ChefSFX.playStep();
      }
    }

    /* ---------------- FAIR PARABOLIC PHYSICS & SCHEDULER ---------------- */

    _getGravity() {
      // Smooth progressive tempo ramp (dips gently after each 100 pts like Game & Watch!)
      const isB = this.mode === 'B';
      const baseG = isB ? 415 : 355;
      const tier = Math.floor(this.score / 100);
      const cycle = this.score % 100;
      return Math.min(isB ? 720 : 620, baseG + tier * 38 + cycle * 1.9);
    }

    _estimateRemainingLandingTime(food) {
      if (food.state !== 'air') return 99;
      const dy = PAN_Y - food.y;
      if (dy <= 0 && food.vy >= 0) return 0;
      const disc = food.vy * food.vy + 2 * food.g * Math.max(0, dy);
      return (-food.vy + Math.sqrt(disc)) / food.g;
    }

    _computeFairLaunchVelocity(lane, g) {
      // Target flight height between APEX_MIN_Y + 8 and APEX_MIN_Y + 62
      const baseHeight = (PAN_Y - APEX_MIN_Y) * (0.76 + Math.random() * 0.22);
      let vy = -Math.sqrt(2 * g * baseHeight);

      // Compute landing time for this launch and ensure fair spacing from other lanes!
      const minGap = this.mode === 'B' ? 0.34 : 0.40;
      const otherTimes = this.foods
        .filter((f) => f.lane !== lane && f.state === 'air')
        .map((f) => this._estimateRemainingLandingTime(f));

      for (let attempt = 0; attempt < 6; attempt++) {
        const flightTime = (-2 * vy) / g;
        const tooClose = otherTimes.some((t) => Math.abs(t - flightTime) < minGap);
        if (!tooClose) break;
        // Nudge slightly higher or lower within comfortable kitchen bounds
        vy *= attempt % 2 === 0 ? 1.09 : 0.93;
        const maxVy = -Math.sqrt(2 * g * (PAN_Y - 46));
        const minVy = -Math.sqrt(2 * g * (PAN_Y - 155));
        vy = Math.max(maxVy, Math.min(minVy, vy));
      }
      return vy;
    }

    _spawnFood(lane, type) {
      const g = this._getGravity();
      const vy = this._computeFairLaunchVelocity(lane, g);
      this.foods.push({
        lane,
        type,
        y: PAN_Y - 12,
        vy,
        g,
        angle: (Math.random() - 0.5) * 0.6,
        vAngle: (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 2.2),
        flips: 0,
        state: 'air'
      });
      this._spawnParticles(this.lanes[lane], PAN_Y - 6, '#ECEEF0', 5, 'steam');
    }

    /* ---------------- UPDATE LOOP ---------------- */

    onActivate() {
      if (window.SoundFX) window.ChefSFX.muted = window.SoundFX.muted;
      this._resize();
    }

    onDeactivate() {
      if (this.status === 'playing') this.togglePause();
    }

    renderMenuPreview() {
      const c = document.getElementById('menu-chef-preview');
      if (!c) return;
      const ctx = c.getContext('2d');
      ctx.save();
      const cw = c.width, ch = c.height;
      ctx.fillStyle = '#15181C'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      const prevStyle = this.style;
      this._renderClassic(ctx);
      this.style = prevStyle;
      ctx.restore();
    }

    _startLoop() {
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        if (this.screenEl.classList.contains('active')) { this._update(dt); this._render(); }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    _update(dt) {
      // Smooth spring-damped chef slide
      const targetX = this.lanes[this.chefLane];
      const dx = targetX - this.chefX;
      this.chefVelX = dx * 22;
      this.chefX += dx * Math.min(1, dt * 24);
      if (Math.abs(dx) < 0.4) this.chefX = targetX;

      if (this.panKick > 0) {
        this.panKick = Math.max(0, this.panKick - dt * 5.5);
      }

      if (this.kettleTimer > 0) {
        this.kettleTimer = Math.max(0, this.kettleTimer - dt);
        if (Math.random() < dt * 18) {
          this._spawnParticles(575, 250, '#ECEEF0', 1, 'steam');
        }
      }

      this._updateParticles(dt);
      this._updatePopups(dt);

      if (this.status === 'miss') {
        this._updateMissSequence(dt);
        return;
      }

      if (this.status !== 'playing') return;

      // Process initial staggered launch queue
      for (let i = this.nextLaunchQueue.length - 1; i >= 0; i--) {
        const item = this.nextLaunchQueue[i];
        item.delay -= dt;
        if (item.delay <= 0) {
          this._spawnFood(item.lane, item.type);
          this.nextLaunchQueue.splice(i, 1);
        }
      }

      // Update mischievous Cat
      this._updateCat(dt);

      // Update foods in flight
      for (const food of this.foods) {
        if (food.state === 'cat_held') {
          food.angle = Math.sin(this.time * 8) * 0.14;
          continue;
        }
        if (food.state !== 'air') continue;

        const prevY = food.y;
        food.vy += food.g * dt;
        food.y += food.vy * dt;
        food.angle += food.vAngle * dt;

        // Soft ceiling bounce safety
        if (food.y < 36) {
          food.y = 36;
          food.vy = Math.abs(food.vy) * 0.4;
        }

        // Check Cat snag on Lane 0 near apex
        if (
          this.cat.state === 'telegraph' &&
          food.lane === 0 &&
          food.y < 145 &&
          food.vy > -70 && food.vy < 130
        ) {
          this.cat.state = 'holding';
          this.cat.timer = 0;
          this.cat.heldFood = food;
          this.cat.holdDuration = 1.05 + Math.random() * 0.55;
          food.state = 'cat_held';
          food.vy = 0;
          window.ChefSFX.playCatSnag();
          this._spawnParticles(this.lanes[0], food.y, '#F5B700', 7, 'spark');
          continue;
        }

        // Check Skillet Catch!
        if (food.vy > 0 && prevY <= PAN_Y + 12 && food.y >= PAN_Y - 8 && food.y <= PAN_Y + 24) {
          if (this.chefLane === food.lane) {
            this._handleCatch(food);
            continue;
          }
        }

        // Check Floor Miss!
        if (food.y >= FLOOR_Y) {
          food.y = FLOOR_Y;
          food.state = 'splatted';
          this._triggerMiss(food);
          return;
        }
      }
    }

    _updateCat(dt) {
      const cat = this.cat;
      if (cat.state === 'idle') {
        cat.forkExt = Math.max(0, cat.forkExt - dt * 4);
        if (this.score >= 3) {
          cat.cooldown -= dt;
          if (cat.cooldown <= 0) {
            cat.state = 'telegraph';
            cat.timer = 0;
          }
        }
      } else if (cat.state === 'telegraph') {
        cat.forkExt = Math.min(0.65, cat.forkExt + dt * 3.2);
        cat.timer += dt;
        if (cat.timer > 4.2) {
          // Cancel if nothing passed through apex
          cat.state = 'idle';
          cat.cooldown = 6.5;
        }
      } else if (cat.state === 'holding') {
        cat.forkExt = Math.min(1, cat.forkExt + dt * 5);
        cat.timer += dt;
        if (cat.heldFood) {
          cat.heldFood.y = 118 + Math.sin(this.time * 7) * 2.5;
        }
        if (cat.timer >= cat.holdDuration) {
          // Release cleanly when safe from landing collision
          const otherLandingSoon = this.foods.some(
            (f) => f !== cat.heldFood && f.state === 'air' && this._estimateRemainingLandingTime(f) < 0.72 && this._estimateRemainingLandingTime(f) > 0.35
          );
          if (!otherLandingSoon || cat.timer >= cat.holdDuration + 0.55) {
            if (cat.heldFood) {
              cat.heldFood.state = 'air';
              cat.heldFood.g = this._getGravity();
              cat.heldFood.vy = 20;
              cat.heldFood = null;
            }
            cat.state = 'retract';
            cat.timer = 0;
            window.ChefSFX.playCatDrop();
          }
        }
      } else if (cat.state === 'retract') {
        cat.forkExt = Math.max(0, cat.forkExt - dt * 3.8);
        if (cat.forkExt <= 0) {
          cat.state = 'idle';
          cat.cooldown = (this.mode === 'B' ? 7.5 : 10.5) + Math.random() * 5.0;
        }
      }
    }

    _handleCatch(food) {
      food.flips++;
      food.y = PAN_Y - 6;
      food.g = this._getGravity();
      food.vy = this._computeFairLaunchVelocity(food.lane, food.g);
      food.vAngle = (Math.random() > 0.5 ? 1 : -1) * (3.6 + Math.random() * 2.8);

      this.panKick = 1.0;
      this.streak++;

      const heatMult = this.streak >= 20 ? 2 : 1;
      const isGolden = heatMult === 2;
      const prevScore = this.score;
      this.score += heatMult;

      // Save high score
      if (this.mode === 'B') {
        if (this.score > this.bestB) {
          this.bestB = this.score; localStorage.setItem('chef_best_B', String(this.bestB)); if (window.updateMenuStats) window.updateMenuStats();
        }
      } else {
        if (this.score > this.bestA) {
          this.bestA = this.score; localStorage.setItem('chef_best_A', String(this.bestA)); if (window.updateMenuStats) window.updateMenuStats();
        }
      }

      // Authentic Nintendo Chef 200 & 500 point miss-clear milestones!
      if (!this.milestone200 && prevScore < 200 && this.score >= 200) {
        this.milestone200 = true;
        this.misses = 0;
        this.kettleTimer = 2.4;
        window.ChefSFX.playMilestone();
        this.popups.push({ x: VW / 2, y: 120, text: '200 CLEAR!', color: '#3B9B63', life: 1.4, maxLife: 1.4 });
      } else if (!this.milestone500 && prevScore < 500 && this.score >= 500) {
        this.milestone500 = true;
        this.misses = 0;
        this.kettleTimer = 2.8;
        window.ChefSFX.playMilestone();
        this.popups.push({ x: VW / 2, y: 120, text: '500 CLEAR!', color: '#3B9B63', life: 1.4, maxLife: 1.4 });
      }

      const lx = this.lanes[food.lane];
      window.ChefSFX.playFlip(food.lane, this.streak, isGolden);
      this._spawnParticles(lx, PAN_Y - 4, isGolden ? '#F5B700' : '#E8C06A', isGolden ? 10 : 6, 'spark');
      this._spawnParticles(lx, PAN_Y - 12, '#ECEEF0', 4, 'steam');
      this.popups.push({
        x: lx,
        y: PAN_Y - 26,
        text: `+${heatMult}`,
        color: isGolden ? '#F5B700' : '#ECEEF0',
        life: 0.65,
        maxLife: 0.65
      });

      this._updateHUD();
    }

    _triggerMiss(food) {
      this.status = 'miss';
      this.misses++;
      this.streak = 0;
      this.missPauseTimer = 0;

      // Release cat if holding anything
      if (this.cat.heldFood) {
        this.cat.heldFood.state = 'air';
        this.cat.heldFood = null;
      }
      this.cat.state = 'idle';
      this.cat.forkExt = 0;

      // Launch Kitchen Mouse from bottom-left hole to steal the dropped food!
      this.mouse = {
        active: true,
        phase: 'out',
        x: 56,
        targetX: this.lanes[food.lane],
        foodType: food.type,
        missedFood: food
      };

      this._spawnParticles(this.lanes[food.lane], FLOOR_Y, '#DC3E36', 9, 'spark');
      window.ChefSFX.playMiss();
      this._updateHUD();
    }

    _updateMissSequence(dt) {
      this.missPauseTimer += dt;
      const m = this.mouse;
      if (m.active) {
        const speed = 520;
        if (m.phase === 'out') {
          m.x += speed * dt;
          if (m.x >= m.targetX) {
            m.x = m.targetX;
            m.phase = 'back';
            if (m.missedFood) m.missedFood.state = 'stolen';
          }
        } else {
          m.x -= speed * 1.15 * dt;
          if (m.x <= 52) {
            m.x = 52;
            m.active = false;
          }
        }
      }

      if (!m.active && this.missPauseTimer >= 0.85) {
        if (this.misses >= 3) {
          this._triggerGameOver();
        } else {
          // Re-launch the stolen food cleanly and gently lift other low foods so resume is fair!
          const missed = m.missedFood;
          if (missed) {
            missed.state = 'air';
            missed.y = PAN_Y - 12;
            missed.g = this._getGravity();
            missed.vy = this._computeFairLaunchVelocity(missed.lane, missed.g);
            missed.flips = 0;
          }
          for (const f of this.foods) {
            if (f !== missed && f.state === 'air' && f.y > 220 && f.vy > 0) {
              f.vy = -Math.abs(f.vy) * 0.85 - 120;
            }
          }
          this.status = 'playing';
        }
      }
    }

    _triggerGameOver() {
      this.status = 'gameover';
      window.ChefSFX.playGameOver();
      this.overlayBanner.classList.add('gameover');
      this.overlayTitle.textContent = 'SERVICE OVER';
      this.ovModeEl.textContent = this.mode === 'B' ? 'GAME B (4)' : 'GAME A (3)';
      this.ovScoreEl.textContent = String(this.score).padStart(4, '0');
      this.overlayNote.textContent = `BEST: ${String(this.currentBest).padStart(4, '0')} â€” TAP BELOW TO PLAY AGAIN.`;
      this.overlayEl.classList.remove('hidden');
    }

    _updateHUD() {
      this.scoreEl.textContent = String(this.score).padStart(4, '0');
      this.bestEl.textContent = String(this.currentBest).padStart(4, '0');

      const mult = this.streak >= 20 ? '2X' : (this.streak >= 10 ? 'HOT' : '1X');
      this.heatEl.textContent = mult;
      this.heatBox.classList.toggle('hot', this.streak >= 10 && this.streak < 20);
      this.heatBox.classList.toggle('max', this.streak >= 20);

      this.missLeds.forEach((led, i) => {
        led.classList.toggle('lit', i < this.misses);
      });
      this.missWrap.setAttribute('aria-label', `Misses: ${this.misses} of 3`);
    }

    /* ---------------- PARTICLES & POPUPS ---------------- */

    _spawnParticles(x, y, color, count, kind) {
      for (let i = 0; i < count; i++) {
        const ang = kind === 'steam'
          ? -Math.PI / 2 + (Math.random() - 0.5) * 0.9
          : -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const spd = kind === 'steam' ? 35 + Math.random() * 45 : 80 + Math.random() * 140;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 24,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          g: kind === 'steam' ? -35 : 340,
          size: kind === 'steam' ? 5 + Math.random() * 5 : 2.5 + Math.random() * 3,
          color,
          kind,
          life: kind === 'steam' ? 0.55 : 0.4,
          maxLife: kind === 'steam' ? 0.55 : 0.4
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }

    _updatePopups(dt) {
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
    }

    /* ---------------- MODERN 2D KITCHEN RENDERER ---------------- */

    _render() {
      const ctx = this.ctx;
      const cw = this.cw || VW;
      const ch = this.ch || VH;

      ctx.fillStyle = this.style === 'classic' ? '#9EADAA' : '#15181C';
      ctx.fillRect(0, 0, cw, ch);

      const scale = Math.min(cw / VW, ch / VH);
      const ox = (cw - VW * scale) / 2;
      const oy = (ch - VH * scale) / 2;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      // Clip cleanly to kitchen viewport
      ctx.beginPath();
      ctx.rect(0, 0, VW, VH);
      ctx.clip();

      if (this.style === 'classic') {
        this._renderClassic(ctx);
      } else {
        this._drawKitchenBackdrop(ctx);
        this._drawLaneGuides(ctx);
        this._drawLeftStationAndCat(ctx);
        this._drawRightStationAndKettle(ctx);
        this._drawChef(ctx);
        this._drawFoods(ctx);
        this._drawMouse(ctx);
        this._drawParticlesAndPopups(ctx);
      }

      ctx.restore();
    }

    /* ---------------- 1981 NINTENDO GAME & WATCH FP-24 LCD RENDERER ---------------- */

    _renderClassic(ctx) {
      const LCD_INK = '#111615';
      const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
      const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';

      // 1. Reflective brushed sage-grey LCD backing
      const grad = ctx.createLinearGradient(0, 0, VW, VH);
      grad.addColorStop(0, '#BCCAC6');
      grad.addColorStop(0.55, '#ABB9B5');
      grad.addColorStop(1, '#9BA9A5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VW, VH);

      // Faint diagonal LCD polarizer texture lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let x = -VH; x < VW; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + VH, VH);
        ctx.stroke();
      }

      // 2. Printed overlay: Terracotta perspective floor lines
      ctx.strokeStyle = '#B85318';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 314);
      ctx.lineTo(VW, 314);
      ctx.stroke();
      [340, 368].forEach((fy) => {
        ctx.beginPath();
        ctx.moveTo(0, fy);
        ctx.lineTo(VW, fy);
        ctx.stroke();
      });
      for (let i = -2; i <= 9; i++) {
        const topX = 68 * i;
        const botX = VW / 2 + (topX - VW / 2) * 1.55;
        ctx.beginPath();
        ctx.moveTo(topX, 314);
        ctx.lineTo(botX, VH);
        ctx.stroke();
      }

      // 3. Left printed brick counter + black toaster silhouette + green woven cat basket
      this._drawClassicBricks(ctx, 0, 260, 82, 54);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 254, 86, 6);
      // Toaster silhouette on left counter
      ctx.fillRect(18, 226, 44, 28);
      ctx.fillStyle = '#ABB9B5';
      ctx.fillRect(24, 232, 8, 12);
      // Shelf upright & ledge for green basket
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 174, 92, 6);
      ctx.fillRect(6, 180, 6, 74);

      // 4. Right printed brick stove + red kettle + brown shelf + red pot + hanging dark skillets
      this._drawClassicBricks(ctx, 558, 260, 82, 54);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(554, 254, 86, 6);

      const rattle = this.kettleTimer > 0 ? Math.sin(this.time * 48) * 2.5 : 0;
      ctx.save();
      ctx.translate(596 + rattle, 254);
      ctx.fillStyle = '#A81E1E';
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-15, -28);
      ctx.lineTo(15, -28);
      ctx.lineTo(22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-28, -28);
      ctx.lineTo(-22, -30);
      ctx.lineTo(-12, -18);
      ctx.fill();
      ctx.strokeStyle = '#A81E1E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -28, 13, Math.PI, 0);
      ctx.stroke();
      ctx.restore();

      // Upper-right brown shelf & red Dutch oven pot
      ctx.fillStyle = '#B85318';
      ctx.fillRect(548, 136, 92, 9);
      ctx.fillStyle = '#A81E1E';
      ctx.fillRect(566, 106, 48, 30);
      ctx.fillRect(561, 101, 58, 6);
      ctx.fillRect(586, 96, 8, 5);

      // Hanging black skillets
      ctx.fillStyle = LCD_INK;
      [568, 604].forEach((px, i) => {
        ctx.fillRect(px - 2, 145, 4, 34 + i * 5);
        ctx.beginPath();
        ctx.ellipse(px, 198 + i * 5, 11, 21, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 5. Ghost 7-segment score & active score in upper-left (just like the reference image!)
      this._drawClassicSevenSeg(ctx, '8888', 58, 28, 19, 34, LCD_GHOST);
      this._drawClassicSevenSeg(ctx, String(this.score).padStart(4, ' '), 58, 28, 19, 34, LCD_INK);

      // Ghost miss indicator
      if (this.misses > 0) {
        ctx.font = '900 13px monospace';
        ctx.fillStyle = LCD_INK;
        ctx.fillText('MISS ' + 'â—'.repeat(this.misses), 58, 82);
      }

      // 6. Grinning black LCD Cat in the green woven basket
      const drawCat = (ox, oy, fill, active) => {
        ctx.save();
        ctx.translate(58 + ox, 136 + oy);
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.beginPath();
        ctx.moveTo(-16, -8); ctx.lineTo(-24, -32); ctx.lineTo(-2, -18);
        ctx.moveTo(10, -14); ctx.lineTo(22, -32); ctx.lineTo(18, -8);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -4, 24, 18, -0.1, 0, Math.PI * 2);
        ctx.fill();
        // Big white toothy grin & wide eyes when active
        if (active) {
          ctx.fillStyle = '#ABB9B5';
          ctx.fillRect(-10, -12, 6, 5);
          ctx.fillRect(4, -12, 6, 5);
          ctx.fillRect(-12, 0, 24, 8);
          ctx.strokeStyle = LCD_INK;
          ctx.lineWidth = 1.5;
          [-6, 0, 6].forEach((tx) => {
            ctx.beginPath();
            ctx.moveTo(tx, 0);
            ctx.lineTo(tx, 8);
            ctx.stroke();
          });
        }
        // Long diagonal fork
        const ext = active ? Math.max(0.55, this.cat.forkExt) : 0.45;
        const fx = 22 + ext * 110;
        const fy = 4 + ext * 38;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(14, 2);
        ctx.lineTo(fx, fy);
        ctx.stroke();
        ctx.lineWidth = 2.5;
        [-4, 0, 4].forEach((t) => {
          ctx.beginPath();
          ctx.moveTo(fx - 2, fy + t);
          ctx.lineTo(fx + 10, fy + t + 3);
          ctx.stroke();
        });
        ctx.restore();
      };
      drawCat(2, 2, LCD_SHADOW, false);
      drawCat(0, 0, LCD_INK, true);

      // Green woven basket foreground
      ctx.fillStyle = '#28822E';
      ctx.beginPath();
      ctx.roundRect(10, 146, 70, 28, 8);
      ctx.fill();
      ctx.strokeStyle = '#ABB9B5';
      ctx.lineWidth = 2;
      for (let bx = 22; bx < 78; bx += 12) {
        ctx.beginPath();
        ctx.moveTo(bx, 146);
        ctx.lineTo(bx - 10, 174);
        ctx.moveTo(bx - 10, 146);
        ctx.lineTo(bx, 174);
        ctx.stroke();
      }

      // 7. Classic black LCD Chef silhouette
      const cx = this.chefX;
      const panLift = Math.sin(this.panKick * Math.PI) * 16;
      const drawClassicChef = (ox, oy, fill, active) => {
        ctx.save();
        ctx.translate(cx + ox, FLOOR_Y + oy);
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineCap = 'round';

        // Running legs
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-6, -28); ctx.lineTo(-22, -4);
        ctx.moveTo(8, -28);  ctx.lineTo(14, -2);
        ctx.stroke();

        // Apron body
        ctx.beginPath();
        ctx.moveTo(-12, -74);
        ctx.lineTo(12, -74);
        ctx.lineTo(22, -26);
        ctx.lineTo(-18, -26);
        ctx.closePath();
        ctx.fill();

        // Left hand raised
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-10, -68);
        ctx.lineTo(-28, -58);
        ctx.stroke();

        // Head & open-mouth cartoon grin
        ctx.beginPath();
        ctx.arc(0, -90, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(10, -96, 12, 8); // classic nose!

        // Puffy Chef toque
        ctx.beginPath();
        ctx.roundRect(-15, -118, 30, 16, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-9, -119, 10, 0, Math.PI * 2);
        ctx.arc(2, -123, 12, 0, Math.PI * 2);
        ctx.arc(12, -118, 9, 0, Math.PI * 2);
        ctx.fill();

        if (active) {
          ctx.fillStyle = '#ABB9B5';
          ctx.beginPath();
          ctx.arc(2, -96, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-10, -88, 12, 8);
          // White apron cutout line
          ctx.strokeStyle = '#ABB9B5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4, -68); ctx.lineTo(-8, -32);
          ctx.stroke();
        }

        // Frying pan held out directly in the lane!
        ctx.fillStyle = fill;
        ctx.fillRect(-36, -(FLOOR_Y - PAN_Y) - 4 - panLift, 72, 9);
        ctx.fillRect(32, -(FLOOR_Y - PAN_Y) - 2 - panLift, 20, 5);
        ctx.restore();
      };
      drawClassicChef(3, 3, LCD_SHADOW, false);
      drawClassicChef(0, 0, LCD_INK, true);

      // 8. Classic black LCD Food silhouettes
      for (const food of this.foods) {
        if (food.state === 'stolen') continue;
        const x = this.lanes[food.lane];
        const y = food.y;
        const drawFood = (ox, oy, fill) => {
          ctx.save();
          ctx.translate(x + ox, y + oy);
          ctx.rotate(food.angle);
          ctx.fillStyle = fill;
          if (food.type === 'sausage') {
            ctx.beginPath();
            ctx.arc(-10, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
            ctx.quadraticCurveTo(0, -10, 12, -4);
            ctx.arc(12, 0, 7, Math.PI * 1.5, Math.PI * 0.5);
            ctx.quadraticCurveTo(0, 4, -10, 7);
            ctx.fill();
          } else if (food.type === 'fish') {
            ctx.beginPath();
            ctx.ellipse(2, 0, 18, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-14, 0); ctx.lineTo(-26, -10); ctx.lineTo(-26, 10); ctx.closePath();
            ctx.fill();
          } else if (food.type === 'steak') {
            ctx.beginPath();
            ctx.roundRect(-18, -11, 36, 22, 9);
            ctx.fill();
          } else {
            ctx.fillRect(-20, -3, 16, 6);
            ctx.beginPath();
            ctx.ellipse(7, 0, 15, 11, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        };
        drawFood(2.5, 2.5, LCD_SHADOW);
        drawFood(0, 0, LCD_INK);
      }

      // 9. Classic bottom-left Mouse silhouette holding a tiny fork
      const mx = this.mouse.active ? this.mouse.x : 46;
      const drawClassicMouse = (ox, oy, fill, active) => {
        ctx.save();
        ctx.translate(mx + ox, 362 + oy);
        if (this.mouse.active && this.mouse.phase === 'back') ctx.scale(-1, 1);
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 3;
        // Curly tail
        ctx.beginPath();
        ctx.moveTo(-12, -4);
        ctx.quadraticCurveTo(-28, -22, -18, -32);
        ctx.stroke();
        // Body & ears
        ctx.beginPath();
        ctx.ellipse(0, -10, 14, 10, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(8, -22, 8, 0, Math.PI * 2);
        ctx.arc(-2, -24, 7, 0, Math.PI * 2);
        ctx.fill();
        // Snout & little fork
        ctx.beginPath();
        ctx.ellipse(16, -16, 8, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        if (active) {
          ctx.fillStyle = '#ABB9B5';
          ctx.fillRect(6, -18, 3, 3);
        }
        ctx.restore();
      };
      drawClassicMouse(2, 2, LCD_SHADOW, false);
      drawClassicMouse(0, 0, LCD_INK, true);
    }

    _drawClassicBricks(ctx, x, y, w, h) {
      ctx.fillStyle = '#A8421B';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#ABB9B5';
      ctx.lineWidth = 2;
      for (let ry = y + 13; ry < y + h; ry += 13) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + w, ry);
        ctx.stroke();
      }
      let r = 0;
      for (let ry = y; ry < y + h; ry += 13) {
        const off = (r % 2) * 11;
        for (let rx = x + off; rx < x + w; rx += 22) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx, Math.min(y + h, ry + 13));
          ctx.stroke();
        }
        r++;
      }
    }

    _drawClassicSevenSeg(ctx, str, x, y, w, h, color) {
      const MAP = {
        0: [1,1,1,1,1,1,0], 1: [0,1,1,0,0,0,0], 2: [1,1,0,1,1,0,1],
        3: [1,1,1,1,0,0,1], 4: [0,1,1,0,0,1,1], 5: [1,0,1,1,0,1,1],
        6: [1,0,1,1,1,1,1], 7: [1,1,1,0,0,0,0], 8: [1,1,1,1,1,1,1], 9: [1,1,1,1,0,1,1]
      };
      const t = 3.8;
      ctx.fillStyle = color;
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        const m = MAP[ch];
        if (!m) continue;
        const dx = x + i * (w + 8);
        const hh = h / 2;
        if (m[0]) ctx.fillRect(dx + t * 0.7, y, w - t * 1.4, t);
        if (m[1]) ctx.fillRect(dx + w - t, y + t * 0.6, t, hh - t);
        if (m[2]) ctx.fillRect(dx + w - t, y + hh + t * 0.4, t, hh - t);
        if (m[3]) ctx.fillRect(dx + t * 0.7, y + h - t, w - t * 1.4, t);
        if (m[4]) ctx.fillRect(dx, y + hh + t * 0.4, t, hh - t);
        if (m[5]) ctx.fillRect(dx, y + t * 0.6, t, hh - t);
        if (m[6]) ctx.fillRect(dx + t * 0.7, y + hh - t / 2, w - t * 1.4, t);
      }
    }

    _drawKitchenBackdrop(ctx) {
      // Matte slate kitchen backsplash wall
      ctx.fillStyle = '#20242A';
      ctx.fillRect(0, 0, VW, 312);

      // Subtle architectural subway tile grout lines
      ctx.strokeStyle = '#282D35';
      ctx.lineWidth = 1;
      for (let y = 36; y < 312; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(VW, y);
        ctx.stroke();
      }
      for (let row = 0; row < 10; row++) {
        const y1 = 36 + row * 28;
        const offset = (row % 2) * 32;
        for (let x = offset; x < VW; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y1);
          ctx.lineTo(x, Math.min(312, y1 + 28));
          ctx.stroke();
        }
      }

      // Stainless steel exhaust hood strip along top
      ctx.fillStyle = '#171A1E';
      ctx.fillRect(0, 0, VW, 34);
      ctx.fillStyle = '#363C46';
      ctx.fillRect(0, 33, VW, 2);

      // Baseboard & Tiled Kitchen Floor (modern homage to Chef's terracotta floor lines)
      ctx.fillStyle = '#2A2E36';
      ctx.fillRect(0, 312, VW, VH - 312);
      ctx.fillStyle = '#B25838';
      ctx.fillRect(0, 312, VW, 3);

      ctx.strokeStyle = '#8F4830';
      ctx.lineWidth = 1.5;
      // Horizontal floor lines
      [336, 366].forEach((fy) => {
        ctx.beginPath();
        ctx.moveTo(0, fy);
        ctx.lineTo(VW, fy);
        ctx.stroke();
      });
      // Perspective tile lines
      for (let i = -3; i <= 9; i++) {
        const topX = 64 * i;
        const botX = VW / 2 + (topX - VW / 2) * 1.48;
        ctx.beginPath();
        ctx.moveTo(topX, 315);
        ctx.lineTo(botX, VH);
        ctx.stroke();
      }
    }

    _drawLaneGuides(ctx) {
      this.lanes.forEach((lx, idx) => {
        const isActive = idx === this.chefLane;
        // Subtle vertical lane guide tick at top hood
        ctx.fillStyle = isActive ? '#F5B700' : '#454C58';
        ctx.fillRect(lx - 14, 24, 28, 4);

        // Floor landing marker under each lane
        ctx.fillStyle = isActive ? 'rgba(245, 183, 0, 0.22)' : 'rgba(17, 19, 21, 0.35)';
        ctx.fillRect(lx - 26, FLOOR_Y + 4, 52, 6);

        // Drop shadow indicator for descending food in this lane
        const f = this.foods.find((item) => item.lane === idx && item.state === 'air');
        if (f) {
          const proximity = Math.max(0, Math.min(1, (f.y - 60) / (FLOOR_Y - 60)));
          const shadowW = 10 + proximity * 26;
          ctx.fillStyle = proximity > 0.72 && !isActive ? 'rgba(220, 62, 54, 0.72)' : 'rgba(12, 14, 16, 0.55)';
          ctx.beginPath();
          ctx.ellipse(lx, FLOOR_Y + 6, shadowW, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    _drawBrickBlock(ctx, x, y, w, h) {
      ctx.fillStyle = '#9E4B35';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#181A1D';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      const rowH = 12;
      for (let ry = y + rowH; ry < y + h; ry += rowH) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + w, ry);
        ctx.stroke();
      }
      let rowIdx = 0;
      for (let ry = y; ry < y + h; ry += rowH) {
        const off = (rowIdx % 2) * 11;
        for (let rx = x + off; rx < x + w; rx += 22) {
          if (rx > x + 2 && rx < x + w - 2) {
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx, Math.min(y + h, ry + rowH));
            ctx.stroke();
          }
        }
        rowIdx++;
      }
    }

    _drawLeftStationAndCat(ctx) {
      // Left brick counter + mouse hole
      this._drawBrickBlock(ctx, 0, 260, 88, 56);
      // Dark iron countertop
      ctx.fillStyle = '#15181C';
      ctx.fillRect(0, 254, 92, 8);

      // Mouse hole tucked into lower-left brick base
      ctx.fillStyle = '#111315';
      ctx.beginPath();
      ctx.arc(46, 316, 15, Math.PI, 0);
      ctx.fill();
      if (!this.mouse.active) {
        // Little peeking mouse eyes inside hole
        ctx.fillStyle = '#F5B700';
        ctx.fillRect(41, 309, 2.5, 2.5);
        ctx.fillRect(48, 309, 2.5, 2.5);
      }

      // Retro Matte Toaster on left counter
      ctx.fillStyle = '#383E48';
      ctx.fillRect(20, 224, 46, 30);
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 224, 46, 30);
      ctx.fillStyle = '#535B68';
      ctx.fillRect(24, 228, 38, 5);
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(66, 235, 5, 8); // toaster lever

      // Iron shelf support & shelf for Cat Basket
      ctx.fillStyle = '#15181C';
      ctx.fillRect(0, 166, 98, 7);
      ctx.fillRect(8, 173, 7, 81);

      // Mischievous Kitchen Cat in Green Woven Basket!
      const cat = this.cat;
      const leanX = cat.forkExt * 20;

      // Cat body & ears peeking out behind basket
      ctx.save();
      ctx.translate(60 + leanX * 0.45, 134);
      ctx.fillStyle = '#121417';
      // Ears
      ctx.beginPath();
      ctx.moveTo(-16, -12); ctx.lineTo(-22, -30); ctx.lineTo(-4, -18);
      ctx.moveTo(12, -14);  ctx.lineTo(22, -30);  ctx.lineTo(18, -10);
      ctx.fill();
      // Head
      ctx.beginPath();
      ctx.ellipse(0, -6, 21, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Expressive yellow eyes (narrowed when scheming!)
      ctx.fillStyle = '#F5B700';
      const eyeH = cat.state === 'idle' ? 5 : 3.5;
      ctx.fillRect(-10, -11, 6, eyeH);
      ctx.fillRect(4, -11, 6, eyeH);
      ctx.fillStyle = '#111315';
      ctx.fillRect(-7, -11, 2.5, eyeH);
      ctx.fillRect(7, -11, 2.5, eyeH);
      // Cheeky grin
      ctx.strokeStyle = '#ECEEF0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 10, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Cat's gleaming silver fork reaching toward Lane 0!
      if (cat.forkExt > 0.02) {
        const lane0X = this.lanes[0] - (60 + leanX * 0.45);
        const reachX = 24 + (lane0X - 24) * cat.forkExt;
        const reachY = -12;
        ctx.strokeStyle = '#C8CFD8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(14, 4);
        ctx.lineTo(reachX, reachY);
        ctx.stroke();
        // 3 fork tines
        ctx.lineWidth = 2;
        [-4, 0, 4].forEach((off) => {
          ctx.beginPath();
          ctx.moveTo(reachX - 2, reachY + off);
          ctx.lineTo(reachX + 10, reachY + off - 1);
          ctx.stroke();
        });
      }
      ctx.restore();

      // Green Woven Basket in foreground
      ctx.fillStyle = '#3B9B63';
      ctx.fillRect(14, 138, 66, 28);
      ctx.strokeStyle = '#181A1D';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 138, 66, 28);
      ctx.strokeStyle = '#256640';
      ctx.lineWidth = 1.5;
      for (let bx = 24; bx < 78; bx += 11) {
        ctx.beginPath();
        ctx.moveTo(bx, 138);
        ctx.lineTo(bx - 6, 166);
        ctx.stroke();
      }
    }

    _drawRightStationAndKettle(ctx) {
      // Right brick stove base
      this._drawBrickBlock(ctx, 552, 260, 88, 56);
      ctx.fillStyle = '#15181C';
      ctx.fillRect(548, 254, 92, 8);

      // Matte Red Enamel Kettle (rattles during 200/500 milestones!)
      const rattle = this.kettleTimer > 0 ? Math.sin(this.time * 48) * 2.5 : 0;
      ctx.save();
      ctx.translate(592 + rattle, 253);
      ctx.fillStyle = '#DC3E36';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-14, -26);
      ctx.lineTo(14, -26);
      ctx.lineTo(20, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Spout
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-27, -26);
      ctx.lineTo(-22, -28);
      ctx.lineTo(-13, -18);
      ctx.fill();
      // Handle & lid knob
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -26, 12, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(-3, -31, 6, 4);
      ctx.restore();

      // Upper right wood shelf + hanging pans + Dutch oven pot
      ctx.fillStyle = '#8F4E2E';
      ctx.fillRect(546, 136, 94, 8);
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(546, 136, 94, 8);

      // Red Dutch Oven pot on shelf
      ctx.fillStyle = '#DC3E36';
      ctx.fillRect(566, 108, 46, 28);
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2;
      ctx.strokeRect(566, 108, 46, 28);
      ctx.fillStyle = '#B82E28';
      ctx.fillRect(562, 104, 54, 6);
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(585, 99, 8, 5);

      // Two hanging cast-iron skillets below shelf
      [568, 604].forEach((px, i) => {
        ctx.strokeStyle = '#111315';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, 144);
        ctx.lineTo(px, 174 + i * 6);
        ctx.stroke();
        ctx.fillStyle = '#16191E';
        ctx.beginPath();
        ctx.ellipse(px, 194 + i * 6, 11, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#383F4B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    }

    _drawChef(ctx) {
      const cx = this.chefX;
      const tilt = Math.max(-0.14, Math.min(0.14, this.chefVelX * 0.0005));
      const panLift = Math.sin(this.panKick * Math.PI) * 18;
      const panAngle = -Math.sin(this.panKick * Math.PI) * 0.28;

      ctx.save();
      ctx.translate(cx, FLOOR_Y);

      // Floor contact shadow
      ctx.fillStyle = 'rgba(10, 12, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 30, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated stride legs
      const stride = Math.min(1, Math.abs(this.chefVelX) / 220) * Math.sin(this.time * 28) * 9;
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -26); ctx.lineTo(-12 - stride, -2);
      ctx.moveTo(8, -26);  ctx.lineTo(12 + stride, -2);
      ctx.stroke();

      // Torso & crisp white chef apron
      ctx.save();
      ctx.rotate(tilt);

      ctx.fillStyle = '#ECEEF0';
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-18, -76, 36, 52, 4);
      ctx.fill();
      ctx.stroke();

      // Double-breasted jacket buttons
      ctx.fillStyle = '#2B2F36';
      [-6, 6].forEach((bx) => {
        ctx.fillRect(bx - 1.5, -66, 3, 3);
        ctx.fillRect(bx - 1.5, -56, 3, 3);
      });

      // Red neckerchief accent
      ctx.fillStyle = '#DC3E36';
      ctx.fillRect(-13, -77, 26, 6);

      // Head
      ctx.fillStyle = '#F2C9A0';
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -92, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes looking up toward the flying food!
      ctx.fillStyle = '#111315';
      ctx.fillRect(-6, -98, 3.5, 4);
      ctx.fillRect(3, -98, 3.5, 4);

      // Classic bushy chef mustache
      ctx.fillStyle = '#181A1D';
      ctx.beginPath();
      ctx.ellipse(-5, -87, 6.5, 3, -0.15, 0, Math.PI * 2);
      ctx.ellipse(5, -87, 6.5, 3, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Tall Pleated Chef Toque (Hat)
      ctx.fillStyle = '#ECEEF0';
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-14, -124, 28, 20, 3);
      ctx.fill();
      ctx.stroke();
      // Puffy toque top
      ctx.beginPath();
      ctx.arc(-9, -125, 9, Math.PI * 0.7, Math.PI * 2);
      ctx.arc(0, -128, 10, Math.PI, Math.PI * 2);
      ctx.arc(9, -125, 9, Math.PI, Math.PI * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Cast-Iron Frying Pan centered directly in the lane!
      ctx.save();
      ctx.translate(0, -(FLOOR_Y - PAN_Y) - panLift);
      ctx.rotate(panAngle);
      // Pan handle extending right/left
      ctx.fillStyle = '#2B2F36';
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2;
      ctx.fillRect(28, -3, 22, 6);
      ctx.strokeRect(28, -3, 22, 6);
      // Heavy matte skillet body
      ctx.fillStyle = '#16191E';
      ctx.beginPath();
      ctx.moveTo(-34, -5);
      ctx.lineTo(34, -5);
      ctx.lineTo(28, 8);
      ctx.lineTo(-28, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ECEEF0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-32, -5);
      ctx.lineTo(32, -5);
      ctx.stroke();
      // Amber heat rim when streak >= 10
      if (this.streak >= 10) {
        ctx.fillStyle = '#F5B700';
        ctx.fillRect(-26, 4, 52, 3);
      }
      ctx.restore();

      ctx.restore();
    }

    _drawFoods(ctx) {
      for (const food of this.foods) {
        if (food.state === 'stolen') continue;
        const x = this.lanes[food.lane];
        const y = food.y;
        const sear = Math.min(1, food.flips / 6);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(food.angle);
        if (food.state === 'splatted') {
          ctx.scale(1.3, 0.55);
        }

        // Subtle golden rim when nicely seared
        const outline = food.flips >= 5 ? '#F5B700' : '#111315';

        if (food.type === 'sausage') {
          ctx.fillStyle = sear > 0.5 ? '#B8442A' : '#D9583B';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-20, -8, 40, 16, 8);
          ctx.fill();
          ctx.stroke();
          // Sear grill stripes
          ctx.strokeStyle = '#4A180D';
          ctx.lineWidth = 2;
          [-8, 0, 8].forEach((gx) => {
            ctx.beginPath();
            ctx.moveTo(gx - 2, -6);
            ctx.lineTo(gx + 2, 6);
            ctx.stroke();
          });
        } else if (food.type === 'fish') {
          ctx.fillStyle = sear > 0.5 ? '#C49A52' : '#7CA3B8';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.2;
          // Tail
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(-26, -10);
          ctx.lineTo(-26, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Body
          ctx.beginPath();
          ctx.ellipse(2, 0, 18, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Eye & gill
          ctx.fillStyle = '#111315';
          ctx.beginPath();
          ctx.arc(12, -2, 2.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (food.type === 'steak') {
          ctx.fillStyle = sear > 0.5 ? '#7A2E1D' : '#A83B28';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-20, -12, 40, 24, 9);
          ctx.fill();
          ctx.stroke();
          // Iconic T-bone white marbling
          ctx.strokeStyle = '#ECEEF0';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-10, -2); ctx.lineTo(10, -2);
          ctx.moveTo(0, -2);   ctx.lineTo(0, 9);
          ctx.stroke();
        } else {
          // Chicken Drumstick
          ctx.fillStyle = '#ECEEF0';
          ctx.strokeStyle = '#111315';
          ctx.lineWidth = 2;
          ctx.fillRect(-22, -3.5, 16, 7);
          ctx.strokeRect(-22, -3.5, 16, 7);
          ctx.beginPath();
          ctx.arc(-23, -4, 4, 0, Math.PI * 2);
          ctx.arc(-23, 4, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = sear > 0.5 ? '#B86A1E' : '#D98C36';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(6, 0, 16, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    _drawMouse(ctx) {
      const m = this.mouse;
      if (!m.active) return;

      const dir = m.phase === 'out' ? 1 : -1;
      ctx.save();
      ctx.translate(m.x, FLOOR_Y + 2);
      ctx.scale(dir, 1);

      // Tail
      ctx.strokeStyle = '#D98B8B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.quadraticCurveTo(-28, -14, -34, -4);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#6D7480';
      ctx.strokeStyle = '#111315';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -8, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big round mouse ear
      ctx.fillStyle = '#8A92A0';
      ctx.beginPath();
      ctx.arc(6, -18, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye & pink nose
      ctx.fillStyle = '#111315';
      ctx.fillRect(10, -11, 3, 3);
      ctx.fillStyle = '#DC3E36';
      ctx.beginPath();
      ctx.arc(17, -7, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Stolen food carried on back during return dash!
      if (m.phase === 'back') {
        ctx.fillStyle = '#F5B700';
        ctx.fillRect(-10, -24, 18, 8);
      }

      ctx.restore();
    }

    _drawParticlesAndPopups(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = p.kind === 'steam' ? alpha * 0.45 : alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'steam') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.4 - alpha * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.restore();
      }

      for (const pop of this.popups) {
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 16px "SF Mono", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111315';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }
  }

  window.ChefGame = ChefGame;
})();

