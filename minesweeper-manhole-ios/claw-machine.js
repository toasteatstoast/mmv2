/* ==========================================================================
   Claw Machine 3D — Low-Poly Three.js Simulation & Physics (v25)
   - Articulated X/Z gantry rails, telescoping cable & 3-prong hinged claw
   - 14 low-poly prizes (bears, capsules, ducks, cubes, golden crowns) with
     gravity, bounce, floor/wall containment & sphere-sphere pushing physics
   - Realistic pendulum swing & center-alignment grip/slip chance
   - Local prize shelf (cm_prizes_v1) + Coin rewards via SuiteCurrency
   - Touch D-Pad + DROP button, WASD/Arrows + Space, drag-to-orbit camera
   ========================================================================== */
(function () {
  'use strict';

  const PRIZE_KEY = 'cm_prizes_v1';
  const ARENA_X = 2.6;
  const ARENA_Z = 2.2;
  const FLOOR_Y = 0;
  const CHUTE_X = -1.75;
  const CHUTE_Z = 1.35;
  const CHUTE_R = 0.72;

  const PRIZE_TYPES = [
    { kind: 'bear',    label: 'Plush Bear',   color: 0xd97706, r: 0.34, mass: 1.0, val: 15 },
    { kind: 'duck',    label: 'Rubber Duck',  color: 0xfacc15, r: 0.31, mass: 0.85, val: 12 },
    { kind: 'capsule', label: 'Gacha Sphere', color: 0x38bdf8, r: 0.30, mass: 0.9, val: 10 },
    { kind: 'bot',     label: 'Cube Bot',     color: 0xef4444, r: 0.33, mass: 1.15, val: 18 },
    { kind: 'mint',    label: 'Mint Slime',   color: 0x22c55e, r: 0.32, mass: 0.95, val: 14 },
    { kind: 'crown',   label: 'Gold Crown',   color: 0xf5b700, r: 0.33, mass: 1.25, val: 35 }
  ];

  function addCoins(n) {
    if (n > 0 && window.SuiteCurrency && window.SuiteCurrency.addCoins) window.SuiteCurrency.addCoins(n);
  }

  class ClawMachineGame {
    constructor() {
      this.host = document.getElementById('cm-stage');
      this.previewCanvas = document.getElementById('menu-claw-preview');
      this.wonEl = document.getElementById('cm-won-val');
      this.stateEl = document.getElementById('cm-state-val');
      this.coinsEl = document.getElementById('cm-last-val');
      this.btnDrop = document.getElementById('btn-cm-drop');
      this.btnReset = document.getElementById('btn-cm-reset');

      this.prizesWon = this._loadWon();
      this.active = false;
      this.raf = 0;
      this.lastT = 0;

      // Input state
      this.keys = { l: false, r: false, u: false, d: false };
      this.phase = 'idle'; // idle | down | close | up | toChute | release | return
      this.phaseT = 0;
      this.gantry = { x: 0, z: 0, dropLen: 0, jaw: 0.65, swingX: 0, swingZ: 0, svx: 0, svz: 0 };
      this.grabbed = null;
      this.gripStrength = 0;
      this.prizes = [];
      this.orbit = { theta: 0.32, phi: 0.92, dist: 10.6 };

      this._initPreview();
      this._bindControls();
    }

    _loadWon() {
      try {
        const raw = localStorage.getItem(PRIZE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_) { return []; }
    }

    _saveWon(p) {
      this.prizesWon.unshift({ kind: p.kind, label: p.label, val: p.val, at: Date.now() });
      if (this.prizesWon.length > 50) this.prizesWon.length = 50;
      try { localStorage.setItem(PRIZE_KEY, JSON.stringify(this.prizesWon)); } catch (_) {}
      this._updateHUD(p.label + ' +' + p.val + '¢');
    }

    _sfx(f1, f2, dur = 0.09, type = 'triangle', vol = 0.08) {
      if (window.SoundFX && window.SoundFX.muted) return;
      const ac = window.SoundFX && window.SoundFX.ensureContext ? window.SoundFX.ensureContext() : null;
      if (!ac) return;
      const now = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(ac.destination); o.start(now); o.stop(now + dur + 0.02);
    }

    _initPreview() {
      if (!this.previewCanvas) return;
      const c = this.previewCanvas.getContext('2d');
      const w = this.previewCanvas.width, h = this.previewCanvas.height;
      c.fillStyle = '#181a1d'; c.fillRect(0, 0, w, h);
      // Low-poly cabinet silhouette preview
      c.fillStyle = '#23262b'; c.fillRect(88, 18, 144, 164);
      c.fillStyle = '#0f172a'; c.fillRect(98, 42, 124, 96);
      c.fillStyle = '#F5B700'; c.fillRect(88, 18, 144, 20);
      c.fillStyle = '#111315'; c.font = '900 12px ui-monospace, monospace'; c.textAlign = 'center';
      c.fillText('3D CLAW', 160, 32);
      // Claw line
      c.strokeStyle = '#cbd5e1'; c.lineWidth = 2; c.beginPath(); c.moveTo(160, 42); c.lineTo(160, 82); c.stroke();
      c.strokeStyle = '#F5B700'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(148, 96); c.lineTo(160, 82); c.lineTo(172, 96); c.stroke();
      // Prizes
      [[120,126,'#d97706'],[144,128,'#38bdf8'],[170,124,'#facc15'],[196,127,'#ef4444'],[156,114,'#22c55e']].forEach(([x,y,col]) => {
        c.fillStyle = col; c.beginPath(); c.arc(x, y, 11, 0, Math.PI * 2); c.fill();
      });
    }

    _buildScene() {
      if (!this.host || this.renderer) return;
      if (typeof window.THREE === 'undefined') {
        this.host.innerHTML = '<div style="padding:24px;color:var(--muted);text-align:center;">Three.js failed to load. Check connection and reload.</div>';
        return;
      }
      const THREE = window.THREE;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#14171c');
      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      this.renderer = new THREE.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
      this.host.innerHTML = '';
      this.host.appendChild(this.renderer.domElement);

      // Lighting
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.65));
      const key = new THREE.DirectionalLight(0xfff7e0, 0.9);
      key.position.set(5, 11, 7);
      this.scene.add(key);
      const rim = new THREE.DirectionalLight(0x38bdf8, 0.4);
      rim.position.set(-6, 5, -6);
      this.scene.add(rim);

      // Cabinet base + floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(ARENA_X * 2 + 0.3, 0.5, ARENA_Z * 2 + 0.3),
        new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.7, flatShading: true })
      );
      floor.position.y = -0.25;
      this.scene.add(floor);

      // Low-poly corner posts
      const postGeo = new THREE.BoxGeometry(0.24, 5.2, 0.24);
      const postMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.35, metalness: 0.5, flatShading: true });
      [[-ARENA_X, -ARENA_Z], [ARENA_X, -ARENA_Z], [-ARENA_X, ARENA_Z], [ARENA_X, ARENA_Z]].forEach(([x, z]) => {
        const p = new THREE.Mesh(postGeo, postMat);
        p.position.set(x, 2.5, z);
        this.scene.add(p);
      });

      // Transparent acrylic walls
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false });
      const backW = new THREE.Mesh(new THREE.BoxGeometry(ARENA_X * 2, 4.8, 0.08), glassMat);
      backW.position.set(0, 2.4, -ARENA_Z);
      this.scene.add(backW);
      const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.8, ARENA_Z * 2), glassMat);
      leftW.position.set(-ARENA_X, 2.4, 0);
      this.scene.add(leftW);
      const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.8, ARENA_Z * 2), glassMat);
      rightW.position.set(ARENA_X, 2.4, 0);
      this.scene.add(rightW);

      // Top marquee canopy
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(ARENA_X * 2 + 0.5, 0.72, ARENA_Z * 2 + 0.5),
        new THREE.MeshStandardMaterial({ color: 0xdc3e36, roughness: 0.45, flatShading: true })
      );
      roof.position.y = 5.15;
      this.scene.add(roof);

      // Prize Drop Chute rim (front-left)
      const chute = new THREE.Mesh(
        new THREE.CylinderGeometry(CHUTE_R, CHUTE_R, 0.75, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xf5b700, side: THREE.DoubleSide, roughness: 0.4, flatShading: true })
      );
      chute.position.set(CHUTE_X, 0.38, CHUTE_Z);
      this.scene.add(chute);
      const chuteHole = new THREE.Mesh(
        new THREE.CylinderGeometry(CHUTE_R - 0.05, CHUTE_R - 0.05, 0.06, 16),
        new THREE.MeshBasicMaterial({ color: 0x050608 })
      );
      chuteHole.position.set(CHUTE_X, 0.03, CHUTE_Z);
      this.scene.add(chuteHole);

      // Gantry X/Z Rail & Claw Assembly
      this.railZ = new THREE.Mesh(
        new THREE.BoxGeometry(ARENA_X * 2, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
      );
      this.railZ.position.y = 4.6;
      this.scene.add(this.railZ);

      this.trolley = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.24, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xf5b700, metalness: 0.4, roughness: 0.35 })
      );
      this.trolley.position.y = 4.52;
      this.scene.add(this.trolley);

      // Drop cable & hinged claw pivot
      this.cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
      );
      this.scene.add(this.cable);

      this.clawPivot = new THREE.Group();
      this.scene.add(this.clawPivot);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.3, flatShading: true })
      );
      this.clawPivot.add(hub);

      this.prongs = [];
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const armGroup = new THREE.Group();
        armGroup.rotation.y = ang;
        const hinge = new THREE.Group();
        hinge.position.set(0.14, -0.06, 0);
        const upper = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.56, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25, flatShading: true })
        );
        upper.position.set(0.16, -0.22, 0);
        upper.rotation.z = 0.55;
        hinge.add(upper);
        const tip = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.42, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.35, flatShading: true })
        );
        tip.position.set(0.24, -0.58, 0);
        tip.rotation.z = -0.35;
        hinge.add(tip);
        armGroup.add(hinge);
        this.clawPivot.add(armGroup);
        this.prongs.push(hinge);
      }

      // Target floor shadow disc so players can align easily
      this.targetRing = new THREE.Mesh(
        new THREE.RingGeometry(0.26, 0.38, 24),
        new THREE.MeshBasicMaterial({ color: 0xf5b700, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      this.targetRing.rotation.x = -Math.PI / 2;
      this.targetRing.position.y = 0.025;
      this.scene.add(this.targetRing);

      // Drag to orbit camera
      let drag = false, lx = 0, ly = 0;
      const el = this.renderer.domElement;
      el.addEventListener('pointerdown', (e) => {
        if (window.SoundFX) window.SoundFX.unlock();
        drag = true; lx = e.clientX; ly = e.clientY;
      });
      window.addEventListener('pointermove', (e) => {
        if (!drag || !this.active) return;
        this.orbit.theta -= (e.clientX - lx) * 0.008;
        this.orbit.phi = Math.max(0.55, Math.min(1.25, this.orbit.phi - (e.clientY - ly) * 0.006));
        lx = e.clientX; ly = e.clientY;
      });
      window.addEventListener('pointerup', () => { drag = false; });

      this._spawnPrizes();
      this._resize();
    }

    _makePrizeMesh(t) {
      const THREE = window.THREE;
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.55, flatShading: true });
      if (t.kind === 'capsule') {
        const top = new THREE.Mesh(new THREE.SphereGeometry(t.r, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
        const bot = new THREE.Mesh(new THREE.SphereGeometry(t.r, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, flatShading: true }));
        g.add(top); g.add(bot);
      } else if (t.kind === 'bot') {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(t.r * 1.5, t.r * 1.5, t.r * 1.5), mat));
        const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), eyeM); e1.position.set(-0.1, 0.08, t.r * 0.78);
        const e2 = e1.clone(); e2.position.x = 0.1;
        g.add(e1); g.add(e2);
      } else if (t.kind === 'crown') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 0.8, t.r * 1.3, 6), new THREE.MeshStandardMaterial({ color: 0xf5b700, metalness: 0.6, roughness: 0.25, flatShading: true }));
        g.add(body);
      } else {
        g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(t.r, 0), mat));
        if (t.kind === 'bear') {
          const ear1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), mat); ear1.position.set(-0.22, 0.26, 0);
          const ear2 = ear1.clone(); ear2.position.x = 0.22;
          g.add(ear1); g.add(ear2);
        } else if (t.kind === 'duck') {
          const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 5), new THREE.MeshStandardMaterial({ color: 0xf97316, flatShading: true }));
          beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.02, t.r + 0.04);
          g.add(beak);
        }
      }
      return g;
    }

    _spawnPrizes() {
      if (!this.scene) return;
      this.prizes.forEach((p) => this.scene.remove(p.mesh));
      this.prizes = [];
      for (let i = 0; i < 14; i++) {
        const t = PRIZE_TYPES[i === 0 ? 5 : (i % PRIZE_TYPES.length)];
        const mesh = this._makePrizeMesh(t);
        let x, z;
        do {
          x = (Math.random() - 0.5) * (ARENA_X * 1.55);
          z = (Math.random() - 0.5) * (ARENA_Z * 1.55);
        } while (Math.hypot(x - CHUTE_X, z - CHUTE_Z) < CHUTE_R + 0.45);
        const y = t.r + 0.6 + (i % 3) * 0.65;
        mesh.position.set(x, y, z);
        this.scene.add(mesh);
        this.prizes.push({
          id: i, kind: t.kind, label: t.label, val: t.val, r: t.r, mass: t.mass,
          x, y, z, vx: 0, vy: 0, vz: 0, rotV: (Math.random() - 0.5) * 1.5,
          mesh, collected: false
        });
      }
    }

    _bindControls() {
      if (this.btnDrop) this.btnDrop.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this.dropClaw();
      });
      if (this.btnReset) this.btnReset.addEventListener('click', () => {
        if (window.SoundFX) window.SoundFX.unlock();
        this._spawnPrizes();
        this.phase = 'idle';
        this.grabbed = null;
        this.gantry.dropLen = 0;
        this._updateHUD('RESTOCKED');
      });

      const bindHold = (id, key) => {
        const b = document.getElementById(id);
        if (!b) return;
        const on = (e) => { e.preventDefault(); if (window.SoundFX) window.SoundFX.unlock(); this.keys[key] = true; };
        const off = () => { this.keys[key] = false; };
        b.addEventListener('pointerdown', on);
        b.addEventListener('pointerup', off);
        b.addEventListener('pointerleave', off);
        b.addEventListener('pointercancel', off);
      };
      bindHold('cm-left', 'l');
      bindHold('cm-right', 'r');
      bindHold('cm-up', 'u');
      bindHold('cm-down', 'd');

      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.l = true;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.r = true;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.keys.u = true;
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.keys.d = true;
        if (e.code === 'Space') { e.preventDefault(); this.dropClaw(); }
      });
      window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.l = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.r = false;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.keys.u = false;
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.keys.d = false;
      });
      window.addEventListener('resize', () => { if (this.active) this._resize(); });
    }

    dropClaw() {
      if (this.phase !== 'idle') return;
      this.phase = 'down';
      this.phaseT = 0;
      this._sfx(320, 180, 0.16, 'square', 0.06);
      this._updateHUD('DROPPING');
    }

    _updateHUD(lastTxt) {
      if (this.wonEl) this.wonEl.textContent = String(this.prizesWon.length);
      if (this.stateEl) this.stateEl.textContent = this.phase.toUpperCase();
      if (this.coinsEl && lastTxt) this.coinsEl.textContent = lastTxt;
    }

    _resize() {
      if (!this.host || !this.renderer || !this.camera) return;
      const w = Math.max(1, this.host.clientWidth);
      const h = Math.max(1, this.host.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    onActivate() {
      this.active = true;
      this._buildScene();
      this._resize();
      this._updateHUD('READY');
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

    _update(dt) {
      if (!this.renderer) return;
      const g = this.gantry;
      const spd = 2.0;

      // Movement & phase state machine
      if (this.phase === 'idle') {
        const vx = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0);
        const vz = (this.keys.d ? 1 : 0) - (this.keys.u ? 1 : 0);
        g.x = Math.max(-ARENA_X + 0.55, Math.min(ARENA_X - 0.55, g.x + vx * spd * dt));
        g.z = Math.max(-ARENA_Z + 0.55, Math.min(ARENA_Z - 0.55, g.z + vz * spd * dt));
        g.svx -= vx * 0.65 * dt;
        g.svz -= vz * 0.65 * dt;
        g.jaw += (0.65 - g.jaw) * Math.min(1, dt * 8);
      } else if (this.phase === 'down') {
        g.dropLen = Math.min(3.45, g.dropLen + 2.3 * dt);
        g.jaw += (0.85 - g.jaw) * Math.min(1, dt * 10);
        if (g.dropLen >= 3.45) {
          this.phase = 'close'; this.phaseT = 0;
          this._sfx(220, 420, 0.1, 'triangle', 0.07);
        }
      } else if (this.phase === 'close') {
        this.phaseT += dt;
        g.jaw += (0.08 - g.jaw) * Math.min(1, dt * 8);
        if (this.phaseT >= 0.45) {
          // Check closest prize within grab radius
          const clawY = 4.4 - g.dropLen - 0.62;
          let best = null, bestD = 0.72;
          for (const p of this.prizes) {
            if (p.collected) continue;
            const d = Math.hypot(p.x - g.x, p.z - g.z);
            if (d < bestD && Math.abs(p.y - clawY) < 0.95) { best = p; bestD = d; }
          }
          if (best) {
            this.grabbed = best;
            const align = 1 - Math.min(1, bestD / 0.75);
            this.gripStrength = 0.48 + align * 0.52;
            this._sfx(520, 680, 0.1, 'triangle', 0.09);
          }
          this.phase = 'up';
          this._updateHUD(best ? 'GOT ONE!' : 'EMPTY');
        }
      } else if (this.phase === 'up') {
        g.dropLen = Math.max(0.15, g.dropLen - 1.9 * dt);
        // Realistic slip check on heavy/off-center grabs
        if (this.grabbed && this.gripStrength < 0.72 && Math.random() < dt * 0.45) {
          this.grabbed.vy = 0.5;
          this.grabbed = null;
          this._sfx(180, 90, 0.18, 'sawtooth', 0.06);
          this._updateHUD('SLIPPED!');
        }
        if (g.dropLen <= 0.15) this.phase = 'toChute';
      } else if (this.phase === 'toChute') {
        const dx = CHUTE_X - g.x, dz = CHUTE_Z - g.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          g.x += (dx / dist) * 1.9 * dt;
          g.z += (dz / dist) * 1.9 * dt;
        } else {
          this.phase = 'release'; this.phaseT = 0;
        }
      } else if (this.phase === 'release') {
        this.phaseT += dt;
        g.jaw += (0.85 - g.jaw) * Math.min(1, dt * 10);
        if (this.grabbed) {
          this.grabbed.x = CHUTE_X; this.grabbed.z = CHUTE_Z;
          this.grabbed.vx = 0; this.grabbed.vz = 0; this.grabbed.vy = -1.2;
          this.grabbed = null;
        }
        if (this.phaseT >= 0.75) this.phase = 'return';
      } else if (this.phase === 'return') {
        const dx = 0 - g.x, dz = 0 - g.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          g.x += (dx / dist) * 2.1 * dt;
          g.z += (dz / dist) * 2.1 * dt;
        } else {
          this.phase = 'idle';
          this._updateHUD('READY');
        }
      }

      // Pendulum sway spring
      g.svx += (-g.swingX * 14 - g.svx * 3.8) * dt;
      g.svz += (-g.swingZ * 14 - g.svz * 3.8) * dt;
      g.swingX += g.svx * dt;
      g.swingZ += g.svz * dt;

      // Update claw 3D transforms
      this.railZ.position.z = g.z;
      this.trolley.position.set(g.x, 4.52, g.z);
      const len = Math.max(0.15, g.dropLen);
      this.cable.scale.set(1, len, 1);
      this.cable.position.set(g.x + g.swingX * 0.25, 4.4 - len / 2, g.z + g.swingZ * 0.25);
      this.clawPivot.position.set(g.x + g.swingX * 0.5, 4.4 - len, g.z + g.swingZ * 0.5);
      this.clawPivot.rotation.set(g.swingZ * 0.6, 0, -g.swingX * 0.6);
      this.prongs.forEach((h) => { h.rotation.z = g.jaw * 0.55; });
      this.targetRing.position.set(g.x, 0.025, g.z);

      // Prize Physics
      for (const p of this.prizes) {
        if (p.collected) continue;
        if (this.grabbed === p) {
          p.x = this.clawPivot.position.x;
          p.y = this.clawPivot.position.y - 0.62;
          p.z = this.clawPivot.position.z;
          p.vx = p.vy = p.vz = 0;
          p.mesh.position.set(p.x, p.y, p.z);
          continue;
        }
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vx *= Math.pow(0.25, dt); p.vz *= Math.pow(0.25, dt);

        // Chute drop check
        const inChute = Math.hypot(p.x - CHUTE_X, p.z - CHUTE_Z) < CHUTE_R - 0.08;
        if (inChute && p.y < 0.72) {
          if (p.y < -0.5) {
            p.collected = true;
            this.scene.remove(p.mesh);
            addCoins(p.val);
            this._saveWon(p);
            this._sfx(523, 1046, 0.28, 'triangle', 0.12);
          }
        } else if (p.y < FLOOR_Y + p.r) {
          p.y = FLOOR_Y + p.r;
          p.vy = Math.abs(p.vy) > 0.6 ? -p.vy * 0.3 : 0;
        }

        // Walls
        if (p.x < -ARENA_X + p.r) { p.x = -ARENA_X + p.r; p.vx = Math.abs(p.vx) * 0.5; }
        if (p.x > ARENA_X - p.r) { p.x = ARENA_X - p.r; p.vx = -Math.abs(p.vx) * 0.5; }
        if (p.z < -ARENA_Z + p.r) { p.z = -ARENA_Z + p.r; p.vz = Math.abs(p.vz) * 0.5; }
        if (p.z > ARENA_Z - p.r) { p.z = ARENA_Z - p.r; p.vz = -Math.abs(p.vz) * 0.5; }

        p.mesh.position.set(p.x, p.y, p.z);
        if (Math.hypot(p.vx, p.vz) > 0.05) p.mesh.rotation.x += dt * p.rotV;
      }

      // Simple prize-to-prize resting separation
      for (let i = 0; i < this.prizes.length; i++) {
        const a = this.prizes[i]; if (a.collected || a === this.grabbed) continue;
        for (let j = i + 1; j < this.prizes.length; j++) {
          const b = this.prizes[j]; if (b.collected || b === this.grabbed) continue;
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
          const d = Math.hypot(dx, dy, dz);
          const minD = a.r + b.r;
          if (d < minD && d > 0.001) {
            const push = (minD - d) * 0.5;
            const nx = dx / d, ny = dy / d, nz = dz / d;
            a.x -= nx * push; a.y -= ny * push * 0.4; a.z -= nz * push;
            b.x += nx * push; b.y += ny * push * 0.4; b.z += nz * push;
          }
        }
      }

      // Auto-restock if almost empty
      if (this.prizes.filter((p) => !p.collected).length <= 2) {
        this._spawnPrizes();
      }
    }

    _render() {
      if (!this.renderer || !this.camera) return;
      const r = this.orbit.dist;
      this.camera.position.set(
        Math.sin(this.orbit.theta) * Math.sin(this.orbit.phi) * r,
        Math.cos(this.orbit.phi) * r + 1.8,
        Math.cos(this.orbit.theta) * Math.sin(this.orbit.phi) * r
      );
      this.camera.lookAt(0, 1.5, 0);
      this.renderer.render(this.scene, this.camera);
    }
  }

  window.ClawMachineGame = ClawMachineGame;
})();
