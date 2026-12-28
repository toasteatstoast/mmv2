/* ==========================================================================
   Nintendo Game & Watch: FIRE ATTACK (Wide Screen, ID-29, 1982)
   - Orange/blue desert fort classic! Attackers with torches approach the
     4 corners (Top-Left, Bot-Left, Top-Right, Bot-Right). Tap the matching
     corner HIT button to swing your hammer and extinguish them (+1 each).
   - 3 fires reaching the fort = Game Over (200/500 clear misses).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const LCD_INK = '#111615';
  const LCD_GHOST = 'rgba(15, 22, 20, 0.06)';
  // 4 corners: 0 TL, 1 TR, 2 BL, 3 BR
  const CORNER_HIT = [
    { x: 148, y: 122 }, { x: 332, y: 122 },
    { x: 118, y: 224 }, { x: 362, y: 224 }
  ];
  const SEG_MAP = {
    0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],4:[0,1,1,0,0,1,1],
    5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]
  };

  class FireAttackGame {
    constructor() {
      this.screenEl = document.getElementById('screen-fire-attack');
      this.canvas = document.getElementById('fa-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('fa-start-overlay');
      this.overlayMsg = document.getElementById('fa-overlay-msg');
      this.btnA = document.getElementById('btn-fa-gamea');
      this.btnB = document.getElementById('btn-fa-gameb');
      this.btnT = document.getElementById('btn-fa-time');
      this.padBtns = [0,1,2,3].map((i) => document.getElementById(`btn-fa-${i}`));

      this.mode = 'GAME_A';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('fa_best') || '0', 10) || 0;
      this.misses = 0;
      this.playerPos = 1;
      this.swingTimer = 0;
      this.attackers = []; // { corner: 0..3, step: 0..3 }
      this.beatAccum = 0;
      this.spawnCd = 1;
      this.burnTimer = 0;
      this.blinkClock = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.bonus200 = false;
      this.bonus500 = false;
      this.previewCanvas = document.getElementById('menu-fire-attack-preview');

      this._bindUI();
      this._resize();
      this.renderMenuPreview();
    }

    _piezo(f, d, dl = 0, v = 0.09) {
      if (window.SoundFX && window.SoundFX._piezo) window.SoundFX._piezo(f, d, dl, v);
    }

    _bindUI() {
      this.padBtns.forEach((btn, pos) => {
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._hit(pos);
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
          this._hit((ry >= 0.55 ? 2 : 0) + (rx >= 0.5 ? 1 : 0));
        });
      }

      if (this.btnA) this.btnA.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (this.btnB) this.btnB.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });
      if (this.btnT) this.btnT.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.enterTimeMode(); });
      const sa = document.getElementById('btn-fa-start-a');
      const sb = document.getElementById('btn-fa-start-b');
      if (sa) sa.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_A'); });
      if (sb) sb.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame('GAME_B'); });

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        const map = { q:0, '1':0, p:1, '2':1, a:2, '3':2, l:3, '4':3 };
        if (k in map) { e.preventDefault(); this._hit(map[k]); }
        else if ((k === 'enter' || k === ' ') && (this.status === 'idle' || this.status === 'gameover')) {
          e.preventDefault(); this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        }
      });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _hit(pos) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status !== 'playing') return;
      this.playerPos = pos;
      this.swingTimer = 0.22;
      this.padBtns.forEach((b, i) => { if (b) b.classList.toggle('active-pos', i === pos); });

      const idx = this.attackers.findIndex((a) => a.corner === pos && a.step >= 2);
      if (idx !== -1) {
        this.attackers.splice(idx, 1);
        const prev = this.score;
        this.score = Math.min(999, this.score + 2);
        if (this.score > this.highScore) {
          this.highScore = this.score;
          localStorage.setItem('fa_best', String(this.highScore));
          if (window.updateMenuStats) window.updateMenuStats();
        }
        if ((!this.bonus200 && prev < 200 && this.score >= 200) || (!this.bonus500 && prev < 500 && this.score >= 500)) {
          if (this.score >= 500) this.bonus500 = true; else this.bonus200 = true;
          this.misses = 0;
          [2093, 2637, 3136, 4186].forEach((f, i) => this._piezo(f, 0.06, i * 0.07, 0.12));
        } else {
          this._piezo(2637, 0.03, 0, 0.11);
          this._piezo(3520, 0.04, 0.035, 0.11);
        }
      } else {
        this._piezo(2200, 0.018, 0, 0.05);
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
      this.score = 0; this.misses = 0; this.playerPos = 1;
      this.attackers = [{ corner: 1, step: 0 }];
      this.beatAccum = 0; this.spawnCd = 2; this.burnTimer = 0;
      this.bonus200 = false; this.bonus500 = false;
      this._setModeBtns(this.mode);
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._piezo(2637, 0.04, 0, 0.1);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME'; this.status = 'time'; this.attackers = [];
      this._setModeBtns('TIME');
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    _beatMs() {
      const isB = this.mode === 'GAME_B';
      return Math.max(isB ? 230 : 300, (isB ? 500 : 620) - (this.score % 100) * 1.8 - Math.floor(this.score / 100) * 20);
    }

    _step() {
      let ignited = false;
      for (let i = this.attackers.length - 1; i >= 0; i--) {
        const a = this.attackers[i];
        a.step++;
        if (a.step >= 4) {
          this.attackers.splice(i, 1);
          ignited = true;
        }
      }
      if (ignited) {
        this.misses++;
        this.status = 'burn';
        this.burnTimer = 0;
        this._piezo(1760, 0.08, 0, 0.13);
        this._piezo(1320, 0.1, 0.09, 0.13);
        this._piezo(880, 0.18, 0.2, 0.14);
        return;
      }
      this._piezo(1450, 0.016, 0, 0.04);
      this.spawnCd--;
      const maxA = this.mode === 'GAME_B' ? 4 : 3;
      if (this.spawnCd <= 0 && this.attackers.length < maxA) {
        const corner = Math.floor(Math.random() * 4);
        if (!this.attackers.some((a) => a.corner === corner)) {
          this.attackers.push({ corner, step: 0 });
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
        if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt / 1000);

        if (this.status === 'burn') {
          this.burnTimer += dt;
          if (this.burnTimer >= 900) {
            if (this.misses >= 3) {
              this.status = 'gameover';
              this._piezo(1760, 0.12, 0, 0.13); this._piezo(1046, 0.2, 0.15, 0.14);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — SCORE ${this.score} (HI ${this.highScore})`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
            } else {
              this.attackers = [];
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
      ctx.fillStyle = '#8ac4d8'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        playerPos: this.playerPos, attackers: this.attackers, score: this.score,
        misses: this.misses, mode: this.mode, status: this.status,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
      });
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#8ac4d8'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, {
        playerPos: 1, attackers: [{ corner: 1, step: 2 }, { corner: 2, step: 1 }],
        score: 98, misses: 0, mode: 'GAME_A', status: 'playing', blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('fire-attack', ctx, st)) return;
      // Blue desert sky + white clouds
      ctx.fillStyle = '#7ec5d8'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.ellipse(320, 62, 52, 22, 0, 0, Math.PI * 2); ctx.ellipse(120, 96, 38, 16, 0, 0, Math.PI * 2); ctx.fill();

      // Desert cliffs & ground
      ctx.fillStyle = '#6c3e26'; ctx.fillRect(0, 260, VW, 40);
      ctx.fillStyle = '#4e9638'; ctx.fillRect(0, 212, 68, 16); ctx.fillRect(412, 212, 68, 16);
      // Cacti
      ctx.fillStyle = '#2d8538';
      ctx.fillRect(58, 220, 12, 42); ctx.fillRect(418, 218, 12, 44);

      // Wooden Fort center
      ctx.fillStyle = '#c89b54';
      ctx.fillRect(142, 168, 196, 94);
      ctx.strokeStyle = '#7a4b1e'; ctx.lineWidth = 2;
      for (let px = 148; px < 334; px += 14) {
        ctx.beginPath(); ctx.moveTo(px, 168); ctx.lineTo(px, 262); ctx.stroke();
      }
      // Watchtower roof
      ctx.fillStyle = '#b57b36';
      ctx.fillRect(184, 114, 112, 54);
      ctx.fillStyle = '#8b4e1e';
      ctx.beginPath(); ctx.moveTo(166, 118); ctx.lineTo(240, 92); ctx.lineTo(314, 118); ctx.closePath(); ctx.fill();
      // Fort gate
      ctx.fillStyle = '#a8763e'; ctx.fillRect(212, 206, 56, 56);
      ctx.strokeRect(212, 206, 56, 56);
      // Purple/blue flag on roof
      ctx.fillStyle = '#7a4b1e'; ctx.fillRect(216, 48, 4, 52);
      ctx.fillStyle = '#b03fa6'; ctx.fillRect(220, 50, 32, 14);
      ctx.fillStyle = '#3c8cd6'; ctx.fillRect(220, 64, 32, 10);

      // Score / Clock
      if (st.status === 'time') {
        const now = new Date();
        this._drawSevenSeg(ctx, String(now.getHours()).padStart(2, '0'), 142, 20, 16, 28, LCD_INK);
        if (st.blinkOn) { ctx.fillStyle = LCD_INK; ctx.fillRect(186, 26, 4, 4); ctx.fillRect(186, 38, 4, 4); }
        this._drawSevenSeg(ctx, String(now.getMinutes()).padStart(2, '0'), 196, 20, 16, 28, LCD_INK);
      } else {
        this._drawSevenSeg(ctx, '8888', 142, 20, 16, 28, LCD_GHOST);
        this._drawSevenSeg(ctx, String(st.score).padStart(4, ' '), 142, 20, 16, 28, LCD_INK);
      }

      // Attackers with torches!
      for (const a of st.attackers) {
        const isL = a.corner === 0 || a.corner === 2;
        const isT = a.corner === 0 || a.corner === 1;
        const baseY = isT ? 148 : 244;
        const x = isL ? 32 + a.step * 34 : VW - 32 - a.step * 34;
        ctx.fillStyle = LCD_INK;
        ctx.beginPath(); ctx.arc(x, baseY - 22, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - 6, baseY - 14, 12, 16);
        ctx.fillRect(x + (isL ? 8 : -16), baseY - 26, 6, 16);
        // Flame glow
        ctx.fillStyle = '#e04f1f';
        ctx.beginPath(); ctx.arc(x + (isL ? 11 : -13), baseY - 30, 7, 0, Math.PI * 2); ctx.fill();
      }

      // Player cowboy swinging hammer at active corner
      const hp = CORNER_HIT[st.playerPos];
      ctx.fillStyle = LCD_INK;
      ctx.beginPath(); ctx.arc(hp.x, hp.y - 26, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(hp.x - 14, hp.y - 34, 28, 4); // cowboy hat brim
      ctx.fillRect(hp.x - 7, hp.y - 16, 14, 22);
      // Hammer swing
      const side = (st.playerPos === 0 || st.playerPos === 2) ? -1 : 1;
      ctx.fillRect(hp.x + side * 12, hp.y - (this.swingTimer > 0 ? 12 : 24), side * 20, 12);

      // Fire flash on burn miss
      if (st.status === 'burn' && st.blinkOn) {
        ctx.fillStyle = '#e03e1f';
        ctx.beginPath(); ctx.arc(240, 120, 32, 0, Math.PI * 2); ctx.fill();
      }

      // Mode & Miss
      ctx.fillStyle = LCD_INK; ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillText(st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A'), 20, 58);
      if (st.misses > 0) ctx.fillText('FIRE ' + '●'.repeat(st.misses), 20, 78);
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

  window.FireAttackGame = FireAttackGame;
})();
