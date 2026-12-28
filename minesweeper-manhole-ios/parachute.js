/* ==========================================================================
   Nintendo Game & Watch: PARACHUTE (Wide Screen, PR-21, 1981)
   - Brown/gold LCD classic: Helicopter top-right drops parachutists across
     3 columns toward shark-infested water. Move the rowboat LEFT / RIGHT
     across 3 positions to catch them (+1 each). 3 misses = Game Over.
   - Game B adds palm-tree snags on the left lane & faster drops!
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const BOAT_X = [120, 240, 360];
  const LANE_Y = [78, 126, 174, 222]; // 4 vertical descent steps -> row 3 is catch height!
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class ParachuteGame {
    constructor() {
      this.screenEl = document.getElementById('screen-parachute');
      this.canvas = document.getElementById('pr-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('pr-start-overlay');
      this.overlayMsg = document.getElementById('pr-overlay-msg');
      this.btnA = document.getElementById('btn-pr-gamea');
      this.btnB = document.getElementById('btn-pr-gameb');
      this.btnT = document.getElementById('btn-pr-time');
      this.btnLeft = document.getElementById('btn-pr-left');
      this.btnRight = document.getElementById('btn-pr-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('pr_best') || '0', 10) || 0;
      this.misses = 0;
      this.boatPos = 1; // 0, 1, 2
      this.jumpers = []; // { lane: 0..2, row: 0..3, snagged: 0 }
      this.splash = null; // { lane, timer }
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-parachute-preview');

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
          this.boatPos = rx < 0.34 ? 0 : (rx < 0.67 ? 1 : 2);
          this._piezo(2200, 0.018, 0, 0.06);
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-pr-start-a');
      const sb = document.getElementById('btn-pr-start-b');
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
      const next = Math.max(0, Math.min(2, this.boatPos + dir));
      if (next !== this.boatPos) { this.boatPos = next; this._piezo(2250, 0.018, 0, 0.06); }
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
      this.score = 0; this.misses = 0; this.boatPos = 1;
      this.jumpers = [{ lane: 2, row: 0, snagged: 0 }];
      this.splash = null; this.beatAccum = 0; this.spawnCd = 2;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.splash = null;
      this.jumpers = [{ lane: 0, row: 1, snagged: 0 }, { lane: 2, row: 0, snagged: 0 }];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 600;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 220 : 280, (isB ? 480 : 590) - (this.score % 100) * 1.9 - Math.floor(this.score / 100) * 20);
    }

    _step() {
      if (this.status === 'time') {
        for (const j of this.jumpers) {
          j.row++;
          if (j.row >= 3) { this.boatPos = j.lane; j.row = 0; j.lane = Math.floor(Math.random() * 3); }
        }
        return;
      }

      let missedLane = -1;
      const next = [];
      for (const j of this.jumpers) {
        if (j.snagged > 0) { j.snagged--; next.push(j); continue; }
        j.row++;
        // Game B palm tree snag on lane 0, row 1!
        if (this.mode === 'GAME_B' && j.lane === 0 && j.row === 1 && Math.random() < 0.25) {
          j.snagged = 1;
        }
        if (j.row >= 3) {
          if (j.lane === this.boatPos) {
            const prev = this.score;
            this.score = Math.min(999, this.score + 1);
            if (this.score > this.highScore) {
              this.highScore = this.score;
              localStorage.setItem('pr_best', String(this.highScore));
              if (window.updateMenuStats) window.updateMenuStats();
            }
            if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
              if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
              this.misses = 0;
              [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
            } else {
              this._piezo(2637, 0.035, 0, 0.1);
              this._piezo(3520, 0.045, 0.04, 0.1);
            }
          } else {
            missedLane = j.lane;
          }
        } else {
          next.push(j);
        }
      }
      this.jumpers = next;

      if (missedLane !== -1) {
        this.misses++;
        this.status = 'splash';
        this.splash = { lane: missedLane, timer: 0 };
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1320, 0.1, 0.09, 0.13);
        this._piezo(880, 0.18, 0.2, 0.14);
        return;
      }

      this._piezo(1640, 0.016, 0, 0.04);

      this.spawnCd--;
      const maxJ = this.mode === 'GAME_B' ? 4 : 3;
      if (this.spawnCd <= 0 && this.jumpers.length < maxJ) {
        const lane = Math.floor(Math.random() * 3);
        if (!this.jumpers.some((j) => j.lane === lane && j.row <= 0)) {
          this.jumpers.push({ lane, row: 0, snagged: 0 });
          this.spawnCd = this.mode === 'GAME_B' ? 1 + (Math.random() < 0.5 ? 0 : 1) : 2;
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

        if (this.status === 'splash' && this.splash) {
          this.splash.timer += dt;
          if (this.splash.timer >= 900) {
            this.splash = null;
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
        boatPos: this.boatPos, jumpers: this.jumpers, splash: this.splash,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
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
        boatPos: 1,
        jumpers: [{ lane: 0, row: 1 }, { lane: 1, row: 2 }, { lane: 2, row: 0 }],
        splash: null, score: 42, misses: 0, mode: 'GAME_A', status: 'playing', blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('parachute', ctx, st)) return;
      // LCD backing
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#c2cec4'); g.addColorStop(1, '#98a69b');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Blue water band & waves
      ctx.fillStyle = '#4f99b3';
      ctx.fillRect(0, 240, VW, 60);
      ctx.strokeStyle = '#256c86'; ctx.lineWidth = 2.5;
      for (let wx = 0; wx < VW; wx += 48) {
        ctx.beginPath(); ctx.moveTo(wx, 242); ctx.quadraticCurveTo(wx + 24, 232, wx + 48, 242); ctx.stroke();
      }

      // Palm tree on left island
      ctx.fillStyle = '#703d1f';
      ctx.fillRect(36, 132, 16, 110);
      ctx.fillStyle = '#2d8538';
      ctx.beginPath();
      ctx.ellipse(48, 126, 46, 16, -0.25, 0, Math.PI * 2);
      ctx.ellipse(26, 132, 34, 14, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Helicopter top-right
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(390, 24, 62, 22);
      ctx.fillRect(366, 30, 28, 7);
      ctx.fillRect(392, 16, 58, 4);
      ctx.fillRect(420, 16, 4, 10);

      // Faint ghost jumpers
      for (let l = 0; l < 3; l++) {
        for (let r = 0; r < 3; r++) this._drawParachutist(ctx, BOAT_X[l], LANE_Y[r], LCD_GHOST, false);
      }

      // Active score / live clock
      if (st.status === 'time') {
        const now = new Date();
        this._drawSevenSeg(ctx, String(now.getHours()).padStart(2, '0'), 22, 18, 16, 28, LCD_INK);
        if (st.blinkOn) { ctx.fillStyle = LCD_INK; ctx.fillRect(66, 24, 4, 4); ctx.fillRect(66, 36, 4, 4); }
        this._drawSevenSeg(ctx, String(now.getMinutes()).padStart(2, '0'), 76, 18, 16, 28, LCD_INK);
      } else {
        this._drawSevenSeg(ctx, '8888', 22, 18, 16, 28, LCD_GHOST);
        this._drawSevenSeg(ctx, String(st.score).padStart(4, ' '), 22, 18, 16, 28, LCD_INK);
      }

      // Miss icons right
      ctx.font = 'bold 11px monospace'; ctx.fillStyle = LCD_INK;
      ctx.fillText('MISS', 346, 212);
      for (let m = 0; m < st.misses && m < 3; m++) {
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(386 + m * 22, 200, 14, 14);
      }

      // Active jumpers
      for (const j of st.jumpers) {
        this._drawParachutist(ctx, BOAT_X[j.lane] + 2, LANE_Y[j.row] + 2, LCD_SHADOW, false);
        this._drawParachutist(ctx, BOAT_X[j.lane], LANE_Y[j.row], LCD_INK, true);
      }

      // Rowboat & catcher
      const bx = BOAT_X[st.boatPos];
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(bx - 36, 226); ctx.lineTo(bx + 36, 226);
      ctx.lineTo(bx + 26, 244); ctx.lineTo(bx - 26, 244);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(bx, 210, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(bx - 6, 216, 12, 12);

      // Shark fin splash on miss!
      if (st.splash) {
        const sx = BOAT_X[st.splash.lane];
        ctx.fillStyle = LCD_INK;
        ctx.beginPath();
        ctx.moveTo(sx - 12, 248); ctx.lineTo(sx + 2, 216); ctx.lineTo(sx + 16, 248);
        ctx.closePath(); ctx.fill();
      }

      // Bottom mode label
      ctx.fillStyle = LCD_INK; ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillText(st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A'), 18, 286);
    }

    _drawParachutist(ctx, x, y, fill) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      // Canopy
      ctx.beginPath(); ctx.arc(0, -14, 18, Math.PI, 0); ctx.closePath(); ctx.fill();
      // Lines
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, -14); ctx.lineTo(-3, 2);
      ctx.moveTo(16, -14); ctx.lineTo(3, 2);
      ctx.stroke();
      // Diver
      ctx.beginPath(); ctx.arc(0, 4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-4, 9, 8, 10);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-2, 18); ctx.lineTo(-8, 26); ctx.moveTo(2, 18); ctx.lineTo(8, 26); ctx.stroke();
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

  window.ParachuteGame = ParachuteGame;
})();
