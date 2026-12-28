/* ==========================================================================
   HIGHWAY TO SPACE — Chaos Mashup Mode (v22)
   - Drive a hovering turbo-car down an infinite 3-lane cosmic highway while
     aliens dive from the top firing glowing bullets!
   - Dodge lane barriers + shoot aliens + graze bullets to charge EMP!
   ========================================================================== */
(function () {
  const VW = 380, VH = 520;
  const LANE_X = [104, 190, 276];
  const PLAYER_Y = 418;

  class HighwaySpaceGame {
    constructor() {
      this.screenEl = document.getElementById('screen-highway-space');
      this.canvas = document.getElementById('hs-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-highway-space-preview');
      this.overlayEl = document.getElementById('hs-start-overlay');
      this.overlayMsg = document.getElementById('hs-overlay-msg');
      this.btnStart = document.getElementById('btn-hs-start');
      this.btnLeft = document.getElementById('btn-hs-left');
      this.btnRight = document.getElementById('btn-hs-right');
      this.btnEmp = document.getElementById('btn-hs-emp');
      this.scoreEl = document.getElementById('hs-score-val');
      this.bestEl = document.getElementById('hs-best-val');

      this.status = 'idle';
      this.score = 0; this.highScore = parseInt(localStorage.getItem('hs_best') || '0', 10) || 0;
      this.lane = 1; this.carX = LANE_X[1];
      this.scroll = 0; this.speed = 230; this.emp = 30;
      this.fireCd = 0; this.spawnRoadCd = 1.0; this.spawnAlienCd = 1.2;
      this.bullets = []; this.eBullets = []; this.barriers = []; this.aliens = []; this.fx = [];
      this.stars = Array.from({ length: 55 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2 }));
      this.rafId = null; this.lastFrame = 0; this.time = 0;

      this._bindUI(); this._updateHUD(); this._resize(); this.renderMenuPreview();
    }

    _sound(f1, f2, d, v = 0.06) {
      if (window.SoundFX && window.SoundFX.muted) return;
      const ctx = window.SoundFX ? window.SoundFX.ensureContext() : null;
      if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f1, now); o.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + d);
      g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
      o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + d + 0.02);
    }

    _bindUI() {
      if (this.btnStart) this.btnStart.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame(); });
      if (this.btnLeft) this.btnLeft.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock(); this._move(-1); });
      if (this.btnRight) this.btnRight.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock(); this._move(1); });
      if (this.btnEmp) this.btnEmp.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.triggerEmp(); });
      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock();
          if (this.status !== 'playing') { this.startGame(); return; }
          const r = this.canvas.getBoundingClientRect();
          const rx = (e.clientX - r.left) / Math.max(1, r.width);
          this.lane = rx < 0.34 ? 0 : (rx < 0.67 ? 1 : 2);
          this._sound(320, 480, 0.04, 0.04);
        });
      }
      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this._move(-1); }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this._move(1); }
        else if (k === ' ') { e.preventDefault(); if (this.status === 'playing') this.triggerEmp(); else this.startGame(); }
      });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _move(dir) {
      if (this.status !== 'playing') { this.startGame(); return; }
      const n = Math.max(0, Math.min(2, this.lane + dir));
      if (n !== this.lane) { this.lane = n; this._sound(320, 480, 0.04, 0.04); }
    }

    triggerEmp() {
      if (this.status !== 'playing' || this.emp < 100) return;
      this.emp = 0; this.eBullets = []; this.barriers = [];
      this.aliens.forEach((a) => { this.score += 120; this._boom(a.x, a.y, '#38bdf8'); });
      this.aliens = []; this._sound(120, 1400, 0.35, 0.14);
      this._updateHUD();
    }

    _boom(x, y, c) {
      this.fx.push({ x, y, r: 8, c, life: 0.35 });
    }

    startGame() {
      this.status = 'playing'; this.score = 0; this.lane = 1; this.carX = LANE_X[1];
      this.speed = 230; this.emp = 35;
      this.bullets = []; this.eBullets = []; this.barriers = []; this.aliens = []; this.fx = [];
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._updateHUD(); this._startLoop();
    }

    _updateHUD() {
      if (this.scoreEl) this.scoreEl.textContent = String(Math.floor(this.score)).padStart(5, '0');
      if (this.bestEl) this.bestEl.textContent = String(this.highScore).padStart(5, '0');
      if (this.btnEmp) { this.btnEmp.textContent = `EMP ${Math.floor(this.emp)}%`; this.btnEmp.classList.toggle('primary', this.emp >= 100); }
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
    onDeactivate() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    _gameOver() {
      this.status = 'gameover'; this._sound(180, 36, 0.35, 0.16);
      const fs = Math.floor(this.score);
      if (fs > this.highScore) { this.highScore = fs; localStorage.setItem('hs_best', String(this.highScore)); if (window.updateMenuStats) window.updateMenuStats(); }
      if (window.SuiteCurrency) window.SuiteCurrency.awardFromScore('highway-space', fs);
      if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>WRECKED!</strong> · SCORE ${fs} (HI ${this.highScore})`;
      if (this.overlayEl) this.overlayEl.classList.remove('hidden');
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;

        this.stars.forEach((s) => { s.y += 45 * dt; if (s.y > VH) { s.y = -4; s.x = Math.random() * VW; } });

        if (this.status === 'playing') {
          this.scroll += this.speed * dt;
          this.speed = Math.min(480, this.speed + dt * 5);
          this.score += dt * 40;
          this.carX += (LANE_X[this.lane] - this.carX) * Math.min(1, dt * 18);

          this.fireCd -= dt;
          if (this.fireCd <= 0) {
            this.fireCd = 0.16;
            this.bullets.push({ x: this.carX, y: PLAYER_Y - 26 });
          }
          this.spawnRoadCd -= dt;
          if (this.spawnRoadCd <= 0) {
            const safe = Math.floor(Math.random() * 3);
            for (let i = 0; i < 3; i++) if (i !== safe && Math.random() < 0.65) this.barriers.push({ lane: i, y: -30 });
            this.spawnRoadCd = Math.max(0.85, 1.55 - (this.speed - 230) / 500);
          }
          this.spawnAlienCd -= dt;
          if (this.spawnAlienCd <= 0) {
            const l = Math.floor(Math.random() * 3);
            this.aliens.push({ x: LANE_X[l], y: -24, hp: 2, fireCd: 0.7 });
            this.spawnAlienCd = Math.max(0.75, 1.35 - this.speed / 1200);
          }

          this.bullets = this.bullets.filter((b) => {
            b.y -= 520 * dt;
            for (const a of this.aliens) {
              if (Math.hypot(b.x - a.x, b.y - a.y) < 18) { a.hp--; this._sound(260, 120, 0.05, 0.03); return false; }
            }
            return b.y > -20;
          });
          this.aliens = this.aliens.filter((a) => {
            a.y += 66 * dt; a.fireCd -= dt;
            if (a.fireCd <= 0 && a.y > 20 && a.y < 290) {
              a.fireCd = 1.45;
              this.eBullets.push({ x: a.x, y: a.y + 12, vy: 195 });
            }
            if (a.hp <= 0) { this.score += 100; this.emp = Math.min(100, this.emp + 8); this._boom(a.x, a.y, '#fb923c'); return false; }
            return a.y < VH + 30;
          });
          this.barriers = this.barriers.filter((r) => {
            r.y += this.speed * dt;
            if (Math.abs(LANE_X[r.lane] - this.carX) < 26 && Math.abs(r.y - PLAYER_Y) < 30) this._gameOver();
            return r.y < VH + 40;
          });
          this.eBullets = this.eBullets.filter((b) => {
            b.y += b.vy * dt;
            if (Math.hypot(b.x - this.carX, b.y - PLAYER_Y) < 16) this._gameOver();
            return b.y < VH + 20;
          });
          this._updateHUD();
        }
        this.fx = this.fx.filter((f) => { f.r += 160 * dt; f.life -= dt; return f.life > 0; });

        this._render();
        if (this.screenEl && this.screenEl.classList.contains('active')) this.rafId = requestAnimationFrame(loop);
        else this.rafId = null;
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const cw = this.cw || VW, ch = this.ch || VH;
      ctx.fillStyle = '#070415'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#070415'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      ctx.fillStyle = '#0b0520'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#e2e8f0'; this.stars.forEach((s) => ctx.fillRect(s.x, s.y, s.s, s.s));
      // Cosmic neon highway
      ctx.fillStyle = '#151029'; ctx.fillRect(58, 0, VW - 116, VH);
      ctx.fillStyle = '#ec4899'; ctx.fillRect(54, 0, 5, VH); ctx.fillRect(VW - 59, 0, 5, VH);
      ctx.fillStyle = '#22d3ee';
      for (let i = 0; i < 2; i++) {
        for (let y = -40; y < VH + 40; y += 54) ctx.fillRect(145 + i * 86, y + (this.scroll % 54), 4, 28);
      }

      if (!live) {
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(76, 220, 56, 18);
        ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(190, 110, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(190, 190, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.roundRect(172, PLAYER_Y - 26, 36, 52, 8); ctx.fill();
        return;
      }

      this.barriers.forEach((r) => {
        const x = LANE_X[r.lane];
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(x - 26, r.y - 9, 52, 18);
        ctx.fillStyle = '#111315'; for (let k = -22; k < 22; k += 14) ctx.fillRect(x + k, r.y - 9, 7, 18);
      });
      this.aliens.forEach((a) => {
        ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(a.x, a.y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.fillRect(a.x - 6, a.y - 2, 12, 4);
      });
      this.bullets.forEach((b) => { ctx.fillStyle = '#38bdf8'; ctx.fillRect(b.x - 2.5, b.y - 8, 5, 14); });
      this.eBullets.forEach((b) => {
        ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff1f2'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2); ctx.fill();
      });
      // Hover turbo car
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.roundRect(this.carX - 18, PLAYER_Y - 26, 36, 52, 8); ctx.fill();
      ctx.fillStyle = '#f472b6'; ctx.fillRect(this.carX - 12, PLAYER_Y + 26, 8, 12 + Math.random() * 6); ctx.fillRect(this.carX + 4, PLAYER_Y + 26, 8, 12 + Math.random() * 6);
      this.fx.forEach((f) => { ctx.save(); ctx.globalAlpha = Math.max(0, f.life * 2); ctx.strokeStyle = f.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    }
  }

  window.HighwaySpaceGame = HighwaySpaceGame;
})();
