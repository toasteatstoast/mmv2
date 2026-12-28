/* ==========================================================================
   Purr & Brush — Cat Fur Combing & Stroking ASMR (Self-Contained Module)
   - Cozy sleeping cat curled on a soft woven blanket
   - Tools: BRUSH (lift wispy fur clumps head-to-tail), HAND (slow stroking
     bliss + layered 25-50 Hz purr + tail-to-head ear twitch), ROLLER (lint
     roller picks up fallen tufts into a felt ball; clearing swaps coat!)
   - Pure procedural HTML5 Canvas graphics + Web Audio API synthesis
   - Respects window.SoundFX.muted & window.SoundFX.unlock()
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;

  const COATS = [
    {
      name: 'ORANGE TABBY',
      bodyTop: '#e39649', bodyBot: '#b86822', belly: '#f6d9b3',
      stripe: '#8f4714', earInner: '#e7a098', nose: '#d87d7d',
      furColor: '#f2c896', furAlt: '#d68236', patch: null,
      blanketA: '#3d4c5c', blanketB: '#313e4b', blanketTrim: '#546679'
    },
    {
      name: 'CALICO',
      bodyTop: '#f3ede3', bodyBot: '#d3c8b8', belly: '#fbf7f0',
      stripe: '#2e2a28', earInner: '#e8a6a6', nose: '#dd8585',
      furColor: '#f6f0e6', furAlt: '#df8c3d',
      patch: [{ dx: -36, dy: -22, rx: 32, ry: 22, c: '#d97a2f' }, { dx: 34, dy: -8, rx: 28, ry: 22, c: '#2e2a28' }, { dx: -70, dy: -32, rx: 18, ry: 14, c: '#2e2a28' }],
      blanketA: '#54464e', blanketB: '#44383f', blanketTrim: '#705e68'
    },
    {
      name: 'FLUFFY WHITE',
      bodyTop: '#f4f2ee', bodyBot: '#cec8be', belly: '#ffffff',
      stripe: null, earInner: '#ebb0b0', nose: '#e6979e',
      furColor: '#fbfaf8', furAlt: '#e0dcd5', patch: null,
      blanketA: '#43554b', blanketB: '#35453c', blanketTrim: '#5c7366'
    },
    {
      name: 'TUXEDO',
      bodyTop: '#2a2e36', bodyBot: '#14171c', belly: '#eef0f2',
      stripe: null, earInner: '#d89fa4', nose: '#2d2d30',
      furColor: '#484e5a', furAlt: '#dfe3e8',
      patch: [{ dx: -52, dy: 14, rx: 22, ry: 14, c: '#f2f3f5' }, { dx: -78, dy: 8, rx: 14, ry: 10, c: '#f2f3f5' }],
      blanketA: '#594a3d', blanketB: '#473a2f', blanketTrim: '#786554'
    }
  ];

  // Shared pink-noise buffer factory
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

      // Soft breathing/rumble LFO (~1.6 Hz)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.setValueAtTime(1.6, now);
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.14;
      const ampMod = ctx.createGain(); ampMod.gain.value = 0.55;

      // Add subtle breathy air texture to the purr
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
      osc.frequency.setValueAtTime(520 + Math.random() * 180, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      g.gain.setValueAtTime(0.08, now);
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
      g.gain.setValueAtTime(0.26, now);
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
      this.tool = 'brush'; // 'brush' | 'hand' | 'roller'
      this.coatIdx = 0;
      this.status = 'idle';
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;

      // Cat state
      this.bliss = 0; // 0..1
      this.purrTarget = 0;
      this.purrLevel = 0;
      this.slowBlink = 0;
      this.earTwitch = 0;
      this.idleEarTimer = 2.4;
      this.coatFade = 0; // >0 while swapping coats
      this.nextCoatPending = false;
      this.feltBalls = parseInt(localStorage.getItem('pb_felt') || '0', 10) || 0;
      this.feltRadius = 0;

      // Fur patches on cat back + drifting/fallen tufts on blanket
      this.furPatches = [];
      this.tufts = [];
      this.hearts = [];
      this.sparkles = [];

      // Pointer tracking
      this.pointer = { down: false, x: 260, y: 180, px: 260, py: 180, speed: 0, vx: 0 };

      this._initFur();
      this._bindUI();
      this._resize();
      this._updateHUD();
      this.renderMenuPreview();
    }

    _initFur() {
      this.furPatches = [];
      const spots = [
        { x: 232, y: 146 }, { x: 262, y: 140 }, { x: 292, y: 144 },
        { x: 248, y: 164 }, { x: 278, y: 162 }, { x: 312, y: 160 },
        { x: 232, y: 182 }, { x: 268, y: 182 }, { x: 304, y: 182 },
        { x: 332, y: 174 }, { x: 252, y: 196 }, { x: 292, y: 196 }
      ];
      spots.forEach((s) => {
        this.furPatches.push({
          x: s.x + (Math.random() - 0.5) * 10,
          y: s.y + (Math.random() - 0.5) * 8,
          health: 1.0, // loosened down to 0
          wispAngle: (Math.random() - 0.5) * 0.6,
          size: 11 + Math.random() * 5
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

    _inCatBody(x, y) {
      const dx = (x - 270) / 118;
      const dy = (y - 178) / 68;
      return dx * dx + dy * dy <= 1.05;
    }

    _handleDrag() {
      const { x, y, vx, speed } = this.pointer;
      if (speed < 0.8) return;

      if (this.tool === 'brush') {
        const onCat = this._inCatBody(x, y);
        if (onCat) {
          this.audio.setBrush(speed);
          // Head is LEFT (~175), Tail is RIGHT (~365) -> positive vx is head-to-tail!
          const eff = vx > -1 ? 1.0 : 0.35;
          for (const p of this.furPatches) {
            if (p.health <= 0) continue;
            if (Math.hypot(x - p.x, y - p.y) < 30) {
              p.health = Math.max(0, p.health - Math.min(0.32, speed * 0.022 * eff));
              if (p.health <= 0) {
                this.audio.playPluck();
                // Launch wispy fur clump drifting onto blanket
                const angle = (Math.random() - 0.5) * 0.9;
                const tx = 135 + Math.random() * 255;
                const ty = 258 + Math.random() * 68;
                this.tufts.push({
                  x: p.x, y: p.y,
                  tx: Math.max(60, Math.min(410, tx + Math.cos(angle) * 20)),
                  ty: Math.max(246, Math.min(332, ty)),
                  vx: 0.8 + Math.random() * 1.1,
                  vy: -1.4 - Math.random() * 0.9,
                  landed: false,
                  rot: Math.random() * Math.PI * 2,
                  r: 7 + Math.random() * 5,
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
            // Slow rhythmic head-to-tail stroke!
            this.bliss = Math.min(1, this.bliss + 0.018);
            this.purrTarget = Math.min(0.42, 0.14 + this.bliss * 0.28);
            if (this.bliss > 0.25 && Math.random() < 0.09) {
              this.hearts.push({
                x: 192 + (Math.random() - 0.5) * 56,
                y: 122 + (Math.random() - 0.5) * 18,
                vy: -0.55 - Math.random() * 0.35,
                life: 1.0,
                size: 7 + Math.random() * 5
              });
            }
            if (this.slowBlink <= 0 && Math.random() < 0.025) this.slowBlink = 1.0;
          } else if (vx < -2.2) {
            // Playful tail-to-head stroke triggers brief ear twitch!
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
          if (Math.hypot(x - tf.x, y - tf.y) < 32) {
            tf.collected = true;
            picked = true;
            this.feltRadius = Math.min(28, this.feltRadius + 1.8);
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

    startGame() {
      this.nextCoat();
    }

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

        // Smooth decay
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

        // Update drifting fur tufts
        for (const tf of this.tufts) {
          if (tf.collected || tf.landed) continue;
          tf.x += (tf.tx - tf.x) * Math.min(1, dt * 3.5) + Math.sin(this.time * 5 + tf.rot) * 0.35;
          tf.y += tf.vy;
          tf.vy += dt * 4.5;
          tf.rot += dt * 1.6;
          if (tf.y >= tf.ty && tf.vy > 0) {
            tf.y = tf.ty;
            tf.landed = true;
          }
        }

        // Hearts & sparkles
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
      const bg = ctx.createRadialGradient(260, 175, 40, 260, 180, 340);
      bg.addColorStop(0, coat.blanketA);
      bg.addColorStop(1, coat.blanketB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Soft woven knit cross-lines
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 2;
      for (let x = 0; x < VW; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 16, VH); ctx.stroke();
      }
      for (let y = 0; y < VH; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y + 8); ctx.stroke();
      }
      // Subtle stitched border
      ctx.strokeStyle = coat.blanketTrim;
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, VW - 28, VH - 28);
      ctx.setLineDash([]);

      // 2. Shallow wooden felt tray (bottom-right)
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.roundRect(418, 256, 76, 76, 12); ctx.fill();
      ctx.fillStyle = '#5c4028';
      ctx.beginPath(); ctx.roundRect(414, 252, 76, 76, 12); ctx.fill();
      ctx.fillStyle = '#3d2817';
      ctx.beginPath(); ctx.roundRect(421, 259, 62, 62, 8); ctx.fill();
      // Felt ball growing inside tray
      if (this.feltRadius > 4 || !live) {
        const fr = live ? this.feltRadius : 16;
        const fg = ctx.createRadialGradient(448, 286, 2, 452, 290, fr);
        fg.addColorStop(0, coat.furColor);
        fg.addColorStop(1, coat.furAlt);
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(452, 290, fr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 3. Soft contact shadow beneath sleeping cat
      const breath = Math.sin(this.time * 1.45);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(268, 224, 134, 42, 0, 0, Math.PI * 2); ctx.fill();

      // 4. Swaying curled tail (right side -> wraps along bottom)
      const tailSway = Math.sin(this.time * 1.1) * 7;
      ctx.save();
      ctx.strokeStyle = coat.bodyBot; ctx.lineWidth = 28; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(366, 198);
      ctx.bezierCurveTo(418, 206, 408, 256, 336 + tailSway, 246);
      ctx.stroke();
      ctx.strokeStyle = coat.bodyTop; ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(366, 196);
      ctx.bezierCurveTo(414, 204, 404, 252, 336 + tailSway, 243);
      ctx.stroke();
      ctx.restore();

      // 5. Breathing curled body
      const bScaleY = 1 + breath * 0.032;
      const bScaleX = 1 - breath * 0.012;
      ctx.save();
      ctx.translate(274, 184);
      ctx.scale(bScaleX, bScaleY);
      const bodyG = ctx.createRadialGradient(-20, -28, 12, 0, 0, 122);
      bodyG.addColorStop(0, coat.bodyTop);
      bodyG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = bodyG;
      ctx.beginPath(); ctx.ellipse(0, 0, 114, 62, 0, 0, Math.PI * 2); ctx.fill();

      // Soft belly curve
      ctx.fillStyle = coat.belly;
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.ellipse(-28, 34, 62, 24, -0.06, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // Tabby stripes
      if (coat.stripe && !coat.patch) {
        ctx.strokeStyle = coat.stripe; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.globalAlpha = 0.45;
        [-42, -12, 18, 48, 76].forEach((sx) => {
          ctx.beginPath(); ctx.moveTo(sx, -54); ctx.quadraticCurveTo(sx + 8, -22, sx - 2, -2); ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
      // Calico / Tuxedo patches
      if (coat.patch) {
        coat.patch.forEach((pt) => {
          ctx.fillStyle = pt.c;
          ctx.beginPath(); ctx.ellipse(pt.dx, pt.dy, pt.rx, pt.ry, 0.2, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.restore();

      // 6. Tucked paws
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(198, 224, 18, 11, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(234, 232, 16, 10, 0.12, 0, Math.PI * 2); ctx.fill();

      // 7. Sleeping head + ears (left side)
      ctx.save();
      ctx.translate(184, 174 + breath * 1.6);
      const earLift = this.earTwitch * 0.28 + (this.bliss * -0.12);
      // Left ear
      ctx.save(); ctx.translate(-34, -28); ctx.rotate(-0.28 - earLift);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(0, -24); ctx.lineTo(16, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(0, -14); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Right ear
      ctx.save(); ctx.translate(12, -32); ctx.rotate(0.24 + earLift * 0.8);
      ctx.fillStyle = coat.bodyTop;
      ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(2, -24); ctx.lineTo(16, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = coat.earInner;
      ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(2, -14); ctx.lineTo(9, 7); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Head dome
      const hG = ctx.createRadialGradient(-10, -16, 6, 0, 0, 56);
      hG.addColorStop(0, coat.bodyTop); hG.addColorStop(1, coat.bodyBot);
      ctx.fillStyle = hG;
      ctx.beginPath(); ctx.ellipse(0, 0, 50, 42, 0.06, 0, Math.PI * 2); ctx.fill();
      // Muzzle cream
      ctx.fillStyle = coat.belly;
      ctx.beginPath(); ctx.ellipse(-18, 14, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
      // Peaceful closed eyes
      ctx.strokeStyle = '#1b1a19'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      const blinkCurve = this.slowBlink > 0 || this.bliss > 0.35 ? 3 : 6;
      ctx.beginPath(); ctx.moveTo(-36, -2); ctx.quadraticCurveTo(-24, blinkCurve, -14, -1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -1); ctx.quadraticCurveTo(10, blinkCurve, 22, -2); ctx.stroke();
      // Tiny nose & mouth
      ctx.fillStyle = coat.nose;
      ctx.beginPath(); ctx.arc(-20, 9, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,25,22,0.5)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-20, 13); ctx.quadraticCurveTo(-25, 19, -28, 16); ctx.moveTo(-20, 13); ctx.quadraticCurveTo(-15, 19, -12, 16); ctx.stroke();
      // Rosy blush when blissed
      if (this.bliss > 0.1) {
        ctx.fillStyle = `rgba(244,114,182,${Math.min(0.45, this.bliss * 0.45)})`;
        ctx.beginPath(); ctx.ellipse(-34, 8, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(14, 8, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Whiskers
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.1;
      [[-36, 12, -62, 6], [-36, 16, -64, 18], [4, 12, 26, 8], [4, 16, 28, 19]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.restore();

      // 8. Loose fur patches on back
      this.furPatches.forEach((p) => {
        if (p.health <= 0) return;
        ctx.save();
        ctx.translate(p.x, p.y + breath * 1.4);
        ctx.rotate(p.wispAngle);
        ctx.globalAlpha = 0.35 + p.health * 0.6;
        ctx.fillStyle = coat.furColor;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse((i - 1) * 4, Math.sin(i * 2) * 2, p.size * 0.6, p.size * 0.32, i * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 9. Fallen wispy fur tufts on blanket
      this.tufts.forEach((tf) => {
        if (tf.collected) return;
        ctx.save(); ctx.translate(tf.x, tf.y); ctx.rotate(tf.rot);
        ctx.fillStyle = coat.furColor;
        ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.ellipse(0, 0, tf.r, tf.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = coat.furAlt; ctx.globalAlpha = 0.45;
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

      // 11. Subtle pick-up sparkles
      this.sparkles.forEach((sp) => {
        ctx.save(); ctx.translate(sp.x, sp.y); ctx.globalAlpha = sp.life;
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
        const r = (1 - sp.life) * 14 + 4;
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
        ctx.restore();
      });

      // 12. Subtle on-canvas helper status bar (minimal, matches suite typography)
      if (live) {
        const remF = this.furPatches.filter((p) => p.health > 0).length;
        const remT = this.tufts.filter((t) => !t.collected).length;
        ctx.fillStyle = 'rgba(17,19,21,0.58)';
        ctx.beginPath(); ctx.roundRect(22, 22, 168, 26, 4); ctx.fill();
        ctx.fillStyle = '#ECEEF0';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`FUR ${String(remF).padStart(2, '0')} · TUFTS ${String(remT).padStart(2, '0')}`, 32, 35);

        // Bliss indicator dots
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = this.bliss > i * 0.24 ? '#F5B700' : 'rgba(255,255,255,0.18)';
          ctx.beginPath(); ctx.arc(VW - 80 + i * 16, 35, 4.5, 0, Math.PI * 2); ctx.fill();
        }

        // Coat swap flash
        if (this.coatFade > 0) {
          ctx.fillStyle = `rgba(24,26,29,${this.coatFade * 0.45})`;
          ctx.fillRect(0, 0, VW, VH);
        }

        // Active tool cursor indicator when pressed
        if (this.pointer.down) {
          ctx.save();
          ctx.translate(this.pointer.x, this.pointer.y);
          ctx.rotate(Math.max(-0.35, Math.min(0.35, this.pointer.vx * 0.03)));
          if (this.tool === 'brush') {
            ctx.fillStyle = '#a67548'; ctx.beginPath(); ctx.roundRect(-20, -10, 40, 14, 5); ctx.fill();
            ctx.fillStyle = '#d4d4d8'; ctx.fillRect(-16, 4, 32, 7);
          } else if (this.tool === 'hand') {
            ctx.fillStyle = 'rgba(246, 206, 178, 0.9)';
            ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.roundRect(-22, -10, 44, 18, 6); ctx.fill();
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  window.PurrBrushGame = PurrBrushGame;
})();
