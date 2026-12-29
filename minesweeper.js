/* ==========================================================================
   Google & Classic Minesweeper Engine
   - Faithful Google Minesweeper visual style, colors, green dirt edges,
     particle/confetti explosions, flower win bloom, and real Google SFX
   - Full Classic Windows 95/XP theme with crisp 1px grid, raised 3D tiles,
     7-segment red LED counters, and interactive Smiley Face button
   - Optimized for iPhone, iPad (portrait & landscape), and desktop
   ========================================================================== */

(function () {
  const DIFFICULTIES = {
    easy:    { cols: 10, rows: 8,  mines: 10 },
    medium:  { cols: 18, rows: 14, mines: 40 },
    hard:    { cols: 24, rows: 20, mines: 99 },
    expert:  { cols: 26, rows: 20, mines: 120 },
    diamond: { cols: 15, rows: 15, mines: 28, shape: 'diamond' },
    donut:   { cols: 15, rows: 15, mines: 32, shape: 'donut' },
    cross:   { cols: 15, rows: 15, mines: 24, shape: 'cross' },
    heart:   { cols: 15, rows: 14, mines: 28, shape: 'heart' },
    islands: { cols: 19, rows: 11, mines: 30, shape: 'islands' },
    snake:   { cols: 17, rows: 13, mines: 26, shape: 'snake' },
    spiral:  { cols: 15, rows: 15, mines: 28, shape: 'spiral' },
    checker: { cols: 16, rows: 12, mines: 26, shape: 'checker' },
    rush:    { cols: 14, rows: 10, mines: 36 }
  };

  function isVoidCell(shape, r, c, rows, cols) {
    if (!shape) return false;
    const nr = (r + 0.5) / rows * 2 - 1;
    const nc = (c + 0.5) / cols * 2 - 1;
    if (shape === 'diamond') return Math.abs(nr) + Math.abs(nc) > 1.08;
    if (shape === 'donut')   return Math.hypot(nr, nc) < 0.36;
    if (shape === 'cross')   return Math.abs(nr) > 0.36 && Math.abs(nc) > 0.36;
    if (shape === 'heart') {
      const x = nc * 1.15, y = -nr * 1.15 + 0.12;
      const eq = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y;
      return eq > 0.08;
    }
    if (shape === 'islands') {
      return Math.abs(nc) < 0.14 && Math.abs(nr) > 0.25;
    }
    if (shape === 'snake') {
      // Winding serpentine corridor across the grid
      if (r % 4 === 1 && c < cols - 2) return true;
      if (r % 4 === 3 && c > 1) return true;
      return false;
    }
    if (shape === 'spiral') {
      // Concentric ring walls with alternating doorway gaps
      const dist = Math.min(r, c, rows - 1 - r, cols - 1 - c);
      if (dist % 2 === 1 && dist < Math.floor(Math.min(rows, cols) / 2)) {
        if (dist === 1 && r === 1 && c === cols - 2) return false;
        if (dist === 3 && r === rows - 4 && c === 3) return false;
        if (dist === 5 && r === 5 && c === cols - 6) return false;
        return true;
      }
      return false;
    }
    if (shape === 'checker') {
      // Fortified checkerboard pillars
      return r % 3 === 1 && c % 3 === 1;
    }
    return false;
  }

  // Authentic Google Minesweeper vibrant mine color pairs (tile bg + inner circle)
  const GOOGLE_MINE_COLORS = [
    { bg: '#db3236', dot: '#8e1e21' }, // Red
    { bg: '#4885ed', dot: '#2c559c' }, // Blue
    { bg: '#b648f2', dot: '#732b9c' }, // Purple
    { bg: '#ed44b5', dot: '#992974' }, // Pink
    { bg: '#008744', dot: '#005228' }, // Green
    { bg: '#f4c20d', dot: '#a17e05' }, // Yellow
    { bg: '#f4840d', dot: '#9e5305' }, // Orange
    { bg: '#48e6f1', dot: '#2b949c' }  // Cyan
  ];

  const FLOWER_COLORS = ['#ff5252', '#ffca28', '#ff6ec7', '#40c4ff', '#b388ff', '#ff9100'];

  const FLAG_SVG_GOOGLE = `<svg class="cell-flag" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#f23607" d="M6 3h2.2v16h2.3v2H4.2v-2H6V3zm2.2 1.2L20 9.1l-11.8 5V4.2z"/>
  </svg>`;

  const FLAG_SVG_CLASSIC = `<svg class="cell-flag" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="18" width="14" height="3" fill="#000"/>
    <rect x="8" y="16" width="8" height="2" fill="#000"/>
    <rect x="11" y="4" width="2" height="12" fill="#000"/>
    <polygon points="13,4 4,8.5 13,13" fill="#ff0000"/>
  </svg>`;

  const CLASSIC_MINE_SVG = `<svg viewBox="0 0 24 24" width="76%" height="76%" aria-hidden="true">
    <line x1="12" y1="2" x2="12" y2="22" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="2" y1="12" x2="22" y2="12" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="5" y1="5" x2="19" y2="19" stroke="#000" stroke-width="2" stroke-linecap="round"/>
    <line x1="19" y1="5" x2="5" y2="19" stroke="#000" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="6.4" fill="#000"/>
    <circle cx="9.6" cy="9.6" r="1.8" fill="#fff"/>
  </svg>`;

  function makeFlowerSvg(petalColor) {
    return `<svg viewBox="0 0 24 24" width="74%" height="74%" aria-hidden="true">
      <circle cx="12" cy="6.5" r="4" fill="${petalColor}"/>
      <circle cx="17.2" cy="10.2" r="4" fill="${petalColor}"/>
      <circle cx="15.2" cy="16.4" r="4" fill="${petalColor}"/>
      <circle cx="8.8" cy="16.4" r="4" fill="${petalColor}"/>
      <circle cx="6.8" cy="10.2" r="4" fill="${petalColor}"/>
      <circle cx="12" cy="12" r="3.4" fill="#ffe066"/>
    </svg>`;
  }

  class MinesweeperGame {
    constructor() {
      this.screenEl = document.getElementById('screen-minesweeper');
      this.stageEl = document.getElementById('ms-stage');
      this.boardWrapEl = document.getElementById('ms-board-wrap');
      this.boardEl = document.getElementById('ms-board');
      this.fxCanvas = document.getElementById('ms-fx-canvas');
      this.fxCtx = this.fxCanvas.getContext('2d');

      this.diffSelect = document.getElementById('ms-difficulty');
      this.flagsLeftEl = document.getElementById('ms-flags-left');
      this.timerEl = document.getElementById('ms-timer');
      this.ledFlagsEl = document.getElementById('ms-led-flags');
      this.ledTimerEl = document.getElementById('ms-led-timer');
      this.smileyBtn = document.getElementById('ms-smiley-btn');
      this.themeBtn = document.getElementById('btn-ms-theme');
      this.themeLabel = document.getElementById('ms-theme-label');

      this.digModeBtn = document.getElementById('btn-mode-dig');
      this.flagModeBtn = document.getElementById('btn-mode-flag');

      this.modalEl = document.getElementById('ms-modal');
      this.modalBanner = document.getElementById('ms-modal-banner');
      this.modalEmoji = document.getElementById('ms-modal-emoji');
      this.modalTitle = document.getElementById('ms-modal-title');
      this.modalTime = document.getElementById('ms-modal-time');
      this.modalBest = document.getElementById('ms-modal-best');

      this.difficulty = localStorage.getItem('ms_diff') || 'medium';
      this.diffSelect.value = this.difficulty;
      this.theme = localStorage.getItem('ms_theme') || 'google';
      this.mode = 'dig'; // 'dig' | 'flag'
      this.zoomScale = 1;
      this.baseCellSize = 32;

      this.cols = 18;
      this.rows = 14;
      this.mineCount = 40;
      this.grid = [];
      this.cellEls = [];
      this.state = 'ready'; // 'ready' | 'playing' | 'won' | 'lost'
      this.flagsPlaced = 0;
      this.revealedCount = 0;
      this.seconds = 0;
      this.timerHandle = null;
      this.chainTimeouts = [];

      // Particle system
      this.particles = [];
      this.fxAnimating = false;

      // Pointer tracking for long-press flagging & scroll-safe tapping
      this.activePointer = null;

      this._bindUI();
      this.newGame();
      this.applyTheme(this.theme);
    }

    _bindUI() {
      this.diffSelect.addEventListener('change', () => {
        this.difficulty = this.diffSelect.value;
        localStorage.setItem('ms_diff', this.difficulty);
        this.zoomScale = 1;
        this.newGame();
      });

      this.themeBtn.addEventListener('click', () => {
        const order = ['google', 'classic', 'night', 'paper', 'asmr'];
        const next = order[(order.indexOf(this.theme) + 1) % order.length];
        this.applyTheme(next);
      });

      document.getElementById('btn-ms-restart').addEventListener('click', () => this.newGame());
      this.smileyBtn.addEventListener('click', () => this.newGame());

      this.digModeBtn.addEventListener('click', () => this.setMode('dig'));
      this.flagModeBtn.addEventListener('click', () => this.setMode('flag'));

      document.getElementById('btn-zoom-in').addEventListener('click', () => {
        this.zoomScale = Math.min(2.0, +(this.zoomScale + 0.18).toFixed(2));
        this._applyCellSize();
      });
      document.getElementById('btn-zoom-out').addEventListener('click', () => {
        this.zoomScale = Math.max(0.75, +(this.zoomScale - 0.18).toFixed(2));
        this._applyCellSize();
      });
      document.getElementById('btn-zoom-fit').addEventListener('click', () => {
        this.zoomScale = 1;
        this._computeLayout();
      });

      document.getElementById('btn-ms-modal-view').addEventListener('click', () => {
        this.modalEl.classList.add('hidden');
      });
      document.getElementById('btn-ms-modal-again').addEventListener('click', () => {
        this.modalEl.classList.add('hidden');
        this.newGame();
      });

      // Powerup Item Buttons (Radar, X-Ray, Shield, Freeze)
      const bindPwr = (id, fn) => {
        const b = document.getElementById(id);
        if (b) b.addEventListener('click', () => { window.SoundFX.unlock(); fn.call(this); });
      };
      bindPwr('btn-ms-radar', this._useRadar);
      bindPwr('btn-ms-xray', this._useXray);
      bindPwr('btn-ms-shield', this._buyShield);
      bindPwr('btn-ms-freeze', this._useFreeze);
      this.shieldActive = false;
      this.freezeUntil = 0;
      this.freeRadar = 1;

      // Prevent default right-click menu on the board
      this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

      // Delegated pointer events on the board
      this.boardEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', () => this._cancelPointer());

      window.addEventListener('resize', () => {
        if (this.screenEl.classList.contains('active')) {
          this._computeLayout();
        }
      });
    }

    onActivate() {
      this._computeLayout();
    }

    onDeactivate() {
      this._cancelPointer();
    }

    applyTheme(theme) {
      const valid = ['google', 'classic', 'night', 'paper', 'asmr'];
      this.theme = valid.includes(theme) ? theme : 'google';
      localStorage.setItem('ms_theme', this.theme);
      valid.forEach((t) => this.screenEl.classList.remove(`theme-${t}`));
      this.screenEl.classList.add(`theme-${this.theme}`);

      const nextLabels = { google: 'CLASSIC', classic: 'NIGHT', night: 'PAPER', paper: 'ASMR', asmr: 'GOOGLE' };
      this.themeLabel.textContent = nextLabels[this.theme];

      this._rerenderAllCells();
      this._computeLayout();
    }

    setMode(mode) {
      this.mode = mode;
      this.digModeBtn.classList.toggle('active', mode === 'dig');
      this.flagModeBtn.classList.toggle('active', mode === 'flag');
    }

    newGame() {
      this._clearTimers();
      window.SoundFX.stopMusic();
      this.modalEl.classList.add('hidden');
      this.boardWrapEl.classList.remove('shake');
      this.particles = [];
      this._clearFxCanvas();

      const cfg = DIFFICULTIES[this.difficulty] || DIFFICULTIES.medium;
      // Portrait iPhone/iPad: orient grid vertically for much larger tappable tiles!
      const isPortrait = window.innerHeight > window.innerWidth * 1.05;
      this.cols = isPortrait ? cfg.rows : cfg.cols;
      this.rows = isPortrait ? cfg.cols : cfg.rows;
      this.mineCount = cfg.mines;

      this.shape = cfg.shape || null;
      this.playableCount = 0;
      this.state = 'ready';
      this.flagsPlaced = 0;
      this.revealedCount = 0;
      this.seconds = 0;
      this.smileyBtn.textContent = '🙂';

      this.grid = [];
      for (let r = 0; r < this.rows; r++) {
        const row = [];
        for (let c = 0; c < this.cols; c++) {
          const isVoid = isVoidCell(this.shape, r, c, this.rows, this.cols);
          if (!isVoid) this.playableCount++;
          row.push({
            r, c,
            void: isVoid,
            mine: false,
            revealed: false,
            flagged: false,
            adj: 0,
            colorIdx: (r * 7 + c * 13) % GOOGLE_MINE_COLORS.length,
            triggered: false,
            wrongFlag: false,
            winFlower: false
          });
        }
        this.grid.push(row);
      }
      this.mineCount = Math.min(this.mineCount, Math.max(4, this.playableCount - 12));

      this._buildBoardDOM();
      this._updateHUD();
      this._computeLayout();

      // In ASMR mode, blocks smoothly grow back into shape from the center!
      if (this.theme === 'asmr') {
        const cr = this.rows / 2, cc = this.cols / 2;
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const el = this.cellEls[r] && this.cellEls[r][c];
            if (!el) continue;
            const dist = Math.hypot(r - cr, c - cc);
            el.style.animationDelay = `${Math.round(dist * 24)}ms`;
            el.classList.add('asmr-regrow');
          }
        }
        for (let i = 0; i < 6; i++) {
          const tid = setTimeout(() => window.SoundFX.playAsmrRegrow(i), i * 55);
          this.chainTimeouts.push(tid);
        }
      }
    }

    _buildBoardDOM() {
      this.boardEl.innerHTML = '';
      this.boardEl.style.gridTemplateColumns = `repeat(${this.cols}, var(--cell-size))`;
      this.boardEl.style.gridTemplateRows = `repeat(${this.rows}, var(--cell-size))`;
      this.cellEls = [];

      const frag = document.createDocumentFragment();
      for (let r = 0; r < this.rows; r++) {
        const rowEls = [];
        for (let c = 0; c < this.cols; c++) {
          const el = document.createElement('div');
          const isVoid = this.grid[r][c].void;
          el.className = isVoid ? 'ms-cell void-tile' : `ms-cell hidden-tile ${(r + c) % 2 === 0 ? 'even' : 'odd'}`;
          if (isVoid) el.style.visibility = 'hidden';
          el.dataset.r = r;
          el.dataset.c = c;
          el.setAttribute('role', 'gridcell');
          frag.appendChild(el);
          rowEls.push(el);
        }
        this.cellEls.push(rowEls);
      }
      this.boardEl.appendChild(frag);
    }

    _computeLayout() {
      const stageRect = this.stageEl.getBoundingClientRect();
      if (stageRect.width < 10 || stageRect.height < 10) return;

      const pad = this.theme === 'classic' ? 32 : 20;
      const availW = Math.max(200, stageRect.width - pad);
      const availH = Math.max(200, stageRect.height - pad);

      const fitW = Math.floor(availW / this.cols);
      const fitH = Math.floor(availH / this.rows);
      let cell = Math.min(fitW, fitH);

      // Keep tiles big enough for fingers on Hard mode on smaller phones (allows smooth scrolling)
      const minReadable = window.innerWidth < 600 ? 24 : 26;
      const maxReadable = window.innerWidth >= 768 ? 54 : 46;
      this.baseCellSize = Math.max(minReadable, Math.min(maxReadable, cell));
      this._applyCellSize();
    }

    _applyCellSize() {
      const size = Math.round(this.baseCellSize * this.zoomScale);
      this.boardEl.style.setProperty('--cell-size', `${size}px`);
      this._resizeFxCanvas();
    }

    _resizeFxCanvas() {
      const w = this.boardEl.offsetWidth + 80;
      const h = this.boardEl.offsetHeight + 80;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w > 80 && h > 80) {
        this.fxCanvas.width = Math.round(w * dpr);
        this.fxCanvas.height = Math.round(h * dpr);
        this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    _placeMines(safeR, safeC) {
      const candidates = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          // 3x3 guaranteed safe opening around first click (authentic Google Minesweeper!)
          if (this.grid[r][c].void) continue;
          if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
          candidates.push([r, c]);
        }
      }
      // Fisher-Yates shuffle
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      const count = Math.min(this.mineCount, candidates.length);
      for (let i = 0; i < count; i++) {
        const [r, c] = candidates[i];
        this.grid[r][c].mine = true;
        this.grid[r][c].colorIdx = Math.floor(Math.random() * GOOGLE_MINE_COLORS.length);
      }

      // Compute adjacency counts
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c].mine) continue;
          let adj = 0;
          this._forEachNeighbor(r, c, (nr, nc) => {
            if (this.grid[nr][nc].mine) adj++;
          });
          this.grid[r][c].adj = adj;
        }
      }
    }

    _forEachNeighbor(r, c, fn) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
            fn(nr, nc);
          }
        }
      }
    }

    /* ---------------- POINTER / TOUCH / MOUSE INPUT ---------------- */

    _onPointerDown(e) {
      if (this.state === 'won' || this.state === 'lost') return;
      const cellEl = e.target.closest('.ms-cell');
      if (!cellEl) return;

      window.SoundFX.unlock();
      const r = parseInt(cellEl.dataset.r, 10);
      const c = parseInt(cellEl.dataset.c, 10);
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;

      // Right-click on mouse immediately toggles flag
      if (e.pointerType === 'mouse' && e.button === 2) {
        e.preventDefault();
        this._toggleFlag(r, c);
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      if (!cell.revealed && !cell.flagged) {
        cellEl.classList.add('pressing');
        this.smileyBtn.textContent = '😮';
      }

      const pointerInfo = {
        id: e.pointerId,
        r, c, cellEl,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        longFired: false,
        longTimer: null
      };

      // Long-press on touch/pen to quickly plant/remove flag even in Dig mode
      if (e.pointerType !== 'mouse' && !cell.revealed) {
        cellEl.classList.add('long-pressing');
        pointerInfo.longTimer = setTimeout(() => {
          if (!this.activePointer || this.activePointer.id !== e.pointerId || this.activePointer.moved) return;
          this.activePointer.longFired = true;
          cellEl.classList.remove('long-pressing', 'pressing');
          this.smileyBtn.textContent = '🙂';
          this._toggleFlag(r, c);
        }, 280);
      }

      this.activePointer = pointerInfo;
    }

    _onPointerMove(e) {
      const ap = this.activePointer;
      if (!ap || ap.id !== e.pointerId) return;
      const dist = Math.hypot(e.clientX - ap.startX, e.clientY - ap.startY);
      if (dist > 10) {
        ap.moved = true;
        this._clearLongPressVisual(ap);
      }
    }

    _onPointerUp(e) {
      const ap = this.activePointer;
      if (!ap || ap.id !== e.pointerId) return;
      this._clearLongPressVisual(ap);
      this.activePointer = null;

      if (this.state === 'playing' || this.state === 'ready') {
        this.smileyBtn.textContent = '🙂';
      }

      if (ap.moved || ap.longFired) return;

      const { r, c } = ap;
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;

      if (cell.revealed) {
        // Chording works in both Dig and Flag mode
        this._chord(r, c);
      } else if (this.mode === 'flag') {
        this._toggleFlag(r, c);
      } else {
        this._dig(r, c);
      }
    }

    _cancelPointer() {
      if (this.activePointer) {
        this._clearLongPressVisual(this.activePointer);
        this.activePointer = null;
      }
      if (this.state === 'playing' || this.state === 'ready') {
        this.smileyBtn.textContent = '🙂';
      }
    }

    _clearLongPressVisual(ap) {
      if (ap.longTimer) {
        clearTimeout(ap.longTimer);
        ap.longTimer = null;
      }
      if (ap.cellEl) {
        ap.cellEl.classList.remove('pressing', 'long-pressing');
      }
    }

    /* ---------------- GAME ACTIONS ---------------- */

    _startTimer() {
      if (this.timerHandle) return;
      this.timerHandle = setInterval(() => {
        if (this.state !== 'playing') return;
        if (Date.now() < (this.freezeUntil || 0)) return;
        this.seconds = Math.min(999, this.seconds + 1);
        this._updateHUD();
      }, 1000);
    }

    _useRadar() {
      if (this.state === 'won' || this.state === 'lost') return;
      if (this.freeRadar > 0) {
        this.freeRadar--;
      } else if (window.SuiteCurrency && !window.SuiteCurrency.spend(10)) {
        return;
      }
      if (this.state === 'ready') {
        const midR = Math.floor(this.rows / 2), midC = Math.floor(this.cols / 2);
        this._dig(midR, midC);
        return;
      }
      const safe = [];
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.void && !cell.revealed && !cell.flagged && !cell.mine) safe.push([r, c]);
      }
      if (!safe.length) return;
      const [sr, sc] = safe[Math.floor(Math.random() * safe.length)];
      this._dig(sr, sc);
    }

    _useXray() {
      if (this.state !== 'playing') return;
      if (window.SuiteCurrency && !window.SuiteCurrency.spend(15)) return;
      const hidden = [];
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.void && !cell.revealed && !cell.flagged && cell.mine) hidden.push([r, c]);
      }
      if (!hidden.length) return;
      const [mr, mc] = hidden[Math.floor(Math.random() * hidden.length)];
      const el = this.cellEls[mr] && this.cellEls[mr][mc];
      if (el) {
        el.style.outline = '3px solid #F5B700';
        el.style.backgroundColor = '#dc3e36';
        setTimeout(() => { el.style.outline = ''; el.style.backgroundColor = ''; }, 2400);
      }
    }

    _buyShield() {
      if (this.shieldActive || this.state === 'won' || this.state === 'lost') return;
      if (window.SuiteCurrency && !window.SuiteCurrency.spend(20)) return;
      this.shieldActive = true;
      const b = document.getElementById('btn-ms-shield');
      if (b) b.textContent = 'SHLD ON';
    }

    _useFreeze() {
      if (this.state !== 'playing') return;
      if (window.SuiteCurrency && !window.SuiteCurrency.spend(10)) return;
      this.freezeUntil = Date.now() + 10000;
      const b = document.getElementById('btn-ms-freeze');
      if (b) {
        b.textContent = 'FROZEN!';
        setTimeout(() => { b.textContent = '❄ 10¢'; }, 10000);
      }
    }

    _toggleFlag(r, c) {
      if (this.state === 'won' || this.state === 'lost') return;
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;
      if (cell.revealed) return;

      cell.flagged = !cell.flagged;
      this.flagsPlaced += cell.flagged ? 1 : -1;

      if (this.theme === 'asmr') {
        window.SoundFX.playAsmrFlag(cell.flagged);
      } else if (cell.flagged) {
        window.SoundFX.playPlantFlag();
      } else {
        window.SoundFX.playUnplantFlag();
      }

      this._renderCell(r, c);
      this._updateHUD();
    }

    _dig(r, c) {
      if (this.state === 'won' || this.state === 'lost') return;
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;
      if (cell.revealed || cell.flagged) return;

      const isFirstBreak = this.state === 'ready';
      if (isFirstBreak) {
        this._placeMines(r, c);
        this.state = 'playing';
        this._startTimer();
      }

      if (cell.mine) {
        if (this.shieldActive) {
          this.shieldActive = false;
          const b = document.getElementById('btn-ms-shield');
          if (b) b.textContent = '🛡 20¢';
          this._toggleFlag(r, c);
          return;
        }
        this._triggerLoss(r, c);
        return;
      }

      const newlyRevealed = this._floodReveal(r, c);
      if (newlyRevealed.length > 0) {
        if (this.theme === 'asmr') {
          // Radial ASMR popping cascade (especially lush on first break!)
          const sorted = newlyRevealed.slice().sort((a, b) => Math.hypot(a.r - r, a.c - c) - Math.hypot(b.r - r, b.c - c));
          const maxSpan = isFirstBreak ? 620 : 280;
          sorted.forEach((sc, idx) => {
            const el = this.cellEls[sc.r] && this.cellEls[sc.r][sc.c];
            const dist = Math.hypot(sc.r - r, sc.c - c);
            const delay = Math.min(maxSpan, Math.round(dist * (isFirstBreak ? 58 : 34)));
            if (el) {
              el.style.animationDelay = `${delay}ms`;
              el.classList.remove('asmr-regrow');
              el.classList.add('asmr-pop');
            }
            if (idx === 0 || (idx % (sorted.length > 24 ? 3 : 2) === 0 && idx < 18)) {
              const tid = setTimeout(() => window.SoundFX.playAsmrPop(idx), delay);
              this.chainTimeouts.push(tid);
            }
          });
          this._spawnGrassParticles(newlyRevealed.slice(0, 28));
        } else {
          window.SoundFX.playDig(newlyRevealed.length);
          this._spawnGrassParticles(newlyRevealed);
        }
        this._updateGoogleEdgesAround(newlyRevealed);
        this._checkWin();
      }
    }

    _chord(r, c) {
      if (this.state !== 'playing') return;
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;
      if (!cell.revealed || cell.adj === 0) return;

      let adjFlags = 0;
      const hiddenNeighbors = [];
      this._forEachNeighbor(r, c, (nr, nc) => {
        const n = this.grid[nr][nc];
        if (n.flagged) adjFlags++;
        else if (!n.revealed) hiddenNeighbors.push([nr, nc]);
      });

      if (adjFlags !== cell.adj || hiddenNeighbors.length === 0) return;

      // Check if any unflagged neighbor is a mine
      for (const [nr, nc] of hiddenNeighbors) {
        if (this.grid[nr][nc].mine) {
          this._triggerLoss(nr, nc);
          return;
        }
      }

      const allRevealed = [];
      for (const [nr, nc] of hiddenNeighbors) {
        const list = this._floodReveal(nr, nc);
        allRevealed.push(...list);
      }

      if (allRevealed.length > 0) {
        window.SoundFX.playDig(allRevealed.length);
        this._spawnGrassParticles(allRevealed);
        this._updateGoogleEdgesAround(allRevealed);
        this._checkWin();
      }
    }

    _floodReveal(startR, startC) {
      const queue = [[startR, startC]];
      const revealed = [];

      while (queue.length > 0) {
        const [r, c] = queue.shift();
        const cell = this.grid[r][c];
      if (!cell || cell.void) return;
        if (cell.revealed || cell.flagged || cell.mine || cell.void) continue;

        cell.revealed = true;
        this.revealedCount++;
        revealed.push(cell);
        this._renderCell(r, c);

        if (cell.adj === 0) {
          this._forEachNeighbor(r, c, (nr, nc) => {
            const n = this.grid[nr][nc];
            if (!n.revealed && !n.flagged && !n.mine && !n.void) {
              queue.push([nr, nc]);
            }
          });
        }
      }

      return revealed;
    }

    _checkWin() {
      const safeTotal = (this.playableCount || (this.rows * this.cols)) - this.mineCount;
      if (this.revealedCount < safeTotal) return;

      this.state = 'won';
      this._clearTimers();
      this.smileyBtn.textContent = '😎';

      // Save best time
      const bestKey = `ms_best_${this.difficulty}`;
      const prevBest = parseInt(localStorage.getItem(bestKey), 10);
      const bestTime = Number.isFinite(prevBest) ? Math.min(prevBest, this.seconds) : this.seconds;
      localStorage.setItem(bestKey, String(bestTime));
      if (window.SuiteCurrency && window.SuiteCurrency.add) {
        const reward = { easy: 15, medium: 25, hard: 40, expert: 55, rush: 35 }[this.difficulty] || 30;
        window.SuiteCurrency.add(reward);
      }
      if (window.updateMenuStats) window.updateMenuStats();

      window.SoundFX.playWinMusic();

      // Celebrate! Turn mines into blooming flowers (Google) or neat flags (Classic)
      const mines = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c].mine) mines.push(this.grid[r][c]);
        }
      }

      mines.forEach((cell, idx) => {
        const tid = setTimeout(() => {
          cell.winFlower = true;
          if (this.theme === 'classic') {
            cell.flagged = true;
          }
          this._renderCell(cell.r, cell.c);
          if (this.theme === 'google' && idx < 35) {
            this._spawnConfettiBurst(cell.r, cell.c, FLOWER_COLORS[idx % FLOWER_COLORS.length], 6);
          }
        }, Math.min(idx * 25, 900));
        this.chainTimeouts.push(tid);
      });

      this.flagsPlaced = this.mineCount;
      this._updateHUD();

      const modalTid = setTimeout(() => {
        this._showResultModal(true, bestTime);
      }, 1150);
      this.chainTimeouts.push(modalTid);
    }

    _triggerLoss(hitR, hitC) {
      this.state = 'lost';
      this._clearTimers();
      this.smileyBtn.textContent = '😵';
      this.boardWrapEl.classList.add('shake');

      const hitCell = this.grid[hitR][hitC];
      hitCell.triggered = true;
      hitCell.revealed = true;
      this._renderCell(hitR, hitC);
      window.SoundFX.playMine(0);

      if (this.theme === 'google') {
        const pal = GOOGLE_MINE_COLORS[hitCell.colorIdx];
        this._spawnConfettiBurst(hitR, hitC, pal.bg, 18, pal.dot);
      }

      // Mark wrong flags immediately
      const otherMines = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const cell = this.grid[r][c];
      if (!cell || cell.void) return;
          if (cell.flagged && !cell.mine) {
            cell.wrongFlag = true;
            this._renderCell(r, c);
          } else if (cell.mine && !(r === hitR && c === hitC) && !cell.flagged) {
            const dist = Math.hypot(r - hitR, c - hitC);
            otherMines.push({ cell, dist });
          }
        }
      }

      // Sort remaining mines outward from impact for iconic Google chain explosion
      otherMines.sort((a, b) => a.dist - b.dist);
      const stepDelay = otherMines.length > 25 ? Math.max(24, Math.floor(1900 / otherMines.length)) : 85;

      otherMines.forEach((item, idx) => {
        const tid = setTimeout(() => {
          const { cell } = item;
          cell.revealed = true;
          this._renderCell(cell.r, cell.c);
          if (this.theme === 'google') {
            const pal = GOOGLE_MINE_COLORS[cell.colorIdx];
            this._spawnConfettiBurst(cell.r, cell.c, pal.bg, 12, pal.dot);
          }
          if (idx < 14 || idx % 3 === 0) {
            window.SoundFX.playMine(idx + 1);
          }
        }, 120 + idx * stepDelay);
        this.chainTimeouts.push(tid);
      });

      const totalDelay = 260 + otherMines.length * stepDelay;
      const musicTid = setTimeout(() => {
        window.SoundFX.playLoseMusic();
      }, Math.min(totalDelay, 1600));
      this.chainTimeouts.push(musicTid);

      const modalTid = setTimeout(() => {
        const bestKey = `ms_best_${this.difficulty}`;
        const prevBest = parseInt(localStorage.getItem(bestKey), 10);
        this._showResultModal(false, Number.isFinite(prevBest) ? prevBest : null);
      }, Math.min(totalDelay + 550, 2600));
      this.chainTimeouts.push(modalTid);
    }

    _showResultModal(won, bestTime) {
      this.modalBanner.classList.toggle('lost', !won);
      this.modalEmoji.textContent = won ? '🏆' : '💥';
      this.modalTitle.textContent = won ? 'You Win!' : 'Game Over';
      this.modalTime.textContent = `${this.seconds}s`;
      this.modalBest.textContent = bestTime !== null ? `${bestTime}s` : '--';
      this.modalEl.classList.remove('hidden');
    }

    /* ---------------- CELL RENDERING ---------------- */

    _renderCell(r, c) {
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;
      const el = this.cellEls[r][c];
      const parity = (r + c) % 2 === 0 ? 'even' : 'odd';

      // Reset inline styles
      el.style.backgroundColor = '';
      el.innerHTML = '';

      if (cell.winFlower && this.theme === 'google') {
        el.className = `ms-cell hidden-tile ${parity} win-flower`;
        el.innerHTML = makeFlowerSvg(FLOWER_COLORS[cell.colorIdx % FLOWER_COLORS.length]);
        return;
      }

      if (!cell.revealed) {
        el.className = `ms-cell hidden-tile ${parity}`;
        if (cell.flagged) {
          el.innerHTML = this.theme === 'google' ? FLAG_SVG_GOOGLE : FLAG_SVG_CLASSIC;
          if (cell.wrongFlag) {
            el.classList.add('wrong-flag');
          }
        }
        return;
      }

      // Revealed mine
      if (cell.mine) {
        el.className = `ms-cell revealed mine-revealed ${parity}`;
        if (this.theme === 'google') {
          const pal = GOOGLE_MINE_COLORS[cell.colorIdx];
          el.style.backgroundColor = pal.bg;
          const dot = document.createElement('div');
          dot.className = 'google-mine-circle';
          dot.style.backgroundColor = pal.dot;
          el.appendChild(dot);
        } else {
          if (cell.triggered) el.classList.add('mine-triggered');
          el.innerHTML = CLASSIC_MINE_SVG;
        }
        return;
      }

      // Revealed safe cell
      el.className = `ms-cell revealed ${parity}`;
      if (cell.adj > 0) {
        el.classList.add(`n${cell.adj}`);
        el.textContent = String(cell.adj);
      }

      this._applyGoogleEdgeClasses(r, c);
    }

    _applyGoogleEdgeClasses(r, c) {
      const cell = this.grid[r][c];
      if (!cell || cell.void) return;
      const el = this.cellEls[r][c];
      if (!cell.revealed || cell.mine) {
        el.classList.remove('edge-top', 'edge-bottom', 'edge-left', 'edge-right');
        return;
      }
      const isHidden = (rr, cc) => {
        if (rr < 0 || rr >= this.rows || cc < 0 || cc >= this.cols) return false;
        return !this.grid[rr][cc].revealed;
      };
      el.classList.toggle('edge-top', isHidden(r - 1, c));
      el.classList.toggle('edge-bottom', isHidden(r + 1, c));
      el.classList.toggle('edge-left', isHidden(r, c - 1));
      el.classList.toggle('edge-right', isHidden(r, c + 1));
    }

    _updateGoogleEdgesAround(cells) {
      const visited = new Set();
      cells.forEach((cell) => {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cell.r + dr;
            const nc = cell.c + dc;
            if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
              const key = `${nr},${nc}`;
              if (!visited.has(key)) {
                visited.add(key);
                this._applyGoogleEdgeClasses(nr, nc);
              }
            }
          }
        }
      });
    }

    _rerenderAllCells() {
      if (!this.grid || !this.grid.length || !this.cellEls || !this.cellEls.length) return;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          this._renderCell(r, c);
        }
      }
    }

    _updateHUD() {
      const remaining = this.mineCount - this.flagsPlaced;
      this.flagsLeftEl.textContent = String(remaining);
      this.timerEl.textContent = String(this.seconds).padStart(3, '0');

      const clampedRem = Math.max(-99, Math.min(999, remaining));
      const remStr = clampedRem < 0
        ? '-' + String(Math.abs(clampedRem)).padStart(2, '0')
        : String(clampedRem).padStart(3, '0');
      this.ledFlagsEl.textContent = remStr;
      this.ledTimerEl.textContent = String(Math.min(999, this.seconds)).padStart(3, '0');
    }

    /* ---------------- PARTICLE FX (GRASS CHUNKS & GOOGLE MINE CONFETTI) ---------------- */

    _cellCenterInFx(r, c) {
      const size = parseFloat(getComputedStyle(this.boardEl).getPropertyValue('--cell-size')) || this.baseCellSize;
      return {
        x: 40 + (c + 0.5) * size,
        y: 40 + (r + 0.5) * size,
        size
      };
    }

    _spawnGrassParticles(revealedCells) {
      if (this.theme !== 'google') return;
      const sample = revealedCells.length > 26
        ? revealedCells.filter((_, i) => i % Math.ceil(revealedCells.length / 24) === 0)
        : revealedCells;

      sample.forEach((cell) => {
        const { x, y, size } = this._cellCenterInFx(cell.r, cell.c);
        const color = (cell.r + cell.c) % 2 === 0 ? '#aad751' : '#a2d149';
        for (let i = 0; i < 2; i++) {
          this.particles.push({
            x: x + (Math.random() - 0.5) * size * 0.5,
            y: y + (Math.random() - 0.5) * size * 0.5,
            vx: (Math.random() - 0.5) * 4.2,
            vy: -Math.random() * 4.5 - 1.5,
            g: 0.28,
            w: size * (0.28 + Math.random() * 0.25),
            h: size * (0.28 + Math.random() * 0.25),
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 0.25,
            color,
            life: 1,
            decay: 0.032 + Math.random() * 0.015
          });
        }
      });
      this._startFxLoop();
    }

    _spawnConfettiBurst(r, c, primaryColor, count = 14, secondaryColor = null) {
      const { x, y, size } = this._cellCenterInFx(r, c);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 2.0 + Math.random() * 4.8;
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.0,
          g: 0.22,
          w: size * (0.22 + Math.random() * 0.22),
          h: size * (0.16 + Math.random() * 0.16),
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.35,
          color: (secondaryColor && i % 3 === 0) ? secondaryColor : primaryColor,
          life: 1,
          decay: 0.022 + Math.random() * 0.016
        });
      }
      this._startFxLoop();
    }

    _startFxLoop() {
      if (this.fxAnimating) return;
      this.fxAnimating = true;
      const tick = () => {
        this._clearFxCanvas();
        const ctx = this.fxCtx;
        for (let i = this.particles.length - 1; i >= 0; i--) {
          const p = this.particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.g;
          p.rot += p.vrot;
          p.life -= p.decay;
          if (p.life <= 0) {
            this.particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        if (this.particles.length > 0) {
          requestAnimationFrame(tick);
        } else {
          this.fxAnimating = false;
        }
      };
      requestAnimationFrame(tick);
    }

    _clearFxCanvas() {
      this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
    }

    _clearTimers() {
      if (this.timerHandle) {
        clearInterval(this.timerHandle);
        this.timerHandle = null;
      }
      this.chainTimeouts.forEach((id) => clearTimeout(id));
      this.chainTimeouts = [];
    }
  }

  window.MinesweeperGame = MinesweeperGame;
})();
