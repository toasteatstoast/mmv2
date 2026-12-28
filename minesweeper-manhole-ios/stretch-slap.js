/* ==========================================================================
   Stretch & Slap — Hand-Pulled Noodle ASMR (v16, Full 9-Step + Cabinet)
   1. SIFT FLOUR  — Shake/drag to build a soft snowy flour mound
   2. POUR WATER  — Tap/hold to pour warm water into the flour well
   3. MIX & KNEAD — Drag back & forth to knead into a smooth dough ball
   4. BRUSH OIL   — Swipe to coat with light oil & rest
   5. ROLL ROPE   — Drag outward to roll dough into a long silky rope
   6. STRETCH     — Pull & snap-fold: 1 -> 2 -> 4 -> 8 -> 16 -> 32 strands!
   7. BOIL        — Drop 32 strands into simmering pot
   8. SAUCE/BROTH — Pick Shoyu, Tonkotsu, Miso, Spicy Mala, or Sesame Oil
   9. TOPPINGS    — Tap toppings (Egg, Scallion, Nori, Naruto, Chashu, Corn,
                    Sesame, Chili) then Serve & auto-save to local Cabinet!
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const CABINET_KEY = 'ss_cabinet_v1';
  const STEPS = ['sift', 'water', 'knead', 'oil', 'roll', 'stretch', 'boil', 'sauce', 'toppings', 'serve'];

  const SAUCES = [
    { id: 'shoyu', name: 'SHOYU', color: '#8f4f20', hi: '#c97d3c' },
    { id: 'tonkotsu', name: 'TONKOTSU', color: '#e8d8b7', hi: '#fff6e3' },
    { id: 'miso', name: 'MISO', color: '#c48636', hi: '#e8b366' },
    { id: 'mala', name: 'MALA', color: '#b91c1c', hi: '#ef4444' },
    { id: 'sesame', name: 'SESAME', color: '#d4a359', hi: '#f2d08a' }
  ];

  const TOPPINGS = [
    { id: 'egg', name: 'EGG' },
    { id: 'scallion', name: 'SCALLION' },
    { id: 'nori', name: 'NORI' },
    { id: 'naruto', name: 'NARUTO' },
    { id: 'chashu', name: 'CHASHU' },
    { id: 'corn', name: 'CORN' },
    { id: 'sesame', name: 'SESAME' },
    { id: 'chili', name: 'CHILI' }
  ];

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
      this.squishGain = null; this.squishFilter = null; this.squishOsc = null; this.squishStarted = false;
    }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _noise(ctx) { if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 1.8); return this.noiseBuf; }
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
      osc.frequency.setValueAtTime(145 + Math.random() * 30, now); osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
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
      this.squishFilter.frequency.setTargetAtTime(260 + t * 520, ctx.currentTime, 0.04);
      this.squishOsc.frequency.setTargetAtTime(98 + t * 145, ctx.currentTime, 0.04);
      this.squishGain.gain.setTargetAtTime(0.03 + t * 0.16, ctx.currentTime, 0.04);
    }
    playThwack(strands) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185 + Math.log2(Math.max(1, strands)) * 22, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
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
        osc.type = 'sine'; const f = 340 + Math.random() * 440;
        osc.frequency.setValueAtTime(f, now + delay); osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + delay + 0.07);
        g.gain.setValueAtTime(0.001, now + delay); g.gain.linearRampToValueAtTime(0.08, now + delay + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.09);
        osc.connect(g); g.connect(ctx.destination); osc.start(now + delay); osc.stop(now + delay + 0.1);
      }
    }
  }

  function drawBowlGraphic(ctx, cx, cy, scale, sauceObj, topsList) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 58, 92, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d3138'; ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sauceObj.color; ctx.beginPath(); ctx.ellipse(0, 0, 78, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = sauceObj.hi; ctx.globalAlpha = 0.35; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-10, -4, 58, 16, 0, 0, Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
    // Swirled noodles
    ctx.strokeStyle = '#fff5da'; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(-4, 0, 52 - i * 9, 15 - i * 2.5, 0.08, 0, Math.PI * 2); ctx.stroke();
    }
    const has = (id) => topsList.includes(id);
    if (has('nori')) {
      ctx.fillStyle = '#1d2d1d'; ctx.fillRect(-66, -42, 22, 34); ctx.fillRect(-48, -46, 20, 32);
    }
    if (has('chashu')) {
      ctx.fillStyle = '#9a5b32'; ctx.beginPath(); ctx.ellipse(-30, -8, 18, 11, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9b59c'; ctx.beginPath(); ctx.ellipse(-30, -8, 10, 6, -0.2, 0, Math.PI * 2); ctx.fill();
    }
    if (has('egg')) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(38, -8, 16, 11, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(38, -8, 7.5, 0, Math.PI * 2); ctx.fill();
    }
    if (has('naruto')) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(10, 12, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(10, 12, 6, 0, Math.PI * 1.6); ctx.stroke();
    }
    if (has('corn')) {
      ctx.fillStyle = '#facc15';
      [[-8, -16], [4, -14], [-2, -8], [12, -18], [16, -10]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (has('scallion')) {
      ctx.fillStyle = '#22c55e';
      [[-24, 12], [-10, 16], [22, 10], [34, 4], [2, -2]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y, 3.8, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (has('sesame')) {
      ctx.fillStyle = '#fef3c7';
      [[-16, -2], [8, 4], [26, -2], [-4, 10], [18, 16], [-32, 4]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.ellipse(x, y, 2.2, 1.1, 0.5, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (has('chili')) {
      ctx.fillStyle = '#ef4444';
      [[-12, 4], [14, -4], [28, 12], [-34, -2], [4, -12]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      });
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

      this.stretch = 0; this.stretchVel = 0;
      this.dragging = false; this.dragStart = { x: 0, y: 0 }; this.lastX = 0;
      this.kneadSquash = 0; this.slapFlash = 0; this.boilTimer = 0;
      this.flourDust = []; this.puffs = []; this.drops = []; this.steam = []; this.ripples = [];
      this.rafId = null; this.lastFrame = 0; this.time = 0; this.sfxCd = 0;

      for (let i = 0; i < 60; i++) {
        this.flourDust.push({ x: 34 + Math.random() * 452, y: 120 + Math.random() * 204, r: 1.5 + Math.random() * 6, a: 0.06 + Math.random() * 0.2 });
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
        return Array.isArray(arr) ? arr : [];
      } catch (_) { return []; }
    }

    _saveToCabinet() {
      const s = SAUCES[this.sauceIdx];
      this.cabinet.unshift({
        id: Date.now(),
        batch: this.batches,
        sauce: s.id,
        strands: this.strands,
        toppings: this.toppings.slice(),
        at: new Date().toLocaleDateString()
      });
      if (this.cabinet.length > 36) this.cabinet.length = 36;
      try { localStorage.setItem(CABINET_KEY, JSON.stringify(this.cabinet)); } catch (_) {}
    }

    openCabinet() {
      if (!this.cabinetModal || !this.cabinetGrid) return;
      this.cabinetGrid.innerHTML = '';
      if (this.cabinet.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'cab-empty mono';
        empty.textContent = 'NO BOWLS SAVED YET — FINISH A BATCH TO STORE IT!';
        this.cabinetGrid.appendChild(empty);
      } else {
        this.cabinet.forEach((item) => {
          const card = document.createElement('div');
          card.className = 'cab-item';
          const c = document.createElement('canvas');
          c.width = 160; c.height = 110;
          const cx = c.getContext('2d');
          cx.fillStyle = '#181a1d'; cx.fillRect(0, 0, 160, 110);
          const sObj = SAUCES.find((x) => x.id === item.sauce) || SAUCES[0];
          drawBowlGraphic(cx, 80, 52, 0.66, sObj, item.toppings || []);
          const meta = document.createElement('div');
          meta.className = 'cab-meta mono';
          meta.textContent = `#${String(item.batch).padStart(2, '0')} · ${sObj.name} · ${item.toppings.length} TOP`;
          card.appendChild(c); card.appendChild(meta);
          this.cabinetGrid.appendChild(card);
        });
      }
      this.cabinetModal.classList.remove('hidden');
    }

    _advanceStep(next) {
      this.step = next;
      this.progress = 0;
      this.dragging = false;
      this.audio.setSquish(0, false);
      this.audio.playStepChime();
      this._updateHUD();
    }

    _handleCanvasTap(pt) {
      if (this.step === 'sauce') {
        // 5 sauce chips along bottom: y 286..322
        for (let i = 0; i < SAUCES.length; i++) {
          const bx = 38 + i * 90;
          if (pt.x >= bx && pt.x <= bx + 82 && pt.y >= 282 && pt.y <= 322) {
            this.sauceIdx = i;
            this.audio.playPour();
            return;
          }
        }
        // NEXT button top-right of board
        if (pt.x >= 384 && pt.x <= 496 && pt.y >= 134 && pt.y <= 168) {
          this._advanceStep('toppings');
          return;
        }
        // Clicking the bowl cycles sauce
        this.sauceIdx = (this.sauceIdx + 1) % SAUCES.length;
        this.audio.playPour();
      } else if (this.step === 'toppings') {
        // 2 rows of 4 topping buttons along bottom y 276..342
        for (let i = 0; i < TOPPINGS.length; i++) {
          const col = i % 4, row = Math.floor(i / 4);
          const bx = 34 + col * 114, by = 274 + row * 34;
          if (pt.x >= bx && pt.x <= bx + 106 && pt.y >= by && pt.y <= by + 28) {
            const tid = TOPPINGS[i].id;
            if (this.toppings.includes(tid)) this.toppings = this.toppings.filter((x) => x !== tid);
            else this.toppings.push(tid);
            this.audio.playToppingPlop();
            return;
          }
        }
        // SERVE & SAVE button top-right of board
        if (pt.x >= 372 && pt.x <= 498 && pt.y >= 134 && pt.y <= 168) {
          this.batches++;
          localStorage.setItem('ss_batches', String(this.batches));
          if (window.updateMenuStats) window.updateMenuStats();
          this._saveToCabinet();
          this.step = 'serve';
          this.audio.playStepChime();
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
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}

          if (this.step === 'sift') {
            this.progress = Math.min(1, this.progress + 0.22);
            this.audio.playSift(); this._spawnFlourPuff(260, 224, 10);
            if (this.progress >= 1) this._advanceStep('water');
          } else if (this.step === 'water') {
            this.progress = Math.min(1, this.progress + 0.24);
            this.audio.playPour();
            for (let i = 0; i < 6; i++) this.drops.push({ x: 245 + Math.random() * 30, y: 155, vy: 2.5 + Math.random() * 2, life: 1 });
            if (this.progress >= 1) this._advanceStep('knead');
          } else if (this.step === 'knead') {
            this.kneadSquash = 0.35; this.progress = Math.min(1, this.progress + 0.14);
            this.audio.playKnead(); this._spawnFlourPuff(260, 232, 6);
            if (this.progress >= 1) this._advanceStep('oil');
          } else if (this.step === 'oil') {
            this.progress = Math.min(1, this.progress + 0.25);
            this.audio.playOilBrush();
            if (this.progress >= 1) this._advanceStep('roll');
          } else if (this.step === 'roll') {
            this.audio.playFlourPat();
          } else if (this.step === 'stretch') {
            this.audio.playFlourPat(); this._spawnFlourPuff(260, 232, 6);
          } else if (this.step === 'boil' && this.boilTimer <= 0) {
            this._dropIntoPot();
          } else if (this.step === 'sauce' || this.step === 'toppings') {
            this._handleCanvasTap(pt);
          } else if (this.step === 'serve') {
            this.startGame();
          }
        });

        this.canvas.addEventListener('pointermove', (e) => {
          if (!this.dragging) return;
          const pt = toVirtual(e);
          const dx = Math.abs(pt.x - this.lastX); this.lastX = pt.x;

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
            this.progress = Math.max(this.progress, Math.min(1, Math.abs(pt.x - this.dragStart.x) / 180));
            this.stretch = this.progress; this.audio.setSquish(this.progress * 0.8, true);
            if (this.progress >= 1) { this.stretch = 0; this.strands = 1; this._advanceStep('stretch'); }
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
          this.dragging = false; this.audio.setSquish(0, false);
          if (this.step === 'stretch' && this.stretch >= 0.28) {
            this.strands = Math.min(32, this.strands * 2);
            this.slapFlash = 1.0; this.stretchVel = -0.18;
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
      this.boilTimer = 1.7;
      this.audio.playBoil();
      this.ripples.push({ r: 8, life: 1.0 });
      for (let i = 0; i < 16; i++) {
        this.steam.push({ x: 220 + Math.random() * 80, y: 66, vy: -0.6 - Math.random() * 0.7, r: 8 + Math.random() * 12, life: 1.0 });
      }
    }

    _spawnFlourPuff(cx, cy, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2, spd = 1.1 + Math.random() * 3.8;
        this.puffs.push({ x: cx + (Math.random() - 0.5) * 52, y: cy + (Math.random() - 0.5) * 14, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.45 - 0.85, r: 3.5 + Math.random() * 9, life: 1.0 });
      }
    }

    startGame() {
      this.step = 'sift'; this.progress = 0; this.strands = 1;
      this.toppings = []; this.stretch = 0; this.stretchVel = 0;
      this.boilTimer = 0; this.dragging = false;
      this.audio.setSquish(0, false); this._updateHUD();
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
      this.dragging = false; this.audio.setSquish(0, false);
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;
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
          if (this.boilTimer <= 0) this._advanceStep('sauce');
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
      ctx.fillStyle = '#3b281a'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#3b281a'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      ctx.fillStyle = '#251e1a'; ctx.fillRect(0, 0, VW, 118);
      ctx.fillStyle = '#1f2328'; ctx.beginPath(); ctx.ellipse(260, 72, 62, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#383e47'; ctx.fillRect(198, 72, 124, 34);
      ctx.fillStyle = '#d9b16a'; ctx.beginPath(); ctx.ellipse(260, 72, 54, 16, 0, 0, Math.PI * 2); ctx.fill();
      this.ripples.forEach((rp) => {
        ctx.strokeStyle = `rgba(255,250,235,${rp.life * 0.65})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(260, 72, Math.min(50, rp.r), Math.min(14, rp.r * 0.28), 0, 0, Math.PI * 2); ctx.stroke();
      });

      const wg = ctx.createLinearGradient(0, 108, 0, VH);
      wg.addColorStop(0, '#9c6e44'); wg.addColorStop(0.55, '#7c5330'); wg.addColorStop(1, '#58381d');
      ctx.fillStyle = wg; ctx.fillRect(0, 108, VW, VH - 108);
      ctx.strokeStyle = 'rgba(40,22,10,0.22)'; ctx.lineWidth = 1.5;
      for (let y = 126; y < VH; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(160, y + (y % 44 === 0 ? 4 : -3), 360, y - 3, VW, y + 2); ctx.stroke();
      }
      ctx.fillStyle = '#3f2612'; ctx.fillRect(0, VH - 14, VW, 14);
      this.flourDust.forEach((f) => {
        ctx.fillStyle = `rgba(250,245,235,${f.a})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      });

      const activeStep = live ? this.step : 'serve';
      const sauceObj = SAUCES[this.sauceIdx] || SAUCES[0];

      if (activeStep === 'sift' || activeStep === 'water') {
        const mw = 48 + (activeStep === 'water' ? 68 : this.progress * 68);
        const mh = 22 + (activeStep === 'water' ? 36 : this.progress * 36);
        const mg = ctx.createRadialGradient(252, 232 - mh * 0.35, 8, 260, 240, mw);
        mg.addColorStop(0, '#fffdf9'); mg.addColorStop(1, '#dfd5c3');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(260 - mw, 260); ctx.quadraticCurveTo(260, 250 - mh * 1.9, 260 + mw, 260); ctx.closePath(); ctx.fill();
        if (activeStep === 'water') {
          ctx.fillStyle = 'rgba(125,211,252,0.72)';
          ctx.beginPath(); ctx.ellipse(260, 238, 12 + this.progress * 26, 7 + this.progress * 9, 0, 0, Math.PI * 2); ctx.fill();
        }
        this.drops.forEach((d) => { ctx.fillStyle = `rgba(186,230,253,${d.life})`; ctx.beginPath(); ctx.ellipse(d.x, d.y, 4, 7, 0, 0, Math.PI * 2); ctx.fill(); });
      } else if (activeStep === 'knead' || activeStep === 'oil') {
        const sq = this.kneadSquash, rx = 68 * (1 + sq * 0.45), ry = 46 * (1 - sq * 0.35);
        ctx.fillStyle = 'rgba(28,16,8,0.28)'; ctx.beginPath(); ctx.ellipse(260, 258, rx * 0.95, 16, 0, 0, Math.PI * 2); ctx.fill();
        const dg = ctx.createRadialGradient(246, 214, 8, 260, 228, rx);
        dg.addColorStop(0, '#fffaf0'); dg.addColorStop(0.7, '#eedcb6'); dg.addColorStop(1, '#cbb180');
        ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(260, 234, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        if (activeStep === 'oil') {
          ctx.fillStyle = `rgba(254,240,138,${0.18 + this.progress * 0.34})`;
          ctx.beginPath(); ctx.ellipse(244, 218, 36, 16, -0.25, 0, Math.PI * 2); ctx.fill();
        }
      } else if (activeStep === 'roll' || activeStep === 'stretch' || (activeStep === 'boil' && this.boilTimer <= 0)) {
        const showStrands = activeStep === 'roll' ? 1 : this.strands;
        const showStretch = activeStep === 'roll' ? this.progress : this.stretch;
        const halfW = 54 + showStretch * 165;
        const thick = Math.max(3.6, (28 / Math.pow(showStrands, 0.42)) * (1 - showStretch * 0.32));
        const sag = Math.sin(this.time * 2.2) * 3 + showStretch * 14, cy = 236;
        ctx.fillStyle = 'rgba(28,16,8,0.28)'; ctx.beginPath(); ctx.ellipse(260, cy + 28, halfW * 0.92, 16, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < showStrands; i++) {
          const offset = showStrands === 1 ? 0 : ((i / (showStrands - 1)) - 0.5) * Math.min(62, showStrands * 2.4);
          const y0 = cy + offset;
          const sg = ctx.createLinearGradient(0, y0 - thick, 0, y0 + thick);
          sg.addColorStop(0, '#fffaf0'); sg.addColorStop(0.55, '#f1dfb8'); sg.addColorStop(1, '#d1b785');
          ctx.strokeStyle = sg; ctx.lineWidth = thick; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(260 - halfW, y0 - showStretch * 6);
          ctx.bezierCurveTo(260 - halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW * 0.45, y0 + sag + offset * 0.12, 260 + halfW, y0 - showStretch * 6);
          ctx.stroke();
        }
      } else if (activeStep === 'sauce' || activeStep === 'toppings' || activeStep === 'serve') {
        const previewTops = live ? this.toppings : ['egg', 'scallion', 'nori', 'naruto'];
        drawBowlGraphic(ctx, 260, live && activeStep !== 'serve' ? 198 : 214, live && activeStep !== 'serve' ? 0.92 : 1.0, sauceObj, previewTops);

        if (live && activeStep === 'sauce') {
          // 5 clickable sauce buttons
          SAUCES.forEach((s, i) => {
            const bx = 38 + i * 90;
            ctx.fillStyle = i === this.sauceIdx ? '#F5B700' : '#23262B';
            ctx.beginPath(); ctx.roundRect(bx, 286, 82, 34, 4); ctx.fill();
            ctx.strokeStyle = i === this.sauceIdx ? '#c49200' : '#464d58'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(bx + 14, 303, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = i === this.sauceIdx ? '#111315' : '#ECEEF0';
            ctx.font = '800 9.5px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(s.name, bx + 24, 303);
          });
          // NEXT button
          ctx.fillStyle = '#F5B700'; ctx.beginPath(); ctx.roundRect(384, 134, 112, 34, 4); ctx.fill();
          ctx.fillStyle = '#111315'; ctx.font = '900 11px ui-monospace, monospace'; ctx.textAlign = 'center';
          ctx.fillText('TOPPINGS →', 440, 151);
        }

        if (live && activeStep === 'toppings') {
          TOPPINGS.forEach((t, i) => {
            const col = i % 4, row = Math.floor(i / 4);
            const bx = 34 + col * 114, by = 274 + row * 34;
            const on = this.toppings.includes(t.id);
            ctx.fillStyle = on ? '#F5B700' : '#23262B';
            ctx.beginPath(); ctx.roundRect(bx, by, 106, 28, 4); ctx.fill();
            ctx.strokeStyle = on ? '#c49200' : '#464d58'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.fillStyle = on ? '#111315' : '#ECEEF0';
            ctx.font = '800 10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(t.name, bx + 53, by + 14);
          });
          // SAVE & SERVE button
          ctx.fillStyle = '#3B9B63'; ctx.beginPath(); ctx.roundRect(372, 134, 126, 34, 4); ctx.fill();
          ctx.fillStyle = '#111315'; ctx.font = '900 11px ui-monospace, monospace'; ctx.textAlign = 'center';
          ctx.fillText('SAVE & SERVE', 435, 151);
        }
      }

      this.steam.forEach((st) => {
        ctx.fillStyle = `rgba(255,255,255,${st.life * 0.22})`; ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      });
      this.puffs.forEach((p) => {
        ctx.fillStyle = `rgba(255,250,240,${p.life * 0.65})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      if (this.slapFlash > 0) {
        ctx.strokeStyle = `rgba(255,248,230,${this.slapFlash * 0.65})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(260, 236, 90 + (1 - this.slapFlash) * 140, 26 + (1 - this.slapFlash) * 28, 0, 0, Math.PI * 2); ctx.stroke();
      }

      if (live) {
        const stepIdx = Math.min(8, STEPS.indexOf(this.step));
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i < stepIdx ? '#3B9B63' : (i === stepIdx ? '#F5B700' : 'rgba(255,255,255,0.2)');
          ctx.beginPath(); ctx.arc(164 + i * 24, 124, 4.5, 0, Math.PI * 2); ctx.fill();
        }
        if (this.step !== 'sauce' && this.step !== 'toppings') {
          const msgs = {
            sift: 'STEP 1/9 · SIFT FLOUR (TAP / DRAG)',
            water: 'STEP 2/9 · POUR WATER (TAP / HOLD)',
            knead: 'STEP 3/9 · KNEAD DOUGH (DRAG)',
            oil: 'STEP 4/9 · BRUSH OIL & REST (SWIPE)',
            roll: 'STEP 5/9 · ROLL INTO ROPE (DRAG OUT)',
            stretch: `STEP 6/9 · STRETCH & FOLD (${this.strands} → ${this.strands * 2})`,
            boil: this.boilTimer > 0 ? 'BOILING...' : 'STEP 7/9 · 32 STRANDS — TAP TO BOIL',
            serve: 'SAVED TO CABINET — TAP FOR NEXT'
          };
          ctx.fillStyle = 'rgba(17,19,21,0.72)'; ctx.beginPath(); ctx.roundRect(102, 308, 316, 28, 4); ctx.fill();
          ctx.fillStyle = (this.step === 'boil' || this.step === 'serve') ? '#F5B700' : '#ECEEF0';
          ctx.font = '800 10.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(msgs[this.step] || '', 260, 322);
        }
      }
    }
  }

  window.StretchSlapGame = StretchSlapGame;
})();
