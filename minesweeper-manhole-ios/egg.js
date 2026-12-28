/* ==========================================================================
   Nintendo Game & Watch: EGG (Wide Screen EG-26, 1981)
   - 4 wooden chicken coops (0 TL, 1 TR, 2 BL, 3 BR) with rolling eggs down
     4 sloped chutes (step 0..4). Move the wolf's basket to catch them (+1).
   - Rooster occasionally peeks out of the top-left farmhouse window: if an
     egg breaks while the rooster is peeking, it counts as a classic half-miss
     (0.5 miss, blinking!). 3 full misses = Game Over; 200 & 500 clear misses.
   - Game A: ramps smoothly. Game B: fast & uses all 4 chutes aggressively.
   - TIME mode: live digital clock while wolf happily catches eggs.
   ========================================================================== */
(function () {
  const VW = 480;
  const VH = 300;
  const LCD_INK = '#141914';
  const LCD_SHADOW = 'rgba(20, 26, 20, 0.14)';
  const LCD_GHOST = 'rgba(20, 26, 20, 0.055)';

  // Authentic EG-26 color accents silk-screened over the reflective LCD panel
  const WOOD_DARK = '#5b3921';
  const WOOD_MID = '#8f5b34';
  const WOOD_LIGHT = '#c48f5a';
  const ROOF_RED = '#b84233';
  const HEDGE_DARK = '#2e6b3f';
  const HEDGE_MID = '#438f52';
  const HEDGE_LIGHT = '#6ab26d';
  const COMB_RED = '#c93b2f';
  const YOLK_GOLD = '#d99829';

  // 4 chutes: step 0 (coop mouth) -> 1 -> 2 -> 3 -> 4 (catch edge right at basket)
  const CHUTES = [
    // 0: Top-Left (rolls right & down toward center-left upper basket)
    [
      { x: 96, y: 100 }, { x: 118, y: 110 }, { x: 140, y: 120 }, { x: 162, y: 130 }, { x: 184, y: 140 }
    ],
    // 1: Top-Right (rolls left & down toward center-right upper basket)
    [
      { x: 384, y: 100 }, { x: 362, y: 110 }, { x: 340, y: 120 }, { x: 318, y: 130 }, { x: 296, y: 140 }
    ],
    // 2: Bottom-Left (rolls right & down toward center-left lower basket)
    [
      { x: 96, y: 174 }, { x: 118, y: 184 }, { x: 140, y: 194 }, { x: 162, y: 204 }, { x: 184, y: 214 }
    ],
    // 3: Bottom-Right (rolls left & down toward center-right lower basket)
    [
      { x: 384, y: 174 }, { x: 362, y: 184 }, { x: 340, y: 194 }, { x: 318, y: 204 }, { x: 296, y: 214 }
    ]
  ];

  // Basket catch center for each corner pos (0 TL, 1 TR, 2 BL, 3 BR)
  const BASKET_POS = [
    { x: 194, y: 148, side: -1, hi: true },
    { x: 286, y: 148, side: 1, hi: true },
    { x: 194, y: 222, side: -1, hi: false },
    { x: 286, y: 222, side: 1, hi: false }
  ];

  const SEG_MAP = {
    0: [1, 1, 1, 1, 1, 1, 0], 1: [0, 1, 1, 0, 0, 0, 0], 2: [1, 1, 0, 1, 1, 0, 1],
    3: [1, 1, 1, 1, 0, 0, 1], 4: [0, 1, 1, 0, 0, 1, 1], 5: [1, 0, 1, 1, 0, 1, 1],
    6: [1, 0, 1, 1, 1, 1, 1], 7: [1, 1, 1, 0, 0, 0, 0], 8: [1, 1, 1, 1, 1, 1, 1],
    9: [1, 1, 1, 1, 0, 1, 1]
  };

  class EggGame {
    constructor() {
      this.screenEl = document.getElementById('screen-egg');
      this.canvas = document.getElementById('eg-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.overlayEl = document.getElementById('eg-start-overlay');
      this.overlayMsg = document.getElementById('eg-overlay-msg');
      this.btnA = document.getElementById('btn-eg-gamea');
      this.btnB = document.getElementById('btn-eg-gameb');
      this.btnT = document.getElementById('btn-eg-time');
      this.padBtns = [0, 1, 2, 3].map((i) => document.getElementById(`btn-eg-${i}`));
      this.previewCanvas = document.getElementById('menu-egg-preview');

      this.mode = 'GAME_A';
      this.status = 'idle'; // 'idle' | 'playing' | 'crack' | 'gameover' | 'time'
      this.pos = 0; // 0 TL, 1 TR, 2 BL, 3 BR
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('eg_best') || '0', 10) || 0;
      this.misses = 0; // supports 0.5 increments during rooster peek!
      this.eggs = []; // { chute: 0..3, step: 0..4 }
      this.rooster = false;
      this.roosterTicks = 0;
      this.crack = null; // { side: 'left'|'right', chute, timer, half }
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.cw = VW;
      this.ch = VH;

      this._bindUI();
      this._updatePadHighlight();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(f, d, dl = 0, v = 0.09) {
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
          this._selectPos(idx);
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
          const right = rx >= 0.5 ? 1 : 0;
          const bottom = ry >= 0.54 ? 2 : 0;
          this._selectPos(right + bottom);
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });

      const sa = document.getElementById('btn-eg-start-a');
      const sb = document.getElementById('btn-eg-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'q' || k === '7') { e.preventDefault(); this._selectPos(0); }
        else if (k === 'w' || k === 'e' || k === '9') { e.preventDefault(); this._selectPos(1); }
        else if (k === 'a' || k === 'z' || k === '1') { e.preventDefault(); this._selectPos(2); }
        else if (k === 's' || k === 'd' || k === 'x' || k === '3') { e.preventDefault(); this._selectPos(3); }
        else if (k === 'arrowleft') { e.preventDefault(); this._selectPos(this.pos & 2); }
        else if (k === 'arrowright') { e.preventDefault(); this._selectPos((this.pos & 2) | 1); }
        else if (k === 'arrowup') { e.preventDefault(); this._selectPos(this.pos & 1); }
        else if (k === 'arrowdown') { e.preventDefault(); this._selectPos((this.pos & 1) | 2); }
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

    _selectPos(pos) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing' && this.status !== 'time') return;
      const clamped = Math.max(0, Math.min(3, pos | 0));
      if (clamped !== this.pos) {
        this.pos = clamped;
        this._updatePadHighlight();
        this._piezo(2600 + clamped * 90, 0.016, 0, 0.055);
      }
    }

    _updatePadHighlight() {
      this.padBtns.forEach((btn, i) => {
        if (btn) btn.classList.toggle('active-pos', i === this.pos);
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
      this.pos = 0;
      this.score = 0;
      this.misses = 0;
      this.eggs = [{ chute: 0, step: 0 }];
      this.rooster = false;
      this.roosterTicks = 0;
      this.crack = null;
      this.beatAccum = 0;
      this.spawnCd = this.mode === 'GAME_B' ? 1 : 2;
      this.bonus200 = false;
      this.bonus500 = false;
      this._setModeBtns(this.mode);
      this._updatePadHighlight();
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.095);
      this._piezo(3136, 0.05, 0.045, 0.09);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME';
      this.status = 'time';
      this.crack = null;
      this.rooster = false;
      this.eggs = [
        { chute: 0, step: 1 },
        { chute: 3, step: 2 },
        { chute: 1, step: 0 }
      ];
      this.beatAccum = 0;
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      if (this.status === 'time') return 560;
      const isB = this.mode === 'GAME_B';
      const cycleScore = this.score % 100;
      const tier = Math.floor(this.score / 100);
      const base = isB ? 410 : 540;
      const minMs = isB ? 185 : 240;
      return Math.max(minMs, base - cycleScore * (isB ? 2.1 : 1.7) - tier * 20);
    }

    _addScore(pts) {
      const prev = this.score;
      this.score = Math.min(999, this.score + pts);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('eg_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
      if ((!this.bonus200 && prev < 200 && this.score >= 200) ||
          (!this.bonus500 && prev < 500 && this.score >= 500)) {
        if (this.score >= 500) this.bonus500 = true;
        else this.bonus200 = true;
        this.misses = 0;
        [2093, 2637, 3136, 4186, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.075, 0.11));
        return true;
      }
      return false;
    }

    _step() {
      // Rooster peek schedule (authentic EG-26 farmhouse charm!)
      if (this.status === 'time') {
        this.roosterTicks--;
        if (this.roosterTicks <= 0) {
          this.rooster = !this.rooster;
          this.roosterTicks = this.rooster ? 5 : 9;
        }
        const next = [];
        for (const e of this.eggs) {
          e.step++;
          if (e.step === 4) {
            this.pos = e.chute;
            this._updatePadHighlight();
          }
          if (e.step <= 4) next.push(e);
        }
        if (next.length < 3 && Math.random() < 0.45) {
          const ch = Math.floor(Math.random() * 4);
          if (!next.some((e) => e.chute === ch && e.step <= 1)) {
            next.push({ chute: ch, step: 0 });
          }
        }
        this.eggs = next;
        return;
      }

      // Active gameplay: update rooster peek timer
      this.roosterTicks--;
      if (this.roosterTicks <= 0) {
        if (this.rooster) {
          this.rooster = false;
          this.roosterTicks = 12 + Math.floor(Math.random() * 14);
        } else if (this.score >= 5 && Math.random() < (this.mode === 'GAME_B' ? 0.45 : 0.3)) {
          this.rooster = true;
          this.roosterTicks = 7 + Math.floor(Math.random() * 6);
          this._piezo(2900, 0.03, 0, 0.045);
          this._piezo(3400, 0.04, 0.04, 0.045);
        } else {
          this.roosterTicks = 6 + Math.floor(Math.random() * 8);
        }
      }

      // Advance rolling eggs
      let missedChute = -1;
      let caught = false;
      const next = [];
      for (const e of this.eggs) {
        e.step++;
        if (e.step >= 5) {
          // Should have been resolved at step 4; guard against overshoot
          continue;
        }
        if (e.step === 4) {
          if (this.pos === e.chute) {
            caught = true;
            if (!this._addScore(1)) {
              this._piezo(2637 + e.chute * 140, 0.03, 0, 0.095);
              this._piezo(3520, 0.04, 0.032, 0.08);
            }
          } else {
            missedChute = e.chute;
          }
        } else {
          next.push(e);
        }
      }
      this.eggs = next;

      if (missedChute !== -1) {
        const half = this.rooster;
        this.misses = Math.min(3, this.misses + (half ? 0.5 : 1));
        this.status = 'crack';
        this.crack = {
          side: (missedChute === 0 || missedChute === 2) ? 'left' : 'right',
          chute: missedChute,
          timer: 0,
          half
        };
        // Classic crack & chick peep alarm (lighter double-chirp if rooster half-miss!)
        if (half) {
          this._piezo(1980, 0.07, 0, 0.11);
          this._piezo(1480, 0.09, 0.08, 0.11);
          this._piezo(2480, 0.05, 0.2, 0.08);
          this._piezo(2780, 0.06, 0.27, 0.08);
        } else {
          this._piezo(1760, 0.08, 0, 0.125);
          this._piezo(1320, 0.1, 0.09, 0.13);
          this._piezo(880, 0.18, 0.2, 0.135);
        }
        return;
      }

      if (!caught) {
        // Subtle authentic rolling tick
        this._piezo(1680 + (this.eggs.length * 70), 0.013, 0, 0.035);
      }

      // Spawn new egg
      this.spawnCd--;
      const isB = this.mode === 'GAME_B';
      const maxEggs = isB
        ? Math.min(6, 3 + Math.floor(this.score / 25))
        : Math.min(4, 2 + Math.floor(this.score / 20));
      if (this.spawnCd <= 0 && this.eggs.length < maxEggs) {
        // Ensure no two eggs arrive at step 4 on the exact same beat!
        const occupiedAt0 = this.eggs.filter((e) => e.step === 0).map((e) => e.chute);
        const allowAll = isB || this.score >= 8;
        const pool = (allowAll ? [0, 1, 2, 3] : [0, 1, 3]).filter((c) => !occupiedAt0.includes(c));
        // Also avoid spawning a brand-new egg whose future arrival (4 steps away) matches another
        const safePool = pool.filter((c) => !this.eggs.some((e) => e.step === 0));
        const candidates = safePool.length > 0 ? safePool : [];
        if (candidates.length > 0) {
          const chute = candidates[Math.floor(Math.random() * candidates.length)];
          this.eggs.push({ chute, step: 0 });
          this.spawnCd = isB
            ? (1 + (Math.random() < 0.35 ? 1 : 0))
            : (2 + (Math.random() < 0.45 ? 1 : 0));
        } else {
          this.spawnCd = 1;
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

        if (this.status === 'crack' && this.crack) {
          this.crack.timer += dt;
          if (this.crack.timer >= 920) {
            this.crack = null;
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13);
              this._piezo(1480, 0.12, 0.13, 0.13);
              this._piezo(1175, 0.22, 0.26, 0.14);
              if (this.overlayMsg) {
                this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              }
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              // Remove any eggs dangerously sitting at step 3 so player can breathe on resume
              this.eggs = this.eggs.filter((e) => e.step < 3);
              this.status = 'playing';
              this.beatAccum = 0;
              this.spawnCd = 1;
            }
          }
        } else if (this.status === 'playing' || this.status === 'time') {
          this.beatAccum += dt;
          const bms = this._beatMs();
          if (this.beatAccum >= bms) {
            this.beatAccum -= bms;
            this._step();
          }
        }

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
        pos: this.pos,
        eggs: this.eggs,
        rooster: this.rooster,
        crack: this.crack,
        score: this.score,
        misses: this.misses,
        mode: this.mode,
        status: this.status,
        blinkOn: Math.floor(this.blinkClock / 280) % 2 === 0
      };
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const cw = this.cw || VW;
      const ch = this.ch || VH;
      ctx.fillStyle = '#9cab96';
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
      ctx.fillStyle = '#9cab96';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        pos: 1,
        eggs: [
          { chute: 0, step: 2 },
          { chute: 1, step: 3 },
          { chute: 2, step: 1 }
        ],
        rooster: true,
        crack: null,
        score: 64,
        misses: 0.5,
        mode: 'GAME_A',
        status: 'playing',
        blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('egg', ctx, st)) return;

      // Reflective Wide Screen EG-26 olive-cream LCD panel backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#c8d1ba');
      bg.addColorStop(0.55, '#b6c1a8');
      bg.addColorStop(1, '#9daa90');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle reflective diagonal sheen across glass
      ctx.fillStyle = 'rgba(255, 255, 240, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(190, 0); ctx.lineTo(90, VH); ctx.lineTo(0, VH);
      ctx.closePath(); ctx.fill();

      // Farmhouse window frame top-left (for peeking rooster!)
      this._drawRoosterWindow(ctx, st.rooster, st.blinkOn);

      // Ground strip & lush green bushes
      this._drawGroundAndBushes(ctx);

      // 4 wooden chicken coops + sloped chutes
      this._drawCoopStructure(ctx, 0, 12, 62, false, true);   // TL
      this._drawCoopStructure(ctx, 1, 384, 62, true, true);   // TR
      this._drawCoopStructure(ctx, 2, 12, 136, false, false); // BL
      this._drawCoopStructure(ctx, 3, 384, 136, true, false); // BR

      // 4 wooden sloped ramps connecting coops to basket edge
      this._drawRamp(ctx, 90, 108, 190, 152);
      this._drawRamp(ctx, 390, 108, 290, 152);
      this._drawRamp(ctx, 90, 182, 190, 226);
      this._drawRamp(ctx, 390, 182, 290, 226);

      // 4 hens perched in their coops
      this._drawHen(ctx, 76, 88, 1, st.eggs.some((e) => e.chute === 0 && e.step === 0));
      this._drawHen(ctx, 404, 88, -1, st.eggs.some((e) => e.chute === 1 && e.step === 0));
      this._drawHen(ctx, 76, 162, 1, st.eggs.some((e) => e.chute === 2 && e.step === 0));
      this._drawHen(ctx, 404, 162, -1, st.eggs.some((e) => e.chute === 3 && e.step === 0));

      // Ghost LCD egg silhouettes along every chute step
      for (let c = 0; c < 4; c++) {
        for (let i = 0; i < CHUTES[c].length; i++) {
          const p = CHUTES[c][i];
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((c % 2 === 0 ? 1 : -1) * i * 0.55);
          ctx.fillStyle = LCD_GHOST;
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.5, 9.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Faint ghost wolf/basket poses for inactive corners
      for (let p = 0; p < 4; p++) {
        if (p !== st.pos) this._drawBasketOnly(ctx, BASKET_POS[p], false);
      }

      // Active wolf with ears, snout, striped vest & woven basket
      this._drawWolf(ctx, st.pos);

      // Active rolling speckled eggs
      (st.eggs || []).forEach((e) => {
        const ch = CHUTES[e.chute];
        if (!ch || !ch[e.step]) return;
        const p = ch[e.step];
        const dir = e.chute % 2 === 0 ? 1 : -1;
        this._drawEgg(ctx, p.x, p.y, dir * e.step * 0.72);
      });

      // Cracked egg & scuttling chick on miss!
      if (st.crack) {
        this._drawCrackEvent(ctx, st.crack, st.blinkOn);
      }

      // Top HUD: mode badge, live clock (in TIME) or 7-seg score, and miss eggs
      if (st.status === 'time') {
        this._drawClock(ctx);
      } else {
        this._drawScore(ctx, st.score);
      }

      // Mode label
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 128, 30);

      // Half-miss callout if rooster active
      if (st.rooster && st.status === 'playing') {
        ctx.fillStyle = COMB_RED;
        ctx.font = 'bold 10px monospace';
        ctx.fillText('1/2 MISS', 128, 44);
      }

      // Miss egg icons (supports authentic 0.5 blinking half-miss!)
      ctx.fillStyle = st.misses > 0 ? LCD_INK : LCD_SHADOW;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('MISS', 300, 30);
      for (let i = 0; i < 3; i++) {
        const rem = st.misses - i;
        const mx = 314 + i * 20;
        const my = 26;
        if (rem >= 1) {
          this._drawMissIcon(ctx, mx, my, 'full');
        } else if (rem >= 0.45 && st.blinkOn) {
          this._drawMissIcon(ctx, mx, my, 'half');
        } else {
          this._drawMissIcon(ctx, mx, my, 'ghost');
        }
      }
    }

    _drawRoosterWindow(ctx, active, blinkOn) {
      const wx = 78;
      const wy = 14;
      // Farmhouse gable frame
      ctx.fillStyle = WOOD_DARK;
      ctx.fillRect(wx - 4, wy - 4, 42, 42);
      ctx.fillStyle = '#3f4a3c';
      ctx.fillRect(wx, wy, 34, 34);
      // Window sill
      ctx.fillStyle = WOOD_LIGHT;
      ctx.fillRect(wx - 6, wy + 34, 46, 5);
      // Crossbars when empty
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + 17, wy); ctx.lineTo(wx + 17, wy + 34);
      ctx.stroke();

      if (active) {
        // Expressive LCD rooster peeking out!
        ctx.save();
        ctx.translate(wx + 17, wy + 22 + (blinkOn ? -1 : 1));
        // Head & chest
        ctx.fillStyle = LCD_INK;
        ctx.beginPath();
        ctx.ellipse(0, 6, 10, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -6, 7.5, 0, Math.PI * 2);
        ctx.fill();
        // Red comb
        ctx.fillStyle = COMB_RED;
        ctx.beginPath();
        ctx.arc(-4, -14, 3.2, 0, Math.PI * 2);
        ctx.arc(0, -16, 3.6, 0, Math.PI * 2);
        ctx.arc(4, -14, 3.0, 0, Math.PI * 2);
        ctx.fill();
        // Beak
        ctx.fillStyle = YOLK_GOLD;
        ctx.beginPath();
        ctx.moveTo(6, -8); ctx.lineTo(14, -5); ctx.lineTo(6, -2); ctx.closePath();
        ctx.fill();
        // Wattle
        ctx.fillStyle = COMB_RED;
        ctx.beginPath(); ctx.ellipse(5, 0, 2.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        // Eye
        ctx.fillStyle = '#dce3ce';
        ctx.beginPath(); ctx.arc(2.5, -7.5, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = LCD_INK;
        ctx.beginPath(); ctx.arc(3, -7.5, 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Faint ghost rooster
        ctx.fillStyle = LCD_GHOST;
        ctx.beginPath(); ctx.arc(wx + 17, wy + 18, 8, 0, Math.PI * 2); ctx.fill();
      }
    }

    _drawGroundAndBushes(ctx) {
      // Grassy base strip
      ctx.fillStyle = HEDGE_DARK;
      ctx.fillRect(0, 266, VW, 34);
      ctx.fillStyle = HEDGE_MID;
      ctx.fillRect(0, 262, VW, 8);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 266, VW, 3);

      // Rounded green bushes along ground edge
      const bushes = [
        [24, 264, 26], [58, 266, 20], [116, 266, 24], [150, 268, 17],
        [330, 266, 18], [364, 264, 25], [418, 266, 22], [456, 264, 28]
      ];
      bushes.forEach(([bx, by, r]) => {
        ctx.fillStyle = HEDGE_DARK;
        ctx.beginPath(); ctx.arc(bx, by, r, Math.PI, 0); ctx.fill();
        ctx.fillStyle = HEDGE_MID;
        ctx.beginPath(); ctx.arc(bx - 2, by - 2, r * 0.82, Math.PI, 0); ctx.fill();
        ctx.fillStyle = HEDGE_LIGHT;
        ctx.beginPath(); ctx.arc(bx - 5, by - 5, r * 0.42, Math.PI, 0); ctx.fill();
      });

      // Vertical wooden support posts underneath coops
      ctx.fillStyle = WOOD_DARK;
      ctx.fillRect(28, 198, 10, 68);
      ctx.fillRect(68, 198, 8, 68);
      ctx.fillRect(404, 198, 8, 68);
      ctx.fillRect(442, 198, 10, 68);
    }

    _drawCoopStructure(ctx, idx, x, y, flip, hasRoof) {
      ctx.save();
      // Back coop box
      ctx.fillStyle = WOOD_MID;
      ctx.fillRect(x, y + 6, 84, 44);
      ctx.fillStyle = WOOD_DARK;
      ctx.fillRect(x, y + 40, 84, 10);

      // Horizontal wood plank lines
      ctx.strokeStyle = WOOD_DARK;
      ctx.lineWidth = 1.5;
      for (let py = 14; py < 40; py += 9) {
        ctx.beginPath(); ctx.moveTo(x + 2, y + py); ctx.lineTo(x + 82, y + py); ctx.stroke();
      }

      // Red shingled roof overhang
      if (hasRoof) {
        ctx.fillStyle = ROOF_RED;
        ctx.beginPath();
        if (!flip) {
          ctx.moveTo(x - 6, y + 10); ctx.lineTo(x + 42, y - 10); ctx.lineTo(x + 92, y + 12); ctx.lineTo(x - 6, y + 12);
        } else {
          ctx.moveTo(x - 8, y + 12); ctx.lineTo(x + 42, y - 10); ctx.lineTo(x + 90, y + 10); ctx.lineTo(x + 90, y + 12);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.fillStyle = WOOD_LIGHT;
        ctx.fillRect(x - 4, y + 4, 92, 6);
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 4, y + 4, 92, 6);
      }

      // Straw nest mound
      const nx = flip ? x + 22 : x + 62;
      ctx.fillStyle = YOLK_GOLD;
      ctx.beginPath(); ctx.ellipse(nx, y + 39, 20, 7, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 1.5; ctx.stroke();

      // Dark door outline
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + 6, 84, 44);
      ctx.restore();
    }

    _drawRamp(ctx, x1, y1, x2, y2) {
      ctx.save();
      ctx.lineCap = 'round';
      // Wood underside shadow
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.lineTo(x2, y2 + 4); ctx.stroke();
      // Main wooden rail
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
      // Side guide peg
      ctx.strokeStyle = WOOD_DARK;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 8); ctx.lineTo(x2, y2 + 8); ctx.stroke();
      ctx.restore();
    }

    _drawHen(ctx, x, y, dir, laying) {
      ctx.save();
      ctx.translate(x, y + (laying ? -3 : 0));
      ctx.scale(dir, 1);

      // Plump LCD hen body
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.ellipse(-2, 4, 15, 11, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Tail feathers
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(-22, -10); ctx.lineTo(-10, -4);
      ctx.closePath(); ctx.fill();
      // Head
      ctx.beginPath();
      ctx.arc(10, -6, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Red comb
      ctx.fillStyle = COMB_RED;
      ctx.beginPath();
      ctx.arc(8, -14, 2.8, 0, Math.PI * 2);
      ctx.arc(12, -14.5, 3, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = YOLK_GOLD;
      ctx.beginPath();
      ctx.moveTo(16, -8); ctx.lineTo(23, -5); ctx.lineTo(16, -2); ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = '#c8d1ba';
      ctx.beginPath(); ctx.arc(12, -7.5, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(12.5, -7.5, 0.9, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    }

    _drawEgg(ctx, x, y, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // Warm cream shell with crisp ink border
      ctx.fillStyle = '#f2efe2';
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.8, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Specular speckles
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, 1.2, 0, Math.PI * 2);
      ctx.arc(2.2, 2.5, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawBasketOnly(ctx, bp, active) {
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.fillStyle = active ? WOOD_MID : LCD_GHOST;
      ctx.strokeStyle = active ? LCD_INK : LCD_GHOST;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -4); ctx.lineTo(14, -4); ctx.lineTo(10, 10); ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawWolf(ctx, pos) {
      const bp = BASKET_POS[pos] || BASKET_POS[0];
      const side = bp.side; // -1 facing left, +1 facing right
      const hi = bp.hi;
      const wx = 240 + side * 6;
      const wy = 212;

      ctx.save();
      ctx.translate(wx, wy);

      // Bushy tail behind
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.moveTo(-side * 10, 16);
      ctx.quadraticCurveTo(-side * 34, 8, -side * 30, 34);
      ctx.quadraticCurveTo(-side * 16, 36, -side * 6, 26);
      ctx.closePath();
      ctx.fill();

      // Legs standing on ground
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 22); ctx.lineTo(-13, 50);
      ctx.moveTo(8, 22); ctx.lineTo(13, 50);
      ctx.stroke();

      // Torso (wolf wearing classic overalls silhouette!)
      ctx.fillStyle = LCD_INK;
      ctx.beginPath();
      ctx.ellipse(0, 6, 15, 22, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      // Shirt stripe detail
      ctx.fillStyle = '#c8d1ba';
      ctx.fillRect(-10, -4, 20, 4);
      ctx.fillRect(-11, 4, 22, 3);

      // Head turned toward side
      ctx.save();
      ctx.translate(side * 6, -24);
      ctx.fillStyle = LCD_INK;
      // Cranium
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      // Pointed ears
      ctx.beginPath();
      ctx.moveTo(-8, -8); ctx.lineTo(-10, -24); ctx.lineTo(-1, -12);
      ctx.moveTo(2, -10); ctx.lineTo(6, -25); ctx.lineTo(11, -9);
      ctx.fill();
      // Long snout
      ctx.beginPath();
      ctx.moveTo(side * 4, -6); ctx.lineTo(side * 24, -1); ctx.lineTo(side * 20, 7); ctx.lineTo(side * 2, 7);
      ctx.closePath(); ctx.fill();
      // Eye
      ctx.fillStyle = '#e5ebd8';
      ctx.beginPath(); ctx.arc(side * 5, -3, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(side * 6, -3, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Arms reaching out to basket
      const relBx = bp.x - wx;
      const relBy = bp.y - wy;
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 8, hi ? -6 : 4);
      ctx.lineTo(relBx - side * 12, relBy + 2);
      ctx.stroke();

      ctx.restore();

      // Woven basket right under the chute mouth!
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.fillStyle = WOOD_MID;
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-17, -6); ctx.lineTo(17, -6); ctx.lineTo(12, 12); ctx.lineTo(-12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Basket rim & weave lines
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -2); ctx.lineTo(14, -2);
      ctx.moveTo(-12, 4); ctx.lineTo(12, 4);
      ctx.moveTo(-6, -5); ctx.lineTo(-5, 11);
      ctx.moveTo(0, -5); ctx.lineTo(0, 11);
      ctx.moveTo(6, -5); ctx.lineTo(5, 11);
      ctx.stroke();
      ctx.restore();
    }

    _drawCrackEvent(ctx, crack, blinkOn) {
      const cx = crack.side === 'left' ? 168 : 312;
      const cy = 258;
      // Broken shell halves
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#f2efe2';
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2;
      // Left shell
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, -2); ctx.lineTo(-1, -7); ctx.lineTo(-1, 6);
      ctx.arc(-7.5, 4, 6.5, 0, Math.PI); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Right shell
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(8, -8); ctx.lineTo(4, -2); ctx.lineTo(1, -7); ctx.lineTo(1, 6);
      ctx.arc(7.5, 4, 6.5, 0, Math.PI); ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Golden splat yolk
      ctx.fillStyle = YOLK_GOLD;
      ctx.beginPath(); ctx.ellipse(0, 6, 16, 4, 0, 0, Math.PI * 2); ctx.fill();

      // Cute hatched chick popping up & scuttling
      const hop = blinkOn ? -6 : 0;
      const runDir = crack.side === 'left' ? -1 : 1;
      const runX = runDir * Math.min(28, (crack.timer / 920) * 34);
      ctx.translate(runX, -14 + hop);
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = YOLK_GOLD;
      ctx.beginPath();
      ctx.moveTo(runDir * 5, -2); ctx.lineTo(runDir * 11, 0); ctx.lineTo(runDir * 5, 2);
      ctx.closePath(); ctx.fill();
      // Little half-miss label
      if (crack.half) {
        ctx.fillStyle = COMB_RED;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('1/2', 0, -14);
      }
      ctx.restore();
    }

    _drawMissIcon(ctx, x, y, kind) {
      ctx.save();
      ctx.translate(x, y);
      if (kind === 'ghost') {
        ctx.fillStyle = LCD_GHOST;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'half') {
        ctx.fillStyle = COMB_RED;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 7, 0, Math.PI / 2, Math.PI * 1.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 7, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = COMB_RED;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = LCD_INK; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(4, 3); ctx.moveTo(4, -3); ctx.lineTo(-4, 3); ctx.stroke();
      }
      ctx.restore();
    }

    _drawClock(ctx) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      this._drawDigit(ctx, 368, 12, hh[0], 0.85);
      this._drawDigit(ctx, 390, 12, hh[1], 0.85);
      if (Math.floor(this.blinkClock / 500) % 2 === 0) {
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(413, 21, 3, 3);
        ctx.fillRect(413, 32, 3, 3);
      }
      this._drawDigit(ctx, 420, 12, mm[0], 0.85);
      this._drawDigit(ctx, 442, 12, mm[1], 0.85);
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) {
        this._drawDigit(ctx, 380 + i * 28, 12, s[i], 1);
      }
    }

    _drawDigit(ctx, x, y, ch, scale) {
      const segs = ch === ' ' ? null : SEG_MAP[ch];
      const w = 16 * scale;
      const h = 13 * scale;
      const t = 3.6 * scale;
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

  window.EggGame = EggGame;
})();
