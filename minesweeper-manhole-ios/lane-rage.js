/* ==========================================================================
   LANE RAGE — Infinite 3-Lane Highway Dodge (v22)
   - Clean 3-lane snap controls (Left / Middle / Right via arrows, A/D, tap,
     swipe, or HUD buttons)
   - Oncoming traffic, roadblocks, oil slicks (wobble/glitch), speed-boost
     strips, and collectible coins (SuiteCurrency!)
   - Always-passable wave generator with subtle lane telegraph markers
   - Near-miss GRAZE sparks & combo multiplier
   - Toggleable themes: SYNTH (Synthwave Night Drive) & LCD (Brick-Game)
   ========================================================================== */
(function () {
  const VW = 380, VH = 520;
  const LANE_X = [104, 190, 276];
  const PLAYER_Y = 418;

  class RageAudio {
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    playTone(f1, f2, dur, type = 'square', vol = 0.08) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + dur);
      g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + dur + 0.02);
    }
    playSnap() { this.playTone(320, 480, 0.045, 'triangle', 0.07); }
    playGraze() { this.playTone(760, 1420, 0.09, 'sawtooth', 0.06); }
    playBoost() { this.playTone(220, 880, 0.22, 'sawtooth', 0.09); }
    playOil() { this.playTone(260, 110, 0.18, 'triangle', 0.09); }
    playCrash() { this.playTone(180, 38, 0.36, 'sawtooth', 0.18); }
  }

  class LaneRageGame {
    constructor() {
      this.screenEl = document.getElementById('screen-lane-rage');
      this.canvas = document.getElementById('lr-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-lane-rage-preview');
      this.overlayEl = document.getElementById('lr-start-overlay');
      this.overlayMsg = document.getElementById('lr-overlay-msg');
      this.btnStart = document.getElementById('btn-lr-start');
      this.btnTheme = document.getElementById('btn-lr-theme');
      this.btnLeft = document.getElementById('btn-lr-left');
      this.btnRight = document.getElementById('btn-lr-right');
      this.scoreEl = document.getElementById('lr-score-val');
      this.bestEl = document.getElementById('lr-best-val');

      this.audio = new RageAudio();
      this.theme = localStorage.getItem('lr_theme') || 'synth';
      this.status = 'idle';
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('lr_best') || '0', 10) || 0;
      this.lane = 1;
      this.carX = LANE_X[1];
      this.speed = 240;
      this.scroll = 0;
      this.combo = 1;
      this.boostTimer = 0;
      this.wobbleTimer = 0;
      this.shakeTimer = 0;
      this.spawnTimer = 0.8;
      this.entities = [];
      this.sparks = [];
      this.popups = [];
      this.swipeX = null;
      this.rafId = null; this.lastFrame = 0; this.time = 0;

      this._bindUI();
      this._updateHUD();
      this._resize();
      this.renderMenuPreview();
    }

    _bindUI() {
      if (this.btnStart) this.btnStart.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame(); });
      if (this.btnTheme) this.btnTheme.addEventListener('click', () => {
        this.theme = this.theme === 'synth' ? 'lcd' : 'synth';
        localStorage.setItem('lr_theme', this.theme);
        this.btnTheme.textContent = this.theme === 'synth' ? 'SYNTH' : 'LCD';
        this.renderMenuPreview();
      });
      if (this.btnLeft) this.btnLeft.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock(); this._move(-1); });
      if (this.btnRight) this.btnRight.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock(); this._move(1); });

      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock();
          if (this.status !== 'playing') { this.startGame(); return; }
          this.swipeX = e.clientX;
          const r = this.canvas.getBoundingClientRect();
          const rx = (e.clientX - r.left) / Math.max(1, r.width);
          const target = rx < 0.34 ? 0 : (rx < 0.67 ? 1 : 2);
          if (target !== this.lane) { this.lane = target; this.audio.playSnap(); }
        });
        this.canvas.addEventListener('pointermove', (e) => {
          if (this.swipeX === null || this.status !== 'playing') return;
          const dx = e.clientX - this.swipeX;
          if (Math.abs(dx) > 36) {
            this._move(dx > 0 ? 1 : -1);
            this.swipeX = e.clientX;
          }
        });
        const rel = () => { this.swipeX = null; };
        this.canvas.addEventListener('pointerup', rel);
        this.canvas.addEventListener('pointercancel', rel);
      }

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this._move(-1); }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this._move(1); }
        else if ((k === 'enter' || k === ' ') && this.status !== 'playing') { e.preventDefault(); this.startGame(); }
      });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _move(dir) {
      if (this.status !== 'playing') { this.startGame(); return; }
      const next = Math.max(0, Math.min(2, this.lane + dir));
      if (next !== this.lane) { this.lane = next; this.audio.playSnap(); }
    }

    startGame() {
      this.status = 'playing';
      this.score = 0; this.lane = 1; this.carX = LANE_X[1];
      this.speed = 250; this.combo = 1;
      this.boostTimer = 0; this.wobbleTimer = 0; this.shakeTimer = 0;
      this.entities = []; this.sparks = []; this.popups = [];
      this.spawnTimer = 0.65;
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._updateHUD();
      this._startLoop();
    }

    _spawnWave() {
      // Guarantee at least 1 safe lane on every wave!
      const safeLane = Math.floor(Math.random() * 3);
      const count = this.speed > 430 ? (Math.random() < 0.65 ? 2 : 1) : (Math.random() < 0.45 ? 2 : 1);
      const blocked = [];
      for (let i = 0; i < 3; i++) if (i !== safeLane) blocked.push(i);
      blocked.sort(() => Math.random() - 0.5);

      for (let i = 0; i < Math.min(count, blocked.length); i++) {
        const lane = blocked[i];
        const roll = Math.random();
        const type = roll < 0.56 ? 'car' : (roll < 0.80 ? 'barrier' : 'oil');
        this.entities.push({ lane, y: -64, type, grazed: false, color: ['#ef4444', '#f59e0b', '#a855f7', '#06b6d4'][Math.floor(Math.random() * 4)] });
      }
      // Optional boost strip or coin in the safe lane!
      if (Math.random() < 0.42) {
        this.entities.push({ lane: safeLane, y: -64, type: Math.random() < 0.42 ? 'boost' : 'coin', grazed: false });
      }
    }

    _addSparks(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 140;
        this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.4 + Math.random() * 0.25 });
      }
    }

    _updateHUD() {
      if (this.scoreEl) this.scoreEl.textContent = String(Math.floor(this.score)).padStart(5, '0');
      if (this.bestEl) this.bestEl.textContent = String(this.highScore).padStart(5, '0');
      if (this.btnTheme) this.btnTheme.textContent = this.theme === 'synth' ? 'SYNTH' : 'LCD';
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
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;

        if (this.status === 'playing') {
          const curSpeed = this.speed + (this.boostTimer > 0 ? 190 : 0);
          this.scroll += curSpeed * dt;
          this.speed = Math.min(620, this.speed + dt * 9.5);
          this.score += curSpeed * dt * 0.08 * (this.boostTimer > 0 ? 2 : 1);
          if (this.boostTimer > 0) this.boostTimer -= dt;
          if (this.wobbleTimer > 0) this.wobbleTimer -= dt;
          if (this.shakeTimer > 0) this.shakeTimer -= dt;

          // Smooth snap interpolation
          this.carX += (LANE_X[this.lane] - this.carX) * Math.min(1, dt * 18);

          this.spawnTimer -= dt;
          if (this.spawnTimer <= 0) {
            this._spawnWave();
            this.spawnTimer = Math.max(0.55, 1.35 - (this.speed - 250) / 520);
          }

          const kept = [];
          for (const e of this.entities) {
            e.y += curSpeed * dt * (e.type === 'car' ? 1.18 : 1.0);
            const dx = Math.abs(LANE_X[e.lane] - this.carX);
            const dy = Math.abs(e.y - PLAYER_Y);

            if (e.type === 'coin' && dx < 32 && dy < 36) {
              if (window.SuiteCurrency) window.SuiteCurrency.add(3, 'lane-rage-coin');
              this.score += 35;
              this.popups.push({ x: LANE_X[e.lane], y: e.y, text: '+3¢', color: '#fde047', life: 0.7 });
              this._addSparks(LANE_X[e.lane], e.y, '#fde047', 6);
              continue;
            }
            if (e.type === 'boost' && dx < 34 && dy < 36) {
              this.boostTimer = 1.6;
              this.score += 60;
              this.audio.playBoost();
              this.popups.push({ x: LANE_X[e.lane], y: e.y, text: 'BOOST!', color: '#38bdf8', life: 0.8 });
              this._addSparks(LANE_X[e.lane], e.y, '#38bdf8', 12);
              continue;
            }
            if (e.type === 'oil' && dx < 28 && dy < 28) {
              this.wobbleTimer = 1.2;
              this.audio.playOil();
              this.popups.push({ x: this.carX, y: PLAYER_Y - 26, text: 'SLIP!', color: '#a855f7', life: 0.7 });
              continue;
            }
            if ((e.type === 'car' || e.type === 'barrier') && dx < 26 && dy < 34) {
              this.status = 'gameover';
              this.shakeTimer = 0.5;
              this.audio.playCrash();
              this._addSparks(this.carX, PLAYER_Y, '#fb7185', 24);
              const finalScore = Math.floor(this.score);
              if (finalScore > this.highScore) {
                this.highScore = finalScore;
                localStorage.setItem('lr_best', String(this.highScore));
                if (window.updateMenuStats) window.updateMenuStats();
              }
              if (window.SuiteCurrency) window.SuiteCurrency.awardFromScore('lane-rage', finalScore);
              if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>CRASH!</strong> SCORE ${finalScore} · HI ${this.highScore}`;
              if (this.overlayEl) this.overlayEl.classList.remove('hidden');
              break;
            }
            // Near-miss GRAZE bonus when passing close in adjacent lane!
            if (!e.grazed && (e.type === 'car' || e.type === 'barrier') && e.y > PLAYER_Y + 12 && dx > 26 && dx < 94) {
              e.grazed = true;
              this.score += 25 * this.combo;
              this.combo = Math.min(8, this.combo + 1);
              this.audio.playGraze();
              this._addSparks(this.carX + (LANE_X[e.lane] > this.carX ? 18 : -18), PLAYER_Y, '#facc15', 8);
              this.popups.push({ x: this.carX, y: PLAYER_Y - 30, text: `GRAZE x${this.combo}`, color: '#facc15', life: 0.65 });
            }
            if (e.y < VH + 80) kept.push(e);
          }
          if (this.status === 'playing') this.entities = kept;
          this._updateHUD();
        }

        this.sparks = this.sparks.filter((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; return s.life > 0; });
        this.popups = this.popups.filter((p) => { p.y -= 48 * dt; p.life -= dt; return p.life > 0; });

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
      ctx.fillStyle = this.theme === 'lcd' ? '#8b9972' : '#090714';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * 10 : 0;
      const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * 10 : 0;
      ctx.translate((cw - VW * s) / 2 + sx, (ch - VH * s) / 2 + sy);
      ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = this.theme === 'lcd' ? '#8b9972' : '#090714';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      const isLcd = this.theme === 'lcd';
      if (isLcd) {
        ctx.fillStyle = '#9aa87f'; ctx.fillRect(0, 0, VW, VH);
        // Side brick walls
        for (let y = -40; y < VH + 40; y += 44) {
          const yy = y + (this.scroll % 44);
          ctx.fillStyle = '#2d3324';
          ctx.fillRect(22, yy, 24, 30); ctx.fillRect(VW - 46, yy, 24, 30);
        }
        // Faint ghost lane dividers
        ctx.fillStyle = 'rgba(30,36,20,0.14)';
        for (let i = 0; i < 2; i++) {
          const lx = 147 + i * 86;
          for (let y = 0; y < VH; y += 36) ctx.fillRect(lx - 2, y + (this.scroll % 36), 4, 18);
        }
      } else {
        // Synthwave night drive backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, VH);
        bg.addColorStop(0, '#140826'); bg.addColorStop(0.28, '#2d114d'); bg.addColorStop(1, '#090714');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
        // Road asphalt
        ctx.fillStyle = '#12101f'; ctx.fillRect(58, 0, VW - 116, VH);
        // Glowing magenta curbs
        ctx.fillStyle = '#f43f5e'; ctx.fillRect(54, 0, 5, VH); ctx.fillRect(VW - 59, 0, 5, VH);
        // Scrolling cyan lane dashes
        ctx.fillStyle = '#38bdf8';
        for (let i = 0; i < 2; i++) {
          const lx = 147 + i * 86;
          for (let y = -40; y < VH + 40; y += 54) {
            ctx.globalAlpha = 0.72;
            ctx.fillRect(lx - 2, y + (this.scroll % 54), 4, 28);
          }
        }
        ctx.globalAlpha = 1;
        // Subtle telegraphing glow strips along top for incoming cars
        if (live) {
          this.entities.forEach((e) => {
            if ((e.type === 'car' || e.type === 'barrier') && e.y < 10) {
              ctx.fillStyle = 'rgba(244,63,94,0.38)';
              ctx.fillRect(LANE_X[e.lane] - 28, 0, 56, 12);
            }
          });
        }
      }

      // Entities
      const drawList = live ? this.entities : [
        { lane: 0, y: 180, type: 'car', color: '#ef4444' },
        { lane: 2, y: 260, type: 'barrier' },
        { lane: 1, y: 140, type: 'boost' }
      ];
      drawList.forEach((e) => {
        const x = LANE_X[e.lane], y = e.y;
        if (isLcd) {
          ctx.fillStyle = '#1c2116';
          if (e.type === 'car') { ctx.fillRect(x - 16, y - 24, 32, 48); ctx.fillRect(x - 22, y - 16, 44, 12); ctx.fillRect(x - 22, y + 6, 44, 12); }
          else if (e.type === 'barrier') { ctx.fillRect(x - 26, y - 10, 52, 20); }
          else if (e.type === 'coin') { ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); }
          else if (e.type === 'boost') { ctx.fillRect(x - 12, y - 18, 24, 36); }
          else { ctx.beginPath(); ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2); ctx.fill(); }
          return;
        }
        if (e.type === 'car') {
          ctx.fillStyle = e.color || '#ef4444'; ctx.beginPath(); ctx.roundRect(x - 19, y - 28, 38, 56, 8); ctx.fill();
          ctx.fillStyle = '#0f172a'; ctx.fillRect(x - 14, y - 12, 28, 18);
          ctx.fillStyle = '#fef08a'; ctx.fillRect(x - 15, y + 22, 8, 5); ctx.fillRect(x + 7, y + 22, 8, 5);
        } else if (e.type === 'barrier') {
          ctx.fillStyle = '#f59e0b'; ctx.fillRect(x - 28, y - 10, 56, 20);
          ctx.fillStyle = '#111315'; for (let k = -24; k < 24; k += 16) ctx.fillRect(x + k, y - 10, 8, 20);
        } else if (e.type === 'oil') {
          ctx.fillStyle = '#4c1d95'; ctx.beginPath(); ctx.ellipse(x, y, 24, 14, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(192,132,252,0.5)'; ctx.beginPath(); ctx.ellipse(x - 6, y - 3, 10, 4, 0.2, 0, Math.PI * 2); ctx.fill();
        } else if (e.type === 'boost') {
          ctx.fillStyle = 'rgba(56,189,248,0.85)';
          ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 18, y + 4); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x + 6, y + 22); ctx.lineTo(x - 6, y + 22); ctx.lineTo(x - 6, y + 4); ctx.lineTo(x - 18, y + 4); ctx.closePath(); ctx.fill();
        } else if (e.type === 'coin') {
          ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 4, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Player car + headlight cones + tail-light streaks
      const wob = this.wobbleTimer > 0 ? Math.sin(this.time * 36) * 8 : 0;
      const px = (live ? this.carX : LANE_X[1]) + wob;
      if (isLcd) {
        ctx.fillStyle = '#151910';
        ctx.fillRect(px - 16, PLAYER_Y - 26, 32, 52);
        ctx.fillRect(px - 22, PLAYER_Y - 16, 44, 12);
        ctx.fillRect(px - 22, PLAYER_Y + 8, 44, 12);
      } else {
        // Volumetric headlight cones
        const hg = ctx.createLinearGradient(px, PLAYER_Y - 26, px, PLAYER_Y - 150);
        hg.addColorStop(0, 'rgba(254,249,195,0.42)'); hg.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(px - 16, PLAYER_Y - 26); ctx.lineTo(px - 42, PLAYER_Y - 150); ctx.lineTo(px + 42, PLAYER_Y - 150); ctx.lineTo(px + 16, PLAYER_Y - 26); ctx.closePath(); ctx.fill();
        // Tail-light streak
        ctx.fillStyle = 'rgba(244,63,94,0.5)';
        ctx.fillRect(px - 15, PLAYER_Y + 26, 6, this.boostTimer > 0 ? 48 : 22);
        ctx.fillRect(px + 9, PLAYER_Y + 26, 6, this.boostTimer > 0 ? 48 : 22);
        // Car chassis
        ctx.fillStyle = this.boostTimer > 0 ? '#38bdf8' : '#22d3ee';
        ctx.beginPath(); ctx.roundRect(px - 19, PLAYER_Y - 28, 38, 56, 8); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.fillRect(px - 13, PLAYER_Y - 16, 26, 16);
        ctx.fillStyle = '#f43f5e'; ctx.fillRect(px - 15, PLAYER_Y + 22, 8, 4); ctx.fillRect(px + 7, PLAYER_Y + 22, 8, 4);
      }

      // Sparks & popups
      this.sparks.forEach((s) => { ctx.save(); ctx.globalAlpha = Math.max(0, s.life * 2); ctx.fillStyle = s.color; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); ctx.restore(); });
      this.popups.forEach((p) => { ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.font = '900 13px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
    }
  }

  window.LaneRageGame = LaneRageGame;
})();
