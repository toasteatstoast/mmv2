/* ==========================================================================
   Frost & Fog — Window Steam & Ice Removal ASMR (Self-Contained Module)
   - Glowing rainy/snowy night cityscape behind a double-glazed window
   - Real offscreen canvas masks for both soft condensation steam AND crisp
     crystalline frost/ice layers
   - Adjustable temperature (-12°C to +36°C):
       < 0°C  : window gradually freezes over with frost crystals
       0–16°C : window gently fogs up with warm condensation
       > 16°C : warm defroster melts ice & clears steam upward!
   - Tools: FINGER (soft wipe), SCRAPER (crisp ice chipper), CLOTH (wide buff)
   - Procedural Web Audio API SFX respecting window.SoundFX.muted
   ========================================================================== */
(function () {
  const VW = 520, VH = 360;

  function makeNoiseBuffer(ctx, seconds = 2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  class FrostAudio {
    constructor() {
      this.noiseBuf = null;
      this.wipeGain = null; this.wipeFilter = null; this.wipeStarted = false;
      this.ventGain = null; this.ventStarted = false;
    }
    _ctx() {
      if (window.SoundFX && window.SoundFX.muted) return null;
      return window.SoundFX ? window.SoundFX.ensureContext() : null;
    }
    _noise(ctx) {
      if (!this.noiseBuf) this.noiseBuf = makeNoiseBuffer(ctx, 2.0);
      return this.noiseBuf;
    }
    _ensureWipe(ctx) {
      if (this.wipeStarted) return;
      this.wipeStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2.0;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now);
      this.wipeFilter = bp; this.wipeGain = g;
    }
    setWipe(speed, tool) {
      if (!this.wipeStarted && speed <= 0.1) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.wipeGain) try { this.wipeGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.05); } catch (_) {}
        return;
      }
      this._ensureWipe(ctx);
      const norm = Math.max(0, Math.min(1, speed / 18));
      const freq = tool === 'scraper' ? (2800 + norm * 2400) : (tool === 'cloth' ? (950 + norm * 750) : (1600 + norm * 1400));
      const q = tool === 'scraper' ? 2.8 : (tool === 'cloth' ? 0.9 : 3.6);
      const vol = norm > 0.04 ? (tool === 'scraper' ? 0.06 + norm * 0.24 : 0.04 + norm * 0.16) : 0.0001;
      this.wipeFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.04);
      this.wipeFilter.Q.setTargetAtTime(q, ctx.currentTime, 0.04);
      this.wipeGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.04);
    }
    playIceChip() {
      const ctx = this._ctx(); if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'triangle';
      const f = 2200 + Math.random() * 1900;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.045);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.055);
    }
    _ensureVent(ctx) {
      if (this.ventStarted) return;
      this.ventStarted = true;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noise(ctx); src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now);
      src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(now);
      this.ventGain = g;
    }
    setVent(level) {
      if (!this.ventStarted && level <= 0.005) return;
      const ctx = this._ctx();
      if (!ctx) {
        if (this.ventGain) try { this.ventGain.gain.setTargetAtTime(0.0001, (window.SoundFX.ctx || {}).currentTime || 0, 0.1); } catch (_) {}
        return;
      }
      this._ensureVent(ctx);
      this.ventGain.gain.setTargetAtTime(Math.max(0.0001, Math.min(0.12, level)), ctx.currentTime, 0.12);
    }
    silenceAll() {
      this.setWipe(0, 'finger');
      this.setVent(0);
    }
  }

  class FrostFogGame {
    constructor() {
      this.screenEl = document.getElementById('screen-frost-fog');
      this.canvas = document.getElementById('ff-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.previewCanvas = document.getElementById('menu-frost-fog-preview');

      this.btnFinger = document.getElementById('btn-ff-finger');
      this.btnScraper = document.getElementById('btn-ff-scraper');
      this.btnCloth = document.getElementById('btn-ff-cloth');
      this.btnCold = document.getElementById('btn-ff-cold');
      this.btnWarm = document.getElementById('btn-ff-warm');
      this.btnReset = document.getElementById('btn-ff-reset');
      this.tempLabel = document.getElementById('ff-temp-val');

      this.audio = new FrostAudio();
      this.tool = 'finger';
      this.temp = 4; // °C (-12 to +36)
      this.time = 0;
      this.rafId = null;
      this.lastFrame = 0;
      this.pointer = { down: false, x: 260, y: 180, px: 260, py: 180, speed: 0 };
      this.shards = [];
      this.drips = [];
      this.flakes = [];
      this.lights = [];

      // Offscreen fog & ice masks
      this.fogCanvas = this._makeOffscreen(VW, VH);
      this.fogCtx = this.fogCanvas ? this.fogCanvas.getContext('2d') : null;
      this.iceCanvas = this._makeOffscreen(VW, VH);
      this.iceCtx = this.iceCanvas ? this.iceCanvas.getContext('2d') : null;

      // Ambient cozy snow/rain & bokeh streetlights
      for (let i = 0; i < 42; i++) {
        this.flakes.push({ x: Math.random() * VW, y: Math.random() * VH, r: 1.5 + Math.random() * 2.5, s: 18 + Math.random() * 34 });
      }
      for (let i = 0; i < 18; i++) {
        this.lights.push({
          x: 40 + Math.random() * 440,
          y: 120 + Math.random() * 190,
          r: 12 + Math.random() * 28,
          c: ['#fbbf24', '#fb923c', '#38bdf8', '#f472b6', '#fef08a'][i % 5],
          a: 0.2 + Math.random() * 0.28
        });
      }

      this._fillFog(0.76);
      this._fillIce(0.52);
      this._bindUI();
      this._updateHUD();
      this._resize();
      this.renderMenuPreview();
    }

    _makeOffscreen(w, h) {
      if (typeof document !== 'undefined' && document.createElement) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        return c;
      }
      return null;
    }

    _fillFog(alpha = 0.78) {
      if (!this.fogCtx) return;
      this.fogCtx.globalCompositeOperation = 'source-over';
      this.fogCtx.clearRect(0, 0, VW, VH);
      this.fogCtx.fillStyle = `rgba(220, 232, 240, ${alpha})`;
      this.fogCtx.fillRect(0, 0, VW, VH);
    }

    _fillIce(alpha = 0.55) {
      if (!this.iceCtx) return;
      const c = this.iceCtx;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, VW, VH);
      // Crystalline frost hugging corners & edges with translucent glaze across glass
      const g = c.createRadialGradient(VW / 2, VH / 2, 50, VW / 2, VH / 2, 330);
      g.addColorStop(0, `rgba(186,230,253,${alpha * 0.35})`);
      g.addColorStop(1, `rgba(224,242,254,${alpha * 1.1})`);
      c.fillStyle = g;
      c.fillRect(0, 0, VW, VH);

      // Draw crisp frost fern needles
      c.strokeStyle = `rgba(240, 249, 255, ${Math.min(0.85, alpha + 0.15)})`;
      c.lineWidth = 1.4;
      for (let i = 0; i < 42; i++) {
        const edge = i % 4;
        const bx = edge === 0 ? 18 + Math.random() * 110 : (edge === 1 ? VW - 18 - Math.random() * 110 : Math.random() * VW);
        const by = edge < 2 ? Math.random() * VH : (edge === 2 ? 18 + Math.random() * 75 : VH - 18 - Math.random() * 75);
        const ang = Math.random() * Math.PI * 2;
        const len = 14 + Math.random() * 28;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len); c.stroke();
        c.beginPath(); c.moveTo(bx + Math.cos(ang) * len * 0.5, by + Math.sin(ang) * len * 0.5);
        c.lineTo(bx + Math.cos(ang + 0.7) * len * 0.5, by + Math.sin(ang + 0.7) * len * 0.5); c.stroke();
      }
    }

    _bindUI() {
      const setTool = (t) => {
        this.tool = t;
        this.audio.setWipe(0, t);
        if (this.btnFinger) this.btnFinger.classList.toggle('active', t === 'finger');
        if (this.btnScraper) this.btnScraper.classList.toggle('active', t === 'scraper');
        if (this.btnCloth) this.btnCloth.classList.toggle('active', t === 'cloth');
      };
      if (this.btnFinger) this.btnFinger.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('finger'); });
      if (this.btnScraper) this.btnScraper.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('scraper'); });
      if (this.btnCloth) this.btnCloth.addEventListener('click', () => { if (window.SoundFX) window.SoundFX.unlock(); setTool('cloth'); });

      if (this.btnCold) this.btnCold.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.temp = Math.max(-12, this.temp - 4);
        this._updateHUD();
      });
      if (this.btnWarm) this.btnWarm.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.temp = Math.min(36, this.temp + 4);
        this._updateHUD();
      });
      if (this.btnReset) this.btnReset.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.startGame();
      });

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
          this._wipe(pt.x, pt.y, pt.x, pt.y, 4);
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        });
        this.canvas.addEventListener('pointermove', (e) => {
          const pt = toVirtual(e);
          const speed = Math.hypot(pt.x - this.pointer.x, pt.y - this.pointer.y);
          this.pointer.px = this.pointer.x; this.pointer.py = this.pointer.y;
          this.pointer.x = pt.x; this.pointer.y = pt.y;
          this.pointer.speed = speed;
          if (this.pointer.down) this._wipe(this.pointer.px, this.pointer.py, pt.x, pt.y, speed);
        });
        const rel = () => { this.pointer.down = false; this.pointer.speed = 0; this.audio.setWipe(0, this.tool); };
        this.canvas.addEventListener('pointerup', rel);
        this.canvas.addEventListener('pointercancel', rel);
        this.canvas.addEventListener('pointerleave', rel);
      }

      window.addEventListener('resize', () => {
        if (this.screenEl && this.screenEl.classList.contains('active')) { this._resize(); this._render(); }
      });
    }

    _wipe(x1, y1, x2, y2, speed) {
      this.audio.setWipe(speed, this.tool);
      const r = this.tool === 'cloth' ? 38 : (this.tool === 'scraper' ? 24 : 18);

      if (this.fogCtx) {
        this.fogCtx.globalCompositeOperation = 'destination-out';
        this.fogCtx.lineWidth = r * 2;
        this.fogCtx.lineCap = 'round';
        this.fogCtx.strokeStyle = this.tool === 'finger' ? 'rgba(0,0,0,0.92)' : (this.tool === 'cloth' ? 'rgba(0,0,0,0.98)' : 'rgba(0,0,0,0.75)');
        this.fogCtx.beginPath(); this.fogCtx.moveTo(x1, y1); this.fogCtx.lineTo(x2, y2); this.fogCtx.stroke();
      }
      if (this.iceCtx) {
        if (this.tool === 'scraper') {
          this.iceCtx.globalCompositeOperation = 'destination-out';
          this.iceCtx.lineWidth = r * 2;
          this.iceCtx.lineCap = 'round';
          this.iceCtx.strokeStyle = 'rgba(0,0,0,0.96)';
          this.iceCtx.beginPath(); this.iceCtx.moveTo(x1, y1); this.iceCtx.lineTo(x2, y2); this.iceCtx.stroke();
          if (Math.random() < 0.45) {
            this.audio.playIceChip();
            for (let i = 0; i < 3; i++) {
              this.shards.push({
                x: x2 + (Math.random() - 0.5) * 20, y: y2 + (Math.random() - 0.5) * 14,
                vx: (Math.random() - 0.5) * 4, vy: -1.5 - Math.random() * 2.5,
                r: 2 + Math.random() * 3.5, life: 1.0
              });
            }
          }
        } else if (this.tool === 'cloth') {
          this.iceCtx.globalCompositeOperation = 'destination-out';
          this.iceCtx.lineWidth = r * 1.4;
          this.iceCtx.lineCap = 'round';
          this.iceCtx.strokeStyle = 'rgba(0,0,0,0.16)';
          this.iceCtx.beginPath(); this.iceCtx.moveTo(x1, y1); this.iceCtx.lineTo(x2, y2); this.iceCtx.stroke();
        }
      }
      if (this.tool === 'finger' && Math.random() < 0.04) {
        this.drips.push({ x: x2, y: y2, vy: 0.4 + Math.random() * 0.6, len: 10 + Math.random() * 14 });
      }
    }

    startGame() {
      this._fillFog(0.76);
      this._fillIce(this.temp <= 0 ? 0.72 : 0.45);
      this.shards = []; this.drips = [];
      this._updateHUD();
    }

    _updateHUD() {
      if (this.tempLabel) this.tempLabel.textContent = `${this.temp > 0 ? '+' : ''}${this.temp}°C`;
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

        // Temperature-driven weather dynamics on the glass!
        if (this.temp < 0 && this.iceCtx) {
          // Freezing: grow sparkling frost slowly
          this.iceCtx.globalCompositeOperation = 'source-over';
          this.iceCtx.fillStyle = `rgba(218, 240, 255, ${Math.min(0.015, Math.abs(this.temp) * 0.0012)})`;
          this.iceCtx.fillRect(0, 0, VW, VH);
          if (Math.random() < 0.25) {
            const fx = Math.random() * VW, fy = Math.random() * VH;
            this.iceCtx.strokeStyle = 'rgba(245,252,255,0.28)';
            this.iceCtx.beginPath(); this.iceCtx.moveTo(fx - 8, fy); this.iceCtx.lineTo(fx + 8, fy); this.iceCtx.moveTo(fx, fy - 8); this.iceCtx.lineTo(fx, fy + 8); this.iceCtx.stroke();
          }
          this.audio.setVent(0);
        } else if (this.temp <= 16 && this.fogCtx) {
          // Cool: gentle warm condensation fog
          this.fogCtx.globalCompositeOperation = 'source-over';
          this.fogCtx.fillStyle = `rgba(220, 232, 240, ${0.002 + (16 - this.temp) * 0.00025})`;
          this.fogCtx.fillRect(0, 0, VW, VH);
          this.audio.setVent(0);
        } else if (this.temp > 16) {
          // Warm defroster: evaporate fog & melt ice upward!
          const melt = (this.temp - 16) / 20;
          if (this.fogCtx) {
            this.fogCtx.globalCompositeOperation = 'destination-out';
            this.fogCtx.fillStyle = `rgba(0,0,0,${0.006 + melt * 0.016})`;
            this.fogCtx.fillRect(0, 0, VW, VH);
          }
          if (this.iceCtx) {
            this.iceCtx.globalCompositeOperation = 'destination-out';
            this.iceCtx.fillStyle = `rgba(0,0,0,${0.004 + melt * 0.014})`;
            this.iceCtx.fillRect(0, 0, VW, VH);
          }
          this.audio.setVent(0.02 + melt * 0.06);
        }

        if (!this.pointer.down) this.audio.setWipe(0, this.tool);

        const windSpeed = this.temp < 0 ? 1.6 : 0.9;
        this.flakes.forEach((f) => {
          f.y += f.s * dt * windSpeed;
          f.x += Math.sin(this.time + f.r) * 14 * dt;
          if (f.y > VH) { f.y = -8; f.x = Math.random() * VW; }
        });

        this.shards = this.shards.filter((s) => {
          s.x += s.vx; s.y += s.vy; s.vy += dt * 9; s.life -= dt * 1.4; return s.life > 0;
        });
        this.drips = this.drips.filter((d) => {
          d.y += d.vy; d.vy += dt * 0.4;
          if (this.fogCtx) {
            this.fogCtx.globalCompositeOperation = 'destination-out';
            this.fogCtx.fillStyle = 'rgba(0,0,0,0.45)';
            this.fogCtx.beginPath(); this.fogCtx.arc(d.x, d.y, 2.2, 0, Math.PI * 2); this.fogCtx.fill();
          }
          return d.y < VH - 14;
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
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, true);
      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.previewCanvas) return;
      const ctx = this.previewCanvas.getContext('2d');
      const cw = this.previewCanvas.width, ch = this.previewCanvas.height;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
      const s = Math.min(cw / VW, ch / VH);
      ctx.save();
      ctx.translate((cw - VW * s) / 2, (ch - VH * s) / 2);
      ctx.scale(s, s);
      this._drawScene(ctx, false);
      ctx.restore();
    }

    _drawScene(ctx, live) {
      // 1. Cozy rainy/snowy night cityscape view outside
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0f172a'); sky.addColorStop(0.6, '#1e293b'); sky.addColorStop(1, '#334155');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      // Glowing bokeh city lights
      this.lights.forEach((l) => {
        const g = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r);
        g.addColorStop(0, l.c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalAlpha = l.a; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });

      // Distant city silhouettes
      ctx.fillStyle = 'rgba(10,14,22,0.7)';
      [[10, 140, 56], [76, 175, 48], [136, 120, 62], [214, 195, 58], [286, 150, 68], [368, 180, 52], [430, 130, 80]].forEach(([x, h, w]) => {
        ctx.fillRect(x, VH - h, w, h);
      });

      // Falling snow/rain
      ctx.fillStyle = 'rgba(241,245,249,0.72)';
      this.flakes.forEach((f) => {
        if (this.temp <= 2) {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(f.x, f.y, 1.5, f.r * 5);
        }
      });

      // 2. Condensation fog mask & frost ice mask
      if (this.fogCanvas) ctx.drawImage(this.fogCanvas, 0, 0);
      if (this.iceCanvas) ctx.drawImage(this.iceCanvas, 0, 0);

      // 3. Double-glazed window mullions & wooden frame
      ctx.strokeStyle = '#3b2b20';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, VW - 14, VH - 14);
      ctx.fillStyle = '#4a3527';
      ctx.fillRect(VW / 2 - 6, 0, 12, VH);
      ctx.fillRect(0, VH / 2 - 6, VW, 12);
      ctx.fillStyle = '#2d2018';
      ctx.fillRect(0, VH - 18, VW, 18);

      // Ice shard chips flying off scraper
      this.shards.forEach((s) => {
        ctx.save(); ctx.globalAlpha = s.life; ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.moveTo(s.x, s.y - s.r); ctx.lineTo(s.x + s.r, s.y + s.r); ctx.lineTo(s.x - s.r, s.y + s.r * 0.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      });

      if (live && this.pointer.down) {
        ctx.save(); ctx.translate(this.pointer.x, this.pointer.y);
        if (this.tool === 'scraper') {
          ctx.fillStyle = '#F5B700'; ctx.beginPath(); ctx.roundRect(-24, -6, 48, 12, 3); ctx.fill();
          ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-24, -10, 48, 4);
        } else if (this.tool === 'cloth') {
          ctx.fillStyle = 'rgba(241,245,249,0.75)'; ctx.beginPath(); ctx.roundRect(-28, -16, 56, 32, 10); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  window.FrostFogGame = FrostFogGame;
})();
