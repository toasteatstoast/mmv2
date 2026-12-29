/* ==========================================================================
   BISHI BASHI SPECIAL — 3-Button Arcade Microgame Party Deck
   Authentic Konami 3-button dome layout: RED (Left) · GREEN (Center) · BLUE (Right)
   - 10 iconic, hilarious microgames rendered at 60fps on a 520x340 virtual canvas:
     1. Quick Daruma Removal!   (R/G/B bottom-block smash)
     2. Perm Mania!             (R/G/B disco beat afro grower)
     3. Hyper Pie Throw!        (R+B sprint -> G angle throw!)
     4. Blaster Soda Race!      (R+B rapid shake to space!)
     5. Oh NO! The Bomb!        (G x3 crank -> R/B boxing pass!)
     6. Jump for the Meat!      (Any button pogo timing!)
     7. Burger Girl!            (R/G/B diner order stack)
     8. Uncle Bean!             (R/G/B 3-lane bean chomp + stink-bombs!)
     9. Piano Master!           (R/G/B note cascade + dodge rubber ducks!)
    10. Is That A UFO?!         (Memory streak match R:1 / G:2 / B:3!)
   - ARCADE mode (8 shuffled rounds + S/A/B/C/F grade) & ENDLESS mode
   - Procedural Web Audio API arcade SFX (respects window.SoundFX.muted & unlock)
   ========================================================================== */
(function () {
  'use strict';

  const VW = 520;
  const VH = 340;
  const INK = '#18181B';
  const COL_BTN = ['#DC3E36', '#3B9B63', '#3B82F6'];
  const COL_BTN_HI = ['#FF6B63', '#60D394', '#6CB2FF'];
  const COL_BTN_DK = ['#8F1D18', '#1F5F3A', '#1D4ED8'];
  const COL_NAME = ['RED', 'GREEN', 'BLUE'];
  const COL_KEY = ['R', 'G', 'B'];

  const PIANO_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 523.25, 659.25, 783.99];
  const ARCADE_TOTAL_ROUNDS = 8;

  const MICROGAMES = [
    {
      id: 'daruma',
      title: 'QUICK DARUMA!',
      sub: 'SMASH THE BOTTOM COLOR!',
      hints: ['SMASH', 'SMASH', 'SMASH'],
      baseTime: 8.0,
      accent: '#D62828',
      bgA: '#F59E0B',
      bgB: '#B45309'
    },
    {
      id: 'perm',
      title: 'PERM MANIA!',
      sub: 'HIT THE COLOR ON THE BEAT!',
      hints: ['BEAT', 'BEAT', 'BEAT'],
      baseTime: 8.5,
      accent: '#EC4899',
      bgA: '#7C3AED',
      bgB: '#4C1D95'
    },
    {
      id: 'pie',
      title: 'HYPER PIE THROW!',
      sub: 'ALT R+B SPRINT · G TO THROW!',
      hints: ['RUN', 'THROW', 'RUN'],
      baseTime: 7.5,
      accent: '#0EA5E9',
      bgA: '#38BDF8',
      bgB: '#0284C7'
    },
    {
      id: 'soda',
      title: 'BLASTER SODA!',
      sub: 'MASH R+B TO BLAST OFF!',
      hints: ['SHAKE', 'FIZZ!', 'SHAKE'],
      baseTime: 6.5,
      accent: '#EF4444',
      bgA: '#06B6D4',
      bgB: '#0E7490'
    },
    {
      id: 'bomb',
      title: 'OH NO! THE BOMB!',
      sub: 'G x3 CRANK · R/B PASS IT!',
      hints: ['PASS', 'CRANK', 'PASS'],
      baseTime: 8.5,
      accent: '#F97316',
      bgA: '#22C55E',
      bgB: '#15803D'
    },
    {
      id: 'meat',
      title: 'JUMP FOR MEAT!',
      sub: 'TAP ANY BUTTON IN GOLD ZONE!',
      hints: ['JUMP!', 'JUMP!', 'JUMP!'],
      baseTime: 8.0,
      accent: '#E11D48',
      bgA: '#60A5FA',
      bgB: '#2563EB'
    },
    {
      id: 'burger',
      title: 'BURGER GIRL!',
      sub: 'MATCH ORDER BOTTOM TO TOP!',
      hints: ['TOMATO', 'LETTUCE', 'CHEESE'],
      baseTime: 7.5,
      accent: '#F59E0B',
      bgA: '#FDE047',
      bgB: '#F59E0B'
    },
    {
      id: 'bean',
      title: 'UNCLE BEAN!',
      sub: 'CHOMP BEANS · DODGE BOMBS!',
      hints: ['LEFT', 'MID', 'RIGHT'],
      baseTime: 8.0,
      accent: '#2563EB',
      bgA: '#3B82F6',
      bgB: '#1D4ED8'
    },
    {
      id: 'piano',
      title: 'PIANO MASTER!',
      sub: 'PLAY NOTES · SKIP DUCKS!',
      hints: ['NOTE', 'NOTE', 'NOTE'],
      baseTime: 8.5,
      accent: '#BE123C',
      bgA: '#9F1239',
      bgB: '#4C0519'
    },
    {
      id: 'ufo',
      title: 'IS THAT A UFO?!',
      sub: 'WATCH & PICK THE MATCH!',
      hints: ['UFO 1', 'UFO 2', 'UFO 3'],
      baseTime: 8.0,
      accent: '#10B981',
      bgA: '#312E81',
      bgB: '#0F172A'
    },
    {
      id: 'mole',
      title: 'WHACK-A-CRITTER!',
      sub: 'SMASH MOLES · SKIP BOMBS!',
      hints: ['HOLE 1', 'HOLE 2', 'HOLE 3'],
      baseTime: 7.5,
      accent: '#F59E0B',
      bgA: '#4D7C0F',
      bgB: '#365314'
    },
    {
      id: 'traffic',
      title: 'TRAFFIC GATE!',
      sub: 'MATCH THE CAR COLOR!',
      hints: ['RED', 'GREEN', 'BLUE'],
      baseTime: 7.5,
      accent: '#EF4444',
      bgA: '#334155',
      bgB: '#0F172A'
    },
    {
      id: 'melon',
      title: 'CHOP THE MELON!',
      sub: 'SLICE ON THE GOLD FLASH!',
      hints: ['CHOP!', 'CHOP!', 'CHOP!'],
      baseTime: 7.0,
      accent: '#22C55E',
      bgA: '#0F766E',
      bgB: '#115E59'
    },
    {
      id: 'iron',
      title: 'PUMP IRON!',
      sub: 'MASH R/G/B TO LIFT IT!',
      hints: ['LIFT', 'LIFT', 'LIFT'],
      baseTime: 6.5,
      accent: '#F97316',
      bgA: '#7C2D12',
      bgB: '#431407'
    }
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function randInt(lo, hi) { return Math.floor(rand(lo, hi + 1)); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* -------------------- Procedural Web Audio SFX -------------------- */
  class BishiAudio {
    constructor() {
      this.unlocked = false;
      this.noiseBuf = null;
    }

    unlock() {
      this.unlocked = true;
      if (window.SoundFX && window.SoundFX.unlock) {
        window.SoundFX.unlock();
      }
    }

    _ctx() {
      if (!this.unlocked) return null;
      if (window.SoundFX && window.SoundFX.muted) return null;
      if (window.SoundFX && window.SoundFX.ensureContext) {
        return window.SoundFX.ensureContext();
      }
      return null;
    }

    _noise(ctx) {
      if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) return this.noiseBuf;
      const len = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      return buf;
    }

    _tone(freq, endFreq, dur, type = 'square', vol = 0.12, delay = 0) {
      const ctx = this._ctx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), t0);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    _burst(dur, vol = 0.12, filterFreq = 1800, type = 'bandpass', delay = 0, q = 1.2) {
      const ctx = this._ctx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.frequency.setValueAtTime(filterFreq, t0);
      flt.Q.setValueAtTime(q, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    slam(colorIdx) {
      const base = [210, 260, 315][colorIdx] || 240;
      this._tone(base * 1.4, base * 0.55, 0.055, 'triangle', 0.12);
      this._burst(0.03, 0.06, 1100 + colorIdx * 280, 'bandpass', 0, 2.0);
    }

    ready() {
      this._tone(261.6, 261.6, 0.11, 'sawtooth', 0.08, 0.0);
      this._tone(329.6, 329.6, 0.11, 'sawtooth', 0.09, 0.13);
      this._tone(392.0, 392.0, 0.18, 'sawtooth', 0.10, 0.26);
    }

    countdownTick(n) {
      const f = n === 1 ? 880 : n === 2 ? 660 : 520;
      this._tone(f, f * 0.96, 0.09, 'square', 0.08);
    }

    go() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, f * 1.02, 0.24, 'sawtooth', 0.065, i * 0.02);
      });
      this._burst(0.18, 0.07, 4500, 'highpass', 0, 0.8);
    }

    woodClack() {
      this._tone(640, 260, 0.055, 'triangle', 0.16);
      this._burst(0.04, 0.11, 2200, 'bandpass', 0, 3.2);
    }

    discoBeat(good, streak) {
      if (good) {
        const f = 330 + Math.min(8, streak) * 55;
        this._tone(f, f * 1.5, 0.09, 'triangle', 0.13);
        this._tone(f * 2, f * 2.1, 0.11, 'sine', 0.08, 0.02);
      } else {
        this._tone(190, 95, 0.16, 'sawtooth', 0.11);
      }
    }

    step() {
      this._tone(150, 75, 0.04, 'triangle', 0.11);
      this._burst(0.025, 0.05, 800, 'lowpass');
    }

    whoosh() {
      this._burst(0.32, 0.14, 420, 'bandpass', 0, 1.5);
      this._tone(240, 960, 0.26, 'sine', 0.09);
    }

    fizz(level) {
      const f = 1400 + level * 2600;
      this._burst(0.07, 0.06 + level * 0.06, f, 'highpass', 0, 0.7);
      this._tone(220 + level * 520, 280 + level * 620, 0.06, 'sine', 0.06);
    }

    launch() {
      this._burst(0.55, 0.2, 650, 'lowpass', 0, 0.6);
      this._tone(180, 1200, 0.55, 'sawtooth', 0.10);
      this._tone(90, 48, 0.22, 'triangle', 0.16);
    }

    crank() {
      this._tone(780, 420, 0.04, 'square', 0.08);
      this._burst(0.03, 0.06, 2600, 'bandpass', 0, 4.0);
    }

    toss() {
      this._tone(320, 940, 0.16, 'sine', 0.11);
      this._tone(940, 480, 0.12, 'sine', 0.07, 0.16);
    }

    boom() {
      this._burst(0.52, 0.24, 520, 'lowpass', 0, 0.7);
      this._tone(140, 34, 0.45, 'sawtooth', 0.18);
      this._tone(95, 28, 0.5, 'triangle', 0.16, 0.02);
    }

    boing(power) {
      const ctx = this._ctx();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160 + power * 90, t0);
      osc.frequency.exponentialRampToValueAtTime(520 + power * 260, t0 + 0.18);
      lfo.frequency.setValueAtTime(22, t0);
      lfoGain.gain.setValueAtTime(48, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0); lfo.start(t0);
      osc.stop(t0 + 0.32); lfo.stop(t0 + 0.32);
    }

    chomp() {
      this._tone(420, 120, 0.06, 'square', 0.11);
      this._burst(0.045, 0.12, 1600, 'bandpass', 0, 1.5);
      this._tone(520, 160, 0.055, 'square', 0.09, 0.055);
    }

    burgerDrop(idx) {
      const f = 220 + idx * 45;
      this._tone(f * 1.4, f * 0.7, 0.07, 'triangle', 0.14);
      this._burst(0.035, 0.05, 900, 'lowpass');
    }

    bell() {
      this._tone(1318.5, 1318.5, 0.35, 'sine', 0.13);
      this._tone(2637, 2637, 0.25, 'sine', 0.06);
    }

    piano(idx) {
      const f = PIANO_NOTES[idx % PIANO_NOTES.length];
      this._tone(f, f, 0.24, 'triangle', 0.14);
      this._tone(f * 2, f * 2, 0.14, 'sine', 0.05);
    }

    duckSqueak() {
      this._tone(1180, 1950, 0.07, 'sawtooth', 0.10);
      this._tone(1950, 1020, 0.09, 'sawtooth', 0.09, 0.07);
      this._tone(1320, 1850, 0.06, 'square', 0.05, 0.12);
    }

    ufoZip() {
      const ctx = this._ctx();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t0);
      osc.frequency.exponentialRampToValueAtTime(980, t0 + 0.35);
      osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.75);
      lfo.frequency.setValueAtTime(16, t0);
      lfoGain.gain.setValueAtTime(90, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.78);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0); lfo.start(t0);
      osc.stop(t0 + 0.8); lfo.stop(t0 + 0.8);
    }

    ufoPick(good) {
      if (good) {
        this._tone(587.3, 880, 0.12, 'triangle', 0.12);
        this._tone(880, 1174.6, 0.18, 'sine', 0.10, 0.08);
      } else {
        this._tone(210, 100, 0.25, 'sawtooth', 0.12);
      }
    }

    wrong() {
      this._tone(185, 115, 0.14, 'sawtooth', 0.12);
      this._tone(155, 95, 0.14, 'square', 0.08, 0.06);
    }

    tickUrgent(fast) {
      this._tone(fast ? 1046 : 820, fast ? 920 : 720, 0.045, 'square', 0.065);
    }

    great(perfect) {
      const notes = perfect ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone(f, f * 1.01, 0.22, 'triangle', 0.10, i * 0.055);
      });
      // Crowd cheer noise swell
      this._burst(0.45, 0.08, 1700, 'bandpass', 0.05, 0.6);
    }

    miss() {
      this._tone(311.1, 290, 0.18, 'sawtooth', 0.11, 0);
      this._tone(277.2, 240, 0.20, 'sawtooth', 0.11, 0.16);
      this._tone(207.6, 138, 0.36, 'sawtooth', 0.12, 0.33);
    }

    gradeFanfare(grade) {
      if (grade === 'F') {
        this._tone(233, 210, 0.24, 'sawtooth', 0.10, 0);
        this._tone(220, 195, 0.24, 'sawtooth', 0.10, 0.24);
        this._tone(196, 120, 0.55, 'sawtooth', 0.11, 0.48);
        return;
      }
      const seq = grade === 'S'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0]
        : grade === 'A'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
          : [440, 523.25, 659.25, 783.99];
      seq.forEach((f, i) => {
        this._tone(f, f, 0.28, 'sawtooth', 0.075, i * 0.08);
        this._tone(f * 0.5, f * 0.5, 0.28, 'triangle', 0.06, i * 0.08);
      });
      this._burst(0.55, 0.09, 2200, 'bandpass', 0.2, 0.7);
    }
  }

  /* -------------------- Drawing Helpers -------------------- */
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawSunburst(ctx, cx, cy, radius, rays, colA, colB, angle) {
    ctx.fillStyle = colA;
    ctx.fillRect(0, 38, VW, VH - 38);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = colB;
    const step = (Math.PI * 2) / rays;
    for (let i = 0; i < rays; i += 2) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, i * step, (i + 1) * step);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStarburst(ctx, cx, cy, outerR, innerR, points, fill, stroke, rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / points;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStrokeText(ctx, text, x, y, size, fill, stroke = INK, strokeW = 5, align = 'center') {
    ctx.save();
    ctx.font = `900 ${size}px "Arial Black", "Impact", system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawDomePill(ctx, cx, cy, r, colorIdx, label, pressed = false, glow = false) {
    const dy = pressed ? 3 : 0;
    ctx.save();
    if (glow) {
      ctx.beginPath();
      ctx.arc(cx, cy + dy, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fill();
    }
    // Base ring
    ctx.beginPath();
    ctx.arc(cx, cy + 3, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    // Dome side
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
    ctx.fillStyle = COL_BTN_DK[colorIdx];
    ctx.fill();
    // Dome top
    ctx.beginPath();
    ctx.arc(cx, cy + dy - 1, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = COL_BTN[colorIdx];
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Specular shine
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.25, cy + dy - r * 0.32, r * 0.34, r * 0.19, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();
    if (label) {
      drawStrokeText(ctx, label, cx, cy + dy + 0.5, Math.max(9, Math.round(r * 0.9)), '#FFFFFF', INK, 3);
    }
    ctx.restore();
  }

  function drawGlovedHand(ctx, cx, cy, scale, alive) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alive ? 1 : 0.22;
    ctx.fillStyle = alive ? '#FFFFFF' : '#94A3B8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    // Palm + cuff
    roundRect(ctx, -9, -1, 18, 12, 5);
    ctx.fill(); ctx.stroke();
    // Fingers
    for (let i = -1; i <= 1; i++) {
      roundRect(ctx, i * 5.2 - 2.6, -12, 5.2, 12, 2.6);
      ctx.fill(); ctx.stroke();
    }
    // Thumb
    ctx.beginPath();
    ctx.ellipse(-9.5, 2, 4.2, 6, -0.45, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Cuff stripe
    ctx.fillStyle = alive ? '#EF4444' : '#475569';
    ctx.fillRect(-7, 7, 14, 3);
    ctx.restore();
  }

  function drawUFO(ctx, cx, cy, variant, scale = 1, t = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    if (variant === 0) {
      // Classic cyan dome saucer
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
      ctx.beginPath();
      ctx.moveTo(-14, 8); ctx.lineTo(14, 8); ctx.lineTo(28, 36); ctx.lineTo(-28, 36);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -4, 15, Math.PI, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.ellipse(0, 2, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = (Math.floor(t * 10 + i) % 2 === 0) ? '#EF4444' : '#FDE047';
        ctx.beginPath(); ctx.arc(i * 10, 3, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (variant === 1) {
      // Striped gold Saturn saucer
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(0, 2, 34, 9, -0.22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#A855F7';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-13, -4, 26, 6);
      ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, 2, 34, 9, -0.22, 0, Math.PI); ctx.stroke();
    } else {
      // Lime triangle saucer
      ctx.fillStyle = '#84CC16';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(30, 12); ctx.lineTo(-30, 12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(0, -2, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath(); ctx.arc(-16, 7, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 7, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ==================== MAIN GAME CLASS ==================== */
  class BishiBashiGame {
    constructor() {
      this.screenEl = document.getElementById('screen-bishi-bashi');
      this.canvas = document.getElementById('bb-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-bishi-bashi-preview');
      this.overlayEl = document.getElementById('bb-start-overlay');
      this.overlayMsg = document.getElementById('bb-overlay-msg');
      this.btnA = document.getElementById('btn-bb-gamea');
      this.btnB = document.getElementById('btn-bb-gameb');
      this.btnStartA = document.getElementById('btn-bb-start-a');
      this.btnStartB = document.getElementById('btn-bb-start-b');
      this.btnCols = [
        document.getElementById('btn-bb-red'),
        document.getElementById('btn-bb-green'),
        document.getElementById('btn-bb-blue')
      ];
      this.hudBest = document.getElementById('bb-hud-best');
      this.menuBest = document.getElementById('menu-bb-best');
      this.roundEl = document.getElementById('bb-round-val');
      this.livesEl = document.getElementById('bb-lives-val');

      this.audio = new BishiAudio();
      this.mode = 'GAME_A'; // 'GAME_A' = ARCADE 8-ROUND, 'GAME_B' = ENDLESS
      this.status = 'idle'; // 'idle' | 'playing' | 'gameover'
      this.phase = 'idle';  // 'idle' | 'intro' | 'action' | 'verdict' | 'grade'

      this.score = 0;
      this.bestScore = parseInt(localStorage.getItem('bb_best') || '0', 10) || 0;
      this.lives = 3;
      this.round = 0;
      this.cycle = 1;
      this.combo = 0;
      this.maxCombo = 0;
      this.roundsCleared = 0;
      this.perfectCount = 0;
      this.newBest = false;
      this.grade = 'F';

      this.queue = [];
      this.current = null; // current microgame definition
      this.mg = null;      // microgame state object
      this.phaseTimer = 0;
      this.roundTime = 8.0;
      this.roundLimit = 8.0;
      this.lastCountdownNum = 4;
      this.lastUrgentBeat = 99;
      this.verdict = null; // { win, perfect, label, sub, pts, timePts, comboPts, perfPts }

      this.t = 0;
      this.shake = 0;
      this.flash = 0;
      this.flashColor = '#FFFFFF';
      this.hitstop = 0;
      this.btnPressed = [0, 0, 0]; // visual timers
      this.btnDown = [false, false, false];
      this.particles = [];
      this.popups = [];

      this.lastFrame = 0;
      this.rafId = null;

      this.viewW = VW;
      this.viewH = VH;
      this.viewScale = 1;
      this.viewOffsetX = 0;
      this.viewOffsetY = 0;
      this._resizeObserver = null;
      this._lastCoinsEarned = 0;

      this._bindUI();
      this._resize();
      this._syncHUD();
      this.renderMenuPreview();
      this._render();
    }

    _bindUI() {
      const pressColor = (cIdx) => {
        this.audio.unlock();
        this.btnDown[cIdx] = true;
        this.btnPressed[cIdx] = 0.16;
        if (this.btnCols[cIdx]) {
          this.btnCols[cIdx].classList.add('pressed');
          this.btnCols[cIdx].classList.add('is-pressed');
        }
        this._handleButton(cIdx);
      };
      const releaseColor = (cIdx) => {
        this.btnDown[cIdx] = false;
        if (this.btnCols[cIdx]) {
          this.btnCols[cIdx].classList.remove('pressed');
          this.btnCols[cIdx].classList.remove('is-pressed');
        }
      };

      this.btnCols.forEach((btn, idx) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          pressColor(idx);
        });
        const rel = () => releaseColor(idx);
        btn.addEventListener('pointerup', rel);
        btn.addEventListener('pointerleave', rel);
        btn.addEventListener('pointercancel', rel);
      });

      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          const r = this.canvas.getBoundingClientRect();
          const px = e.clientX - r.left;
          const py = e.clientY - r.top;
          const scale = this.viewScale || 1;
          const vx = (px - (this.viewOffsetX || 0)) / scale;
          const vy = (py - (this.viewOffsetY || 0)) / scale;

          if (this.status === 'idle') {
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
            return;
          }
          if (this.status === 'gameover') {
            if (this._canRevive() && vx >= 110 && vx <= 410 && vy >= 274 && vy <= 338) {
              this.tryRevive();
              return;
            }
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
            return;
          }
          const rx = clamp(vx / VW, 0, 1);
          const idx = rx < 0.34 ? 0 : (rx > 0.66 ? 2 : 1);
          pressColor(idx);
          setTimeout(() => releaseColor(idx), 95);
        });
      }

      const wireStart = (el, mode) => {
        if (!el) return;
        el.addEventListener('click', () => {
          this.audio.unlock();
          this.startGame(mode);
        });
      };
      wireStart(this.btnA, 'GAME_A');
      wireStart(this.btnB, 'GAME_B');
      wireStart(this.btnStartA, 'GAME_A');
      wireStart(this.btnStartB, 'GAME_B');

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        if (e.repeat) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        if (k === '1' || k === 'a' || k === 'z' || k === 'arrowleft') {
          e.preventDefault(); pressColor(0);
        } else if (k === '2' || k === 's' || k === 'x' || k === 'arrowdown') {
          e.preventDefault(); pressColor(1);
        } else if (k === '3' || k === 'd' || k === 'c' || k === 'arrowright') {
          e.preventDefault(); pressColor(2);
        } else if ((k === 'enter' || k === ' ') && (this.status === 'idle' || this.status === 'gameover')) {
          e.preventDefault();
          this.audio.unlock();
          this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        }
      });

      window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === '1' || k === 'a' || k === 'z' || k === 'arrowleft') releaseColor(0);
        else if (k === '2' || k === 's' || k === 'x' || k === 'arrowdown') releaseColor(1);
        else if (k === '3' || k === 'd' || k === 'c' || k === 'arrowright') releaseColor(2);
      });

      const handleViewportResize = () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) {
          this._resize();
          this._render();
        }
      };
      window.addEventListener('resize', handleViewportResize);
      window.addEventListener('orientationchange', () => {
        handleViewportResize();
        setTimeout(handleViewportResize, 120);
      });
      if (typeof ResizeObserver !== 'undefined' && this.canvas && this.canvas.parentElement) {
        this._resizeObserver = new ResizeObserver(() => {
          handleViewportResize();
        });
        this._resizeObserver.observe(this.canvas.parentElement);
      }
    }

    _resize() {
      if (!this.canvas || !this.ctx) return;
      const container = this.canvas.parentElement || this.canvas;
      const rect = container.getBoundingClientRect ? container.getBoundingClientRect() : null;
      const rawW = (rect && rect.width) || container.clientWidth || VW;
      const rawH = (rect && rect.height) || container.clientHeight || VH;
      const cw = Math.max(1, Math.round(rawW));
      const ch = Math.max(1, Math.round(rawH));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bufW = Math.max(1, Math.round(cw * dpr));
      const bufH = Math.max(1, Math.round(ch * dpr));
      if (this.canvas.width !== bufW || this.canvas.height !== bufH) {
        this.canvas.width = bufW;
        this.canvas.height = bufH;
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min(cw / VW, ch / VH);
      this.viewW = cw;
      this.viewH = ch;
      this.viewScale = scale;
      this.viewOffsetX = (cw - VW * scale) / 2;
      this.viewOffsetY = (ch - VH * scale) / 2;
    }

    onActivate() {
      this._resize();
      this._syncHUD();
      this._render();
      this._startLoop();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (this.screenEl && this.screenEl.classList.contains('active')) {
            this._resize();
            this._render();
          }
        });
      }
    }

    onDeactivate() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastFrame) / 1000;
        this.lastFrame = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));
        this._update(dt);
        this._render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _syncHUD() {
      const bestStr = String(this.bestScore).padStart(5, '0');
      if (this.hudBest) this.hudBest.textContent = bestStr;
      if (this.menuBest) this.menuBest.textContent = `HI ${bestStr}`;
      if (this.roundEl) {
        this.roundEl.textContent = this.mode === 'GAME_A'
          ? `${Math.min(this.round || 0, ARCADE_TOTAL_ROUNDS)}/${ARCADE_TOTAL_ROUNDS}`
          : `${this.round || 0}`;
      }
      if (this.livesEl) this.livesEl.textContent = `${this.lives}`;
      if (this.btnA) this.btnA.classList.toggle('active', this.mode === 'GAME_A');
      if (this.btnB) this.btnB.classList.toggle('active', this.mode === 'GAME_B');
    }

    startGame(modeArg) {
      const m = (modeArg === 'GAME_B' || modeArg === 'ENDLESS') ? 'GAME_B' : 'GAME_A';
      this.mode = m;
      this.status = 'playing';
      this.score = 0;
      this.lives = 3;
      this.round = 0;
      this.cycle = 1;
      this.combo = 0;
      this.maxCombo = 0;
      this.roundsCleared = 0;
      this.perfectCount = 0;
      this.newBest = false;
      this.particles = [];
      this.popups = [];
      this.queue = shuffle(MICROGAMES);
      this.shake = 0;
      this.flash = 0;
      this.hitstop = 0;

      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
      this._nextRound();
    }

    _nextRound() {
      if (this.mode === 'GAME_A' && this.round >= ARCADE_TOTAL_ROUNDS) {
        this._finishGame();
        return;
      }
      if (this.lives <= 0) {
        this._finishGame();
        return;
      }

      this.round++;
      if (this.mode === 'GAME_B') {
        this.cycle = 1 + Math.floor((this.round - 1) / 5);
      } else {
        this.cycle = this.round >= 5 ? 2 : 1;
      }

      if (this.queue.length === 0) this.queue = shuffle(MICROGAMES);
      this.current = this.queue.pop();
      const speedMul = Math.max(0.55, Math.pow(0.90, this.cycle - 1));
      this.roundLimit = Math.max(4.2, +(this.current.baseTime * speedMul).toFixed(2));
      this.roundTime = this.roundLimit;
      this.phase = 'intro';
      this.phaseTimer = 1.45;
      this.lastCountdownNum = 4;
      this.lastUrgentBeat = 99;
      this.verdict = null;
      this.particles = [];
      this.popups = [];
      this.mg = this._initMicrogame(this.current.id, this.cycle);
      this._syncHUD();
      this.audio.ready();
    }

    _finishGame() {
      this.status = 'gameover';
      this.phase = 'grade';
      this.phaseTimer = 0;
      const pct = this.mode === 'GAME_A'
        ? this.roundsCleared / ARCADE_TOTAL_ROUNDS
        : Math.min(1, this.roundsCleared / 10);

      if (this.score >= 12000 && pct >= 0.875) this.grade = 'S';
      else if (this.score >= 8500) this.grade = 'A';
      else if (this.score >= 5800) this.grade = 'B';
      else if (this.score >= 3000) this.grade = 'C';
      else this.grade = 'F';

      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.newBest = true;
        localStorage.setItem('bb_best', String(this.bestScore));
      }
      this._syncHUD();
      this._lastCoinsEarned = 0;
      if (window.SuiteCurrency && typeof window.SuiteCurrency.awardFromScore === 'function') {
        this._lastCoinsEarned = window.SuiteCurrency.awardFromScore('bishi-bashi', this.score) || 0;
      }
      if (window.updateMenuStats) window.updateMenuStats();
      this.audio.gradeFanfare(this.grade);
      if (this.grade === 'S' || this.grade === 'A' || this.grade === 'B') {
        this._spawnConfetti(VW / 2, VH * 0.4, 58);
      }
      if (this.overlayEl && this.overlayMsg) {
        const tag = this.newBest ? ' · NEW BEST!' : '';
        const reviveHint = this._canRevive() ? ' · GREEN: REVIVE 25¢' : '';
        this.overlayMsg.textContent = `GRADE ${this.grade} · ${this.score.toLocaleString()} PTS${tag}${reviveHint}`;
        this.overlayEl.classList.remove('hidden');
      }
    }

    _canRevive() {
      return Boolean(
        this.status === 'gameover' &&
        window.SuiteCurrency &&
        typeof window.SuiteCurrency.get === 'function' &&
        window.SuiteCurrency.get() >= 25
      );
    }

    tryRevive() {
      if (!this._canRevive()) return false;
      const spent = window.SuiteCurrency.spend(25, 'bishi-revive');
      if (spent === false) return false;
      this.lives = 1;
      this.status = 'playing';
      if (this.mode === 'GAME_A' && this.round >= ARCADE_TOTAL_ROUNDS) {
        this.round = Math.max(0, ARCADE_TOTAL_ROUNDS - 1);
      }
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this.flash = 0.35;
      this.flashColor = '#4ADE80';
      this.shake = 6;
      this._syncHUD();
      this._startLoop();
      this._nextRound();
      this._spawnPopup(VW / 2, VH * 0.36, 'REVIVED! +1', '#4ADE80', 26);
      return true;
    }

    _endRound(win, perfect = false, customLabel = null) {
      if (this.phase !== 'action') return;
      this.phase = 'verdict';
      this.phaseTimer = 1.25;
      this.hitstop = 0.08;

      if (win) {
        this.roundsCleared++;
        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        if (perfect) this.perfectCount++;
        const mult = 1 + (this.cycle - 1) * 0.25;
        const basePts = 1000;
        const timePts = Math.round(Math.max(0, this.roundTime) * 150);
        const comboPts = (this.combo - 1) * 200;
        const perfPts = perfect ? 250 : 0;
        const total = Math.round((basePts + timePts + comboPts + perfPts) * mult);
        this.score += total;
        this.verdict = {
          win: true,
          perfect,
          label: customLabel || (perfect ? 'PERFECT!' : 'GREAT!'),
          total, basePts, timePts, comboPts, perfPts, mult
        };
        this.flash = 0.35;
        this.flashColor = '#FEF08A';
        this.shake = 8;
        this._spawnConfetti(VW / 2, VH * 0.45, perfect ? 50 : 34);
        this.audio.great(perfect);
      } else {
        this.lives = Math.max(0, this.lives - 1);
        this.combo = 0;
        this.verdict = {
          win: false,
          perfect: false,
          label: customLabel || (this.roundTime <= 0 ? 'TOO SLOW!' : 'MISS!'),
          total: 0, basePts: 0, timePts: 0, comboPts: 0, perfPts: 0, mult: 1
        };
        this.flash = 0.4;
        this.flashColor = '#EF4444';
        this.shake = 14;
        this.audio.miss();
      }
      this._syncHUD();
    }

    /* -------------------- Effects -------------------- */
    _spawnPopup(x, y, text, color = '#FDE047', size = 20) {
      this.popups.push({ x, y, text, color, size, life: 0.65, maxLife: 0.65, vy: -58 });
    }

    _spawnBurst(x, y, color, count = 12, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(speed * 0.35, speed);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 45,
          size: rand(3.5, 7.5),
          color,
          rot: rand(0, Math.PI * 2),
          vr: rand(-10, 10),
          life: rand(0.32, 0.65),
          maxLife: 0.65,
          shape: Math.random() > 0.4 ? 'circle' : 'square',
          grav: 360
        });
      }
    }

    _spawnConfetti(x, y, count = 36) {
      const palette = ['#EF4444', '#FACC15', '#22C55E', '#3B82F6', '#EC4899', '#FFFFFF', '#F97316'];
      for (let i = 0; i < count; i++) {
        const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
        const sp = rand(140, 360);
        this.particles.push({
          x: x + rand(-40, 40),
          y: y + rand(-20, 20),
          vx: Math.cos(a) * sp + rand(-80, 80),
          vy: Math.sin(a) * sp,
          size: rand(5, 9),
          color: palette[i % palette.length],
          rot: rand(0, Math.PI * 2),
          vr: rand(-14, 14),
          life: rand(0.85, 1.35),
          maxLife: 1.35,
          shape: 'rect',
          grav: 380
        });
      }
    }

    /* -------------------- Microgame Initializers -------------------- */
    _initMicrogame(id, cycle) {
      const c = Math.min(cycle, 5);
      switch (id) {
        case 'daruma': {
          const count = 9 + Math.min(4, c);
          const stack = [];
          for (let i = 0; i < count; i++) stack.push(randInt(0, 2));
          return {
            stack,
            total: count,
            flying: [],
            stun: 0,
            mistakes: 0,
            squash: 0,
            malletSide: 0,
            malletTimer: 0
          };
        }
        case 'perm': {
          const target = 6 + Math.min(4, c);
          return {
            target,
            hits: 0,
            misses: 0,
            afro: 22,
            afroColor: 0,
            promptColor: randInt(0, 2),
            beatTime: Math.max(0.68, 1.02 - (c - 1) * 0.08),
            beatClock: 0,
            lockedBeat: false,
            zap: 0,
            sparkle: 0,
            dancePhase: 0
          };
        }
        case 'pie': {
          return {
            stage: 'sprint', // 'sprint' | 'aim' | 'fly'
            sprintClock: Math.min(3.4, this.roundLimit * 0.46),
            speed: 0,
            lastBtn: -1,
            stride: 0,
            scrollX: 0,
            angle: 12,
            angleDir: 1,
            angleSpeed: 108 + (c - 1) * 20,
            targetDist: 50 + Math.min(10, (c - 1) * 3),
            pieX: 0, pieY: 0, pieVX: 0, pieVY: 0,
            finalDist: 0,
            flyDone: false,
            flyTimer: 0,
            lockedAngle: 45
          };
        }
        case 'soda': {
          return {
            pressure: 0,
            goal: 100,
            lastBtn: -1,
            shakeAmt: 0,
            fizzLevel: 0,
            launched: false,
            rocketY: 0,
            rocketVy: 0,
            rocketTime: 0,
            bubbles: []
          };
        }
        case 'bomb': {
          return {
            holder: 'player', // 'player' | 'toRival' | 'rival' | 'toPlayer'
            cranks: 0,
            cranksNeed: 3,
            passes: 0,
            passesNeed: 2 + Math.min(2, c - 1),
            travel: 0,
            rivalTimer: 0,
            stun: 0,
            exploded: false,
            fuseLeft: Math.max(5.2, 7.6 - (c - 1) * 0.45),
            fuseMax: Math.max(5.2, 7.6 - (c - 1) * 0.45),
            mistakes: 0
          };
        }
        case 'meat': {
          return {
            height: 0,     // 0..10m
            vy: 0,
            maxHeight: 2.2,
            targetHeight: 8.6,
            bounces: 0,
            flops: 0,
            chomped: false,
            springSquash: 0,
            goodFlash: 0,
            missCooldown: 0
          };
        }
        case 'burger': {
          const len = 5 + Math.min(3, c);
          const order = [];
          for (let i = 0; i < len; i++) order.push(randInt(0, 2));
          return {
            order,
            placed: [],
            falling: [],
            stun: 0,
            mistakes: 0,
            crownY: -120,
            doneAnim: 0,
            mood: 1
          };
        }
        case 'bean': {
          return {
            lane: 1,
            chomped: 0,
            goal: 6 + Math.min(4, c),
            badHits: 0,
            beans: [],
            spawnTimer: 0.25,
            chompAnim: 0,
            coughAnim: 0,
            spawnRate: Math.max(0.42, 0.68 - (c - 1) * 0.06)
          };
        }
        case 'piano': {
          const goal = 7 + Math.min(4, c);
          return {
            goal,
            hits: 0,
            misses: 0,
            notes: [],
            spawnTimer: 0.25,
            noteIdx: 0,
            keyGlow: [0, 0, 0],
            duckFlash: 0,
            spawnRate: Math.max(0.45, 0.72 - (c - 1) * 0.06),
            fallSpeed: 155 + (c - 1) * 26
          };
        }
        case 'ufo': {
          const target = randInt(0, 2);
          return {
            roundIdx: 0,
            roundsNeed: 2,
            subPhase: 'streak', // 'streak' | 'pick' | 'reveal'
            targetVariant: target,
            choices: shuffle([0, 1, 2]),
            ufoX: -70,
            ufoY: 112 + rand(-18, 22),
            ufoSpeed: 420 + (c - 1) * 95,
            pickResult: null,
            pickedBtn: -1,
            revealTimer: 0
          };
        }
        case 'mole': {
          return {
            active: randInt(0, 2),
            isBomb: false,
            timer: 0.72,
            hits: 0,
            goal: 5 + Math.min(4, c - 1)
          };
        }
        case 'traffic': {
          return {
            carLane: randInt(0, 2),
            carColor: randInt(0, 2),
            progress: 0,
            speed: 0.85 + (c - 1) * 0.14,
            cleared: 0,
            goal: 5 + Math.min(3, c - 1)
          };
        }
        case 'melon': {
          return {
            phaseT: 0,
            ready: false,
            readyDur: Math.max(0.45, 0.9 - (c - 1) * 0.08),
            slices: 0,
            goal: 3,
            flashColor: randInt(0, 2)
          };
        }
        case 'iron': {
          return {
            reps: 0,
            goal: 16 + Math.min(10, (c - 1) * 3),
            height: 0,
            lastBtn: -1
          };
        }
      }
      return {};
    }

    /* -------------------- Button Input Router -------------------- */
    _handleButton(colorIdx) {
      if (this.status === 'gameover') {
        if (colorIdx === 1 && this._canRevive()) {
          this.tryRevive();
        }
        return;
      }
      if (this.status === 'idle') return;
      this.audio.slam(colorIdx);
      if (this.phase !== 'action' || !this.mg || !this.current) return;

      const id = this.current.id;
      const mg = this.mg;

      if (id === 'daruma') {
        if (mg.stun > 0 || mg.stack.length === 0) return;
        const bottom = mg.stack[0];
        if (colorIdx === bottom) {
          mg.stack.shift();
          mg.malletSide = colorIdx === 0 ? -1 : 1;
          mg.malletTimer = 0.14;
          mg.squash = 0.35;
          const dir = colorIdx === 2 ? 1 : -1;
          mg.flying.push({ x: VW / 2, y: 266, vx: dir * 480, vy: -95, rot: 0, vr: dir * 13, color: bottom });
          this.shake = 5;
          this._spawnBurst(VW / 2 + dir * 24, 266, COL_BTN_HI[bottom], 9, 150);
          this._spawnPopup(VW / 2 + rand(-28, 28), 220, 'WHACK!', '#FEF08A', 17);
          this.audio.woodClack();
          if (mg.stack.length === 0) {
            this._endRound(true, mg.mistakes === 0, mg.mistakes === 0 ? 'PERFECT!' : 'CLEARED!');
          }
        } else {
          mg.mistakes++;
          mg.stun = 0.30;
          this.shake = 9;
          this.flash = 0.2;
          this.flashColor = '#EF4444';
          this._spawnPopup(VW / 2, 200, 'BONK!', '#FCA5A5', 22);
          this.audio.wrong();
        }
      } else if (id === 'perm') {
        if (mg.lockedBeat) return;
        const frac = mg.beatClock / mg.beatTime;
        const onBeat = frac >= 0.42 && frac <= 0.96;
        if (colorIdx === mg.promptColor && onBeat) {
          mg.hits++;
          mg.lockedBeat = true;
          mg.afro = Math.min(92, mg.afro + 9.5);
          mg.afroColor = (mg.afroColor + 1) % 3;
          mg.sparkle = 0.4;
          const isPerf = Math.abs(frac - 0.78) < 0.14;
          this._spawnBurst(VW / 2, 138, '#FDE047', isPerf ? 18 : 11, 210);
          this._spawnPopup(VW / 2, 92, isPerf ? 'FUNKY!' : 'GROOVY!', isPerf ? '#FDE047' : '#F472B6', 20);
          this.audio.discoBeat(true, mg.hits);
          this.shake = 4;
          if (mg.hits >= mg.target) {
            this._endRound(true, mg.misses === 0, mg.misses === 0 ? 'DISCO KING!' : 'GREAT!');
          }
        } else {
          mg.misses++;
          mg.lockedBeat = true;
          mg.afro = Math.max(16, mg.afro - 6);
          mg.zap = 0.28;
          this.shake = 7;
          this._spawnPopup(VW / 2, 110, colorIdx !== mg.promptColor ? 'WRONG!' : 'OFF-BEAT!', '#93C5FD', 18);
          this.audio.discoBeat(false, 0);
        }
      } else if (id === 'pie') {
        if (mg.stage === 'sprint') {
          if (colorIdx === 0 || colorIdx === 2) {
            const alt = mg.lastBtn !== -1 && mg.lastBtn !== colorIdx;
            mg.lastBtn = colorIdx;
            mg.speed = Math.min(100, mg.speed + (alt ? 9.5 : 5.0));
            mg.stride += 1;
            this._spawnBurst(118, 250, '#FDE68A', 4, 90);
            this.audio.step();
          } else {
            // Allow G early only as tiny boost nudge with reminder
            this._spawnPopup(260, 128, 'ALT R + B!', '#FEF08A', 17);
          }
        } else if (mg.stage === 'aim') {
          if (colorIdx === 1 || colorIdx === 0 || colorIdx === 2) {
            mg.lockedAngle = mg.angle;
            mg.stage = 'fly';
            const angleDiff = Math.abs(mg.angle - 45);
            const angleEff = clamp(1 - angleDiff / 42, 0.2, 1);
            const spdEff = clamp(mg.speed / 100, 0.28, 1);
            mg.finalDist = Math.round(spdEff * 52 + angleEff * 40);
            mg.pieX = 148;
            mg.pieY = 212;
            const rad = (mg.angle * Math.PI) / 180;
            const v0 = 330 + spdEff * 260;
            mg.pieVX = Math.cos(rad) * v0;
            mg.pieVY = -Math.sin(rad) * v0;
            this.shake = 6;
            this._spawnPopup(160, 170, angleDiff < 12 ? 'SWEET!' : 'THROW!', '#FEF08A', 22);
            this.audio.whoosh();
          }
        }
      } else if (id === 'soda') {
        if (mg.launched) return;
        const alt = mg.lastBtn !== -1 && mg.lastBtn !== colorIdx;
        mg.lastBtn = colorIdx;
        const gain = (colorIdx === 1 ? 3.8 : (alt ? 6.2 : 4.2));
        mg.pressure = Math.min(100, mg.pressure + gain);
        mg.shakeAmt = Math.min(12, mg.shakeAmt + 5);
        mg.fizzLevel = mg.pressure / 100;
        this.shake = 2.5 + mg.fizzLevel * 3.5;
        this.audio.fizz(mg.fizzLevel);
        for (let i = 0; i < 3; i++) {
          mg.bubbles.push({
            x: VW / 2 + rand(-22, 22),
            y: 138,
            vx: rand(-90, 90),
            vy: rand(-190, -70),
            r: rand(4, 10),
            life: rand(0.3, 0.6)
          });
        }
        if (mg.pressure >= 100) {
          mg.launched = true;
          mg.rocketVy = -580;
          this.shake = 12;
          this.flash = 0.25;
          this.flashColor = '#FFFFFF';
          this._spawnBurst(VW / 2, 220, '#F1FAEE', 24, 240);
          this._spawnPopup(VW / 2, 130, 'BLAST OFF!!', '#FDE047', 26);
          this.audio.launch();
        }
      } else if (id === 'bomb') {
        if (mg.stun > 0 || mg.holder !== 'player') return;
        if (mg.cranks < mg.cranksNeed) {
          if (colorIdx === 1) {
            mg.cranks++;
            this._spawnBurst(155, 190, '#FDE047', 7, 130);
            this._spawnPopup(155, 138, `CRANK ${mg.cranks}/${mg.cranksNeed}!`, '#86EFAC', 16);
            this.audio.crank();
            this.shake = 3.5;
          } else {
            mg.mistakes++;
            mg.stun = 0.24;
            this._spawnPopup(155, 145, 'HIT GREEN!', '#FCA5A5', 18);
            this.audio.wrong();
          }
        } else {
          if (colorIdx === 0 || colorIdx === 2) {
            mg.holder = 'toRival';
            mg.travel = 0;
            this._spawnPopup(260, 118, 'PASS!!', '#FDE047', 24);
            this.audio.toss();
          } else {
            mg.mistakes++;
            mg.stun = 0.22;
            this._spawnPopup(155, 145, 'PRESS R/B!', '#FCA5A5', 18);
            this.audio.wrong();
          }
        }
      } else if (id === 'meat') {
        if (mg.chomped || mg.missCooldown > 0) return;
        const inGold = mg.height <= 1.25;
        if (inGold) {
          mg.bounces++;
          const power = clamp(mg.bounces / 3.6, 0.35, 1.0);
          const jumpVel = 7.4 + mg.bounces * 2.1;
          mg.vy = jumpVel;
          mg.springSquash = 1.0;
          mg.goodFlash = 0.35;
          this.shake = 6;
          this._spawnBurst(VW / 2, 268, '#FDE047', 14, 190);
          this._spawnPopup(VW / 2, 210, mg.bounces >= 3 ? 'MEGA BOING!' : 'BOING!', '#FEF08A', 21);
          this.audio.boing(power);
        } else {
          mg.flops++;
          mg.missCooldown = 0.28;
          this._spawnPopup(VW / 2, 190, 'WAIT!', '#93C5FD', 18);
          this.audio.wrong();
        }
      } else if (id === 'burger') {
        if (mg.stun > 0 || mg.placed.length >= mg.order.length) return;
        const needed = mg.order[mg.placed.length];
        if (colorIdx === needed) {
          const idx = mg.placed.length;
          mg.placed.push(needed);
          mg.falling.push({ color: needed, targetIdx: idx, y: 38, vy: 560, bounce: 0 });
          this.audio.burgerDrop(idx);
          this._spawnBurst(255, 240 - idx * 20, COL_BTN_HI[needed], 8, 120);
          this.shake = 3.5;
          if (mg.placed.length >= mg.order.length) {
            mg.doneAnim = 0.55;
            this.audio.bell();
            this._spawnPopup(255, 92, 'ORDER UP!', '#FDE047', 24);
          }
        } else {
          mg.mistakes++;
          mg.stun = 0.28;
          mg.mood = 0;
          this.shake = 8;
          this._spawnBurst(255, 190, '#EF4444', 10, 150);
          this._spawnPopup(255, 165, 'SPLAT!', '#FCA5A5', 22);
          this.audio.wrong();
        }
      } else if (id === 'bean') {
        mg.lane = colorIdx;
        mg.chompAnim = 0.22;
        const laneX = [132, 260, 388][colorIdx];
        // Check closest bean/bomb near mouth (y: 196..278)
        let best = null;
        let bestDist = 999;
        for (const b of mg.beans) {
          if (b.lane !== colorIdx || b.caught) continue;
          const d = Math.abs(b.y - 238);
          if (d < 50 && d < bestDist) { bestDist = d; best = b; }
        }
        if (best) {
          best.caught = true;
          if (best.isBomb) {
            mg.badHits++;
            mg.coughAnim = 0.45;
            this.shake = 10;
            this.flash = 0.25;
            this.flashColor = '#4ADE80';
            this._spawnBurst(laneX, 232, '#1F2937', 16, 180);
            this._spawnPopup(laneX, 182, 'YUCK!!', '#86EFAC', 22);
            this.audio.wrong();
            if (mg.badHits >= 2) this._endRound(false, false, 'STINKED!');
          } else {
            mg.chomped++;
            this._spawnBurst(laneX, 234, COL_BTN_HI[best.lane], 10, 150);
            this._spawnPopup(laneX, 186, 'CHOMP!', '#FEF08A', 19);
            this.audio.chomp();
            this.shake = 3.5;
            if (mg.chomped >= mg.goal) {
              this._endRound(true, mg.badHits === 0, mg.badHits === 0 ? 'YUMMY!' : 'CHOMPED!');
            }
          }
        }
      } else if (id === 'piano') {
        mg.keyGlow[colorIdx] = 0.22;
        let hit = null;
        let bestDist = 999;
        for (const n of mg.notes) {
          if (n.lane !== colorIdx || n.done) continue;
          const d = Math.abs(n.y - 234);
          if (d < 44 && d < bestDist) { bestDist = d; hit = n; }
        }
        const laneX = [165, 260, 355][colorIdx];
        if (hit) {
          hit.done = true;
          if (hit.isDuck) {
            mg.misses++;
            mg.duckFlash = 0.4;
            this.shake = 9;
            this._spawnBurst(laneX, 234, '#FDE047', 12, 160);
            this._spawnPopup(laneX, 185, 'SQUEAK!!', '#FDE047', 22);
            this.audio.duckSqueak();
            if (mg.misses >= 3) this._endRound(false, false, 'QUACKED!');
          } else {
            mg.hits++;
            this.audio.piano(mg.noteIdx++);
            this._spawnBurst(laneX, 234, COL_BTN_HI[colorIdx], 10, 150);
            this._spawnPopup(laneX, 192, bestDist < 16 ? '♪ PERFECT' : '♪ NICE', '#FEF08A', 16);
            if (mg.hits >= mg.goal) {
              this._endRound(true, mg.misses === 0, mg.misses === 0 ? 'MAESTRO!' : 'BRAVO!');
            }
          }
        } else {
          mg.misses++;
          this._spawnPopup(laneX, 200, 'CLUNK!', '#FCA5A5', 16);
          this.audio.wrong();
          if (mg.misses >= 3) this._endRound(false, false, 'OUT OF TUNE!');
        }
      } else if (id === 'ufo') {
        if (mg.subPhase !== 'pick') return;
        const chosen = mg.choices[colorIdx];
        mg.pickedBtn = colorIdx;
        mg.subPhase = 'reveal';
        mg.revealTimer = 0.65;
        if (chosen === mg.targetVariant) {
          mg.pickResult = 'ok';
          this.audio.ufoPick(true);
          this._spawnBurst([112, 260, 408][colorIdx], 195, '#4ADE80', 18, 200);
          this._spawnPopup([112, 260, 408][colorIdx], 125, 'SPOTTED!', '#86EFAC', 22);
        } else {
          mg.pickResult = 'bad';
          this.audio.ufoPick(false);
          this.shake = 10;
          this._spawnPopup([112, 260, 408][colorIdx], 125, 'NOPE!', '#FCA5A5', 22);
        }
      } else if (id === 'mole') {
        if (colorIdx === mg.active) {
          if (mg.isBomb) {
            this.shake = 12;
            this._endRound(false, false, 'BOOM!');
          } else {
            mg.hits++;
            this._spawnBurst([120, 260, 400][colorIdx], 210, COL_BTN[colorIdx], 12, 160);
            this._spawnPopup([120, 260, 400][colorIdx], 150, 'WHACK!', '#FDE047', 18);
            if (mg.hits >= mg.goal) {
              this._endRound(true, true, 'MOLE KING!');
            } else {
              mg.active = randInt(0, 2);
              mg.isBomb = Math.random() < 0.24;
              mg.timer = mg.isBomb ? 0.65 : 0.95;
            }
          }
        } else {
          this.shake = 6;
          this._spawnPopup([120, 260, 400][colorIdx], 160, 'MISS!', '#FCA5A5', 16);
        }
      } else if (id === 'traffic') {
        if (colorIdx === mg.carColor) {
          mg.cleared++;
          this._spawnBurst(260, 195, COL_BTN[colorIdx], 12, 170);
          this._spawnPopup(260, 130, 'GO!', '#86EFAC', 20);
          if (mg.cleared >= mg.goal) {
            this._endRound(true, true, 'CLEAR ROAD!');
          } else {
            mg.carLane = randInt(0, 2);
            mg.carColor = randInt(0, 2);
            mg.progress = 0;
          }
        } else {
          this.shake = 10;
          this._endRound(false, false, 'HONK! CRASH!');
        }
      } else if (id === 'melon') {
        if (mg.ready && colorIdx === mg.flashColor) {
          mg.slices++;
          this._spawnBurst(260, 195, '#4ADE80', 18, 220);
          this._spawnPopup(260, 120, 'SLICE!', '#FDE047', 24);
          if (mg.slices >= mg.goal) {
            this._endRound(true, true, 'CHOP MASTER!');
          } else {
            mg.ready = false;
            mg.phaseT = 0;
            mg.flashColor = randInt(0, 2);
          }
        } else {
          this.shake = 8;
          this._endRound(false, false, mg.ready ? 'WRONG BLADE!' : 'TOO EARLY!');
        }
      } else if (id === 'iron') {
        if (colorIdx !== mg.lastBtn) {
          mg.lastBtn = colorIdx;
          mg.reps++;
          mg.height = Math.min(1, mg.reps / mg.goal);
          this._spawnBurst(260, 180, '#F5B700', 6, 130);
          if (mg.reps >= mg.goal) {
            this._endRound(true, true, 'CHAMP LIFT!');
          }
        }
      }
    }

    /* -------------------- Fixed-Timestep Update -------------------- */
    _update(dt) {
      this.t += dt;
      for (let i = 0; i < 3; i++) {
        if (this.btnPressed[i] > 0) this.btnPressed[i] = Math.max(0, this.btnPressed[i] - dt);
      }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.8);

      // Update particles & popups even during hitstop
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life -= dt;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        p.y += p.vy * dt;
        p.vy *= 0.92;
      }

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return;
      }

      if (this.phase === 'intro') {
        this.phaseTimer -= dt;
        const cNum = Math.ceil(Math.max(0, this.phaseTimer - 0.15) / 0.43);
        if (cNum >= 1 && cNum <= 3 && cNum < this.lastCountdownNum) {
          this.lastCountdownNum = cNum;
          this.audio.countdownTick(cNum);
        }
        if (this.phaseTimer <= 0) {
          this.phase = 'action';
          this.audio.go();
          this._spawnPopup(VW / 2, VH * 0.42, 'GO!', '#FEF08A', 48);
          if (this.current.id === 'ufo') this.audio.ufoZip();
        }
      } else if (this.phase === 'action') {
        this.roundTime = Math.max(0, this.roundTime - dt);
        // Urgent ticking in final 2.5s
        if (this.roundTime <= 2.5 && this.roundTime > 0) {
          const step = this.roundTime < 1.2 ? 0.25 : 0.48;
          const beat = Math.floor(this.roundTime / step);
          if (beat < this.lastUrgentBeat) {
            this.lastUrgentBeat = beat;
            this.audio.tickUrgent(this.roundTime < 1.2);
          }
        }
        this._updateMicrogame(dt);
        if (this.phase === 'action' && this.roundTime <= 0) {
          const cid = this.current.id;
          if (cid === 'bomb' && (this.mg.holder === 'rival' || this.mg.holder === 'toRival')) {
            this._endRound(true, true, 'SAFE!!');
          } else if (cid === 'soda' && this.mg.launched) {
            this._endRound(true, false, 'LIFTOFF!');
          } else if (cid === 'burger' && this.mg.doneAnim > 0) {
            this._endRound(true, this.mg.mistakes === 0, 'ORDER UP!');
          } else if (cid === 'pie' && this.mg.stage === 'fly') {
            const win = this.mg.finalDist >= this.mg.targetDist;
            this._endRound(win, this.mg.finalDist >= 75, win ? `${this.mg.finalDist}m!` : `ONLY ${this.mg.finalDist}m`);
          } else {
            this._endRound(false, false, 'TOO SLOW!');
          }
        }
      } else if (this.phase === 'verdict') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this._nextRound();
        }
      }
    }

    _updateMicrogame(dt) {
      const id = this.current.id;
      const mg = this.mg;

      if (id === 'daruma') {
        if (mg.stun > 0) mg.stun = Math.max(0, mg.stun - dt);
        if (mg.squash > 0) mg.squash = Math.max(0, mg.squash - dt * 2.8);
        if (mg.malletTimer > 0) mg.malletTimer = Math.max(0, mg.malletTimer - dt);
        for (let i = mg.flying.length - 1; i >= 0; i--) {
          const f = mg.flying[i];
          f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; f.rot += f.vr * dt;
          if (f.x < -80 || f.x > VW + 80 || f.y > VH + 80) mg.flying.splice(i, 1);
        }
      } else if (id === 'perm') {
        mg.dancePhase += dt * 7;
        if (mg.zap > 0) mg.zap = Math.max(0, mg.zap - dt);
        if (mg.sparkle > 0) mg.sparkle = Math.max(0, mg.sparkle - dt);
        mg.beatClock += dt;
        if (mg.beatClock >= mg.beatTime) {
          if (!mg.lockedBeat) {
            mg.misses++;
            mg.afro = Math.max(16, mg.afro - 4);
            mg.zap = 0.2;
          }
          mg.beatClock = 0;
          mg.lockedBeat = false;
          mg.promptColor = randInt(0, 2);
        }
      } else if (id === 'pie') {
        if (mg.stage === 'sprint') {
          mg.sprintClock -= dt;
          mg.scrollX += (80 + mg.speed * 4.2) * dt;
          mg.speed = Math.max(0, mg.speed - dt * 10);
          if (mg.sprintClock <= 0) {
            mg.stage = 'aim';
            this._spawnPopup(VW / 2, 118, 'HIT GREEN TO THROW!', '#FEF08A', 20);
          }
        } else if (mg.stage === 'aim') {
          mg.angle += mg.angleDir * mg.angleSpeed * dt;
          if (mg.angle >= 80) { mg.angle = 80; mg.angleDir = -1; }
          if (mg.angle <= 6) { mg.angle = 6; mg.angleDir = 1; }
          if (this.roundTime <= 1.25) {
            this._handleButton(1); // auto-throw if player froze
          }
        } else if (mg.stage === 'fly') {
          mg.flyTimer += dt;
          mg.pieX += mg.pieVX * dt;
          mg.pieY += mg.pieVY * dt;
          mg.pieVY += 520 * dt;
          if (mg.pieY >= 242 || mg.flyTimer >= 1.15) {
            mg.pieY = Math.min(242, mg.pieY);
            this._spawnBurst(clamp(mg.pieX, 60, VW - 40), mg.pieY, '#FFFFFF', 22, 200);
            const win = mg.finalDist >= mg.targetDist;
            this._endRound(win, mg.finalDist >= 75, win ? `${mg.finalDist}m!` : `ONLY ${mg.finalDist}m`);
          }
        }
      } else if (id === 'soda') {
        mg.shakeAmt = Math.max(0, mg.shakeAmt - dt * 18);
        if (!mg.launched) {
          mg.pressure = Math.max(0, mg.pressure - dt * 9);
          mg.fizzLevel = mg.pressure / 100;
        } else {
          mg.rocketTime += dt;
          mg.rocketY += mg.rocketVy * dt;
          mg.rocketVy -= 360 * dt;
          if (mg.rocketTime >= 0.95) {
            this._endRound(true, this.roundTime >= 1.6, this.roundTime >= 1.6 ? 'SUPERSONIC!' : 'LIFTOFF!');
          }
        }
        for (let i = mg.bubbles.length - 1; i >= 0; i--) {
          const b = mg.bubbles[i];
          b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.life <= 0) mg.bubbles.splice(i, 1);
        }
      } else if (id === 'bomb') {
        if (mg.stun > 0) mg.stun = Math.max(0, mg.stun - dt);
        mg.fuseLeft -= dt;
        if (mg.fuseLeft <= 0 && !mg.exploded) {
          mg.exploded = true;
          this.audio.boom();
          this.shake = 18;
          this._spawnBurst(mg.holder === 'rival' ? 375 : 145, 195, '#F97316', 32, 280);
          if (mg.holder === 'rival' || mg.holder === 'toRival') {
            this._endRound(true, true, 'KABOOM RIVAL!');
          } else {
            this._endRound(false, false, 'BOOM!');
          }
          return;
        }
        if (mg.holder === 'toRival') {
          mg.travel += dt * 2.5;
          if (mg.travel >= 1) {
            mg.passes++;
            mg.holder = 'rival';
            mg.rivalTimer = 0.55;
            if (mg.passes >= mg.passesNeed) {
              mg.exploded = true;
              this.audio.boom();
              this._spawnBurst(375, 195, '#F97316', 28, 260);
              this._endRound(true, mg.mistakes === 0, 'KO BOOM!!');
            }
          }
        } else if (mg.holder === 'rival') {
          mg.rivalTimer -= dt;
          if (mg.rivalTimer <= 0) {
            mg.holder = 'toPlayer';
            mg.travel = 0;
            this.audio.toss();
          }
        } else if (mg.holder === 'toPlayer') {
          mg.travel += dt * 2.3;
          if (mg.travel >= 1) {
            mg.holder = 'player';
            mg.cranks = 0;
          }
        }
      } else if (id === 'meat') {
        if (mg.springSquash > 0) mg.springSquash = Math.max(0, mg.springSquash - dt * 3.2);
        if (mg.goodFlash > 0) mg.goodFlash = Math.max(0, mg.goodFlash - dt);
        if (mg.missCooldown > 0) mg.missCooldown = Math.max(0, mg.missCooldown - dt);
        mg.vy -= 18.5 * dt;
        mg.height += mg.vy * dt;
        if (mg.height <= 0) {
          mg.height = 0;
          // Gentle automatic rebound so player always gets another rhythm window
          mg.vy = Math.max(5.8, Math.abs(mg.vy) * 0.42);
        }
        if (mg.height >= mg.targetHeight && !mg.chomped) {
          mg.chomped = true;
          this.audio.chomp();
          this._spawnBurst(VW / 2, 92, '#FDE047', 24, 220);
          this._endRound(true, mg.flops === 0, mg.flops === 0 ? 'MEAT KING!' : 'CHOMP!!');
        }
      } else if (id === 'burger') {
        if (mg.stun > 0) {
          mg.stun = Math.max(0, mg.stun - dt);
          if (mg.stun === 0) mg.mood = 1;
        }
        for (let i = mg.falling.length - 1; i >= 0; i--) {
          const f = mg.falling[i];
          const ty = 248 - f.targetIdx * 19;
          f.y += f.vy * dt;
          if (f.y >= ty) {
            f.y = ty;
            mg.falling.splice(i, 1);
          }
        }
        if (mg.doneAnim > 0) {
          mg.doneAnim -= dt;
          const topTarget = 248 - mg.order.length * 19;
          mg.crownY = lerp(mg.crownY, topTarget, dt * 14);
          if (mg.doneAnim <= 0) {
            this._endRound(true, mg.mistakes === 0, mg.mistakes === 0 ? '5-STAR CHEF!' : 'TASTY!');
          }
        }
      } else if (id === 'bean') {
        if (mg.chompAnim > 0) mg.chompAnim = Math.max(0, mg.chompAnim - dt);
        if (mg.coughAnim > 0) mg.coughAnim = Math.max(0, mg.coughAnim - dt);
        mg.spawnTimer -= dt;
        if (mg.spawnTimer <= 0) {
          mg.spawnTimer = mg.spawnRate;
          const isBomb = Math.random() < 0.22 && mg.beans.length > 0;
          const lane = randInt(0, 2);
          mg.beans.push({
            lane,
            isBomb,
            y: 66,
            vy: 120 + (this.cycle - 1) * 20,
            caught: false,
            rot: rand(0, Math.PI * 2)
          });
        }
        for (let i = mg.beans.length - 1; i >= 0; i--) {
          const b = mg.beans[i];
          if (b.caught) { mg.beans.splice(i, 1); continue; }
          b.y += b.vy * dt;
          b.rot += dt * 4;
          if (b.y > 300) mg.beans.splice(i, 1);
        }
      } else if (id === 'piano') {
        for (let i = 0; i < 3; i++) {
          if (mg.keyGlow[i] > 0) mg.keyGlow[i] = Math.max(0, mg.keyGlow[i] - dt);
        }
        if (mg.duckFlash > 0) mg.duckFlash = Math.max(0, mg.duckFlash - dt);
        mg.spawnTimer -= dt;
        if (mg.spawnTimer <= 0) {
          mg.spawnTimer = mg.spawnRate;
          const isDuck = Math.random() < 0.22;
          mg.notes.push({ lane: randInt(0, 2), y: 58, isDuck, done: false });
        }
        for (let i = mg.notes.length - 1; i >= 0; i--) {
          const n = mg.notes[i];
          if (n.done) { mg.notes.splice(i, 1); continue; }
          n.y += mg.fallSpeed * dt;
          if (n.y > 282) {
            if (!n.isDuck) {
              mg.misses++;
              if (mg.misses >= 3) this._endRound(false, false, 'MISSED 3!');
            }
            mg.notes.splice(i, 1);
          }
        }
      } else if (id === 'ufo') {
        if (mg.subPhase === 'streak') {
          mg.ufoX += mg.ufoSpeed * dt;
          if (mg.ufoX > VW + 90) {
            mg.subPhase = 'pick';
            mg.choices = shuffle([0, 1, 2]);
          }
        } else if (mg.subPhase === 'reveal') {
          mg.revealTimer -= dt;
          if (mg.revealTimer <= 0) {
            if (mg.pickResult === 'bad') {
              this._endRound(false, false, 'WRONG UFO!');
            } else {
              mg.roundIdx++;
              if (mg.roundIdx >= mg.roundsNeed) {
                this._endRound(true, true, 'EAGLE EYES!');
              } else {
                mg.targetVariant = randInt(0, 2);
                mg.subPhase = 'streak';
                mg.ufoX = -70;
                mg.ufoY = 104 + rand(-18, 22);
                mg.ufoSpeed += 85;
                mg.pickResult = null;
                this.audio.ufoZip();
              }
            }
          }
        }
      } else if (id === 'mole') {
        mg.timer -= dt;
        if (mg.timer <= 0) {
          mg.active = randInt(0, 2);
          mg.isBomb = Math.random() < 0.25;
          mg.timer = mg.isBomb ? 0.65 : 0.9;
        }
      } else if (id === 'traffic') {
        mg.progress += dt * mg.speed;
        if (mg.progress >= 1) {
          this.shake = 10;
          this._endRound(false, false, 'ROADBLOCK!');
        }
      } else if (id === 'melon') {
        mg.phaseT += dt;
        if (!mg.ready && mg.phaseT >= 0.72) {
          mg.ready = true;
          mg.phaseT = 0;
        } else if (mg.ready && mg.phaseT >= mg.readyDur) {
          mg.ready = false;
          mg.phaseT = 0;
          mg.flashColor = randInt(0, 2);
        }
      } else if (id === 'iron') {
        mg.height = Math.max(mg.reps / mg.goal - dt * 0.08, 0);
      }
    }

    /* -------------------- Master Render -------------------- */
    _render() {
      const ctx = this.ctx;
      if (!ctx) return;
      const cw = this.viewW || VW;
      const ch = this.viewH || VH;
      const scale = this.viewScale || Math.min(cw / VW, ch / VH);
      const ox = this.viewOffsetX || (cw - VW * scale) / 2;
      const oy = this.viewOffsetY || (ch - VH * scale) / 2;

      // Cohesive arcade cabinet frame background across entire canvas
      ctx.save();
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
      bgGrad.addColorStop(0, '#1B253A');
      bgGrad.addColorStop(0.5, '#0F172A');
      bgGrad.addColorStop(1, '#080C15');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle arcade screen bezel border around letterboxed stage
      const sw = VW * scale;
      const sh = VH * scale;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.lineWidth = Math.max(1.5, Math.min(3, scale * 2));
      ctx.strokeRect(ox - 1, oy - 1, sw + 2, sh + 2);

      // Transform & clip to virtual 520x340 stage
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.rect(0, 0, VW, VH);
      ctx.clip();

      if (this.shake > 0.2) {
        ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
      }

      if (this.phase === 'idle') {
        this._drawIdleAttract(ctx);
      } else if (this.phase === 'grade') {
        this._drawGradeScreen(ctx);
      } else {
        this._drawMicrogame(ctx);
        this._drawTopBar(ctx);
        this._drawHintStrip(ctx);

        if (this.phase === 'action' && this.roundTime <= 2.5) {
          const pulse = 0.5 + 0.5 * Math.sin(this.t * 18);
          ctx.save();
          ctx.lineWidth = 6 + pulse * 4;
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + pulse * 0.45})`;
          ctx.strokeRect(3, 41, VW - 6, VH - 74);
          ctx.restore();
        }

        if (this.phase === 'intro') this._drawIntroBanner(ctx);
        if (this.phase === 'verdict') this._drawVerdictOverlay(ctx);
      }

      // Particles & Popups
      this._drawParticles(ctx);
      this._drawPopups(ctx);

      if (this.flash > 0.01) {
        ctx.save();
        ctx.globalAlpha = this.flash;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, VW, VH);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawParticles(ctx) {
      for (const p of this.particles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill();
        } else if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        }
        ctx.restore();
      }
    }

    _drawPopups(ctx) {
      for (const p of this.popups) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        const popScale = p.life > p.maxLife - 0.12 ? 1.28 : 1.0;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = a;
        drawStrokeText(ctx, p.text, 0, 0, p.size, p.color, INK, 4.5);
        ctx.restore();
      }
    }

    _drawTopBar(ctx) {
      // Bar background
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, VW, 38);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(0, 35, VW, 3);

      // Round badge
      roundRect(ctx, 8, 6, 78, 25, 6);
      ctx.fillStyle = '#DC2626'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      const rTxt = this.mode === 'GAME_A' ? `R${this.round}/${ARCADE_TOTAL_ROUNDS}` : `R${this.round}`;
      drawStrokeText(ctx, rTxt, 47, 19, 13, '#FFFFFF', INK, 2.5);

      // Timer bar
      const frac = this.phase === 'intro' ? 1 : clamp(this.roundTime / Math.max(0.1, this.roundLimit), 0, 1);
      const bx = 98, by = 9, bw = 204, bh = 18;
      roundRect(ctx, bx, by, bw, bh, 9);
      ctx.fillStyle = '#1E293B'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      const tCol = frac > 0.5 ? '#22C55E' : (frac > 0.28 ? '#FACC15' : (Math.sin(this.t * 22) > 0 ? '#EF4444' : '#F87171'));
      if (frac > 0.01) {
        roundRect(ctx, bx + 2, by + 2, (bw - 4) * frac, bh - 4, 7);
        ctx.fillStyle = tCol; ctx.fill();
      }
      drawStrokeText(ctx, `${this.roundTime.toFixed(1)}s`, bx + bw / 2, by + bh / 2 + 0.5, 11, '#FFFFFF', INK, 3);

      // 3 Gloved arcade hand lives
      for (let i = 0; i < 3; i++) {
        drawGlovedHand(ctx, 324 + i * 24, 19, 0.72, i < this.lives);
      }

      // Score
      drawStrokeText(ctx, String(this.score).padStart(6, '0'), VW - 12, 19, 15, '#FDE047', INK, 3, 'right');
    }

    _drawHintStrip(ctx) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 308, VW, 32);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 308, VW, 2);
      if (!this.current) return;
      for (let i = 0; i < 3; i++) {
        const cx = 92 + i * 168;
        const pressed = this.btnPressed[i] > 0 || this.btnDown[i];
        drawDomePill(ctx, cx - 34, 324, 9.5, i, COL_KEY[i], pressed, pressed);
        drawStrokeText(ctx, this.current.hints[i], cx + 14, 325, 12, pressed ? '#FEF08A' : '#E2E8F0', INK, 2.5);
      }
    }

    _drawIntroBanner(ctx) {
      const p = clamp(this.phaseTimer / 1.45, 0, 1);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.fillRect(0, 38, VW, 270);

      // Slanted arcade ribbon
      ctx.save();
      ctx.translate(VW / 2, 156);
      ctx.rotate(-0.045);
      roundRect(ctx, -230, -56, 460, 108, 16);
      ctx.fillStyle = this.current.accent; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      roundRect(ctx, -220, -46, 440, 88, 11);
      ctx.fillStyle = '#FEF08A'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();

      drawStrokeText(ctx, `ROUND ${this.round}${this.cycle > 1 ? ` · SPEED x${(1 + (this.cycle - 1) * 0.25).toFixed(2)}` : ''}`, 0, -28, 13, '#DC2626', '#FFFFFF', 3.5);
      drawStrokeText(ctx, this.current.title, 0, 2, 28, '#FFFFFF', INK, 6);
      drawStrokeText(ctx, this.current.sub, 0, 30, 13, '#1E293B', '#FFFFFF', 2.5);
      ctx.restore();

      // Dramatic 3.. 2.. 1.. pop!
      const cNum = Math.ceil(Math.max(0, this.phaseTimer - 0.15) / 0.43);
      if (cNum >= 1 && cNum <= 3) {
        const sc = 1 + (p * 0.25);
        ctx.save();
        ctx.translate(VW / 2, 250);
        ctx.scale(sc, sc);
        drawStarburst(ctx, 0, 0, 36, 24, 10, '#FACC15', INK, this.t * 3);
        drawStrokeText(ctx, String(cNum), 0, 2, 34, '#EF4444', INK, 5);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawVerdictOverlay(ctx) {
      const v = this.verdict;
      if (!v) return;
      ctx.save();
      ctx.fillStyle = v.win ? 'rgba(15, 23, 42, 0.35)' : 'rgba(69, 10, 10, 0.45)';
      ctx.fillRect(0, 38, VW, 270);

      const scaleIn = clamp((1.25 - this.phaseTimer) / 0.14, 0.3, 1.15);
      ctx.translate(VW / 2, 168);
      ctx.scale(scaleIn, scaleIn);
      drawStarburst(
        ctx, 0, 0, v.win ? 112 : 96, v.win ? 76 : 64, 14,
        v.win ? (v.perfect ? '#FDE047' : '#FACC15') : '#3B82F6',
        INK, this.t * (v.win ? 1.8 : -0.8)
      );
      drawStrokeText(ctx, v.label, 0, -8, v.win ? 38 : 34, v.win ? '#DC2626' : '#FFFFFF', INK, 7);
      if (v.win) {
        drawStrokeText(ctx, `+${v.total} PTS`, 0, 26, 20, '#FFFFFF', INK, 4.5);
        const detail = `SPEED +${v.timePts}${v.comboPts ? ` · COMBO +${v.comboPts}` : ''}${v.perfPts ? ` · PERF +${v.perfPts}` : ''}`;
        drawStrokeText(ctx, detail, 0, 50, 11.5, '#FEF08A', INK, 3);
      } else {
        drawStrokeText(ctx, this.lives > 0 ? `${this.lives} ${this.lives === 1 ? 'HAND' : 'HANDS'} LEFT!` : 'NO HANDS LEFT!', 0, 26, 17, '#FCA5A5', INK, 4);
      }
      ctx.restore();
    }

    _drawIdleAttract(ctx) {
      drawSunburst(ctx, VW / 2, VH / 2, 390, 16, '#DC2626', '#FACC15', this.t * 0.35);
      // Top arcade marquee
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, VW, 36);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(0, 34, VW, 3);
      drawStrokeText(ctx, '★ KONAMI-STYLE 3-BUTTON PARTY ARCADE ★', VW / 2, 18, 12.5, '#FEF08A', INK, 3);

      // Orbiting game icons around center logo
      const icons = ['DARUMA', 'AFRO', 'PIE', 'SODA', 'BOMB', 'MEAT', 'BURGER', 'BEAN', 'PIANO', 'UFO'];
      for (let i = 0; i < icons.length; i++) {
        const a = this.t * 0.5 + (i / icons.length) * Math.PI * 2;
        const ix = VW / 2 + Math.cos(a) * 195;
        const iy = 166 + Math.sin(a) * 92;
        roundRect(ctx, ix - 28, iy - 12, 56, 24, 8);
        ctx.fillStyle = COL_BTN[i % 3]; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        drawStrokeText(ctx, icons[i], ix, iy + 0.5, 9.5, '#FFFFFF', INK, 2.5);
      }

      // Main slanted logo card
      ctx.save();
      ctx.translate(VW / 2, 152);
      ctx.rotate(-0.04);
      drawStarburst(ctx, 0, 0, 128, 102, 16, '#FFFFFF', INK, -this.t * 0.2);
      drawStrokeText(ctx, 'BISHI', 0, -24, 52, '#EF4444', INK, 9);
      drawStrokeText(ctx, 'BASHI', 0, 22, 52, '#3B82F6', INK, 9);
      drawStrokeText(ctx, 'SPECIAL!', 0, 56, 20, '#FACC15', INK, 5);
      ctx.restore();

      // 3 Dome buttons bouncing
      for (let i = 0; i < 3; i++) {
        const bob = Math.sin(this.t * 5 + i * 1.1) * 5;
        drawDomePill(ctx, 180 + i * 80, 286 + bob, 20, i, COL_KEY[i], false, true);
      }

      drawStrokeText(ctx, '10 HILARIOUS MICROGAMES · PRESS START!', VW / 2, 326, 12.5, '#FFFFFF', INK, 4);
    }

    _drawGradeScreen(ctx) {
      drawSunburst(ctx, VW / 2, VH / 2, 380, 18,
        this.grade === 'F' ? '#334155' : '#2563EB',
        this.grade === 'F' ? '#1E293B' : '#7C3AED',
        this.t * 0.45
      );
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, VW, 38);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(0, 36, VW, 3);
      drawStrokeText(ctx, this.mode === 'GAME_A' ? 'ARCADE 8-ROUND RESULTS' : 'ENDLESS RUN RESULTS', VW / 2, 19, 15, '#FEF08A', INK, 3);

      // Grade emblem
      const gCol = { S: '#FDE047', A: '#4ADE80', B: '#60A5FA', C: '#FDBA74', F: '#94A3B8' }[this.grade] || '#FDE047';
      ctx.save();
      ctx.translate(152, 178);
      drawStarburst(ctx, 0, 0, 86, 62, 14, gCol, INK, this.t * 0.5);
      drawStrokeText(ctx, this.grade, 0, 6, 86, '#FFFFFF', INK, 10);
      drawStrokeText(ctx, 'GRADE', 0, -52, 16, '#DC2626', '#FFFFFF', 4);
      ctx.restore();

      // Stats card
      roundRect(ctx, 258, 86, 232, 188, 16);
      ctx.fillStyle = '#FEF9C3'; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

      const rows = [
        ['SCORE', this.score.toLocaleString()],
        ['BEST', this.bestScore.toLocaleString()],
        ['CLEARED', this.mode === 'GAME_A' ? `${this.roundsCleared}/${ARCADE_TOTAL_ROUNDS}` : `${this.roundsCleared}`],
        ['PERFECTS', `${this.perfectCount}`],
        ['MAX COMBO', `${this.maxCombo}x`]
      ];
      rows.forEach(([k, v], i) => {
        const y = 114 + i * 32;
        ctx.font = '900 13px "Arial Black", system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.fillStyle = '#334155'; ctx.fillText(k, 276, y);
        drawStrokeText(ctx, v, 472, y, 17, '#DC2626', '#FFFFFF', 3, 'right');
      });

      if (this.newBest) {
        ctx.save();
        ctx.translate(374, 86);
        ctx.rotate(0.08);
        roundRect(ctx, -64, -14, 128, 26, 12);
        ctx.fillStyle = '#EF4444'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        drawStrokeText(ctx, 'NEW BEST!', 0, 0, 12, '#FEF08A', INK, 3);
        ctx.restore();
      }
      if (this._canRevive()) {
        roundRect(ctx, 134, 286, 252, 40, 12);
        ctx.fillStyle = '#16A34A'; ctx.fill();
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#FEF08A'; ctx.stroke();
        drawDomePill(ctx, 166, 306, 12, 1, 'G', this.btnDown[1], true);
        drawStrokeText(ctx, 'REVIVE 25¢', 274, 307, 17, '#FFFFFF', INK, 4);
      } else {
        drawStrokeText(ctx, 'TAP OR PRESS R TO PLAY AGAIN!', VW / 2, 306, 15, '#FFFFFF', INK, 4);
      }
    }

    /* ==================== 10 MICROGAME RENDERERS ==================== */
    _drawMicrogame(ctx) {
      const id = this.current.id;
      if (id === 'daruma') this._drawDaruma(ctx);
      else if (id === 'perm') this._drawPerm(ctx);
      else if (id === 'pie') this._drawPie(ctx);
      else if (id === 'soda') this._drawSoda(ctx);
      else if (id === 'bomb') this._drawBomb(ctx);
      else if (id === 'meat') this._drawMeat(ctx);
      else if (id === 'burger') this._drawBurger(ctx);
      else if (id === 'bean') this._drawBean(ctx);
      else if (id === 'piano') this._drawPiano(ctx);
      else if (id === 'ufo') this._drawUFO(ctx);
      else if (id === 'mole') this._drawMole(ctx);
      else if (id === 'traffic') this._drawTraffic(ctx);
      else if (id === 'melon') this._drawMelon(ctx);
      else if (id === 'iron') this._drawIron(ctx);
    }

    _drawMole(ctx) {
      const mg = this.mg;
      [120, 260, 400].forEach((hx, i) => {
        ctx.fillStyle = '#291c12';
        ctx.beginPath(); ctx.ellipse(hx, 232, 46, 18, 0, 0, Math.PI * 2); ctx.fill();
        if (i === mg.active) {
          ctx.fillStyle = mg.isBomb ? '#18181b' : COL_BTN[i];
          ctx.beginPath(); ctx.arc(hx, 198, 28, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '900 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(mg.isBomb ? '💣' : COL_KEY[i], hx, 205);
        }
      });
      ctx.fillStyle = '#fff';
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`HITS ${mg.hits}/${mg.goal}`, 260, 108);
    }

    _drawTraffic(ctx) {
      const mg = this.mg;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(40, 140, 440, 120);
      const y = 160 + mg.carLane * 38;
      const x = 60 + mg.progress * 370;
      ctx.fillStyle = COL_BTN[mg.carColor];
      ctx.fillRect(x, y - 14, 48, 28);
      ctx.fillStyle = '#fff';
      ctx.font = '900 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(COL_NAME[mg.carColor], x + 24, y + 4);
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(448, 138, 8, 124);
      ctx.fillStyle = '#fff';
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.fillText(`CLEARED ${mg.cleared}/${mg.goal}`, 260, 108);
    }

    _drawMelon(ctx) {
      const mg = this.mg;
      ctx.fillStyle = '#166534';
      ctx.beginPath(); ctx.arc(260, 205, 52, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 4; ctx.stroke();
      if (mg.ready) {
        ctx.fillStyle = COL_BTN[mg.flashColor];
        ctx.font = '900 32px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`HIT ${COL_NAME[mg.flashColor]}!`, 260, 122);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = '800 18px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('WAIT FOR FLASH...', 260, 122);
      }
      ctx.fillStyle = '#FDE047';
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.fillText(`SLICES ${mg.slices}/${mg.goal}`, 260, 282);
    }

    _drawIron(ctx) {
      const mg = this.mg;
      const barY = 238 - mg.height * 112;
      // Lifter silhouette
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(260, 185, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(240, 202, 40, 48);
      // Barbell
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(150, barY - 4, 220, 8);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(140, barY - 24, 20, 48);
      ctx.fillRect(360, barY - 24, 20, 48);
      ctx.fillStyle = '#fff';
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`REPS ${mg.reps}/${mg.goal}`, 260, 102);
    }

    /* 1. QUICK DARUMA REMOVAL! */
    _drawDaruma(ctx) {
      const mg = this.mg;
      drawSunburst(ctx, VW / 2, 220, 390, 16, '#DC2626', '#F59E0B', this.t * 0.25);
      // Tatami floor
      ctx.fillStyle = '#D9B97E';
      ctx.fillRect(0, 274, VW, 36);
      ctx.strokeStyle = '#92400E'; ctx.lineWidth = 2;
      ctx.strokeRect(0, 274, VW, 36);

      // Progress pill
      roundRect(ctx, 18, 52, 118, 28, 8);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FACC15'; ctx.stroke();
      drawStrokeText(ctx, `LEFT: ${mg.stack.length}`, 77, 66, 13, '#FDE047', INK, 2.5);

      // Tower base stand
      ctx.fillStyle = '#78350F'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      roundRect(ctx, 206, 266, 108, 16, 4); ctx.fill(); ctx.stroke();

      // Draw stack discs bottom-to-top
      const discH = 18;
      const sx = 1 + mg.squash * 0.28;
      const sy = 1 - mg.squash * 0.22;
      ctx.save();
      ctx.translate(VW / 2, 266);
      ctx.scale(sx, sy);
      for (let i = 0; i < mg.stack.length; i++) {
        const c = mg.stack[i];
        const y = -(i + 1) * discH;
        const w = 88;
        roundRect(ctx, -w / 2, y, w, discH - 1, 6);
        ctx.fillStyle = COL_BTN[c];
        ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        // Wood sheen
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-w / 2 + 8, y + 3, w - 16, 4);
        if (i === 0) {
          // Highlight pulsing bottom block!
          const pulse = 0.5 + 0.5 * Math.sin(this.t * 16);
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = pulse > 0.5 ? '#FEF08A' : '#FFFFFF';
          roundRect(ctx, -w / 2 - 3, y - 2, w + 6, discH + 3, 7);
          ctx.stroke();
          drawStrokeText(ctx, COL_KEY[c], 0, y + discH / 2, 12, '#FFFFFF', INK, 3);
        }
      }
      // Daruma head sitting on top!
      const hy = -mg.stack.length * discH - 26;
      ctx.fillStyle = '#D62828';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, hy, 31, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Face oval
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath(); ctx.ellipse(0, hy - 2, 21, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Fierce brows + eyes
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-8, hy - 2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, hy - 2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-7, hy - 3, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(9, hy - 3, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.moveTo(-16, hy - 12); ctx.lineTo(-4, hy - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, hy - 12); ctx.lineTo(4, hy - 8); ctx.stroke();
      // Grin & gold belly stripes
      ctx.beginPath(); ctx.arc(0, hy + 5, 6, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-10, hy + 16, 20, 4);
      ctx.restore();

      // Pointer arrow to bottom color
      if (mg.stack.length > 0) {
        const nextC = mg.stack[0];
        const bob = Math.sin(this.t * 14) * 6;
        drawDomePill(ctx, 162 + bob, 256, 19, nextC, COL_KEY[nextC], false, true);
        drawStrokeText(ctx, '▶', 194 + bob, 257, 22, '#FEF08A', INK, 4);
      }

      // Mallet swing
      if (mg.malletTimer > 0) {
        const dir = mg.malletSide;
        ctx.save();
        ctx.translate(VW / 2 + dir * 72, 256);
        ctx.rotate(dir * 0.25);
        ctx.fillStyle = '#92400E'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.fillRect(-dir * 40, -5, dir * 48, 10);
        roundRect(ctx, -18, -22, 36, 44, 6);
        ctx.fillStyle = '#FDE047'; ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Flying blasted discs
      for (const f of mg.flying) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        roundRect(ctx, -40, -9, 80, 18, 5);
        ctx.fillStyle = COL_BTN[f.color]; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      }

      if (mg.stun > 0) {
        drawStrokeText(ctx, 'STUN!', VW / 2, 120, 28, '#FCA5A5', INK, 5);
      }
    }

    /* 2. PERM MANIA! */
    _drawPerm(ctx) {
      const mg = this.mg;
      // Disco backdrop + rotating spotlights
      ctx.fillStyle = '#2E1065';
      ctx.fillRect(0, 38, VW, 270);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(90 + i * 170, 42);
        ctx.rotate(Math.sin(this.t * 2.2 + i * 1.9) * 0.5);
        ctx.fillStyle = ['rgba(236,72,153,0.22)', 'rgba(56,189,248,0.22)', 'rgba(250,204,21,0.22)'][i];
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-75, 290); ctx.lineTo(75, 290); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // Checkered floor
      const cols = ['#EC4899', '#38BDF8', '#FACC15', '#A855F7'];
      for (let c = 0; c < 10; c++) {
        for (let r = 0; r < 2; r++) {
          ctx.fillStyle = cols[(c + r + Math.floor(this.t * 4)) % cols.length];
          ctx.fillRect(c * 52, 248 + r * 30, 52, 30);
          ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.strokeRect(c * 52, 248 + r * 30, 52, 30);
        }
      }
      // Disco ball
      ctx.fillStyle = '#E2E8F0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(VW / 2, 62, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 4; i++) ctx.fillRect(VW / 2 - 12 + i * 7, 54 + (i % 2) * 8, 4, 4);

      // Afro meter left
      const pct = clamp(mg.hits / mg.target, 0, 1);
      roundRect(ctx, 20, 66, 28, 174, 12);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      if (pct > 0) {
        const fh = 166 * pct;
        roundRect(ctx, 24, 236 - fh, 20, fh, 9);
        ctx.fillStyle = '#EC4899'; ctx.fill();
      }
      drawStrokeText(ctx, `${mg.hits}/${mg.target}`, 34, 256, 12, '#FEF08A', INK, 3);

      // Dancer body
      const bounce = Math.abs(Math.sin(mg.dancePhase)) * 10;
      const cx = VW / 2;
      const by = 248 - bounce;
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      // Legs
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(cx - 22, by - 42, 16, 44); ctx.strokeRect(cx - 22, by - 42, 16, 44);
      ctx.fillRect(cx + 6, by - 42, 16, 44); ctx.strokeRect(cx + 6, by - 42, 16, 44);
      // Shirt
      roundRect(ctx, cx - 26, by - 96, 52, 56, 10);
      ctx.fillStyle = '#FACC15'; ctx.fill(); ctx.stroke();
      // Arms grooving
      const armAng = Math.sin(mg.dancePhase * 0.7) * 0.45;
      ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.strokeStyle = '#FBBF24';
      ctx.beginPath(); ctx.moveTo(cx - 24, by - 82); ctx.lineTo(cx - 56, by - 102 + Math.sin(armAng) * 28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 24, by - 82); ctx.lineTo(cx + 56, by - 102 - Math.sin(armAng) * 28); ctx.stroke();

      // GIANT NEON AFRO!
      const afroPalette = ['#FF3BA7', '#00E5FF', '#FF9F1C'];
      const afroCol = mg.zap > 0 ? '#64748B' : afroPalette[mg.afroColor];
      const ar = mg.afro;
      const ay = by - 134;
      ctx.fillStyle = afroCol; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, ay, ar, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * ar * 0.72, ay + Math.sin(a) * ar * 0.62, ar * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      // Face + shades
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(cx, by - 114, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(cx - 17, by - 122, 15, 10);
      ctx.fillRect(cx + 2, by - 122, 15, 10);
      ctx.fillRect(cx - 2, by - 119, 4, 3);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, by - 106, 8, 0.1, Math.PI - 0.1); ctx.stroke();

      if (mg.sparkle > 0) {
        drawStarburst(ctx, cx + 48, ay - 28, 18, 8, 4, '#FEF08A', INK, this.t * 8);
        drawStarburst(ctx, cx - 50, ay - 16, 15, 7, 4, '#FFFFFF', INK, -this.t * 8);
      }

      // Rhythm Ring Prompt (right side)
      const px = 408, py = 158;
      const frac = mg.beatClock / mg.beatTime;
      const outerR = lerp(74, 22, clamp(frac, 0, 1));
      const inWindow = frac >= 0.42 && frac <= 0.96;
      // Sweet spot ring
      ctx.beginPath(); ctx.arc(px, py, 32, 0, Math.PI * 2);
      ctx.lineWidth = 6; ctx.strokeStyle = inWindow ? '#FEF08A' : 'rgba(255,255,255,0.4)'; ctx.stroke();
      // Shrinking ring
      ctx.beginPath(); ctx.arc(px, py, outerR, 0, Math.PI * 2);
      ctx.lineWidth = 5; ctx.strokeStyle = COL_BTN_HI[mg.promptColor]; ctx.stroke();
      drawDomePill(ctx, px, py, 24, mg.promptColor, COL_KEY[mg.promptColor], mg.lockedBeat, inWindow && !mg.lockedBeat);
      drawStrokeText(ctx, inWindow ? 'NOW!' : 'READY', px, py + 52, 14, inWindow ? '#FEF08A' : '#FFFFFF', INK, 3);
    }

    /* 3. HYPER PIE THROW! */
    _drawPie(ctx) {
      const mg = this.mg;
      // Church sky + stained glass arches
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(0, 38, VW, 270);
      for (let i = 0; i < 6; i++) {
        const wx = ((i * 110 - mg.scrollX * 0.4) % 660 + 660) % 660 - 70;
        ctx.fillStyle = '#1E3A8A'; ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4;
        roundRect(ctx, wx, 62, 54, 128, 27); ctx.fill(); ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? '#F472B6' : '#34D399';
        roundRect(ctx, wx + 8, 72, 38, 108, 19); ctx.fill();
      }
      // Red carpet aisle
      ctx.fillStyle = '#DC2626'; ctx.fillRect(0, 232, VW, 78);
      ctx.fillStyle = '#FACC15'; ctx.fillRect(0, 232, VW, 6);
      // Perspective floor ticks
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 10; i++) {
        const fx = ((i * 75 - mg.scrollX) % 750 + 750) % 750 - 60;
        ctx.fillRect(fx, 244, 24, 62);
      }

      // Target distance line in fly/aim
      if (mg.stage !== 'sprint') {
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(340, 120); ctx.lineTo(340, 290); ctx.stroke();
        ctx.setLineDash([]);
        drawStrokeText(ctx, `GOAL ${mg.targetDist}m`, 340, 108, 13, '#FEF08A', INK, 3);
        // Cheering crowd target silhouettes
        for (let i = 0; i < 4; i++) {
          const tx = 365 + i * 36;
          ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(tx, 200, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(tx - 10, 212, 20, 34);
        }
      }

      // Groom clinging horizontally to bridal veil!
      const bob = Math.sin(mg.stride * 1.4) * 5;
      const bx = 132;
      const by = 228 + bob;
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      // Veil trail
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.moveTo(bx - 12, by - 48);
      ctx.quadraticCurveTo(bx - 64, by - 42, bx - 105, by - 22 + bob * 1.2);
      ctx.lineTo(bx - 88, by - 8 + bob * 1.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Panicked groom
      ctx.fillStyle = '#0F172A';
      roundRect(ctx, bx - 118, by - 30 + bob, 44, 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(bx - 74, by - 21 + bob, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Bride sprinting
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(bx - 22, by); ctx.lineTo(bx + 22, by); ctx.lineTo(bx + 8, by - 46); ctx.lineTo(bx - 10, by - 46);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(bx, by - 56, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // White whipped-cream pie in hand (before fly)
      if (mg.stage !== 'fly') {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.ellipse(bx + 22, by - 36, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(bx + 22, by - 40, 11, Math.PI, 0); ctx.fill(); ctx.stroke();
      }

      // Speed gauge
      roundRect(ctx, 18, 52, 180, 22, 8);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      roundRect(ctx, 21, 55, 174 * (mg.speed / 100), 16, 6);
      ctx.fillStyle = mg.speed > 75 ? '#22C55E' : '#FACC15'; ctx.fill();
      drawStrokeText(ctx, `SPEED ${Math.round(mg.speed)}%`, 108, 63, 11, '#FFFFFF', INK, 2.5);

      if (mg.stage === 'sprint') {
        drawStrokeText(ctx, 'ALT R + B TO SPRINT!', 355, 76, 16, '#FEF08A', INK, 4);
      } else if (mg.stage === 'aim') {
        // Angle arc
        const ox = bx + 20, oy = by - 34;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.beginPath(); ctx.arc(0, 0, 96, -Math.PI * 0.48, 0); ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.stroke();
        // Sweet spot 35..55 deg
        ctx.beginPath(); ctx.arc(0, 0, 96, -(55 * Math.PI) / 180, -(35 * Math.PI) / 180);
        ctx.lineWidth = 12; ctx.strokeStyle = '#4ADE80'; ctx.stroke();
        const ar = -(mg.angle * Math.PI) / 180;
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ar) * 102, Math.sin(ar) * 102); ctx.stroke();
        ctx.restore();
        drawStrokeText(ctx, `${Math.round(mg.angle)}° — HIT GREEN!`, 320, 74, 17, '#86EFAC', INK, 4);
      } else if (mg.stage === 'fly') {
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(mg.pieX, mg.pieY, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawStrokeText(ctx, `${mg.finalDist}m`, mg.pieX, mg.pieY - 26, 18, '#FEF08A', INK, 4);
      }
    }

    /* 4. BLASTER SODA RACE! */
    _drawSoda(ctx) {
      const mg = this.mg;
      // Sky scrolling into navy outer space on launch!
      const spaceMix = clamp(Math.abs(mg.rocketY) / 260, 0, 1);
      ctx.fillStyle = spaceMix > 0.45 ? '#0F172A' : '#06B6D4';
      ctx.fillRect(0, 38, VW, 270);
      // Clouds / stars
      if (spaceMix > 0.25) {
        ctx.fillStyle = '#FFFFFF';
        for (let i = 0; i < 24; i++) {
          const sx = (i * 89 + 17) % VW;
          const sy = ((i * 53 + this.t * 140) % 270) + 38;
          ctx.fillRect(sx, sy, 3, 3);
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 150 + this.t * 18) % 600) - 40;
          ctx.beginPath(); ctx.ellipse(cx, 88 + (i % 2) * 48, 42, 18, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Launch pad
      const padY = 266 - Math.min(80, mg.rocketY * -0.5);
      ctx.fillStyle = '#475569'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.fillRect(0, padY, VW, 50);
      ctx.fillStyle = '#FACC15';
      for (let i = 0; i < 12; i++) ctx.fillRect(i * 46, padY, 22, 8);

      // Giant fizzing soda bottle
      const jx = rand(-mg.shakeAmt, mg.shakeAmt);
      const jy = rand(-mg.shakeAmt * 0.6, mg.shakeAmt * 0.6) + mg.rocketY * 0.45;
      const cx = VW / 2 + jx;
      const by = 248 + jy;
      ctx.save();
      ctx.translate(cx, by);
      ctx.rotate(Math.sin(this.t * 48) * mg.fizzLevel * 0.14);
      // Rocket foam jet when launched
      if (mg.launched) {
        ctx.fillStyle = '#F1FAEE';
        ctx.beginPath();
        ctx.moveTo(-26, 12); ctx.lineTo(26, 12); ctx.lineTo(0, 118 + Math.random() * 24);
        ctx.closePath(); ctx.fill();
      }
      // Bottle body
      roundRect(ctx, -38, -110, 76, 122, 22);
      ctx.fillStyle = '#00B4D8'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      // Stripes label
      ctx.fillStyle = '#E63946'; ctx.fillRect(-36, -78, 72, 48);
      ctx.fillStyle = '#F1FAEE'; ctx.fillRect(-36, -64, 72, 20);
      drawStrokeText(ctx, 'POP!', 0, -54, 18, '#E63946', '#FFFFFF', 2.5);
      // Cap
      roundRect(ctx, -18, -132, 36, 24, 6);
      ctx.fillStyle = '#EF4444'; ctx.fill(); ctx.stroke();
      ctx.restore();

      // Foam bubbles
      for (const b of mg.bubbles) {
        ctx.fillStyle = '#F1FAEE'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Pressure dial gauge right
      const gx = 424, gy = 166;
      ctx.fillStyle = '#0F172A'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(gx, gy, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const ang = lerp(-Math.PI * 1.2, Math.PI * 0.2, mg.pressure / 100);
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(gx, gy, 44, -0.35, 0.2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(ang) * 40, gy + Math.sin(ang) * 40); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.fill();
      drawStrokeText(ctx, `${Math.round(mg.pressure)}%`, gx, gy + 26, 15, mg.pressure >= 80 ? '#F87171' : '#FEF08A', INK, 3);

      drawStrokeText(ctx, 'MASH R + B!!', 108, 134, 18, '#FEF08A', INK, 4);
      drawDomePill(ctx, 84, 178, 18, 0, 'R', this.btnDown[0], true);
      drawDomePill(ctx, 132, 178, 18, 2, 'B', this.btnDown[2], true);
    }

    /* 5. OH NO! THE BOMB! */
    _drawBomb(ctx) {
      const mg = this.mg;
      // Boxing ring backdrop
      ctx.fillStyle = '#14532D'; ctx.fillRect(0, 38, VW, 270);
      // Camera flash bulbs
      for (let i = 0; i < 6; i++) {
        if (Math.sin(this.t * 14 + i * 2.1) > 0.88) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath(); ctx.arc(52 + i * 82, 74, 14, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Ropes
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(0, 122); ctx.lineTo(VW, 122); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(0, 152); ctx.lineTo(VW, 152); ctx.stroke();
      ctx.strokeStyle = '#3B82F6'; ctx.beginPath(); ctx.moveTo(0, 182); ctx.lineTo(VW, 182); ctx.stroke();
      // Ring canvas mat
      ctx.fillStyle = '#FACC15'; ctx.fillRect(0, 226, VW, 84);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(0, 226, VW, 84);

      // Player boxer left
      const pShake = mg.holder === 'player' ? rand(-3, 3) : 0;
      this._drawBoxer(ctx, 130 + pShake, 228, '#3B82F6', mg.holder === 'player', false);
      // Rival boxer right
      const rShake = mg.holder === 'rival' ? rand(-5, 5) : 0;
      this._drawBoxer(ctx, 390 + rShake, 228, '#EF4444', mg.holder === 'rival', true);

      // Bomb position
      let bx = 174, by = 186;
      if (mg.holder === 'rival') { bx = 346; by = 186; }
      else if (mg.holder === 'toRival') {
        bx = lerp(174, 346, mg.travel);
        by = 186 - Math.sin(mg.travel * Math.PI) * 96;
      } else if (mg.holder === 'toPlayer') {
        bx = lerp(346, 174, mg.travel);
        by = 186 - Math.sin(mg.travel * Math.PI) * 96;
      }
      if (!mg.exploded) {
        ctx.save();
        ctx.translate(bx, by);
        const pulse = mg.fuseLeft < 2 ? 1 + Math.sin(this.t * 32) * 0.14 : 1;
        ctx.scale(pulse, pulse);
        // Sputtering fuse
        ctx.strokeStyle = '#D97706'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(18, -36, 26, -28); ctx.stroke();
        ctx.fillStyle = Math.sin(this.t * 40) > 0 ? '#FDE047' : '#F97316';
        ctx.beginPath(); ctx.arc(26, -28, rand(5, 9), 0, Math.PI * 2); ctx.fill();
        // Bomb sphere
        ctx.fillStyle = '#18181B'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawStrokeText(ctx, `${Math.max(0, mg.fuseLeft).toFixed(1)}`, 0, 2, 13, mg.fuseLeft < 2 ? '#EF4444' : '#FDE047', INK, 2);
        ctx.restore();
      }

      // Prompt pill
      roundRect(ctx, 180, 52, 160, 28, 8);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      drawStrokeText(ctx, `PASSES: ${mg.passes}/${mg.passesNeed}`, 260, 66, 13, '#FDE047', INK, 2.5);

      if (mg.holder === 'player') {
        if (mg.cranks < mg.cranksNeed) {
          drawDomePill(ctx, 130, 108, 22, 1, 'G', this.btnDown[1], true);
          drawStrokeText(ctx, `CRANK ${mg.cranks}/${mg.cranksNeed}!`, 130, 146, 14, '#86EFAC', INK, 3);
        } else {
          drawDomePill(ctx, 130, 108, 20, 0, 'R', this.btnDown[0], true);
          drawDomePill(ctx, 180, 108, 20, 2, 'B', this.btnDown[2], true);
          drawStrokeText(ctx, 'PASS IT!!', 155, 144, 15, '#FEF08A', INK, 3);
        }
      }
    }

    _drawBoxer(ctx, x, y, col, sweating, flip) {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      // Shorts
      roundRect(ctx, -22, -32, 44, 32, 6);
      ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      // Torso
      roundRect(ctx, -24, -76, 48, 48, 10);
      ctx.fillStyle = '#FDBA74'; ctx.fill(); ctx.stroke();
      // Head
      ctx.beginPath(); ctx.arc(0, -96, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(6, -98, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -88, 4, 0, Math.PI * 2); ctx.stroke();
      // Gloves
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(28, -58, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (sweating) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath(); ctx.ellipse(-18, -108, 4, 7, -0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    /* 6. JUMP FOR THE MEAT! */
    _drawMeat(ctx) {
      const mg = this.mg;
      // Sunny sky + gym boardwalk
      ctx.fillStyle = '#60A5FA'; ctx.fillRect(0, 38, VW, 270);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(78, 86, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F59E0B'; ctx.fillRect(0, 272, VW, 38);
      // Glowing gold contact zone!
      const inGold = mg.height <= 1.25;
      ctx.fillStyle = inGold ? 'rgba(250, 204, 21, 0.72)' : 'rgba(250, 204, 21, 0.28)';
      ctx.fillRect(180, 240, 160, 34);
      ctx.strokeStyle = inGold ? '#FFFFFF' : '#FDE047'; ctx.lineWidth = 3;
      ctx.strokeRect(180, 240, 160, 34);
      if (inGold) drawStrokeText(ctx, 'TAP NOW!!', VW / 2, 290, 16, '#FEF08A', INK, 4);

      // Height ruler right
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(458, 62); ctx.lineTo(458, 272); ctx.stroke();
      for (let m = 0; m <= 10; m += 2) {
        const ry = 272 - (m / 10) * 206;
        ctx.beginPath(); ctx.moveTo(446, ry); ctx.lineTo(458, ry); ctx.stroke();
        drawStrokeText(ctx, `${m}m`, 484, ry, 11, '#FFFFFF', INK, 2.5);
      }

      // Giant dangling bone-in steak!
      const meatY = 74 + Math.sin(this.t * 3) * 4;
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(VW / 2, 38); ctx.lineTo(VW / 2, meatY - 12); ctx.stroke();
      if (!mg.chomped) {
        ctx.fillStyle = '#B54834';
        ctx.beginPath(); ctx.ellipse(VW / 2, meatY, 44, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(VW / 2 - 42, meatY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(VW / 2 + 42, meatY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath(); ctx.arc(VW / 2 + 8, meatY, 7, 0, Math.PI * 2); ctx.fill();
      }

      // Bodybuilder on coiled spring pogo stick!
      const py = 272 - (mg.height / 10) * 206;
      const sq = 1 + mg.springSquash * 0.45;
      ctx.save();
      ctx.translate(VW / 2, py);
      ctx.scale(sq, 1 / sq);
      // Spring coil
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -28); ctx.lineTo(-10, -20); ctx.lineTo(10, -12); ctx.lineTo(-10, -4); ctx.lineTo(0, 0);
      ctx.stroke();
      // Bodybuilder torso
      ctx.fillStyle = '#DC2626'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      roundRect(ctx, -18, -58, 36, 30, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(0, -72, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B'; ctx.fillRect(-13, -84, 26, 7);
      // Huge flexing arms
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(-26, -54, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(26, -54, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      drawStrokeText(ctx, `HEIGHT: ${mg.height.toFixed(1)}m`, 92, 68, 15, '#FEF08A', INK, 3.5);
    }

    /* 7. BURGER GIRL! */
    _drawBurger(ctx) {
      const mg = this.mg;
      // Diner checkerboard background
      ctx.fillStyle = '#FEF08A'; ctx.fillRect(0, 38, VW, 270);
      for (let i = 0; i < 14; i++) {
        for (let r = 0; r < 2; r++) {
          ctx.fillStyle = (i + r) % 2 === 0 ? '#FFFFFF' : '#18181B';
          ctx.fillRect(i * 40, 264 + r * 24, 40, 24);
        }
      }
      // Order Ticket left
      roundRect(ctx, 18, 52, 120, 210, 10);
      ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      drawStrokeText(ctx, 'ORDER', 78, 70, 14, '#DC2626', '#FFFFFF', 2);
      const stepH = Math.min(22, 156 / mg.order.length);
      for (let i = 0; i < mg.order.length; i++) {
        const c = mg.order[i];
        const y = 240 - i * stepH;
        const done = i < mg.placed.length;
        const isNext = i === mg.placed.length;
        roundRect(ctx, 32, y - 14, 92, 16, 6);
        ctx.fillStyle = done ? '#CBD5E1' : COL_BTN[c]; ctx.fill();
        ctx.lineWidth = isNext ? 3.5 : 2;
        ctx.strokeStyle = isNext ? '#FACC15' : INK; ctx.stroke();
        drawStrokeText(ctx, done ? 'OK' : COL_KEY[c], 78, y - 6, 10, done ? '#475569' : '#FFFFFF', INK, 2);
      }

      // Plate + Bottom bun center
      ctx.fillStyle = '#E2E8F0'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(255, 270, 96, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      roundRect(ctx, 185, 248, 140, 22, 10);
      ctx.fillStyle = '#D97706'; ctx.fill(); ctx.stroke();

      // Placed ingredients
      mg.placed.forEach((c, idx) => {
        const isFalling = mg.falling.some((f) => f.targetIdx === idx);
        if (isFalling) return;
        this._drawIngredient(ctx, 255, 248 - (idx + 1) * 19, c);
      });
      mg.falling.forEach((f) => this._drawIngredient(ctx, 255, f.y, f.color));

      // Top sesame crown
      if (mg.doneAnim > 0) {
        ctx.fillStyle = '#D97706'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(255, mg.crownY, 72, 26, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FEF3C7';
        for (let i = -3; i <= 3; i++) ctx.fillRect(255 + i * 16 - 2, mg.crownY - 16 + Math.abs(i) * 2, 4, 3);
      }

      // Hungry customer portrait right
      const cx = 434, cy = 158;
      ctx.fillStyle = mg.mood ? '#FDE68A' : '#FCA5A5';
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx - 14, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 14, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (mg.mood) ctx.arc(cx, cy + 8, 16, 0.1, Math.PI - 0.1);
      else ctx.arc(cx, cy + 22, 14, Math.PI + 0.2, -0.2);
      ctx.stroke();
      drawStrokeText(ctx, mg.mood ? 'YUM!' : 'HEY!!', cx, cy + 62, 16, mg.mood ? '#22C55E' : '#EF4444', INK, 3.5);
    }

    _drawIngredient(ctx, cx, y, colorIdx) {
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      if (colorIdx === 0) {
        roundRect(ctx, cx - 68, y, 136, 18, 8);
        ctx.fillStyle = '#DC3E36'; ctx.fill(); ctx.stroke();
      } else if (colorIdx === 1) {
        ctx.fillStyle = '#3B9B63';
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) ctx.arc(cx + i * 20, y + 9, 13, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else {
        roundRect(ctx, cx - 72, y + 2, 144, 15, 5);
        ctx.fillStyle = '#3B82F6'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FACC15'; ctx.fillRect(cx - 60, y + 5, 120, 7);
      }
      ctx.restore();
    }

    /* 8. UNCLE BEAN! */
    _drawBean(ctx) {
      const mg = this.mg;
      drawSunburst(ctx, VW / 2, 180, 390, 14, '#2563EB', '#FACC15', this.t * 0.2);

      // 3 vertical chutes
      const lanesX = [132, 260, 388];
      lanesX.forEach((lx, i) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.fillRect(lx - 34, 38, 68, 270);
        // Mouth target ring
        ctx.strokeStyle = mg.lane === i ? '#FEF08A' : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = mg.lane === i ? 5 : 2.5;
        ctx.beginPath(); ctx.arc(lx, 238, 30, 0, Math.PI * 2); ctx.stroke();
      });

      // Falling beans & stink bombs
      for (const b of mg.beans) {
        const bx = lanesX[b.lane];
        ctx.save();
        ctx.translate(bx, b.y);
        ctx.rotate(b.rot);
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        if (b.isBomb) {
          ctx.fillStyle = '#18181B';
          ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#84CC16';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        } else {
          roundRect(ctx, -18, -11, 36, 22, 11);
          ctx.fillStyle = COL_BTN[b.lane]; ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.ellipse(-4, -4, 7, 3, -0.3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Uncle grinning wide-mouthed face!
      const ux = lanesX[mg.lane];
      const uy = 248;
      ctx.save();
      ctx.translate(ux, uy);
      ctx.fillStyle = mg.coughAnim > 0 ? '#86EFAC' : '#FDBA74';
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Rosy cheeks
      ctx.fillStyle = 'rgba(239,68,68,0.45)';
      ctx.beginPath(); ctx.arc(-26, 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(26, 2, 8, 0, Math.PI * 2); ctx.fill();
      // Eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-14, -18, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(14, -18, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-14, -18, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -18, 4, 0, Math.PI * 2); ctx.fill();
      // Thick brows & goofy mustache
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-24, -31); ctx.lineTo(-6, -28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, -31); ctx.lineTo(6, -28); ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.beginPath(); ctx.ellipse(-11, -3, 12, 5, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, -3, 12, 5, -0.25, 0, Math.PI * 2); ctx.fill();
      // Open chomping mouth
      const mh = mg.chompAnim > 0 ? 6 : 16;
      ctx.fillStyle = '#991B1B';
      roundRect(ctx, -18, 6, 36, mh, 8); ctx.fill(); ctx.stroke();
      ctx.restore();

      roundRect(ctx, 18, 52, 122, 26, 8);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FACC15'; ctx.stroke();
      drawStrokeText(ctx, `BEANS ${mg.chomped}/${mg.goal}`, 79, 65, 12, '#FDE047', INK, 2.5);
    }

    /* 9. PIANO MASTER! */
    _drawPiano(ctx) {
      const mg = this.mg;
      // Velvet burgundy curtains
      ctx.fillStyle = '#4C0519'; ctx.fillRect(0, 38, VW, 270);
      ctx.fillStyle = '#881337';
      ctx.fillRect(0, 38, 72, 270);
      ctx.fillRect(VW - 72, 38, 72, 270);
      // Center stage highway
      const lanesX = [165, 260, 355];
      ctx.fillStyle = '#1E1B4B'; ctx.fillRect(112, 38, 296, 270);
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4;
      ctx.strokeRect(112, 38, 296, 270);
      // Lane dividers
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(212, 38); ctx.lineTo(212, 240); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(308, 38); ctx.lineTo(308, 240); ctx.stroke();
      // Hit bar
      ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.fillRect(112, 218, 296, 30);
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(112, 234); ctx.lineTo(408, 234); ctx.stroke();

      // Falling notes & rubber ducks!
      for (const n of mg.notes) {
        const nx = lanesX[n.lane];
        if (n.isDuck) {
          ctx.save();
          ctx.translate(nx, n.y);
          ctx.fillStyle = '#FACC15'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(0, 4, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(8, -8, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#F97316';
          ctx.beginPath(); ctx.moveTo(16, -9); ctx.lineTo(26, -6); ctx.lineTo(16, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = INK;
          ctx.beginPath(); ctx.arc(10, -10, 2.2, 0, Math.PI * 2); ctx.fill();
          drawStrokeText(ctx, 'NO!', 0, -24, 10, '#FCA5A5', INK, 2.5);
          ctx.restore();
        } else {
          roundRect(ctx, nx - 30, n.y - 12, 60, 24, 9);
          ctx.fillStyle = COL_BTN[n.lane]; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
          drawStrokeText(ctx, `♪ ${COL_KEY[n.lane]}`, nx, n.y + 0.5, 13, '#FFFFFF', INK, 2.5);
        }
      }

      // Black & white keyboard with R/G/B overlays
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(112, 248, 296, 60);
      lanesX.forEach((lx, i) => {
        ctx.fillStyle = mg.keyGlow[i] > 0 ? COL_BTN_HI[i] : COL_BTN[i];
        ctx.fillRect(lx - 44, 248, 88, 56);
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.strokeRect(lx - 44, 248, 88, 56);
        drawStrokeText(ctx, COL_KEY[i], lx, 278, 18, '#FFFFFF', INK, 3.5);
      });
      // Black key accents
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(198, 248, 28, 30);
      ctx.fillRect(294, 248, 28, 30);

      roundRect(ctx, 12, 54, 90, 54, 8);
      ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FACC15'; ctx.stroke();
      drawStrokeText(ctx, `${mg.hits}/${mg.goal}`, 57, 72, 14, '#FDE047', INK, 2.5);
      drawStrokeText(ctx, `MISS ${mg.misses}/3`, 57, 94, 11, mg.misses > 0 ? '#FCA5A5' : '#94A3B8', INK, 2);
    }

    /* 10. IS THAT A UFO?! */
    _drawUFO(ctx) {
      const mg = this.mg;
      // Dusk twilight gradient sky
      const g = ctx.createLinearGradient(0, 38, 0, 308);
      g.addColorStop(0, '#0F172A');
      g.addColorStop(0.65, '#312E81');
      g.addColorStop(1, '#4C1D95');
      ctx.fillStyle = g;
      ctx.fillRect(0, 38, VW, 270);
      // Stars & crescent moon
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 20; i++) ctx.fillRect((i * 71 + 19) % VW, 48 + (i * 37) % 120, 2.5, 2.5);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(452, 82, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath(); ctx.arc(460, 76, 18, 0, Math.PI * 2); ctx.fill();

      // City skyline silhouette + yellow windows
      const bldgs = [[0, 178, 72], [72, 148, 60], [132, 194, 68], [200, 138, 76], [276, 172, 62], [338, 152, 84], [422, 184, 98]];
      // UFO zips across behind taller skyline in streak phase
      if (mg.subPhase === 'streak') {
        drawUFO(ctx, mg.ufoX, mg.ufoY, mg.targetVariant, 1.05, this.t);
      }
      bldgs.forEach(([x, y, w], bi) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x, y, w, 308 - y);
        ctx.fillStyle = '#FACC15';
        for (let wy = y + 12; wy < 292; wy += 18) {
          for (let wx = x + 10; wx < x + w - 12; wx += 16) {
            if ((wx + wy + bi) % 3 !== 0) ctx.fillRect(wx, wy, 7, 10);
          }
        }
      });

      drawStrokeText(ctx, `SIGHTING ${mg.roundIdx + 1}/${mg.roundsNeed}`, 96, 62, 14, '#86EFAC', INK, 3);

      if (mg.subPhase === 'streak') {
        drawStrokeText(ctx, 'WATCH CLOSELY!!', VW / 2, 74, 20, '#FEF08A', INK, 4.5);
      } else {
        drawStrokeText(ctx, 'WHICH UFO WAS IT?!', VW / 2, 78, 22, '#FEF08A', INK, 5);
        mg.choices.forEach((variant, i) => {
          const cx = 112 + i * 148;
          const cy = 192;
          const picked = mg.pickedBtn === i;
          const isMatch = variant === mg.targetVariant;
          roundRect(ctx, cx - 60, cy - 58, 120, 118, 14);
          ctx.fillStyle = mg.subPhase === 'reveal'
            ? (isMatch ? '#16A34A' : (picked ? '#DC2626' : '#1E293B'))
            : '#1E293B';
          ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = COL_BTN_HI[i]; ctx.stroke();
          drawUFO(ctx, cx, cy - 10, variant, 0.92, this.t);
          drawDomePill(ctx, cx, cy + 36, 15, i, COL_KEY[i], picked, false);
        });
      }
    }

    /* -------------------- Menu Preview Card -------------------- */
    renderMenuPreview() {
      const c = this.previewCanvas;
      if (!c) return;
      const ctx = c.getContext('2d');
      const w = c.width, h = c.height;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      const scale = Math.min(w / VW, h / VH);
      const tx = (w - VW * scale) / 2;
      const ty = (h - VH * scale) / 2;
      ctx.translate(tx, ty);
      ctx.scale(scale, scale);

      drawSunburst(ctx, VW / 2, VH / 2, 360, 14, '#DC2626', '#FACC15', 0.25);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, VW, 36);
      ctx.fillStyle = '#FACC15'; ctx.fillRect(0, 34, VW, 3);
      drawStrokeText(ctx, '10 MICROGAMES · 3 BUTTONS!', VW / 2, 18, 14, '#FEF08A', INK, 3);

      // Bold slanted preview title
      ctx.save();
      ctx.translate(VW / 2, 148);
      ctx.rotate(-0.05);
      drawStarburst(ctx, 0, 0, 118, 92, 14, '#FFFFFF', INK, 0.15);
      drawStrokeText(ctx, 'BISHI', 0, -22, 48, '#EF4444', INK, 8);
      drawStrokeText(ctx, 'BASHI', 0, 22, 48, '#3B82F6', INK, 8);
      drawStrokeText(ctx, 'SPECIAL!', 0, 54, 18, '#FACC15', INK, 4.5);
      ctx.restore();

      for (let i = 0; i < 3; i++) {
        drawDomePill(ctx, 180 + i * 80, 286, 20, i, COL_KEY[i], false, true);
      }
      ctx.restore();
    }
  }

  window.BishiBashiGame = BishiBashiGame;
})();
