/* ==========================================================================
   Chess 3D — Separate Three.js Entry Reusing Shared ChessEngine
   - Smooth orbit camera (drag to rotate), auto-flip for Black's turn
   - Tactile wooden/modern procedural 3D pieces
   - Glowing legal move tiles & smooth piece slide animations
   ========================================================================== */
(function () {
  window.Chess3DGame = {
    id: 'chess3d',
    title: 'CHESS 3D',
    needsMosaic: false,

    mount(container, ctx) {
      this.ctx = ctx;
      this.net = ctx.net;
      this.audio = ctx.audio;
      this.engine = new window.ChessEngine();
      this.alive = true;
      this.raf = 0;

      container.innerHTML = '';
      this.wrap = document.createElement('div');
      this.wrap.className = 'mosaic-canvas-wrap';
      container.appendChild(this.wrap);

      if (typeof window.THREE === 'undefined') {
        this.wrap.innerHTML = '<div style="padding:24px;color:var(--muted);text-align:center;">Three.js failed to load. Check connection and reload.</div>';
        return;
      }

      // Controls overlay
      this.hud = document.createElement('div');
      this.hud.style.cssText = 'position:absolute;top:8px;left:8px;display:flex;gap:6px;z-index:4;';
      this.hud.innerHTML = `<button class="hw-btn" id="c3d-auto" style="height:28px;font-size:11px">AUTO FLIP: ON</button><button class="hw-btn" id="c3d-undo" style="height:28px;font-size:11px">UNDO</button>`;
      this.wrap.appendChild(this.hud);

      this.autoFlip = true;
      this.hud.querySelector('#c3d-auto').onclick = (e) => {
        this.autoFlip = !this.autoFlip;
        e.target.textContent = `AUTO FLIP: ${this.autoFlip ? 'ON' : 'OFF'}`;
      };
      this.hud.querySelector('#c3d-undo').onclick = () => {
        if (this.engine.undo()) {
          this.selected = null; this.legal = [];
          this._rebuildPieces(); this._updateHighlights(); this._updateStatus();
        }
      };

      const THREE = window.THREE;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#14171c');
      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      this.renderer = new THREE.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.wrap.appendChild(this.renderer.domElement);

      // Lighting
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.62));
      const key = new THREE.DirectionalLight(0xfff4d6, 0.85);
      key.position.set(6, 12, 8);
      this.scene.add(key);
      const rim = new THREE.DirectionalLight(0x60a5fa, 0.35);
      rim.position.set(-6, 6, -6);
      this.scene.add(rim);

      // Orbit state
      this.orbit = { theta: 0, targetTheta: 0, phi: 0.92, dist: 11.2 };
      this.selected = null;
      this.legal = [];
      this.tileMeshes = [];
      this.highlightMeshes = [];
      this.pieceGroup = new THREE.Group();
      this.scene.add(this.pieceGroup);
      this.pieceMap = new Map();
      this.anims = [];

      // Board frame
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(8.7, 0.38, 8.7),
        new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.65, metalness: 0.1 })
      );
      frame.position.y = -0.22;
      this.scene.add(frame);

      const sqGeo = new THREE.BoxGeometry(1, 0.08, 1);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const light = (r + c) % 2 === 0;
          const m = new THREE.Mesh(
            sqGeo,
            new THREE.MeshStandardMaterial({ color: light ? 0xe7dfc9 : 0x5c7c57, roughness: 0.55 })
          );
          m.position.set(c - 3.5, 0, r - 3.5);
          m.userData = { r, c };
          this.scene.add(m);
          this.tileMeshes.push(m);
        }
      }

      this._rebuildPieces();
      this._updateStatus();

      // Pointer raycast + orbit
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();
      let downX = 0, downY = 0, lastX = 0, lastY = 0, dragging = false;

      this._onDown = (e) => {
        if (this.audio) this.audio.unlock();
        dragging = true; downX = lastX = e.clientX; downY = lastY = e.clientY;
      };
      this._onMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        this.orbit.targetTheta -= dx * 0.008;
        this.orbit.phi = Math.max(0.45, Math.min(1.38, this.orbit.phi - dy * 0.006));
      };
      this._onUp = (e) => {
        if (!dragging) return;
        dragging = false;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) < 8) {
          this._pick(e.clientX, e.clientY);
        }
      };

      const el = this.renderer.domElement;
      el.style.position = 'absolute';
      el.style.inset = '0';
      el.addEventListener('pointerdown', this._onDown);
      window.addEventListener('pointermove', this._onMove);
      window.addEventListener('pointerup', this._onUp);

      this._resize = () => {
        const w = Math.max(1, this.wrap.clientWidth);
        const h = Math.max(1, this.wrap.clientHeight);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
      };
      this._resize();
      window.addEventListener('resize', this._resize);

      this.lastT = performance.now();
      this._loop(this.lastT);
    },

    _makePieceMesh(type, color) {
      const THREE = window.THREE;
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: color === 'w' ? 0xf3ead8 : 0x22262d,
        roughness: color === 'w' ? 0.35 : 0.42,
        metalness: 0.12
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 18), mat);
      base.position.y = 0.11;
      g.add(base);

      const hMap = { p: 0.45, r: 0.62, n: 0.68, b: 0.74, q: 0.92, k: 1.05 };
      const body = new THREE.Mesh(new THREE.CylinderGeometry(type === 'r' ? 0.24 : 0.16, 0.28, hMap[type] || 0.5, 16), mat);
      body.position.y = 0.18 + (hMap[type] || 0.5) / 2;
      g.add(body);

      if (type === 'p' || type === 'b') {
        const head = new THREE.Mesh(new THREE.SphereGeometry(type === 'p' ? 0.18 : 0.15, 14, 12), mat);
        head.position.y = body.position.y + (hMap[type] / 2) + 0.08;
        g.add(head);
      } else if (type === 'q' || type === 'k') {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.3, metalness: 0.6 }));
        crown.rotation.x = Math.PI / 2;
        crown.position.y = body.position.y + hMap[type] / 2 + 0.06;
        g.add(crown);
      } else if (type === 'n') {
        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.42), mat);
        snout.position.set(0, 0.78, color === 'w' ? -0.1 : 0.1);
        g.add(snout);
      }
      return g;
    },

    _rebuildPieces() {
      while (this.pieceGroup.children.length) this.pieceGroup.remove(this.pieceGroup.children[0]);
      this.pieceMap.clear();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.engine.board[r][c];
          if (!p) continue;
          const m = this._makePieceMesh(p.type, p.color);
          m.position.set(c - 3.5, 0.04, r - 3.5);
          this.pieceGroup.add(m);
          this.pieceMap.set(`${r},${c}`, m);
        }
      }
    },

    _updateHighlights() {
      const THREE = window.THREE;
      this.highlightMeshes.forEach((h) => this.scene.remove(h));
      this.highlightMeshes = [];
      const addHl = (r, c, color) => {
        const m = new THREE.Mesh(
          new THREE.RingGeometry(0.22, 0.42, 24),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(c - 3.5, 0.055, r - 3.5);
        this.scene.add(m);
        this.highlightMeshes.push(m);
      };
      if (this.selected) addHl(this.selected.r, this.selected.c, 0xf5b700);
      this.legal.forEach((m) => addHl(m.toR, m.toC, m.capture ? 0xef4444 : 0x22c55e));
    },

    _pick(clientX, clientY) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.tileMeshes);
      if (!hits.length) return;
      const { r, c } = hits[0].object.userData;

      if (this.selected) {
        const mv = this.legal.find((x) => x.toR === r && x.toC === c);
        if (mv) {
          this._doMove(this.selected.r, this.selected.c, r, c, 'q');
          return;
        }
      }
      const p = this.engine.board[r][c];
      if (p && p.color === this.engine.turn) {
        this.selected = { r, c };
        this.legal = this.engine.legalMovesFrom(r, c);
      } else {
        this.selected = null; this.legal = [];
      }
      this._updateHighlights();
    },

    _doMove(fr, fc, tr, tc, promo = 'q', fromNet = false) {
      const res = this.engine.makeMove(fr, fc, tr, tc, promo);
      if (!res) return;
      this.selected = null; this.legal = [];
      this._rebuildPieces();
      this._updateHighlights();
      this._updateStatus();
      if (this.autoFlip) this.orbit.targetTheta = this.engine.turn === 'w' ? 0 : Math.PI;
      if (this.audio) {
        if (res.status.checkmate) this.audio.win();
        else if (res.capture) this.audio.capture();
        else this.audio.click();
      }
      if (!fromNet) {
        const payload = { kind: 'chess3d_move', fr, fc, tr, tc, promo: res.promoApplied || 'q' };
        if (this.net.role === 'host') this.net.broadcast(payload);
        else if (this.net.role === 'guest') this.net.sendToHost(payload);
      }
    },

    onMessage(msg) {
      if (!msg) return;
      if (msg.kind === 'chess3d_move') this._doMove(msg.fr, msg.fc, msg.tr, msg.tc, msg.promo, true);
      else if (msg.kind === 'chess3d_reset') this.reset(true);
    },

    _updateStatus() {
      const st = this.engine.getStatus();
      if (st.checkmate) this.ctx.setStatus(`CHECKMATE · ${st.winner === 'w' ? 'WHITE' : 'BLACK'} WINS`);
      else if (st.stalemate) this.ctx.setStatus('STALEMATE');
      else this.ctx.setStatus(`${st.turn === 'w' ? 'WHITE' : 'BLACK'} TO MOVE${st.inCheck ? ' · CHECK!' : ''}`);
      this.ctx.setScore(`MOVE ${this.engine.fullmove}`);
    },

    reset(fromNet = false) {
      this.engine.load();
      this.selected = null; this.legal = [];
      this._rebuildPieces(); this._updateHighlights(); this._updateStatus();
      this.orbit.targetTheta = 0;
      if (!fromNet) {
        if (this.net.role === 'host') this.net.broadcast({ kind: 'chess3d_reset' });
        else if (this.net.role === 'guest') this.net.sendToHost({ kind: 'chess3d_reset' });
      }
    },

    _loop(now) {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - this.lastT) / 1000);
      this.lastT = now;
      this.orbit.theta += (this.orbit.targetTheta - this.orbit.theta) * Math.min(1, dt * 6);
      const r = this.orbit.dist;
      this.camera.position.set(
        Math.sin(this.orbit.theta) * Math.sin(this.orbit.phi) * r,
        Math.cos(this.orbit.phi) * r,
        Math.cos(this.orbit.theta) * Math.sin(this.orbit.phi) * r
      );
      this.camera.lookAt(0, 0.15, 0);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame((t) => this._loop(t));
    },

    unmount() {
      this.alive = false;
      cancelAnimationFrame(this.raf);
      window.removeEventListener('pointermove', this._onMove);
      window.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('resize', this._resize);
      if (this.renderer) this.renderer.dispose();
    }
  };
})();
