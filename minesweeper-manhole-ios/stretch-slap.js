/* ==========================================================================
   Stretch & Slap — Hand-Pulled Noodle ASMR (v15, Full 7-Step Ritual)
   1. SIFT FLOUR  — Shake/drag to build a soft snowy flour mound
   2. POUR WATER  — Tap/hold to pour warm water into the flour well
   3. MIX & KNEAD — Drag back & forth to knead into a smooth dough ball
   4. REST & OIL  — Brush light oil sheen & let dough relax softly
   5. ROLL ROPE   — Drag outward to roll dough into a long silky rope
   6. STRETCH     — Pull & snap-fold: 1 -> 2 -> 4 -> 8 -> 16 -> 32 strands!
   7. BOIL & SERVE— Drop 32 strands into simmering pot -> finished ramen bowl!
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const STEPS = ['sift', 'water', 'knead', 'oil', 'roll', 'stretch', 'boil', 'serve'];
  const STEP_LABELS = {
    sift: 'STEP 1/7 · SIFT FLOUR (TAP / DRAG)',
    water: 'STEP 2/7 · POUR WATER (TAP / HOLD)',
    knead: 'STEP 3/7 · KNEAD DOUGH (DRAG BACK & FORTH)',
    oil: 'STEP 4/7 · BRUSH OIL & REST (SWIPE)',
    roll: 'STEP 5/7 · ROLL INTO ROPE (DRAG OUT)',
    stretch: 'STEP 6/7 · STRETCH & FOLD',
    boil: 'STEP 7/7 · 32 STRANDS — TAP TO BOIL',
    serve: 'FRESH BOWL READY — TAP FOR NEXT BATCH'
  };

  function makeNoiseBuffer(ctx, seconds = 1.6) {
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
      if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 1.8);
      return this.noiseBuf;
    }
    playSift() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400 + Math.random() * 900; bp.Q.value = 1.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.09);
    }
    playPour() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const f = 320 + Math.random() * 220;
      osc.frequency.setValueAtTime(f, now); osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.075);
      g.gain.setValueAtTime(0.075, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.1);
    }
    playKnead() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + Math.random() * 30, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.15);
    }
    playOilBrush() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2.0;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now, Math.random() * 0.4, 0.12);
    }
    playFlourPat() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(580, now);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(now, 0, 0.12);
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
        if (this.squishGain) {
          try { this.squishGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.05); } catch (_) {}
        }
        return;
      }
      this._ensureSquish(ctx);
      if (!active) { this.squishGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06); return; }
      const t = Math.max(0, Math.min(1, tension));
      this.squishFilter.frequency.setTargetAtTime(260 + t * 520, ctx.currentTime, 0.04);
      this.squishOsc.frequency.setTargetAtTime(98 + t * 145, ctx.currentTime, 0.04);
      this.squishGain.gain.setTargetAtTime(0.03 + t * 0.16, ctx.currentTime, 0.04);
    }
    playThwack(strands) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      const base = 185 + Math.log2(Math.max(1, strands)) * 22;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base, now); osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
      og.gain.setValueAtTime(0.32, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(og); og.connect(ctx.destination); osc.start(now); osc.stop(now + 0.14);

      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1150, now); bp.Q.value = 1.6;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.24, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination); src.start(now, Math.random() * 0.5, 0.09);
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
    playBoil() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(850, now); bp.Q.value = 0.8;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.001, now); hg.gain.linearRampToValueAtTime(0.11, now + 0.18); hg.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
      src.connect(bp); bp.connect(hg); hg.connect(ctx.destination); src.start(now, 0, 1.6);

      for (let i = 0; i < 10; i++) {
        const delay = 0.08 + i * 0.12 + Math.random() * 0.06;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = 'sine';
        const f = 340 + Math.random() * 440;
        osc.frequency.setValueAtTime(f, now + delay); osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + delay + 0.07);
        g.gain.setValueAtTime(0.001, now + delay); g.gain.linearRampToValueAtTime(0.08, now + delay + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.09);
        osc.connect(g); g.connect(ctx.destination); osc.start(now + delay); osc.stop(now + delay + 0.1);
      }
    }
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

      this.audio = new StretchAudio();
      this.step = 'sift';
      this.progress = 0; // 0..1 for sift, water, knead, oil, roll
      this.strands = 1;  // 1 -> 2 -> 4 -> 8 -> 16 -> 32
      this.batches = parseInt(localStorage.getItem('ss_batches') || '0', 10) || 0;
      this.stretch = 0;
      this.stretchVel = 0;
      this.dragging = false;
      this.dragStart = { x: 0, y: 0 };
      this.lastX = 0;
      this.kneadSquash = 0;
      this.slapFlash = 0;
      this.boilTimer = 0;
      this.flourDust = [];
      this.puffs = [];
      this.drops = [];
      this.steam = [];
      this.ripples = [];
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;
      this.sfxCd = 0;

      for (let i = 0; i < 60; i++) {
        this.flourDust.push({
          x: 34 + Math.random() * 452, y: 120 + Math.random() * 204,
          r: 1.5 + Math.random() * 6, a: 0.06 + Math.random() * 0.2
        });
      }

      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
    }

    _advanceStep(next) {
      this.step = next;
      this.progress = 0;
      this.dragging = false;
      this.audio.setSquish(0, false);
      this.audio.playStepChime();
      this._updateHUD();
    }

    _bindUI() {
      if (this.btnReset) this.btnReset.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame(); });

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
          this.dragging = true;
          this.dragStart = pt;
          this.lastX = pt.x;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}

          if (this.step === 'sift') {
            this.progress = Math.min(1, this.progress + 0.22);
            this.audio.playSift();
            this._spawnFlourPuff(260, 224, 10);
            if (this.progress >= 1) this._advanceStep('water');
          } else if (this.step === 'water') {
            this.progress = Math.min(1, this.progress + 0.24);
            this.audio.playPour();
            for (let i = 0; i < 6; i++) this.drops.push({ x: 245 + Math.random() * 30, y: 155, vy: 2.5 + Math.random() * 2, life: 1 });
            if (this.progress >= 1) this._advanceStep('knead');
          } else if (this.step === 'knead') {
            this.kneadSquash = 0.35;
            this.progress = Math.min(1, this.progress + 0.14);
            this.audio.playKnead();
            this._spawnFlourPuff(260, 232, 6);
            if (this.progress >= 1) this._advanceStep('oil');
          } else if (this.step === 'oil') {
            this.progress = Math.min(1, this.progress + 0.25);
            this.audio.playOilBrush();
            if (this.progress >= 1) this._advanceStep('roll');
          } else if (this.step === 'roll') {
            this.audio.playFlourPat();
          } else if (this.step === 'stretch') {
            this.audio.playFlourPat();
            this._spawnFlourPuff(260, 232, 6);
          } else if (this.step === 'boil' && this.boilTimer <= 0) {
            this._dropIntoPot();
          } else if (this.step === 'serve') {
            this.startGame();
          }
        });

        this.canvas.addEventListener('pointermove', (e) => {
          if (!this.dragging) return;
          const pt = toVirtual(e);
          const dx = Math.abs(pt.x - this.lastX);
          this.lastX = pt.x;

          if (this.step === 'sift' && dx > 3) {
            this.progress = Math.min(1, this.progress + dx * 0.0045);
            if (this.sfxCd <= 0) { this.audio.playSift(); this.sfxCd = 0.12; this._spawnFlourPuff(pt.x, 198, 4); }
            if (this.progress >= 1) this._advanceStep('water');
          } else if (this.step === 'water' && dx > 3) {
            this.progress = Math.min(1, this.progress + dx * 0.004);
            if (this.sfxCd <= 0) { this.audio.playPour(); this.sfxCd = 0.14; this.drops.push({ x: 252 + Math.random() * 16, y: 156, vy: 3, life: 1 }); }
            if (this.progress >= 1) this._advanceStep('knead');
          } else if (this.step === 'knead' && dx > 2) {
            this.progress = Math.min(1, this.progress + dx * 0.0045);
            this.kneadSquash = Math.min(0.42, dx * 0.025);
            if (this.sfxCd <= 0) { this.audio.playKnead(); this.sfxCd = 0.18; this._spawnFlourPuff(260, 232, 5); }
            if (this.progress >= 1) this._advanceStep('oil');
          } else if (this.step === 'oil' && dx > 2) {
            this.progress = Math.min(1, this.progress + dx * 0.006);
            if (this.sfxCd <= 0) { this.audio.playOilBrush(); this.sfxCd = 0.15; }
            if (this.progress >= 1) this._advanceStep('roll');
          } else if (this.step === 'roll') {
            const span = Math.abs(pt.x - this.dragStart.x);
            this.progress = Math.max(this.progress, Math.min(1, span / 180));
            this.stretch = this.progress;
            this.audio.setSquish(this.progress * 0.8, true);
            if (this.progress >= 1) {
              this.stretch = 0;
              this.strands = 1;
              this._advanceStep('stretch');
            }
          } else if (this.step === 'stretch') {
            const dist = Math.hypot(pt.x - 260, pt.y - 232);
            const delta = Math.abs(pt.x - this.dragStart.x) + Math.abs(pt.y - this.dragStart.y) * 0.45;
            const target = Math.max(0, Math.min(1, Math.max(dist - 24, delta * 0.8) / 185));
            this.stretch += (target - this.stretch) * 0.4;
            this.audio.setSquish(this.stretch, true);
          }
        });

        const release = () => {
          if (!this.dragging) return;
          this.dragging = false;
          this.audio.setSquish(0, false);
          if (this.step === 'stretch' && this.stretch >= 0.28) {
            this.strands = Math.min(32, this.strands * 2);
            this.slapFlash = 1.0;
            this.stretchVel = -0.18;
            this.audio.playThwack(this.strands);
            this._spawnFlourPuff(260, 234, 20 + Math.min(30, this.strands));
            if (this.strands >= 32) this.step = 'boil';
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

    _dropIntoPot() {
      this.boilTimer = 2.0;
      this.batches++;
      localStorage.setItem('ss_batches', String(this.batches));
      if (window.updateMenuStats) window.updateMenuStats();
      this.audio.playBoil();
      this.ripples.push({ r: 8, life: 1.0 });
      for (let i = 0; i < 16; i++) {
        this.steam.push({ x: 220 + Math.random() * 80, y: 66, vy: -0.6 - Math.random() * 0.7, r: 8 + Math.random() * 12, life: 1.0 });
      }
      this._updateHUD();
    }

    _spawnFlourPuff(cx, cy, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.1 + Math.random() * 3.8;
        this.puffs.push({
          x: cx + (Math.random() - 0.5) * 52, y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.45 - 0.85,
          r: 3.5 + Math.random() * 9, life: 1.0
        });
      }
    }

    startGame() {
      this.step = 'sift';
      this.progress = 0;
      this.strands = 1;
      this.stretch = 0;
      this.stretchVel = 0;
      this.boilTimer = 0;
      this.dragging = false;
      this.audio.setSquish(0, false);
      this._updateHUD();
    }

    _updateHUD() {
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
        if (this.kneadSquash > 0) this.kneadSquash = Math.max(0, this.kneadSquash - dt * 1.6);

        if (!this.dragging && this.step === 'stretch') {
          this.stretchVel += -this.stretch * 24 * dt;
          this.stretchVel *= Math.pow(0.08, dt);
          this.stretch = Math.max(0, this.stretch + this.stretchVel);
        }
        if (this.slapFlash > 0) this.slapFlash = Math.max(0, this.slapFlash - dt * 3.2);

        if (this.step === 'boil' && this.boilTimer > 0) {
          this.boilTimer -= dt;
          if (Math.random() < 0.28) this.steam.push({ x: 222 + Math.random() * 76, y: 66, vy: -0.7 - Math.random() * 0.5, r: 9 + Math.random() * 10, life: 1.0 });
          if (Math.random() < 0.16) this.ripples.push({ r: 6, life: 1.0 });
          if (this.boilTimer <= 0) {
            this.step = 'serve';
            this.audio.playStepChime();
          }
        }
        if (this.step === 'serve' && Math.random() < 0.16) {
          this.steam.push({ x: 228 + Math.random() * 64, y: 196, vy: -0.55 - Math.random() * 0.4, r: 8 + Math.random() * 8, life: 1.0 });
        }

        this.puffs = this.puffs.filter((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.92; p.r += dt * 16; p.life -= dt * 1.4; return p.life > 0; });
        this.drops = this.drops.filter((d) => { d.y += d.vy; d.vy += dt * 8; d.life -= dt * 2.2; return d.life > 0 && d.y < 245; });
        this.steam = this.steam.filter((s) => { s.y += s.vy; s.x += Math.sin(this.time * 3 + s.r) * 0.3; s.r += dt * 10; s.life -= dt * 0.65; return s.life > 0; });
        this.ripples = this.ripples.filter((r) => { r.r += dt * 38; r.life -= dt * 1.2; return r.life > 0; });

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
      ctx.fillStyle = '#3b281a';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#3b281a';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      // 1. Kitchen wall + simmering pot
      ctx.fillStyle = '#251e1a';
      ctx.fillRect(0, 0, VW, 118);

      ctx.fillStyle = '#1f2328';
      ctx.beginPath(); ctx.ellipse(260, 72, 62, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#383e47';
      ctx.fillRect(198, 72, 124, 34);
      ctx.fillStyle = '#d9b16a';
      ctx.beginPath(); ctx.ellipse(260, 72, 54, 16, 0, 0, Math.PI * 2); ctx.fill();
      this.ripples.forEach((rp) => {
        ctx.strokeStyle = `rgba(255,250,235,${rp.life * 0.65})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(260, 72, Math.min(50, rp.r), Math.min(14, rp.r * 0.28), 0, 0, Math.PI * 2); ctx.stroke();
      });

      // 2. Flour-dusted wooden board
      const wg = ctx.createLinearGradient(0, 108, 0, VH);
      wg.addColorStop(0, '#9c6e44'); wg.addColorStop(0.55, '#7c5330'); wg.addColorStop(1, '#58381d');
      ctx.fillStyle = wg; ctx.fillRect(0, 108, VW, VH - 108);
      ctx.strokeStyle = 'rgba(40,22,10,0.22)'; ctx.lineWidth = 1.5;
      for (let y = 126; y < VH; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(160, y + (y % 44 === 0 ? 4 : -3), 360, y - 3, VW, y + 2); ctx.stroke();
      }
      ctx.fillStyle = '#3f2612'; ctx.fillRect(0, VH - 14, VW, 14);
      this.flourDust.forEach((f) => {
        ctx.fillStyle = `rgba(250,245,235,${f.a})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      });

      const activeStep = live ? this.step : 'stretch';

      // 3. Stage-specific centerpiece
      if (activeStep === 'sift' || activeStep === 'water') {
        const mw = 48 + (activeStep === 'water' ? 68 : this.progress * 68);
        const mh = 22 + (activeStep === 'water' ? 36 : this.progress * 36);
        const mg = ctx.createRadialGradient(252, 232 - mh * 0.35, 8, 260, 240, mw);
        mg.addColorStop(0, '#fffdf9'); mg.addColorStop(1, '#dfd5c3');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.moveTo(260 - mw, 260); ctx.quadraticCurveTo(260, 250 - mh * 1.9, 260 + mw, 260); ctx.closePath(); ctx.fill();
        if (activeStep === 'water') {
          ctx.fillStyle = 'rgba(125,211,252,0.72)';
          ctx.beginPath(); ctx.ellipse(260, 238, 12 + this.progress * 26, 7 + this.progress * 9, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Water droplets
        this.drops.forEach((d) => {
          ctx.fillStyle = `rgba(186,230,253,${d.life})`;
          ctx.beginPath(); ctx.ellipse(d.x, d.y, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
        });
      } else if (activeStep === 'knead' || activeStep === 'oil') {
        const sq = this.kneadSquash;
        const rx = 68 * (1 + sq * 0.45), ry = 46 * (1 - sq * 0.35);
        ctx.fillStyle = 'rgba(28,16,8,0.28)';
        ctx.beginPath(); ctx.ellipse(260, 258, rx * 0.95, 16, 0, 0, Math.PI * 2); ctx.fill();
        const dg = ctx.createRadialGradient(246, 214, 8, 260, 228, rx);
        dg.addColorStop(0, '#fffaf0'); dg.addColorStop(0.7, '#eedcb6'); dg.addColorStop(1, '#cbb180');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.ellipse(260, 234, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        if (activeStep === 'oil') {
          // Glossy oil sheen
          ctx.fillStyle = `rgba(254,240,138,${0.18 + this.progress * 0.34})`;
          ctx.beginPath(); ctx.ellipse(244, 218, 36, 16, -0.25, 0, Math.PI * 2); ctx.fill();
        }
      } else if (activeStep === 'roll' || activeStep === 'stretch' || (activeStep === 'boil' && this.boilTimer <= 0)) {
        const showStrands = live ? (activeStep === 'roll' ? 1 : this.strands) : 16;
        const showStretch = live ? (activeStep === 'roll' ? this.progress : this.stretch) : 0.48;
        const halfW = 54 + showStretch * 165;
        const thick = Math.max(3.6, (28 / Math.pow(showStrands, 0.42)) * (1 - showStretch * 0.32));
        const sag = Math.sin(this.time * 2.2) * 3 + showStretch * 14;
        const cy = 236;

        ctx.fillStyle = 'rgba(28,16,8,0.28)';
        ctx.beginPath(); ctx.ellipse(260, cy + 28, halfW * 0.92, 16, 0, 0, Math.PI * 2); ctx.fill();

        if (live && this.dragging && showStretch > 0.1) {
          ctx.strokeStyle = `rgba(245,183,0,${showStretch * 0.6})`;
          ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(260 - halfW, cy - 26); ctx.lineTo(260 + halfW, cy - 26); ctx.stroke();
          ctx.setLineDash([]);
        }
        for (let i = 0; i < showStrands; i++) {
          const offset = showStrands === 1 ? 0 : ((i / (showStrands - 1)) - 0.5) * Math.min(62, showStrands * 2.4);
          const y0 = cy + offset;
          const sg = ctx.createLinearGradient(0, y0 - thick, 0, y0 + thick);
          sg.addColorStop(0, '#fffaf0'); sg.addColorStop(0.55, '#f1dfb8'); sg.addColorStop(1, '#d1b785');
          ctx.strokeStyle = sg; ctx.lineWidth = thick; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(260 - halfW, y0 - showStretch * 6);
          ctx.bezierCurveTo(260 - halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW, y0 - showStretch * 6);
          ctx.stroke();
        }
      } else if (activeStep === 'serve') {
        // Steaming finished ramen / noodle bowl!
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath(); ctx.ellipse(260, 272, 92, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d3138';
        ctx.beginPath(); ctx.arc(260, 214, 86, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d9a441';
        ctx.beginPath(); ctx.ellipse(260, 214, 78, 26, 0, 0, Math.PI * 2); ctx.fill();
        // Swirled noodles
        ctx.strokeStyle = '#fff5da'; ctx.lineWidth = 5;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.ellipse(252, 214, 52 - i * 9, 15 - i * 2.5, 0.08, 0, Math.PI * 2); ctx.stroke();
        }
        // Soft-boiled egg half & scallions
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(298, 206, 16, 11, 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(298, 206, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e';
        [[224, 202], [238, 198], [232, 212], [268, 224], [254, 220]].forEach(([x, y]) => {
          ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
        });
      }

      // 4. Steam & flour puffs
      this.steam.forEach((st) => {
        ctx.fillStyle = `rgba(255,255,255,${st.life * 0.22})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      });
      this.puffs.forEach((p) => {
        ctx.fillStyle = `rgba(255,250,240,${p.life * 0.65})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      if (this.slapFlash > 0) {
        ctx.strokeStyle = `rgba(255,248,230,${this.slapFlash * 0.65})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(260, 236, 90 + (1 - this.slapFlash) * 140, 26 + (1 - this.slapFlash) * 28, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // 5. Minimal progress bar & step chip
      if (live) {
        const stepIdx = Math.min(6, STEPS.indexOf(this.step));
        for (let i = 0; i < 7; i++) {
          ctx.fillStyle = i < stepIdx ? '#3B9B63' : (i === stepIdx ? '#F5B700' : 'rgba(255,255,255,0.2)');
          ctx.beginPath(); ctx.arc(188 + i * 24, 128, 5, 0, Math.PI * 2); ctx.fill();
        }
        const label = this.step === 'stretch'
          ? `STEP 6/7 · STRETCH & FOLD (${this.strands} → ${this.strands * 2})`
          : (this.step === 'boil' && this.boilTimer > 0 ? 'BOILING...' : STEP_LABELS[this.step]);
        ctx.fillStyle = 'rgba(17,19,21,0.72)';
        ctx.beginPath(); ctx.roundRect(104, 308, 312, 28, 4); ctx.fill();
        ctx.fillStyle = (this.step === 'boil' || this.step === 'serve') ? '#F5B700' : '#ECEEF0';
        ctx.font = '800 10.5px ui-monospace, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, 260, 322);
      }
    }
  }

  window.StretchSlapGame = StretchSlapGame;
})();
