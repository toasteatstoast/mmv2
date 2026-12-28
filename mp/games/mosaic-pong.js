/* ==========================================================================
   Mosaic Pong — 2 to 4 Phones Wide Table (or Solo vs AI)
   - Left-most phone defends left goal; right-most defends right goal
   - Middle phones (3-4p) act as mid-field bumper paddles / chaos zones
   - Escalating ball speed, spin from paddle velocity, hit-flash particles
   ========================================================================== */
(function () {
  window.MosaicPongGame = {
    id: 'pong',
    title: 'MOSAIC PONG',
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

      this.score = { l: 0, r: 0 };
      this.ball = { wx: 0.5, wy: 0.5, vx: 0.48, vy: 0.24, trail: [] };
      this.paddles = {}; // slot -> { y, vy }
      this.myY = 0.5;
      this.myVy = 0;
      this.particles = [];
      this.hitFlash = 0;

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

      const moveTo = (clientY) => {
        const r = this.canvas.getBoundingClientRect();
        const ny = Math.max(0.1, Math.min(0.9, (clientY - r.top) / Math.max(1, r.height)));
        this.myVy = (ny - this.myY) * 16;
        this.myY = ny;
        this.paddles[this.cal.slot] = { y: this.myY, vy: this.myVy };
        if (this.net.role === 'guest') {
          this.net.sendToHost({ kind: 'pong_pad', slot: this.cal.slot, y: this.myY, vy: this.myVy });
        }
      };

      this._onMove = (e) => {
        if (this.audio) this.audio.unlock();
        moveTo(e.clientY);
      };
      this._onDown = (e) => {
        if (this.audio) this.audio.unlock();
        moveTo(e.clientY);
      };
      this._onKey = (e) => {
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.myY = Math.max(0.1, this.myY - 0.06);
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.myY = Math.min(0.9, this.myY + 0.06);
        this.paddles[this.cal.slot] = { y: this.myY, vy: 0 };
        if (this.net.role === 'guest') this.net.sendToHost({ kind: 'pong_pad', slot: this.cal.slot, y: this.myY, vy: 0 });
      };

      this.canvas.addEventListener('pointerdown', this._onDown);
      this.canvas.addEventListener('pointermove', this._onMove);
      window.addEventListener('keydown', this._onKey);

      this.reset();
      this._loop(performance.now());
    },

    _isHost() { return this.net.role === 'host' || this.net.role === 'solo'; },

    _serve(dir = 1) {
      const ww = this.cal.worldWidth();
      this.ball.wx = ww / 2;
      this.ball.wy = 0.5;
      this.ball.vx = dir * Math.min(0.95, 0.45 + (this.cal.totalSlots - 1) * 0.12);
      this.ball.vy = (Math.random() - 0.5) * 0.45;
      this.ball.trail = [];
    },

    reset() {
      this.score = { l: 0, r: 0 };
      this._serve(Math.random() < 0.5 ? 1 : -1);
      this.ctx.setScore('0 - 0');
      const roleLabel = this.cal.totalSlots === 1 ? 'SOLO VS AI' :
        (this.cal.slot === 0 ? 'LEFT GOAL' : (this.cal.slot === this.cal.totalSlots - 1 ? 'RIGHT GOAL' : 'MID BUMPER'));
      this.ctx.setStatus(roleLabel);
    },

    onMessage(msg) {
      if (!msg) return;
      if (this._isHost() && msg.kind === 'pong_pad') {
        this.paddles[msg.slot] = { y: msg.y, vy: msg.vy || 0 };
      } else if (!this._isHost() && msg.kind === 'pong_state') {
        this.ball = msg.ball;
        this.score = msg.score;
        this.paddles = msg.paddles;
        this.ctx.setScore(`${this.score.l} - ${this.score.r}`);
      }
    },

    _spawnBurst(wx, wy, color) {
      const p = this.cal.worldToLocal(wx, wy, this.cw, this.ch);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 50 + Math.random() * 140;
        this.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.35 });
      }
    },

    _update(dt) {
      this.cal.stepDot(dt);
      this.myVy *= 0.85;
      this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      this.particles = this.particles.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0; });

      if (!this._isHost()) return;

      const total = this.cal.totalSlots;
      const ww = this.cal.worldWidth(total);
      this.paddles[0] = { y: this.myY, vy: this.myVy };

      // Solo AI on right side
      if (total === 1) {
        const ai = this.paddles[99] || { y: 0.5, vy: 0 };
        const diff = this.ball.wy - ai.y;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 0.72);
        ai.y = Math.max(0.1, Math.min(0.9, ai.y + step));
        ai.vy = step / Math.max(0.001, dt);
        this.paddles[99] = ai;
      }

      const b = this.ball;
      b.wx += b.vx * dt;
      b.wy += b.vy * dt;
      b.trail.push({ x: b.wx, y: b.wy });
      if (b.trail.length > 10) b.trail.shift();

      if (b.wy < 0.03) { b.wy = 0.03; b.vy = Math.abs(b.vy); if (this.audio) this.audio.bounce(); }
      if (b.wy > 0.97) { b.wy = 0.97; b.vy = -Math.abs(b.vy); if (this.audio) this.audio.bounce(); }

      const padH = 0.11;
      // Left paddle
      const lp = this.paddles[0] || { y: 0.5, vy: 0 };
      if (b.vx < 0 && b.wx <= 0.06 && b.wx >= 0.01 && Math.abs(b.wy - lp.y) <= padH) {
        b.wx = 0.06;
        b.vx = Math.min(1.65, Math.abs(b.vx) * 1.07);
        b.vy += (b.wy - lp.y) * 2.2 + lp.vy * 0.12;
        this.hitFlash = 1;
        this._spawnBurst(b.wx, b.wy, '#F5B700');
        if (this.audio) this.audio.click();
      }
      // Right paddle
      const rKey = total === 1 ? 99 : total - 1;
      const rp = this.paddles[rKey] || { y: 0.5, vy: 0 };
      if (b.vx > 0 && b.wx >= ww - 0.06 && b.wx <= ww - 0.01 && Math.abs(b.wy - rp.y) <= padH) {
        b.wx = ww - 0.06;
        b.vx = -Math.min(1.65, Math.abs(b.vx) * 1.07);
        b.vy += (b.wy - rp.y) * 2.2 + rp.vy * 0.12;
        this.hitFlash = 1;
        this._spawnBurst(b.wx, b.wy, '#38bdf8');
        if (this.audio) this.audio.click();
      }
      // Mid-field bumper paddles (3-4 phones)
      for (let s = 1; s < total - 1; s++) {
        const sl = this.cal.mySlice(s);
        const mx = (sl.x0 + sl.x1) / 2;
        const mp = this.paddles[s] || { y: 0.5, vy: 0 };
        if (Math.abs(b.wx - mx) < 0.03 && Math.abs(b.wy - mp.y) < padH * 0.9) {
          b.vx = -b.vx * 1.04;
          b.vy += (b.wy - mp.y) * 2.4 + mp.vy * 0.1;
          this.hitFlash = 0.8;
          this._spawnBurst(b.wx, b.wy, '#22c55e');
          if (this.audio) this.audio.bounce();
        }
      }

      if (b.wx < -0.05) {
        this.score.r += 1;
        if (this.audio) this.audio.score();
        this._serve(1);
        this.ctx.setScore(`${this.score.l} - ${this.score.r}`);
      } else if (b.wx > ww + 0.05) {
        this.score.l += 1;
        if (this.audio) this.audio.score();
        this._serve(-1);
        this.ctx.setScore(`${this.score.l} - ${this.score.r}`);
      }

      if (this.net.role === 'host') {
        this.net.broadcast({ kind: 'pong_state', ball: this.ball, score: this.score, paddles: this.paddles });
      }
    },

    _draw() {
      const g = this.g, w = this.cw, h = this.ch;
      g.fillStyle = this.hitFlash > 0 ? '#1b2028' : '#111315';
      g.fillRect(0, 0, w, h);

      // Center dashed court lines on screen edges/middle
      g.strokeStyle = 'rgba(236,238,240,0.16)';
      g.setLineDash([8, 8]);
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
      g.setLineDash([]);

      const total = this.cal.totalSlots;
      const drawPad = (wx, wy, color) => {
        const p = this.cal.worldToLocal(wx, wy, w, h);
        const ph = h * 0.18;
        g.fillStyle = color;
        g.fillRect(p.x - 7, p.y - ph / 2, 14, ph);
      };

      // Left paddle
      const lp = this.paddles[0] || { y: 0.5 };
      drawPad(0.04, lp.y, '#F5B700');

      // Right paddle
      const ww = this.cal.worldWidth(total);
      const rp = this.paddles[total === 1 ? 99 : total - 1] || { y: 0.5 };
      drawPad(ww - 0.04, rp.y, '#38bdf8');

      // Middle bumper paddles
      for (let s = 1; s < total - 1; s++) {
        const sl = this.cal.mySlice(s);
        const mp = this.paddles[s] || { y: 0.5 };
        drawPad((sl.x0 + sl.x1) / 2, mp.y, '#22c55e');
      }

      // Ball trail
      for (let i = 0; i < this.ball.trail.length; i++) {
        const tr = this.ball.trail[i];
        const pt = this.cal.worldToLocal(tr.x, tr.y, w, h);
        g.fillStyle = `rgba(245,183,0,${((i + 1) / this.ball.trail.length * 0.35).toFixed(2)})`;
        g.beginPath(); g.arc(pt.x, pt.y, 7 * ((i + 1) / this.ball.trail.length), 0, Math.PI * 2); g.fill();
      }
      // Ball
      const bp = this.cal.worldToLocal(this.ball.wx, this.ball.wy, w, h);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(bp.x, bp.y, 9, 0, Math.PI * 2); g.fill();

      for (const p of this.particles) {
        g.fillStyle = p.color;
        g.fillRect(p.x - 2, p.y - 2, 4, 4);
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
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('resize', this._resize);
    }
  };
})();
