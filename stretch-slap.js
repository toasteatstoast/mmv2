/* ==========================================================================
   Stretch & Slap — Hand-Pulled Noodle ASMR (Self-Contained Module)
   - Flour-dusted wooden board with smooth Bézier dough ball
   - Drag outward to stretch (tension line subtly reacts to distance)
   - Release to snap-fold in half: 1 -> 2 -> 4 -> 8 -> 16 silky strands!
   - At 16 strands, tap/click to drop noodles into the simmering pot
   - Pure procedural HTML5 Canvas graphics + Web Audio API synthesis
   - Respects window.SoundFX.muted & window.SoundFX.unlock()
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;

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
    playFlourPat() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(580, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(lp); lp.connect(g); g.connect(ctx.destination);
      src.start(now, 0, 0.12);
    }
    _ensureSquish(ctx) {
      if (this.squishStarted) return;
      this.squishStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(340, now); bp.Q.value = 3.2;
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(115, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      const og = ctx.createGain(); og.gain.value = 0.25;

      src.connect(bp); bp.connect(g);
      osc.connect(og); og.connect(g);
      g.connect(ctx.destination);
      src.start(now); osc.start(now);
      this.squishFilter = bp;
      this.squishOsc = osc;
      this.squishGain = g;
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
      if (!active) {
        this.squishGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        return;
      }
      const t = Math.max(0, Math.min(1, tension));
      this.squishFilter.frequency.setTargetAtTime(260 + t * 520, ctx.currentTime, 0.04);
      this.squishOsc.frequency.setTargetAtTime(98 + t * 145, ctx.currentTime, 0.04);
      this.squishGain.gain.setTargetAtTime(0.03 + t * 0.16, ctx.currentTime, 0.04);
    }
    playThwack(strands) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      // 1. Woody knock membrane drop
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      const base = 185 + Math.log2(Math.max(1, strands)) * 22;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
      og.gain.setValueAtTime(0.32, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(og); og.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.14);

      // 2. Crisp wood board slap burst
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(1150, now); bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination);
      src.start(now, Math.random() * 0.5, 0.09);
    }
    playBoil() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      // Warm gentle simmer hiss
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(850, now); bp.Q.value = 0.8;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.11, now + 0.18);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
      src.connect(bp); bp.connect(hg); hg.connect(ctx.destination);
      src.start(now, 0, 1.6);

      // Soft cozy bubbling pops
      for (let i = 0; i < 9; i++) {
        const delay = 0.08 + i * 0.13 + Math.random() * 0.06;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = 340 + Math.random() * 440;
        osc.frequency.setValueAtTime(f, now + delay);
        osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + delay + 0.07);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(0.08, now + delay + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.09);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + delay); osc.stop(now + delay + 0.1);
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
      this.strands = 1; // 1 -> 2 -> 4 -> 8 -> 16
      this.batches = parseInt(localStorage.getItem('ss_batches') || '0', 10) || 0;
      this.stretch = 0; // 0..1 visual stretch
      this.stretchVel = 0;
      this.dragging = false;
      this.dragStart = { x: 0, y: 0 };
      this.dragSpan = 0;
      this.slapFlash = 0;
      this.phase = 'board'; // 'board' | 'boiling' | 'resetting'
      this.phaseTimer = 0;
      this.flourDust = [];
      this.puffs = [];
      this.steam = [];
      this.ripples = [];
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;

      // Persistent flour dust speckles on the wooden board
      for (let i = 0; i < 65; i++) {
        this.flourDust.push({
          x: 34 + Math.random() * 452,
          y: 120 + Math.random() * 204,
          r: 1.5 + Math.random() * 6,
          a: 0.08 + Math.random() * 0.24
        });
      }

      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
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
          if (this.phase === 'boiling' || this.phase === 'resetting') return;
          if (this.strands >= 16) {
            this._dropIntoPot();
            return;
          }
          const pt = toVirtual(e);
          this.dragging = true;
          this.dragStart = pt;
          this.dragSpan = 0;
          this.audio.playFlourPat();
          this._spawnFlourPuff(260, 232, 6);
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        });
        this.canvas.addEventListener('pointermove', (e) => {
          if (!this.dragging) return;
          const pt = toVirtual(e);
          const dist = Math.hypot(pt.x - 260, pt.y - 232);
          const delta = Math.abs(pt.x - this.dragStart.x) + Math.abs(pt.y - this.dragStart.y) * 0.45;
          this.dragSpan = Math.max(dist - 24, delta * 0.8);
          const target = Math.max(0, Math.min(1, this.dragSpan / 185));
          this.stretch += (target - this.stretch) * 0.4;
          this.audio.setSquish(this.stretch, true);
        });
        const release = () => {
          if (!this.dragging) return;
          this.dragging = false;
          this.audio.setSquish(0, false);
          if (this.stretch >= 0.28) {
            this.strands = Math.min(16, this.strands * 2);
            this.slapFlash = 1.0;
            this.stretchVel = -0.18;
            this.audio.playThwack(this.strands);
            this._spawnFlourPuff(260, 234, 22 + this.strands * 1.4);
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
      this.phase = 'boiling';
      this.phaseTimer = 0;
      this.batches++;
      localStorage.setItem('ss_batches', String(this.batches));
      if (window.updateMenuStats) window.updateMenuStats();
      this.audio.playBoil();
      this.ripples.push({ r: 8, life: 1.0 });
      for (let i = 0; i < 14; i++) {
        this.steam.push({
          x: 224 + Math.random() * 72,
          y: 66,
          vy: -0.6 - Math.random() * 0.7,
          r: 8 + Math.random() * 12,
          life: 1.0
        });
      }
      this._updateHUD();
    }

    _spawnFlourPuff(cx, cy, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 4.2;
        this.puffs.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.45 - 0.9,
          r: 4 + Math.random() * 10,
          life: 1.0
        });
      }
    }

    startGame() {
      this.strands = 1;
      this.stretch = 0;
      this.stretchVel = 0;
      this.phase = 'board';
      this.phaseTimer = 0;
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

        // Elastic snap-back when released
        if (!this.dragging) {
          this.stretchVel += -this.stretch * 24 * dt;
          this.stretchVel *= Math.pow(0.08, dt);
          this.stretch = Math.max(0, this.stretch + this.stretchVel);
        }
        if (this.slapFlash > 0) this.slapFlash = Math.max(0, this.slapFlash - dt * 3.2);

        if (this.phase === 'boiling') {
          this.phaseTimer += dt;
          if (Math.random() < 0.25) {
            this.steam.push({ x: 222 + Math.random() * 76, y: 66, vy: -0.7 - Math.random() * 0.5, r: 9 + Math.random() * 10, life: 1.0 });
          }
          if (Math.random() < 0.14) this.ripples.push({ r: 6, life: 1.0 });
          if (this.phaseTimer >= 1.9) {
            this.phase = 'board';
            this.strands = 1;
            this.stretch = 0;
            this._spawnFlourPuff(260, 234, 10);
            this._updateHUD();
          }
        }

        // Particles
        this.puffs = this.puffs.filter((p) => {
          p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.92; p.r += dt * 16; p.life -= dt * 1.4; return p.life > 0;
        });
        this.steam = this.steam.filter((s) => {
          s.y += s.vy; s.x += Math.sin(this.time * 3 + s.r) * 0.3; s.r += dt * 10; s.life -= dt * 0.7; return s.life > 0;
        });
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
      // 1. Warm cozy kitchen backdrop above the board
      ctx.fillStyle = '#251e1a';
      ctx.fillRect(0, 0, VW, 118);

      // 2. Simmering pot (top center)
      ctx.save();
      ctx.fillStyle = '#1f2328';
      ctx.beginPath(); ctx.ellipse(260, 72, 62, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#383e47';
      ctx.fillRect(198, 72, 124, 34);
      ctx.fillStyle = '#d9b16a';
      ctx.beginPath(); ctx.ellipse(260, 72, 54, 16, 0, 0, Math.PI * 2); ctx.fill();
      // Broth ripples
      this.ripples.forEach((rp) => {
        ctx.strokeStyle = `rgba(255,250,235,${rp.life * 0.65})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(260, 72, Math.min(50, rp.r), Math.min(14, rp.r * 0.28), 0, 0, Math.PI * 2); ctx.stroke();
      });
      // Steam curls
      this.steam.forEach((st) => {
        ctx.fillStyle = `rgba(255,255,255,${st.life * 0.22})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();

      // 3. Flour-dusted wooden workbench
      const wg = ctx.createLinearGradient(0, 108, 0, VH);
      wg.addColorStop(0, '#9c6e44');
      wg.addColorStop(0.55, '#7c5330');
      wg.addColorStop(1, '#58381d');
      ctx.fillStyle = wg;
      ctx.fillRect(0, 108, VW, VH - 108);

      // Subtle wood grain planks
      ctx.strokeStyle = 'rgba(40,22,10,0.22)';
      ctx.lineWidth = 1.5;
      for (let y = 126; y < VH; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y);
        ctx.bezierCurveTo(160, y + (y % 44 === 0 ? 4 : -3), 360, y - 3, VW, y + 2);
        ctx.stroke();
      }
      // Board front bevel lip
      ctx.fillStyle = '#3f2612';
      ctx.fillRect(0, VH - 14, VW, 14);

      // Flour dusting patches
      this.flourDust.forEach((f) => {
        ctx.fillStyle = `rgba(250,245,235,${f.a})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      });

      // 4. Dough / Silky Noodle Strands (responsive Bézier curves!)
      const showStrands = live ? this.strands : 8;
      const showStretch = live ? this.stretch : 0.45;
      if (this.phase !== 'boiling') {
        const halfW = 54 + showStretch * 165;
        const thick = Math.max(4.2, (28 / Math.pow(showStrands, 0.45)) * (1 - showStretch * 0.34));
        const sag = Math.sin(this.time * 2.2) * 3 + showStretch * 14;
        const cy = 236;

        // Contact shadow
        ctx.fillStyle = 'rgba(28,16,8,0.28)';
        ctx.beginPath(); ctx.ellipse(260, cy + 28, halfW * 0.92, 16, 0, 0, Math.PI * 2); ctx.fill();

        // Tension shimmer line while dragging
        if (live && this.dragging && showStretch > 0.1) {
          ctx.strokeStyle = `rgba(245,183,0,${showStretch * 0.6})`;
          ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(260 - halfW, cy - 26); ctx.lineTo(260 + halfW, cy - 26); ctx.stroke();
          ctx.setLineDash([]);
        }

        // Draw each silky strand
        for (let i = 0; i < showStrands; i++) {
          const offset = showStrands === 1 ? 0 : ((i / (showStrands - 1)) - 0.5) * Math.min(54, showStrands * 4.2);
          const y0 = cy + offset;
          const sg = ctx.createLinearGradient(0, y0 - thick, 0, y0 + thick);
          sg.addColorStop(0, '#fffaf0');
          sg.addColorStop(0.55, '#f1dfb8');
          sg.addColorStop(1, '#d1b785');
          ctx.strokeStyle = sg;
          ctx.lineWidth = thick;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(260 - halfW, y0 - showStretch * 6);
          ctx.bezierCurveTo(
            260 - halfW * 0.45, y0 + sag + offset * 0.15,
            260 + halfW * 0.45, y0 + sag + offset * 0.15,
            260 + halfW, y0 - showStretch * 6
          );
          ctx.stroke();
        }
      }

      // 5. Flour puff particles on fold
      this.puffs.forEach((p) => {
        ctx.fillStyle = `rgba(255,250,240,${p.life * 0.65})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });

      // 6. Slap impact ring
      if (this.slapFlash > 0) {
        ctx.strokeStyle = `rgba(255,248,230,${this.slapFlash * 0.65})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(260, 236, 90 + (1 - this.slapFlash) * 140, 26 + (1 - this.slapFlash) * 28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 7. Minimal prompt chip
      if (live) {
        const msg = this.phase === 'boiling'
          ? 'BOILING...'
          : (this.strands >= 16 ? '16 STRANDS — TAP TO BOIL' : `DRAG OUT & RELEASE (${this.strands} → ${this.strands * 2})`);
        ctx.fillStyle = 'rgba(17,19,21,0.68)';
        ctx.beginPath(); ctx.roundRect(148, 308, 224, 28, 4); ctx.fill();
        ctx.fillStyle = this.strands >= 16 ? '#F5B700' : '#ECEEF0';
        ctx.font = '800 11px ui-monospace, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(msg, 260, 322);
      }
    }
  }

  window.StretchSlapGame = StretchSlapGame;
})();
