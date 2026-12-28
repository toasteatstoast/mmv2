/* ==========================================================================
   MPAudio — Lightweight Web Audio API Synth for Multiplayer & Mosaic Hub
   - Respects localStorage 'mm_muted' & never creates AudioContext early
   ========================================================================== */
(function () {
  class MPAudio {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem('mm_muted') === '1';
      this.unlocked = false;
    }
    unlock() {
      this.unlocked = true;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem('mm_muted', this.muted ? '1' : '0');
      return this.muted;
    }
    tone(f1, f2, dur = 0.08, type = 'triangle', vol = 0.08) {
      if (this.muted || !this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + dur);
      g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(this.ctx.destination); o.start(now); o.stop(now + dur + 0.02);
    }
    click() { this.tone(520, 680, 0.04, 'triangle', 0.06); }
    bounce() { this.tone(320, 480, 0.05, 'sine', 0.08); }
    score() { this.tone(523, 784, 0.14, 'triangle', 0.1); }
    splash() { this.tone(260, 90, 0.18, 'sawtooth', 0.08); }
    capture() { this.tone(220, 110, 0.09, 'square', 0.07); }
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.16, 'triangle', 0.09), i * 80));
    }
  }
  window.MPAudio = new MPAudio();
})();
