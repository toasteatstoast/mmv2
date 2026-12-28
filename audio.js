/* ==========================================================================
   Unified iOS-Safe Audio Engine
   - Plays authentic Google Minesweeper MP3 assets via Web Audio API AudioBuffer
     (with seamless procedural Web Audio fallback if opened offline/file://)
   - Synthesizes authentic 1981 Nintendo Game & Watch piezo buzzer tones
   ========================================================================== */

(function () {
  const SOUND_FILES = {
    big_dig: './sounds/big_dig.mp3',
    dig_1: './sounds/dig_reveal_1.mp3',
    dig_2: './sounds/dig_reveal_2.mp3',
    dig_3: './sounds/dig_reveal_3.mp3',
    dig_4: './sounds/dig_reveal_4.mp3',
    dig_5: './sounds/dig_reveal_5.mp3',
    dig_6: './sounds/dig_reveal_6.mp3',
    dig_7: './sounds/dig_reveal_7.mp3',
    dig_8: './sounds/dig_reveal_8.mp3',
    mine_1: './sounds/mine_1.mp3',
    mine_2: './sounds/mine_2.mp3',
    mine_3: './sounds/mine_3.mp3',
    mine_4: './sounds/mine_4.mp3',
    mine_5: './sounds/mine_5.mp3',
    plant_flag: './sounds/plant_flag.mp3',
    unplant_flag: './sounds/unplant_flag.mp3',
    lose_music: './sounds/lose_music.mp3',
    winner_music: './sounds/winner_music.mp3',
    win_water_harp: './sounds/win_water_harp.mp3'
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.buffers = new Map();
      this.activeMusic = [];
      this.loadingStarted = false;
      this.muted = localStorage.getItem('mm_muted') === '1';
      this.revealCombo = 0;
      this.lastRevealAt = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.loadingStarted && this.ctx) {
        this.loadingStarted = true;
        this.preloadAll();
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      try {
        // Play a 1-sample silent buffer to unlock iOS Safari audio immediately
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    preloadAll() {
      const entries = Object.entries(SOUND_FILES);
      entries.forEach(([key, url]) => {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((ab) => {
            if (!ab || !this.ctx) return null;
            return this.ctx.decodeAudioData(ab.slice(0));
          })
          .then((decoded) => {
            if (decoded) this.buffers.set(key, decoded);
          })
          .catch(() => {
            // Silent fallback to procedural Web Audio if fetch/decode unavailable
          });
      });
    }

    setMuted(muted) {
      this.muted = !!muted;
      localStorage.setItem('mm_muted', this.muted ? '1' : '0');
      if (this.muted) this.stopMusic();
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    stopMusic() {
      this.activeMusic.forEach((node) => {
        try { node.stop(); } catch (_) {}
      });
      this.activeMusic = [];
    }

    playBuffer(key, volume = 0.85, isMusic = false) {
      if (this.muted) return false;
      const ctx = this.ensureContext();
      if (!ctx) return false;
      const buffer = this.buffers.get(key);
      if (!buffer) return false;

      if (isMusic) this.stopMusic();

      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);

      if (isMusic) {
        this.activeMusic.push(src);
        src.onended = () => {
          this.activeMusic = this.activeMusic.filter((n) => n !== src);
        };
      }
      return true;
    }

    /* ---------------- GOOGLE MINESWEEPER SOUNDS ---------------- */

    playDig(tileCount = 1) {
      if (this.muted) return;
      this.ensureContext();
      if (tileCount >= 6) {
        if (!this.playBuffer('big_dig', 0.9)) {
          this._synthBigDig();
        }
        return;
      }
      const now = performance.now();
      if (now - this.lastRevealAt < 900) {
        this.revealCombo = Math.min(8, this.revealCombo + 1);
      } else {
        this.revealCombo = 1;
      }
      this.lastRevealAt = now;

      const key = `dig_${this.revealCombo}`;
      if (!this.playBuffer(key, 0.85)) {
        this._synthDigNote(this.revealCombo);
      }
    }

    playPlantFlag() {
      if (this.muted) return;
      this.ensureContext();
      if (!this.playBuffer('plant_flag', 0.85)) {
        this._synthFlag(true);
      }
    }

    playUnplantFlag() {
      if (this.muted) return;
      this.ensureContext();
      if (!this.playBuffer('unplant_flag', 0.85)) {
        this._synthFlag(false);
      }
    }

    playMine(index = 0) {
      if (this.muted) return;
      this.ensureContext();
      const variant = (index % 5) + 1;
      if (!this.playBuffer(`mine_${variant}`, 0.85)) {
        this._synthMine(variant);
      }
    }

    playLoseMusic() {
      if (this.muted) return;
      this.ensureContext();
      if (!this.playBuffer('lose_music', 0.65, true)) {
        this._synthLoseJingle();
      }
    }

    playWinMusic() {
      if (this.muted) return;
      this.ensureContext();
      const playedHarp = this.playBuffer('win_water_harp', 0.7, true);
      setTimeout(() => {
        if (!this.muted) {
          if (!this.playBuffer('winner_music', 0.65, true) && !playedHarp) {
            this._synthWinJingle();
          }
        }
      }, 650);
    }

    /* ---------------- FALLBACK SYNTHS FOR MINESWEEPER ---------------- */

    _synthDigNote(step) {
      const ctx = this.ctx;
      if (!ctx) return;
      const scale = [392, 440, 494, 523.25, 587.33, 659.25, 739.99, 783.99];
      const freq = scale[(step - 1) % scale.length];
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.09);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    }

    _synthBigDig() {
      [1, 3, 5, 7].forEach((n, i) => {
        setTimeout(() => this._synthDigNote(n), i * 38);
      });
    }

    _synthFlag(plant) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(plant ? 420 : 640, t);
      osc.frequency.exponentialRampToValueAtTime(plant ? 760 : 340, t + 0.08);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    _synthMine(variant) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160 + variant * 18, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    }

    _synthWinJingle() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, 0.18, 'triangle', 0.2, i * 0.11);
      });
    }

    _synthLoseJingle() {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        this._tone(f, 0.22, 'triangle', 0.18, i * 0.14);
      });
    }

    _tone(freq, dur, type = 'square', vol = 0.12, delay = 0) {
      const ctx = this.ctx;
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    }

    /* ---------------- NINTENDO GAME & WATCH PIEZO BUZZER (MANHOLE) ---------------- */

    _piezo(freq, durSec, delaySec = 0, vol = 0.11) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);

      // Piezo disc metallic resonance
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(4800, freq * 1.15), t);
      filter.Q.setValueAtTime(1.6, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.003);
      gain.gain.setValueAtTime(vol, t + Math.max(0.005, durSec - 0.006));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + durSec);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + durSec + 0.01);
    }

    gwStep(isUpper) {
      // Classic short Game & Watch LCD tick (slightly higher on upper walkway)
      this._piezo(isUpper ? 2150 : 1760, 0.022, 0, 0.075);
    }

    gwMove() {
      // Subtle crisp button click
      this._piezo(2850, 0.018, 0, 0.06);
    }

    gwScore(isDouble = false) {
      // Cheerful classic Nintendo crossing chirp
      this._piezo(2637, 0.04, 0, 0.12);
      this._piezo(3520, 0.065, 0.045, 0.13);
      if (isDouble) {
        this._piezo(4186, 0.07, 0.115, 0.13);
      }
    }

    gwMiss() {
      // Classic descending piezo fall alarm
      this._piezo(1850, 0.09, 0.00, 0.14);
      this._piezo(1480, 0.09, 0.11, 0.14);
      this._piezo(1100, 0.12, 0.22, 0.15);
      this._piezo(780,  0.22, 0.36, 0.16);
    }

    gwBonus() {
      // 300-point miss-clear / Chance Time fanfare
      const notes = [2093, 2637, 3136, 4186, 3136, 4186];
      notes.forEach((f, i) => this._piezo(f, 0.07, i * 0.085, 0.13));
    }

    gwGameOver() {
      const notes = [1760, 1568, 1397, 1318, 1046];
      notes.forEach((f, i) => this._piezo(f, 0.14, i * 0.16, 0.15));
    }

    /* ---------------- MINESWEEPER ASMR SOUNDS ---------------- */
    playAsmrPop(idx = 0) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
      const base = scale[idx % scale.length];

      // Velvety bubble / wooden pop
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.042);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.1);

      // Tiny crisp tactile click
      const len = Math.floor(ctx.sampleRate * 0.018);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const ns = ctx.createBufferSource(); ns.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.8;
      const ng = ctx.createGain(); ng.gain.value = 0.12;
      ns.connect(bp); bp.connect(ng); ng.connect(ctx.destination);
      ns.start(now);
    }

    playAsmrFlag(placed) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(placed ? 660 : 490, now);
      osc.frequency.exponentialRampToValueAtTime(placed ? 990 : 340, now + 0.06);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.13);
    }

    playAsmrRegrow(step = 0) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = 190 + (step % 10) * 32;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, now + 0.08);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.12);
    }
  }

  window.SoundFX = new SoundEngine();
})();
