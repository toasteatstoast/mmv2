/* ==========================================================================
   Nintendo Game & Watch: HELMET (Gold Series, CN-07, 1981)
   - Burgundy/silver LCD: Run from the left doorway (pos 0) across 5 tool
     lanes (1..5) to enter the right shed door (pos 6) when OPEN (+3)!
   - Falling tools (hammers, wrenches, buckets, screwdrivers) drop down the
     5 lanes. Getting hit = 1 miss (3 misses = Game Over; 200/500 clear).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.05)';
  const POS_X = [64, 126, 184, 242, 300, 358, 418]; // 0=left door, 1..5=hazard lanes, 6=right shed
  const TOOL_Y = [66, 114, 162, 210]; // row 3 hits player head!
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class HelmetGame {
    constructor() {
      this.screenEl = document.getElementById('screen-helmet');
      this.canvas = document.getElementById('hm-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('hm-start-overlay');
      this.overlayMsg = document.getElementById('hm-overlay-msg');
      this.btnA = document.getElementById('btn-hm-gamea');
      this.btnB = document.getElementById('btn-hm-gameb');
      this.btnT = document.getElementById('btn-hm-time');
      this.btnLeft = document.getElementById('btn-hm-left');
      this.btnRight = document.getElementById('btn-hm-right');

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('hm_best') || '0', 10) || 0;
      this.misses = 0;
      this.pos = 0;
      this.doorOpen = true;
      this.doorTimer = 0;
      this.tools = []; // { lane: 0..4, row: 0..3, kind: 0..2 }
      this.bonk = null;
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-helmet-preview');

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
      const sa = document.getElementById('btn-hm-start-a');
      const sb = document.getElementById('btn-hm-start-b');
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
        localStorage.setItem('hm_best', String(this.highScore));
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
      if (next === 6 && !this.doorOpen) {
        this._piezo(900, 0.03, 0, 0.06); // door shut!
        return;
      }
      if (next === this.pos) return;
      this.pos = next;
      if (this.pos === 6 && this.doorOpen) {
        if (!this._addScore(3)) {
          this._piezo(2637, 0.04, 0, 0.1);
          this._piezo(3520, 0.055, 0.045, 0.11);
        }
        this.pos = 0;
      } else {
        this._piezo(2150, 0.018, 0, 0.06);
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
      this.score = 0; this.misses = 0; this.pos = 0;
      this.doorOpen = true; this.doorTimer = 0;
      this.tools = [{ lane: 2, row: 0, kind: 0 }];
      this.bonk = null; this.beatAccum = 0; this.spawnCd = 1;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.bonk = null;
      this.tools = [{ lane: 1, row: 1, kind: 0 }, { lane: 3, row: 0, kind: 1 }];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 560;
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 210 : 270, (isB ? 440 : 540) - (this.score % 100) * 1.5);
    }

    _step() {
      // Toggle right shed door periodically
      this.doorTimer++;
      const doorPeriod = this.mode === 'GAME_B' ? 6 : 8;
      if (this.doorTimer >= doorPeriod) {
        this.doorTimer = 0;
        this.doorOpen = !this.doorOpen;
      }

      if (this.status === 'time') {
        this.pos = (this.pos + 1) % 6;
        this.tools.forEach((t) => { t.row = (t.row + 1) % 4; });
        return;
      }

      let hit = false;
      const next = [];
      for (const t of this.tools) {
        t.row++;
        if (t.row >= 3) {
          if (this.pos === t.lane + 1) {
            hit = true;
          } else {
            this._addScore(1);
          }
        } else {
          next.push(t);
        }
      }
      this.tools = next;

      if (hit) {
        this.misses++;
        this.status = 'bonk';
        this.bonk = { pos: this.pos, timer: 0 };
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1100, 0.12, 0.09, 0.13);
        this._piezo(760, 0.18, 0.2, 0.14);
        return;
      }

      this._piezo(1550, 0.015, 0, 0.035);

      this.spawnCd--;
      const maxT = this.mode === 'GAME_B' ? 5 : 3;
      if (this.spawnCd <= 0 && this.tools.length < maxT) {
        const lane = Math.floor(Math.random() * 5);
        if (!this.tools.some((t) => t.lane === lane && t.row === 0)) {
          this.tools.push({ lane, row: 0, kind: Math.floor(Math.random() * 3) });
          this.spawnCd = this.mode === 'GAME_B' ? 1 : (1 + (Math.random() < 0.5 ? 0 : 1));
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

        if (this.status === 'bonk' && this.bonk) {
          this.bonk.timer += dt;
          if (this.bonk.timer >= 850) {
            this.bonk = null;
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1175, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.pos = 0; this.tools = [];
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
        pos: this.pos, doorOpen: this.doorOpen, tools: this.tools, bonk: this.bonk,
        score: this.score, misses: this.misses, mode: this.mode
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
        pos: 0, doorOpen: true,
        tools: [{ lane: 1, row: 1, kind: 0 }, { lane: 3, row: 1, kind: 1 }],
        bonk: null, score: 89, misses: 0, mode: 'GAME_A'
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('helmet', ctx, st)) return;
      const g = ctx.createLinearGradient(0, 0, VW, VH);
      g.addColorStop(0, '#c0ccc2'); g.addColorStop(1, '#96a499');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // Green trees behind right shed
      ctx.fillStyle = '#6da338';
      ctx.beginPath(); ctx.moveTo(410, 146); ctx.lineTo(436, 84); ctx.lineTo(462, 146); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(444, 152); ctx.lineTo(466, 98); ctx.lineTo(486, 152); ctx.closePath(); ctx.fill();

      // Left building + orange balconies
      ctx.fillStyle = '#c4862d';
      [68, 114, 160].forEach((y) => { ctx.fillRect(0, y, 42, 6); ctx.fillRect(0, y + 6, 42, 14); });
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 200, 42, 58);
      ctx.fillStyle = '#b4c1b7';
      ctx.fillRect(6, 208, 28, 46);

      // Right shed + opening/closing door
      ctx.fillStyle = '#2d3331';
      ctx.beginPath(); ctx.moveTo(394, 166); ctx.lineTo(480, 142); ctx.lineTo(480, 258); ctx.lineTo(394, 258); ctx.closePath(); ctx.fill();
      ctx.fillStyle = st.doorOpen ? '#b4c1b7' : LCD_INK;
      ctx.fillRect(408, 198, 36, 56);
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText(st.doorOpen ? 'OPEN' : 'SHUT', 426, 190);

      // Dirt ground line
      ctx.fillStyle = '#9c6e2f';
      ctx.fillRect(0, 256, VW, 10);

      // Ghost tool positions
      ctx.fillStyle = LCD_GHOST;
      for (let l = 0; l < 5; l++) {
        for (let r = 0; r < 4; r++) {
          ctx.fillRect(POS_X[l + 1] - 10, TOOL_Y[r] - 7, 20, 14);
        }
      }

      // Falling tools
      st.tools.forEach((t) => this._drawTool(ctx, POS_X[t.lane + 1], TOOL_Y[t.row], t.kind));

      // Player
      if (st.bonk) {
        ctx.fillStyle = LCD_INK;
        ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
        ctx.fillText('BONK!', POS_X[st.bonk.pos], 196);
        this._drawWorker(ctx, POS_X[st.bonk.pos], 230, true);
      } else {
        this._drawWorker(ctx, POS_X[st.pos], 226, false);
      }

      // Score & mode
      this._drawScore(ctx, st.score);
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 56, 286);

      // Miss dots
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < st.misses ? LCD_INK : LCD_GHOST;
        ctx.beginPath(); ctx.arc(366 + i * 20, 34, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawTool(ctx, x, y, kind) {
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = LCD_INK;
      if (kind === 0) {
        // Bucket
        ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(10, -8); ctx.lineTo(7, 9); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill();
      } else if (kind === 1) {
        // Screwdriver / hammer
        ctx.fillRect(-14, -2, 20, 4);
        ctx.fillRect(4, -6, 10, 12);
      } else {
        // Wrench
        ctx.fillRect(-12, -3, 24, 6);
        ctx.beginPath(); ctx.arc(-12, 0, 6, 0, Math.PI * 2); ctx.arc(12, 0, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawWorker(ctx, x, y, dizzy) {
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = LCD_INK; ctx.strokeStyle = LCD_INK; ctx.lineWidth = 4;
      // Helmet + head
      ctx.beginPath(); ctx.arc(0, -14, 8, Math.PI, 0); ctx.fill();
      ctx.fillRect(-10, -15, 20, 3);
      ctx.beginPath(); ctx.arc(0, -9, 5, 0, Math.PI * 2); ctx.fill();
      // Body & running legs
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.lineTo(0, 12);
      ctx.moveTo(0, 12); ctx.lineTo(-8, 28);
      ctx.moveTo(0, 12); ctx.lineTo(8, 28);
      ctx.moveTo(0, 0); ctx.lineTo(dizzy ? -12 : 10, -4);
      ctx.stroke();
      ctx.restore();
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) this._drawDigit(ctx, 184 + i * 28, 20, s[i]);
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

  window.HelmetGame = HelmetGame;
})();
