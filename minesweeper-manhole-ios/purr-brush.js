/* ==========================================================================
   Purr & Brush — Cat Fur Combing & Stroking ASMR (v15)
   - Bigger plush sleeping cat filling the cozy blanket
   - Dense loose fur coat covering the FULL cat (crown, cheeks, shoulders,
     back, flanks, haunches, and tail!)
   - Tools: BRUSH, HAND (layered 25-50 Hz purr + bliss hearts), ROLLER
   - Pure procedural HTML5 Canvas graphics + Web Audio API synthesis
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;

  const COATS = [
    {
      name: 'ORANGE TABBY',
      bodyTop: '#e39649', bodyBot: '#b86822', belly: '#f6d9b3',
      stripe: '#8f4714', earInner: '#e7a098', nose: '#d87d7d',
      furColor: '#f5cfa0', furAlt: '#d68236', patch: null,
      blanketA: '#3d4c5c', blanketB: '#313e4b', blanketTrim: '#546679'
    },
    {
      name: 'CALICO',
      bodyTop: '#f3ede3', bodyBot: '#d3c8b8', belly: '#fbf7f0',
      stripe: '#2e2a28', earInner: '#e8a6a6', nose: '#dd8585',
      furColor: '#f8f2e8', furAlt: '#df8c3d',
      patch: [
        { dx: -44, dy: -28, rx: 46, ry: 30, c: '#d97a2f' },
        { dx: 46, dy: -10, rx: 40, ry: 30, c: '#2e2a28' },
        { dx: -86, dy: -40, rx: 26, ry: 18, c: '#2e2a28' },
        { dx: 82, dy: 16, rx: 26, ry: 18, c: '#d97a2f' }
      ],
      blanketA: '#54464e', blanketB: '#44383f', blanketTrim: '#705e68'
    },
    {
      name: 'FLUFFY WHITE',
      bodyTop: '#f4f2ee', bodyBot: '#cec8be', belly: '#ffffff',
      stripe: null, earInner: '#ebb0b0', nose: '#e6979e',
      furColor: '#fdfcfa', furAlt: '#ddd8d0', patch: null,
      blanketA: '#43554b', blanketB: '#35453c', blanketTrim: '#5c7366'
    },
    {
      name: 'TUXEDO',
      bodyTop: '#2a2e36', bodyBot: '#14171c', belly: '#eef0f2',
      stripe: null, earInner: '#d89fa4', nose: '#2d2d30',
      furColor: '#505766', furAlt: '#e4e7ec',
      patch: [{ dx: -68, dy: 18, rx: 32, ry: 20, c: '#f2f3f5' }, { dx: -98, dy: 10, rx: 18, ry: 14, c: '#f2f3f5' }],
      blanketA: '#594a3d', blanketB: '#473a2f', blanketTrim: '#786554'
    }
  ];

  function makePinkNoiseBuffer(ctx, seconds = 2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    return buf;
  }

  class PurrBrushAudio {
    constructor() {
      this.pinkBuf = null;
      this.purrGain = null;
      this.purrStarted = false;
      this.brushGain = null;
      this.brushFilter = null;
      this.brushStarted = false;
    }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _ensurePink(ctx) {
      if (!this.pinkBuf) this.pinkBuf = makePinkNoiseBuffer(ctx, 2.2);
      return this.pinkBuf;
    }
    _ensurePurr(ctx) {
      if (this.purrStarted) return;
      this.purrStarted = true;
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(145, now);

      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(26.5, now);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle'; o2.frequency.setValueAtTime(53, now);
      const g1 = ctx.createGain(); g1.gain.value = 0.24;
      const g2 = ctx.createGain(); g2.gain.value = 0.18;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.setValueAtTime(1.6, now);
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.14;
      const ampMod = ctx.createGain(); ampMod.gain.value = 0.55;

      const ns = ctx.createBufferSource();
      ns.buffer = this._ensurePink(ctx); ns.loop = true;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass'; nFilter.frequency.value = 95; nFilter.Q.value = 1.4;
      const nGain = ctx.createGain(); nGain.gain.value = 0.2;

      lfo.connect(lfoGain); lfoGain.connect(ampMod.gain);
      o1.connect(g1); o2.connect(g2);
      g1.connect(ampMod); g2.connect(ampMod);
      ns.connect(nFilter); nFilter.connect(nGain); nGain.connect(ampMod);
      ampMod.connect(lp); lp.connect(master); master.connect(ctx.destination);

      o1.start(now); o2.start(now); lfo.start(now); ns.start(now);
      this.purrGain = master;
    }
    setPurr(level) {
      if (!this.purrStarted && level <= 0.001) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.purrGain) {
          try { this.purrGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.12); } catch (_) {}
        }
        return;
      }
      this._ensurePurr(ctx);
      const target = Math.max(0.0001, Math.min(0.42, level));
      this.purrGain.gain.setTargetAtTime(target, ctx.currentTime, target > 0.01 ? 0.14 : 0.28);
    }
    _ensureBrush(ctx) {
      if (this.brushStarted) return;
      this.brushStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._ensurePink(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(1400, now); bp.Q.setValueAtTime(1.1, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(now);
      this.brushFilter = bp;
      this.brushGain = g;
    }
    setBrush(speed) {
      if (!this.brushStarted && speed <= 0.05) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.brushGain) {
          try { this.brushGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.05); } catch (_) {}
        }
        return;
      }
      this._ensureBrush(ctx);
      const norm = Math.max(0, Math.min(1, speed / 18));
      const freq = 900 + norm * 1650;
      const vol = norm > 0.04 ? 0.05 + norm * 0.28 : 0.0001;
      this.brushFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.04);
      this.brushGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.04);
    }
    playPluck() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + Math.random() * 200, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.075);
    }
    playEarTwitch() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.1);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.12);
    }
    playTapePeel() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._ensurePink(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400 + Math.random() * 700, now);
      hp.frequency.exponentialRampToValueAtTime(4800, now + 0.09);
      hp.Q.value = 1.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(hp); hp.connect(g); g.connect(ctx.destination);
      src.start(now, Math.random() * 1.2, 0.12);
    }
    playCoatSwap() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.08);
        g.gain.setValueAtTime(0.0001, now + i * 0.08);
        g.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.45);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + i * 0.08); osc.stop(now + i * 0.08 + 0.48);
      });
    }
    silenceAll() {
      this.setPurr(0);
      this.setBrush(0);
    }
  }

  class PurrBrushGame {
    constructor() {
      this.screenEl = document.getElementById('screen-purr-brush');
      this.canvas = document.getElementById('pb-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-purr-brush-preview');
      this.btnBrush = document.getElementById('btn-pb-brush');
      this.btnHand = document.getElementById('btn-pb-hand');
      this.btnRoller = document.getElementById('btn-pb-roller');
      this.btnNext = document.getElementById('btn-pb-next');
      this.coatLabel = document.getElementById('pb-coat-label');
      this.feltLabel = document.getElementById('pb-felt-label');

      this.audio = new PurrBrushAudio();
      this.tool = 'brush';
      this.coatIdx = 0;
      this.status = 'idle';
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;

      this.bliss = 0;
      this.purrTarget = 0;
      this.purrLevel = 0;
      this.slowBlink = 0;
      this.earTwitch = 0;
      this.idleEarTimer = 2.4;
      this.coatFade = 0;
      this.nextCoatPending = false;
      this.feltBalls = parseInt(localStorage.getItem('pb_felt') || '0', 10) || 0;
      this.feltRadius = 4;

      this.furPatches = [];
      this.tufts = [];
      this.hearts = [];
      this.sparkles = [];
      this.pointer = { down: false, x: 260, y: 180, px: 260, py: 180, speed: 0, vx: 0 };

      this._initFur();
      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
    }

    _inCatBody(x, y) {
      // Big plush body + head + tail hitbox
      const bx = (x - 280) / 162, by = (y - 186) / 96;
      const hx = (x - 148) / 76, hy = (y - 168) / 68;
      const tx = (x - 418) / 56, ty = (y - 230) / 52;
      return (bx * bx + by * by <= 1.0) || (hx * hx + hy * hy <= 1.0) || (tx * tx + ty * ty <= 1.0);
    }

    _initFur() {
      this.furPatches = [];
      // Dense full-coat coverage across head, cheeks, neck, entire back, flanks, haunches & tail!
      const rows = [
        // Crown & forehead
        [120, 128], [148, 122], [176, 126],
        // Upper cheeks & neck
        [108, 152], [136, 146], [166, 144], [192, 134],
        // Spine / top back (full sweep)
        [218, 118], [248, 110], [280, 108], [312, 110], [344, 118], [374, 130],
        // Upper-mid back
        [204, 144], [234, 138], [266, 134], [298, 134], [330, 138], [360, 146], [390, 156],
        // Mid flank (widest part of cat)
        [192, 174], [224, 168], [256, 166], [288, 166], [320, 168], [352, 172], [384, 178], [410, 186],
        // Lower flank & haunches
        [196, 204], [228, 198], [260, 196], [294, 196], [326, 200], [358, 204], [388, 208],
        // Belly edge & tail base
        [218, 228], [252, 226], [286, 226], [320, 228], [354, 232],
        // Curled fluffy tail
        [426, 212], [438, 238], [414, 260], [378, 266]
      ];
      rows.forEach(([sx, sy]) => {
        this.furPatches.push({
          x: sx + (Math.random() - 0.5) * 10,
          y: sy + (Math.random() - 0.5) * 8,
          health: 1.0,
          wispAngle: (Math.random() - 0.5) * 0.65,
          size: 16 + Math.random() * 8
        });
      });
      this.tufts = [];
      this.feltRadius = 4;
    }

    _bindUI() {
      const setTool = (t) => {
        this.tool = t;
        this.audio.silenceAll();
        if (this.btnBrush) this.btnBrush.classList.toggle('active', t === 'brush');
        if (this.btnHand) this.btnHand.classList.toggle('active', t === 'hand');
        if (this.btnRoller) this.btnRoller.classList.toggle('active', t === 'roller');
      };
      if (this.btnBrush) this.btnBrush.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('brush'); });
      if (this.btnHand) this.btnHand.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('hand'); });
      if (this.btnRoller) this.btnRoller.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('roller'); });
      if (this.btnNext) this.btnNext.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); this.nextCoat(); });

      if (this.canvas) {
        const toVirtual = (e) => {
          const r = this.canvas.getBoundingClientRect();
          const s = Math.min(r.width / VW, r.height / VH);
          const ox = (r.width - VW * s) / 2;
          const oy = (r.height - VH * s) / 2;
          return { x: (e.clientX - r.left - ox) / Math.max(0.01, s), y: (e.clientY - r.top - oy) / Math.max(0.01, s) };
        };
        this.canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (window.SoundFX) window.SoundFX.unlock();
          const pt = toVirtual(e);
          this.pointer.down = true;
          this.pointer.x = this.pointer.px = pt.x;
          this.pointer.y = this.pointer.py = pt.y;
          this.pointer.speed = 0; this.pointer.vx = 0;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        });
        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          this.pointer.vx = pt.x - this.pointer.x;
          const vy = pt.y - this.pointer.y;
          this.pointer.speed = Math.hypot(this.pointer.vx, vy);
          this.pointer.px = this.pointer.x;
          this.pointer.py = this.pointer.y;
          this.pointer.x = pt.x;
          this.pointer.y = pt.y;
          if (this.pointer.down) this._handleDrag();
        });
        const release = () => {
          this.pointer.down = false;
          this.pointer.speed = 0;
          this.audio.setBrush(0);
        };
        this.canvas.addEventListener('pointerup', release);
        this.canvas.addEventListener('pointercancel', release);
        this.canvas.addEventListener('pointerleave', release);
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _handleDrag() {
      const { x, y, vx, speed } = this.pointer;
      if (speed < 0.8) return;

      if (this.tool === 'brush') {
        if (this._inCatBody(x, y)) {
          this.audio.setBrush(speed);
          const eff = vx > -1 ? 1.1 : 0.4;
          for (const p of this.furPatches) {
            if (p.health <= 0) continue;
            if (Math.hypot(x - p.x, y - p.y) < 36) {
              p.health = Math.max(0, p.health - Math.min(0.42, speed * 0.028 * eff));
              if (p.health <= 0) {
                this.audio.playPluck();
                const tx = 44 + Math.random() * 340;
                const ty = 282 + Math.random() * 58;
                this.tufts.push({
                  x: p.x, y: p.y,
                  tx, ty,
                  vx: 0.7 + Math.random() * 1.1,
                  vy: -1.3 - Math.random() * 0.8,
                  landed: false,
                  rot: Math.random() * Math.PI * 2,
                  r: 7 + Math.random() * 5.5,
                  collected: false
                });
              }
            }
          }
        } else {
          this.audio.setBrush(0);
        }
      } else if (this.tool === 'hand') {
        if (this._inCatBody(x, y)) {
          if (vx > 0.6 && speed < 22) {
            this.bliss = Math.min(1, this.bliss + 0.018);
            this.purrTarget = Math.min(0.42, 0.14 + this.bliss * 0.28);
            if (this.bliss > 0.22 && Math.random() < 0.1) {
              this.hearts.push({
                x: 150 + (Math.random() - 0.5) * 80,
                y: 96 + (Math.random() - 0.5) * 20,
                vy: -0.58 - Math.random() * 0.35,
                life: 1.0,
                size: 8 + Math.random() * 5
              });
            }
            if (this.slowBlink <= 0 && Math.random() < 0.025) this.slowBlink = 1.0;
          } else if (vx < -2.2) {
            if (this.earTwitch <= 0.15) {
              this.earTwitch = 1.0;
              this.audio.playEarTwitch();
            }
          }
        }
      } else if (this.tool === 'roller') {
        let picked = false;
        for (const tf of this.tufts) {
          if (tf.collected) continue;
          if (Math.hypot(x - tf.x, y - tf.y) < 38) {
            tf.collected = true;
            picked = true;
            this.feltRadius = Math.min(30, this.feltRadius + 0.75);
            this.sparkles.push({ x: tf.x, y: tf.y, life: 1.0 });
          }
        }
        if (picked) {
          this.audio.playTapePeel();
          this._checkAllCleared();
        }
      }
    }

    _checkAllCleared() {
      const remPatches = this.furPatches.some((p) => p.health > 0);
      const remTufts = this.tufts.some((t) => !t.collected);
      if (!remPatches && !remTufts && !this.nextCoatPending) {
        this.nextCoatPending = true;
        this.feltBalls++;
        localStorage.setItem('pb_felt', String(this.feltBalls));
        if (window.updateMenuStats) window.updateMenuStats();
        this.audio.playCoatSwap();
        this._updateHUD();
        setTimeout(() => {
          this.coatFade = 1.0;
          this.coatIdx = (this.coatIdx + 1) % COATS.length;
          this._initFur();
          this.bliss = 0.2;
          this.nextCoatPending = false;
          this._updateHUD();
        }, 900);
      }
    }

    nextCoat() {
      this.coatFade = 1.0;
      this.coatIdx = (this.coatIdx + 1) % COATS.length;
      this.nextCoatPending = false;
      this._initFur();
      this.bliss = 0;
      this.audio.playCoatSwap();
      this._updateHUD();
    }

    startGame() { this.nextCoat(); }

    _updateHUD() {
      if (this.coatLabel) this.coatLabel.textContent = COATS[this.coatIdx].name;
      if (this.feltLabel) this.feltLabel.textContent = String(this.feltBalls).padStart(2, '0');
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
      this.audio.silenceAll();
      this.pointer.down = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        this.purrTarget = Math.max(0, this.purrTarget - dt * 0.22);
        this.bliss = Math.max(0, this.bliss - dt * 0.045);
        this.purrLevel += (this.purrTarget - this.purrLevel) * Math.min(1, dt * 4);
        this.audio.setPurr(this.purrLevel);
        if (!this.pointer.down || this.tool !== 'brush') this.audio.setBrush(0);

        if (this.slowBlink > 0) this.slowBlink = Math.max(0, this.slowBlink - dt * 1.1);
        if (this.earTwitch > 0) this.earTwitch = Math.max(0, this.earTwitch - dt * 2.4);
        if (this.coatFade > 0) this.coatFade = Math.max(0, this.coatFade - dt * 1.8);

        this.idleEarTimer -= dt;
        if (this.idleEarTimer <= 0) {
          this.idleEarTimer = 4 + Math.random() * 5;
          if (this.earTwitch <= 0) this.earTwitch = 0.55;
        }

        for (const tf of this.tufts) {
          if (tf.collected || tf.landed) continue;
          tf.x += (tf.tx - tf.x) * Math.min(1, dt * 3.5) + Math.sin(this.time * 5 + tf.rot) * 0.35;
          tf.y += tf.vy;
          tf.vy += dt * 4.5;
          tf.rot += dt * 1.6;
          if (tf.y >= tf.ty && tf.vy > 0) { tf.y = tf.ty; tf.landed = true; }
        }

        this.hearts = this.hearts.filter((h) => {
          h.y += h.vy; h.x += Math.sin(this.time * 4 + h.size) * 0.22; h.life -= dt * 0.55; return h.life > 0;
        });
        this.sparkles = this.sparkles.filter((s) => { s.life -= dt * 2.2; return s.life > 0; });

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
      const coat = COATS[this.coatIdx];
      ctx.fillStyle = coat.blanketB;
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, coat, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      const coat = COATS[this.coatIdx];
      ctx.fillStyle = coat.blanketB;
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, coat, false);
      ctx.restore();
    }

    _drawScene(ctx, coat, live) {
      // 1. Cozy quilted blanket backdrop
      const bg = ctx.createRadialGradient(260, 180, 50, 260, 180, 350);
      bg.addColorStop(0, coat.blanketA);
      bg.addColorStop(1, coat.blanketB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 2;
      for (let x = 0; x < VW; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 16, VH); ctx.stroke(); }
      for (let y = 0; y < VH; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y + 8); ctx.stroke(); }
      ctx.strokeStyle = coat.blanketTrim; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, VW - 20, VH - 20); ctx.setLineDash([]);

      // 2. Shallow wooden felt tray (bottom-right)
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.roundRect(426, 268, 76, 76, 12); ctx.fill();
      ctx.fillStyle = '#5c4028';
      ctx.beginPath(); ctx.roundRect(422, 264, 76, 76, 12); ctx.fill();
      ctx.fillStyle = '#3d2817';
      ctx.beginPath(); ctx.roundRect(429, 271, 62, 62, 8); ctx.fill();
      if (this.feltRadius > 4 || !live) {
        const fr = live ? this.feltRadius : 18;
        const fg = ctx.createRadialGradient(456, 298, 2, 460, 302, fr);
        fg.addColorStop(0, coat.furColor); fg.addColorStop(1, coat.furAlt);
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(460, 302, fr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 3. Soft contact shadow beneath BIG plush sleeping cat
      const breath = Math.sin(this.time * 1.45);
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath(); ctx.ellipse(274, 246, 192, 56, 0, 0, Math.PI * 2); ctx.fill();

      // 4. Big fluffy curled swaying tail
      const tailSway = Math.sin(this.time * 1.1) * 8;
      ctx.save();
      ctx.strokeStyle = coat.bodyBot; ctx.lineWidth = 40; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(410, 206);
      ctx.bezierCurveTo(476, 214, 468, 276, 366 + tailSway, 268);
      ctx.stroke();
      ctx.strokeStyle = coat.bodyTop; ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(410, 204);
      ctx.bezierCurveTo(472, 212, 462, 272, 366 + tailSway, 264);
      ctx.stroke();
      ctx.restore();

      // 5. BIG breathing curled body
      const bScaleY = 1 + breath * 0.032;
      const bScaleX = 1 - breath * 0.012;
      ctx.save();
      ctx.translate(284, 188);
      ctx.scale(bScaleX, bScaleY);
      const bodyG = ctx.createRadialGradient(-30, -38, 18, 0, 0, 178);
      bodyG.addColorStop(0, coat.bodyTop);
      bodyG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = bodyG;
      ctx.beginPath(); ctx.ellipse(0, 0, 160, 88, 0, 0, Math.PI * 2); ctx.fill();

      // Soft belly curve
      ctx.fillStyle = coat.belly; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.ellipse(-36, 48, 86, 34, -0.05, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      if (coat.stripe && !coat.patch) {
        ctx.strokeStyle = coat.stripe; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.globalAlpha = 0.42;
        [-64, -22, 20, 62, 102].forEach((sx) => {
          ctx.beginPath(); ctx.moveTo(sx, -78); ctx.quadraticCurveTo(sx + 10, -34, sx - 4, -4); ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
      if (coat.patch) {
        coat.patch.forEach((pt) => {
          ctx.fillStyle = pt.c;
          ctx.beginPath(); ctx.ellipse(pt.dx, pt.dy, pt.rx, pt.ry, 0.2, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.restore();

      // 6. Plush tucked paws
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(174, 246, 26, 15, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(228, 256, 22, 14, 0.12, 0, Math.PI * 2); ctx.fill();

      // 7. BIG sleeping head + ears (left side)
      ctx.save();
      ctx.translate(152, 174 + breath * 1.8);
      const earLift = this.earTwitch * 0.28 + (this.bliss * -0.12);
      // Left ear
      ctx.save(); ctx.translate(-44, -40); ctx.rotate(-0.28 - earLift);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(0, -36); ctx.lineTo(22, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-11, 14); ctx.lineTo(0, -22); ctx.lineTo(12, 11); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Right ear
      ctx.save(); ctx.translate(22, -44); ctx.rotate(0.24 + earLift * 0.8);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(2, -36); ctx.lineTo(22, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(2, -22); ctx.lineTo(12, 10); ctx.closePath(); ctx.fill();
      ctx.restore();

      const hG = ctx.createRadialGradient(-14, -22, 8, 0, 0, 82);
      hG.addColorStop(0, coat.bodyTop); hG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = hG;
      ctx.beginPath(); ctx.ellipse(0, 0, 72, 60, 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(-26, 20, 32, 22, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = '#1b1a19'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      const blinkCurve = this.slowBlink > 0 || this.bliss > 0.35 ? 4 : 8;
      ctx.beginPath(); ctx.moveTo(-50, -4); ctx.quadraticCurveTo(-34, blinkCurve, -18, -2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(14, blinkCurve, 30, -4); ctx.stroke();
      ctx.fillStyle = coat.nose;
      ctx.beginPath(); ctx.arc(-28, 12, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,25,22,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-28, 18); ctx.quadraticCurveTo(-36, 26, -40, 22); ctx.moveTo(-28, 18); ctx.quadraticCurveTo(-20, 26, -16, 22); ctx.stroke();
      if (this.bliss > 0.1) {
        ctx.fillStyle = `rgba(244,114,182,${Math.min(0.45, this.bliss * 0.45)})`;
        ctx.beginPath(); ctx.ellipse(-48, 12, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(20, 12, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
      [[-50, 16, -86, 8], [-50, 22, -88, 24], [6, 16, 36, 10], [6, 22, 40, 26]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.restore();

      // 8. FULL, DENSE FLUFFY FUR COAT covering the entire cat!
      this.furPatches.forEach((p) => {
        if (p.health <= 0) return;
        ctx.save();
        ctx.translate(p.x, p.y + breath * 1.4);
        ctx.rotate(p.wispAngle);
        ctx.globalAlpha = 0.42 + p.health * 0.56;
        // Soft fluffy layered tuft clusters
        ctx.fillStyle = coat.furColor;
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + p.wispAngle;
          ctx.beginPath();
          ctx.ellipse(Math.cos(ang) * 5, Math.sin(ang) * 3.5, p.size * 0.68, p.size * 0.36, ang * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = coat.furAlt; ctx.globalAlpha = 0.25 * p.health;
        ctx.beginPath(); ctx.ellipse(2, 2, p.size * 0.45, p.size * 0.24, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // 9. Fallen wispy fur tufts on blanket
      this.tufts.forEach((tf) => {
        if (tf.collected) return;
        ctx.save(); ctx.translate(tf.x, tf.y); ctx.rotate(tf.rot);
        ctx.fillStyle = coat.furColor; ctx.globalAlpha = 0.94;
        ctx.beginPath(); ctx.ellipse(0, 0, tf.r, tf.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = coat.furAlt; ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.ellipse(2, 1, tf.r * 0.55, tf.r * 0.35, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // 10. Floating bliss hearts
      this.hearts.forEach((h) => {
        ctx.save(); ctx.translate(h.x, h.y); ctx.globalAlpha = h.life;
        ctx.fillStyle = '#f472b6';
        const s = h.size;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.5, -s * 1.1, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 0.5, -s * 1.1, s, -s * 0.3, 0, s * 0.35);
        ctx.fill();
        ctx.restore();
      });

      // 11. Sparkles
      this.sparkles.forEach((sp) => {
        ctx.save(); ctx.translate(sp.x, sp.y); ctx.globalAlpha = sp.life;
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
        const r = (1 - sp.life) * 14 + 4;
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
        ctx.restore();
      });

      if (live) {
        const remF = this.furPatches.filter((p) => p.health > 0).length;
        const remT = this.tufts.filter((t) => !t.collected).length;
        ctx.fillStyle = 'rgba(17,19,21,0.62)';
        ctx.beginPath(); ctx.roundRect(18, 18, 176, 26, 4); ctx.fill();
        ctx.fillStyle = '#ECEEF0';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`FUR ${String(remF).padStart(2, '0')} · TUFTS ${String(remT).padStart(2, '0')}`, 28, 31);

        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = this.bliss > i * 0.24 ? '#F5B700' : 'rgba(255,255,255,0.18)';
          ctx.beginPath(); ctx.arc(VW - 78 + i * 16, 31, 4.5, 0, Math.PI * 2); ctx.fill();
        }

        if (this.coatFade > 0) {
          ctx.fillStyle = `rgba(24,26,29,${this.coatFade * 0.45})`;
          ctx.fillRect(0, 0, VW, VH);
        }

        if (this.pointer.down) {
          ctx.save();
          ctx.translate(this.pointer.x, this.pointer.y);
          ctx.rotate(Math.max(-0.35, Math.min(0.35, this.pointer.vx * 0.03)));
          if (this.tool === 'brush') {
            ctx.fillStyle = '#a67548'; ctx.beginPath(); ctx.roundRect(-24, -11, 48, 15, 5); ctx.fill();
            ctx.fillStyle = '#e4e4e7'; ctx.fillRect(-19, 4, 38, 8);
          } else if (this.tool === 'hand') {
            ctx.fillStyle = 'rgba(246, 206, 178, 0.92)';
            ctx.beginPath(); ctx.ellipse(0, 0, 19, 12, 0, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.roundRect(-25, -11, 50, 20, 6); ctx.fill();
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  window.PurrBrushGame = PurrBrushGame;
})();
