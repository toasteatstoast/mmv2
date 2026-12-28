/* ==========================================================================
   Nintendo Game & Watch: MANHOLE (Gold Series MH-06, 1981)
   - Authentic reflective LCD panel with faint unlit ghost segments
   - Classic pink/crimson brick walkways, 4 open manholes & blue sewer ripples
   - Mr. Game & Watch 4-position manhole cover poses & chunky LCD pedestrians
   - Game A, Game B, live TIME clock mode, 300-point miss-clear & Chance Time
   - Instant zero-latency pointerdown buttons + direct canvas hole tapping
   ========================================================================== */

(function () {
  // Virtual LCD canvas resolution (16:10 classic handheld ratio)
  const VW = 480;
  const VH = 300;

  // Geometry constants matching the classic 1981 Gold MH-06 layout
  const UPPER_Y = 122;
  const LOWER_Y = 232;
  const BRICK_H = 34;

  // Horizontal coordinates of the 2 gaps (left gap & right gap)
  const GAP_L_X1 = 136;
  const GAP_L_X2 = 216;
  const GAP_R_X1 = 282;
  const GAP_R_X2 = 362;

  const HOLE_CENTERS = [
    { x: (GAP_L_X1 + GAP_L_X2) / 2, y: UPPER_Y }, // 0: Top-Left
    { x: (GAP_R_X1 + GAP_R_X2) / 2, y: UPPER_Y }, // 1: Top-Right
    { x: (GAP_L_X1 + GAP_L_X2) / 2, y: LOWER_Y }, // 2: Bottom-Left
    { x: (GAP_R_X1 + GAP_R_X2) / 2, y: LOWER_Y }  // 3: Bottom-Right
  ];

  // Upper lane walks Left -> Right (8 discrete LCD positions)
  // Step 2 is over Hole 0 (Top-Left); Step 5 is over Hole 1 (Top-Right)
  const UPPER_STEPS_X = [46, 102, 176, 234, 266, 322, 392, 444];

  // Lower lane walks Right -> Left (8 discrete LCD positions)
  // Step 2 is over Hole 3 (Bottom-Right); Step 5 is over Hole 2 (Bottom-Left)
  const LOWER_STEPS_X = [436, 386, 322, 266, 234, 176, 102, 46];

  const LCD_BG_TOP = '#a4b9a8';
  const LCD_BG_BOT = '#8fa694';
  const LCD_INK = '#151b16';
  const LCD_SHADOW = 'rgba(20, 28, 22, 0.18)';
  const LCD_GHOST = 'rgba(20, 28, 22, 0.055)';
  const BRICK_COLOR = '#c25272';
  const BRICK_MORTAR = '#a2b7a6';
  const WATER_COLOR = '#5fa4b4';

  // 7-segment bitmask: [a, b, c, d, e, f, g]
  const SEGMENTS = {
    0: [1, 1, 1, 1, 1, 1, 0],
    1: [0, 1, 1, 0, 0, 0, 0],
    2: [1, 1, 0, 1, 1, 0, 1],
    3: [1, 1, 1, 1, 0, 0, 1],
    4: [0, 1, 1, 0, 0, 1, 1],
    5: [1, 0, 1, 1, 0, 1, 1],
    6: [1, 0, 1, 1, 1, 1, 1],
    7: [1, 1, 1, 0, 0, 0, 0],
    8: [1, 1, 1, 1, 1, 1, 1],
    9: [1, 1, 1, 1, 0, 1, 1]
  };

  class ManholeGame {
    constructor() {
      this.screenEl = document.getElementById('screen-manhole');
      this.canvas = document.getElementById('mh-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.overlayEl = document.getElementById('mh-start-overlay');
      this.overlayMsg = document.getElementById('mh-overlay-msg');

      this.btnGameA = document.getElementById('btn-mh-gamea');
      this.btnGameB = document.getElementById('btn-mh-gameb');
      this.btnTime = document.getElementById('btn-mh-time');
      this.padBtns = [0, 1, 2, 3].map((i) => document.getElementById(`btn-mh-${i}`));

      this.mode = 'GAME_A'; // 'GAME_A' | 'GAME_B' | 'TIME'
      this.status = 'idle'; // 'idle' | 'playing' | 'falling' | 'gameover' | 'time'
      this.playerPos = 0;   // 0: TL, 1: TR, 2: BL, 3: BR
      this.score = 0;
      this.highScore = parseInt(localStorage.getItem('mh_best') || '0', 10) || 0;
      this.misses = 0;
      this.chanceTime = false;
      this.bonus300Given = false;

      // Pedestrians: { lane: 'upper'|'lower', step: 0..7 }
      this.walkers = [];
      this.fallingEvent = null; // { holeId, frame: 0..2, timer }

      // Alternating lane beat scheduler (authentic Game & Watch staggered rhythm!)
      this.lastFrameTime = 0;
      this.beatAccum = 0;
      this.turnUpper = true;
      this.spawnCooldownUpper = 1;
      this.spawnCooldownLower = 2;
      this.rafId = null;
      this.blinkClock = 0;

      // Also render the Starting Menu preview canvas
      this.menuPreviewCanvas = document.getElementById('menu-manhole-preview');

      this._bindUI();
      this._updatePadHighlight();
      this._resizeCanvas();
      this.renderMenuPreview();
    }

    _bindUI() {
      // Zero-latency pointerdown on the 4 large manhole buttons
      this.padBtns.forEach((btn, pos) => {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          window.SoundFX.unlock();
          btn.classList.add('pressed');
          this._handlePlayerSelect(pos);
        });
        const release = () => btn.classList.remove('pressed');
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
      });

      // Allow tapping directly on any of the 4 holes on the giant LCD canvas too!
      this.canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        window.SoundFX.unlock();
        if (this.status === 'idle' || this.status === 'gameover') {
          this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        const relY = (e.clientY - rect.top) / rect.height;
        const isRight = relX >= 0.5;
        const isBottom = relY >= 0.55;
        const pos = (isBottom ? 2 : 0) + (isRight ? 1 : 0);
        this._handlePlayerSelect(pos);
      });

      this.btnGameA.addEventListener('click', () => {
        window.SoundFX.unlock();
        this.startGame('GAME_A');
      });
      this.btnGameB.addEventListener('click', () => {
        window.SoundFX.unlock();
        this.startGame('GAME_B');
      });
      this.btnTime.addEventListener('click', () => {
        window.SoundFX.unlock();
        this.enterTimeMode();
      });

      document.getElementById('btn-mh-start-a').addEventListener('click', () => {
        window.SoundFX.unlock();
        this.startGame('GAME_A');
      });
      document.getElementById('btn-mh-start-b').addEventListener('click', () => {
        window.SoundFX.unlock();
        this.startGame('GAME_B');
      });

      // Keyboard controls for iPad keyboard / desktop testing
      window.addEventListener('keydown', (e) => {
        if (!this.screenEl.classList.contains('active')) return;
        const k = e.key.toLowerCase();
        const map = {
          q: 0, w: 0, '1': 0, '7': 0,
          p: 1, o: 1, i: 1, '2': 1, '9': 1,
          a: 2, s: 2, z: 2, '3': 2,
          l: 3, k: 3, m: 3, '4': 3
        };
        if (k in map) {
          e.preventDefault();
          window.SoundFX.unlock();
          this._handlePlayerSelect(map[k]);
        } else if (k === 'enter' || k === ' ') {
          if (this.status === 'idle' || this.status === 'gameover') {
            e.preventDefault();
            this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
          }
        }
      });

      window.addEventListener('resize', () => {
        if (this.screenEl.classList.contains('active')) {
          this._resizeCanvas();
          this._render();
        }
      });
    }

    onActivate() {
      const metaTheme = document.getElementById('meta-theme-color');
      if (metaTheme) metaTheme.content = '#682115';
      this._resizeCanvas();
      this._startLoop();
    }

    onDeactivate() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      // Pause cleanly if mid-game
      if (this.status === 'playing') {
        this.status = 'idle';
        this.overlayMsg.innerHTML = 'Paused — tap <strong>Start Game A</strong> or <strong>Start Game B</strong> to play!';
        this.overlayEl.classList.remove('hidden');
      }
    }

    _resizeCanvas() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.canvasW = rect.width;
      this.canvasH = rect.height;
    }

    _handlePlayerSelect(pos) {
      if (this.status === 'idle' || this.status === 'gameover') {
        this.playerPos = pos;
        this._updatePadHighlight();
        this.startGame(this.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
        return;
      }
      if (this.status === 'time') {
        this.playerPos = pos;
        this._updatePadHighlight();
        window.SoundFX.gwMove();
        return;
      }
      if (this.status !== 'playing') return;
      if (this.playerPos !== pos) {
        this.playerPos = pos;
        this._updatePadHighlight();
        window.SoundFX.gwMove();
      }
    }

    _updatePadHighlight() {
      this.padBtns.forEach((btn, idx) => {
        btn.classList.toggle('active-pos', idx === this.playerPos);
      });
    }

    _setModeButtons(activeMode) {
      this.btnGameA.classList.toggle('active', activeMode === 'GAME_A');
      this.btnGameB.classList.toggle('active', activeMode === 'GAME_B');
      this.btnTime.classList.toggle('active', activeMode === 'TIME');
    }

    startGame(mode = 'GAME_A') {
      this.mode = mode;
      this.status = 'playing';
      this.score = 0;
      this.misses = 0;
      this.chanceTime = false;
      this.bonus300Given = false;
      this.walkers = [{ lane: 'upper', step: 0 }];
      this.fallingEvent = null;
      this.beatAccum = 0;
      this.turnUpper = true;
      this.spawnCooldownUpper = 3;
      this.spawnCooldownLower = 2;

      this._setModeButtons(mode);
      this.overlayEl.classList.add('hidden');
      this._updatePadHighlight();
      window.SoundFX.gwScore(false);
      this._startLoop();
    }

    enterTimeMode() {
      this.mode = 'TIME';
      this.status = 'time';
      this.walkers = [
        { lane: 'upper', step: 1 },
        { lane: 'lower', step: 4 }
      ];
      this.fallingEvent = null;
      this.beatAccum = 0;
      this._setModeButtons('TIME');
      this.overlayEl.classList.add('hidden');
      this._startLoop();
    }

    /* ---------------- GAME LOOP & AUTHENTIC MH-06 LOGIC ---------------- */

    _getHalfBeatMs() {
      if (this.status === 'time') return 520;
      // Classic Nintendo Game & Watch progressive speed curve (cycles slightly at every 100 pts)
      const isB = this.mode === 'GAME_B';
      const base = isB ? 430 : 540;
      const minBeat = isB ? 205 : 245;
      const tier = Math.floor(this.score / 100);
      const withinHundred = this.score % 100;
      const reduction = tier * 24 + Math.min(withinHundred * 2.1, 185);
      return Math.max(minBeat, base - reduction);
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        const dt = Math.min(80, now - this.lastFrameTime);
        this.lastFrameTime = now;
        this.blinkClock += dt;

        this._update(dt);
        this._render();

        if (this.screenEl.classList.contains('active')) {
          this.rafId = requestAnimationFrame(loop);
        } else {
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(loop);
    }

    _update(dt) {
      if (this.status === 'falling' && this.fallingEvent) {
        this.fallingEvent.timer += dt;
        const frame = Math.min(2, Math.floor(this.fallingEvent.timer / 260));
        this.fallingEvent.frame = frame;
        if (this.fallingEvent.timer >= 920) {
          this.fallingEvent = null;
          if (this.misses >= 3) {
            this.status = 'gameover';
            window.SoundFX.gwGameOver();
            this._saveHighScore();
            this.overlayMsg.innerHTML = `<strong>GAME OVER</strong> — Score: <strong>${this.score}</strong> (High: ${this.highScore})`;
            this.overlayEl.classList.remove('hidden');
          } else {
            this.status = 'playing';
            this.beatAccum = 0;
          }
        }
        return;
      }

      if (this.status !== 'playing' && this.status !== 'time') return;

      const beatMs = this._getHalfBeatMs();
      this.beatAccum += dt;
      if (this.beatAccum < beatMs) return;
      this.beatAccum -= beatMs;

      const activeLane = this.turnUpper ? 'upper' : 'lower';
      this.turnUpper = !this.turnUpper;

      if (this.status === 'time') {
        this._advanceTimeDemo(activeLane);
        return;
      }

      this._advanceLane(activeLane);
    }

    _advanceTimeDemo(lane) {
      // Auto-move Mr. Game & Watch to catch demo walkers in TIME mode
      const nextWalkers = [];
      for (const w of this.walkers) {
        if (w.lane !== lane) {
          nextWalkers.push(w);
          continue;
        }
        const nextStep = w.step + 1;
        if (nextStep === 2) {
          this.playerPos = lane === 'upper' ? 0 : 3;
          this._updatePadHighlight();
        } else if (nextStep === 5) {
          this.playerPos = lane === 'upper' ? 1 : 2;
          this._updatePadHighlight();
        }
        if (nextStep <= 7) {
          nextWalkers.push({ lane: w.lane, step: nextStep });
        }
      }
      this.walkers = nextWalkers;
      if (this.walkers.filter((w) => w.lane === lane).length === 0) {
        this.walkers.push({ lane, step: 0 });
      }
    }

    _advanceLane(lane) {
      let movedAny = false;
      let scoredThisBeat = false;
      let fellHole = null;

      // Advance walkers on this lane from front to back
      const laneWalkers = this.walkers.filter((w) => w.lane === lane).sort((a, b) => b.step - a.step);
      const otherWalkers = this.walkers.filter((w) => w.lane !== lane);
      const survived = [];

      for (const w of laneWalkers) {
        const nextStep = w.step + 1;
        movedAny = true;

        // Check manhole crossings:
        // Upper: step 2 -> Hole 0 (TL), step 5 -> Hole 1 (TR)
        // Lower: step 2 -> Hole 3 (BR), step 5 -> Hole 2 (BL)
        let requiredHole = -1;
        if (nextStep === 2) requiredHole = lane === 'upper' ? 0 : 3;
        if (nextStep === 5) requiredHole = lane === 'upper' ? 1 : 2;

        if (requiredHole !== -1) {
          if (this.playerPos === requiredHole) {
            // Safe crossing!
            scoredThisBeat = true;
            this._awardPoint();
            survived.push({ lane: w.lane, step: nextStep });
          } else {
            // Pedestrian falls into the open manhole!
            fellHole = requiredHole;
          }
        } else if (nextStep <= 7) {
          survived.push({ lane: w.lane, step: nextStep });
        }
      }

      this.walkers = [...otherWalkers, ...survived];

      if (fellHole !== null) {
        this.misses++;
        this.chanceTime = false;
        this.status = 'falling';
        this.fallingEvent = { holeId: fellHole, frame: 0, timer: 0 };
        window.SoundFX.gwMiss();
        return;
      }

      if (scoredThisBeat) {
        window.SoundFX.gwScore(this.chanceTime);
      } else if (movedAny) {
        window.SoundFX.gwStep(lane === 'upper');
      }

      // Spawn logic
      this._maybeSpawn(lane);
    }

    _maybeSpawn(lane) {
      const isB = this.mode === 'GAME_B';
      const maxTotal = isB
        ? Math.min(6, 3 + Math.floor(this.score / 25))
        : Math.min(4, 2 + Math.floor(this.score / 35));

      if (this.walkers.length >= maxTotal) return;

      // Check cooldown and ensure spacing >= 2 steps so walkers don't overlap on the same hole
      if (lane === 'upper') {
        if (this.spawnCooldownUpper > 0) {
          this.spawnCooldownUpper--;
          return;
        }
      } else {
        if (this.spawnCooldownLower > 0) {
          this.spawnCooldownLower--;
          return;
        }
      }

      const laneOccupiedNearStart = this.walkers.some((w) => w.lane === lane && w.step <= 2);
      if (laneOccupiedNearStart) return;

      const spawnChance = isB ? 0.62 : 0.48;
      const forceSpawn = this.walkers.length === 0;
      if (forceSpawn || Math.random() < spawnChance) {
        this.walkers.push({ lane, step: 0 });
        const minGap = isB ? 2 : 3;
        const randGap = minGap + Math.floor(Math.random() * 2);
        if (lane === 'upper') this.spawnCooldownUpper = randGap;
        else this.spawnCooldownLower = randGap;
      }
    }

    _awardPoint() {
      const pts = this.chanceTime ? 2 : 1;
      const prev = this.score;
      this.score = Math.min(999, this.score + pts);
      this._saveHighScore();

      // Authentic MH-06 300-point milestone: clears misses, or activates Chance Time if 0 misses!
      if (!this.bonus300Given && prev < 300 && this.score >= 300) {
        this.bonus300Given = true;
        if (this.misses > 0) {
          this.misses = 0;
        } else {
          this.chanceTime = true;
        }
        window.SoundFX.gwBonus();
      }
    }

    _saveHighScore() {
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('mh_best', String(this.highScore));
        if (window.updateMenuStats) window.updateMenuStats();
      }
    }

    /* ---------------- AUTHENTIC 1981 NINTENDO LCD RENDERER ---------------- */

    _render() {
      const ctx = this.ctx;
      const cw = this.canvasW || 480;
      const ch = this.canvasH || 300;
      ctx.clearRect(0, 0, cw, ch);

      // Fill entire LCD bezel with classic reflective sage-green LCD backing
      const grad = ctx.createRadialGradient(cw * 0.45, ch * 0.35, 20, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.78);
      grad.addColorStop(0, LCD_BG_TOP);
      grad.addColorStop(1, LCD_BG_BOT);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      // Fit virtual 480x300 LCD art proportionally while filling maximum area!
      const scale = Math.min(cw / VW, ch / VH);
      const offsetX = (cw - VW * scale) / 2;
      const offsetY = (ch - VH * scale) / 2;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      this._drawScene(ctx, {
        walkers: this.walkers,
        playerPos: this.playerPos,
        fallingEvent: this.fallingEvent,
        score: this.score,
        misses: this.misses,
        mode: this.mode,
        status: this.status,
        chanceTime: this.chanceTime,
        blinkOn: Math.floor(this.blinkClock / 350) % 2 === 0
      });

      ctx.restore();
    }

    renderMenuPreview() {
      if (!this.menuPreviewCanvas) return;
      const ctx = this.menuPreviewCanvas.getContext('2d');
      const w = this.menuPreviewCanvas.width;
      const h = this.menuPreviewCanvas.height;

      const grad = ctx.createRadialGradient(w * 0.45, h * 0.35, 10, w * 0.5, h * 0.5, w * 0.75);
      grad.addColorStop(0, LCD_BG_TOP);
      grad.addColorStop(1, LCD_BG_BOT);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      const scale = Math.min(w / VW, h / VH);
      ctx.translate((w - VW * scale) / 2, (h - VH * scale) / 2);
      ctx.scale(scale, scale);

      // Iconic pose matching the classic Nintendo Manhole screenshot!
      this._drawScene(ctx, {
        walkers: [
          { lane: 'upper', step: 2 },
          { lane: 'upper', step: 6 },
          { lane: 'lower', step: 1 }
        ],
        playerPos: 0,
        fallingEvent: null,
        score: 13,
        misses: 0,
        mode: 'GAME_A',
        status: 'playing',
        chanceTime: false,
        blinkOn: true
      });
      ctx.restore();
    }

    _drawScene(ctx, st) {
      if (window.ModernFX && window.ModernFX.draw('manhole', ctx, st)) return;
      // 1. Printed Gold-Series Color Overlay: Pink Brick Walkways + Blue Sewer Ripples
      this._drawBackgroundOverlay(ctx);

      // 2. Faint Unlit Ghost LCD Segments (creates genuine physical LCD crystal realism!)
      this._drawAllGhostSegments(ctx);

      // 3. Active HUD (Score or Live Clock, MISS icons, GAME A/B label)
      this._drawHUD(ctx, st);

      // 4. Active Mr. Game & Watch + Manhole Cover
      this._drawPlayer(ctx, st.playerPos, LCD_INK, true);

      // 5. Active Pedestrians
      for (const w of st.walkers) {
        const isUpper = w.lane === 'upper';
        const x = isUpper ? UPPER_STEPS_X[w.step] : LOWER_STEPS_X[w.step];
        const y = isUpper ? UPPER_Y : LOWER_Y;
        const dir = isUpper ? 1 : -1;
        this._drawPedestrian(ctx, x, y, dir, w.step % 2, LCD_INK, true);
      }

      // 6. Active Falling Pedestrian Animation
      if (st.fallingEvent) {
        this._drawFallingPedestrian(ctx, st.fallingEvent.holeId, st.fallingEvent.frame, LCD_INK, true);
      }
    }

    _drawBackgroundOverlay(ctx) {
      // Soft blue sewer water ripples below gaps & sewer floor
      ctx.strokeStyle = WATER_COLOR;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const drawWave = (x, y, w) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w * 0.25, y - 4, x + w * 0.5, y);
        ctx.quadraticCurveTo(x + w * 0.75, y + 4, x + w, y);
        ctx.stroke();
      };
      drawWave(145, UPPER_Y + 46, 60);
      drawWave(291, UPPER_Y + 46, 60);
      drawWave(145, LOWER_Y + 44, 60);
      drawWave(291, LOWER_Y + 44, 60);
      drawWave(52, LOWER_Y + 52, 54);
      drawWave(378, LOWER_Y + 52, 54);

      // Pink brick walkways (Upper & Lower tiers)
      const drawBrickBlock = (x, y, w, h) => {
        ctx.fillStyle = BRICK_COLOR;
        ctx.fillRect(x, y, w, h);

        // Mortar lines
        ctx.strokeStyle = BRICK_MORTAR;
        ctx.lineWidth = 2;
        const rowH = 11;
        for (let ry = y + rowH; ry < y + h; ry += rowH) {
          ctx.beginPath();
          ctx.moveTo(x, ry);
          ctx.lineTo(x + w, ry);
          ctx.stroke();
        }
        const brickW = 22;
        let rowIdx = 0;
        for (let ry = y; ry < y + h; ry += rowH) {
          const offset = (rowIdx % 2) * (brickW / 2);
          for (let rx = x + offset; rx < x + w; rx += brickW) {
            if (rx > x + 2 && rx < x + w - 2) {
              ctx.beginPath();
              ctx.moveTo(rx, ry);
              ctx.lineTo(rx, Math.min(ry + rowH, y + h));
              ctx.stroke();
            }
          }
          rowIdx++;
        }
        // Top sidewalk curb highlight
        ctx.fillStyle = '#d76f8d';
        ctx.fillRect(x, y, w, 3);
      };

      // Upper Street Bricks
      drawBrickBlock(12, UPPER_Y, GAP_L_X1 - 12, BRICK_H);
      drawBrickBlock(GAP_L_X2, UPPER_Y, GAP_R_X1 - GAP_L_X2, BRICK_H);
      drawBrickBlock(GAP_R_X2, UPPER_Y, VW - 12 - GAP_R_X2, BRICK_H);

      // Lower Street Bricks
      drawBrickBlock(12, LOWER_Y, GAP_L_X1 - 12, BRICK_H);
      drawBrickBlock(GAP_L_X2, LOWER_Y, GAP_R_X1 - GAP_L_X2, BRICK_H + 26); // Central pier extending down
      drawBrickBlock(GAP_R_X2, LOWER_Y, VW - 12 - GAP_R_X2, BRICK_H);
    }

    _drawAllGhostSegments(ctx) {
      // Faint unlit LCD segments across all positions
      for (let i = 0; i < 4; i++) {
        this._drawPlayer(ctx, i, LCD_GHOST, false);
        this._drawFallingPedestrian(ctx, i, 1, LCD_GHOST, false);
      }
      UPPER_STEPS_X.forEach((x, idx) => this._drawPedestrian(ctx, x, UPPER_Y, 1, idx % 2, LCD_GHOST, false));
      LOWER_STEPS_X.forEach((x, idx) => this._drawPedestrian(ctx, x, LOWER_Y, -1, idx % 2, LCD_GHOST, false));
      // Ghost 7-segment 8888
      this._drawSevenSegString(ctx, '8888', 330, 18, 22, 38, LCD_GHOST, false);
      // Ghost 3 miss icons
      for (let m = 0; m < 3; m++) {
        this._drawMissIcon(ctx, 32 + m * 30, 38, LCD_GHOST, false);
      }
    }

    _drawHUD(ctx, st) {
      // Top-right 7-segment display (Score or Live Clock in TIME mode)
      if (st.status === 'time') {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        this._drawSevenSegString(ctx, hh, 316, 18, 22, 38, LCD_INK, true);
        if (st.blinkOn) {
          ctx.fillStyle = LCD_INK;
          ctx.fillRect(374, 28, 5, 5);
          ctx.fillRect(374, 42, 5, 5);
        }
        this._drawSevenSegString(ctx, mm, 386, 18, 22, 38, LCD_INK, true);
      } else {
        const showScore = !st.chanceTime || st.blinkOn;
        if (showScore) {
          const str = String(st.score).padStart(4, ' ');
          this._drawSevenSegString(ctx, str, 330, 18, 22, 38, LCD_INK, true);
        }
      }

      // Top-left MISS label & active miss icons
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = st.misses > 0 ? LCD_INK : LCD_GHOST;
      ctx.fillText('MISS', 26, 24);
      for (let m = 0; m < st.misses && m < 3; m++) {
        this._drawMissIcon(ctx, 32 + m * 30, 38, LCD_INK, true);
      }

      // Bottom-left GAME A / GAME B / TIME LCD tag (matches Image 4!)
      ctx.font = '900 15px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = st.mode === 'GAME_B' ? 'GAME B' : (st.mode === 'TIME' ? 'TIME' : 'GAME A');
      ctx.fillStyle = LCD_SHADOW;
      ctx.fillText(label, 22, VH - 10);
      ctx.fillStyle = LCD_INK;
      ctx.fillText(label, 20, VH - 12);

      if (st.chanceTime && st.blinkOn) {
        ctx.font = '900 13px monospace';
        ctx.fillStyle = LCD_INK;
        ctx.fillText('2x CHANCE', 112, VH - 12);
      }
    }

    _drawMissIcon(ctx, cx, cy, color, withShadow) {
      const draw = (dx, dy, fill) => {
        ctx.fillStyle = fill;
        // Classic Nintendo LCD dizzy/splashed head icon
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx + dx - 11, cy + dy - 2, 22, 3);
        ctx.fillStyle = LCD_BG_TOP;
        ctx.fillRect(cx + dx - 4, cy + dy - 3, 2.5, 2.5);
        ctx.fillRect(cx + dx + 1.5, cy + dy - 3, 2.5, 2.5);
        ctx.fillRect(cx + dx - 3, cy + dy + 3, 6, 2);
      };
      if (withShadow) draw(1.5, 1.5, LCD_SHADOW);
      draw(0, 0, color);
    }

    _drawSevenSegString(ctx, str, x, y, digitW, digitH, color, withShadow) {
      const gap = digitW + 9;
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch >= '0' && ch <= '9') {
          const dx = x + i * gap;
          if (withShadow) this._drawSevenSegDigit(ctx, parseInt(ch, 10), dx + 1.6, y + 1.6, digitW, digitH, LCD_SHADOW);
          this._drawSevenSegDigit(ctx, parseInt(ch, 10), dx, y, digitW, digitH, color);
        }
      }
    }

    _drawSevenSegDigit(ctx, num, x, y, w, h, color) {
      const mask = SEGMENTS[num];
      if (!mask) return;
      const t = 4.2; // segment thickness
      const halfH = h / 2;
      ctx.fillStyle = color;

      // a (top)
      if (mask[0]) ctx.fillRect(x + t * 0.7, y, w - t * 1.4, t);
      // b (top-right)
      if (mask[1]) ctx.fillRect(x + w - t, y + t * 0.6, t, halfH - t);
      // c (bottom-right)
      if (mask[2]) ctx.fillRect(x + w - t, y + halfH + t * 0.4, t, halfH - t);
      // d (bottom)
      if (mask[3]) ctx.fillRect(x + t * 0.7, y + h - t, w - t * 1.4, t);
      // e (bottom-left)
      if (mask[4]) ctx.fillRect(x, y + halfH + t * 0.4, t, halfH - t);
      // f (top-left)
      if (mask[5]) ctx.fillRect(x, y + t * 0.6, t, halfH - t);
      // g (middle)
      if (mask[6]) ctx.fillRect(x + t * 0.7, y + halfH - t / 2, w - t * 1.4, t);
    }

    _drawPedestrian(ctx, x, footY, dir, strideFrame, color, withShadow) {
      const draw = (ox, oy, fill) => {
        ctx.save();
        ctx.translate(x + ox, footY + oy);
        ctx.scale(dir, 1);
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Classic 1981 Nintendo chunky LCD pedestrian silhouette (hat + nose + pumping limbs)
        // Head + cap brim
        ctx.beginPath();
        ctx.arc(0, -34, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-2, -41, 12, 3.6); // cap visor facing walking direction
        ctx.fillRect(5, -35, 3.5, 2.5); // classic nose nub

        // Torso
        ctx.beginPath();
        ctx.roundRect(-6, -26, 12, 14, 4);
        ctx.fill();

        // Arms & Legs (2 alternating stride poses)
        ctx.lineWidth = 4.6;
        if (strideFrame === 0) {
          // Wide stride
          ctx.beginPath();
          ctx.moveTo(-2, -13); ctx.lineTo(-10, -2); // back leg
          ctx.moveTo(2, -13);  ctx.lineTo(10, -2);  // front leg
          ctx.moveTo(-2, -23); ctx.lineTo(-11, -16); // back arm
          ctx.moveTo(3, -23);  ctx.lineTo(12, -20);  // front arm
          ctx.stroke();
        } else {
          // Mid-step bounce
          ctx.beginPath();
          ctx.moveTo(-1, -13); ctx.lineTo(-4, -2);
          ctx.moveTo(2, -13);  ctx.lineTo(6, -6);
          ctx.lineTo(10, -2);
          ctx.moveTo(-2, -23); ctx.lineTo(-8, -14);
          ctx.moveTo(2, -23);  ctx.lineTo(9, -15);
          ctx.stroke();
        }
        ctx.restore();
      };

      if (withShadow) draw(2, 2, LCD_SHADOW);
      draw(0, 0, color);
    }

    _drawPlayer(ctx, pos, color, withShadow) {
      // pos: 0 (TL), 1 (TR), 2 (BL), 3 (BR)
      const hole = HOLE_CENTERS[pos];
      const isLeft = pos === 0 || pos === 2;
      const isTop = pos === 0 || pos === 1;
      const dir = isLeft ? -1 : 1;

      const draw = (ox, oy, fill) => {
        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 1. Thick Manhole Cover bridging the open gap flush with the sidewalk!
        const coverW = 76;
        const coverH = 8.5;
        ctx.beginPath();
        ctx.roundRect(hole.x - coverW / 2 + ox, hole.y - 1 + oy, coverW, coverH, 3);
        ctx.fill();

        // 2. Mr. Game & Watch leaning under the manhole cover holding it up (matches Image 4!)
        const bodyX = hole.x + (isLeft ? 10 : -10) + ox;
        const bodyY = hole.y + (isTop ? 28 : 26) + oy;

        ctx.save();
        ctx.translate(bodyX, bodyY);
        ctx.scale(dir, 1);

        // Head looking up at the manhole cover
        ctx.beginPath();
        ctx.arc(0, -10, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(5, -13, 4, 2.8); // nose

        // Leaning torso
        ctx.beginPath();
        ctx.ellipse(-6, 3, 10, 7, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Arms pushing up on both sides of the manhole cover
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(2, -4);
        ctx.lineTo(14, -20);
        ctx.moveTo(-6, -2);
        ctx.lineTo(-14, -20);
        ctx.stroke();

        // Braced legs
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-12, 8);
        ctx.lineTo(-22, 16);
        ctx.moveTo(-6, 9);
        ctx.lineTo(-12, 22);
        ctx.stroke();

        ctx.restore();
        ctx.restore();
      };

      if (withShadow) draw(2, 2, LCD_SHADOW);
      draw(0, 0, color);
    }

    _drawFallingPedestrian(ctx, holeId, frame, color, withShadow) {
      const hole = HOLE_CENTERS[holeId];
      const yOffsets = [10, 30, 46];
      const cy = hole.y + yOffsets[Math.min(2, frame)];

      const draw = (ox, oy, fill) => {
        ctx.save();
        ctx.translate(hole.x + ox, cy + oy);
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineCap = 'round';
        ctx.lineWidth = 4.5;

        if (frame === 0) {
          // Slipping into hole, arms flailing up!
          ctx.beginPath();
          ctx.arc(0, -8, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-5, 0, 10, 12);
          ctx.beginPath();
          ctx.moveTo(-4, 2); ctx.lineTo(-14, -12);
          ctx.moveTo(4, 2);  ctx.lineTo(14, -12);
          ctx.moveTo(-3, 12); ctx.lineTo(-9, 20);
          ctx.moveTo(3, 12);  ctx.lineTo(9, 20);
          ctx.stroke();
        } else if (frame === 1) {
          // Tumbling upside-down!
          ctx.beginPath();
          ctx.arc(0, 9, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-5, -8, 10, 12);
          ctx.beginPath();
          ctx.moveTo(-4, -6); ctx.lineTo(-12, -16);
          ctx.moveTo(4, -6);  ctx.lineTo(12, -16);
          ctx.moveTo(-4, 3);  ctx.lineTo(-13, 11);
          ctx.moveTo(4, 3);   ctx.lineTo(13, 11);
          ctx.stroke();
        } else {
          // Splash at bottom with shock stars!
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-18, 4); ctx.lineTo(-9, -6);
          ctx.moveTo(18, 4);  ctx.lineTo(9, -6);
          ctx.moveTo(-12, -11); ctx.lineTo(-16, -15);
          ctx.moveTo(12, -11);  ctx.lineTo(16, -15);
          ctx.stroke();
        }

        ctx.restore();
      };

      if (withShadow) draw(2, 2, LCD_SHADOW);
      draw(0, 0, color);
    }
  }

  window.ManholeGame = ManholeGame;
})();
