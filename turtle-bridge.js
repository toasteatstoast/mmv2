/* ==========================================================================
   Nintendo Game & Watch: TURTLE BRIDGE (Wide Screen, TL-28, 1982)
   - Blue sky & river wide screen. Hop across 5 floating turtles (positions
     1..5) from the LEFT cliff (0, pickup package) to the RIGHT cliff (6,
     deliver package for +3, return empty for +1 pickup).
   - Fish swim under the turtles — when a fish rises beneath a turtle, it
     DIVES! Stand on a diving turtle = splash (miss).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.14)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const POS_X = [56, 118, 178, 240, 302, 362, 424]; // 0=left cliff, 1..5=turtles, 6=right cliff
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class TurtleBridgeGame {
    constructor() {
      this.screenEl = document.getElementById('screen-turtle-bridge');
      this.canvas = document.getElementById('tb-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('tb-start-overlay');
      this.overlayMsg = document.getElementById('tb-overlay-msg');
      this.btnA = document.getElementById('btn-tb-gamea');
      this.btnB = document.getElementById('btn-tb-gameb');
      this.btnT = document.getElementById('btn-tb-time');
      this.btnLeft = document.getElementById('btn-tb-left');
      this.btnRight = document.getElementById('btn-tb-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('tb_best') || '0', 10) || 0;
      this.misses = 0;
      this.pos = 0;
      this.carrying = true;
      // 5 turtles: state 0=surface, 1=warn (fish below), 2=diving
      this.turtles = [0, 0, 0, 0, 0];
      this.fish = [0, 1, 0, 0, 1];
      this.splash = null;
      this.beatAccum = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-turtle-bridge-preview');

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
          this._move(rx < 0.5 ? -1 : 1);
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-tb-start-a');
      const sb = document.getElementById('btn-tb-start-b');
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

    _addScore(pts) {
      const prev = this.score;
      this.score = Math.min(999, this.score + pts);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('tb_best', String(this.highScore));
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

    _move(dir) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing') return;
      const next = Math.max(0, Math.min(6, this.pos + dir));
      if (next === this.pos) return;
      this.pos = next;
      // Check if hopping onto a diving turtle
      if (this.pos >= 1 && this.pos <= 5 && this.turtles[this.pos - 1] === 2) {
        this._triggerSplash();
        return;
      }
      // Delivery & pickup
      if (this.pos === 6 && this.carrying) {
        this.carrying = false;
        if (!this._addScore(3)) { this._piezo(2637, 0.04, 0, 0.1); this._piezo(3520, 0.06, 0.05, 0.11); }
      } else if (this.pos === 0 && !this.carrying) {
        this.carrying = true;
        if (!this._addScore(1)) this._piezo(2350, 0.035, 0, 0.09);
      } else {
        this._piezo(2000, 0.018, 0, 0.06);
      }
    }

    _triggerSplash() {
      this.misses++;
      this.status = 'splash';
      this.splash = { pos: this.pos, timer: 0 };
      this._piezo(1760, 0.08, 0, 0.13);
      this._piezo(1200, 0.12, 0.09, 0.13);
      this._piezo(820, 0.18, 0.21, 0.14);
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
      this.score = 0; this.misses = 0; this.pos = 0; this.carrying = true;
      this.turtles = [0, 0, 0, 0, 0];
      this.fish = [0, 1, 0, 0, 0];
      this.splash = null; this.beatAccum = 0;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.splash = null;
      this.turtles = [0, 1, 0, 2, 0]; this.pos = 2; this.carrying = true;
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 620;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 300 : 380, (isB ? 560 : 680) - (this.score % 100) * 1.8);
    }

    _step() {
      const diveChance = this.mode === 'GAME_B' ? 0.34 : 0.22;
      for (let i = 0; i < 5; i++) {
        if (this.turtles[i] === 2) {
          this.turtles[i] = 0;
          this.fish[i] = 0;
        } else if (this.turtles[i] === 1) {
          this.turtles[i] = 2;
        } else if (this.fish[i]) {
          this.turtles[i] = 1;
        } else if (Math.random() < diveChance) {
          this.fish[i] = 1;
        }
      }

      if (this.status === 'time') {
        this.pos = (this.pos + 1) % 7;
        return;
      }

      if (this.pos >= 1 && this.pos <= 5 && this.turtles[this.pos - 1] === 2) {
        this._triggerSplash();
        return;
      }
      this._piezo(1500, 0.014, 0, 0.03);
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this.blinkClock += dt;

        if (this.status === 'splash' && this.splash) {
          this.splash.timer += dt;
          if (this.splash.timer >= 850) {
            this.splash = null;
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1175, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.pos = this.carrying ? 0 : 6;
              this.turtles = [0, 0, 0, 0, 0];
              this.fish = [0, 0, 0, 0, 0];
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
      ctx.fillStyle = '#4f85a6';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        pos: this.pos, carrying: this.carrying, turtles: this.turtles, fish: this.fish,
        splash: this.splash, score: this.score, misses: this.misses, mode: this.mode
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#4f85a6';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        pos: 2, carrying: true, turtles: [0, 0, 2, 0, 1], fish: [0, 0, 1, 0, 1],
        splash: null, score: 84, misses: 0, mode: 'GAME_A'
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('turtle-bridge', ctx, st)) return;
      // Sky
      ctx.fillStyle = '#b9cbd6';
      ctx.fillRect(0, 0, VW, 178);
      // Clouds
      ctx.fillStyle = '#dde7ed';
      [[150, 74], [240, 92], [338, 66]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.ellipse(x, y, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
      });
      // Water
      ctx.fillStyle = '#4f85a6';
      ctx.fillRect(0, 178, VW, 122);
      ctx.fillStyle = '#2d5873';
      ctx.fillRect(0, 266, VW, 34);

      // Left & right cliffs
      ctx.fillStyle = '#705841';
      ctx.fillRect(0, 118, 86, 182);
      ctx.fillRect(394, 118, 86, 182);
      ctx.fillStyle = '#387645';
      ctx.fillRect(0, 108, 88, 16);
      ctx.fillRect(392, 108, 88, 16);

      // Receiver guy on right cliff
      this._drawPerson(ctx, 446, 86, false, 1);

      // 5 Turtles & fish
      for (let i = 0; i < 5; i++) {
        const tx = POS_X[i + 1];
        const state = st.turtles[i];
        const ty = state === 2 ? 216 : (state === 1 ? 190 : 178);
        this._drawTurtle(ctx, tx, ty, state === 2);
        if (st.fish[i]) {
          ctx.fillStyle = LCD_INK;
          ctx.beginPath(); ctx.ellipse(tx, 240, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(tx + 8, 240); ctx.lineTo(tx + 16, 234); ctx.lineTo(tx + 16, 246); ctx.closePath(); ctx.fill();
        }
      }

      // Courier
      if (st.splash) {
        ctx.fillStyle = '#eef6fb';
        ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
        ctx.fillText('SPLASH!', POS_X[st.splash.pos], 164);
      } else {
        const px = POS_X[st.pos];
        const py = (st.pos === 0 || st.pos === 6) ? 86 : 138;
        this._drawPerson(ctx, px, py, st.carrying, st.carrying ? 1 : -1);
      }

      // Score & mode
      this._drawScore(ctx, st.score);
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 12, 286);

      // Miss dots
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < st.misses ? LCD_INK : LCD_GHOST;
        ctx.beginPath(); ctx.arc(38 + i * 20, 26, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawTurtle(ctx, x, y, diving) {
      ctx.save(); ctx.translate(x, y); if (diving) ctx.rotate(0.55);
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0); ctx.fill();
      ctx.fillRect(-16, 0, 32, 6);
      ctx.beginPath(); ctx.arc(20, -2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-14, 6, 6, 7); ctx.fillRect(8, 6, 6, 7);
      ctx.restore();
    }

    _drawPerson(ctx, x, y, pkg, dir) {
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = LCD_INK; ctx.strokeStyle = LCD_INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -14, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(0, 10);
      ctx.moveTo(0, 10); ctx.lineTo(-9, 24);
      ctx.moveTo(0, 10); ctx.lineTo(9, 24);
      ctx.moveTo(0, -2); ctx.lineTo(dir * 14, -4);
      ctx.stroke();
      if (pkg) ctx.fillRect(dir * 10 - 6, -16, 14, 11);
      ctx.restore();
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) this._drawDigit(ctx, 188 + i * 28, 18, s[i]);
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

  window.TurtleBridgeGame = TurtleBridgeGame;
})();
