/* ==========================================================================
   Nintendo Game & Watch: VERMIN (Silver Series, MT-03, 1980)
   - Classic silver LCD Whac-A-Mole! 5 vertical mole trails tunnel up toward
     the surface. Move Mr. Game & Watch LEFT / RIGHT with his two mallets —
     stepping directly over a mole reaching the top whacks it (+1 point)!
   - Any mole reaching the top unwhacked = MISS (3 misses = Game Over).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.06)';
  const HOLE_X = [68, 154, 240, 326, 412];
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class VerminGame {
    constructor() {
      this.screenEl = document.getElementById('screen-vermin');
      this.canvas = document.getElementById('vm-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('vm-start-overlay');
      this.overlayMsg = document.getElementById('vm-overlay-msg');
      this.btnA = document.getElementById('btn-vm-gamea');
      this.btnB = document.getElementById('btn-vm-gameb');
      this.btnT = document.getElementById('btn-vm-time');
      this.btnLeft = document.getElementById('btn-vm-left');
      this.btnRight = document.getElementById('btn-vm-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('vm_best') || '0', 10) || 0;
      this.misses = 0;
      this.playerPos = 2; // 0..4
      this.moles = [];    // { lane: 0..4, row: 0..3 } (row 3 = popping out!)
      this.whackFx = null;
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.missTimer = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-vermin-preview');

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(f, d, dl = 0, v = 0.09) {
      if (window.SoundFX && window.SoundFX._piezo) window.SoundFX._piezo(f, d, dl, v);
    }

    _bindUI() {
      const bind = (btn, dir) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._move(dir);
        });
        const rel = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', rel);
        btn.addEventListener('pointerleave', rel);
        btn.addEventListener('pointercancel', rel);
      };
      bind(this.btnLeft, -1);
      bind(this.btnRight, 1);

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
          this.playerPos = Math.max(0, Math.min(4, Math.floor(rx * 5)));
          this._piezo(2200, 0.018, 0, 0.06);
          this._checkWhack();
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-vm-start-a');
      const sb = document.getElementById('btn-vm-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this._move(-1); }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this._move(1); }
        else if ((k === 'enter' || k === ' ') && (this.status === 'idle' || this.status === 'gameover')) {
          e.preventDefault(); this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        }
      });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _move(dir) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing') return;
      const next = Math.max(0, Math.min(4, this.playerPos + dir));
      if (next !== this.playerPos) {
        this.playerPos = next;
        this._piezo(2250, 0.018, 0, 0.06);
        this._checkWhack();
      }
    }

    _checkWhack() {
      const idx = this.moles.findIndex((m) => m.lane === this.playerPos && m.row === 3);
      if (idx !== -1) {
        this.moles.splice(idx, 1);
        this.whackFx = { lane: this.playerPos, timer: 0.2 };
        const prev = this.score;
        this.score = Math.min(999, this.score + 1);
        if (this.score > this.highScore) {
          this.highScore = this.score;
          localStorage.setItem('vm_best', String(this.highScore));
          if (window.updateMenuStats) window.updateMenuStats();
        }
        if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
          if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
          this.misses = 0;
          [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
        } else {
          this._piezo(2900, 0.032, 0, 0.11);
          this._piezo(3700, 0.04, 0.035, 0.11);
        }
      }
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
      this.score = 0; this.misses = 0; this.playerPos = 2;
      this.moles = [{ lane: 0, row: 0 }, { lane: 4, row: 1 }];
      this.whackFx = null; this.beatAccum = 0; this.spawnCd = 1;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.moles = [];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 210 : 280, (isB ? 460 : 560) - (this.score % 100) * 1.8);
    }

    _step() {
      let escaped = false;
      for (let i = this.moles.length - 1; i >= 0; i--) {
        const m = this.moles[i];
        m.row++;
        if (m.row === 3 && m.lane === this.playerPos) {
          this._checkWhack();
        } else if (m.row >= 4) {
          this.moles.splice(i, 1);
          escaped = true;
        }
      }
      if (escaped) {
        this.misses++;
        this.status = 'miss';
        this.missTimer = 0;
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1320, 0.1, 0.09, 0.13);
        this._piezo(880, 0.18, 0.2, 0.14);
        return;
      }
      this._piezo(1400, 0.015, 0, 0.04);

      this.spawnCd--;
      const maxM = this.mode === 'GAME_B' ? 5 : 3;
      if (this.spawnCd <= 0 && this.moles.length < maxM) {
        const lane = Math.floor(Math.random() * 5);
        if (!this.moles.some((m) => m.lane === lane)) {
          this.moles.push({ lane, row: 0 });
          this.spawnCd = this.mode === 'GAME_B' ? 1 : 2;
        }
      }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this.blinkClock += dt;
        if (this.whackFx) {
          this.whackFx.timer -= dt / 1000;
          if (this.whackFx.timer <= 0) this.whackFx = null;
        }

        if (this.status === 'miss') {
          this.missTimer += dt;
          if (this.missTimer >= 880) {
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1046, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.moles = [];
              this.status = 'playing'; this.beatAccum = 0;
            }
          }
        } else if (this.status === 'playing') {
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
      ctx.fillStyle = '#aeb9b5'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        playerPos: this.playerPos, moles: this.moles, whackFx: this.whackFx,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#aeb9b5'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        playerPos: 2,
        moles: [{ lane: 0, row: 3 }, { lane: 1, row: 1 }, { lane: 3, row: 2 }, { lane: 4, row: 3 }],
        whackFx: null, score: 120, misses: 0, mode: 'GAME_A', status: 'playing', blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('vermin', ctx, st)) return;
      // Classic Silver Series LCD backing
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#c8d3cf'); g.addColorStop(1, '#9ca8a4');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Surface ground line
      ctx.strokeStyle = LCD_INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(20, 146); ctx.lineTo(VW - 20, 146); ctx.stroke();

      // 5 vertical tunnel guides & ghost mounds
      for (let i = 0; i < 5; i++) {
        const hx = HOLE_X[i];
        for (let r = 0; r < 4; r++) {
          const hy = 232 - r * 26;
          ctx.fillStyle = LCD_GHOST;
          ctx.beginPath(); ctx.arc(hx, hy, 18, Math.PI, 0); ctx.fill();
        }
      }

      // Active moles tunneling up!
      for (const m of st.moles) {
        const hx = HOLE_X[m.lane];
        const hy = 232 - m.row * 26;
        ctx.fillStyle = LCD_INK;
        if (m.row === 3) {
          // Popped out at surface!
          ctx.beginPath(); ctx.arc(hx, 146, 18, Math.PI, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#c8d3cf';
          ctx.fillRect(hx - 6, 134, 4, 4); ctx.fillRect(hx + 2, 134, 4, 4);
        } else {
          // Underground curved dirt mound
          ctx.beginPath(); ctx.arc(hx, hy, 18, Math.PI, 0); ctx.closePath(); ctx.fill();
        }
      }

      // Mr. Game & Watch with twin outstretched mallets
      const px = HOLE_X[st.playerPos];
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(px, 68, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(px - 8, 80, 16, 28);
      ctx.fillRect(px - 10, 108, 6, 16);
      ctx.fillRect(px + 4, 108, 6, 16);
      // Twin swinging mallet arms!
      ctx.strokeStyle = LCD_INK; ctx.lineWidth = 4;
      const slam = st.whackFx ? 38 : 0;
      ctx.beginPath();
      ctx.moveTo(px - 8, 86); ctx.lineTo(px - 42, 46 + slam);
      ctx.moveTo(px + 8, 86); ctx.lineTo(px + 42, 46 + slam);
      ctx.stroke();
      ctx.fillRect(px - 50, 38 + slam, 16, 12);
      ctx.fillRect(px + 34, 38 + slam, 16, 12);

      // Whack burst!
      if (st.whackFx) {
        const wx = HOLE_X[st.whackFx.lane];
        ctx.font = '900 18px monospace'; ctx.fillStyle = LCD_INK; ctx.textAlign = 'center';
        ctx.fillText('BONK!', wx, 132);
        ctx.textAlign = 'left';
      }

      // Score / Clock along bottom
      if (st.status === 'time') {
        const now = new Date();
        this._drawSevenSeg(ctx, String(now.getHours()).padStart(2, '0'), 210, 248, 18, 30, LCD_INK);
        if (st.blinkOn) { ctx.fillStyle = LCD_INK; ctx.fillRect(260, 256, 4, 4); ctx.fillRect(260, 268, 4, 4); }
        this._drawSevenSeg(ctx, String(now.getMinutes()).padStart(2, '0'), 270, 248, 18, 30, LCD_INK);
      } else {
        this._drawSevenSeg(ctx, '8888', 210, 248, 18, 30, LCD_GHOST);
        this._drawSevenSeg(ctx, String(st.score).padStart(4, ' '), 210, 248, 18, 30, LCD_INK);
      }

      // Miss icons bottom-left
      ctx.fillStyle = LCD_INK; ctx.font = 'bold 12px monospace';
      ctx.fillText('MISS', 24, 272);
      for (let m = 0; m < st.misses && m < 3; m++) {
        ctx.beginPath(); ctx.arc(78 + m * 26, 268, 9, Math.PI, 0); ctx.fill();
      }

      ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillText(st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A'), 398, 272);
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

  window.VerminGame = VerminGame;
})();
