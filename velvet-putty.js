/* ==========================================================================
   Velvet Putty — Realistic Soft-Body Putty Simulator with Customisation
   - Smooth 32-node radial spring-mass soft-body putty on a matte silicone mat
   - Real-time customisation: Color, Finish (Glossy/Metallic/Matte/Pearl),
     Mix-ins (Glitter/Foam Beads/Gold Leaf/Star Flakes), Firmness (Soft/Med/Firm)
   - Interactions: Poke (shaded dimples + rebound), Stretch & Pull elastic
     tentacles, Tap air bubbles for crisp popping ASMR!
   - Pure procedural HTML5 Canvas graphics + Web Audio API synthesis
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const N = 28; // radial soft-body nodes

  const COLORS = [
    { id: 'rose', name: 'ROSE', c1: '#fb7185', c2: '#be123c', hi: '#ffe4e6' },
    { id: 'mint', name: 'MINT', c1: '#34d399', c2: '#047857', hi: '#d1fae5' },
    { id: 'cobalt', name: 'COBALT', c1: '#60a5fa', c2: '#1d4ed8', hi: '#dbeafe' },
    { id: 'amber', name: 'AMBER', c1: '#fbbf24', c2: '#b45309', hi: '#fef3c7' },
    { id: 'plum', name: 'PLUM', c1: '#c084fc', c2: '#6b21a8', hi: '#f3e8ff' },
    { id: 'pearl', name: 'PEARL', c1: '#f1f5f9', c2: '#94a3b8', hi: '#ffffff' },
    { id: 'obsidian', name: 'OBSIDIAN', c1: '#475569', c2: '#0f172a', hi: '#94a3b8' }
  ];

  const FINISHES = ['glossy', 'metallic', 'matte', 'pearl'];
  const MIXINS = ['none', 'glitter', 'beads', 'gold', 'stars'];
  const FIRMNESS = { soft: { k: 22, d: 0.84 }, med: { k: 42, d: 0.86 }, firm: { k: 68, d: 0.88 } };

  class PuttyAudio {
    constructor() { this.noiseBuf = null; }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _noise(ctx) {
      if (!this.noiseBuf) {
        const len = Math.floor(ctx.sampleRate * 0.6);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
      return this.noiseBuf;
    }
    playSquish(strength = 0.7) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const base = 110 + Math.random() * 45;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.13);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14 * Math.min(1, strength), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.16);
    }
    playBubblePop() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const f = 420 + Math.random() * 380;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 2.4, now + 0.032);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.05);

      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.12, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      src.connect(hp); hp.connect(ng); ng.connect(ctx.destination);
      src.start(now, 0, 0.03);
    }
  }

  class VelvetPuttyGame {
    constructor() {
      this.screenEl = document.getElementById('screen-velvet-putty');
      this.canvas = document.getElementById('vp-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-velvet-putty-preview');

      this.selColor = document.getElementById('vp-color');
      this.selFinish = document.getElementById('vp-finish');
      this.selMixin = document.getElementById('vp-mixin');
      this.selFirm = document.getElementById('vp-firm');
      this.btnReset = document.getElementById('btn-vp-reset');

      this.audio = new PuttyAudio();
      this.colorIdx = 0;
      this.finish = 'glossy';
      this.mixin = 'glitter';
      this.firmness = 'med';

      // Soft-body nodes (radial ring around center)
      this.cx = 260; this.cy = 186; this.baseR = 96;
      this.nodes = [];
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * Math.PI * 2;
        this.nodes.push({ ang, r: this.baseR, v: 0 });
      }
      this.dimples = []; // { x, y, r, depth }
      this.bubbles = []; // { rx, ry, r }
      this.particles = [];
      this.specs = []; // mix-in sparkles/beads
      this._initMixins();
      this._seedBubbles();

      this.pointer = { down: false, x: 260, y: 186, grabIdx: -1 };
      this.pops = parseInt(localStorage.getItem('vp_pops') || '0', 10) || 0;
      this.rafId = null; this.lastFrame = 0; this.time = 0;

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _initMixins() {
      this.specs = [];
      for (let i = 0; i < 65; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * 0.84;
        this.specs.push({ a, d, s: 2 + Math.random() * 4.5, rot: Math.random() * Math.PI });
      }
    }

    _seedBubbles() {
      this.bubbles = [];
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 18 + Math.random() * 54;
        this.bubbles.push({ rx: Math.cos(a) * d, ry: Math.sin(a) * d, r: 6 + Math.random() * 7 });
      }
    }

    _bindUI() {
      if (this.selColor) this.selColor.addEventListener('change', () => {
        const idx = COLORS.findIndex((c) => c.id === this.selColor.value);
        if (idx >= 0) this.colorIdx = idx;
        this.renderMenuPreview();
      });
      if (this.selFinish) this.selFinish.addEventListener('change', () => { this.finish = this.selFinish.value; this.renderMenuPreview(); });
      if (this.selMixin) this.selMixin.addEventListener('change', () => { this.mixin = this.selMixin.value; this.renderMenuPreview(); });
      if (this.selFirm) this.selFirm.addEventListener('change', () => { this.firmness = this.selFirm.value; });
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
          this.pointer.down = true; this.pointer.x = pt.x; this.pointer.y = pt.y;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}

          // Check bubble pop first!
          for (let i = this.bubbles.length - 1; i >= 0; i--) {
            const b = this.bubbles[i];
            if (Math.hypot(pt.x - (this.cx + b.rx), pt.y - (this.cy + b.ry)) < b.r + 12) {
              this.bubbles.splice(i, 1);
              this.pops++; localStorage.setItem('vp_pops', String(this.pops));
              if (window.updateMenuStats) window.updateMenuStats();
              this.audio.playBubblePop();
              for (let k = 0; k < 6; k++) {
                this.particles.push({ x: this.cx + b.rx, y: this.cy + b.ry, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 1.0 });
              }
              if (this.bubbles.length < 3) setTimeout(() => { if (this.bubbles.length < 7) this._seedBubbles(); }, 1800);
              return;
            }
          }

          // Poke dimple or grab rim to stretch!
          const d = Math.hypot(pt.x - this.cx, pt.y - this.cy);
          if (d < this.baseR - 14) {
            this.dimples.push({ x: pt.x - this.cx, y: pt.y - this.cy, r: 16, depth: 1.0 });
            this.audio.playSquish(0.8);
            // Ripple outward
            this.nodes.forEach((n) => { n.v += 18; });
          } else if (d < this.baseR + 55) {
            let best = 0, bestD = 999;
            this.nodes.forEach((n, idx) => {
              const nx = this.cx + Math.cos(n.ang) * n.r, ny = this.cy + Math.sin(n.ang) * n.r;
              const nd = Math.hypot(pt.x - nx, pt.y - ny);
              if (nd < bestD) { bestD = nd; best = idx; }
            });
            this.pointer.grabIdx = best;
            this.audio.playSquish(0.55);
          }
        });
        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          this.pointer.x = pt.x; this.pointer.y = pt.y;
          if (!this.pointer.down) return;
          if (this.pointer.grabIdx >= 0) {
            const dist = Math.min(205, Math.hypot(pt.x - this.cx, pt.y - this.cy));
            const n = this.nodes[this.pointer.grabIdx];
            n.r += (dist - n.r) * 0.45;
            // Pull neighboring nodes smoothly
            for (let k = -3; k <= 3; k++) {
              if (k === 0) continue;
              const nb = this.nodes[(this.pointer.grabIdx + k + N) % N];
              const w = 1 - Math.abs(k) / 4;
              nb.r += (Math.max(this.baseR, dist * (0.65 + w * 0.25)) - nb.r) * 0.16;
            }
          }
        });
        const rel = () => {
          if (this.pointer.grabIdx >= 0) this.audio.playSquish(0.65);
          this.pointer.down = false; this.pointer.grabIdx = -1;
        };
        this.canvas.addEventListener('pointerup', rel);
        this.canvas.addEventListener('pointercancel', rel);
        this.canvas.addEventListener('pointerleave', rel);
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    startGame() {
      this.dimples = [];
      this.nodes.forEach((n) => { n.r = this.baseR; n.v = 0; });
      this._seedBubbles();
      this.audio.playSquish(0.9);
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
      this.pointer.down = false; this.pointer.grabIdx = -1;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;
        const fm = FIRMNESS[this.firmness] || FIRMNESS.med;

        // Soft-body spring ring physics
        for (let i = 0; i < N; i++) {
          if (this.pointer.down && this.pointer.grabIdx === i) continue;
          const n = this.nodes[i];
          const prev = this.nodes[(i - 1 + N) % N];
          const next = this.nodes[(i + 1) % N];
          const targetR = (this.baseR + (prev.r + next.r) * 0.5) * 0.5;
          const force = (targetR - n.r) * fm.k;
          n.v = (n.v + force * dt) * fm.d;
          n.r = Math.max(46, Math.min(210, n.r + n.v * dt));
        }

        // Slow rebound of finger poke dimples
        const rebound = this.firmness === 'soft' ? 0.25 : (this.firmness === 'firm' ? 0.85 : 0.45);
        this.dimples = this.dimples.filter((d) => { d.depth -= dt * rebound; return d.depth > 0.02; });
        this.particles = this.particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.life -= dt * 2.2; return p.life > 0; });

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
      ctx.fillStyle = '#1f2329';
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
      ctx.fillStyle = '#1f2329';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _traceBlob(ctx) {
      const pts = this.nodes.map((n) => ({ x: this.cx + Math.cos(n.ang) * n.r, y: this.cy + Math.sin(n.ang) * n.r }));
      ctx.beginPath();
      const firstMidX = (pts[N - 1].x + pts[0].x) / 2;
      const firstMidY = (pts[N - 1].y + pts[0].y) / 2;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < N; i++) {
        const cur = pts[i], next = pts[(i + 1) % N];
        ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) / 2, (cur.y + next.y) / 2);
      }
      ctx.closePath();
    }

    _drawScene(ctx, live) {
      const pal = COLORS[this.colorIdx] || COLORS[0];
      // Matte silicone work mat
      ctx.fillStyle = '#262b33'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(18, 18, VW - 36, VH - 36);

      // Soft contact shadow
      ctx.save();
      ctx.translate(0, 14);
      this._traceBlob(ctx);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fill();
      ctx.restore();

      // Main 3D shaded putty body
      ctx.save();
      this._traceBlob(ctx);
      const pg = ctx.createRadialGradient(this.cx - 34, this.cy - 42, 10, this.cx, this.cy, 128);
      if (this.finish === 'metallic') {
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.28, pal.hi);
        pg.addColorStop(0.58, pal.c1);
        pg.addColorStop(1, pal.c2);
      } else if (this.finish === 'matte') {
        pg.addColorStop(0, pal.c1);
        pg.addColorStop(1, pal.c2);
      } else {
        pg.addColorStop(0, pal.hi);
        pg.addColorStop(0.42, pal.c1);
        pg.addColorStop(1, pal.c2);
      }
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.clip();

      // Mix-ins inside the putty!
      if (this.mixin !== 'none') {
        this.specs.forEach((sp) => {
          const mx = this.cx + Math.cos(sp.a) * (sp.d * this.baseR);
          const my = this.cy + Math.sin(sp.a) * (sp.d * this.baseR);
          ctx.save(); ctx.translate(mx, my); ctx.rotate(sp.rot);
          if (this.mixin === 'glitter') {
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fillRect(-1.5, -1.5, 3, 3);
          } else if (this.mixin === 'beads') {
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.beginPath(); ctx.arc(0, 0, sp.s * 0.9, 0, Math.PI * 2); ctx.fill();
          } else if (this.mixin === 'gold') {
            ctx.fillStyle = 'rgba(250,204,21,0.8)';
            ctx.beginPath(); ctx.ellipse(0, 0, sp.s * 1.1, sp.s * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          } else if (this.mixin === 'stars') {
            ctx.fillStyle = 'rgba(254,240,138,0.85)';
            ctx.fillRect(-sp.s * 0.6, -1, sp.s * 1.2, 2);
            ctx.fillRect(-1, -sp.s * 0.6, 2, sp.s * 1.2);
          }
          ctx.restore();
        });
      }

      // Shaded finger poke dimples
      this.dimples.forEach((d) => {
        const dg = ctx.createRadialGradient(this.cx + d.x, this.cy + d.y, 1, this.cx + d.x, this.cy + d.y, d.r);
        dg.addColorStop(0, `rgba(0,0,0,${0.42 * d.depth})`);
        dg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(this.cx + d.x, this.cy + d.y, d.r, 0, Math.PI * 2); ctx.fill();
      });

      // Poppable air bubbles inside putty
      this.bubbles.forEach((b) => {
        const bx = this.cx + b.rx, by = this.cy + b.ry;
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bx, by, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2); ctx.fill();
      });

      // Glossy / pearl studio specular highlight
      if (this.finish === 'glossy' || this.finish === 'pearl' || this.finish === 'metallic') {
        ctx.fillStyle = this.finish === 'metallic' ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.32)';
        ctx.beginPath(); ctx.ellipse(this.cx - 32, this.cy - 44, 38, 16, -0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Pop sparkles
      this.particles.forEach((p) => {
        ctx.save(); ctx.globalAlpha = p.life; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });

      if (live) {
        ctx.fillStyle = 'rgba(17,19,21,0.58)';
        ctx.beginPath(); ctx.roundRect(18, VH - 42, 232, 24, 4); ctx.fill();
        ctx.fillStyle = '#ECEEF0';
        ctx.font = '700 10.5px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('POKE · STRETCH RIM · POP BUBBLES', 28, VH - 30);
      }
    }
  }

  window.VelvetPuttyGame = VelvetPuttyGame;
})();
