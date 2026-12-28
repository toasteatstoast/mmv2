/* ==========================================================================
   BOOLETS vs ALIENS — Neon Bullet-Hell Space Fighter (v22)
   - Parallax deep-space starfield, volumetric drifting nebulae, glowing
     additive lasers, hit-flash frames, explosion shockwaves & boss hit-stop!
   - Squadrons, diving kamikaze ships, shielded heavy cruisers & multi-phase
     bosses with sweeping spiral/fan bullet-hell patterns.
   - Power-ups: SPREAD, BEAM, SHIELD, WINGMEN. Grazing bullets charges EMP!
   ========================================================================== */
(function () {
  const VW = 380, VH = 520;

  class BulletAudio {
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _blip(f1, f2, d, type = 'sawtooth', vol = 0.05) {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + d);
      g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
      o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now + d + 0.02);
    }
    playShoot() { this._blip(980, 320, 0.05, 'triangle', 0.028); }
    playHit() { this._blip(240, 90, 0.055, 'square', 0.04); }
    playBoom() { this._blip(160, 32, 0.25, 'sawtooth', 0.13); }
    playPower() { this._blip(520, 1280, 0.16, 'sine', 0.08); }
    playEmp() { this._blip(90, 1420, 0.4, 'sawtooth', 0.16); }
    playGraze() { this._blip(1320, 1980, 0.04, 'sine', 0.03); }
  }

  class BooletsAliensGame {
    constructor() {
      this.screenEl = document.getElementById('screen-boolets-aliens');
      this.canvas = document.getElementById('ba-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-boolets-aliens-preview');
      this.overlayEl = document.getElementById('ba-start-overlay');
      this.overlayMsg = document.getElementById('ba-overlay-msg');
      this.btnStart = document.getElementById('btn-ba-start');
      this.btnEmp = document.getElementById('btn-ba-emp');
      this.scoreEl = document.getElementById('ba-score-val');
      this.empEl = document.getElementById('ba-emp-val');
      this.livesEl = document.getElementById('ba-lives-val');

      this.audio = new BulletAudio();
      this.status = 'idle';
      this.score = 0; this.highScore = parseInt(localStorage.getItem('ba_best') || '0', 10) || 0;
      this.lives = 3; this.wave = 1; this.empCharge = 40;
      this.px = VW / 2; this.py = VH - 68;
      this.weapon = 'single'; // single | spread | beam
      this.weaponTimer = 0; this.shieldTimer = 0; this.wingTimer = 0;
      this.invuln = 0; this.hitStop = 0; this.shake = 0;
      this.fireCd = 0; this.waveTimer = 0; this.boss = null;

      this.stars = Array.from({ length: 70 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2.2, v: 26 + Math.random() * 90 }));
      this.nebulae = [
        { x: 90, y: 120, r: 140, c: 'rgba(139,92,246,0.16)' },
        { x: 300, y: 310, r: 160, c: 'rgba(14,165,233,0.14)' },
        { x: 180, y: 450, r: 130, c: 'rgba(236,72,153,0.12)' }
      ];
      this.bullets = []; this.eBullets = []; this.enemies = []; this.powers = []; this.fx = [];
      this.keys = {}; this.drag = false;
      this.rafId = null; this.lastFrame = 0; this.time = 0;

      this._bindUI();
      this._updateHUD();
      this._resize();
      this.renderMenuPreview();
    }

    _bindUI() {
      if (this.btnStart) this.btnStart.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.startGame(); });
      if (this.btnEmp) this.btnEmp.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.triggerEmp(); });

      if (this.canvas) {
        const toV = (e) => {
          const r = this.canvas.getBoundingClientRect();
          const s = Math.min(r.width / VW, r.height / VH);
          const ox = (r.width - VW * s) / 2, oy = (r.height - VH * s) / 2;
          return { x: (e.clientX - r.left - ox) / Math.max(0.01, s), y: (e.clientY - r.top - oy) / Math.max(0.01, s) };
        };
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock();
          if (this.status !== 'playing') { this.startGame(); return; }
          this.drag = true; const p = toV(e); this.px = Math.max(18, Math.min(VW - 18, p.x)); this.py = Math.max(60, Math.min(VH - 22, p.y));
        });
        this.canvas.addEventListener('pointermove', (e) => {
          if (!this.drag || this.status !== 'playing') return;
          const p = toV(e); this.px = Math.max(18, Math.min(VW - 18, p.x)); this.py = Math.max(60, Math.min(VH - 22, p.y));
        });
        const rel = () => { this.drag = false; };
        this.canvas.addEventListener('pointerup', rel); this.canvas.addEventListener('pointercancel', rel);
      }

      window.addEventListener('keydown', (e) => {
        if (!this.screenEl || !this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        this.keys[k] = true;
        if (k === ' ' || k === 'b') { e.preventDefault(); if (this.status === 'playing') this.triggerEmp(); else this.startGame(); }
      });
      window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    startGame() {
      this.status = 'playing'; this.score = 0; this.lives = 3; this.wave = 1;
      this.empCharge = 50; this.px = VW / 2; this.py = VH - 68;
      this.weapon = 'single'; this.weaponTimer = 0; this.shieldTimer = 2.0; this.wingTimer = 0;
      this.invuln = 1.0; this.hitStop = 0; this.boss = null;
      this.bullets = []; this.eBullets = []; this.enemies = []; this.powers = []; this.fx = [];
      this.waveTimer = 0.6;
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      this._updateHUD(); this._startLoop();
    }

    triggerEmp() {
      if (this.status !== 'playing' || this.empCharge < 100) return;
      this.empCharge = 0; this.shake = 0.45; this.audio.playEmp();
      this.fx.push({ x: this.px, y: this.py, r: 12, maxR: 480, color: '#38bdf8', kind: 'ring', life: 0.45 });
      this.eBullets = [];
      for (const e of this.enemies) { e.hp -= 6; e.flash = 0.14; }
      if (this.boss) { this.boss.hp -= 12; this.boss.flash = 0.14; }
      this._updateHUD();
    }

    _spawnWave() {
      if (this.wave % 4 === 0 && !this.boss) {
        this.boss = { x: VW / 2, y: -50, targetY: 96, hp: 36 + this.wave * 10, maxHp: 36 + this.wave * 10, flash: 0, phase: 0, fireCd: 0.8 };
        return;
      }
      const n = 4 + Math.min(4, Math.floor(this.wave / 2));
      const kind = this.wave % 3 === 0 ? 'cruiser' : (this.wave % 2 === 0 ? 'diver' : 'squad');
      for (let i = 0; i < n; i++) {
        this.enemies.push({
          x: 48 + (i / Math.max(1, n - 1)) * (VW - 96),
          y: -30 - i * 18,
          kind,
          hp: kind === 'cruiser' ? 6 : (kind === 'diver' ? 2 : 1),
          flash: 0, fireCd: 0.7 + Math.random() * 1.1, seed: Math.random() * 10
        });
      }
      this.wave++;
    }

    _explode(x, y, color, big = false) {
      this.fx.push({ x, y, r: 6, maxR: big ? 84 : 38, color, kind: 'ring', life: 0.35 });
      for (let i = 0; i < (big ? 24 : 10); i++) {
        const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * (big ? 220 : 120);
        this.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, kind: 'spark', life: 0.4 + Math.random() * 0.25 });
      }
    }

    _updateHUD() {
      if (this.scoreEl) this.scoreEl.textContent = String(this.score).padStart(6, '0');
      if (this.empEl) this.empEl.textContent = `${Math.floor(this.empCharge)}%`;
      if (this.livesEl) this.livesEl.textContent = '♥'.repeat(Math.max(0, this.lives));
      if (this.btnEmp) this.btnEmp.classList.toggle('primary', this.empCharge >= 100);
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

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now; this.time += dt;

        this.stars.forEach((s) => { s.y += s.v * dt; if (s.y > VH) { s.y = -4; s.x = Math.random() * VW; } });
        if (this.hitStop > 0) { this.hitStop -= dt; this._render(); this.rafId = requestAnimationFrame(loop); return; }
        if (this.shake > 0) this.shake -= dt;

        if (this.status === 'playing') {
          const spd = 260;
          if (this.keys.arrowleft || this.keys.a) this.px -= spd * dt;
          if (this.keys.arrowright || this.keys.d) this.px += spd * dt;
          if (this.keys.arrowup || this.keys.w) this.py -= spd * dt;
          if (this.keys.arrowdown || this.keys.s) this.py += spd * dt;
          this.px = Math.max(18, Math.min(VW - 18, this.px));
          this.py = Math.max(50, Math.min(VH - 22, this.py));

          if (this.invuln > 0) this.invuln -= dt;
          if (this.shieldTimer > 0) this.shieldTimer -= dt;
          if (this.wingTimer > 0) this.wingTimer -= dt;
          if (this.weaponTimer > 0) { this.weaponTimer -= dt; if (this.weaponTimer <= 0) this.weapon = 'single'; }

          // Auto-fire
          this.fireCd -= dt;
          if (this.fireCd <= 0) {
            this.fireCd = this.weapon === 'beam' ? 0.08 : 0.13;
            this.audio.playShoot();
            if (this.weapon === 'spread') {
              [-0.26, 0, 0.26].forEach((a) => this.bullets.push({ x: this.px, y: this.py - 16, vx: Math.sin(a) * 420, vy: -520, dmg: 1, color: '#38bdf8' }));
            } else if (this.weapon === 'beam') {
              this.bullets.push({ x: this.px - 6, y: this.py - 18, vx: 0, vy: -640, dmg: 1.5, color: '#f472b6' });
              this.bullets.push({ x: this.px + 6, y: this.py - 18, vx: 0, vy: -640, dmg: 1.5, color: '#f472b6' });
            } else {
              this.bullets.push({ x: this.px, y: this.py - 16, vx: 0, vy: -540, dmg: 1, color: '#22d3ee' });
            }
            if (this.wingTimer > 0) {
              this.bullets.push({ x: this.px - 24, y: this.py, vx: 0, vy: -500, dmg: 1, color: '#fde047' });
              this.bullets.push({ x: this.px + 24, y: this.py, vx: 0, vy: -500, dmg: 1, color: '#fde047' });
            }
          }

          if (!this.boss && this.enemies.length === 0) {
            this.waveTimer -= dt;
            if (this.waveTimer <= 0) { this._spawnWave(); this.waveTimer = 1.6; }
          }

          // Update Boss
          if (this.boss) {
            const b = this.boss;
            b.y += (b.targetY - b.y) * Math.min(1, dt * 3);
            b.x = VW / 2 + Math.sin(this.time * 1.1) * 108;
            if (b.flash > 0) b.flash -= dt;
            b.fireCd -= dt;
            if (b.fireCd <= 0) {
              b.phase += 0.38; b.fireCd = 0.28;
              const spokes = b.hp < b.maxHp * 0.5 ? 7 : 5;
              for (let i = 0; i < spokes; i++) {
                const ang = b.phase + (i / spokes) * Math.PI * 2;
                this.eBullets.push({ x: b.x, y: b.y + 18, vx: Math.cos(ang) * 145, vy: Math.sin(ang) * 145 + 30, grazed: false });
              }
            }
          }

          // Update Enemies
          this.enemies = this.enemies.filter((e) => {
            if (e.flash > 0) e.flash -= dt;
            e.y += (e.kind === 'diver' ? 145 : (e.kind === 'cruiser' ? 46 : 70)) * dt;
            e.x += Math.sin(this.time * 2.4 + e.seed) * (e.kind === 'diver' ? 88 : 32) * dt;
            e.fireCd -= dt;
            if (e.fireCd <= 0 && e.y > 20 && e.y < 320) {
              e.fireCd = e.kind === 'cruiser' ? 1.1 : 1.7;
              const ang = Math.atan2(this.py - e.y, this.px - e.x);
              this.eBullets.push({ x: e.x, y: e.y + 12, vx: Math.cos(ang) * 155, vy: Math.sin(ang) * 155, grazed: false });
            }
            if (e.hp <= 0) {
              this.score += e.kind === 'cruiser' ? 350 : 120;
              this.audio.playBoom(); this._explode(e.x, e.y, '#fb923c', e.kind === 'cruiser');
              if (Math.random() < 0.28) {
                const kinds = ['spread', 'beam', 'shield', 'wing', 'coin'];
                this.powers.push({ x: e.x, y: e.y, kind: kinds[Math.floor(Math.random() * kinds.length)] });
              }
              return false;
            }
            return e.y < VH + 40;
          });

          // Player bullets vs enemies & boss
          this.bullets = this.bullets.filter((b) => {
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.y < -20) return false;
            for (const e of this.enemies) {
              if (Math.hypot(b.x - e.x, b.y - e.y) < (e.kind === 'cruiser' ? 24 : 16)) {
                e.hp -= b.dmg; e.flash = 0.08; this.audio.playHit(); return false;
              }
            }
            if (this.boss && Math.hypot(b.x - this.boss.x, b.y - this.boss.y) < 38) {
              this.boss.hp -= b.dmg; this.boss.flash = 0.08; this.audio.playHit();
              if (this.boss.hp <= 0) {
                this.score += 1800; this.hitStop = 0.16; this.shake = 0.55;
                this._explode(this.boss.x, this.boss.y, '#facc15', true);
                this.audio.playEmp(); this.boss = null; this.eBullets = []; this.wave++;
                if (window.SuiteCurrency) window.SuiteCurrency.add(25, 'boolets-boss');
              }
              return false;
            }
            return true;
          });

          // Enemy bullets vs player + GRAZE!
          this.eBullets = this.eBullets.filter((b) => {
            b.x += b.vx * dt; b.y += b.vy * dt;
            const d = Math.hypot(b.x - this.px, b.y - this.py);
            if (!b.grazed && d < 32 && d > 9) {
              b.grazed = true; this.empCharge = Math.min(100, this.empCharge + 4); this.score += 20; this.audio.playGraze();
            }
            if (d < 9 && this.invuln <= 0) {
              if (this.shieldTimer > 0) { this.shieldTimer = 0; this.invuln = 0.8; this.audio.playPower(); return false; }
              this.lives--; this.invuln = 1.4; this.shake = 0.4; this.audio.playBoom(); this._explode(this.px, this.py, '#ef4444', true);
              if (this.lives <= 0) {
                this.status = 'gameover';
                if (this.score > this.highScore) { this.highScore = this.score; localStorage.setItem('ba_best', String(this.highScore)); if (window.updateMenuStats) window.updateMenuStats(); }
                if (window.SuiteCurrency) window.SuiteCurrency.awardFromScore('boolets-aliens', this.score);
                if (this.overlayMsg) this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> · SCORE ${this.score} (HI ${this.highScore})`;
                if (this.overlayEl) this.overlayEl.classList.remove('hidden');
              }
              return false;
            }
            return b.y > -20 && b.y < VH + 20 && b.x > -20 && b.x < VW + 20;
          });

          // Power-ups
          this.powers = this.powers.filter((p) => {
            p.y += 90 * dt;
            if (Math.hypot(p.x - this.px, p.y - this.py) < 26) {
              this.audio.playPower();
              if (p.kind === 'spread') { this.weapon = 'spread'; this.weaponTimer = 9; }
              else if (p.kind === 'beam') { this.weapon = 'beam'; this.weaponTimer = 8; }
              else if (p.kind === 'shield') this.shieldTimer = 10;
              else if (p.kind === 'wing') this.wingTimer = 10;
              else if (p.kind === 'coin' && window.SuiteCurrency) window.SuiteCurrency.add(5, 'boolets-coin');
              return false;
            }
            return p.y < VH + 20;
          });

          this._updateHUD();
        }

        this.fx = this.fx.filter((f) => {
          f.life -= dt;
          if (f.kind === 'ring') f.r += (f.maxR - f.r) * Math.min(1, dt * 10);
          else { f.x += f.vx * dt; f.y += f.vy * dt; }
          return f.life > 0;
        });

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
      ctx.fillStyle = '#05040d'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      const sx = this.shake > 0 ? (Math.random() - 0.5) * 9 : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * 9 : 0;
      ctx.translate((cw - VW * s) / 2 + sx, (ch - VH * s) / 2 + sy); ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#05040d'; ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save(); ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2); ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      ctx.fillStyle = '#070516'; ctx.fillRect(0, 0, VW, VH);
      this.nebulae.forEach((n) => {
        const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
        g.addColorStop(0, n.c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#e2e8f0';
      this.stars.forEach((s) => { ctx.globalAlpha = 0.4 + s.s * 0.22; ctx.fillRect(s.x, s.y, s.s, s.s); });
      ctx.globalAlpha = 1;

      if (!live) {
        // Preview showcase
        ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(190, 120, 32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        for (let i = 0; i < 8; i++) { const a = i * 0.8; ctx.beginPath(); ctx.arc(190 + Math.cos(a) * 80, 160 + Math.sin(a) * 60, 7, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(190, 380); ctx.lineTo(170, 420); ctx.lineTo(210, 420); ctx.closePath(); ctx.fill();
        return;
      }

      // Enemies
      this.enemies.forEach((e) => {
        ctx.fillStyle = e.flash > 0 ? '#ffffff' : (e.kind === 'cruiser' ? '#a855f7' : (e.kind === 'diver' ? '#fb7185' : '#22c55e'));
        ctx.beginPath(); ctx.arc(e.x, e.y, e.kind === 'cruiser' ? 20 : 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.fillRect(e.x - 6, e.y - 3, 12, 5);
      });
      if (this.boss) {
        const b = this.boss;
        ctx.fillStyle = b.flash > 0 ? '#ffffff' : '#e11d48';
        ctx.beginPath(); ctx.roundRect(b.x - 38, b.y - 22, 76, 44, 14); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, Math.PI * 2); ctx.fill();
        // Boss HP bar
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(60, 16, VW - 120, 8);
        ctx.fillStyle = '#f43f5e'; ctx.fillRect(60, 16, (VW - 120) * Math.max(0, b.hp / b.maxHp), 8);
      }

      // Bullets (glowing additive style)
      this.bullets.forEach((b) => { ctx.fillStyle = b.color; ctx.fillRect(b.x - 2.5, b.y - 10, 5, 16); });
      this.eBullets.forEach((b) => {
        ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff1f2'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2); ctx.fill();
      });
      this.powers.forEach((p) => {
        ctx.fillStyle = p.kind === 'coin' ? '#facc15' : '#38bdf8';
        ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.font = '900 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.kind[0].toUpperCase(), p.x, p.y);
      });

      // Player ship
      if (this.invuln <= 0 || Math.floor(this.time * 16) % 2 === 0) {
        ctx.fillStyle = '#f97316'; ctx.fillRect(this.px - 4, this.py + 14, 8, 12 + Math.random() * 8);
        ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(this.px, this.py - 18); ctx.lineTo(this.px - 16, this.py + 16); ctx.lineTo(this.px + 16, this.py + 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(this.px, this.py + 2, 5, 0, Math.PI * 2); ctx.fill();
      }
      if (this.shieldTimer > 0) {
        ctx.strokeStyle = 'rgba(56,189,248,0.75)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(this.px, this.py, 26, 0, Math.PI * 2); ctx.stroke();
      }
      if (this.wingTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(this.px - 28, this.py - 4, 8, 12); ctx.fillRect(this.px + 20, this.py - 4, 8, 12);
      }

      // FX rings & sparks
      this.fx.forEach((f) => {
        ctx.save(); ctx.globalAlpha = Math.max(0, f.life * 2);
        if (f.kind === 'ring') { ctx.strokeStyle = f.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.fillStyle = f.color; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }
        ctx.restore();
      });
    }
  }

  window.BooletsAliensGame = BooletsAliensGame;
})();
