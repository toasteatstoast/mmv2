/* ==========================================================================
   Bowling — 10-Pin Arcade Bowling (v24)
   - Full 10-frame scoring (Strikes X, Spares /, 10th-frame bonus roll)
   - Hardwood perspective lane, oil sheen, side gutters & arrow markers
   - Drag/arrows to aim, spin/hook control, swipe up or BOWL button to throw
   - Pin-to-pin collision physics, rolling rumble & pin clatter Web Audio
   - Integrates with SuiteCurrency (Strike/Spare coins + Bowling shop perks)
   ========================================================================== */
(function () {
  'use strict';

  const VW = 520;
  const VH = 360;
  const BEST_KEY = 'bw_best_score';

  // Classic 10-pin triangle coordinates in lane-normalized space:
  // x: -1 (left gutter) .. +1 (right gutter), y: 0 (foul line) .. 1 (back deck)
  const PIN_LAYOUT = [
    [0, 0.80],
    [-0.14, 0.84], [0.14, 0.84],
    [-0.28, 0.88], [0, 0.88], [0.28, 0.88],
    [-0.42, 0.92], [-0.14, 0.92], [0.14, 0.92], [0.42, 0.92]
  ];

  function hasTool(id) {
    return window.SuiteCurrency && window.SuiteCurrency.hasTool && window.SuiteCurrency.hasTool(id);
  }
  function toolCount(id) {
    return window.SuiteCurrency && window.SuiteCurrency.getCount ? window.SuiteCurrency.getCount(id) : 0;
  }
  function addCoins(n) {
    if (n > 0 && window.SuiteCurrency && window.SuiteCurrency.addCoins) window.SuiteCurrency.addCoins(n);
  }

  class BowlingGame {
    constructor() {
      this.canvas = document.getElementById('bw-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-bowling-preview');
      this.scoreEl = document.getElementById('bw-score-val');
      this.frameEl = document.getElementById('bw-frame-val');
      this.bestEl = document.getElementById('bw-best-val');
      this.statusEl = document.getElementById('bw-status-val');
      this.btnThrow = document.getElementById('btn-bw-throw');
      this.btnReset = document.getElementById('btn-bw-reset');
      this.spinSlider = document.getElementById('bw-spin-slider');
      this.powerSlider = document.getElementById('bw-power-slider');

      this.best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
      this.active = false;
      this.raf = 0;
      this.lastT = 0;

      this.aimX = 0;      // -0.78 .. +0.78
      this.spin = 0;      // -1 .. +1
      this.power = 0.82;  // 0.45 .. 1.0
      this.phase = 'aim'; // aim | roll | settle | over
      this.settleT = 0;
      this.banner = '';
      this.bannerT = 0;

      this.frames = [];
      this.frameIdx = 0;
      this.rollInFrame = 0;
      this.rolls = [];
      this.pins = [];
      this.ball = { x: 0, y: 0.08, vx: 0, vy: 0, r: 0.095, inGutter: false };
      this.particles = [];
      this.dragging = false;
      this.dragStart = null;

      this._initPins();
      this._bind();
      this._resize();
      this.renderMenuPreview();
    }

    _audio(fn) {
      if (window.SoundFX && window.SoundFX.muted) return;
      const ac = window.SoundFX && window.SoundFX.ensureContext ? window.SoundFX.ensureContext() : null;
      if (ac) fn(ac);
    }

    _sfxRoll() {
      this._audio((ac) => {
        const now = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(62, now); o.frequency.linearRampToValueAtTime(48, now + 0.38);
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
        g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        o.connect(f); f.connect(g); g.connect(ac.destination); o.start(now); o.stop(now + 0.45);
      });
    }

    _sfxPinCrash(count = 1) {
      this._audio((ac) => {
        const now = ac.currentTime;
        const hits = Math.min(6, Math.max(1, count));
        for (let i = 0; i < hits; i++) {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = 'triangle';
          const base = 780 + Math.random() * 620;
          o.frequency.setValueAtTime(base, now + i * 0.028);
          o.frequency.exponentialRampToValueAtTime(190, now + i * 0.028 + 0.09);
          g.gain.setValueAtTime(0.09, now + i * 0.028);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.028 + 0.11);
          o.connect(g); g.connect(ac.destination);
          o.start(now + i * 0.028); o.stop(now + i * 0.028 + 0.12);
        }
      });
    }

    _sfxStrike() {
      this._audio((ac) => {
        const now = ac.currentTime;
        [523, 659, 784, 1046].forEach((f, i) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = 'triangle'; o.frequency.setValueAtTime(f, now + i * 0.075);
          g.gain.setValueAtTime(0.11, now + i * 0.075);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.22);
          o.connect(g); g.connect(ac.destination);
          o.start(now + i * 0.075); o.stop(now + i * 0.075 + 0.24);
        });
      });
    }

    _initPins() {
      this.pins = PIN_LAYOUT.map(([x, y], id) => ({
        id, x, y, vx: 0, vy: 0, down: false, angle: 0, spin: 0
      }));
    }

    _laneToScreen(lx, ly) {
      // Perspective trapezoid: foul line wide, pin deck narrow
      const t = Math.max(0, Math.min(1.08, ly));
      const sy = 312 - t * 238;
      const halfW = 166 * (1 - t * 0.56);
      return { x: VW / 2 + lx * halfW, y: sy, scale: 1 - t * 0.52, halfW };
    }

    _calcScore() {
      let total = 0;
      let i = 0;
      for (let f = 0; f < 10; f++) {
        if (i >= this.rolls.length) break;
        const r1 = this.rolls[i];
        if (r1 === 10) {
          total += 10 + (this.rolls[i + 1] || 0) + (this.rolls[i + 2] || 0);
          i += 1;
        } else {
          const r2 = this.rolls[i + 1];
          if (r2 === undefined) {
            total += r1;
            break;
          }
          total += r1 + r2;
          if (r1 + r2 === 10) total += (this.rolls[i + 2] || 0);
          i += 2;
        }
      }
      return total;
    }

    _standingCount() {
      return this.pins.filter((p) => !p.down).length;
    }

    startGame() {
      this.rolls = [];
      this.frames = Array.from({ length: 10 }, () => []);
      this.frameIdx = 0;
      this.rollInFrame = 0;
      this.phase = 'aim';
      this.aimX = 0;
      this.banner = '';
      this.bannerT = 0;
      this.particles = [];
      this._initPins();
      this.ball = { x: this.aimX, y: 0.06, vx: 0, vy: 0, r: 0.095, inGutter: false };
      this._updateHUD();
    }

    onActivate() {
      this.active = true;
      this._resize();
      if (!this.rolls.length && this.phase === 'aim') this.startGame();
      this.lastT = performance.now();
      cancelAnimationFrame(this.raf);
      const tick = (now) => {
        if (!this.active) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
        this.lastT = now;
        this._update(dt);
        this._render();
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }

    onDeactivate() {
      this.active = false;
      cancelAnimationFrame(this.raf);
    }

    _bind() {
      if (this.btnReset) this.btnReset.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.startGame();
      });
      if (this.btnThrow) this.btnThrow.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.throwBall();
      });
      if (this.spinSlider) this.spinSlider.addEventListener('input', (e) => {
        this.spin = parseFloat(e.target.value) || 0;
      });
      if (this.powerSlider) this.powerSlider.addEventListener('input', (e) => {
        this.power = parseFloat(e.target.value) || 0.82;
      });

      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          this.aimX = Math.max(-0.78, this.aimX - 0.07);
          if (this.phase === 'aim') this.ball.x = this.aimX;
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          this.aimX = Math.min(0.78, this.aimX + 0.07);
          if (this.phase === 'aim') this.ball.x = this.aimX;
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          if (this.phase === 'over') this.startGame();
          else this.throwBall();
        }
      });

      window.addEventListener('resize', () => { if (this.active) this._resize(); });

      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', (e) => {
          if (window.SoundFX) window.SoundFX.unlock();
          if (this.phase === 'over') { this.startGame(); return; }
          if (this.phase !== 'aim') return;
          this.dragging = true;
          this.dragStart = { x: e.clientX, y: e.clientY, aim: this.aimX };
        });
        this.canvas.addEventListener('pointermove', (e) => {
          if (!this.dragging || this.phase !== 'aim') return;
          const r = this.canvas.getBoundingClientRect();
          const dx = (e.clientX - this.dragStart.x) / Math.max(1, r.width * 0.42);
          this.aimX = Math.max(-0.78, Math.min(0.78, this.dragStart.aim + dx));
          this.ball.x = this.aimX;
        });
        this.canvas.addEventListener('pointerup', (e) => {
          if (!this.dragging) return;
          this.dragging = false;
          const dy = this.dragStart.y - e.clientY;
          const dx = e.clientX - this.dragStart.x;
          if (dy > 38) {
            this.spin = Math.max(-1, Math.min(1, dx / 90));
            if (this.spinSlider) this.spinSlider.value = String(this.spin.toFixed(2));
            this.power = Math.max(0.55, Math.min(1.0, dy / 170));
            if (this.powerSlider) this.powerSlider.value = String(this.power.toFixed(2));
            this.throwBall();
          }
        });
      }
    }

    _resize() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, this.canvas.clientWidth || VW);
      const h = Math.max(1, this.canvas.clientHeight || VH);
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cw = w; this.ch = h;
    }

    throwBall() {
      if (this.phase !== 'aim') return;
      this.phase = 'roll';
      this.pinsDownBeforeRoll = this.pins.filter((p) => p.down).length;
      const spd = 0.72 + this.power * 0.52 + (hasTool('bowling_pro_ball') ? 0.08 : 0);
      this.ball = {
        x: this.aimX,
        y: 0.06,
        vx: this.spin * 0.14,
        vy: spd,
        r: hasTool('bowling_pro_ball') ? 0.115 : 0.095,
        inGutter: false
      };
      this._sfxRoll();
      this._updateHUD();
    }

    _update(dt) {
      if (this.bannerT > 0) this.bannerT -= dt;
      this.particles = this.particles.filter((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0;
      });

      if (this.phase === 'roll') {
        const b = this.ball;
        const grip = hasTool('bowling_oil_grip') ? 1.25 : 1.0;
        if (!b.inGutter) {
          b.vx += this.spin * 0.38 * grip * dt * (b.y > 0.3 ? 1.35 : 0.5);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Gutter check
        if (!b.inGutter && Math.abs(b.x) > 0.88 && b.y < 0.78) {
          b.inGutter = true;
          b.x = Math.sign(b.x) * 0.96;
          b.vx = 0;
          this.banner = 'GUTTER!';
          this.bannerT = 1.0;
        }

        // Ball -> Pin collisions
        if (!b.inGutter) {
          let hitNow = 0;
          for (const p of this.pins) {
            if (p.down) continue;
            const dx = p.x - b.x, dy = p.y - b.y;
            const d = Math.hypot(dx, dy);
            if (d < b.r + 0.075) {
              p.down = true;
              const nx = d > 0.001 ? dx / d : (Math.random() - 0.5);
              const ny = d > 0.001 ? dy / d : 1;
              p.vx = nx * (1.2 + Math.random() * 0.6) + b.vx * 0.6;
              p.vy = Math.abs(ny) * (1.1 + Math.random() * 0.5) + b.vy * 0.3;
              p.spin = (Math.random() - 0.5) * 14;
              hitNow++;
              const sp = this._laneToScreen(p.x, p.y);
              for (let k = 0; k < 5; k++) {
                this.particles.push({
                  x: sp.x, y: sp.y,
                  vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.7) * 120,
                  color: hasTool('bowling_golden_pins') ? '#F5B700' : '#fef3c7', life: 0.45
                });
              }
            }
          }
          if (hitNow > 0) this._sfxPinCrash(hitNow);
        }

        // Pin -> Pin domino collisions
        for (const a of this.pins) {
          if (!a.down) continue;
          a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt;
          for (const bPin of this.pins) {
            if (bPin.down || bPin.id === a.id) continue;
            const d = Math.hypot(bPin.x - a.x, bPin.y - a.y);
            if (d < 0.14) {
              bPin.down = true;
              bPin.vx = a.vx * 0.72 + (bPin.x - a.x) * 2.2;
              bPin.vy = a.vy * 0.65 + 0.4;
              bPin.spin = (Math.random() - 0.5) * 12;
              this._sfxPinCrash(1);
            }
          }
        }

        if (b.y >= 1.16) {
          this.phase = 'settle';
          this.settleT = 0.75;
        }
      } else if (this.phase === 'settle') {
        for (const p of this.pins) {
          if (p.down) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; }
        }
        this.settleT -= dt;
        if (this.settleT <= 0) this._finishRoll();
      }
    }

    _finishRoll() {
      const totalDown = this.pins.filter((p) => p.down).length;
      const knocked = Math.max(0, totalDown - (this.pinsDownBeforeRoll || 0));
      this.rolls.push(knocked);
      const fr = this.frames[this.frameIdx];
      if (fr) fr.push(knocked);

      const strikeBonus = 10 + toolCount('bowling_strike_bonus') * 3;
      if (this.frameIdx < 9) {
        if (this.rollInFrame === 0 && knocked === 10) {
          this.banner = `STRIKE! +${strikeBonus}¢`;
          this.bannerT = 1.6;
          this._sfxStrike();
          addCoins(strikeBonus);
          this.frameIdx++;
          this.rollInFrame = 0;
          this._initPins();
        } else if (this.rollInFrame === 0) {
          this.rollInFrame = 1;
        } else {
          if (fr[0] + fr[1] === 10) {
            this.banner = 'SPARE! +5¢';
            this.bannerT = 1.4;
            this._sfxStrike();
            addCoins(5);
          }
          this.frameIdx++;
          this.rollInFrame = 0;
          this._initPins();
        }
      } else {
        // 10th frame rules
        const len = fr.length;
        if (knocked === 10 && len < 3) {
          this.banner = `STRIKE! +${strikeBonus}¢`;
          this.bannerT = 1.4;
          this._sfxStrike();
          addCoins(strikeBonus);
          this._initPins();
        } else if (len === 2 && fr[0] + fr[1] === 10) {
          this.banner = 'SPARE! +5¢';
          this.bannerT = 1.4;
          addCoins(5);
          this._initPins();
        }
        const needThird = len >= 2 && (fr[0] === 10 || fr[0] + fr[1] === 10);
        if (len === 3 || (len === 2 && !needThird)) {
          const finalScore = this._calcScore();
          if (finalScore > this.best) {
            this.best = finalScore;
            localStorage.setItem(BEST_KEY, String(this.best));
          }
          const gameReward = Math.max(5, Math.floor(finalScore / 15));
          addCoins(gameReward);
          this.banner = `FINAL ${finalScore}! +${gameReward}¢`;
          this.bannerT = 3.0;
          this.phase = 'over';
          this._updateHUD();
          return;
        }
      }

      this.phase = 'aim';
      this.ball = { x: this.aimX, y: 0.06, vx: 0, vy: 0, r: 0.095, inGutter: false };
      this._updateHUD();
    }

    _updateHUD() {
      if (this.scoreEl) this.scoreEl.textContent = String(this._calcScore());
      if (this.frameEl) this.frameEl.textContent = `${Math.min(10, this.frameIdx + 1)}/10`;
      if (this.bestEl) this.bestEl.textContent = String(this.best);
      if (this.statusEl) {
        this.statusEl.textContent = this.phase === 'over' ? 'DONE' : (this.phase === 'aim' ? 'AIM' : 'ROLL');
      }
      if (window.updateMenuStats) window.updateMenuStats();
    }

    _drawScene(ctx, w, h, preview = false) {
      const s = Math.min(w / VW, h / VH);
      const ox = (w - VW * s) / 2;
      const oy = (h - VH * s) / 2;
      ctx.save();
      ctx.fillStyle = '#111315';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(ox, oy);
      ctx.scale(s, s);

      // Alley backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#1e2430');
      bg.addColorStop(0.28, '#2d241c');
      bg.addColorStop(1, '#16181d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Lane trapezoid + gutters
      const bl = this._laneToScreen(-1, 0), br = this._laneToScreen(1, 0);
      const tl = this._laneToScreen(-1, 1.05), tr = this._laneToScreen(1, 1.05);
      // Gutters
      ctx.fillStyle = '#0f1216';
      ctx.beginPath(); ctx.moveTo(bl.x - 26, bl.y); ctx.lineTo(tl.x - 10, tl.y); ctx.lineTo(tr.x + 10, tr.y); ctx.lineTo(br.x + 26, br.y); ctx.closePath(); ctx.fill();

      // Maple lane boards
      const laneG = ctx.createLinearGradient(0, tl.y, 0, bl.y);
      laneG.addColorStop(0, '#b5834b');
      laneG.addColorStop(0.55, '#d1a166');
      laneG.addColorStop(1, '#e0b87d');
      ctx.fillStyle = laneG;
      ctx.beginPath(); ctx.moveTo(bl.x, bl.y); ctx.lineTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.closePath(); ctx.fill();

      // Board plank lines
      ctx.strokeStyle = 'rgba(110,68,26,0.28)';
      ctx.lineWidth = 1;
      for (let i = -7; i <= 7; i++) {
        const p0 = this._laneToScreen(i / 8, 0);
        const p1 = this._laneToScreen(i / 8, 1.05);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }

      // Guide arrows
      ctx.fillStyle = 'rgba(40,26,12,0.55)';
      for (let i = -3; i <= 3; i++) {
        const p = this._laneToScreen(i * 0.22, 0.34);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x - 4, p.y + 4); ctx.lineTo(p.x + 4, p.y + 4);
        ctx.closePath(); ctx.fill();
      }

      // Aim guide line
      if (!preview && this.phase === 'aim') {
        const a0 = this._laneToScreen(this.aimX, 0.08);
        const a1 = this._laneToScreen(Math.max(-0.9, Math.min(0.9, this.aimX + this.spin * 0.38)), 0.86);
        ctx.strokeStyle = 'rgba(245,183,0,0.68)';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.quadraticCurveTo((a0.x + a1.x) / 2 - this.spin * 18, (a0.y + a1.y) / 2, a1.x, a1.y); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Pins (sorted far to near)
      const golden = hasTool('bowling_golden_pins');
      const sortedPins = this.pins.slice().sort((a, b) => b.y - a.y);
      for (const p of sortedPins) {
        const sp = this._laneToScreen(p.x, p.y);
        const ph = 34 * sp.scale;
        const pw = 11 * sp.scale;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        if (p.down) { ctx.globalAlpha = 0.55; ctx.rotate(p.angle || 1.2); }
        ctx.fillStyle = golden ? '#F5B700' : '#f8fafc';
        ctx.beginPath(); ctx.ellipse(0, -ph * 0.32, pw * 0.52, ph * 0.44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = golden ? '#b45309' : '#dc2626';
        ctx.fillRect(-pw * 0.4, -ph * 0.62, pw * 0.8, 3.2 * sp.scale);
        ctx.fillStyle = golden ? '#fde047' : '#f8fafc';
        ctx.beginPath(); ctx.arc(0, -ph * 0.72, pw * 0.36, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Bowling Ball
      const bp = this._laneToScreen(this.ball.x, this.ball.y);
      const brPx = 19 * bp.scale * (hasTool('bowling_pro_ball') ? 1.12 : 1);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(bp.x + 2, bp.y + 4, brPx * 0.95, brPx * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      const ballG = ctx.createRadialGradient(bp.x - brPx * 0.32, bp.y - brPx * 0.35, 2, bp.x, bp.y, brPx);
      ballG.addColorStop(0, hasTool('bowling_pro_ball') ? '#60a5fa' : '#f5b700');
      ballG.addColorStop(0.55, hasTool('bowling_pro_ball') ? '#1d4ed8' : '#b45309');
      ballG.addColorStop(1, '#111827');
      ctx.fillStyle = ballG;
      ctx.beginPath(); ctx.arc(bp.x, bp.y - brPx * 0.4, brPx, 0, Math.PI * 2); ctx.fill();

      // Particles
      for (const pt of this.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      }

      // Mini 10-frame strip at bottom
      if (!preview) {
        const fx = 14, fy = 324, fw = 49.2;
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i === this.frameIdx && this.phase !== 'over' ? '#2c313a' : '#1b1e24';
          ctx.fillRect(fx + i * fw, fy, fw - 2, 28);
          ctx.strokeStyle = i === this.frameIdx && this.phase !== 'over' ? '#F5B700' : '#3a3f47';
          ctx.strokeRect(fx + i * fw, fy, fw - 2, 28);
          ctx.fillStyle = '#ECEEF0';
          ctx.font = '800 9px ui-monospace, monospace';
          ctx.textAlign = 'center';
          const fr = this.frames[i] || [];
          const txt = fr.map((v, k) => v === 10 ? 'X' : (k === 1 && fr[0] + v === 10 ? '/' : (v === 0 ? '-' : v))).join(' ');
          ctx.fillText(txt || String(i + 1), fx + i * fw + (fw - 2) / 2, fy + 18);
        }
      }

      if (this.bannerT > 0 && this.banner) {
        ctx.fillStyle = '#F5B700';
        ctx.font = '900 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.banner, VW / 2, 48);
      }

      ctx.restore();
    }

    _render() {
      if (!this.ctx) return;
      this._drawScene(this.ctx, this.cw || VW, this.ch || VH, false);
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const pc = this.previewCanvas.getContext('2d');
      this._drawScene(pc, this.previewCanvas.width, this.previewCanvas.height, true);
    }
  }

  window.BowlingGame = BowlingGame;
})();
