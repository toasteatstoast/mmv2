/* ==========================================================================
   Mosaic Tennis — 2 to 4 Phones (1v1 & 2v2 Doubles) or Solo vs AI
   - Real tennis scoring: 0, 15, 30, 40, DEUCE, ADV, GAMES + Tiebreak mode
   - Swipe/tap timing determines power, topspin, lob & cross-court angle
   ========================================================================== */
(function () {
  const PTS = ['0', '15', '30', '40'];

  window.MosaicTennisGame = {
    id: 'tennis',
    title: 'MOSAIC TENNIS',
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

      // Tiebreak toggle pill
      this.tbBtn = document.createElement('button');
      this.tbBtn.className = 'hw-btn';
      this.tbBtn.style.cssText = 'position:absolute;top:8px;right:8px;z-index:3;font-size:11px;padding:4px 8px;';
      this.tiebreak = false;
      this.tbBtn.textContent = 'MODE: STD';
      this.tbBtn.onclick = () => {
        this.tiebreak = !this.tiebreak;
        this.tbBtn.textContent = this.tiebreak ? 'MODE: TB7' : 'MODE: STD';
        this.reset();
      };
      this.wrap.appendChild(this.tbBtn);

      this.pts = { l: 0, r: 0 };
      this.games = { l: 0, r: 0 };
      this.ball = { wx: 0.5, wy: 0.5, wz: 0.25, vx: 0.55, vy: 0.08, vz: 0.4 };
      this.players = {}; // slot -> { y }
      this.myY = 0.5;
      this.swipeStart = null;
      this.banner = '';
      this.bannerT = 0;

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

      this._onDown = (e) => {
        if (this.audio) this.audio.unlock();
        const r = this.canvas.getBoundingClientRect();
        this.swipeStart = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
        this.myY = Math.max(0.14, Math.min(0.86, (e.clientY - r.top) / Math.max(1, r.height)));
      };
      this._onMove = (e) => {
        const r = this.canvas.getBoundingClientRect();
        this.myY = Math.max(0.14, Math.min(0.86, (e.clientY - r.top) / Math.max(1, r.height)));
        this.players[this.cal.slot] = { y: this.myY };
        if (this.net.role === 'guest') this.net.sendToHost({ kind: 'ten_pos', slot: this.cal.slot, y: this.myY });
      };
      this._onUp = (e) => {
        if (!this.swipeStart) return;
        const r = this.canvas.getBoundingClientRect();
        const dx = (e.clientX - r.left) - this.swipeStart.x;
        const dy = (e.clientY - r.top) - this.swipeStart.y;
        const dt = Math.max(40, performance.now() - this.swipeStart.t);
        const power = Math.min(1.4, Math.max(0.65, Math.hypot(dx, dy) / dt * 0.9));
        const lob = dy < -45;
        this.swipeStart = null;
        const swing = { kind: 'ten_swing', slot: this.cal.slot, power, lob, aimY: Math.max(-0.6, Math.min(0.6, dy / 140)) };
        if (this._isHost()) this._handleSwing(swing);
        else this.net.sendToHost(swing);
      };

      this.canvas.addEventListener('pointerdown', this._onDown);
      this.canvas.addEventListener('pointermove', this._onMove);
      window.addEventListener('pointerup', this._onUp);

      this.reset();
      this._loop(performance.now());
    },

    _isHost() { return this.net.role === 'host' || this.net.role === 'solo'; },

    _scoreString() {
      if (this.tiebreak) return `TB ${this.pts.l}-${this.pts.r}`;
      const { l, r } = this.pts;
      let pStr;
      if (l >= 3 && r >= 3) {
        pStr = l === r ? 'DEUCE' : (l > r ? 'ADV-L' : 'ADV-R');
      } else {
        pStr = `${PTS[Math.min(3, l)]}-${PTS[Math.min(3, r)]}`;
      }
      return `G ${this.games.l}-${this.games.r} · ${pStr}`;
    },

    _awardPoint(side) {
      this.pts[side]++;
      if (this.tiebreak) {
        if (this.pts[side] >= 7 && this.pts[side] - this.pts[side === 'l' ? 'r' : 'l'] >= 2) {
          this.games[side]++;
          this.banner = `${side === 'l' ? 'LEFT' : 'RIGHT'} WINS TIEBREAK!`;
          this.bannerT = 2;
          this.pts = { l: 0, r: 0 };
        }
      } else {
        const opp = side === 'l' ? 'r' : 'l';
        if (this.pts[side] >= 4 && this.pts[side] - this.pts[opp] >= 2) {
          this.games[side]++;
          this.pts = { l: 0, r: 0 };
          this.banner = `GAME ${side === 'l' ? 'LEFT' : 'RIGHT'}!`;
          this.bannerT = 1.6;
          if (this.audio) this.audio.win();
        }
      }
      if (this.audio) this.audio.score();
      this.ctx.setScore(this._scoreString());
      this._serve(side === 'l' ? 1 : -1);
    },

    _serve(dir = 1) {
      const ww = this.cal.worldWidth();
      this.ball = { wx: ww / 2, wy: 0.5, wz: 0.25, vx: dir * 0.52, vy: (Math.random() - 0.5) * 0.25, vz: 0.48 };
    },

    _handleSwing(s) {
      const ww = this.cal.worldWidth();
      const b = this.ball;
      const isLeft = s.slot < Math.max(1, this.cal.totalSlots / 2);
      const hitDist = isLeft ? Math.abs(b.wx - 0.08) : Math.abs(b.wx - (ww - 0.08));
      const py = (this.players[s.slot] || { y: 0.5 }).y;
      if (hitDist < 0.22 && Math.abs(b.wy - py) < 0.22) {
        b.vx = (isLeft ? 1 : -1) * Math.min(1.25, (0.58 + (this.cal.totalSlots - 1) * 0.1) * s.power);
        b.vy = s.aimY * 0.75;
        b.vz = s.lob ? 0.92 : 0.42;
        if (this.audio) this.audio.bounce();
        this.banner = s.lob ? 'LOB!' : (s.power > 1.05 ? 'SMASH!' : 'NICE!');
        this.bannerT = 0.65;
      }
    },

    onMessage(msg) {
      if (!msg) return;
      if (this._isHost()) {
        if (msg.kind === 'ten_pos') this.players[msg.slot] = { y: msg.y };
        else if (msg.kind === 'ten_swing') this._handleSwing(msg);
      } else if (msg.kind === 'ten_state') {
        this.ball = msg.ball;
        this.pts = msg.pts;
        this.games = msg.games;
        this.players = msg.players;
        this.ctx.setScore(this._scoreString());
      }
    },

    reset() {
      this.pts = { l: 0, r: 0 };
      this.games = { l: 0, r: 0 };
      this._serve(1);
      this.ctx.setScore(this._scoreString());
      this.ctx.setStatus(this.cal.totalSlots === 1 ? 'SOLO VS AI' : `${this.cal.totalSlots}P COURT`);
    },

    _update(dt) {
      this.cal.stepDot(dt);
      if (this.bannerT > 0) this.bannerT -= dt;
      if (!this._isHost()) return;

      const total = this.cal.totalSlots;
      const ww = this.cal.worldWidth(total);
      this.players[0] = { y: this.myY };

      if (total === 1) {
        const ai = this.players[99] || { y: 0.5 };
        ai.y += Math.sign(this.ball.wy - ai.y) * Math.min(Math.abs(this.ball.wy - ai.y), dt * 0.65);
        this.players[99] = ai;
      }

      const b = this.ball;
      b.wx += b.vx * dt;
      b.wy += b.vy * dt;
      b.vz -= 1.35 * dt;
      b.wz += b.vz * dt;
      if (b.wz < 0) {
        b.wz = 0;
        b.vz = Math.abs(b.vz) * 0.78;
        if (this.audio) this.audio.click();
      }
      if (b.wy < 0.08) { b.wy = 0.08; b.vy = Math.abs(b.vy); }
      if (b.wy > 0.92) { b.wy = 0.92; b.vy = -Math.abs(b.vy); }

      // Auto-return bounce safeguard if player stands in front of ball
      const lp = this.players[0] || { y: 0.5 };
      if (b.vx < 0 && b.wx <= 0.08 && b.wx >= 0.02 && Math.abs(b.wy - lp.y) <= 0.14) {
        b.vx = Math.abs(b.vx) * 1.03; b.vz = 0.45; b.vy = (b.wy - lp.y) * 2.2;
        if (this.audio) this.audio.bounce();
      }
      const rKey = total === 1 ? 99 : total - 1;
      const rp = this.players[rKey] || { y: 0.5 };
      if (b.vx > 0 && b.wx >= ww - 0.08 && b.wx <= ww - 0.02 && Math.abs(b.wy - rp.y) <= 0.14) {
        b.vx = -Math.abs(b.vx) * 1.03; b.vz = 0.45; b.vy = (b.wy - rp.y) * 2.2;
        if (this.audio) this.audio.bounce();
      }

      if (b.wx < -0.05) this._awardPoint('r');
      else if (b.wx > ww + 0.05) this._awardPoint('l');

      if (this.net.role === 'host') {
        this.net.broadcast({ kind: 'ten_state', ball: this.ball, pts: this.pts, games: this.games, players: this.players });
      }
    },

    _draw() {
      const g = this.g, w = this.cw, h = this.ch;
      // Court surface
      g.fillStyle = '#1e5e3a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#256f46';
      g.fillRect(0, h * 0.1, w, h * 0.8);

      // Court lines
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      g.strokeRect(0, h * 0.1, w, h * 0.8);
      g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke();

      // Net in world center
      const ww = this.cal.worldWidth();
      const netP = this.cal.worldToLocal(ww / 2, 0.5, w, h);
      if (netP.x >= -10 && netP.x <= w + 10) {
        g.strokeStyle = '#f8fafc';
        g.lineWidth = 5;
        g.setLineDash([6, 4]);
        g.beginPath(); g.moveTo(netP.x, h * 0.07); g.lineTo(netP.x, h * 0.93); g.stroke();
        g.setLineDash([]);
      }

      // Players
      const drawRacket = (wx, wy, color) => {
        const p = this.cal.worldToLocal(wx, wy, w, h);
        g.fillStyle = color;
        g.beginPath(); g.arc(p.x, p.y, 16, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
      };
      drawRacket(0.06, (this.players[0] || { y: 0.5 }).y, '#F5B700');
      drawRacket(ww - 0.06, (this.players[this.cal.totalSlots === 1 ? 99 : this.cal.totalSlots - 1] || { y: 0.5 }).y, '#38bdf8');

      // Ball shadow + ball height scaling
      const bp = this.cal.worldToLocal(this.ball.wx, this.ball.wy, w, h);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(bp.x, bp.y + 8, 8, 4, 0, 0, Math.PI * 2); g.fill();
      const lift = this.ball.wz * 65;
      const r = 8 + this.ball.wz * 9;
      g.fillStyle = '#d9f99d';
      g.beginPath(); g.arc(bp.x, bp.y - lift, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3f6212'; g.lineWidth = 1.5; g.stroke();

      if (this.bannerT > 0 && this.banner) {
        g.fillStyle = '#F5B700';
        g.font = '900 22px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(this.banner, w / 2, h * 0.22);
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
      window.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('resize', this._resize);
    }
  };
})();
