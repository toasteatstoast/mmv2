/* ==========================================================================
   Mosaic Fishing — ∞ Phones in Continuous River Formation
   - Host-authoritative fish schools crossing phone bezels via MosaicCal
   - Common minnows, speedy trout, rare glowing koi, boss sharks & whales
   - Downward flick/tap to cast; hold to reel with red-zone tension bar
   - Synced group leaderboard showing total kg / points per phone
   ========================================================================== */
(function () {
  const FISH_TYPES = [
    { kind: 'minnow', label: 'Minnow', color: '#94a3b8', fin: '#cbd5e1', len: 24, speed: [0.16, 0.28], pts: 10, kg: 0.5, weight: 46 },
    { kind: 'trout',  label: 'Trout',  color: '#38bdf8', fin: '#f472b6', len: 38, speed: [0.28, 0.42], pts: 30, kg: 1.8, weight: 30 },
    { kind: 'koi',    label: 'Koi',    color: '#fb923c', fin: '#fef08a', len: 46, speed: [0.18, 0.30], pts: 80, kg: 4.2, weight: 16, glow: '#F5B700' },
    { kind: 'shark',  label: 'Shark',  color: '#475569', fin: '#94a3b8', len: 78, speed: [0.22, 0.34], pts: 180, kg: 14.5, weight: 5, boss: true },
    { kind: 'whale',  label: 'Whale',  color: '#1e3a8a', fin: '#60a5fa', len: 96, speed: [0.11, 0.17], pts: 250, kg: 28.0, weight: 3, boss: true }
  ];

  function pickFishType() {
    const total = FISH_TYPES.reduce((a, b) => a + b.weight, 0);
    let r = Math.random() * total;
    for (const t of FISH_TYPES) {
      if ((r -= t.weight) <= 0) return t;
    }
    return FISH_TYPES[0];
  }

  window.MosaicFishingGame = {
    id: 'fishing',
    title: 'MOSAIC FISHING',
    needsMosaic: true,

    mount(container, ctx) {
      this.ctx = ctx;
      this.net = ctx.net;
      this.cal = ctx.cal;
      this.audio = ctx.audio;
      this.alive = true;
      this.raf = 0;
      this.lastT = performance.now();

      container.innerHTML = '';
      this.wrap = document.createElement('div');
      this.wrap.className = 'mosaic-canvas-wrap';
      this.canvas = document.createElement('canvas');
      this.wrap.appendChild(this.canvas);
      this.g = this.canvas.getContext('2d');
      container.appendChild(this.wrap);

      // Local HUD leaderboard badge
      this.lbEl = document.createElement('div');
      this.lbEl.style.cssText = 'position:absolute;top:8px;left:8px;right:8px;display:flex;flex-wrap:wrap;gap:6px;pointer-events:none;z-index:3;font-family:var(--font-mono);font-size:11px;font-weight:800;';
      this.wrap.appendChild(this.lbEl);

      // Game state
      this.fish = [];       // [{ id, kind, wx, wy, vx, bob }]
      this.nextFishId = 1;
      this.spawnTimer = 0;
      this.scores = {};     // peerId -> { name, pts, kg, caught }
      this.ripples = [];    // [{ x, y, r, maxR, a }]
      this.particles = [];  // [{ x, y, vx, vy, color, life }]
      this.popups = [];     // [{ x, y, text, color, life }]
      this.waterPhase = 0;

      // Local rod state: idle | casting | waiting | biting | reeling
      this.rod = {
        state: 'idle',
        xNorm: 0.5,
        yNorm: 0.62,
        bobberY: 0.14,
        targetFishId: null,
        biteTimer: 0,
        tension: 0,
        pullProgress: 0,
        reeling: false,
        snapFlash: 0,
        caughtFish: null
      };

      this._ensureScore(this.net.myId, this.net.myName);

      // Pointer controls (flick down to cast, hold to reel)
      this.dragStart = null;
      this._onDown = (e) => {
        if (this.audio) this.audio.unlock();
        const rect = this.canvas.getBoundingClientRect();
        const lx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ly = (e.clientY - rect.top) / Math.max(1, rect.height);
        this.dragStart = { x: lx, y: ly, ts: performance.now() };
        if (this.rod.state === 'reeling') {
          this.rod.reeling = true;
        } else if (this.rod.state === 'biting') {
          this._hookFish();
        }
      };
      this._onUp = (e) => {
        if (!this.dragStart) return;
        const rect = this.canvas.getBoundingClientRect();
        const lx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ly = (e.clientY - rect.top) / Math.max(1, rect.height);
        const dy = ly - this.dragStart.y;
        this.dragStart = null;

        if (this.rod.state === 'reeling') {
          this.rod.reeling = false;
          return;
        }
        if (this.rod.state === 'idle') {
          const castY = Math.max(0.28, Math.min(0.88, dy > 0.08 ? Math.max(ly, 0.45) : Math.max(ly, 0.36)));
          this._cast(lx, castY);
        } else if (this.rod.state === 'waiting') {
          // Tap again while waiting reels back in
          this.rod.state = 'idle';
          this.rod.reeling = false;
        }
      };
      this._onKeyDown = (e) => {
        if (e.code === 'Space') {
          e.preventDefault();
          if (this.audio) this.audio.unlock();
          if (this.rod.state === 'idle') this._cast(0.5, 0.56);
          else if (this.rod.state === 'biting') this._hookFish();
          else if (this.rod.state === 'reeling') this.rod.reeling = true;
        }
      };
      this._onKeyUp = (e) => {
        if (e.code === 'Space') this.rod.reeling = false;
      };

      this.canvas.addEventListener('pointerdown', this._onDown);
      window.addEventListener('pointerup', this._onUp);
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);

      this._resize = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, this.wrap.clientWidth);
        const h = Math.max(1, this.wrap.clientHeight);
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.cw = w; this.ch = h;
      };
      this._resize();
      window.addEventListener('resize', this._resize);

      if (this._isHost()) {
        const count = Math.max(6, this.cal.totalSlots * 5);
        for (let i = 0; i < count; i++) this._spawnFish(true, i % Math.max(1, this.cal.totalSlots));
      }

      this.ctx.setStatus(`RIVER · ${this.cal.totalSlots} SCREEN${this.cal.totalSlots > 1 ? 'S' : ''}`);
      this.ctx.setScore('0 KG · 0 PTS');
      this._renderLB();
      this._loop(performance.now());
    },

    _isHost() {
      return this.net.role === 'host' || this.net.role === 'solo';
    },

    _ensureScore(id, name) {
      if (!this.scores[id]) this.scores[id] = { name: name || 'P', pts: 0, kg: 0, caught: 0 };
      if (name) this.scores[id].name = name;
    },

    _cast(xNorm, yNorm) {
      this.rod.state = 'waiting';
      this.rod.xNorm = Math.max(0.08, Math.min(0.92, xNorm));
      this.rod.yNorm = yNorm;
      this.rod.bobberY = yNorm;
      this.rod.tension = 0;
      this.rod.pullProgress = 0;
      this.rod.targetFishId = null;
      this.rod.reeling = false;
      this.ripples.push({ x: this.rod.xNorm * this.cw, y: yNorm * this.ch, r: 4, maxR: 48, a: 0.9 });
      if (this.audio) this.audio.splash();
    },

    _hookFish() {
      const f = this.fish.find((x) => x.id === this.rod.targetFishId);
      if (!f) { this.rod.state = 'idle'; return; }
      this.rod.state = 'reeling';
      this.rod.reeling = true;
      this.rod.tension = 0.25;
      this.rod.pullProgress = 0.08;
      this.rod.caughtFish = f;
      if (this.audio) this.audio.bounce();
      this.net.sendToHost({ kind: 'fish_hook', fishId: f.id, by: this.net.myId });
    },

    _spawnFish(randomX = false, forceSlot = null) {
      const t = pickFishType();
      const total = Math.max(1, this.cal.totalSlots);
      const ww = this.cal.worldWidth(total);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const spd = t.speed[0] + Math.random() * (t.speed[1] - t.speed[0]);
      let wx;
      if (randomX && forceSlot !== null) {
        const sl = this.cal.mySlice(forceSlot % total);
        wx = sl.x0 + 0.1 + Math.random() * 0.8;
      } else if (randomX) {
        wx = Math.random() * ww;
      } else {
        wx = dir > 0 ? -0.15 : ww + 0.15;
      }
      const f = {
        id: this.nextFishId++,
        kind: t.kind,
        wx,
        wy: 0.26 + Math.random() * 0.62,
        vx: dir * spd,
        bob: Math.random() * Math.PI * 2,
        hookedBy: null
      };
      this.fish.push(f);
    },

    onMessage(msg, fromId) {
      if (!msg) return;
      if (this._isHost()) {
        if (msg.kind === 'fish_hook') {
          const f = this.fish.find((x) => x.id === msg.fishId);
          if (f && !f.hookedBy) f.hookedBy = msg.by || fromId;
        } else if (msg.kind === 'fish_release') {
          const f = this.fish.find((x) => x.id === msg.fishId);
          if (f && f.hookedBy === (msg.by || fromId)) f.hookedBy = null;
        } else if (msg.kind === 'fish_caught') {
          this.fish = this.fish.filter((x) => x.id !== msg.fishId);
          this._ensureScore(msg.by || fromId, msg.name);
          this.scores[msg.by || fromId].pts += msg.pts;
          this.scores[msg.by || fromId].kg = +(this.scores[msg.by || fromId].kg + msg.kg).toFixed(1);
          this.scores[msg.by || fromId].caught += 1;
          this._broadcastState();
          this._renderLB();
        }
      } else if (msg.kind === 'fish_state') {
        if (msg.totalSlots) this.cal.totalSlots = Math.max(1, msg.totalSlots);
        this.fish = msg.fish || [];
        if (msg.scores) {
          this.scores = msg.scores;
          this._renderLB();
        }
      }
    },

    onPeersChange() {
      this.cal.totalSlots = Math.max(1, this.net.getPlayerCount());
      if (this._isHost()) {
        // Immediately seed fish in every newly-joined screen slice!
        const needed = Math.max(6, this.cal.totalSlots * 5) - this.fish.length;
        for (let i = 0; i < needed; i++) this._spawnFish(true, i % this.cal.totalSlots);
        this._broadcastState();
      }
      if (this.ctx) this.ctx.setStatus(`RIVER · SCR ${this.cal.slot + 1}/${this.cal.totalSlots}`);
    },

    _broadcastState() {
      if (this.net.role !== 'host') return;
      this.net.broadcast({ kind: 'fish_state', fish: this.fish, scores: this.scores, totalSlots: this.cal.totalSlots });
    },

    _renderLB() {
      const entries = Object.entries(this.scores).sort((a, b) => b[1].pts - a[1].pts);
      this.lbEl.innerHTML = entries.map(([id, s]) => {
        const me = id === this.net.myId;
        return `<span style="padding:3px 7px;border-radius:3px;background:rgba(17,19,21,0.82);border:1px solid ${me ? '#F5B700' : '#3a3f47'};color:${me ? '#F5B700' : '#ECEEF0'}">${s.name}: ${s.kg.toFixed(1)}kg (${s.pts})</span>`;
      }).join('');
      const mine = this.scores[this.net.myId];
      if (mine) this.ctx.setScore(`${mine.kg.toFixed(1)} KG · ${mine.pts} PTS`);
    },

    reset() {
      this.fish = [];
      this.scores = {};
      this._ensureScore(this.net.myId, this.net.myName);
      this.rod.state = 'idle';
      this.rod.reeling = false;
      if (this._isHost()) {
        for (let i = 0; i < 6; i++) this._spawnFish(true);
        this._broadcastState();
      }
      this._renderLB();
    },

    _update(dt) {
      this.waterPhase += dt;
      this.cal.stepDot(dt);

      // Update ripples & particles
      this.ripples = this.ripples.filter((r) => {
        r.r += dt * 42;
        r.a = Math.max(0, 1 - r.r / r.maxR);
        return r.a > 0.02;
      });
      this.particles = this.particles.filter((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt;
        return p.life > 0;
      });
      this.popups = this.popups.filter((p) => {
        p.y -= 28 * dt; p.life -= dt;
        return p.life > 0;
      });

      if (this.rod.snapFlash > 0) this.rod.snapFlash = Math.max(0, this.rod.snapFlash - dt * 2.5);

      if (this._isHost()) {
        const ww = this.cal.worldWidth();
        const maxFish = Math.min(18, 5 + this.cal.totalSlots * 3);
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.fish.length < maxFish) {
          this._spawnFish(false);
          this.spawnTimer = 1.1 + Math.random() * 1.4;
        }
        this.fish.forEach((f) => {
          if (f.hookedBy) return;
          f.wx += f.vx * dt;
          f.bob += dt * 3;
        });
        this.fish = this.fish.filter((f) => f.wx > -0.35 && f.wx < ww + 0.35);
        this._syncAcc = (this._syncAcc || 0) + dt;
        if (this._syncAcc >= 0.08) {
          this._syncAcc = 0;
          this._broadcastState();
        }
      } else {
        // Light client interpolation between host broadcasts
        this.fish.forEach((f) => {
          if (!f.hookedBy) f.wx += f.vx * dt;
          f.bob += dt * 3;
        });
      }

      // Local rod logic
      if (this.rod.state === 'waiting') {
        const bobW = this.cal.localToWorld(this.rod.xNorm * this.cw, this.rod.yNorm * this.ch, this.cw, this.ch);
        for (const f of this.fish) {
          if (f.hookedBy) continue;
          const dx = Math.abs(f.wx - bobW.x);
          const dy = Math.abs(f.wy - bobW.y);
          if (dx < 0.09 && dy < 0.08) {
            this.rod.state = 'biting';
            this.rod.targetFishId = f.id;
            this.rod.biteTimer = 1.65;
            this.ripples.push({ x: this.rod.xNorm * this.cw, y: this.rod.yNorm * this.ch, r: 6, maxR: 60, a: 1 });
            if (this.audio) this.audio.click();
            break;
          }
        }
      } else if (this.rod.state === 'biting') {
        this.rod.biteTimer -= dt;
        if (Math.random() < dt * 5) {
          this.ripples.push({ x: this.rod.xNorm * this.cw, y: this.rod.yNorm * this.ch, r: 4, maxR: 38, a: 0.85 });
        }
        if (this.rod.biteTimer <= 0) {
          this.rod.state = 'waiting';
          this.rod.targetFishId = null;
        }
      } else if (this.rod.state === 'reeling') {
        const tInfo = FISH_TYPES.find((x) => this.rod.caughtFish && x.kind === this.rod.caughtFish.kind) || FISH_TYPES[0];
        const fishFight = tInfo.boss ? 0.58 : (tInfo.kind === 'koi' ? 0.36 : 0.22);
        const surge = Math.sin(this.waterPhase * 7.5) > 0.35 ? 0.32 : 0;

        if (this.rod.reeling) {
          this.rod.tension += (0.48 + fishFight * 0.55 + surge) * dt;
          this.rod.pullProgress += (tInfo.boss ? 0.22 : 0.36) * dt;
        } else {
          this.rod.tension -= 0.72 * dt;
          this.rod.pullProgress -= 0.06 * dt;
        }
        this.rod.tension = Math.max(0, this.rod.tension);
        this.rod.pullProgress = Math.max(0, this.rod.pullProgress);
        this.rod.bobberY = this.rod.yNorm * (1 - this.rod.pullProgress) + 0.16 * this.rod.pullProgress;

        if (this.rod.tension >= 1.0) {
          // Line snapped!
          this.rod.snapFlash = 1;
          this.popups.push({ x: this.rod.xNorm * this.cw, y: this.rod.bobberY * this.ch, text: 'LINE SNAPPED!', color: '#DC3E36', life: 1.2 });
          if (this.audio) this.audio.capture();
          if (this.rod.caughtFish) {
            this.net.sendToHost({ kind: 'fish_release', fishId: this.rod.caughtFish.id, by: this.net.myId });
          }
          this.rod.state = 'idle';
          this.rod.reeling = false;
          this.rod.caughtFish = null;
        } else if (this.rod.pullProgress >= 1.0) {
          // Caught!
          const cf = this.rod.caughtFish;
          this._ensureScore(this.net.myId, this.net.myName);
          if (this._isHost()) {
            this.fish = this.fish.filter((x) => x.id !== cf.id);
            this.scores[this.net.myId].pts += tInfo.pts;
            this.scores[this.net.myId].kg = +(this.scores[this.net.myId].kg + tInfo.kg).toFixed(1);
            this.scores[this.net.myId].caught += 1;
            this._broadcastState();
          } else {
            this.net.sendToHost({ kind: 'fish_caught', fishId: cf.id, by: this.net.myId, name: this.net.myName, pts: tInfo.pts, kg: tInfo.kg });
          }
          this.popups.push({ x: this.rod.xNorm * this.cw, y: this.ch * 0.22, text: `+${tInfo.label} ${tInfo.kg}kg (+${tInfo.pts})`, color: tInfo.boss ? '#F5B700' : '#6ee7b7', life: 1.5 });
          for (let i = 0; i < 14; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 40 + Math.random() * 110;
            this.particles.push({ x: this.rod.xNorm * this.cw, y: this.ch * 0.16, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, color: tInfo.glow || '#38bdf8', life: 0.7 });
          }
          if (this.audio) this.audio.win();
          this.rod.state = 'idle';
          this.rod.reeling = false;
          this.rod.caughtFish = null;
          this._renderLB();
        }
      }
    },

    _drawFish(g, f, px, py) {
      const t = FISH_TYPES.find((x) => x.kind === f.kind) || FISH_TYPES[0];
      const dir = f.vx >= 0 ? 1 : -1;
      const wag = Math.sin(f.bob * 2.2) * 3;
      g.save();
      g.translate(px, py);
      g.scale(dir, 1);

      if (t.glow) {
        g.shadowColor = t.glow;
        g.shadowBlur = 14;
      }

      // Tail fin
      g.fillStyle = t.fin;
      g.beginPath();
      g.moveTo(-t.len * 0.45, 0);
      g.lineTo(-t.len * 0.78, -t.len * 0.26 + wag);
      g.lineTo(-t.len * 0.78, t.len * 0.26 + wag);
      g.closePath();
      g.fill();

      // Body
      g.fillStyle = t.color;
      g.beginPath();
      g.ellipse(0, 0, t.len * 0.5, t.len * (t.boss ? 0.22 : 0.25), 0, 0, Math.PI * 2);
      g.fill();

      // Dorsal fin
      g.fillStyle = t.fin;
      g.beginPath();
      g.moveTo(-t.len * 0.1, -t.len * 0.18);
      g.lineTo(t.len * 0.08, -t.len * (t.boss ? 0.42 : 0.34));
      g.lineTo(t.len * 0.2, -t.len * 0.16);
      g.closePath();
      g.fill();

      // Koi spots
      if (t.kind === 'koi') {
        g.fillStyle = '#dc2626';
        g.beginPath(); g.arc(t.len * 0.1, -2, 5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(-t.len * 0.14, 2, 4, 0, Math.PI * 2); g.fill();
      }

      // Eye
      g.shadowBlur = 0;
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(t.len * 0.26, -t.len * 0.06, t.boss ? 3.5 : 2.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0f172a';
      g.beginPath(); g.arc(t.len * 0.28, -t.len * 0.06, t.boss ? 1.8 : 1.2, 0, Math.PI * 2); g.fill();

      g.restore();
    },

    _draw() {
      const g = this.g, w = this.cw, h = this.ch;
      // River gradient
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0f4c5c');
      bg.addColorStop(0.16, '#146678');
      bg.addColorStop(0.55, '#0b3d59');
      bg.addColorStop(1, '#08263b');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Bank / wooden dock strip
      g.fillStyle = '#3b2d1f';
      g.fillRect(0, 0, w, h * 0.14);
      g.fillStyle = '#5c4631';
      for (let x = 0; x < w; x += 28) {
        g.fillRect(x, 0, 24, h * 0.13);
      }
      g.fillStyle = '#2d4a22';
      g.fillRect(0, h * 0.13, w, 6);

      // Flowing water current streaks
      g.strokeStyle = 'rgba(186, 230, 253, 0.14)';
      g.lineWidth = 2;
      for (let row = 0; row < 6; row++) {
        const y = h * (0.22 + row * 0.12);
        const off = ((this.waterPhase * (22 + row * 6)) + row * 90) % (w + 160);
        g.beginPath();
        g.moveTo(off - 160, y);
        g.lineTo(off - 60, y);
        g.stroke();
      }

      // Bezel seam edge cues (left/right)
      if (this.cal.slot > 0) {
        g.fillStyle = 'rgba(245,183,0,0.18)';
        g.fillRect(0, 0, 3, h);
      }
      if (this.cal.slot < this.cal.totalSlots - 1) {
        g.fillStyle = 'rgba(245,183,0,0.18)';
        g.fillRect(w - 3, 0, 3, h);
      }

      // Fish
      for (const f of this.fish) {
        const p = this.cal.worldToLocal(f.wx, f.wy, w, h);
        if (p.x < -110 || p.x > w + 110) continue;
        this._drawFish(g, f, p.x, p.y + Math.sin(f.bob) * 4);
      }

      // Ripples
      for (const r of this.ripples) {
        g.strokeStyle = `rgba(224,242,254,${r.a.toFixed(2)})`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke();
      }

      // Fishing rod line & bobber
      const rodX = this.rod.xNorm * w;
      if (this.rod.state === 'idle') {
        g.fillStyle = 'rgba(236,238,240,0.75)';
        g.font = '700 13px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('FLICK DOWN / TAP WATER TO CAST', w / 2, h - 22);
      } else {
        const bobY = (this.rod.state === 'reeling' ? this.rod.bobberY : this.rod.yNorm) * h;
        g.strokeStyle = this.rod.tension > 0.72 ? '#ef4444' : '#e2e8f0';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(w * 0.5, h * 0.1);
        g.quadraticCurveTo(rodX, h * 0.2, rodX, bobY);
        g.stroke();

        // Bobber
        g.fillStyle = this.rod.state === 'biting' ? '#ef4444' : '#f8fafc';
        g.beginPath(); g.arc(rodX, bobY, this.rod.state === 'biting' ? 8 : 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#dc2626';
        g.beginPath(); g.arc(rodX, bobY, this.rod.state === 'biting' ? 8 : 6, Math.PI, 0); g.fill();

        if (this.rod.state === 'biting') {
          g.fillStyle = '#F5B700';
          g.font = '900 22px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText('! TAP !', rodX, bobY - 18);
        }

        if (this.rod.state === 'reeling') {
          const bw = Math.min(240, w * 0.65);
          const bx = (w - bw) / 2;
          const by = h - 42;
          g.fillStyle = 'rgba(17,19,21,0.86)';
          g.fillRect(bx, by, bw, 16);
          const tCol = this.rod.tension > 0.75 ? (Math.floor(this.waterPhase * 18) % 2 ? '#ef4444' : '#fca5a5') : (this.rod.tension > 0.5 ? '#F5B700' : '#22c55e');
          g.fillStyle = tCol;
          g.fillRect(bx + 2, by + 2, (bw - 4) * Math.min(1, this.rod.tension), 12);
          g.strokeStyle = '#ECEEF0';
          g.lineWidth = 1;
          g.strokeRect(bx, by, bw, 16);

          // Progress bar above tension
          g.fillStyle = '#38bdf8';
          g.fillRect(bx, by - 9, bw * Math.min(1, this.rod.pullProgress), 5);
          g.fillStyle = '#ECEEF0';
          g.font = '800 11px ui-monospace, monospace';
          g.textAlign = 'center';
          g.fillText(this.rod.tension > 0.75 ? 'RELEASE!' : 'HOLD TO REEL', w / 2, by - 16);
        }
      }

      // Particles & popups
      for (const p of this.particles) {
        g.fillStyle = p.color;
        g.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      for (const pop of this.popups) {
        g.fillStyle = pop.color;
        g.font = '900 14px ui-monospace, monospace';
        g.textAlign = 'center';
        g.fillText(pop.text, pop.x, pop.y);
      }

      if (this.rod.snapFlash > 0) {
        g.fillStyle = `rgba(220,62,54,${(this.rod.snapFlash * 0.25).toFixed(2)})`;
        g.fillRect(0, 0, w, h);
      }

      this.cal.drawDot(g, w, h);
    },

    _loop(now) {
      if (!this.alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
      this.lastT = now;
      this._update(dt);
      this._draw();
      this.raf = requestAnimationFrame((t) => this._loop(t));
    },

    unmount() {
      this.alive = false;
      cancelAnimationFrame(this.raf);
      this.canvas.removeEventListener('pointerdown', this._onDown);
      window.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('resize', this._resize);
    }
  };
})();
