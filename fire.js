/* ==========================================================================
   Nintendo Game & Watch: FIRE (Silver / Wide Screen, RC-04, 1980)
   - Burning building left, ambulance right. Two firemen hold a trampoline
     at 3 positions (LEFT / RIGHT). Victims jump out and bounce 3 times
     across the arcs into the ambulance (+1 per bounce, +1 bonus on save).
   - 3 misses = Game Over; 200 & 500 clear misses!
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const TRAMP_X = [145, 240, 335];
  // 13-step arc positions (steps 2, 6, 10 are the 3 trampoline bounce slots)
  const ARC = [
    { x: 78, y: 74 }, { x: 108, y: 98 }, { x: 145, y: 174 }, // bounce 0 -> TRAMP_X[0]
    { x: 168, y: 130 }, { x: 192, y: 92 }, { x: 218, y: 128 }, { x: 240, y: 174 }, // bounce 1 -> TRAMP_X[1]
    { x: 264, y: 130 }, { x: 288, y: 92 }, { x: 312, y: 128 }, { x: 335, y: 174 }, // bounce 2 -> TRAMP_X[2]
    { x: 362, y: 140 }, { x: 394, y: 178 } // into ambulance!
  ];
  const BOUNCE_STEP = { 2: 0, 6: 1, 10: 2 };
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class FireGame {
    constructor() {
      this.screenEl = document.getElementById('screen-fire');
      this.canvas = document.getElementById('fi-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('fi-start-overlay');
      this.overlayMsg = document.getElementById('fi-overlay-msg');
      this.btnA = document.getElementById('btn-fi-gamea');
      this.btnB = document.getElementById('btn-fi-gameb');
      this.btnT = document.getElementById('btn-fi-time');
      this.btnLeft = document.getElementById('btn-fi-left');
      this.btnRight = document.getElementById('btn-fi-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('fi_best') || '0', 10) || 0;
      this.misses = 0;
      this.trampPos = 0;
      this.victims = []; // { step: 0..12 }
      this.splat = null; // { pos: 0..2, timer }
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-fire-preview');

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
          this.trampPos = rx < 0.34 ? 0 : (rx < 0.67 ? 1 : 2);
          this._piezo(2200, 0.018, 0, 0.06);
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-fi-start-a');
      const sb = document.getElementById('btn-fi-start-b');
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
      if (this.status !== 'playing' && this.status !== 'time') return;
      const next = Math.max(0, Math.min(2, this.trampPos + dir));
      if (next !== this.trampPos) { this.trampPos = next; this._piezo(2250, 0.018, 0, 0.06); }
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
      this.score = 0; this.misses = 0; this.trampPos = 0;
      this.victims = [{ step: 0 }];
      this.splat = null; this.beatAccum = 0; this.spawnCd = 3;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.splat = null;
      this.victims = [{ step: 1 }, { step: 5 }, { step: 9 }];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 480;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 165 : 210, (isB ? 360 : 440) - (this.score % 100) * 1.4 - Math.floor(this.score / 100) * 18);
    }

    _addScore(pts) {
      const prev = this.score;
      this.score = Math.min(999, this.score + pts);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('fi_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
      if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
        if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
        this.misses = 0;
        [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
        return true;
      }
      return false;
    }

    _step() {
      if (this.status === 'time') {
        const next = [];
        for (const v of this.victims) {
          v.step++;
          if (BOUNCE_STEP[v.step] !== undefined) this.trampPos = BOUNCE_STEP[v.step];
          if (v.step < ARC.length) next.push(v);
        }
        if (next.length < 3 && Math.random() < 0.35) next.push({ step: 0 });
        this.victims = next;
        return;
      }

      let missedPos = -1;
      const next = [];
      for (const v of this.victims) {
        v.step++;
        if (BOUNCE_STEP[v.step] !== undefined) {
          const req = BOUNCE_STEP[v.step];
          if (this.trampPos === req) {
            if (!this._addScore(1)) {
              this._piezo(2637 + req * 220, 0.032, 0, 0.1);
            }
            next.push(v);
          } else {
            missedPos = req;
          }
        } else if (v.step >= ARC.length) {
          // Saved into ambulance!
          if (!this._addScore(1)) {
            this._piezo(3136, 0.04, 0, 0.1);
            this._piezo(4186, 0.05, 0.045, 0.1);
          }
        } else {
          next.push(v);
        }
      }
      this.victims = next;

      if (missedPos !== -1) {
        this.misses++;
        this.status = 'splat';
        this.splat = { pos: missedPos, timer: 0 };
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1320, 0.1, 0.09, 0.13);
        this._piezo(880, 0.18, 0.2, 0.14);
        return;
      }

      this._piezo(1560, 0.014, 0, 0.035);

      this.spawnCd--;
      const maxV = this.mode === 'GAME_B' ? 4 : 3;
      if (this.spawnCd <= 0 && this.victims.length < maxV) {
        if (!this.victims.some((v) => v.step <= 2)) {
          this.victims.push({ step: 0 });
          this.spawnCd = this.mode === 'GAME_B' ? (3 + Math.floor(Math.random() * 2)) : (4 + Math.floor(Math.random() * 2));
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

        if (this.status === 'splat' && this.splat) {
          this.splat.timer += dt;
          if (this.splat.timer >= 850) {
            this.splat = null;
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1175, 0.2, 0.15, 0.14);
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
      ctx.fillStyle = '#9aa99e';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        trampPos: this.trampPos, victims: this.victims, splat: this.splat,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 280) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#9aa99e';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        trampPos: 0,
        victims: [{ step: 1 }, { step: 5 }, { step: 9 }],
        splat: null, score: 42, misses: 0, mode: 'GAME_A', status: 'playing', blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('fire', ctx, st)) return;
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#c0ccc2'); g.addColorStop(1, '#96a499');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Burning building left (curved silhouette like RC-04)
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(0, 26); ctx.lineTo(54, 26); ctx.lineTo(74, 270); ctx.lineTo(0, 270); ctx.closePath();
      ctx.fill();
      // Windows
      ctx.fillStyle = '#96a499';
      for (let i = 0; i < 4; i++) ctx.fillRect(22 + i * 4, 52 + i * 48, 18, 22);

      // Flame burst at top window
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(56, 46);
      ctx.lineTo(st.blinkOn ? 116 : 98, 36);
      ctx.lineTo(90, 56);
      ctx.lineTo(st.blinkOn ? 132 : 112, 62);
      ctx.lineTo(84, 70);
      ctx.lineTo(62, 64);
      ctx.closePath();
      ctx.fill();

      // Ground line
      ctx.fillRect(0, 268, VW, 6);

      // Ambulance right
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(392, 186); ctx.lineTo(446, 186); ctx.lineTo(458, 240); ctx.lineTo(392, 240); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b4c1b7';
      ctx.fillRect(410, 198, 22, 24);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(419, 199, 5, 22);
      ctx.fillRect(411, 207, 20, 5);
      // Wheels
      ctx.beginPath(); ctx.arc(406, 252, 11, 0, Math.PI * 2); ctx.arc(440, 252, 11, 0, Math.PI * 2); ctx.fill();

      // Ghost arc positions
      ctx.fillStyle = LCD_GHOST;
      ARC.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill(); });

      // Active victims
      st.victims.forEach((v) => {
        const p = ARC[v.step];
        if (!p) return;
        this._drawVictim(ctx, p.x, p.y, v.step % 3);
      });

      // Firemen + trampoline
      TRAMP_X.forEach((x, idx) => {
        const on = idx === st.trampPos;
        this._drawFiremen(ctx, x, 214, on);
      });

      // Splat
      if (st.splat) {
        const sx = TRAMP_X[st.splat.pos];
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(sx - 20, 254, 40, 10);
        ctx.fillRect(sx - 12, 246, 24, 10);
      }

      // Score & mode
      this._drawScore(ctx, st.score);
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 82, 256);

      // Miss icons
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = st.misses > 0 ? LCD_INK : LCD_GHOST;
      ctx.fillText('MISS', 180, 44);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < st.misses ? LCD_INK : LCD_GHOST;
        ctx.beginPath(); ctx.arc(224 + i * 20, 40, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawVictim(ctx, x, y, pose) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(pose * 0.9 - 0.5);
      ctx.fillStyle = LCD_INK; ctx.strokeStyle = LCD_INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -10, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -5); ctx.lineTo(0, 6);
      ctx.moveTo(-10, -2); ctx.lineTo(0, -1); ctx.lineTo(10, -5);
      ctx.moveTo(0, 6); ctx.lineTo(-8, 13);
      ctx.moveTo(0, 6); ctx.lineTo(8, 11);
      ctx.stroke();
      ctx.restore();
    }

    _drawFiremen(ctx, cx, y, active) {
      const col = active ? LCD_INK : LCD_GHOST;
      ctx.save();
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 4;
      // Trampoline sheet
      ctx.beginPath(); ctx.moveTo(cx - 28, y); ctx.lineTo(cx + 28, y); ctx.stroke();
      // Left & right firemen
      [-36, 36].forEach((dx) => {
        ctx.beginPath(); ctx.arc(cx + dx, y - 16, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + dx, y - 10); ctx.lineTo(cx + dx, y + 18);
        ctx.moveTo(cx + dx, y - 2); ctx.lineTo(cx + (dx < 0 ? -24 : 24), y);
        ctx.moveTo(cx + dx, y + 18); ctx.lineTo(cx + dx - 8, y + 38);
        ctx.moveTo(cx + dx, y + 18); ctx.lineTo(cx + dx + 8, y + 38);
        ctx.stroke();
      });
      ctx.restore();
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) {
        this._drawDigit(ctx, 376 + i * 28, 22, s[i]);
      }
    }

    _drawDigit(ctx, x, y, ch) {
      const segs = ch === ' ' ? null : SEG_MAP[ch];
      const w = 18, h = 15, t = 4;
      const draw = (idx, rx, ry, rw, rh) => {
        ctx.fillStyle = segs && segs[idx] ? LCD_INK : LCD_SHADOW;
        ctx.fillRect(rx, ry, rw, rh);
      };
      draw(0, x + t, y, w - t, t);
      draw(1, x + w, y + t, t, h - t);
      draw(2, x + w, y + h + t, t, h - t);
      draw(3, x + t, y + 2 * h, w - t, t);
      draw(4, x, y + h + t, t, h - t);
      draw(5, x, y + t, t, h - t);
      draw(6, x + t, y + h, w - t, t);
    }
  }

  window.FireGame = FireGame;
})();
