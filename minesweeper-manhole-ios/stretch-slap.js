/* ==========================================================================
   Stretch & Slap — Hand-Pulled Noodle ASMR (v18, 12-Step Authentic Ritual)
   1.  WEIGH & SIFT FLOUR    — Shake/drag mesh sifter to 300g on wooden board
   2.  WELL & CRACK EGG      — Dimple crater & tap to crack golden egg inside
   3.  POUR KANSUI WATER     — Pour alkaline water from ceramic pitcher
   4.  MIX & KNEAD           — Push back & forth into a smooth elastic ball
   5.  PRESS & LAMINATE      — Roll flat with wooden pin & fold for gluten
   6.  OIL & DAMP TOWEL REST — Brush oil sheen & rest under woven linen towel
   7.  ROLL INTO ROPE        — Lengthen dough into a smooth glossy rope
   8.  STRETCH & SLAP-FOLD   — Pull & snap-fold: 1->2->4->8->16->32 strands!
   9.  BOIL                  — Drop 32 strands into simmering pot with steam
   10. DRAIN & STRAIN        — Lift wire mesh strainer & shake off hot water
   11. LADLE BROTH / SAUCE   — Shoyu, Tonkotsu, Miso, Mala, or Sesame
   12. GARNISH & SAVE        — 8 toppings + Save & Serve to local Cabinet!
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const CABINET_KEY = 'ss_cabinet_v1';
  const STEPS = [
    'sift', 'salt', 'egg', 'water', 'knead', 'laminate', 'rest',
    'cut', 'roll', 'stretch', 'boil', 'drain', 'sauce', 'toppings', 'aroma', 'serve'
  ];
  const TOTAL_STEP_DOTS = 15;

  const SAUCES = [
    { id: 'shoyu', name: 'SHOYU', color: '#7a3e16', deep: '#4a230b', hi: '#d48d48', oil: '#f5c06b' },
    { id: 'tonkotsu', name: 'TONKOTSU', color: '#e6d4b0', deep: '#baa37a', hi: '#fff9eb', oil: '#fff1cc' },
    { id: 'miso', name: 'MISO', color: '#bf7d2c', deep: '#7d4d14', hi: '#ecc074', oil: '#f8d284' },
    { id: 'mala', name: 'MALA', color: '#a81c18', deep: '#610c0a', hi: '#f25749', oil: '#ff904d' },
    { id: 'sesame', name: 'SESAME', color: '#cfa056', deep: '#8f692e', hi: '#f5d999', oil: '#ffdf9e' }
  ];

  const TOPPINGS = [
    { id: 'egg', name: 'EGG', dot: '#f59e0b' },
    { id: 'scallion', name: 'SCALLION', dot: '#22c55e' },
    { id: 'nori', name: 'NORI', dot: '#2c472c' },
    { id: 'naruto', name: 'NARUTO', dot: '#f472b6' },
    { id: 'chashu', name: 'CHASHU', dot: '#a86438' },
    { id: 'corn', name: 'CORN', dot: '#facc15' },
    { id: 'sesame', name: 'SESAME', dot: '#fef3c7' },
    { id: 'chili', name: 'CHILI', dot: '#ef4444' }
  ];

  function rrect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function makeNoiseBuffer(ctx, seconds = 1.8) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  class StretchAudio {
    constructor() {
      this.noiseBuf = null;
      this.squishGain = null;
      this.squishFilter = null;
      this.squishOsc = null;
      this.squishStarted = false;
    }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _noise(ctx) {
      if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 2.0);
      return this.noiseBuf;
    }
    playSift() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400 + Math.random() * 1100; bp.Q.value = 1.6;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.09);
    }
    playEggCrack() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      // Crisp shell snap bursts
      [0, 0.022, 0.048].forEach((delay, idx) => {
        const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200 + idx * 950;
        const g = ctx.createGain();
        const peak = idx === 0 ? 0.24 : 0.14;
        g.gain.setValueAtTime(peak, now + delay);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.032);
        src.connect(hp); hp.connect(g); g.connect(ctx.destination);
        src.start(now + delay, Math.random() * 0.6, 0.04);
      });
      // Soft wet yolk plop
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.23);
      og.gain.setValueAtTime(0.001, now + 0.11);
      og.gain.linearRampToValueAtTime(0.12, now + 0.13);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(og); og.connect(ctx.destination);
      osc.start(now + 0.11); osc.stop(now + 0.26);
    }
    playPour() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const f = 310 + Math.random() * 240;
      osc.frequency.setValueAtTime(f, now); osc.frequency.exponentialRampToValueAtTime(f * 1.48, now + 0.08);
      g.gain.setValueAtTime(0.075, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.105);
      // Soft water stream whisper
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + Math.random() * 400; bp.Q.value = 1.2;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.045, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination); src.start(now, Math.random() * 0.6, 0.1);
    }
    playKnead() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + Math.random() * 30, now); osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
      g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.15);
    }
    playRollPin() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(420 + Math.random() * 140, now);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.14, now + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.17);
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(98, now); osc.frequency.exponentialRampToValueAtTime(76, now + 0.12);
      og.gain.setValueAtTime(0.09, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(og); og.connect(ctx.destination); osc.start(now); osc.stop(now + 0.15);
    }
    playOilBrush() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1850 + Math.random() * 350; bp.Q.value = 2.1;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.4, 0.13);
    }
    playTowelDrape() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, now); bp.frequency.exponentialRampToValueAtTime(420, now + 0.28); bp.Q.value = 0.9;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.12, now + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.32);
    }
    playRestTick() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(660, now); osc.frequency.exponentialRampToValueAtTime(520, now + 0.04);
      g.gain.setValueAtTime(0.025, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.07);
    }
    playFlourPat() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(580, now);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(now, 0, 0.12);
    }
    playDrainSizzle() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(2400 + Math.random() * 900, now); bp.Q.value = 1.0;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.17);
      // Tiny water drop ping
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      osc.type = 'sine'; const f = 520 + Math.random() * 480;
      osc.frequency.setValueAtTime(f, now + 0.03); osc.frequency.exponentialRampToValueAtTime(f * 1.4, now + 0.09);
      og.gain.setValueAtTime(0.045, now + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(og); og.connect(ctx.destination); osc.start(now + 0.03); osc.stop(now + 0.11);
    }
    playLadle() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now); osc.frequency.exponentialRampToValueAtTime(420, now + 0.11);
      g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.17);
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.9;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.08, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination); src.start(now, Math.random() * 0.4, 0.15);
    }
    playToppingPlop() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const f = 380 + Math.random() * 260;
      osc.frequency.setValueAtTime(f, now); osc.frequency.exponentialRampToValueAtTime(f * 1.5, now + 0.055);
      g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.09);
    }
    _ensureSquish(ctx) {
      if (this.squishStarted) return;
      this.squishStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(340, now); bp.Q.value = 3.2;
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(115, now);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now);
      const og = ctx.createGain(); og.gain.value = 0.25;
      src.connect(bp); bp.connect(g); osc.connect(og); og.connect(g); g.connect(ctx.destination);
      src.start(now); osc.start(now);
      this.squishFilter = bp; this.squishOsc = osc; this.squishGain = g;
    }
    setSquish(tension, active) {
      if (!active && !this.squishStarted) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.squishGain) try { this.squishGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.05); } catch (_) {}
        return;
      }
      this._ensureSquish(ctx);
      if (!active) { this.squishGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06); return; }
      const t = Math.max(0, Math.min(1, tension));
      this.squishFilter.frequency.setTargetAtTime(260 + t * 540, ctx.currentTime, 0.04);
      this.squishOsc.frequency.setTargetAtTime(98 + t * 155, ctx.currentTime, 0.04);
      this.squishGain.gain.setTargetAtTime(0.03 + t * 0.16, ctx.currentTime, 0.04);
    }
    playThwack(strands) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185 + Math.log2(Math.max(1, strands)) * 22, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.12);
      og.gain.setValueAtTime(0.32, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(og); og.connect(ctx.destination); osc.start(now); osc.stop(now + 0.15);

      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1180, now); bp.Q.value = 1.6;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.24, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.095);
    }
    playStepChime() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((f, i) => {
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.001, now + i * 0.06);
        g.gain.linearRampToValueAtTime(0.08, now + i * 0.06 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.25);
        osc.connect(g); g.connect(ctx.destination); osc.start(now + i * 0.06); osc.stop(now + i * 0.06 + 0.28);
      });
    }
    playServeFanfare() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(f, now + i * 0.07);
        g.gain.setValueAtTime(0.001, now + i * 0.07);
        g.gain.linearRampToValueAtTime(0.09, now + i * 0.07 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.36);
        osc.connect(g); g.connect(ctx.destination); osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.4);
      });
    }
    playBoil() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(860, now); bp.Q.value = 0.8;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.001, now); hg.gain.linearRampToValueAtTime(0.11, now + 0.18); hg.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      src.connect(bp); bp.connect(hg); hg.connect(ctx.destination); src.start(now, 0, 1.9);
      for (let i = 0; i < 12; i++) {
        const delay = 0.08 + i * 0.13 + Math.random() * 0.05;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = 'sine'; const f = 320 + Math.random() * 460;
        osc.frequency.setValueAtTime(f, now + delay); osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + delay + 0.07);
        g.gain.setValueAtTime(0.001, now + delay); g.gain.linearRampToValueAtTime(0.08, now + delay + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.09);
        osc.connect(g); g.connect(ctx.destination); osc.start(now + delay); osc.stop(now + delay + 0.1);
      }
    }
  }

  function drawBowlGraphic(ctx, cx, cy, scale, sauceObj, topsList, opts) {
    const o = opts || {};
    const time = o.time || 0;
    const wave = o.wave || 0;
    const pop = o.pop || 0;
    const withChopsticks = !!o.chopsticks;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale * (1 + pop * 0.03), scale * (1 - pop * 0.02));

    // Grounded soft shadow
    ctx.fillStyle = 'rgba(18,10,4,0.42)';
    ctx.beginPath(); ctx.ellipse(0, 62, 94, 19, 0, 0, Math.PI * 2); ctx.fill();

    // Ceramic foot ring
    ctx.fillStyle = '#1b1d21';
    ctx.beginPath(); ctx.ellipse(0, 56, 40, 10, 0, 0, Math.PI * 2); ctx.fill();

    // Outer ceramic bowl with curved shading
    const bg = ctx.createLinearGradient(-86, 0, 86, 52);
    bg.addColorStop(0, '#444952');
    bg.addColorStop(0.35, '#2b2f36');
    bg.addColorStop(0.8, '#1a1c21');
    bg.addColorStop(1, '#31353d');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI); ctx.closePath(); ctx.fill();

    // Decorative gold/red ramendon band along bowl exterior
    ctx.strokeStyle = '#c84b31'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 2, 74, 0.22, Math.PI - 0.22); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,183,0,0.48)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 2, 78, 0.26, Math.PI - 0.26); ctx.stroke();

    // Bowl rim ellipse
    const rg = ctx.createLinearGradient(-86, -24, 86, 24);
    rg.addColorStop(0, '#5a606b');
    rg.addColorStop(0.5, '#2e3239');
    rg.addColorStop(1, '#4b5059');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 30, 0, 0, Math.PI * 2); ctx.fill();

    // Broth surface with radial gradient depth
    const brothGrad = ctx.createRadialGradient(-18, -6, 6, 0, 2, 79);
    brothGrad.addColorStop(0, sauceObj.hi || sauceObj.color);
    brothGrad.addColorStop(0.42, sauceObj.color);
    brothGrad.addColorStop(1, sauceObj.deep || sauceObj.color);
    ctx.fillStyle = brothGrad;
    ctx.beginPath(); ctx.ellipse(0, 0, 78, 25, 0, 0, Math.PI * 2); ctx.fill();

    // Swirl sheen highlights & glistening oil pearls
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, 76, 23.5, 0, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = sauceObj.hi;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 2.8;
    const swirlShift = Math.sin(time * 1.4) * 4;
    ctx.beginPath(); ctx.ellipse(-10 + swirlShift * 0.5, -4, 58 + wave * 6, 15, 0.08, 0.2, Math.PI * 1.05); ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.26;
    ctx.beginPath(); ctx.ellipse(10 - swirlShift * 0.4, 4, 44, 10, -0.06, Math.PI, Math.PI * 1.9); ctx.stroke();
    if (wave > 0.02) {
      ctx.globalAlpha = wave * 0.55;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff9ec';
      ctx.beginPath(); ctx.ellipse(0, 0, 28 + (1 - wave) * 44, 9 + (1 - wave) * 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = sauceObj.oil || sauceObj.hi;
    [[-46, -6, 3.2], [-28, 12, 2.2], [44, 8, 3.5], [22, -13, 2.4], [52, -4, 2.0], [-56, 6, 2.5]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x + swirlShift * 0.25, y, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();

    // Swirled hand-pulled noodles
    for (let i = 0; i < 5; i++) {
      const rw = 56 - i * 8.5, rh = 16 - i * 2.3;
      ctx.strokeStyle = '#b9965c'; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.ellipse(-3, 2, rw, rh, 0.09, 0.12, Math.PI * 2 - 0.12); ctx.stroke();
      ctx.strokeStyle = '#faebc8'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.ellipse(-4, 0.5, rw, rh, 0.09, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,253,245,0.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(-4, -0.8, rw - 1, rh - 0.5, 0.09, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }

    const has = (id) => topsList.includes(id);
    if (has('nori')) {
      [[-64, -44, -0.14], [-45, -48, -0.05]].forEach(([x, y, rot]) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = '#182b1b'; rrect(ctx, 0, 0, 22, 36, 2); ctx.fill();
        ctx.strokeStyle = '#2d4b31'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = 'rgba(134,195,120,0.18)'; ctx.fillRect(3, 4, 4, 24);
        ctx.restore();
      });
    }
    if (has('chashu')) {
      ctx.save(); ctx.translate(-30, -9); ctx.rotate(-0.18);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(1, 3, 20, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#733b18'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b46f42'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ead0b5'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 5.5, 0.2, 0, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    }
    if (has('egg')) {
      ctx.save(); ctx.translate(39, -9); ctx.rotate(0.24);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(1, 3, 17, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      const yg = ctx.createRadialGradient(-2, -2, 1.5, 0, 0, 8.2);
      yg.addColorStop(0, '#fcd34d'); yg.addColorStop(0.55, '#f59e0b'); yg.addColorStop(1, '#c2410c');
      ctx.fillStyle = yg; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(-2.5, -2.8, 2.6, 1.4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (has('naruto')) {
      ctx.save(); ctx.translate(10, 12);
      ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3.1; a += 0.25) {
        const rr = 1.2 + a * 0.85;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (has('corn')) {
      [[-8, -16], [4, -14], [-2, -8], [12, -18], [16, -10], [-14, -10]].forEach(([x, y]) => {
        ctx.fillStyle = '#ca8a04'; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.8, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(x - 1, y - 1.2, 1.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (has('scallion')) {
      [[-24, 12], [-10, 16], [22, 10], [34, 4], [2, -2], [-18, 4]].forEach(([x, y]) => {
        ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(x, y, 4.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(x, y, 3.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#dcfce7'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (has('sesame')) {
      ctx.fillStyle = '#fef3c7';
      [[-16, -2], [8, 4], [26, -2], [-4, 10], [18, 16], [-32, 4], [0, -10]].forEach(([x, y], i) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(i * 0.8);
        ctx.beginPath(); ctx.ellipse(0, 0, 2.3, 1.15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }
    if (has('chili')) {
      [[-12, 4], [14, -4], [28, 12], [-34, -2], [4, -12], [-2, 14]].forEach(([x, y], i) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(i * 1.1);
        ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 2.0, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.arc(-0.8, -0.4, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    // Crisp front rim lip highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 84, 28, 0, 0.25, Math.PI - 0.25); ctx.stroke();

    // Resting bamboo chopsticks on served bowl
    if (withChopsticks) {
      ctx.save();
      ctx.translate(62, -26);
      ctx.rotate(-0.34);
      [0, 9].forEach((off) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(-102, off + 3, 122, 4.5);
        const cg = ctx.createLinearGradient(-102, off, 20, off + 4);
        cg.addColorStop(0, '#f3d9a8'); cg.addColorStop(0.6, '#c79b5c'); cg.addColorStop(1, '#7c4d21');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(-102, off + 1.5);
        ctx.lineTo(20, off);
        ctx.lineTo(20, off + 5.2);
        ctx.lineTo(-102, off + 3.5);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();
  }

  class StretchSlapGame {
    constructor() {
      this.screenEl = document.getElementById('screen-stretch-slap');
      this.canvas = document.getElementById('ss-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-stretch-slap-preview');
      this.strandLabel = document.getElementById('ss-strands');
      this.batchLabel = document.getElementById('ss-batch');
      this.btnReset = document.getElementById('btn-ss-reset');
      this.btnCabinet = document.getElementById('btn-ss-cabinet');
      this.cabinetModal = document.getElementById('ss-cabinet-modal');
      this.cabinetGrid = document.getElementById('ss-cabinet-grid');
      this.btnCabClose = document.getElementById('btn-ss-cab-close');
      this.btnCabClear = document.getElementById('btn-ss-cab-clear');

      this.audio = new StretchAudio();
      this.step = 'sift';
      this.progress = 0;
      this.strands = 1;
      this.sauceIdx = 0;
      this.toppings = [];
      this.cabinet = this._loadCabinet();
      this.batches = parseInt(localStorage.getItem('ss_batches') || '0', 10) || this.cabinet.length;

      // Tactile motion & sub-step states
      this.stretch = 0;
      this.stretchVel = 0;
      this.dragging = false;
      this.dragStart = { x: 0, y: 0 };
      this.lastX = 0;
      this.ptrX = 260;
      this.ptrY = 200;
      this.kneadSquash = 0;
      this.slapFlash = 0;
      this.shakeAmt = 0;
      this.boilTimer = 0;

      // Step-specific animation state
      this.sifterX = 260;
      this.sifterShake = 0;
      this.wellDepth = 0;
      this.eggCracked = false;
      this.eggAnim = 0;       // 0 -> 1 separation & drop
      this.eggHoldTimer = 0;  // brief admire pause before advancing
      this.pourTilt = 0;
      this.pinOffset = 0;
      this.laminateFolded = false;
      this.foldAnim = 0;      // 0 -> 1 visual fold flap
      this.oilSheen = 0;
      this.towelDrape = 0;    // 0 -> 1 draping down
      this.resting = false;
      this.restTimer = 0;     // 0 -> 1 cozy rest ring
      this.restTickAccum = 0;
      this.strainerShake = 0;
      this.strainerLift = 0;
      this.brothWave = 0;
      this.toppingPop = 0;

      // Particles
      this.flourDust = [];
      this.puffs = [];
      this.drops = [];
      this.steam = [];
      this.ripples = [];
      this.shellFlecks = [];
      this.bubbles = [];

      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;
      this.sfxCd = 0;

      for (let i = 0; i < 68; i++) {
        this.flourDust.push({
          x: 24 + Math.random() * 472,
          y: 122 + Math.random() * 212,
          r: 1.2 + Math.random() * 5.2,
          a: 0.05 + Math.random() * 0.16
        });
      }

      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
    }

    _loadCabinet() {
      try {
        const raw = localStorage.getItem(CABINET_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.filter((x) => x && typeof x === 'object') : [];
      } catch (_) { return []; }
    }

    _syncCabinetBadge() {
      if (this.btnCabinet) {
        this.btnCabinet.textContent = this.cabinet.length > 0 ? `CABINET (${this.cabinet.length})` : 'CABINET';
      }
    }

    _saveToCabinet() {
      const s = SAUCES[this.sauceIdx] || SAUCES[0];
      const entry = {
        id: Date.now() + '-' + Math.floor(Math.random() * 1000),
        batch: this.batches,
        sauce: s.id,
        strands: this.strands || 32,
        toppings: Array.isArray(this.toppings) ? this.toppings.slice() : [],
        aroma: !!this.aromaSeared,
        at: new Date().toLocaleDateString()
      };
      this.cabinet.unshift(entry);
      if (this.cabinet.length > 36) this.cabinet.length = 36;
      try { localStorage.setItem(CABINET_KEY, JSON.stringify(this.cabinet)); } catch (_) {}
      // Reward coins for completing & saving a noodle bowl
      if (window.SuiteCurrency && window.SuiteCurrency.addCoins) {
        const bonus = window.SuiteCurrency.getCount ? window.SuiteCurrency.getCount('noodle_master_pack') * 5 : 0;
        window.SuiteCurrency.addCoins(15 + bonus);
      }
      this._syncCabinetBadge();
    }

    openCabinet() {
      if (!this.cabinetModal || !this.cabinetGrid) return;
      this.cabinet = this._loadCabinet();
      this._syncCabinetBadge();
      this.cabinetGrid.innerHTML = '';
      if (this.cabinet.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'cab-empty mono';
        empty.textContent = 'NO BOWLS SAVED YET — FINISH A BATCH TO STORE IT!';
        this.cabinetGrid.appendChild(empty);
      } else {
        this.cabinet.forEach((item, idx) => {
          const card = document.createElement('div');
          card.className = 'cab-item';
          card.style.position = 'relative';
          const c = document.createElement('canvas');
          c.width = 160; c.height = 110;
          const cx = c.getContext('2d');
          cx.fillStyle = '#181a1d'; cx.fillRect(0, 0, 160, 110);
          const sObj = SAUCES.find((x) => x.id === item.sauce) || SAUCES[0];
          const tops = Array.isArray(item.toppings) ? item.toppings : [];
          try {
            drawBowlGraphic(cx, 80, 52, 0.66, sObj, tops, { chopsticks: true });
          } catch (_) {
            cx.fillStyle = sObj.color || '#F5B700';
            cx.beginPath(); cx.arc(80, 56, 28, 0, Math.PI * 2); cx.fill();
          }
          const del = document.createElement('button');
          del.type = 'button';
          del.textContent = '×';
          del.title = 'Remove bowl';
          del.style.cssText = 'position:absolute;top:4px;right:4px;width:22px;height:22px;border:1px solid #464d58;border-radius:3px;background:rgba(17,19,21,0.88);color:#ECEEF0;font-weight:900;cursor:pointer;line-height:1;padding:0;';
          del.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.cabinet.splice(idx, 1);
            try { localStorage.setItem(CABINET_KEY, JSON.stringify(this.cabinet)); } catch (_) {}
            this.openCabinet();
          });
          const meta = document.createElement('div');
          meta.className = 'cab-meta mono';
          meta.textContent = `#${String(item.batch || (idx + 1)).padStart(2, '0')} · ${sObj.name} · ${tops.length} TOP${item.aroma ? ' 🔥' : ''}`;
          card.appendChild(c);
          card.appendChild(del);
          card.appendChild(meta);
          card.style.cursor = 'pointer';
          card.title = 'Tap to inspect this bowl';
          card.addEventListener('click', () => {
            const si = SAUCES.findIndex((x) => x.id === sObj.id);
            this.sauceIdx = si >= 0 ? si : 0;
            this.toppings = tops.slice();
            this.aromaSeared = !!item.aroma;
            this.step = 'serve';
            this.cabinetModal.classList.add('hidden');
            this._updateHUD();
          });
          this.cabinetGrid.appendChild(card);
        });
      }
      this.cabinetModal.classList.remove('hidden');
    }

    _advanceStep(next) {
      this.step = next;
      this.progress = 0;
      this.dragging = false;
      this.pourTilt = 0;
      this.audio.setSquish(0, false);
      if (next === 'egg') {
        this.wellDepth = 0;
        this.eggCracked = false;
        this.eggAnim = 0;
        this.eggHoldTimer = 0;
      } else if (next === 'laminate') {
        this.laminateFolded = false;
        this.foldAnim = 0;
        this.pinOffset = 0;
      } else if (next === 'rest') {
        this.oilSheen = 0;
        this.towelDrape = 0;
        this.resting = false;
        this.restTimer = 0;
        this.restTickAccum = 0;
      } else if (next === 'drain') {
        this.strainerLift = 0;
        this.strainerShake = 0;
        this.audio.playDrainSizzle();
      } else if (next === 'sauce') {
        this.brothWave = 0.85;
        this.audio.playLadle();
      }
      if (next !== 'serve') this.audio.playStepChime();
      this._updateHUD();
    }

    _triggerEggCrack() {
      if (this.eggCracked) return;
      this.eggCracked = true;
      this.eggAnim = 0.01;
      this.eggHoldTimer = 0;
      this.wellDepth = 1;
      this.shakeAmt = Math.max(this.shakeAmt, 3.2);
      this.audio.playEggCrack();
      for (let i = 0; i < 8; i++) {
        const ang = Math.PI * 0.1 + Math.random() * Math.PI * 0.8;
        const spd = 1.2 + Math.random() * 2.4;
        this.shellFlecks.push({
          x: 260 + (Math.random() - 0.5) * 14,
          y: 168,
          vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
          vy: -1.4 - Math.random() * 1.4,
          r: 1.8 + Math.random() * 2.1,
          life: 1.0
        });
      }
    }

    _handleCanvasTap(pt) {
      if (this.step === 'sauce') {
        for (let i = 0; i < SAUCES.length; i++) {
          const bx = 38 + i * 90;
          if (pt.x >= bx && pt.x <= bx + 82 && pt.y >= 282 && pt.y <= 324) {
            this.sauceIdx = i;
            this.brothWave = 1.0;
            this.audio.playLadle();
            return;
          }
        }
        if (pt.x >= 355 && pt.x <= 505 && pt.y >= 124 && pt.y <= 176) {
          this._advanceStep('toppings');
          return;
        }
        this.sauceIdx = (this.sauceIdx + 1) % SAUCES.length;
        this.brothWave = 1.0;
        this.audio.playLadle();
      } else if (this.step === 'toppings') {
        for (let i = 0; i < TOPPINGS.length; i++) {
          const col = i % 4, row = Math.floor(i / 4);
          const bx = 34 + col * 114, by = 274 + row * 34;
          if (pt.x >= bx && pt.x <= bx + 106 && pt.y >= by && pt.y <= by + 28) {
            const tid = TOPPINGS[i].id;
            if (this.toppings.includes(tid)) this.toppings = this.toppings.filter((x) => x !== tid);
            else this.toppings.push(tid);
            this.toppingPop = 1.0;
            this.brothWave = 0.4;
            this.audio.playToppingPlop();
            return;
          }
        }
        if (pt.x >= 350 && pt.x <= 505 && pt.y >= 124 && pt.y <= 176) {
          this.aromaSeared = false;
          this._advanceStep('aroma');
        }
      } else if (this.step === 'aroma') {
        this.aromaSeared = true;
        this.progress = Math.min(1, this.progress + 0.36);
        this.brothWave = 0.9;
        this.audio.playDrainSizzle();
        if (this.progress >= 1) {
          this.batches++;
          localStorage.setItem('ss_batches', String(this.batches));
          if (window.updateMenuStats) window.updateMenuStats();
          this._saveToCabinet();
          this.step = 'serve';
          this.audio.playServeFanfare();
          this._updateHUD();
        }
      }
    }

    _bindUI() {
      if (this.btnReset) this.btnReset.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame(); });
      if (this.btnCabinet) this.btnCabinet.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.openCabinet(); });
      if (this.btnCabClose) this.btnCabClose.addEventListener('click', () => this.cabinetModal.classList.add('hidden'));
      if (this.cabinetModal) this.cabinetModal.addEventListener('click', (e) => { if (e.target === this.cabinetModal) this.cabinetModal.classList.add('hidden'); });
      if (this.btnCabClear) this.btnCabClear.addEventListener('click', () => {
        this.cabinet = [];
        try { localStorage.removeItem(CABINET_KEY); } catch (_) {}
        this.openCabinet();
      });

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
          this.dragging = true; this.dragStart = pt; this.lastX = pt.x;
          this.ptrX = pt.x; this.ptrY = pt.y;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}

          if (this.step === 'sift') {
            this.progress = Math.min(1, this.progress + 0.2);
            this.sifterShake = 1.0;
            this.sifterX = Math.max(190, Math.min(330, pt.x));
            this.audio.playSift(); this._spawnFlourPuff(this.sifterX, 206, 9);
            if (this.progress >= 1) this._advanceStep('salt');
          } else if (this.step === 'salt') {
            this.progress = Math.min(1, this.progress + 0.34);
            this.audio.playSift(); this._spawnFlourPuff(260 + (Math.random() - 0.5) * 60, 210, 7);
            if (this.progress >= 1) this._advanceStep('egg');
          } else if (this.step === 'egg') {
            if (this.wellDepth < 0.99) {
              this.wellDepth = Math.min(1, this.wellDepth + 0.55);
              this.audio.playFlourPat();
              this._spawnFlourPuff(260, 232, 6);
            } else if (!this.eggCracked) {
              this._triggerEggCrack();
            } else if (this.eggAnim >= 1) {
              this._advanceStep('water');
            }
          } else if (this.step === 'water') {
            this.progress = Math.min(1, this.progress + 0.22);
            this.pourTilt = 1.0;
            this.audio.playPour();
            this._spawnWaterDrops(7);
            if (this.progress >= 1) this._advanceStep('knead');
          } else if (this.step === 'knead') {
            this.kneadSquash = 0.36; this.progress = Math.min(1, this.progress + 0.14);
            this.audio.playKnead(); this._spawnFlourPuff(260, 232, 6);
            if (this.progress >= 1) this._advanceStep('laminate');
          } else if (this.step === 'laminate') {
            if (!this.laminateFolded) {
              this.progress = Math.min(0.5, this.progress + 0.18);
              this.pinOffset = (Math.random() - 0.5) * 44;
              this.audio.playRollPin(); this._spawnFlourPuff(260, 236, 5);
              if (this.progress >= 0.5) {
                this.laminateFolded = true;
                this.foldAnim = 0.01;
                this.audio.playFlourPat();
              }
            } else {
              this.progress = Math.min(1, this.progress + 0.18);
              this.pinOffset = (Math.random() - 0.5) * 52;
              this.audio.playRollPin(); this._spawnFlourPuff(260, 236, 5);
              if (this.progress >= 1) this._advanceStep('rest');
            }
          } else if (this.step === 'rest') {
            if (!this.resting) {
              this.oilSheen = Math.min(1, this.oilSheen + 0.34);
              this.audio.playOilBrush();
              if (this.oilSheen >= 1) {
                this.resting = true;
                this.towelDrape = 0.01;
                this.audio.playTowelDrape();
              }
            } else {
              // Gentle tap speeds resting timer
              this.restTimer = Math.min(1, this.restTimer + 0.22);
              this.audio.playRestTick();
              if (this.restTimer >= 1) this._advanceStep('cut');
            }
          } else if (this.step === 'cut') {
            this.progress = Math.min(1, this.progress + 0.34);
            this.audio.playFlourPat(); this._spawnFlourPuff(260, 232, 6);
            if (this.progress >= 1) this._advanceStep('roll');
          } else if (this.step === 'roll') {
            this.progress = Math.min(1, this.progress + 0.24);
            this.stretch = this.progress;
            this.audio.playFlourPat();
            if (this.progress >= 1) { this.stretch = 0; this.strands = 1; this._advanceStep('stretch'); }
          } else if (this.step === 'stretch') {
            this.audio.playFlourPat(); this._spawnFlourPuff(260, 232, 6);
          } else if (this.step === 'boil' && this.boilTimer <= 0) {
            this._dropIntoPot();
          } else if (this.step === 'drain') {
            this.progress = Math.min(1, this.progress + 0.22);
            this.strainerShake = 1.0;
            this.audio.playDrainSizzle();
            this._spawnDrainDrops(8);
            if (this.progress >= 1) this._advanceStep('sauce');
          } else if (this.step === 'sauce' || this.step === 'toppings' || this.step === 'aroma') {
            this._handleCanvasTap(pt);
          } else if (this.step === 'serve') {
            this.startGame();
          }
        });

        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          this.ptrX = pt.x; this.ptrY = pt.y;
          if (!this.dragging) return;
          const dx = Math.abs(pt.x - this.lastX);
          const dirX = pt.x - this.lastX;
          this.lastX = pt.x;

          if (this.step === 'sift' && dx > 2.5) {
            this.sifterX = Math.max(175, Math.min(345, pt.x));
            this.sifterShake = 0.9;
            this.progress = Math.min(1, this.progress + dx * 0.0044);
            if (this.sfxCd <= 0) { this.audio.playSift(); this.sfxCd = 0.11; this._spawnFlourPuff(this.sifterX, 204, 4); }
            if (this.progress >= 1) this._advanceStep('egg');
          } else if (this.step === 'egg' && this.wellDepth < 0.99 && dx > 2) {
            this.wellDepth = Math.min(1, this.wellDepth + dx * 0.009);
            if (this.sfxCd <= 0) { this.audio.playFlourPat(); this.sfxCd = 0.18; this._spawnFlourPuff(260, 234, 3); }
          } else if (this.step === 'water' && dx > 2.5) {
            this.pourTilt = 1.0;
            this.progress = Math.min(1, this.progress + dx * 0.004);
            if (this.sfxCd <= 0) { this.audio.playPour(); this.sfxCd = 0.13; this._spawnWaterDrops(4); }
            if (this.progress >= 1) this._advanceStep('knead');
          } else if (this.step === 'knead' && dx > 2) {
            this.progress = Math.min(1, this.progress + dx * 0.0045);
            this.kneadSquash = Math.min(0.44, dx * 0.028);
            if (this.sfxCd <= 0) { this.audio.playKnead(); this.sfxCd = 0.17; this._spawnFlourPuff(260, 232, 5); }
            if (this.progress >= 1) this._advanceStep('laminate');
          } else if (this.step === 'laminate' && dx > 2) {
            this.pinOffset = Math.max(-72, Math.min(72, pt.x - 260));
            if (!this.laminateFolded) {
              this.progress = Math.min(0.5, this.progress + dx * 0.0042);
              if (this.sfxCd <= 0) { this.audio.playRollPin(); this.sfxCd = 0.16; this._spawnFlourPuff(260 + this.pinOffset, 234, 3); }
              if (this.progress >= 0.5) {
                this.laminateFolded = true;
                this.foldAnim = 0.01;
                this.audio.playFlourPat();
              }
            } else {
              this.progress = Math.min(1, this.progress + dx * 0.0042);
              if (this.sfxCd <= 0) { this.audio.playRollPin(); this.sfxCd = 0.16; this._spawnFlourPuff(260 + this.pinOffset, 234, 3); }
              if (this.progress >= 1) this._advanceStep('rest');
            }
          } else if (this.step === 'rest' && !this.resting && dx > 2) {
            this.oilSheen = Math.min(1, this.oilSheen + dx * 0.0068);
            if (this.sfxCd <= 0) { this.audio.playOilBrush(); this.sfxCd = 0.14; }
            if (this.oilSheen >= 1) {
              this.resting = true;
              this.towelDrape = 0.01;
              this.audio.playTowelDrape();
            }
          } else if (this.step === 'roll') {
            this.progress = Math.max(this.progress, Math.min(1, Math.abs(pt.x - this.dragStart.x) / 180));
            this.stretch = this.progress;
            this.audio.setSquish(this.progress * 0.8, true);
            if (this.progress >= 1) { this.stretch = 0; this.strands = 1; this._advanceStep('stretch'); }
          } else if (this.step === 'stretch') {
            const dist = Math.hypot(pt.x - 260, pt.y - 232);
            const delta = Math.abs(pt.x - this.dragStart.x) + Math.abs(pt.y - this.dragStart.y) * 0.45;
            const target = Math.max(0, Math.min(1, Math.max(dist - 24, delta * 0.8) / 185));
            this.stretch += (target - this.stretch) * 0.4;
            this.audio.setSquish(this.stretch, true);
          } else if (this.step === 'drain' && dx > 3) {
            this.strainerShake = Math.max(-1, Math.min(1, dirX * 0.18));
            this.progress = Math.min(1, this.progress + dx * 0.0046);
            if (this.sfxCd <= 0) { this.audio.playDrainSizzle(); this.sfxCd = 0.13; this._spawnDrainDrops(4); }
            if (this.progress >= 1) this._advanceStep('sauce');
          }
        });

        const release = () => {
          if (!this.dragging) return;
          this.dragging = false;
          this.audio.setSquish(0, false);
          if (this.step === 'stretch' && this.stretch >= 0.28) {
            this.strands = Math.min(32, this.strands * 2);
            this.slapFlash = 1.0;
            this.shakeAmt = Math.min(6.5, 2.2 + Math.log2(this.strands) * 0.8);
            this.stretchVel = -0.18;
            this.audio.playThwack(this.strands);
            this._spawnFlourPuff(260, 234, 22 + Math.min(32, this.strands));
            if (this.strands >= 32) this._advanceStep('boil');
            this._updateHUD();
          }
        };
        this.canvas.addEventListener('pointerup', release);
        this.canvas.addEventListener('pointercancel', release);
        this.canvas.addEventListener('pointerleave', release);
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _spawnWaterDrops(n) {
      for (let i = 0; i < n; i++) {
        this.drops.push({
          x: 248 + Math.random() * 24,
          y: 162 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 2.6 + Math.random() * 2.2,
          r: 3 + Math.random() * 1.5,
          life: 1.0,
          maxY: 238
        });
      }
    }

    _spawnDrainDrops(n) {
      for (let i = 0; i < n; i++) {
        this.drops.push({
          x: 215 + Math.random() * 90,
          y: 196 + Math.random() * 18,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 2.4 + Math.random() * 2.6,
          r: 2.4 + Math.random() * 1.6,
          life: 1.0,
          maxY: 280
        });
      }
    }

    _dropIntoPot() {
      this.boilTimer = 2.0;
      this.audio.playBoil();
      this.ripples.push({ r: 8, life: 1.0 });
      for (let i = 0; i < 18; i++) {
        this.steam.push({
          x: 216 + Math.random() * 88,
          y: 66,
          vy: -0.65 - Math.random() * 0.75,
          r: 8 + Math.random() * 12,
          life: 1.0
        });
      }
    }

    _spawnFlourPuff(cx, cy, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.0 + Math.random() * 3.8;
        this.puffs.push({
          x: cx + (Math.random() - 0.5) * 48,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.45 - 0.8,
          r: 3.2 + Math.random() * 8.5,
          life: 1.0
        });
      }
    }

    startGame() {
      this.step = 'sift';
      this.progress = 0;
      this.strands = 1;
      this.toppings = [];
      this.stretch = 0;
      this.stretchVel = 0;
      this.boilTimer = 0;
      this.dragging = false;
      this.sifterX = 260;
      this.sifterShake = 0;
      this.wellDepth = 0;
      this.eggCracked = false;
      this.eggAnim = 0;
      this.eggHoldTimer = 0;
      this.pourTilt = 0;
      this.pinOffset = 0;
      this.laminateFolded = false;
      this.foldAnim = 0;
      this.oilSheen = 0;
      this.towelDrape = 0;
      this.resting = false;
      this.restTimer = 0;
      this.strainerShake = 0;
      this.strainerLift = 0;
      this.brothWave = 0;
      this.toppingPop = 0;
      this.shakeAmt = 0;
      this.drops = [];
      this.shellFlecks = [];
      this.bubbles = [];
      this.audio.setSquish(0, false);
      this._updateHUD();
    }

    _updateHUD() {
      this._syncCabinetBadge();
      if (this.strandLabel) this.strandLabel.textContent = String(this.strands).padStart(2, '0');
      if (this.batchLabel) this.batchLabel.textContent = String(this.batches).padStart(2, '0');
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
      this.dragging = false;
      this.audio.setSquish(0, false);
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;
        if (this.sfxCd > 0) this.sfxCd -= dt;

        // Smooth decay animations
        if (this.kneadSquash > 0) this.kneadSquash = Math.max(0, this.kneadSquash - dt * 1.6);
        if (this.sifterShake > 0) this.sifterShake = Math.max(0, this.sifterShake - dt * 3.8);
        if (this.pourTilt > 0 && !this.dragging) this.pourTilt = Math.max(0, this.pourTilt - dt * 2.4);
        if (this.shakeAmt > 0) this.shakeAmt = Math.max(0, this.shakeAmt - dt * 18);
        if (this.slapFlash > 0) this.slapFlash = Math.max(0, this.slapFlash - dt * 3.2);
        if (this.brothWave > 0) this.brothWave = Math.max(0, this.brothWave - dt * 1.4);
        if (this.toppingPop > 0) this.toppingPop = Math.max(0, this.toppingPop - dt * 4.5);
        this.strainerShake *= Math.pow(0.04, dt);

        // Egg crack sequence
        if (this.step === 'egg' && this.eggCracked) {
          if (this.eggAnim < 1) this.eggAnim = Math.min(1, this.eggAnim + dt * 2.2);
          else {
            this.eggHoldTimer += dt;
            if (this.eggHoldTimer >= 0.72) this._advanceStep('water');
          }
        }

        // Laminate fold flap animation
        if (this.step === 'laminate' && this.laminateFolded && this.foldAnim < 1) {
          this.foldAnim = Math.min(1, this.foldAnim + dt * 2.8);
        }

        // Towel drape & cozy rest timer ring
        if (this.step === 'rest' && this.resting) {
          if (this.towelDrape < 1) this.towelDrape = Math.min(1, this.towelDrape + dt * 3.0);
          else {
            this.restTimer = Math.min(1, this.restTimer + dt * 0.42);
            this.restTickAccum += dt;
            if (this.restTickAccum >= 0.55) {
              this.restTickAccum = 0;
              this.audio.playRestTick();
            }
            if (this.restTimer >= 1) this._advanceStep('roll');
          }
        }

        // Strainer lifting out of pot
        if (this.step === 'drain') {
          this.strainerLift = Math.min(1, this.strainerLift + dt * 2.8);
        }

        // Elastic rebound in stretch step
        if (!this.dragging && this.step === 'stretch') {
          this.stretchVel += -this.stretch * 24 * dt;
          this.stretchVel *= Math.pow(0.08, dt);
          this.stretch = Math.max(0, this.stretch + this.stretchVel);
        }

        // Ambient simmering pot bubbles & steam
        if (this.step === 'boil' && this.boilTimer > 0) {
          this.boilTimer -= dt;
          if (Math.random() < 0.34) {
            this.steam.push({ x: 214 + Math.random() * 92, y: 68, vy: -0.75 - Math.random() * 0.55, r: 9 + Math.random() * 11, life: 1.0 });
          }
          if (Math.random() < 0.22) this.ripples.push({ r: 6, life: 1.0 });
          if (Math.random() < 0.3) {
            this.bubbles.push({ x: 218 + Math.random() * 84, y: 68 + Math.random() * 8, r: 2 + Math.random() * 3.5, life: 1.0 });
          }
          if (this.boilTimer <= 0) this._advanceStep('drain');
        } else if (Math.random() < 0.06) {
          this.steam.push({ x: 230 + Math.random() * 60, y: 64, vy: -0.45 - Math.random() * 0.3, r: 6 + Math.random() * 6, life: 0.7 });
        }

        if (this.step === 'serve' && Math.random() < 0.2) {
          this.steam.push({ x: 222 + Math.random() * 76, y: 192, vy: -0.55 - Math.random() * 0.4, r: 7 + Math.random() * 9, life: 1.0 });
        }

        // Particle updates
        this.puffs = this.puffs.filter((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.92; p.r += dt * 16; p.life -= dt * 1.4; return p.life > 0; });
        this.drops = this.drops.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += dt * 8.5; d.life -= dt * 1.8; return d.life > 0 && d.y < (d.maxY || 245); });
        this.steam = this.steam.filter((s) => { s.y += s.vy; s.x += Math.sin(this.time * 3 + s.r) * 0.35; s.r += dt * 11; s.life -= dt * 0.62; return s.life > 0; });
        this.ripples = this.ripples.filter((r) => { r.r += dt * 38; r.life -= dt * 1.15; return r.life > 0; });
        this.shellFlecks = this.shellFlecks.filter((f) => { f.x += f.vx; f.y += f.vy; f.vy += dt * 9.5; f.life -= dt * 1.7; return f.life > 0; });
        this.bubbles = this.bubbles.filter((b) => { b.r += dt * 9; b.life -= dt * 1.9; return b.life > 0; });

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
      ctx.fillStyle = '#2d1e13'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      const sx = this.shakeAmt > 0 ? (Math.random() - 0.5) * this.shakeAmt * 2 : 0;
      const sy = this.shakeAmt > 0 ? (Math.random() - 0.5) * this.shakeAmt * 1.4 : 0;
      ctx.save();
      ctx.translate((cw - VW * s) / 2 + sx, (ch - VH * s) / 2 + sy);
      ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#2d1e13'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawKitchenBackdrop(ctx, activeStep) {
      // Warm tiled kitchen wall
      const wallGrad = ctx.createLinearGradient(0, 0, 0, 118);
      wallGrad.addColorStop(0, '#1e1713');
      wallGrad.addColorStop(1, '#31231a');
      ctx.fillStyle = wallGrad; ctx.fillRect(0, 0, VW, 118);

      // Subtle ceramic subway tiles
      ctx.strokeStyle = 'rgba(255,228,196,0.06)'; ctx.lineWidth = 1;
      for (let row = 0; row < 5; row++) {
        const ty = row * 24;
        ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(VW, ty); ctx.stroke();
        const off = (row % 2) * 32;
        for (let tx = off; tx < VW; tx += 64) {
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty + 24); ctx.stroke();
        }
      }

      // Overhead warm stove glow
      const lamp = ctx.createRadialGradient(260, 10, 10, 260, 65, 220);
      lamp.addColorStop(0, 'rgba(255,214,150,0.18)');
      lamp.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = lamp; ctx.fillRect(0, 0, VW, 120);

      // Hanging wall shelf silhouette with jar
      ctx.fillStyle = '#3f2c1f'; ctx.fillRect(28, 36, 98, 7);
      ctx.fillStyle = '#5c402c'; ctx.fillRect(28, 34, 98, 2);
      ctx.fillStyle = 'rgba(240,224,195,0.22)'; rrect(ctx, 44, 16, 20, 18, 3); ctx.fill();
      ctx.fillStyle = '#8b5e34'; ctx.fillRect(46, 13, 16, 4);
      ctx.fillStyle = 'rgba(180,55,40,0.45)'; rrect(ctx, 78, 20, 16, 14, 3); ctx.fill();
      ctx.fillStyle = '#c4a47c'; ctx.fillRect(80, 17, 12, 3);

      // Burner flame glow behind pot
      if (activeStep === 'boil' && this.boilTimer > 0) {
        const fg = ctx.createRadialGradient(260, 108, 6, 260, 108, 86);
        fg.addColorStop(0, 'rgba(251,146,60,0.55)');
        fg.addColorStop(0.55, 'rgba(234,88,12,0.18)');
        fg.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.fillStyle = fg; ctx.fillRect(160, 50, 200, 72);
      }

      // Simmering cast-iron pot
      // Side handles
      ctx.strokeStyle = '#3d434d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(193, 84, 9, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.arc(327, 84, 9, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();

      const potBody = ctx.createLinearGradient(196, 72, 324, 72);
      potBody.addColorStop(0, '#23272e');
      potBody.addColorStop(0.28, '#4a525e');
      potBody.addColorStop(0.65, '#2b3038');
      potBody.addColorStop(1, '#1a1d22');
      ctx.fillStyle = potBody; ctx.fillRect(196, 70, 128, 38);
      ctx.fillStyle = '#181b20';
      ctx.beginPath(); ctx.ellipse(260, 70, 64, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6c7584'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(260, 70, 63, 20, 0, 0, Math.PI * 2); ctx.stroke();

      // Simmering water / dashi surface
      const wg = ctx.createRadialGradient(252, 66, 6, 260, 70, 56);
      wg.addColorStop(0, '#f3d48c'); wg.addColorStop(0.65, '#cfa052'); wg.addColorStop(1, '#8c6222');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.ellipse(260, 70, 56, 15.5, 0, 0, Math.PI * 2); ctx.fill();

      // Visible swirling noodles inside pot while boiling
      if (activeStep === 'boil' && this.boilTimer > 0) {
        ctx.save();
        ctx.beginPath(); ctx.ellipse(260, 70, 54, 14, 0, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(255,248,220,0.85)'; ctx.lineWidth = 2.6;
        for (let i = 0; i < 6; i++) {
          const ph = this.time * 4 + i * 1.1;
          ctx.beginPath();
          ctx.ellipse(260 + Math.sin(ph) * 8, 70 + Math.cos(ph * 0.8) * 3, 20 + i * 4, 6 + i * 1.2, ph * 0.25, 0, Math.PI * 1.4);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Pot ripples & bubbles
      this.ripples.forEach((rp) => {
        ctx.strokeStyle = `rgba(255,252,238,${rp.life * 0.65})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(260, 70, Math.min(52, rp.r), Math.min(14, rp.r * 0.27), 0, 0, Math.PI * 2); ctx.stroke();
      });
      this.bubbles.forEach((b) => {
        ctx.strokeStyle = `rgba(255,252,240,${b.life * 0.7})`; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      });

      // Wooden plank cutting bench (staggered multi-board shading)
      const boardTop = 108;
      const plankH = (VH - boardTop) / 4;
      const plankTones = ['#a57548', '#98693e', '#865a33', '#6e4726'];
      for (let i = 0; i < 4; i++) {
        const py = boardTop + i * plankH;
        const pg = ctx.createLinearGradient(0, py, 0, py + plankH);
        pg.addColorStop(0, plankTones[i]);
        pg.addColorStop(0.5, plankTones[Math.min(3, i)] );
        pg.addColorStop(1, '#58371c');
        ctx.fillStyle = pg; ctx.fillRect(0, py, VW, plankH);

        // Bevel plank seam
        ctx.strokeStyle = 'rgba(32,16,6,0.42)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(VW, py); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,175,0.12)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, py + 1.5); ctx.lineTo(VW, py + 1.5); ctx.stroke();

        // Organic woodgrain fibers
        ctx.strokeStyle = 'rgba(42,22,8,0.16)'; ctx.lineWidth = 1.3;
        for (let g = 0; g < 3; g++) {
          const gy = py + 12 + g * 18;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(140, gy + ((i + g) % 2 ? 4 : -4), 350, gy + ((i + g) % 2 ? -3 : 4), VW, gy + 1);
          ctx.stroke();
        }
      }

      // Subtle wood knot rings
      ctx.strokeStyle = 'rgba(40,20,8,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(92, 272, 16, 6, 0.12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(92, 272, 8, 3, 0.12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(438, 224, 14, 5, -0.1, 0, Math.PI * 2); ctx.stroke();

      // Warm overhead vignette spotlight on work area
      const spot = ctx.createRadialGradient(260, 220, 40, 260, 220, 290);
      spot.addColorStop(0, 'rgba(255,235,195,0.11)');
      spot.addColorStop(1, 'rgba(20,10,4,0.34)');
      ctx.fillStyle = spot; ctx.fillRect(0, boardTop, VW, VH - boardTop);

      // Front bench lip
      ctx.fillStyle = '#38200f'; ctx.fillRect(0, VH - 14, VW, 14);
      ctx.fillStyle = 'rgba(255,214,160,0.16)'; ctx.fillRect(0, VH - 14, VW, 2);

      // Ambient flour dusting
      this.flourDust.forEach((f) => {
        ctx.fillStyle = `rgba(252,247,238,${f.a})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      });
    }

    _drawScaleReadout(ctx, grams) {
      ctx.save();
      ctx.translate(46, 162);
      // Scale base shadow
      ctx.fillStyle = 'rgba(18,10,4,0.32)'; rrect(ctx, 2, 5, 78, 44, 6); ctx.fill();
      // Vintage matte housing
      const sg = ctx.createLinearGradient(0, 0, 0, 46);
      sg.addColorStop(0, '#3c4149'); sg.addColorStop(1, '#23272d');
      ctx.fillStyle = sg; rrect(ctx, 0, 0, 78, 44, 6); ctx.fill();
      ctx.strokeStyle = '#6c7584'; ctx.lineWidth = 1.4; ctx.stroke();
      // Brass dial/LCD window
      ctx.fillStyle = '#18221c'; rrect(ctx, 7, 13, 64, 22, 3); ctx.fill();
      ctx.fillStyle = '#8ef5a8';
      ctx.font = '800 13px ui-monospace, monospace';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(grams)}g`, 65, 24.5);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '800 7px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FLOUR · 300g', 39, 7.5);
      ctx.restore();
    }

    _drawFlourMound(ctx, mw, mh, wellDepth) {
      // Soft base shadow
      ctx.fillStyle = 'rgba(28,16,8,0.22)';
      ctx.beginPath(); ctx.ellipse(260, 260, mw + 6, 12, 0, 0, Math.PI * 2); ctx.fill();
      const mg = ctx.createRadialGradient(250, 232 - mh * 0.35, 6, 260, 244, mw);
      mg.addColorStop(0, '#fffefb');
      mg.addColorStop(0.65, '#f2eadd');
      mg.addColorStop(1, '#d9ccb6');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(260 - mw, 260);
      ctx.quadraticCurveTo(260, 246 - mh * 1.95, 260 + mw, 260);
      ctx.closePath();
      ctx.fill();

      // Crater well in flour peak
      if (wellDepth > 0.02) {
        const wrx = 12 + wellDepth * 36;
        const wry = 5 + wellDepth * 13;
        ctx.fillStyle = '#d3c2a6';
        ctx.beginPath(); ctx.ellipse(260, 232, wrx + 4, wry + 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b9a384';
        ctx.beginPath(); ctx.ellipse(260, 233, wrx, wry, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawSifter(ctx) {
      const jitter = this.sifterShake > 0 ? Math.sin(this.time * 48) * 6 * this.sifterShake : 0;
      const sx = this.sifterX + jitter;
      const sy = 178 + Math.sin(this.time * 3) * 2;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(jitter * 0.015);
      // Falling sifted snow streams
      if (this.sifterShake > 0.05 || this.dragging) {
        ctx.strokeStyle = 'rgba(255,253,245,0.52)'; ctx.lineWidth = 1.6;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 6, 12);
          ctx.lineTo(i * 7 + (Math.random() - 0.5) * 3, 46 + Math.random() * 14);
          ctx.stroke();
        }
      }
      // Wooden handle
      ctx.fillStyle = '#6f4522'; rrect(ctx, 26, -6, 48, 8, 3); ctx.fill();
      ctx.fillStyle = '#9c683a'; ctx.fillRect(28, -5, 44, 2.5);
      // Stainless mesh dome & rim
      ctx.fillStyle = '#8b95a5';
      ctx.beginPath(); ctx.ellipse(0, 0, 32, 10, 0, 0, Math.PI * 2); ctx.fill();
      const cup = ctx.createLinearGradient(-32, 0, 32, 0);
      cup.addColorStop(0, '#9aa3b2'); cup.addColorStop(0.5, '#e2e8f0'); cup.addColorStop(1, '#788294');
      ctx.fillStyle = cup;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI); ctx.closePath(); ctx.fill();
      // Flour mound inside sifter
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath(); ctx.ellipse(0, -1, 24, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      // Fine mesh lines across cup
      ctx.strokeStyle = 'rgba(30,41,59,0.28)'; ctx.lineWidth = 0.9;
      for (let mx = -22; mx <= 22; mx += 7) {
        ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx * 0.75, 22); ctx.stroke();
      }
      ctx.restore();
    }

    _drawEgg(ctx) {
      // Glossy golden yolk & egg white pool inside crater
      if (this.eggCracked) {
        const dropT = Math.min(1, this.eggAnim * 1.35);
        const yolkY = 178 + dropT * dropT * 54;
        // White albumen pool once landing
        if (dropT > 0.6) {
          const ap = (dropT - 0.6) / 0.4;
          ctx.fillStyle = `rgba(255,253,240,${0.62 * ap})`;
          ctx.beginPath(); ctx.ellipse(260, 234, 16 + ap * 18, 6 + ap * 5.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Glossy yolk
        const yg = ctx.createRadialGradient(256, yolkY - 4, 2, 260, yolkY, 13);
        yg.addColorStop(0, '#fde047'); yg.addColorStop(0.55, '#f59e0b'); yg.addColorStop(1, '#c2410c');
        ctx.fillStyle = yg;
        ctx.beginPath(); ctx.ellipse(260, yolkY, 12.5, 9.5 + (dropT < 1 ? 2.5 : 0), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.ellipse(255.5, yolkY - 3.5, 3.6, 2, -0.45, 0, Math.PI * 2); ctx.fill();

        // Separating cracked shell halves
        const split = this.eggAnim * 24;
        const rot = this.eggAnim * 0.65;
        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.translate(260 + side * (10 + split), 166 - Math.sin(this.eggAnim * Math.PI) * 10);
          ctx.rotate(side * -rot);
          const sg = ctx.createLinearGradient(0, -18, 0, 12);
          sg.addColorStop(0, '#e8c49a'); sg.addColorStop(1, '#b88352');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, 16, side === -1 ? Math.PI * 0.55 : -Math.PI * 0.45, side === -1 ? Math.PI * 1.45 : Math.PI * 0.55);
          ctx.lineTo(0, -8); ctx.lineTo(side * -4, 0); ctx.lineTo(0, 8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
      } else if (this.wellDepth >= 0.99) {
        // Whole hovering speckled brown egg waiting to crack
        const bob = Math.sin(this.time * 4) * 3;
        ctx.save();
        ctx.translate(260, 168 + bob);
        const eg = ctx.createRadialGradient(-5, -8, 2, 0, 0, 22);
        eg.addColorStop(0, '#f7dec0'); eg.addColorStop(0.65, '#cfa071'); eg.addColorStop(1, '#9a683c');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.ellipse(-5, -8, 4.5, 8, -0.3, 0, Math.PI * 2); ctx.fill();
        // Cute speckles
        ctx.fillStyle = 'rgba(92,52,24,0.32)';
        [[4, -6], [-6, 4], [7, 6], [2, 11], [-3, -12]].forEach(([x, y]) => {
          ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
        });
        // Dashed tap crack hint line
        ctx.strokeStyle = 'rgba(255,248,220,0.65)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-6, -4); ctx.lineTo(1, 3); ctx.lineTo(8, -3); ctx.lineTo(14, 1); ctx.stroke();
        ctx.restore();
      }
    }

    _drawPitcher(ctx) {
      const tilt = 0.25 + this.pourTilt * 0.45 + (this.dragging ? 0.12 : 0);
      ctx.save();
      ctx.translate(328, 152);
      ctx.rotate(-tilt);
      // Ceramic pitcher shadow & body
      const pg = ctx.createLinearGradient(-22, -16, 22, 22);
      pg.addColorStop(0, '#cbd5e1'); pg.addColorStop(0.55, '#64748b'); pg.addColorStop(1, '#334155');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(0, 8, 22, 18, 0, 0, Math.PI * 2); ctx.fill();
      // Spout pointing left-down
      ctx.beginPath(); ctx.moveTo(-18, -2); ctx.lineTo(-42, -8); ctx.lineTo(-40, 2); ctx.lineTo(-18, 10); ctx.closePath(); ctx.fill();
      // Handle
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(21, 6, 11, -Math.PI * 0.4, Math.PI * 0.45); ctx.stroke();
      // Rim accent
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(0, -8, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Pouring translucent kansui water stream
      if (this.pourTilt > 0.12 || this.dragging) {
        ctx.strokeStyle = 'rgba(186,230,253,0.82)'; ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(292, 168);
        ctx.quadraticCurveTo(266, 186, 260, 232);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(291, 168);
        ctx.quadraticCurveTo(265, 188, 259, 232);
        ctx.stroke();
      }
    }

    _drawRollingPin(ctx) {
      const px = 260 + (this.pinOffset || Math.sin(this.time * 2.4) * 18);
      ctx.save();
      ctx.translate(px, 214);
      // Soft rolling cast shadow
      ctx.fillStyle = 'rgba(28,16,8,0.28)';
      rrect(ctx, -18, 16, 40, 56, 10); ctx.fill();
      // Top handle
      ctx.fillStyle = '#734520'; rrect(ctx, -7, -64, 14, 24, 5); ctx.fill();
      ctx.fillStyle = '#a8703f'; ctx.fillRect(-3, -62, 4, 20);
      // Bottom handle
      ctx.fillStyle = '#734520'; rrect(ctx, -7, 46, 14, 24, 5); ctx.fill();
      ctx.fillStyle = '#a8703f'; ctx.fillRect(-3, 48, 4, 20);
      // Main wooden cylinder
      const rg = ctx.createLinearGradient(-15, 0, 15, 0);
      rg.addColorStop(0, '#8f5d32'); rg.addColorStop(0.35, '#e0b37d'); rg.addColorStop(0.75, '#c28d56'); rg.addColorStop(1, '#6f4521');
      ctx.fillStyle = rg; rrect(ctx, -14, -44, 28, 94, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(60,32,12,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }

    _drawOilBrush(ctx) {
      const bx = this.dragging ? this.ptrX : 260 + Math.sin(this.time * 3.1) * 32;
      const by = this.dragging ? Math.min(240, Math.max(150, this.ptrY - 20)) : 182;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.32);
      // Wooden handle
      ctx.fillStyle = '#a47148'; rrect(ctx, -5, -52, 10, 42, 4); ctx.fill();
      // Metal ferrule
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-8, -12, 16, 8);
      // Bristles glistening with golden sesame oil
      ctx.fillStyle = '#e5cba4'; rrect(ctx, -11, -4, 22, 16, 3); ctx.fill();
      ctx.fillStyle = 'rgba(250,204,21,0.55)'; ctx.fillRect(-11, 5, 22, 7);
      ctx.strokeStyle = 'rgba(120,82,42,0.35)'; ctx.lineWidth = 1;
      for (let i = -8; i <= 8; i += 4) { ctx.beginPath(); ctx.moveTo(i, -4); ctx.lineTo(i, 12); ctx.stroke(); }
      ctx.restore();
    }

    _drawLinenTowel(ctx) {
      const ease = 1 - Math.pow(1 - this.towelDrape, 3);
      const dropY = -120 + ease * 120;
      ctx.save();
      ctx.translate(0, dropY);
      // Soft draped shadow on board
      ctx.fillStyle = `rgba(20,10,4,${0.32 * ease})`;
      rrect(ctx, 164, 186, 198, 98, 18); ctx.fill();

      // Woven damp linen cloth body
      const tg = ctx.createLinearGradient(166, 182, 356, 276);
      tg.addColorStop(0, '#e9e2d4');
      tg.addColorStop(0.55, '#d5ccb8');
      tg.addColorStop(1, '#bdb29c');
      ctx.fillStyle = tg;
      rrect(ctx, 166, 182, 188, 92, 16); ctx.fill();

      // Authentic crosshatch linen weave
      ctx.save();
      rrect(ctx, 166, 182, 188, 92, 16); ctx.clip();
      ctx.strokeStyle = 'rgba(120,105,82,0.12)'; ctx.lineWidth = 1;
      for (let x = 166; x <= 354; x += 6) {
        ctx.beginPath(); ctx.moveTo(x, 182); ctx.lineTo(x, 274); ctx.stroke();
      }
      for (let y = 182; y <= 274; y += 6) {
        ctx.beginPath(); ctx.moveTo(166, y); ctx.lineTo(354, y); ctx.stroke();
      }
      // Subtle indigo kitchen-towel border stripes
      ctx.fillStyle = 'rgba(46,72,110,0.45)';
      ctx.fillRect(166, 256, 188, 6);
      ctx.fillRect(166, 265, 188, 2.5);
      // Damp sheen contour over hidden dough mound
      const mound = ctx.createRadialGradient(252, 222, 8, 260, 226, 56);
      mound.addColorStop(0, 'rgba(255,255,255,0.28)');
      mound.addColorStop(1, 'rgba(85,72,56,0.12)');
      ctx.fillStyle = mound;
      ctx.beginPath(); ctx.ellipse(260, 226, 62, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Stitched hem border
      ctx.strokeStyle = 'rgba(115,100,78,0.4)'; ctx.lineWidth = 1.4;
      rrect(ctx, 172, 188, 176, 80, 12); ctx.stroke();
      ctx.restore();

      // Cozy resting timer ring once towel is draped
      if (this.towelDrape >= 0.98) {
        ctx.save();
        ctx.translate(260, 228);
        ctx.fillStyle = 'rgba(17,19,21,0.58)';
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#F5B700'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.restTimer); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.font = '800 9px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('REST', 0, -4);
        ctx.fillText(`${Math.round(this.restTimer * 100)}%`, 0, 7);
        ctx.restore();
      }
    }

    _drawWireStrainer(ctx) {
      const liftY = 148 + (1 - this.strainerLift) * -72;
      const sx = 260 + this.strainerShake * 18 + Math.sin(this.time * 18) * Math.abs(this.strainerShake) * 4;
      const sy = liftY + Math.abs(this.strainerShake) * -5;

      // Cast shadow on board below strainer
      ctx.fillStyle = 'rgba(20,10,4,0.28)';
      ctx.beginPath(); ctx.ellipse(sx, 266, 56, 13, 0, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.strainerShake * 0.14);

      // Bamboo handle extending right-up
      const hg = ctx.createLinearGradient(56, 20, 148, -22);
      hg.addColorStop(0, '#c29356'); hg.addColorStop(1, '#785124');
      ctx.strokeStyle = hg; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(52, 24); ctx.lineTo(148, -14); ctx.stroke();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(46, 27); ctx.lineTo(66, 19); ctx.stroke();

      // Wire mesh basket dome
      ctx.fillStyle = 'rgba(148,163,184,0.28)';
      ctx.beginPath(); ctx.arc(0, 24, 58, 0, Math.PI); ctx.closePath(); ctx.fill();

      // Glistening cooked 32-strand noodle nest inside basket
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 24, 54, 0, Math.PI); ctx.closePath(); ctx.clip();
      for (let i = 0; i < 9; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#faebc8' : '#e4cb96';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.ellipse(-6 + (i % 3) * 6, 26 + i * 4.5, 42 - i * 1.5, 11, 0.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Cross-hatched stainless wire mesh lines over front
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 24, 58, 0, Math.PI); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(226,232,240,0.52)'; ctx.lineWidth = 1.05;
      for (let i = -54; i <= 54; i += 8) {
        ctx.beginPath(); ctx.moveTo(i, 20); ctx.lineTo(i + 24, 88); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 20); ctx.lineTo(i - 24, 88); ctx.stroke();
      }
      ctx.restore();

      // Steel rim ring
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 24, 58, 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, 24, 60, 14.5, 0, 0, Math.PI * 2); ctx.stroke();

      ctx.restore();
    }

    _drawScene(ctx, live) {
      const activeStep = live ? this.step : 'serve';
      const sauceObj = SAUCES[this.sauceIdx] || SAUCES[0];

      this._drawKitchenBackdrop(ctx, activeStep);

      if (activeStep === 'sift') {
        const mw = 46 + this.progress * 70;
        const mh = 18 + this.progress * 38;
        this._drawFlourMound(ctx, mw, mh, 0);
        this._drawScaleReadout(ctx, this.progress * 300);
        this._drawSifter(ctx);
      } else if (activeStep === 'egg') {
        this._drawFlourMound(ctx, 116, 56, this.wellDepth);
        this._drawEgg(ctx);
      } else if (activeStep === 'water') {
        this._drawFlourMound(ctx, 116, 56, 1);
        // Glossy egg yolk nestled inside crater
        ctx.fillStyle = 'rgba(255,253,240,0.6)';
        ctx.beginPath(); ctx.ellipse(260, 234, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(260, 232, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
        // Expanding kansui alkaline water pool
        ctx.fillStyle = `rgba(125,211,252,${0.32 + this.progress * 0.42})`;
        ctx.beginPath(); ctx.ellipse(260, 234, 14 + this.progress * 32, 6 + this.progress * 11, 0, 0, Math.PI * 2); ctx.fill();
        this._drawPitcher(ctx);
      } else if (activeStep === 'knead') {
        const sq = this.kneadSquash;
        const rx = 68 * (1 + sq * 0.45);
        const ry = 46 * (1 - sq * 0.35);
        ctx.fillStyle = 'rgba(28,16,8,0.28)'; ctx.beginPath(); ctx.ellipse(260, 258, rx * 0.95, 16, 0, 0, Math.PI * 2); ctx.fill();
        const dg = ctx.createRadialGradient(246, 214, 8, 260, 228, rx);
        dg.addColorStop(0, '#fffaf0');
        dg.addColorStop(0.65, this.progress < 0.5 ? '#f5e2ba' : '#f2d99d');
        dg.addColorStop(1, '#cba96c');
        ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(260, 234, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        // Subtle fold creases fading smooth as knead progresses
        ctx.strokeStyle = `rgba(155,115,65,${(1 - this.progress) * 0.45})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(252, 232, 28, 0.2, 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(270, 236, 22, 3.3, 4.9); ctx.stroke();
      } else if (activeStep === 'laminate') {
        const flat = this.laminateFolded ? (this.progress - 0.5) * 2 : this.progress * 2;
        const w = 78 + flat * 90;
        const h = 44 - flat * 14;
        ctx.fillStyle = 'rgba(28,16,8,0.24)';
        ctx.beginPath(); ctx.ellipse(260, 242, w + 4, h + 4, 0, 0, Math.PI * 2); ctx.fill();
        const lg = ctx.createRadialGradient(248, 226, 8, 260, 234, w);
        lg.addColorStop(0, '#fffaf0'); lg.addColorStop(0.65, '#f0d9a3'); lg.addColorStop(1, '#cca86b');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.ellipse(260, 234, w, h, 0, 0, Math.PI * 2); ctx.fill();
        // Fold flap visual after first press
        if (this.laminateFolded && this.foldAnim < 0.99) {
          const flapW = w * (1 - this.foldAnim * 0.5);
          ctx.fillStyle = 'rgba(255,248,228,0.88)';
          ctx.beginPath(); ctx.ellipse(260 + w * 0.25 * this.foldAnim, 232 - (1 - this.foldAnim) * 14, flapW * 0.6, h * 0.9, 0, 0, Math.PI * 2); ctx.fill();
        }
        this._drawRollingPin(ctx);
      } else if (activeStep === 'rest') {
        // Oiled glossy dough ball beneath
        ctx.fillStyle = 'rgba(28,16,8,0.28)'; ctx.beginPath(); ctx.ellipse(260, 258, 66, 16, 0, 0, Math.PI * 2); ctx.fill();
        const dg = ctx.createRadialGradient(246, 214, 8, 260, 228, 68);
        dg.addColorStop(0, '#fffaf0'); dg.addColorStop(0.68, '#edd59c'); dg.addColorStop(1, '#c7a262');
        ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(260, 234, 68, 44, 0, 0, Math.PI * 2); ctx.fill();
        // Golden oil sheen highlight
        ctx.fillStyle = `rgba(254,235,120,${0.12 + this.oilSheen * 0.42})`;
        ctx.beginPath(); ctx.ellipse(244, 216, 38, 17, -0.24, 0, Math.PI * 2); ctx.fill();
        if (!this.resting) this._drawOilBrush(ctx);
        else this._drawLinenTowel(ctx);
      } else if (activeStep === 'roll' || activeStep === 'stretch' || (activeStep === 'boil' && this.boilTimer <= 0)) {
        const showStrands = activeStep === 'roll' ? 1 : this.strands;
        const showStretch = activeStep === 'roll' ? this.progress : this.stretch;
        const halfW = 54 + showStretch * 168;
        const thick = Math.max(3.4, (28 / Math.pow(showStrands, 0.42)) * (1 - showStretch * 0.32));
        const sag = Math.sin(this.time * 2.2) * 3 + showStretch * 14;
        const cy = 236;
        ctx.fillStyle = 'rgba(28,16,8,0.28)'; ctx.beginPath(); ctx.ellipse(260, cy + 28, halfW * 0.92, 16, 0, 0, Math.PI * 2); ctx.fill();

        for (let i = 0; i < showStrands; i++) {
          const offset = showStrands === 1 ? 0 : ((i / (showStrands - 1)) - 0.5) * Math.min(64, showStrands * 2.4);
          const y0 = cy + offset;
          const sg = ctx.createLinearGradient(0, y0 - thick, 0, y0 + thick);
          sg.addColorStop(0, '#fffdf5'); sg.addColorStop(0.55, '#f1dfb8'); sg.addColorStop(1, '#cfaf76');
          ctx.strokeStyle = sg; ctx.lineWidth = thick; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(260 - halfW, y0 - showStretch * 6);
          ctx.bezierCurveTo(260 - halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW, y0 - showStretch * 6);
          ctx.stroke();

          // Tension shimmer highlight when pulling
          if (activeStep === 'stretch' && showStretch > 0.22 && i % Math.max(1, Math.floor(showStrands / 8)) === 0) {
            ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.65, showStretch * 0.7)})`;
            ctx.lineWidth = Math.max(1, thick * 0.28);
            ctx.beginPath();
            ctx.moveTo(260 - halfW * 0.85, y0 - showStretch * 6 - thick * 0.2);
            ctx.bezierCurveTo(260 - halfW * 0.4, y0 + sag * 0.95 + offset * 0.12 - thick * 0.2, 260 + halfW * 0.4, y0 + sag * 0.95 + offset * 0.12 - thick * 0.2, 260 + halfW * 0.85, y0 - showStretch * 6 - thick * 0.2);
            ctx.stroke();
          }
        }
      } else if (activeStep === 'drain') {
        this._drawWireStrainer(ctx);
      } else if (activeStep === 'sauce' || activeStep === 'toppings' || activeStep === 'serve') {
        const previewTops = live ? this.toppings : ['egg', 'scallion', 'nori', 'naruto', 'chashu'];
        drawBowlGraphic(
          ctx,
          260,
          live && activeStep !== 'serve' ? 196 : 212,
          live && activeStep !== 'serve' ? 0.92 : 1.0,
          sauceObj,
          previewTops,
          { time: this.time, wave: this.brothWave, pop: this.toppingPop, chopsticks: !live || activeStep === 'serve' }
        );

        if (live && activeStep === 'sauce') {
          SAUCES.forEach((s, i) => {
            const bx = 38 + i * 90;
            ctx.fillStyle = i === this.sauceIdx ? '#F5B700' : '#23262B';
            rrect(ctx, bx, 286, 82, 34, 5); ctx.fill();
            ctx.strokeStyle = i === this.sauceIdx ? '#c49200' : '#464d58'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(bx + 14, 303, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = s.hi; ctx.lineWidth = 1.1; ctx.stroke();
            ctx.fillStyle = i === this.sauceIdx ? '#111315' : '#ECEEF0';
            ctx.font = '800 9.5px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(s.name, bx + 24, 303.5);
          });
          ctx.fillStyle = '#F5B700'; rrect(ctx, 358, 128, 142, 42, 5); ctx.fill();
          ctx.fillStyle = '#111315'; ctx.font = '900 10.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('TOPPINGS →', 429, 149);
        }

        if (live && activeStep === 'toppings') {
          TOPPINGS.forEach((t, i) => {
            const col = i % 4, row = Math.floor(i / 4);
            const bx = 34 + col * 114, by = 274 + row * 34;
            const on = this.toppings.includes(t.id);
            ctx.fillStyle = on ? '#F5B700' : '#23262B';
            rrect(ctx, bx, by, 106, 28, 5); ctx.fill();
            ctx.strokeStyle = on ? '#c49200' : '#464d58'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.fillStyle = t.dot; ctx.beginPath(); ctx.arc(bx + 13, by + 14, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = on ? '#111315' : '#ECEEF0';
            ctx.font = '800 9.5px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(t.name, bx + 23, by + 14.5);
          });
          ctx.fillStyle = '#3B9B63'; rrect(ctx, 354, 128, 144, 42, 5); ctx.fill();
          ctx.fillStyle = '#111315'; ctx.font = '900 10.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('AROMA OIL →', 426, 149);
        }

        if (live && activeStep === 'aroma') {
          ctx.fillStyle = 'rgba(245,183,0,0.9)'; rrect(ctx, 350, 128, 150, 42, 5); ctx.fill();
          ctx.fillStyle = '#111315'; ctx.font = '900 10.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`TORCH & OIL (${Math.round(this.progress * 100)}%)`, 425, 149);
        }

        if (live && activeStep === 'serve') {
          ctx.save();
          ctx.translate(422, 162);
          ctx.rotate(-0.14);
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
          rrect(ctx, -48, -16, 96, 32, 4); ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.font = '900 10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`SAVED #${String(this.batches).padStart(2, '0')}`, 0, 0);
          ctx.restore();
        }
      }

      // Dynamic water drops, eggshell flecks, flour puffs, steam curls & slap shockwave
      this.drops.forEach((d) => {
        ctx.fillStyle = `rgba(186,230,253,${d.life * 0.9})`;
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 0.72, d.r * 1.45, 0, 0, Math.PI * 2); ctx.fill();
      });
      this.shellFlecks.forEach((f) => {
        ctx.fillStyle = `rgba(232,196,154,${f.life})`;
        ctx.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r);
      });
      this.steam.forEach((st) => {
        ctx.fillStyle = `rgba(255,255,255,${st.life * 0.22})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      });
      this.puffs.forEach((p) => {
        ctx.fillStyle = `rgba(255,250,240,${p.life * 0.68})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      if (this.slapFlash > 0) {
        ctx.strokeStyle = `rgba(255,248,230,${this.slapFlash * 0.72})`; ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(260, 236, 92 + (1 - this.slapFlash) * 145, 24 + (1 - this.slapFlash) * 30, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (live) {
        const rawIdx = STEPS.indexOf(this.step);
        const stepIdx = Math.min(TOTAL_STEP_DOTS - 1, rawIdx < 0 ? 0 : rawIdx);
        // 12-dot progress rail along upper board
        const dotStart = 260 - ((TOTAL_STEP_DOTS - 1) * 18) / 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(dotStart, 124); ctx.lineTo(dotStart + (TOTAL_STEP_DOTS - 1) * 18, 124); ctx.stroke();
        for (let i = 0; i < TOTAL_STEP_DOTS; i++) {
          ctx.fillStyle = i < stepIdx ? '#3B9B63' : (i === stepIdx ? '#F5B700' : 'rgba(255,255,255,0.22)');
          ctx.beginPath(); ctx.arc(dotStart + i * 18, 124, i === stepIdx ? 4.8 : 3.5, 0, Math.PI * 2); ctx.fill();
        }

        if (this.step !== 'sauce' && this.step !== 'toppings') {
          const eggMsg = this.wellDepth < 0.99
            ? 'STEP 2/12 · MAKE A WELL IN FLOUR (TAP)'
            : (this.eggCracked ? 'STEP 2/12 · GOLDEN YOLK ADDED!' : 'STEP 2/12 · TAP TO CRACK EGG');
          const lamMsg = this.laminateFolded
            ? 'STEP 5/12 · PRESS & ROLL FLAT (DRAG / TAP)'
            : 'STEP 5/12 · ROLL WITH PIN & FOLD (DRAG / TAP)';
          const restMsg = this.resting
            ? 'STEP 6/12 · RESTING UNDER DAMP LINEN TOWEL'
            : 'STEP 6/12 · BRUSH OIL SHEEN (SWIPE / TAP)';

          const msgs = {
            sift: `STEP 1/15 · WEIGH & SIFT FLOUR (${Math.round(this.progress * 300)}g / 300g)`,
            salt: `STEP 2/15 · PINCH SEA SALT (${Math.round(this.progress * 100)}%)`,
            egg: eggMsg.replace('2/12', '3/15'),
            water: 'STEP 4/15 · POUR KANSUI WATER (TAP / DRAG)',
            knead: 'STEP 5/15 · MIX & KNEAD DOUGH (DRAG / TAP)',
            laminate: lamMsg.replace('5/12', '6/15'),
            rest: restMsg.replace('6/12', '7/15'),
            cut: `STEP 8/15 · TRIM & DUST DOUGH (${Math.round(this.progress * 100)}%)`,
            roll: 'STEP 9/15 · ROLL INTO ROPE (DRAG OUT / TAP)',
            stretch: `STEP 10/15 · STRETCH & SLAP-FOLD (${this.strands} → ${this.strands * 2})`,
            boil: this.boilTimer > 0 ? 'STEP 11/15 · BOILING 32 STRANDS...' : 'STEP 11/15 · 32 STRANDS — TAP TO BOIL',
            drain: `STEP 12/15 · DRAIN & STRAIN (${Math.round(this.progress * 100)}%)`,
            aroma: `STEP 15/15 · AROMA OIL & TORCH SEAR — TAP TO SAVE!`,
            serve: 'SAVED TO CABINET — TAP FOR NEXT BATCH'
          };
          ctx.fillStyle = 'rgba(17,19,21,0.78)'; rrect(ctx, 76, 308, 368, 28, 5); ctx.fill();
          ctx.fillStyle = (this.step === 'boil' || this.step === 'serve' || this.step === 'drain') ? '#F5B700' : '#ECEEF0';
          ctx.font = '800 10.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(msgs[this.step] || '', 260, 322.5);
        }
      }
    }
  }

  window.StretchSlapGame = StretchSlapGame;
})();
