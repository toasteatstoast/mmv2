/* ==========================================================================
   Nintendo Game & Watch: LION (Gold Series, LN-27, 1981)
   - Central 3-tier golden lion cage flanked by two tamers holding chairs!
   - 4 buttons: Left Tamer UP/DOWN (0/2) and Right Tamer UP/DOWN (1/3).
   - Bounce pacing lions back inside when they hit the cage doors (+1 each).
   - Game A = 2 lions, Game B = 3 lions. 3 misses = Game Over.
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const ROWS_Y = [110, 166, 222]; // 3 cage tiers
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class LionGame {
    constructor() {
      this.screenEl = document.getElementById('screen-lion');
      this.canvas = document.getElementById('ln-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('ln-start-overlay');
      this.overlayMsg = document.getElementById('ln-overlay-msg');
      this.btnA = document.getElementById('btn-ln-gamea');
      this.btnB = document.getElementById('btn-ln-gameb');
      this.btnT = document.getElementById('btn-ln-time');
      this.padBtns = [0,1,2,3].map((i) => document.getElementById(`btn-ln-${i}`));

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('ln_best') || '0', 10) || 0;
      this.misses = 0;
      this.leftRow = 1;  // 0..2
      this.rightRow = 1; // 0..2
      this.lions = [];   // { row, x: 0..3, dir: 1|-1 }
      this.beatAccum = 0;
      this.missTimer = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-lion-preview');

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(f, d, dl = 0, v = 0.09) {
      if (window.SoundFX && window.SoundFX._piezo) window.SoundFX._piezo(f, d, dl, v);
    }

    _bindUI() {
      // 0: Left Up, 1: Right Up, 2: Left Down, 3: Right Down
      this.padBtns.forEach((btn, idx) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._moveTamer(idx % 2 === 0 ? 'left' : 'right', idx < 2 ? -1 : 1);
        });
        const rel = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', rel);
        btn.addEventListener('pointerleave', rel);
        btn.addEventListener('pointercancel', rel);
      });

      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          if (this.status === 'idle' || this.status === 'gameover') {
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
            return;
          }
          const r = this.canvas.getBoundingClientRect();
          const rx = (e.clientX - r.left) / Math.max(1, r.width);
          const ry = (e.clientY - r.top) / Math.max(1, r.height);
          const row = ry < 0.42 ? 0 : (ry < 0.68 ? 1 : 2);
          if (rx < 0.5) this.leftRow = row; else this.rightRow = row;
          this._piezo(2200, 0.018, 0, 0.06);
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-ln-start-a');
      const sb = document.getElementById('btn-ln-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'q') { e.preventDefault(); this._moveTamer('left', -1); }
        else if (k === 's' || k === 'a') { e.preventDefault(); this._moveTamer('left', 1); }
        else if (k === 'arrowup' || k === 'o' || k === 'p') { e.preventDefault(); this._moveTamer('right', -1); }
        else if (k === 'arrowdown' || k === 'l') { e.preventDefault(); this._moveTamer('right', 1); }
        else if ((k === 'enter' || k === ' ') && (this.status === 'idle' || this.status === 'gameover')) {
          e.preventDefault(); this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        }
      });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _moveTamer(side, dir) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing' && this.status !== 'time') return;
      if (side === 'left') this.leftRow = Math.max(0, Math.min(2, this.leftRow + dir));
      else this.rightRow = Math.max(0, Math.min(2, this.rightRow + dir));
      this._piezo(side === 'left' ? 2100 : 2350, 0.018, 0, 0.06);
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
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      if (this.status === 'playing') {
        this.status = 'idle';
        if (this.overlayMsg) this.overlayMsg.textContent = 'PAUSED — SELECT GAME A OR GAME B';
        if (this.overlayEl) this.overlayEl.classList.remove('hidden');
      }
    }

    _setModeBtns(m) {
      if (this.btnA) this.btnA.classList.toggle('active', m === 'GAME_A');
      if (this.btnB) this.btnB.classList.toggle('active', m === 'GAME_B');
      if (this.btnT) this.btnT.classList.toggle('active', m === 'TIME');
    }

    startGame(mode = 'GAME_A') {
      this.mode = mode === 'GAME_B' ? 'GAME_B' : 'GAME_A';
      this.status = 'playing';
      this.score = 0; this.misses = 0;
      this.leftRow = 1; this.rightRow = 1;
      this.lions = [
        { row: 1, x: 1, dir: -1 },
        { row: 0, x: 2, dir: 1 }
      ];
      if (this.mode === 'GAME_B') this.lions.push({ row: 2, x: 1, dir: 1 });
      this.beatAccum = 0; this.missTimer = 0;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time';
      this.lions = [{ row: 1, x: 1, dir: 1 }];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 600;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 240 : 300, (isB ? 500 : 600) - (this.score % 100) * 1.7);
    }

    _step() {
      const l = this.lions[Math.floor(Math.random() * this.lions.length)];
      if (!l) return;
      l.x += l.dir;

      if (l.x < 0) {
        if (this.status === 'time' || this.leftRow === l.row) {
          l.x = 0; l.dir = 1;
          if (Math.random() < 0.45) l.row = Math.floor(Math.random() * 3);
          this._scorePoint();
        } else {
          this._miss(l);
        }
      } else if (l.x > 3) {
        if (this.status === 'time' || this.rightRow === l.row) {
          l.x = 3; l.dir = -1;
          if (Math.random() < 0.45) l.row = Math.floor(Math.random() * 3);
          this._scorePoint();
        } else {
          this._miss(l);
        }
      } else {
        this._piezo(1500, 0.016, 0, 0.045);
      }
    }

    _scorePoint() {
      if (this.status === 'time') return;
      const prev = this.score;
      this.score = Math.min(999, this.score + 1);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('ln_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
      if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
        if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
        this.misses = 0;
        [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
      } else {
        this._piezo(2637, 0.035, 0, 0.11);
        this._piezo(3322, 0.04, 0.035, 0.11);
      }
    }

    _miss(l) {
      this.misses++;
      this.status = 'miss';
      this.missTimer = 0;
      l.x = l.x < 0 ? 1 : 2;
      l.dir *= -1;
      this._piezo(1760, 0.08, 0, 0.13);
      this._piezo(1320, 0.1, 0.09, 0.13);
      this._piezo(880, 0.18, 0.2, 0.14);
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this.blinkClock += dt;

        if (this.status === 'miss') {
          this.missTimer += dt;
          if (this.missTimer >= 880) {
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1046, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.status = 'playing'; this.beatAccum = 0;
            }
          }
        } else if (this.status === 'playing' || this.status === 'time') {
          this.beatAccum += dt;
          if (this.beatAccum >= this._beatMs()) {
            this.beatAccum -= this._beatMs();
            this._step();
          }
        }

        this._render();
        if (this.screenEl && this.screenEl.classList.contains('active')) this.rafId = requestAnimationFrame(loop);
        else this.rafId = null;
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _render() {
      const ctx = this.ctx;
      const cw = this.cw || VW, ch = this.ch || VH;
      ctx.fillStyle = '#9aa99e'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        leftRow: this.leftRow, rightRow: this.rightRow, lions: this.lions,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#9aa99e'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        leftRow: 1, rightRow: 1,
        lions: [{ row: 1, x: 1, dir: -1 }, { row: 1, x: 2, dir: 1 }],
        score: 20, misses: 0, mode: 'GAME_A', status: 'playing', blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('lion', ctx, st)) return;
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#c0ccc2'); g.addColorStop(1, '#98a69b');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Green palms top corners & grass bottom
      ctx.fillStyle = '#2d8538';
      ctx.beginPath(); ctx.ellipse(42, 74, 48, 16, 0.25, 0, Math.PI * 2); ctx.ellipse(438, 74, 48, 16, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(140, 260, 200, 14);

      // Central Golden 3-tier Lion Cage
      ctx.strokeStyle = '#b57b2e'; ctx.lineWidth = 5;
      ctx.strokeRect(146, 78, 188, 178);
      ctx.lineWidth = 3;
      [138, 196].forEach((ry) => {
        ctx.beginPath(); ctx.moveTo(146, ry); ctx.lineTo(334, ry); ctx.stroke();
      });
      for (let bx = 172; bx < 330; bx += 22) {
        ctx.beginPath(); ctx.moveTo(bx, 78); ctx.lineTo(bx, 256); ctx.stroke();
      }

      // Score / Clock
      if (st.status === 'time') {
        const now = new Date();
        this._drawSevenSeg(ctx, String(now.getHours()).padStart(2, '0'), 296, 18, 16, 28, LCD_INK);
        if (st.blinkOn) { ctx.fillStyle = LCD_INK; ctx.fillRect(340, 24, 4, 4); ctx.fillRect(340, 36, 4, 4); }
        this._drawSevenSeg(ctx, String(now.getMinutes()).padStart(2, '0'), 350, 18, 16, 28, LCD_INK);
      } else {
        this._drawSevenSeg(ctx, '8888', 300, 18, 16, 28, LCD_GHOST);
        this._drawSevenSeg(ctx, String(st.score).padStart(4, ' '), 300, 18, 16, 28, LCD_INK);
      }

      // Misses
      ctx.fillStyle = LCD_INK; ctx.font = 'bold 12px monospace';
      ctx.fillText('MISS', 148, 56);
      for (let m = 0; m < st.misses && m < 3; m++) {
        ctx.beginPath(); ctx.arc(204 + m * 24, 52, 8, 0, Math.PI * 2); ctx.fill();
      }

      // Tamers holding chairs!
      this._drawTamer(ctx, 88, ROWS_Y[st.leftRow], 1);
      this._drawTamer(ctx, 392, ROWS_Y[st.rightRow], -1);

      // Pacing Lions inside cage
      for (const l of st.lions) {
        const lx = 172 + l.x * 46;
        const ly = ROWS_Y[l.row];
        ctx.fillStyle = LCD_INK;
        ctx.beginPath(); ctx.arc(lx + l.dir * 8, ly - 10, 11, 0, Math.PI * 2); ctx.fill(); // mane
        ctx.fillRect(lx - 12, ly - 6, 24, 14);
        ctx.fillRect(lx - 12, ly + 6, 5, 10);
        ctx.fillRect(lx + 7, ly + 6, 5, 10);
      }

      ctx.fillStyle = LCD_INK; ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillText(st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A'), 20, 284);
    }

    _drawTamer(ctx, x, y, dir) {
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.fillStyle = LCD_INK;
      // Top hat & head
      ctx.fillRect(-10, -34, 20, 10); ctx.fillRect(-14, -24, 28, 3);
      ctx.beginPath(); ctx.arc(0, -14, 7, 0, Math.PI * 2); ctx.fill();
      // Body & legs
      ctx.fillRect(-6, -6, 12, 18);
      ctx.fillRect(-8, 12, 5, 12); ctx.fillRect(3, 12, 5, 12);
      // Holding chair forward!
      ctx.fillRect(10, -10, 18, 4);
      ctx.fillRect(24, -18, 4, 20);
      ctx.restore();
    }

    _drawSevenSeg(ctx, str, x, y, w, h, color) {
      const t = 3.2; ctx.fillStyle = color;
      for (let i = 0; i < str.length; i++) {
        const m = SEG_MAP[str[i]]; if (!m) continue;
        const dx = x + i * (w + 6), hh = h / 2;
        if (m[0]) ctx.fillRect(dx + t * 0.6, y, w - t * 1.2, t);
        if (m[1]) ctx.fillRect(dx + w - t, y + t * 0.5, t, hh - t);
        if (m[2]) ctx.fillRect(dx + w - t, y + hh + t * 0.4, t, hh - t);
        if (m[3]) ctx.fillRect(dx + t * 0.6, y + h - t, w - t * 1.2, t);
        if (m[4]) ctx.fillRect(dx, y + hh + t * 0.4, t, hh - t);
        if (m[5]) ctx.fillRect(dx, y + t * 0.5, t, hh - t);
        if (m[6]) ctx.fillRect(dx + t * 0.6, y + hh - t / 2, w - t * 1.2, t);
      }
    }
  }

  window.LionGame = LionGame;
})();
