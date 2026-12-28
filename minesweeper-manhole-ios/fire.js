/* ==========================================================================
   Nintendo Game & Watch: FIRE (Wide Screen FR-27, 1981)
   - Multi-story red-balcony burning building left, rounded siren ambulance
     with red cross right, green hedges along the ground beneath 3 red bounce
     marks. Two firemen hold a trampoline across 3 positions (LEFT / RIGHT).
   - Victims jump out and bounce 3 times across the arcs into the ambulance
     (+1 per bounce, +1 bonus on save).
   - 3 misses = Game Over; 200 & 500 clear misses!
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_SHADOW = 'rgba(15, 22, 20, 0.16)';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.055)';
  const BALCONY_RED = '#c43b31';
  const FLAME_PINK = '#d94858';
  const FLAME_ORANGE = '#e38232';
  const HEDGE_DARK = '#2c683d';
  const HEDGE_MID = '#428f52';
  const HEDGE_LIGHT = '#69b06c';
  const SIREN_BLUE = '#2a6fd1';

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
      if (!window.SoundFX || window.SoundFX.muted) return;
      if (window.SoundFX._piezo) window.SoundFX._piezo(f, d, dl, v);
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
      ctx.fillStyle = '#a9b3a3';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, {
        trampPos: this.trampPos, victims: this.victims, splat: this.splat,
        score: this.score, misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 260) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#a9b3a3';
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

      // Wide Screen FR-27 reflective olive-cream LCD panel
      const g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, '#c8d1c2');
      g.addColorStop(0.65, '#b6c1b0');
      g.addColorStop(1, '#9ca896');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle diagonal glass reflection
      ctx.fillStyle = 'rgba(255, 255, 245, 0.09)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(175, 0); ctx.lineTo(80, VH); ctx.lineTo(0, VH);
      ctx.closePath(); ctx.fill();

      // 1. MULTI-STORY BURNING BUILDING WITH RED BALCONIES (LEFT)
      this._drawBuilding(ctx, st.blinkOn);

      // 2. BOLD PINK / RED / ORANGE FLAME CLOUD & SMOKE
      this._drawFlames(ctx, st.blinkOn);

      // 3. GREEN HEDGES & GROUND WITH 3 RED BOUNCE MARKS
      this._drawHedgesAndGround(ctx, st.trampPos);

      // 4. ICONIC ROUNDED AMBULANCE WITH RED CROSS & FLASHING RED/BLUE SIREN (RIGHT)
      this._drawAmbulance(ctx, st.blinkOn);

      // 5. Ghost arc positions
      ctx.fillStyle = LCD_GHOST;
      ARC.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill(); });

      // 6. Active victims bouncing across arcs
      st.victims.forEach((v) => {
        const p = ARC[v.step];
        if (!p) return;
        this._drawVictim(ctx, p.x, p.y, v.step % 3);
      });

      // 7. Firemen + trampoline (flexes when a victim lands on that bounce!)
      TRAMP_X.forEach((x, idx) => {
        const on = idx === st.trampPos;
        const bounceHit = on && st.victims.some((v) => BOUNCE_STEP[v.step] === idx);
        this._drawFiremen(ctx, x, 212, on, bounceHit);
      });

      // 8. Splat / miss puff
      if (st.splat) {
        const sx = TRAMP_X[st.splat.pos];
        ctx.fillStyle = LCD_INK;
        ctx.beginPath(); ctx.ellipse(sx, 258, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = BALCONY_RED;
        ctx.fillRect(sx - 12, 246, 24, 10);
        ctx.fillStyle = '#fff5f0';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('OH!', sx, 254);
      }

      // 9. Score or TIME clock & mode label
      if (st.status === 'time') {
        this._drawClock(ctx);
      } else {
        this._drawScore(ctx, st.score);
      }
      ctx.fillStyle = LCD_INK;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(st.mode === 'TIME' ? 'TIME' : (st.mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 94, 286);

      // Miss icons
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = st.misses > 0 ? LCD_INK : LCD_SHADOW;
      ctx.fillText('MISS', 180, 40);
      for (let i = 0; i < 3; i++) {
        const hit = i < st.misses;
        const mx = 224 + i * 20;
        ctx.fillStyle = hit ? BALCONY_RED : LCD_GHOST;
        ctx.beginPath(); ctx.arc(mx, 36, 6, 0, Math.PI * 2); ctx.fill();
        if (hit) {
          ctx.strokeStyle = '#fffaf5'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(mx - 2.6, 33.4); ctx.lineTo(mx + 2.6, 38.6);
          ctx.moveTo(mx + 2.6, 33.4); ctx.lineTo(mx - 2.6, 38.6); ctx.stroke();
        }
      }
    }

    _drawBuilding(ctx, blinkOn) {
      // Main tall multi-story silhouette
      ctx.fillStyle = '#242926';
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(66, 22);
      ctx.lineTo(74, 266);
      ctx.lineTo(0, 266);
      ctx.closePath();
      ctx.fill();

      // Subtle brickwork edge highlight
      ctx.fillStyle = '#363d39';
      ctx.fillRect(0, 22, 16, 244);

      // 4 stories of windows + iconic FR-27 red balconies!
      for (let floor = 0; floor < 4; floor++) {
        const wy = 48 + floor * 52;
        const wx = 18 + floor * 2;
        const balX = wx + 22;

        // Recessed window pane (flickering warm glow on upper floors)
        ctx.fillStyle = floor === 0
          ? (blinkOn ? FLAME_ORANGE : FLAME_PINK)
          : (floor === 1 ? (blinkOn ? '#e89d58' : '#734232') : '#9aa694');
        ctx.fillRect(wx, wy, 20, 26);
        ctx.strokeStyle = LCD_INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wx, wy, 20, 26);
        // Window mullion
        ctx.beginPath();
        ctx.moveTo(wx + 10, wy); ctx.lineTo(wx + 10, wy + 26);
        ctx.moveTo(wx, wy + 13); ctx.lineTo(wx + 20, wy + 13);
        ctx.stroke();

        // Bold RED balcony deck & vertical railing jutting right!
        ctx.fillStyle = BALCONY_RED;
        ctx.fillRect(balX, wy + 24, 34, 6); // deck slab
        ctx.fillRect(balX, wy + 12, 34, 3); // top rail
        // Vertical iron pickets
        for (let px = balX + 3; px <= balX + 31; px += 7) {
          ctx.fillRect(px, wy + 12, 2.5, 13);
        }
        ctx.strokeStyle = LCD_INK;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(balX, wy + 24, 34, 6);
      }

      // Roof cornice ledge
      ctx.fillStyle = BALCONY_RED;
      ctx.fillRect(0, 18, 70, 7);
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, 18, 70, 7);
    }

    _drawFlames(ctx, blinkOn) {
      // Soft dark smoke puff curling above the building
      ctx.fillStyle = 'rgba(20, 24, 22, 0.22)';
      ctx.beginPath();
      ctx.arc(82, blinkOn ? 22 : 18, 16, 0, Math.PI * 2);
      ctx.arc(104, blinkOn ? 18 : 24, 14, 0, Math.PI * 2);
      ctx.arc(124, blinkOn ? 26 : 22, 10, 0, Math.PI * 2);
      ctx.fill();

      // Bold outer pink/red flame cloud billowing from upper balcony
      ctx.save();
      ctx.fillStyle = FLAME_PINK;
      ctx.beginPath();
      ctx.moveTo(56, 62);
      ctx.quadraticCurveTo(64, 30, 86, 34);
      ctx.lineTo(blinkOn ? 104 : 96, 18);
      ctx.lineTo(106, 40);
      ctx.lineTo(blinkOn ? 132 : 118, 30);
      ctx.lineTo(114, 52);
      ctx.lineTo(blinkOn ? 136 : 120, 62);
      ctx.lineTo(88, 70);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner bright orange flame tongue
      ctx.fillStyle = FLAME_ORANGE;
      ctx.beginPath();
      ctx.moveTo(62, 60);
      ctx.lineTo(blinkOn ? 92 : 86, 38);
      ctx.lineTo(94, 50);
      ctx.lineTo(blinkOn ? 114 : 104, 48);
      ctx.lineTo(86, 64);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawHedgesAndGround(ctx, trampPos) {
      // Lower earth / sidewalk strip
      ctx.fillStyle = '#474f48';
      ctx.fillRect(0, 264, VW, 36);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(0, 262, VW, 4);

      // Iconic green hedges along the bottom row beneath the 3 bounce marks
      const hedgeCenters = [98, 128, 160, 192, 224, 256, 288, 320, 352, 382];
      hedgeCenters.forEach((hx, i) => {
        const r = i % 2 === 0 ? 18 : 15;
        ctx.fillStyle = HEDGE_DARK;
        ctx.beginPath(); ctx.arc(hx, 262, r, Math.PI, 0); ctx.fill();
        ctx.fillStyle = HEDGE_MID;
        ctx.beginPath(); ctx.arc(hx - 2, 260, r * 0.78, Math.PI, 0); ctx.fill();
        ctx.fillStyle = HEDGE_LIGHT;
        ctx.beginPath(); ctx.arc(hx - 4, 256, r * 0.38, Math.PI, 0); ctx.fill();
      });

      // 3 distinct RED bounce mark pads at TRAMP_X[0..2]
      TRAMP_X.forEach((tx, idx) => {
        const on = idx === trampPos;
        ctx.fillStyle = on ? '#e04236' : BALCONY_RED;
        ctx.fillRect(tx - 24, 264, 48, 8);
        ctx.strokeStyle = LCD_INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx - 24, 264, 48, 8);
        // Little upward chevron highlight on active bounce mark
        if (on) {
          ctx.fillStyle = '#fff5e6';
          ctx.beginPath();
          ctx.moveTo(tx - 6, 270); ctx.lineTo(tx, 265.5); ctx.lineTo(tx + 6, 270);
          ctx.closePath(); ctx.fill();
        }
      });
    }

    _drawAmbulance(ctx, blinkOn) {
      ctx.save();
      // Siren beacon on roof (alternates bright RED & BLUE flashes!)
      const sx = 418;
      const sy = 166;
      // Flashing light rays
      if (blinkOn) {
        ctx.strokeStyle = '#e03e36';
      } else {
        ctx.strokeStyle = SIREN_BLUE;
      }
      ctx.lineWidth = 2.5;
      for (let a = -0.8; a <= 0.8; a += 0.4) {
        ctx.beginPath();
        ctx.moveTo(sx + Math.sin(a) * 11, sy - Math.cos(a) * 11);
        ctx.lineTo(sx + Math.sin(a) * 20, sy - Math.cos(a) * 20);
        ctx.stroke();
      }
      // Siren dome
      ctx.fillStyle = blinkOn ? '#e03e36' : SIREN_BLUE;
      ctx.beginPath(); ctx.arc(sx, sy + 2, 8, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = LCD_INK; ctx.lineWidth = 1.8; ctx.stroke();
      // Siren base
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(sx - 10, sy + 1, 20, 4);

      // Iconic rounded ambulance body
      ctx.fillStyle = '#f2f3ed';
      ctx.strokeStyle = LCD_INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(392, 244);
      ctx.lineTo(392, 184);
      ctx.quadraticCurveTo(392, 170, 408, 170);
      ctx.lineTo(446, 170);
      ctx.quadraticCurveTo(458, 170, 462, 184);
      ctx.lineTo(474, 210);
      ctx.quadraticCurveTo(478, 214, 478, 222);
      ctx.lineTo(478, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rear open rescue bay shadow on left side
      ctx.fillStyle = '#252b27';
      ctx.fillRect(393, 184, 7, 50);

      // Red racing stripe along lower body
      ctx.fillStyle = BALCONY_RED;
      ctx.fillRect(398, 228, 79, 6);

      // Windshield window
      ctx.fillStyle = '#739cb5';
      ctx.beginPath();
      ctx.moveTo(448, 182); ctx.lineTo(458, 182); ctx.lineTo(468, 206); ctx.lineTo(448, 206);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = LCD_INK; ctx.lineWidth = 2; ctx.stroke();

      // Bold RED CROSS emblem centered on side panel
      ctx.fillStyle = '#d9382e';
      ctx.fillRect(421, 184, 9, 28);
      ctx.fillRect(411.5, 193.5, 28, 9);

      // Front bumper & glowing headlight
      ctx.fillStyle = '#f5c742';
      ctx.fillRect(472, 222, 6, 8);
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(470, 238, 10, 6);

      // Round wheels with hubcaps
      [412, 456].forEach((wx) => {
        ctx.fillStyle = LCD_INK;
        ctx.beginPath(); ctx.arc(wx, 248, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d8dcd2';
        ctx.beginPath(); ctx.arc(wx, 248, 5.5, 0, Math.PI * 2); ctx.fill();
      });

      ctx.restore();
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

    _drawFiremen(ctx, cx, y, active, bounceHit) {
      const col = active ? LCD_INK : LCD_GHOST;
      ctx.save();
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 4;
      // Trampoline sheet (dips slightly on impact!)
      const dip = bounceHit ? 7 : 0;
      ctx.beginPath();
      ctx.moveTo(cx - 28, y);
      ctx.quadraticCurveTo(cx, y + dip, cx + 28, y);
      ctx.stroke();
      // Left & right firemen with classic helmets
      [-36, 36].forEach((dx) => {
        ctx.beginPath(); ctx.arc(cx + dx, y - 16, 6, 0, Math.PI * 2); ctx.fill();
        if (active) {
          ctx.fillStyle = BALCONY_RED;
          ctx.fillRect(cx + dx - 7, y - 22, 14, 4);
          ctx.fillStyle = col;
        }
        ctx.beginPath();
        ctx.moveTo(cx + dx, y - 10); ctx.lineTo(cx + dx, y + 18);
        ctx.moveTo(cx + dx, y - 2); ctx.lineTo(cx + (dx < 0 ? -24 : 24), y);
        ctx.moveTo(cx + dx, y + 18); ctx.lineTo(cx + dx - 8, y + 38);
        ctx.moveTo(cx + dx, y + 18); ctx.lineTo(cx + dx + 8, y + 38);
        ctx.stroke();
      });
      ctx.restore();
    }

    _drawClock(ctx) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      this._drawDigit(ctx, 368, 18, hh[0], 0.85);
      this._drawDigit(ctx, 390, 18, hh[1], 0.85);
      if (Math.floor(this.blinkClock / 500) % 2 === 0) {
        ctx.fillStyle = LCD_INK;
        ctx.fillRect(413, 27, 3, 3);
        ctx.fillRect(413, 38, 3, 3);
      }
      this._drawDigit(ctx, 420, 18, mm[0], 0.85);
      this._drawDigit(ctx, 442, 18, mm[1], 0.85);
    }

    _drawScore(ctx, score) {
      const s = String(Math.min(999, Math.max(0, score))).padStart(3, ' ');
      for (let i = 0; i < 3; i++) {
        this._drawDigit(ctx, 376 + i * 28, 18, s[i], 1);
      }
    }

    _drawDigit(ctx, x, y, ch, scale = 1) {
      const segs = ch === ' ' ? null : SEG_MAP[ch];
      const w = 18 * scale, h = 15 * scale, t = 4 * scale;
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
