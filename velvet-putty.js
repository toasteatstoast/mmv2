/* ==========================================================================
   Velvet Putty — 2D Verlet Soft-Body Physics Simulator (v17)
   - True incompressible soft-body mesh (center + 28-node perimeter ring)
     with structural springs, cross-brace springs, and live signed-area
     pressure preservation so squeezing one side bulges the other!
   - Gravity (toggleable on/off by clicking the GRAV chip), floor/wall bounce,
     friction, momentum, grab/fling/slam/stretch, and radial poke impulses.
   - Real-time customisation preserved: Color, Finish, Mix-ins (deform with
     the putty!), and Firmness (Soft gooey -> Medium putty -> Firm rubber).
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;
  const N = 28;
  const WALL_L = 18, WALL_R = VW - 18, WALL_T = 18, FLOOR_Y = VH - 22;

  const COLORS = [
    { id: 'rose', name: 'ROSE', c1: '#fb7185', c2: '#be123c', hi: '#ffe4e6' },
    { id: 'mint', name: 'MINT', c1: '#34d399', c2: '#047857', hi: '#d1fae5' },
    { id: 'cobalt', name: 'COBALT', c1: '#60a5fa', c2: '#1d4ed8', hi: '#dbeafe' },
    { id: 'amber', name: 'AMBER', c1: '#fbbf24', c2: '#b45309', hi: '#fef3c7' },
    { id: 'plum', name: 'PLUM', c1: '#c084fc', c2: '#6b21a8', hi: '#f3e8ff' },
    { id: 'pearl', name: 'PEARL', c1: '#f1f5f9', c2: '#94a3b8', hi: '#ffffff' },
    { id: 'obsidian', name: 'OBSIDIAN', c1: '#475569', c2: '#0f172a', hi: '#94a3b8' }
  ];

  // kEdge: rim stiffness, kSpoke: radial firmness, kPress: incompressibility, damp: energy retention, bounce: wall restitution
  const FIRMNESS = {
    soft: { kEdge: 0.52, kSpoke: 0.08, kPress: 0.0022, damp: 0.968, bounce: 0.25, fric: 0.84, grav: 560 },
    med:  { kEdge: 0.78, kSpoke: 0.16, kPress: 0.0038, damp: 0.980, bounce: 0.52, fric: 0.88, grav: 640 },
    firm: { kEdge: 0.94, kSpoke: 0.34, kPress: 0.0062, damp: 0.988, bounce: 0.78, fric: 0.92, grav: 700 }
  };

  class PuttyAudio {
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    playImpact(speed) {
      const ctx = this._ctx(); if (!ctx) return;
      const power = Math.max(0.05, Math.min(1, speed / 420));
      if (power < 0.12) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine';
      const f0 = 90 + power * 75;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2 * power, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.14);
    }
    playGrab() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now); osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
      g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + 0.07);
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
      this.gravityOn = true;

      this.baseR = 68;
      this.restEdge = 2 * this.baseR * Math.sin(Math.PI / N);
      this.restArea = Math.PI * this.baseR * this.baseR;
      this.nodes = [];
      this.center = { x: 260, y: 150, px: 260, py: 150 };
      this.specs = [];
      this.lastSpeed = 0;
      this.areaPct = 100;
      this.slams = parseInt(localStorage.getItem('vp_pops') || '0', 10) || 0;
      this.impactCd = 0;
      this.sparks = [];

      this.pointer = { down: false, x: 260, y: 150, px: 260, py: 150, grabIdx: -1, grabWhole: false };
      this.rafId = null; this.lastFrame = 0; this.time = 0;

      this._initBody(260, 148);
      this._initMixins();
      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _initBody(cx, cy) {
      this.center = { x: cx, y: cy, px: cx, py: cy };
      this.nodes = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const x = cx + Math.cos(a) * this.baseR;
        const y = cy + Math.sin(a) * this.baseR;
        this.nodes.push({ x, y, px: x, py: y });
      }
      this.sparks = [];
    }

    _initMixins() {
      this.specs = [];
      for (let i = 0; i < 55; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * 0.82;
        const idx = Math.floor((a / (Math.PI * 2)) * N) % N;
        this.specs.push({ idx, d, s: 2 + Math.random() * 4.2, rot: Math.random() * Math.PI });
      }
    }

    _computeArea() {
      let a = 0;
      for (let i = 0; i < N; i++) {
        const p1 = this.nodes[i], p2 = this.nodes[(i + 1) % N];
        a += p1.x * p2.y - p2.x * p1.y;
      }
      return Math.abs(a) * 0.5;
    }

    _computeCentroid() {
      let sx = 0, sy = 0;
      for (let i = 0; i < N; i++) { sx += this.nodes[i].x; sy += this.nodes[i].y; }
      return { x: sx / N, y: sy / N };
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

          // Toggle gravity by clicking the GRAV chip top-right!
          if (pt.x >= VW - 104 && pt.x <= VW - 22 && pt.y >= 24 && pt.y <= 52) {
            this.gravityOn = !this.gravityOn;
            this.audio.playGrab();
            return;
          }

          this.pointer.down = true;
          this.pointer.x = this.pointer.px = pt.x;
          this.pointer.y = this.pointer.py = pt.y;
          this.pointer.grabIdx = -1;
          this.pointer.grabWhole = false;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}

          // Find closest rim node
          let best = 0, bestD = 9999;
          for (let i = 0; i < N; i++) {
            const d = Math.hypot(pt.x - this.nodes[i].x, pt.y - this.nodes[i].y);
            if (d < bestD) { bestD = d; best = i; }
          }
          const c = this._computeCentroid();
          const distCenter = Math.hypot(pt.x - c.x, pt.y - c.y);

          if (bestD < 34) {
            // Grab edge to stretch / pull!
            this.pointer.grabIdx = best;
            this.audio.playGrab();
          } else if (distCenter < this.baseR * 1.15) {
            // Grab whole putty to fling / slam!
            this.pointer.grabWhole = true;
            this.audio.playGrab();
          } else {
            // Click outside -> gentle radial push/pulse toward the putty
            for (let i = 0; i < N; i++) {
              const n = this.nodes[i];
              const dx = n.x - pt.x, dy = n.y - pt.y;
              const d = Math.max(12, Math.hypot(dx, dy));
              const f = Math.min(14, 1600 / (d * d) * 18);
              n.px -= (dx / d) * f;
              n.py -= (dy / d) * f;
            }
            this.audio.playImpact(180);
          }
        });
        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          this.pointer.px = this.pointer.x; this.pointer.py = this.pointer.y;
          this.pointer.x = pt.x; this.pointer.y = pt.y;
        });
        const rel = () => {
          this.pointer.down = false;
          this.pointer.grabIdx = -1;
          this.pointer.grabWhole = false;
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
      this._initBody(260, 128);
      // Give a tiny playful drop impulse
      this.nodes.forEach((n) => { n.py -= 2.2; });
      this.audio.playGrab();
    }

    _stepPhysics(dt) {
      const fm = FIRMNESS[this.firmness] || FIRMNESS.med;
      const gStep = this.gravityOn ? fm.grav * dt * dt : 0;

      // 1. Verlet integration
      let sumSpeed = 0;
      for (let i = 0; i < N; i++) {
        const n = this.nodes[i];
        const vx = (n.x - n.px) * fm.damp;
        const vy = (n.y - n.py) * fm.damp;
        sumSpeed += Math.hypot(vx, vy);
        n.px = n.x; n.py = n.y;
        n.x += vx;
        n.y += vy + gStep;
      }
      this.lastSpeed = (sumSpeed / N) / Math.max(0.001, dt);

      // Center node follows softly for internal structure
      const cvx = (this.center.x - this.center.px) * fm.damp;
      const cvy = (this.center.y - this.center.py) * fm.damp;
      this.center.px = this.center.x; this.center.py = this.center.y;
      this.center.x += cvx; this.center.y += cvy + gStep;

      // Pointer drag tether
      if (this.pointer.down) {
        if (this.pointer.grabIdx >= 0) {
          const n = this.nodes[this.pointer.grabIdx];
          n.x += (this.pointer.x - n.x) * 0.55;
          n.y += (this.pointer.y - n.y) * 0.55;
          for (let k = -2; k <= 2; k++) {
            if (k === 0) continue;
            const nb = this.nodes[(this.pointer.grabIdx + k + N) % N];
            nb.x += (this.pointer.x - n.x) * 0.08;
            nb.y += (this.pointer.y - n.y) * 0.08;
          }
        } else if (this.pointer.grabWhole) {
          const c = this._computeCentroid();
          const dx = (this.pointer.x - c.x) * 0.24;
          const dy = (this.pointer.y - c.y) * 0.24;
          for (let i = 0; i < N; i++) {
            this.nodes[i].x += dx;
            this.nodes[i].y += dy;
          }
          this.center.x += dx; this.center.y += dy;
        }
      }

      // 2. Iterative constraint solver (rim edges, pressure area, spokes, collisions)
      let maxHit = 0;
      for (let iter = 0; iter < 6; iter++) {
        // Rim distance constraints
        for (let i = 0; i < N; i++) {
          const a = this.nodes[i], b = this.nodes[(i + 1) % N];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = ((d - this.restEdge) / d) * 0.5 * fm.kEdge;
          a.x += dx * diff; a.y += dy * diff;
          b.x -= dx * diff; b.y -= dy * diff;
        }

        // Cross-ring spoke constraints to center (gives firmness & keeps shape from inverting)
        for (let i = 0; i < N; i++) {
          const n = this.nodes[i];
          const dx = n.x - this.center.x, dy = n.y - this.center.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = ((d - this.baseR) / d) * fm.kSpoke;
          n.x -= dx * diff * 0.85; n.y -= dy * diff * 0.85;
          this.center.x += dx * diff * 0.15; this.center.y += dy * diff * 0.15;
        }

        // Internal pressure (area preservation -> true squishy bulge!)
        const curArea = this._computeArea();
        const err = Math.max(-this.restArea * 0.8, Math.min(this.restArea * 0.8, this.restArea - curArea));
        const pMag = err * fm.kPress * 0.04;
        for (let i = 0; i < N; i++) {
          const prev = this.nodes[(i - 1 + N) % N], next = this.nodes[(i + 1) % N];
          let nx = next.y - prev.y, ny = -(next.x - prev.x);
          const len = Math.hypot(nx, ny) || 1;
          nx /= len; ny /= len;
          this.nodes[i].x -= nx * pMag;
          this.nodes[i].y -= ny * pMag;
        }

        // Floor & wall collisions with friction & bounce
        for (let i = 0; i < N; i++) {
          const n = this.nodes[i];
          if (n.y > FLOOR_Y) {
            const pen = n.y - FLOOR_Y;
            const vy = n.y - n.py;
            if (Math.abs(vy) > maxHit) maxHit = Math.abs(vy);
            n.y = FLOOR_Y;
            n.py = FLOOR_Y + vy * fm.bounce;
            const vx = n.x - n.px;
            n.px = n.x - vx * fm.fric;
            if (pen > 1.5 && iter === 0) n.px += 0;
          } else if (n.y < WALL_T) {
            const vy = n.y - n.py;
            n.y = WALL_T; n.py = WALL_T + vy * fm.bounce;
          }
          if (n.x < WALL_L) {
            const vx = n.x - n.px;
            if (Math.abs(vx) > maxHit) maxHit = Math.abs(vx);
            n.x = WALL_L; n.px = WALL_L + vx * fm.bounce;
          } else if (n.x > WALL_R) {
            const vx = n.x - n.px;
            if (Math.abs(vx) > maxHit) maxHit = Math.abs(vx);
            n.x = WALL_R; n.px = WALL_R + vx * fm.bounce;
          }
        }
      }

      // Track live area % for telemetry
      this.areaPct = Math.round((this._computeArea() / this.restArea) * 100);

      // Impact audio + subtle dust burst on hard slam
      if (this.impactCd > 0) this.impactCd -= dt;
      if (maxHit > 5.5 && this.impactCd <= 0) {
        this.impactCd = 0.16;
        this.audio.playImpact(maxHit * 38);
        if (maxHit > 8.5) {
          this.slams++;
          localStorage.setItem('vp_pops', String(this.slams));
          if (window.updateMenuStats) window.updateMenuStats();
          const c = this._computeCentroid();
          for (let k = 0; k < 6; k++) {
            this.sparks.push({ x: c.x + (Math.random() - 0.5) * 44, y: FLOOR_Y - 2, vx: (Math.random() - 0.5) * 3.5, vy: -1 - Math.random() * 2, life: 1 });
          }
        }
      }

      this.sparks = this.sparks.filter((s) => { s.x += s.vx; s.y += s.vy; s.vy += dt * 6; s.life -= dt * 2; return s.life > 0; });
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
      this.pointer.down = false; this.pointer.grabIdx = -1; this.pointer.grabWhole = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.03, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;
        this._stepPhysics(dt);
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
      ctx.fillStyle = '#181a1d'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#181a1d'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _traceBlob(ctx) {
      const pts = this.nodes;
      ctx.beginPath();
      ctx.moveTo((pts[N - 1].x + pts[0].x) / 2, (pts[N - 1].y + pts[0].y) / 2);
      for (let i = 0; i < N; i++) {
        const cur = pts[i], next = pts[(i + 1) % N];
        ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) / 2, (cur.y + next.y) / 2);
      }
      ctx.closePath();
    }

    _drawScene(ctx, live) {
      const pal = COLORS[this.colorIdx] || COLORS[0];
      const c = this._computeCentroid();

      // Matte physics chamber with subtle grid
      ctx.fillStyle = '#1e2228'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
      for (let x = WALL_L; x <= WALL_R; x += 32) { ctx.beginPath(); ctx.moveTo(x, WALL_T); ctx.lineTo(x, FLOOR_Y); ctx.stroke(); }
      for (let y = WALL_T; y <= FLOOR_Y; y += 32) { ctx.beginPath(); ctx.moveTo(WALL_L, y); ctx.lineTo(WALL_R, y); ctx.stroke(); }
      ctx.strokeStyle = '#3a414c'; ctx.lineWidth = 2;
      ctx.strokeRect(WALL_L, WALL_T, WALL_R - WALL_L, FLOOR_Y - WALL_T);
      // Silicone floor mat
      ctx.fillStyle = '#2d333d'; ctx.fillRect(0, FLOOR_Y, VW, VH - FLOOR_Y);

      // Floor contact shadow (dynamic based on height!)
      const hFrac = Math.max(0.25, Math.min(1, (c.y - WALL_T) / (FLOOR_Y - WALL_T)));
      ctx.fillStyle = `rgba(0,0,0,${0.42 * hFrac})`;
      ctx.beginPath(); ctx.ellipse(c.x, FLOOR_Y + 3, this.baseR * (0.65 + 0.45 * hFrac), 7, 0, 0, Math.PI * 2); ctx.fill();

      // Soft-body shaded putty mesh
      ctx.save();
      this._traceBlob(ctx);
      const pg = ctx.createRadialGradient(c.x - 24, c.y - 28, 8, c.x, c.y, this.baseR * 1.45);
      if (this.finish === 'metallic') {
        pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.28, pal.hi); pg.addColorStop(0.62, pal.c1); pg.addColorStop(1, pal.c2);
      } else if (this.finish === 'matte') {
        pg.addColorStop(0, pal.c1); pg.addColorStop(1, pal.c2);
      } else {
        pg.addColorStop(0, pal.hi); pg.addColorStop(0.42, pal.c1); pg.addColorStop(1, pal.c2);
      }
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.clip();

      // Mix-ins anchored to LIVE soft-body mesh nodes (deform realistically with the putty!)
      if (this.mixin !== 'none') {
        this.specs.forEach((sp) => {
          const n = this.nodes[sp.idx];
          const mx = this.center.x + (n.x - this.center.x) * sp.d;
          const my = this.center.y + (n.y - this.center.y) * sp.d;
          ctx.save(); ctx.translate(mx, my); ctx.rotate(sp.rot);
          if (this.mixin === 'glitter') {
            ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-1.5, -1.5, 3, 3);
          } else if (this.mixin === 'beads') {
            ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.beginPath(); ctx.arc(0, 0, sp.s * 0.85, 0, Math.PI * 2); ctx.fill();
          } else if (this.mixin === 'gold') {
            ctx.fillStyle = 'rgba(250,204,21,0.8)'; ctx.beginPath(); ctx.ellipse(0, 0, sp.s * 1.1, sp.s * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          } else if (this.mixin === 'stars') {
            ctx.fillStyle = 'rgba(254,240,138,0.85)'; ctx.fillRect(-sp.s * 0.6, -1, sp.s * 1.2, 2); ctx.fillRect(-1, -sp.s * 0.6, 2, sp.s * 1.2);
          }
          ctx.restore();
        });
      }

      if (this.finish === 'glossy' || this.finish === 'pearl' || this.finish === 'metallic') {
        ctx.fillStyle = this.finish === 'metallic' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.28)';
        ctx.beginPath(); ctx.ellipse(c.x - 20, c.y - 28, 28, 12, -0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Subtle rim elastic tether indicator when grabbing a node
      if (live && this.pointer.down && this.pointer.grabIdx >= 0) {
        const gn = this.nodes[this.pointer.grabIdx];
        ctx.strokeStyle = 'rgba(245,183,0,0.65)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(gn.x, gn.y); ctx.lineTo(this.pointer.x, this.pointer.y); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Impact sparks
      this.sparks.forEach((s) => {
        ctx.save(); ctx.globalAlpha = s.life; ctx.fillStyle = pal.hi;
        ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });

      if (live) {
        // Minimal telemetry readout (top-left)
        ctx.fillStyle = 'rgba(17,19,21,0.72)'; ctx.beginPath(); ctx.roundRect(24, 24, 178, 26, 4); ctx.fill();
        ctx.fillStyle = '#ECEEF0'; ctx.font = '700 10.5px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`VEL ${String(Math.round(this.lastSpeed)).padStart(3, '0')} · VOL ${String(this.areaPct).padStart(3, '0')}%`, 34, 37);

        // Clickable GRAV toggle chip (top-right)
        ctx.fillStyle = this.gravityOn ? '#F5B700' : '#2b2f36';
        ctx.beginPath(); ctx.roundRect(VW - 104, 24, 82, 26, 4); ctx.fill();
        ctx.fillStyle = this.gravityOn ? '#111315' : '#ECEEF0';
        ctx.font = '800 10.5px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText(this.gravityOn ? 'GRAV ON' : 'ZERO G', VW - 63, 37);

        // Bottom hint
        ctx.fillStyle = 'rgba(17,19,21,0.58)'; ctx.beginPath(); ctx.roundRect(24, FLOOR_Y - 30, 234, 22, 4); ctx.fill();
        ctx.fillStyle = '#ECEEF0'; ctx.font = '700 10px ui-monospace, monospace'; ctx.textAlign = 'left';
        ctx.fillText('DRAG RIM · FLING BODY · CLICK PUSH', 32, FLOOR_Y - 19);
      }
    }
  }

  window.VelvetPuttyGame = VelvetPuttyGame;
})();
