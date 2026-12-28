/* ==========================================================================
   Air Hockey — 2P Side-by-Side Linked Phones OR Single-Phone Split-Screen
   - Velocity-based mallet strikes, wall sparks, goal explosions, first-to-7
   ========================================================================== */
(function () {
  window.AirHockeyGame = {
    id: 'airhockey',
    title: 'AIR HOCKEY',
    needsMosaic: true,

    mount(container, ctx) {
      this.ctx = ctx;
      this.net = ctx.net;
      this.cal = ctx.cal;
      this.audio = ctx.audio;
      this.alive = true;
      this.raf = 0;
      this.lastT = performance.now();

      container.innerHTML = '';
      this.wrap = document.createElement('div');
      this.wrap.className = 'mosaic-canvas-wrap';
      this.canvas = document.createElement('canvas');
      this.wrap.appendChild(this.canvas);
      this.g = this.canvas.getContext('2d');
      container.appendChild(this.wrap);

      this.score = { p1: 0, p2: 0 };
      this.puck = { wx: 0.5, wy: 0.5, vx: 0, vy: 0, r: 0.04 };
      this.m1 = { wx: 0.16, wy: 0.5, vx: 0, vy: 0 };
      this.m2 = { wx: 0.84, wy: 0.5, vx: 0, vy: 0 };
      this.particles = [];
      this.winner = null;

      this._resize = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, this.wrap.clientWidth);
        const h = Math.max(1, this.wrap.clientHeight);
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.cw = w; this.ch = h;
      };
      this._resize();
      window.addEventListener('resize', this._resize);

      const handleMove = (clientX, clientY) => {
        const r = this.canvas.getBoundingClientRect();
        const lx = clientX - r.left, ly = clientY - r.top;
        const ww = this.cal.worldWidth();
        const pt = this.cal.localToWorld(lx, ly, this.cw, this.ch);
        if (this.cal.totalSlots === 1) {
          // Single-phone split-screen: left half controls P1, right half controls P2
          if (lx < this.cw / 2) {
            this.m1.vx = (pt.x - this.m1.wx) * 18; this.m1.vy = (pt.y - this.m1.wy) * 18;
            this.m1.wx = Math.max(0.05, Math.min(0.46, pt.x));
            this.m1.wy = Math.max(0.08, Math.min(0.92, pt.y));
          } else {
            this.m2.vx = (pt.x - this.m2.wx) * 18; this.m2.vy = (pt.y - this.m2.wy) * 18;
            this.m2.wx = Math.max(0.54, Math.min(0.95, pt.x));
            this.m2.wy = Math.max(0.08, Math.min(0.92, pt.y));
          }
        } else if (this.cal.slot === 0) {
          this.m1.vx = (pt.x - this.m1.wx) * 18; this.m1.vy = (pt.y - this.m1.wy) * 18;
          this.m1.wx = Math.max(0.05, Math.min(ww * 0.48, pt.x));
          this.m1.wy = Math.max(0.08, Math.min(0.92, pt.y));
        } else {
          const clampedX = Math.max(ww * 0.52, Math.min(ww - 0.05, pt.x));
          const clampedY = Math.max(0.08, Math.min(0.92, pt.y));
          this.net.sendToHost({ kind: 'ah_m2', wx: clampedX, wy: clampedY, vx: (clampedX - this.m2.wx) * 18, vy: (clampedY - this.m2.wy) * 18 });
          this.m2.wx = clampedX; this.m2.wy = clampedY;
        }
      };

      this._onMove = (e) => { if (this.audio) this.audio.unlock(); handleMove(e.clientX, e.clientY); };
      this._onDown = (e) => { if (this.audio) this.audio.unlock(); handleMove(e.clientX, e.clientY); };
      this.canvas.addEventListener('pointerdown', this._onDown);
      this.canvas.addEventListener('pointermove', this._onMove);

      this.reset();
      this._loop(performance.now());
    },

    _isHost() { return this.net.role === 'host' || this.net.role === 'solo'; },

    _burst(wx, wy, color, count = 12) {
      const p = this.cal.worldToLocal(wx, wy, this.cw, this.ch);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 190;
        this.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.45 });
      }
    },

    onMessage(msg) {
      if (!msg) return;
      if (this._isHost() && msg.kind === 'ah_m2') {
        this.m2 = { wx: msg.wx, wy: msg.wy, vx: msg.vx || 0, vy: msg.vy || 0 };
      } else if (!this._isHost() && msg.kind === 'ah_state') {
        this.puck = msg.puck;
        this.m1 = msg.m1;
        this.score = msg.score;
        this.winner = msg.winner;
        this.ctx.setScore(`${this.score.p1} - ${this.score.p2}`);
      }
    },

    reset() {
      const ww = this.cal.worldWidth();
      this.score = { p1: 0, p2: 0 };
      this.winner = null;
      this.puck = { wx: ww / 2, wy: 0.5, vx: 0, vy: 0, r: 0.04 };
      this.m1 = { wx: 0.16, wy: 0.5, vx: 0, vy: 0 };
      this.m2 = { wx: ww - 0.16, wy: 0.5, vx: 0, vy: 0 };
      this.ctx.setScore('0 - 0');
      this.ctx.setStatus(this.cal.totalSlots === 1 ? 'SPLIT-SCREEN · FIRST TO 7' : `2P RINK · FIRST TO 7`);
    },

    _collideMallet(m) {
      const dx = this.puck.wx - m.wx;
      const dy = this.puck.wy - m.wy;
      const d = Math.hypot(dx, dy);
      const minD = 0.085;
      if (d < minD && d > 0.0001) {
        const nx = dx / d, ny = dy / d;
        this.puck.wx = m.wx + nx * minD;
        this.puck.wy = m.wy + ny * minD;
        const speed = Math.min(2.1, Math.max(0.75, Math.hypot(m.vx, m.vy) * 0.45 + 0.65));
        this.puck.vx = nx * speed + m.vx * 0.15;
        this.puck.vy = ny * speed + m.vy * 0.15;
        this._burst(this.puck.wx, this.puck.wy, '#F5B700', 8);
        if (this.audio) this.audio.bounce();
      }
    },

    _update(dt) {
      this.cal.stepDot(dt);
      this.m1.vx *= 0.85; this.m1.vy *= 0.85;
      this.m2.vx *= 0.85; this.m2.vy *= 0.85;
      this.particles = this.particles.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0; });

      if (!this._isHost() || this.winner) return;

      const ww = this.cal.worldWidth();
      const pk = this.puck;
      pk.wx += pk.vx * dt;
      pk.wy += pk.vy * dt;
      pk.vx *= Math.pow(0.78, dt);
      pk.vy *= Math.pow(0.78, dt);

      if (pk.wy < 0.06) { pk.wy = 0.06; pk.vy = Math.abs(pk.vy); this._burst(pk.wx, pk.wy, '#38bdf8', 5); if (this.audio) this.audio.click(); }
      if (pk.wy > 0.94) { pk.wy = 0.94; pk.vy = -Math.abs(pk.vy); this._burst(pk.wx, pk.wy, '#38bdf8', 5); if (this.audio) this.audio.click(); }

      const inGoal = pk.wy > 0.30 && pk.wy < 0.70;
      if (pk.wx < 0.03) {
        if (inGoal) {
          this.score.p2++;
          this._burst(0.05, pk.wy, '#ef4444', 24);
          if (this.audio) this.audio.win();
          pk.wx = ww / 2; pk.wy = 0.5; pk.vx = -0.3; pk.vy = 0;
          this.ctx.setScore(`${this.score.p1} - ${this.score.p2}`);
          if (this.score.p2 >= 7) { this.winner = 'P2'; this.ctx.setStatus('P2 WINS!'); }
        } else { pk.wx = 0.03; pk.vx = Math.abs(pk.vx); }
      }
      if (pk.wx > ww - 0.03) {
        if (inGoal) {
          this.score.p1++;
          this._burst(ww - 0.05, pk.wy, '#F5B700', 24);
          if (this.audio) this.audio.win();
          pk.wx = ww / 2; pk.wy = 0.5; pk.vx = 0.3; pk.vy = 0;
          this.ctx.setScore(`${this.score.p1} - ${this.score.p2}`);
          if (this.score.p1 >= 7) { this.winner = 'P1'; this.ctx.setStatus('P1 WINS!'); }
        } else { pk.wx = ww - 0.03; pk.vx = -Math.abs(pk.vx); }
      }

      this._collideMallet(this.m1);
      this._collideMallet(this.m2);

      if (this.net.role === 'host') {
        this.net.broadcast({ kind: 'ah_state', puck: this.puck, m1: this.m1, score: this.score, winner: this.winner });
      }
    },

    _draw() {
      const g = this.g, w = this.cw, h = this.ch;
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, w, h);

      // Ice markings
      g.strokeStyle = 'rgba(56,189,248,0.28)';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      const ww = this.cal.worldWidth();
      const mid = this.cal.worldToLocal(ww / 2, 0.5, w, h);
      if (mid.x >= -10 && mid.x <= w + 10) {
        g.strokeStyle = 'rgba(239,68,68,0.55)';
        g.beginPath(); g.moveTo(mid.x, 0); g.lineTo(mid.x, h); g.stroke();
        g.beginPath(); g.arc(mid.x, h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2); g.stroke();
      }

      // Goals
      g.fillStyle = 'rgba(245,183,0,0.28)';
      if (this.cal.slot === 0) g.fillRect(0, h * 0.30, 12, h * 0.40);
      if (this.cal.slot === this.cal.totalSlots - 1) {
        g.fillStyle = 'rgba(239,68,68,0.28)';
        g.fillRect(w - 12, h * 0.30, 12, h * 0.40);
      }

      // Mallets & puck
      const drawMallet = (m, col) => {
        const p = this.cal.worldToLocal(m.wx, m.wy, w, h);
        g.fillStyle = col;
        g.beginPath(); g.arc(p.x, p.y, 24, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111315';
        g.beginPath(); g.arc(p.x, p.y, 10, 0, Math.PI * 2); g.fill();
      };
      drawMallet(this.m1, '#F5B700');
      drawMallet(this.m2, '#ef4444');

      const pp = this.cal.worldToLocal(this.puck.wx, this.puck.wy, w, h);
      g.fillStyle = '#e2e8f0';
      g.beginPath(); g.arc(pp.x, pp.y, 14, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0f172a'; g.lineWidth = 3; g.stroke();

      for (const p of this.particles) {
        g.fillStyle = p.color;
        g.fillRect(p.x - 2, p.y - 2, 5, 5);
      }
      this.cal.drawDot(g, w, h);
    },

    _loop(now) {
      if (!this.alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
      this.lastT = now;
      this._update(dt);
      this._draw();
      this.raf = requestAnimationFrame((t) => this._loop(t));
    },

    unmount() {
      this.alive = false;
      cancelAnimationFrame(this.raf);
      this.canvas.removeEventListener('pointerdown', this._onDown);
      this.canvas.removeEventListener('pointermove', this._onMove);
      window.removeEventListener('resize', this._resize);
    }
  };
})();
