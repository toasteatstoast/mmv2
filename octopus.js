/* ==========================================================================
   Nintendo Game & Watch: OCTOPUS (Wide Screen, OC-22, 1981)
   - Authentic reflective LCD panel matching the classic 1981 reference image
   - Left brown boat + hanging rope + spare divers + green seaweed & coral
   - Giant black Octopus perched on sunken shipwreck with 4 sweeping segmented
     tentacles (reaching out & retracting independently on a classic LCD beat)
   - 5-position diver path (rope -> seabed -> sunken treasure chest)
   - RIGHT moves toward chest & grabs gold (+1 each); LEFT retreats to boat
     (+3 bonus when returning with treasure!)
   - Game A, Game B, live TIME clock mode, 200/500-point diver restore
   - Uses classic piezo buzzer via window.SoundFX
   ========================================================================== */

(function () {
  const VW = 480;
  const VH = 300;

  const LCD_BG_TOP = '#bccac6';
  const LCD_BG_MID = '#abb9b5';
  const LCD_BG_BOT = '#9ba9a5';
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.055)';

  // 5 discrete diver positions (0 = rope safe zone, 1..3 = seabed, 4 = chest)
  const DIVER_POS = [
    { x: 96,  y: 152 }, // 0: on rope beneath boat
    { x: 162, y: 214 }, // 1: seabed left (guarded by Tentacle 0)
    { x: 224, y: 226 }, // 2: seabed mid-left (guarded by Tentacle 1)
    { x: 286, y: 230 }, // 3: seabed mid-right (guarded by Tentacle 2)
    { x: 342, y: 232 }  // 4: treasure chest (guarded by Tentacle 3)
  ];

  // 4 sweeping segmented tentacles radiating from the octopus head (365, 112)
  // Last point in each array is right at the corresponding DIVER_POS[i+1]!
  const TENTACLE_PATHS = [
    // T0 -> guards pos 1
    [
      { x: 326, y: 112, r: 11 },
      { x: 280, y: 124, r: 10 },
      { x: 232, y: 142, r: 9  },
      { x: 192, y: 168, r: 8  },
      { x: 166, y: 204, r: 7.5 }
    ],
    // T1 -> guards pos 2
    [
      { x: 336, y: 132, r: 10.5 },
      { x: 296, y: 156, r: 9.5  },
      { x: 256, y: 184, r: 8.5  },
      { x: 228, y: 216, r: 7.5  }
    ],
    // T2 -> guards pos 3
    [
      { x: 356, y: 148, r: 10  },
      { x: 326, y: 176, r: 9   },
      { x: 296, y: 202, r: 8   },
      { x: 286, y: 224, r: 7   }
    ],
    // T3 -> guards pos 4 (treasure chest!)
    [
      { x: 380, y: 152, r: 9.5 },
      { x: 368, y: 182, r: 8.5 },
      { x: 352, y: 208, r: 7.5 },
      { x: 342, y: 228, r: 7   }
    ]
  ];

  const SEG_MAP = {
    0: [1,1,1,1,1,1,0], 1: [0,1,1,0,0,0,0], 2: [1,1,0,1,1,0,1],
    3: [1,1,1,1,0,0,1], 4: [0,1,1,0,0,1,1], 5: [1,0,1,1,0,1,1],
    6: [1,0,1,1,1,1,1], 7: [1,1,1,0,0,0,0], 8: [1,1,1,1,1,1,1], 9: [1,1,1,1,0,1,1]
  };

  class OctopusGame {
    constructor() {
      this.screenEl = document.getElementById('screen-octopus');
      this.canvas = document.getElementById('oc-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('oc-start-overlay');
      this.overlayMsg = document.getElementById('oc-overlay-msg');

      this.btnGameA = document.getElementById('btn-oc-gamea');
      this.btnGameB = document.getElementById('btn-oc-gameb');
      this.btnTime = document.getElementById('btn-oc-time');
      this.btnLeft = document.getElementById('btn-oc-left');
      this.btnRight = document.getElementById('btn-oc-right');

      this.mode = 'GAME_A'; // 'GAME_A' | 'GAME_B' | 'TIME'
      this.status = 'idle'; // 'idle' | 'playing' | 'caught' | 'gameover' | 'time'
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('oc_best') || '0', 10) || 0;
      this.lives = 3; // divers left (current + spares)
      this.diverPos = 0;
      this.carrying = false;
      this.grabAnim = 0;
      this.bonus200 = false;
      this.bonus500 = false;

      // 4 tentacles: len = current visible segments (0..maxLen), dir = 1 extending / -1 retracting
      this.tentacles = TENTACLE_PATHS.map((path, i) => ({
        maxLen: path.length,
        len: i === 0 ? 2 : (i === 1 ? 1 : 0),
        dir: i % 2 === 0 ? 1 : -1,
        hold: 0
      }));

      this.caughtEvent = null; // { timer, tentacleIdx }
      this.lastFrame = 0;
      this.beatAccum = 0;
      this.blinkClock = 0;
      this.rafId = null;

      this.menuPreviewCanvas = document.getElementById('menu-octopus-preview');

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(freq, dur, delay = 0, vol = 0.1) {
      if (window.SoundFX && window.SoundFX._piezo) {
        window.SoundFX._piezo(freq, dur, delay, vol);
      }
    }

    _bindUI() {
      const bindBtn = (btn, dir) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._handleInput(dir);
        });
        const rel = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', rel);
        btn.addEventListener('pointerleave', rel);
        btn.addEventListener('pointercancel', rel);
      };
      bindBtn(this.btnLeft, -1);
      bindBtn(this.btnRight, 1);

      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          if (this.status === 'idle' || this.status === 'gameover') {
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
            return;
          }
          const rect = this.canvas.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
          this._handleInput(relX < 0.5 ? -1 : 1);
        });
      }

      if (this.btnGameA) this.btnGameA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnGameB) this.btnGameB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnTime) this.btnTime.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });

      const sa = document.getElementById('btn-oc-start-a');
      const sb = document.getElementById('btn-oc-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') {
          e.preventDefault();
          if (this.btnLeft) this.btnLeft.classList.add('pressed');
          this._handleInput(-1);
        } else if (k === 'arrowright' || k === 'd') {
          e.preventDefault();
          if (this.btnRight) this.btnRight.classList.add('pressed');
          this._handleInput(1);
        } else if (k === 'enter' || k === ' ') {
          if (this.status === 'idle' || this.status === 'gameover') {
            e.preventDefault();
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if ((k === 'arrowleft' || k === 'a') && this.btnLeft) this.btnLeft.classList.remove('pressed');
        if ((k === 'arrowright' || k === 'd') && this.btnRight) this.btnRight.classList.remove('pressed');
      });

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) {
          this._resize();
          this._render();
        }
      });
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
        if (this.overlayMsg) this.overlayMsg.innerHTML = 'PAUSED — SELECT GAME A OR GAME B';
        if (this.overlayEl) this.overlayEl.classList.remove('hidden');
      }
    }

    _resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = rect.width;
      this.ch = rect.height;
    }

    _setModeButtons(m) {
      if (this.btnGameA) this.btnGameA.classList.toggle('active', m === 'GAME_A');
      if (this.btnGameB) this.btnGameB.classList.toggle('active', m === 'GAME_B');
      if (this.btnTime) this.btnTime.classList.toggle('active', m === 'TIME');
    }

    startGame(mode = 'GAME_A') {
      this.mode = mode === 'GAME_B' ? 'GAME_B' : 'GAME_A';
      this.status = 'playing';
      this.score = 0;
      this.lives = 3;
      this.diverPos = 0;
      this.carrying = false;
      this.grabAnim = 0;
      this.bonus200 = false;
      this.bonus500 = false;
      this.caughtEvent = null;
      this.beatAccum = 0;

      this.tentacles.forEach((t, i) => {
        t.len = i === 0 ? 1 : (i === 2 ? 1 : 0);
        t.dir = 1;
        t.hold = 0;
      });

      this._setModeButtons(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.11);
      this._piezo(3136, 0.06, 0.05, 0.11);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME';
      this.status = 'time';
      this.caughtEvent = null;
      this.beatAccum = 0;
      this._setModeButtons('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _handleInput(dir) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing') return;

      if (dir === 1) {
        if (this.diverPos < 4) {
          this.diverPos++;
          this._piezo(2100, 0.022, 0, 0.07);
          this._checkCaught();
        } else {
          // At the treasure chest -> grab gold (+1 point per press!)
          this.carrying = true;
          this.grabAnim = 0.22;
          this._addScore(1);
          this._piezo(2800, 0.035, 0, 0.11);
        }
      } else if (dir === -1) {
        if (this.diverPos > 0) {
          const next = this.diverPos - 1;
          // Authentic OC-22 rule: cannot climb back up to the boat empty-handed
          if (next === 0 && !this.carrying) {
            this.diverPos = 0;
            this._piezo(1500, 0.025, 0, 0.06);
            return;
          }
          this.diverPos = next;
          this._piezo(1920, 0.022, 0, 0.07);
          if (this.diverPos === 0 && this.carrying) {
            // Safely returned treasure to boat (+3 bonus points!)
            this.carrying = false;
            this._addScore(3);
            this._piezo(2637, 0.04, 0, 0.12);
            this._piezo(3136, 0.04, 0.05, 0.12);
            this._piezo(3951, 0.06, 0.1, 0.12);
          } else {
            this._checkCaught();
          }
        }
      }
    }

    _addScore(pts) {
      const prev = this.score;
      this.score = Math.min(999, this.score + pts);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('oc_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
      // Authentic 200 & 500 point spare diver restore!
      if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
        if (this.score >= 500) this.bonus500 = true;
        else this.bonus200 = true;
        if (this.lives < 3) this.lives = 3;
        this._piezo(2093, 0.06, 0, 0.12);
        this._piezo(2637, 0.06, 0.07, 0.12);
        this._piezo(3136, 0.06, 0.14, 0.12);
        this._piezo(4186, 0.09, 0.21, 0.13);
      }
    }

    _getBeatMs() {
      if (this.status === 'time') return 580;
      const isB = this.mode === 'GAME_B';
      const base = isB ? 380 : 510;
      const minB = isB ? 200 : 250;
      const cycle = this.score % 100;
      const tier = Math.floor(this.score / 100);
      return Math.max(minB, base - tier * 20 - cycle * 1.5);
    }

    _stepTentacles() {
      const isB = this.mode === 'GAME_B';
      // Move 1–2 tentacles each beat for classic rhythmic LCD readability
      const moves = isB ? 2 : 1;
      for (let m = 0; m < moves; m++) {
        const idx = Math.floor(Math.random() * 4);
        const t = this.tentacles[idx];
        if (t.hold > 0) {
          t.hold--;
          continue;
        }
        t.len += t.dir;
        if (t.len >= t.maxLen) {
          t.len = t.maxLen;
          t.dir = -1;
          t.hold = isB ? 0 : 1;
        } else if (t.len <= 0) {
          t.len = 0;
          t.dir = 1;
          t.hold = Math.random() < 0.4 ? 1 : 0;
        }
      }
      if (this.status === 'playing') {
        this._piezo(1320, 0.018, 0, 0.045);
        this._checkCaught();
      }
    }

    _checkCaught() {
      if (this.diverPos === 0) return; // boat rope is safe!
      const tIdx = this.diverPos - 1;
      const t = this.tentacles[tIdx];
      if (t && t.len >= t.maxLen) {
        this.status = 'caught';
        this.caughtEvent = { timer: 0, tentacleIdx: tIdx };
        this.carrying = false;
        this._piezo(1760, 0.08, 0, 0.14);
        this._piezo(1397, 0.09, 0.1, 0.14);
        this._piezo(987,  0.18, 0.21, 0.15);
      }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrame);
        this.lastFrame = now;
        this.blinkClock += dt;
        if (this.grabAnim > 0) this.grabAnim = Math.max(0, this.grabAnim - dt / 1000);

        if (this.status === 'caught' && this.caughtEvent) {
          this.caughtEvent.timer += dt;
          if (this.caughtEvent.timer >= 1050) {
            this.lives--;
            // Pull back threatening tentacles slightly on respawn
            this.tentacles.forEach((t) => { t.len = Math.min(1, t.len); t.dir = 1; });
            this.diverPos = 0;
            this.caughtEvent = null;
            if (this.lives <= 0) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.14);
              this._piezo(1480, 0.12, 0.14, 0.14);
              this._piezo(1046, 0.2,  0.28, 0.15);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.status = 'playing';
              this.beatAccum = 0;
            }
          }
        } else if (this.status === 'playing' || this.status === 'time') {
          this.beatAccum += dt;
          const bms = this._getBeatMs();
          if (this.beatAccum >= bms) {
            this.beatAccum -= bms;
            this._stepTentacles();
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

    /* ---------------- 1981 OCTOPUS LCD RENDERER ---------------- */

    _render() {
      const ctx = this.ctx;
      const cw = this.cw || VW;
      const ch = this.ch || VH;
      ctx.fillStyle = LCD_BG_BOT;
      ctx.fillRect(0, 0, cw, ch);

      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        diverPos: this.diverPos,
        carrying: this.carrying,
        grabAnim: this.grabAnim,
        lives: this.lives,
        score: this.score,
        mode: this.mode,
        status: this.status,
        tentacles: this.tentacles,
        caughtEvent: this.caughtEvent,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.menuPreviewCanvas) return;
      const ctx = this.menuPreviewCanvas.getContext('2d');
      const cw = this.menuPreviewCanvas.width;
      const ch = this.menuPreviewCanvas.height;
      ctx.fillStyle = LCD_BG_BOT;
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        diverPos: 4,
        carrying: true,
        grabAnim: 0,
        lives: 3,
        score: 89,
        mode: 'GAME_A',
        status: 'playing',
        tentacles: [
          { maxLen: 5, len: 5 },
          { maxLen: 4, len: 3 },
          { maxLen: 4, len: 4 },
          { maxLen: 4, len: 2 }
        ],
        caughtEvent: null,
        blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('octopus', ctx, st)) return;
      // 1. Reflective brushed LCD backing
      const grad = ctx.createLinearGradient(0, 0, VW, VH);
      grad.addColorStop(0, LCD_BG_TOP);
      grad.addColorStop(0.5, LCD_BG_MID);
      grad.addColorStop(1, LCD_BG_BOT);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VW, VH);

      // 2. Printed Color Overlay: Water waves, brown boat, shipwreck, seaweed, chest
      this._drawOverlayArt(ctx);

      // 3. Faint Ghost LCD segments
      this._drawSevenSeg(ctx, '8888', 298, 22, 18, 30, LCD_GHOST);
      for (const p of DIVER_POS) this._drawDiver(ctx, p.x, p.y, false, LCD_GHOST, false);
      for (const path of TENTACLE_PATHS) {
        for (const seg of path) {
          ctx.fillStyle = LCD_GHOST;
          ctx.beginPath(); ctx.arc(seg.x, seg.y, seg.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 4. Active 7-segment Score or Live Clock
      if (st.status === 'time') {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        this._drawSevenSeg(ctx, hh, 286, 22, 18, 30, LCD_INK);
        if (st.blinkOn) {
          ctx.fillStyle = LCD_INK;
          ctx.fillRect(334, 30, 4, 4);
          ctx.fillRect(334, 42, 4, 4);
        }
        this._drawSevenSeg(ctx, mm, 344, 22, 18, 30, LCD_INK);
      } else {
        this._drawSevenSeg(ctx, String(st.score).padStart(4, ' '), 298, 22, 18, 30, LCD_INK);
      }

      // 5. Spare divers sitting in the rowboat (up to 2 spares)
      const spares = Math.max(0, st.lives - 1);
      for (let i = 0; i < spares; i++) {
        this._drawHeadIcon(ctx, 84 + i * 24, 62, LCD_INK);
      }

      // 6. Giant Black Octopus Body perched on the sunken ship
      this._drawOctopusBody(ctx, LCD_SHADOW, 3, 3);
      this._drawOctopusBody(ctx, LCD_INK, 0, 0);

      // 7. Active Segmented Tentacles
      for (let ti = 0; ti < TENTACLE_PATHS.length; ti++) {
        const path = TENTACLE_PATHS[ti];
        const len = st.tentacles[ti].len;
        for (let si = 0; si < len && si < path.length; si++) {
          const seg = path[si];
          // Shadow
          ctx.fillStyle = LCD_SHADOW;
          ctx.beginPath(); ctx.arc(seg.x + 2, seg.y + 2, seg.r, 0, Math.PI * 2); ctx.fill();
          // Ink segment + LCD inner suction ring cutout
          ctx.fillStyle = LCD_INK;
          ctx.beginPath(); ctx.arc(seg.x, seg.y, seg.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = LCD_BG_MID;
          ctx.beginPath(); ctx.arc(seg.x, seg.y, seg.r * 0.34, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 8. Active Diver (unless caught!)
      if (!st.caughtEvent) {
        const dp = DIVER_POS[st.diverPos];
        const bounceY = st.grabAnim > 0 ? -4 : 0;
        this._drawDiver(ctx, dp.x, dp.y + bounceY, st.carrying, LCD_SHADOW, true, 2, 2);
        this._drawDiver(ctx, dp.x, dp.y + bounceY, st.carrying, LCD_INK, true, 0, 0);
      } else if (st.blinkOn) {
        // Blink diver caught at tentacle tip
        const dp = DIVER_POS[st.diverPos];
        this._drawDiver(ctx, dp.x, dp.y - 16, false, LCD_INK, true, 0, 0);
      }

      // 9. Bottom-left GAME A / B / TIME white inset tag (matches reference image!)
      ctx.fillStyle = '#d3dcd9';
      ctx.fillRect(10, 240, 84, 34);
      ctx.strokeStyle = '#6c7a76';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, 240, 84, 34);
      ctx.fillStyle = LCD_INK;
      ctx.font = '900 13px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A');
      ctx.fillText(label, 20, 262);
    }

    _drawOverlayArt(ctx) {
      // Blue ocean surface waves
      ctx.strokeStyle = '#2A8AA8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let wy = 78; wy <= 122; wy += 20) {
        for (let wx = 8; wx < VW - 12; wx += 56) {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 14, wy - 6, wx + 28, wy);
          ctx.quadraticCurveTo(wx + 42, wy + 6, wx + 52, wy);
          ctx.stroke();
        }
      }

      // Brown rowboat on upper-left surface
      ctx.fillStyle = '#7D2E20';
      ctx.beginPath();
      ctx.moveTo(56, 70);
      ctx.lineTo(156, 70);
      ctx.lineTo(144, 82);
      ctx.lineTo(66, 82);
      ctx.closePath();
      ctx.fill();

      // Diving rope dropping down left side
      ctx.strokeStyle = '#232826';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(96, 82);
      ctx.quadraticCurveTo(66, 152, 92, 232);
      ctx.stroke();

      // Sunken shipwreck mast & wooden ribs on right
      ctx.fillStyle = '#6A2E1F';
      ctx.strokeStyle = '#542116';
      ctx.lineWidth = 3;
      // Tilted mast
      ctx.beginPath();
      ctx.moveTo(432, 82);
      ctx.lineTo(446, 230);
      ctx.stroke();
      // Crow's nest
      ctx.fillRect(420, 82, 22, 12);
      // Hull planks
      ctx.beginPath();
      ctx.moveTo(392, 180);
      ctx.lineTo(476, 162);
      ctx.lineTo(476, 256);
      ctx.lineTo(396, 256);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = LCD_BG_MID;
      ctx.lineWidth = 2;
      for (let py = 188; py < 252; py += 14) {
        ctx.beginPath(); ctx.moveTo(394, py); ctx.lineTo(474, py - 8); ctx.stroke();
      }

      // Brown seabed floor
      ctx.fillStyle = '#5E2B14';
      ctx.fillRect(0, 248, VW, 52);
      ctx.fillStyle = '#A64D20';
      ctx.fillRect(0, 246, VW, 5);

      // Green seaweed & orange coral on seabed left
      ctx.fillStyle = '#2E8028';
      [[102, 246, 36], [116, 246, 48], [134, 246, 32], [202, 246, 42]].forEach(([sx, sy, sh]) => {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx - 8, sy - sh * 0.5, sx + 2, sy - sh);
        ctx.quadraticCurveTo(sx + 8, sy - sh * 0.5, sx + 6, sy);
        ctx.fill();
      });
      ctx.fillStyle = '#C96A22';
      [[38, 242], [52, 236], [68, 242]].forEach(([cx, cy]) => {
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
      });

      // Sunken Treasure Chest on right seabed + gold coin mound!
      ctx.fillStyle = '#D9B98A';
      ctx.beginPath();
      ctx.ellipse(404, 252, 46, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Open wooden chest
      ctx.fillStyle = '#4E2012';
      ctx.fillRect(374, 214, 48, 30);
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(379, 218, 38, 8);
      ctx.strokeStyle = '#111615';
      ctx.lineWidth = 2;
      ctx.strokeRect(374, 214, 48, 30);
    }

    _drawOctopusBody(ctx, fill, ox, oy) {
      ctx.save();
      ctx.translate(378 + ox, 108 + oy);
      ctx.fillStyle = fill;
      // Classic rounded octopus mantle head
      ctx.beginPath();
      ctx.ellipse(10, -8, 42, 34, -0.18, 0, Math.PI * 2);
      ctx.fill();
      // Lower brow & tentacle base
      ctx.beginPath();
      ctx.ellipse(-18, 12, 32, 24, 0.1, 0, Math.PI * 2);
      ctx.fill();
      if (fill === LCD_INK) {
        // Classic sleepy/menacing LCD cutout eyes
        ctx.fillStyle = LCD_BG_MID;
        ctx.beginPath();
        ctx.arc(-10, -4, 7, 0, Math.PI * 2);
        ctx.arc(10, -8, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(-13, -6, 6, 4);
        ctx.fillRect(7, -10, 6, 4);
      }
      ctx.restore();
    }

    _drawHeadIcon(ctx, x, y, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      if (fill === LCD_INK) {
        ctx.strokeStyle = LCD_BG_MID;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y);
        ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
        ctx.stroke();
      }
    }

    _drawDiver(ctx, x, y, carrying, fill, showDetails, ox = 0, oy = 0) {
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.lineCap = 'round';

      // Old-school brass diving helmet
      ctx.beginPath();
      ctx.arc(0, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      // Torso
      ctx.fillRect(-6, -8, 12, 16);
      // Legs kicking
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-4, 8); ctx.lineTo(-10, 18);
      ctx.moveTo(4, 8);  ctx.lineTo(10, 18);
      // Arms
      ctx.moveTo(-6, -4); ctx.lineTo(-16, -12);
      ctx.moveTo(6, -4);  ctx.lineTo(16, -12);
      ctx.stroke();

      // Gold treasure bag carried when returning!
      if (carrying) {
        ctx.beginPath();
        ctx.arc(-18, -4, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (showDetails && fill === LCD_INK) {
        // Crosshair helmet faceplate (matches reference image!)
        ctx.strokeStyle = LCD_BG_MID;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -18); ctx.lineTo(6, -18);
        ctx.moveTo(0, -24);  ctx.lineTo(0, -12);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSevenSeg(ctx, str, x, y, w, h, color) {
      const t = 3.4;
      ctx.fillStyle = color;
      for (let i = 0; i < str.length; i++) {
        const m = SEG_MAP[str[i]];
        if (!m) continue;
        const dx = x + i * (w + 7);
        const hh = h / 2;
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

  window.OctopusGame = OctopusGame;
})();
