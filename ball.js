/* ==========================================================================
   Nintendo Game & Watch: BALL (Silver Series, AC-01, 1980)
   - The very first Game & Watch! Juggle balls by shifting Mr. Game & Watch's
     arms LEFT / RIGHT between 3 positions (0=outer, 1=mid, 2=inner).
   - Game A: 2 balls (outer + inner arcs). Game B: 3 balls (all 3 arcs)!
   - 3 misses = Game Over (or classic 200/500 clear misses).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.14)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const ARM_L = [108, 148, 186];
  const ARM_R = [372, 332, 294];
  const ARC_SPECS = [
    { rx: 132, ry: 132, cy: 196, armIdx: 0 }, // outer
    { rx: 92, ry: 100, cy: 196, armIdx: 1 },  // middle (Game B)
    { rx: 54, ry: 68, cy: 196, armIdx: 2 }    // inner
  ];
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class BallGame {
    constructor() {
      this.screenEl = document.getElementById('screen-ball');
      this.canvas = document.getElementById('bl-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('bl-start-overlay');
      this.overlayMsg = document.getElementById('bl-overlay-msg');
      this.btnA = document.getElementById('btn-bl-gamea');
      this.btnB = document.getElementById('btn-bl-gameb');
      this.btnT = document.getElementById('btn-bl-time');
      this.btnLeft = document.getElementById('btn-bl-left');
      this.btnRight = document.getElementById('btn-bl-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('bl_best') || '0', 10) || 0;
      this.misses = 0;
      this.armPos = 0; // 0=outer, 1=mid, 2=inner
      this.balls = []; // { arc: 0..2, pos: 0..6, dir: 1|-1 }
      this.crash = null;
      this.beatAccum = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-ball-preview');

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
      const sa = document.getElementById('btn-bl-start-a');
      const sb = document.getElementById('btn-bl-start-b');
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
      // Left button shifts hands outward (toward 0), Right shifts inward (toward 2)
      const next = Math.max(0, Math.min(2, this.armPos + dir));
      if (next !== this.armPos) { this.armPos = next; this._piezo(2350, 0.018, 0, 0.06); }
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

    _initBalls(mode) {
      if (mode === 'GAME_B') {
        return [
          { arc: 0, pos: 0, dir: 1 },
          { arc: 1, pos: 3, dir: -1 },
          { arc: 2, pos: 5, dir: 1 }
        ];
      }
      return [
        { arc: 0, pos: 0, dir: 1 },
        { arc: 2, pos: 4, dir: -1 }
      ];
    }

    startGame(mode = 'GAME_A') {
      this.mode = mode === 'GAME_B' ? 'GAME_B' : 'GAME_A';
      this.status = 'playing';
      this.score = 0; this.misses = 0; this.armPos = 0;
      this.balls = this._initBalls(this.mode);
      this.crash = null; this.beatAccum = 0;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.crash = null;
      this.balls = this._initBalls('GAME_B');
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 420;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 155 : 200, (isB ? 340 : 410) - (this.score % 100) * 1.2);
    }

    _ballXY(arcIdx, pos) {
      const a = ARC_SPECS[arcIdx];
      const t = pos / 6; // 0 = left hand, 6 = right hand
      const ang = Math.PI * (1 - t);
      return { x: 240 + Math.cos(ang) * a.rx, y: a.cy - Math.sin(ang) * a.ry };
    }

    _step() {
      if (this.status === 'time') {
        for (const b of this.balls) {
          b.pos += b.dir;
          if (b.pos <= 0 || b.pos >= 6) {
            this.armPos = ARC_SPECS[b.arc].armIdx;
            b.dir *= -1;
            b.pos = Math.max(0, Math.min(6, b.pos));
          }
        }
        return;
      }

      let crashed = null;
      for (const b of this.balls) {
        const nextPos = b.pos + b.dir;
        if (nextPos <= 0 || nextPos >= 6) {
          const clamped = nextPos <= 0 ? 0 : 6;
          const needArm = ARC_SPECS[b.arc].armIdx;
          if (this.armPos === needArm) {
            b.pos = clamped;
            b.dir *= -1;
            const prev = this.score;
            this.score = Math.min(999, this.score + 1);
            if (this.score > this.highScore) {
              this.highScore = this.score;
              localStorage.setItem('bl_best', String(this.highScore));
              if (window.updateMenuStats) window.updateMenuStats();
            }
            if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
              if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
              this.misses = 0;
              [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
            } else {
              this._piezo(2600 + b.arc * 320, 0.03, 0, 0.09);
            }
          } else {
            crashed = { side: clamped === 0 ? -1 : 1, arc: b.arc };
            b.pos = clamped;
            b.dir *= -1;
          }
        } else {
          b.pos = nextPos;
        }
      }

      if (crashed) {
        this.misses++;
        this.status = 'crash';
        this.crash = { ...crashed, timer: 0 };
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1320, 0.1, 0.09, 0.13);
        this._piezo(880, 0.18, 0.2, 0.14);
        return;
      }

      this._piezo(1450, 0.012, 0, 0.03);
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this.blinkClock += dt;

        if (this.status === 'crash' && this.crash) {
          this.crash.timer += dt;
          if (this.crash.timer >= 850) {
            this.crash = null;
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1175, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.balls = this._initBalls(this.mode);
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
      ctx.fillStyle = '#c9be9e';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        armPos: this.armPos, balls: this.balls, crash: this.crash,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#c9be9e';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        armPos: 0,
        balls: [{ arc: 0, pos: 1 }, { arc: 1, pos: 3 }, { arc: 2, pos: 5 }],
        crash: null, score: 120, misses: 0, mode: 'GAME_B', status: 'playing'
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('ball', ctx, st)) return;
      // Classic warm beige/tan Ball LCD backing
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#dfd4b5'); g.addColorStop(1, '#c3b694');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Subtle side notches (classic AC-01 bezel shape)
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 0, 14, VH);
      ctx.fillRect(VW - 14, 0, 14, VH);

      // Ghost ball arcs
      ctx.fillStyle = LCD_GHOST;
      for (let a = 0; a < 3; a++) {
        for (let p = 0; p <= 6; p++) {
          const pt = this._ballXY(a, p);
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Active balls
      ctx.fillStyle = LCD_INK;
      st.balls.forEach((b) => {
        const pt = this._ballXY(b.arc, b.pos);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2); ctx.fill();
      });

      // Mr. Game & Watch juggler center
      this._drawJuggler(ctx, st.armPos);

      // Crash text
      if (st.crash) {
        ctx.fillStyle = LCD_INK;
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = st.crash.side < 0 ? 'left' : 'right';
        ctx.fillText('CRASH!', st.crash.side < 0 ? 32 : VW - 32, 258);
      }

      // Score & mode
      this._drawScore(ctx, st.score);
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 28, 282);

      // Miss dots
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < st.misses ? LCD_INK : LCD_GHOST;
        ctx.beginPath(); ctx.arc(46 + i * 20, 32, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawJuggler(ctx, armPos) {
      const lx = ARM_L[armPos], rx = ARM_R[armPos];
      ctx.save();
      ctx.fillStyle = LCD_INK; ctx.strokeStyle = LCD_INK;
      // Head
      ctx.beginPath(); ctx.arc(240, 178, 16, 0, Math.PI * 2); ctx.fill();
      // Classic eyes
      ctx.fillStyle = '#d3c7a7';
      ctx.beginPath(); ctx.arc(234, 176, 3.5, 0, Math.PI * 2); ctx.arc(246, 176, 3.5, 0, Math.PI * 2); ctx.fill();
      // Torso
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(240, 214, 16, 0, Math.PI * 2); ctx.fill();
      // Legs
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(232, 226); ctx.lineTo(214, 260); ctx.lineTo(202, 258);
      ctx.moveTo(248, 226); ctx.lineTo(266, 260); ctx.lineTo(278, 258);
      ctx.stroke();

      // Active arms & cupped hands
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(226, 206); ctx.lineTo(lx + 18, 220); ctx.lineTo(lx, 198);
      ctx.moveTo(254, 206); ctx.lineTo(rx - 18, 220); ctx.lineTo(rx, 198);
      ctx.stroke();
      // Catching palms
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lx - 14, 194); ctx.lineTo(lx + 14, 194);
      ctx.moveTo(rx - 14, 194); ctx.lineTo(rx + 14, 194);
      ctx.stroke();
      ctx.restore();
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) this._drawDigit(ctx, 368 + i * 28, 20, s[i]);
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

  window.BallGame = BallGame;
})();
