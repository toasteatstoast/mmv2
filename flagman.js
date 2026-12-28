/* ==========================================================================
   Nintendo Game & Watch: FLAGMAN (Silver Series FL-02, 1980)
   - Authentic 1980 FL-02 gameplay!
     * Game A: Simon-style memory sequence! Flagman flashes a growing
       sequence of 1..4 (flags 1/2 raised above shoulders, legs/paddles 3/4
       kicked out). Repeat the exact sequence before the countdown bar empties!
       +1 per correct tap, +1 step added each cleared round.
     * Game B: Rapid-fire single-flag reaction test! Flagman flashes one
       number (1..4); tap it before the shrinking timer bar hits zero!
     * TIME mode: Live digital clock while Flagman waves flags happily.
   - 3 misses = Game Over. Keyboard: 1/2/3/4 or Q/W/A/S.
   ========================================================================== */
(function () {
  const VW = 480;
  const VH = 300;
  const LCD_INK = '#141715';
  const LCD_SHADOW = 'rgba(20, 23, 21, 0.14)';
  const LCD_GHOST = 'rgba(20, 23, 21, 0.055)';
  const FLAG_ORANGE = '#d95826';
  const FLAG_AMBER = '#e08b2c';
  const BAR_RED = '#c93a2b';

  // Distinct musical piezo frequencies for numbers 1, 2, 3, 4
  const FLAG_TONES = [2637, 3136, 2093, 1760];
  const SEG_MAP = {
    0: [1, 1, 1, 1, 1, 1, 0], 1: [0, 1, 1, 0, 0, 0, 0], 2: [1, 1, 0, 1, 1, 0, 1],
    3: [1, 1, 1, 1, 0, 0, 1], 4: [0, 1, 1, 0, 0, 1, 1], 5: [1, 0, 1, 1, 0, 1, 1],
    6: [1, 0, 1, 1, 1, 1, 1], 7: [1, 1, 1, 0, 0, 0, 0], 8: [1, 1, 1, 1, 1, 1, 1],
    9: [1, 1, 1, 1, 0, 1, 1]
  };

  class FlagmanGame {
    constructor() {
      this.screenEl = document.getElementById('screen-flagman');
      this.canvas = document.getElementById('fm-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.overlayEl = document.getElementById('fm-start-overlay');
      this.overlayMsg = document.getElementById('fm-overlay-msg');
      this.btnA = document.getElementById('btn-fm-gamea');
      this.btnB = document.getElementById('btn-fm-gameb');
      this.btnT = document.getElementById('btn-fm-time');
      this.padBtns = [0, 1, 2, 3].map((i) => document.getElementById(`btn-fm-${i}`));
      this.previewCanvas = document.getElementById('menu-flagman-preview');

      this.mode = 'GAME_A';
      this.status = 'idle'; // 'idle' | 'show' | 'input' | 'roundclear' | 'miss' | 'gameover' | 'time'
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('fm_best') || '0', 10) || 0;
      this.misses = 0;

      // Active pose shown on Flagman (-1 neutral, 0..3 corresponding to 1..4)
      this.activeFlag = -1;
      this.timerFrac = 1;
      this.sequence = [];
      this.showIdx = 0;
      this.showGap = false;
      this.inputIdx = 0;
      this.phaseClock = 0;
      this.flashTimer = 0;
      this.lastPressed = -1;
      this.timeClock = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.cw = VW;
      this.ch = VH;

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(f, d, dl = 0, v = 0.095) {
      if (!window.SoundFX || window.SoundFX.muted) return;
      if (window.SoundFX._piezo) window.SoundFX._piezo(f, d, dl, v);
    }

    _bindUI() {
      this.padBtns.forEach((btn, idx) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._pressFlag(idx);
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
          // Clicking the left 1-2-3-4 rail maps vertically to 0..3
          if (rx < 0.22 && ry > 0.16 && ry < 0.88) {
            const idx = Math.min(3, Math.max(0, Math.floor(((ry - 0.16) / 0.72) * 4)));
            this._pressFlag(idx);
          } else {
            // Quadrant mapping
            const right = rx >= 0.5 ? 1 : 0;
            const bottom = ry >= 0.54 ? 2 : 0;
            this._pressFlag(right + bottom);
          }
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });

      const sa = document.getElementById('btn-fm-start-a');
      const sb = document.getElementById('btn-fm-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === '1' || k === 'q') { e.preventDefault(); this._pressFlag(0); }
        else if (k === '2' || k === 'w') { e.preventDefault(); this._pressFlag(1); }
        else if (k === '3' || k === 'a') { e.preventDefault(); this._pressFlag(2); }
        else if (k === '4' || k === 's') { e.preventDefault(); this._pressFlag(3); }
        else if ((k === 'enter' || k === ' ') && (this.status === 'idle' || this.status === 'gameover')) {
          e.preventDefault();
          this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        }
      });

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) {
          this._resize();
          this._render();
        }
      });
    }

    _resize() {
      if (!this.canvas || !this.canvas.parentElement || !this.ctx) return;
      const r = this.canvas.parentElement.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = r.width;
      this.ch = r.height;
    }

    onActivate() {
      this._resize();
      this._startLoop();
    }

    onDeactivate() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.status === 'show' || this.status === 'input' || this.status === 'roundclear' || this.status === 'miss') {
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
      this.score = 0;
      this.misses = 0;
      this.activeFlag = -1;
      this.timerFrac = 1;
      this.phaseClock = 0;
      this.flashTimer = 0;
      this.lastPressed = -1;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');

      if (this.mode === 'GAME_A') {
        this.sequence = [Math.floor(Math.random() * 4)];
        this.showIdx = 0;
        this.showGap = true; // short initial breath before flashing #1
        this.phaseClock = 0;
        this.status = 'show';
        this._piezo(2637, 0.04, 0, 0.09);
      } else {
        this.sequence = [Math.floor(Math.random() * 4)];
        this.activeFlag = this.sequence[0];
        this.inputIdx = 0;
        this.timerFrac = 1;
        this.status = 'input';
        this._piezo(FLAG_TONES[this.activeFlag], 0.06, 0, 0.1);
      }
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME';
      this.status = 'time';
      this.activeFlag = 0;
      this.timerFrac = 1;
      this.timeClock = 0;
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _showStepMs() {
      return Math.max(260, 560 - this.sequence.length * 22);
    }

    _gapMs() {
      return Math.max(120, 210 - this.sequence.length * 6);
    }

    _inputLimitMs() {
      if (this.mode === 'GAME_B') {
        return Math.max(580, 1750 - this.score * 24);
      }
      // Game A gives a generous per-tap window that tightens gradually
      return Math.max(1150, 3200 - this.sequence.length * 90);
    }

    _addScore(pts) {
      this.score = Math.min(999, this.score + pts);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('fm_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
    }

    _pressFlag(num) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status === 'time') {
        this.activeFlag = num;
        this._piezo(FLAG_TONES[num], 0.05, 0, 0.08);
        return;
      }
      if (this.status !== 'input') return;

      this.lastPressed = num;
      this._updatePadHighlight(num);

      if (this.mode === 'GAME_A') {
        const expected = this.sequence[this.inputIdx];
        if (num === expected) {
          this.activeFlag = num;
          this.flashTimer = 210;
          this._piezo(FLAG_TONES[num], 0.055, 0, 0.105);
          this._addScore(1);
          this.inputIdx++;
          this.timerFrac = 1;
          this.phaseClock = 0;

          if (this.inputIdx >= this.sequence.length) {
            // Round cleared! Extend sequence by 1
            this.status = 'roundclear';
            this.phaseClock = 0;
            this._piezo(2637, 0.045, 0.06, 0.095);
            this._piezo(3136, 0.055, 0.12, 0.1);
            this._piezo(4186, 0.08, 0.19, 0.1);
          }
        } else {
          this._triggerMiss();
        }
      } else {
        // Game B: rapid-fire single flag reaction
        const expected = this.sequence[0];
        if (num === expected) {
          this._piezo(FLAG_TONES[num], 0.05, 0, 0.105);
          this._addScore(1);
          // Pick next random flag (brief blink gap so repeat numbers are unmistakable)
          const next = Math.floor(Math.random() * 4);
          this.sequence = [next];
          this.activeFlag = -1;
          this.status = 'roundclear';
          this.phaseClock = 0;
          this.timerFrac = 1;
        } else {
          this._triggerMiss();
        }
      }
    }

    _updatePadHighlight(idx) {
      this.padBtns.forEach((btn, i) => {
        if (btn) btn.classList.toggle('active-pos', i === idx);
      });
    }

    _triggerMiss() {
      this.misses++;
      this.status = 'miss';
      this.phaseClock = 0;
      this.flashTimer = 0;
      this._piezo(1320, 0.11, 0, 0.13);
      this._piezo(988, 0.12, 0.12, 0.13);
      this._piezo(659, 0.24, 0.25, 0.14);
    }

    _tick(dt) {
      this.blinkClock += dt;

      if (this.status === 'time') {
        this.timeClock += dt;
        if (this.timeClock >= 620) {
          this.timeClock -= 620;
          this.activeFlag = (this.activeFlag + 1) % 4;
          this.timerFrac = 0.25 + ((this.activeFlag + 1) / 4) * 0.75;
        }
        return;
      }

      if (this.status === 'show') {
        this.phaseClock += dt;
        if (this.showGap) {
          this.activeFlag = -1;
          if (this.phaseClock >= (this.showIdx === 0 ? 300 : this._gapMs())) {
            this.showGap = false;
            this.phaseClock = 0;
            this.activeFlag = this.sequence[this.showIdx];
            this._piezo(FLAG_TONES[this.activeFlag], 0.085, 0, 0.105);
            this._updatePadHighlight(this.activeFlag);
          }
        } else {
          if (this.phaseClock >= this._showStepMs()) {
            this.showIdx++;
            this.phaseClock = 0;
            this.showGap = true;
            this.activeFlag = -1;
            this._updatePadHighlight(-1);
            if (this.showIdx >= this.sequence.length) {
              // Ready for player input!
              this.status = 'input';
              this.inputIdx = 0;
              this.timerFrac = 1;
              this.phaseClock = 0;
            }
          }
        }
        return;
      }

      if (this.status === 'input') {
        if (this.mode === 'GAME_A' && this.flashTimer > 0) {
          this.flashTimer -= dt;
          if (this.flashTimer <= 0) {
            this.activeFlag = -1;
            this._updatePadHighlight(-1);
          }
        }
        this.phaseClock += dt;
        const limit = this._inputLimitMs();
        this.timerFrac = Math.max(0, 1 - this.phaseClock / limit);
        if (this.timerFrac <= 0) {
          this._triggerMiss();
        }
        return;
      }

      if (this.status === 'roundclear') {
        this.phaseClock += dt;
        if (this.mode === 'GAME_A') {
          if (this.phaseClock >= 620) {
            this.sequence.push(Math.floor(Math.random() * 4));
            this.showIdx = 0;
            this.showGap = true;
            this.phaseClock = 0;
            this.activeFlag = -1;
            this._updatePadHighlight(-1);
            this.status = 'show';
          }
        } else {
          // Game B quick flicker gap before lighting up next reaction flag
          const gap = Math.max(85, 165 - this.score * 1.5);
          if (this.phaseClock >= gap) {
            this.activeFlag = this.sequence[0];
            this.phaseClock = 0;
            this.timerFrac = 1;
            this.status = 'input';
            this._piezo(FLAG_TONES[this.activeFlag], 0.045, 0, 0.09);
          }
        }
        return;
      }

      if (this.status === 'miss') {
        this.phaseClock += dt;
        if (this.phaseClock >= 920) {
          if (this.misses >= 3) {
            this.status = 'gameover';
            this.activeFlag = -1;
            this._updatePadHighlight(-1);
            this._piezo(1760, 0.12, 0, 0.13);
            this._piezo(1397, 0.12, 0.14, 0.13);
            this._piezo(1046, 0.24, 0.28, 0.14);
            if (this.overlayMsg) {
              this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
            }
            if (this.overlayEl) this.overlayEl.classList.remove('hidden');
          } else if (this.mode === 'GAME_A') {
            // Replay current sequence so player can recover cleanly
            this.showIdx = 0;
            this.showGap = true;
            this.phaseClock = 0;
            this.activeFlag = -1;
            this.timerFrac = 1;
            this._updatePadHighlight(-1);
            this.status = 'show';
          } else {
            // Game B: issue a fresh rapid-fire flag
            const next = Math.floor(Math.random() * 4);
            this.sequence = [next];
            this.activeFlag = next;
            this.phaseClock = 0;
            this.timerFrac = 1;
            this.status = 'input';
            this._piezo(FLAG_TONES[next], 0.05, 0, 0.09);
          }
        }
      }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this._tick(dt);
        this._render();
        if (this.screenEl && this.screenEl.classList.contains('active')) {
          this.rafId = requestAnimationFrame(loop);
        } else {
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _state() {
      return {
        activeFlag: this.activeFlag,
        timerFrac: this.timerFrac,
        seqLen: this.mode === 'GAME_B' ? 1 : this.sequence.length,
        mode: this.mode,
        status: this.status,
        score: this.score,
        misses: this.misses,
        blinkOn: Math.floor(this.blinkClock / 240) % 2 === 0
      };
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const cw = this.cw || VW;
      const ch = this.ch || VH;
      ctx.fillStyle = '#c5bfb0';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, this._state());
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width;
      const ch = this.previewCanvas.height;
      ctx.fillStyle = '#c5bfb0';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        activeFlag: 1,
        timerFrac: 0.72,
        seqLen: 4,
        mode: 'GAME_A',
        status: 'show',
        score: 28,
        misses: 0,
        blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('flagman', ctx, st)) return;

      // Authentic Silver/Orange FL-02 reflective LCD backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#dbd2bc');
      bg.addColorStop(0.5, '#cbc1a8');
      bg.addColorStop(1, '#b9ae94');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle classic orange silkscreen top & bottom framing stripes
      ctx.fillStyle = FLAG_ORANGE;
      ctx.fillRect(0, 0, VW, 6);
      ctx.fillRect(0, VH - 6, VW, 6);
      // Faint LCD sheen
      ctx.fillStyle = 'rgba(255, 250, 235, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(60, VH); ctx.lineTo(0, VH);
      ctx.closePath(); ctx.fill();

      // Subtle deck floor beneath Flagman
      ctx.fillStyle = 'rgba(20, 23, 21, 0.12)';
      ctx.fillRect(102, 260, 276, 6);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(102, 260, 276, 2);

      // 1. LEFT VERTICAL 1-2-3-4 RAIL
      this._drawLeftRail(ctx, st.activeFlag);

      // 2. RIGHT VERTICAL COUNTDOWN BAR BLOCKS
      this._drawTimerBar(ctx, st.timerFrac, st.status, st.blinkOn);

      // 3. TOP HUD (Mode badge, SEQ count, Miss icons, 7-seg score)
      this._drawHeader(ctx, st);

      // 4. CENTER STRIPED FLAGMAN CHARACTER (waving flags 1/2, kicking legs 3/4)
      this._drawFlagman(ctx, st.activeFlag, st.status, st.blinkOn);
    }

    _drawLeftRail(ctx, activeFlag) {
      // Backing rail housing
      ctx.fillStyle = 'rgba(20, 23, 21, 0.08)';
      ctx.fillRect(26, 48, 56, 224);
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 48, 56, 224);

      for (let i = 0; i < 4; i++) {
        const bx = 34;
        const by = 58 + i * 52;
        const on = i === activeFlag;
        ctx.fillStyle = on ? FLAG_ORANGE : LCD_SHADOW;
        ctx.fillRect(bx, by, 40, 42);
        ctx.strokeStyle = on ? LCD_INK : LCD_SHADOW;
        ctx.lineWidth = on ? 2.5 : 1.5;
        ctx.strokeRect(bx, by, 40, 42);
        ctx.fillStyle = on ? '#fffaf0' : LCD_GHOST;
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), bx + 20, by + 22);
      }
      ctx.textBaseline = 'alphabetic';
    }

    _drawTimerBar(ctx, frac, status, blinkOn) {
      const x = 398;
      const topY = 58;
      const blocks = 10;
      const bh = 17;
      const gap = 4;

      ctx.fillStyle = 'rgba(20, 23, 21, 0.08)';
      ctx.fillRect(x - 8, 48, 56, 224);
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 8, 48, 56, 224);

      const lit = Math.round(Math.max(0, Math.min(1, frac)) * blocks);
      for (let i = 0; i < blocks; i++) {
        // Fill from bottom (i = blocks - 1) up to top
        const idxFromBottom = blocks - 1 - i;
        const by = topY + i * (bh + gap);
        const on = idxFromBottom < lit;
        const lowDanger = status === 'input' && frac < 0.3 && blinkOn;
        if (on) {
          ctx.fillStyle = (idxFromBottom < 3 || lowDanger) ? BAR_RED : (idxFromBottom < 6 ? FLAG_AMBER : LCD_INK);
        } else {
          ctx.fillStyle = LCD_SHADOW;
        }
        ctx.fillRect(x, by, 40, bh);
        if (on) {
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(x + 2, by + 2, 36, 4);
        }
      }
    }

    _drawHeader(ctx, st) {
      // Mode badge
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 102, 29);

      // Phase callout pill
      let phaseText = '';
      let phaseColor = LCD_INK;
      if (st.status === 'show') { phaseText = `WATCH (${st.seqLen})`; phaseColor = FLAG_ORANGE; }
      else if (st.status === 'input') { phaseText = st.mode === 'GAME_A' ? `TAP ${st.seqLen}` : 'FAST!'; phaseColor = LCD_INK; }
      else if (st.status === 'roundclear') { phaseText = 'OK!'; phaseColor = '#287a46'; }
      else if (st.status === 'miss') { phaseText = 'MISS!'; phaseColor = BAR_RED; }
      else if (st.status === 'gameover') { phaseText = 'OUT'; phaseColor = BAR_RED; }

      if (phaseText) {
        ctx.fillStyle = phaseColor;
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(phaseText, 240, 29);
      }

      // Miss indicators
      ctx.fillStyle = st.misses > 0 ? LCD_INK : LCD_SHADOW;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('MISS', 318, 29);
      for (let i = 0; i < 3; i++) {
        const hit = i < st.misses;
        const mx = 330 + i * 16;
        const my = 25;
        ctx.fillStyle = hit ? BAR_RED : LCD_GHOST;
        ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
        if (hit) {
          ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(mx - 2.5, my - 2.5); ctx.lineTo(mx + 2.5, my + 2.5);
          ctx.moveTo(mx + 2.5, my - 2.5); ctx.lineTo(mx - 2.5, my + 2.5); ctx.stroke();
        }
      }

      // Score or live TIME clock
      if (st.status === 'time') {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        this._drawDigit(ctx, 384, 13, hh[0], 0.72);
        this._drawDigit(ctx, 401, 13, hh[1], 0.72);
        if (Math.floor(this.blinkClock / 500) % 2 === 0) {
          ctx.fillStyle = LCD_INK;
          ctx.fillRect(420, 20, 3, 3);
          ctx.fillRect(420, 29, 3, 3);
        }
        this._drawDigit(ctx, 426, 13, mm[0], 0.72);
        this._drawDigit(ctx, 443, 13, mm[1], 0.72);
      } else {
        this._drawScore(ctx, st.score);
      }
    }

    _drawFlagman(ctx, activeFlag, status, blinkOn) {
      const cx = 240;
      const cy = 166;

      // Ghost poses for all 4 flags/paddles so it looks like real LCD segments
      if (activeFlag !== 0) this._drawFlagArm(ctx, cx, cy, -1, 1, false);
      if (activeFlag !== 1) this._drawFlagArm(ctx, cx, cy, 1, 2, false);
      if (activeFlag !== 2) this._drawKickLeg(ctx, cx, cy, -1, 3, false);
      if (activeFlag !== 3) this._drawKickLeg(ctx, cx, cy, 1, 4, false);

      ctx.save();
      ctx.translate(cx, cy);

      // Subtle resting arms when that shoulder isn't holding a flag up
      if (activeFlag !== 0) {
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(-36, 4); ctx.stroke();
      }
      if (activeFlag !== 1) {
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(22, -26); ctx.lineTo(36, 4); ctx.stroke();
      }

      // Standing legs when that side isn't kicking out
      ctx.strokeStyle = LCD_INK; ctx.lineWidth = 10; ctx.lineCap = 'round';
      if (activeFlag !== 2) {
        ctx.beginPath(); ctx.moveTo(-12, 28); ctx.lineTo(-15, 86); ctx.stroke();
        // Shoe
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(-26, 82, 18, 9);
      }
      if (activeFlag !== 3) {
        ctx.beginPath(); ctx.moveTo(12, 28); ctx.lineTo(15, 86); ctx.stroke();
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(8, 82, 18, 9);
      }

      // Striped torso (classic FL-02 sailor/signalman jersey!)
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(14, -34);
      ctx.quadraticCurveTo(24, -34, 24, -24);
      ctx.lineTo(24, 18);
      ctx.quadraticCurveTo(24, 28, 14, 28);
      ctx.lineTo(-14, 28);
      ctx.quadraticCurveTo(-24, 28, -24, 18);
      ctx.lineTo(-24, -24);
      ctx.quadraticCurveTo(-24, -34, -14, -34);
      ctx.closePath();
      ctx.fill();
      // Horizontal crisp light stripes
      ctx.fillStyle = '#dbd2bc';
      for (let sy = -22; sy <= 14; sy += 11) {
        ctx.fillRect(-22, sy, 44, 4.5);
      }
      // Trousers waist
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(-24, 22, 48, 12);

      // Head
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(0, -56, 20, 0, Math.PI * 2); ctx.fill();
      // Cap visor & crown
      ctx.fillStyle = FLAG_ORANGE;
      ctx.beginPath(); ctx.arc(0, -64, 18, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(-22, -65, 44, 5);
      // Expressive face cutouts
      ctx.fillStyle = '#dbd2bc';
      ctx.beginPath(); ctx.arc(-6, -54, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(6, -54, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(-6, -54, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(6, -54, 1.4, 0, Math.PI * 2); ctx.fill();

      // Mouth (frown on miss, cheerful smile otherwise!)
      ctx.strokeStyle = '#dbd2bc';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (status === 'miss' || status === 'gameover') {
        ctx.arc(0, -41, 6, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.arc(0, -47, 6, Math.PI * 0.15, Math.PI * 0.85);
      }
      ctx.stroke();

      // Blinking comic X on miss
      if (status === 'miss' && blinkOn) {
        ctx.strokeStyle = BAR_RED;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-36, -68); ctx.lineTo(36, 4);
        ctx.moveTo(36, -68); ctx.lineTo(-36, 4);
        ctx.stroke();
      }

      ctx.restore();

      // Draw ACTIVE raised flag (1/2) or kicked leg/paddle (3/4) on top!
      if (activeFlag === 0) this._drawFlagArm(ctx, cx, cy, -1, 1, true);
      if (activeFlag === 1) this._drawFlagArm(ctx, cx, cy, 1, 2, true);
      if (activeFlag === 2) this._drawKickLeg(ctx, cx, cy, -1, 3, true);
      if (activeFlag === 3) this._drawKickLeg(ctx, cx, cy, 1, 4, true);
    }

    _drawFlagArm(ctx, cx, cy, side, num, active) {
      ctx.save();
      ctx.translate(cx, cy);
      const ink = active ? LCD_INK : LCD_GHOST;
      // Raised arm up to shoulder-high flag pole
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 22, -26);
      ctx.lineTo(side * 52, -56);
      ctx.stroke();
      // Pole
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(side * 52, -56);
      ctx.lineTo(side * 66, -108);
      ctx.stroke();
      // Bold numbered flag panel
      const fx = side < 0 ? -116 : 64;
      const fy = -112;
      ctx.fillStyle = active ? FLAG_ORANGE : LCD_GHOST;
      ctx.fillRect(fx, fy, 52, 42);
      ctx.strokeStyle = ink;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.strokeRect(fx, fy, 52, 42);
      // Flag numeral
      ctx.fillStyle = active ? '#fffaf0' : LCD_GHOST;
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), fx + 26, fy + 22);
      ctx.restore();
    }

    _drawKickLeg(ctx, cx, cy, side, num, active) {
      ctx.save();
      ctx.translate(cx, cy);
      const ink = active ? LCD_INK : LCD_GHOST;
      // Kicked leg outward!
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 12, 26);
      ctx.lineTo(side * 58, 56);
      ctx.stroke();
      // Raised numbered boot / signal paddle
      const px = side < 0 ? -116 : 64;
      const py = 36;
      ctx.fillStyle = active ? FLAG_AMBER : LCD_GHOST;
      ctx.fillRect(px, py, 52, 42);
      ctx.strokeStyle = ink;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.strokeRect(px, py, 52, 42);
      ctx.fillStyle = active ? '#fffaf0' : LCD_GHOST;
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), px + 26, py + 22);
      ctx.restore();
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) {
        this._drawDigit(ctx, 392 + i * 24, 12, s[i], 0.85);
      }
    }

    _drawDigit(ctx, x, y, ch, scale) {
      const segs = ch === ' ' ? null : SEG_MAP[ch];
      const w = 16 * scale;
      const h = 13 * scale;
      const t = 3.5 * scale;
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

  window.FlagmanGame = FlagmanGame;
})();
