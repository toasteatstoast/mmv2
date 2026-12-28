/* ==========================================================================
   Connect 4 — 7x6 Grid, Gravity Drop, Win Beam, Tally & Instant Rematch
   ========================================================================== */
(function () {
  const ROWS = 6, COLS = 7;

  window.Connect4Game = {
    id: 'connect4',
    title: 'CONNECT 4',
    needsMosaic: false,

    mount(container, ctx) {
      this.ctx = ctx;
      this.net = ctx.net;
      this.audio = ctx.audio;
      this.tally = { 1: 0, 2: 0 };
      this.hoverCol = -1;

      container.innerHTML = '';
      this.stage = document.createElement('div');
      this.stage.className = 'mp-board-stage';

      this.preview = document.createElement('div');
      this.preview.style.cssText = 'display:grid;grid-template-columns:repeat(7,1fr);gap:5px;width:min(94vw,66vh,460px);padding:0 8px;';
      this.preview.innerHTML = Array.from({ length: COLS }, (_, c) =>
        `<div data-c="${c}" style="height:18px;border-radius:50%;margin:0 auto;width:18px;opacity:0;transition:opacity 0.1s"></div>`
      ).join('');
      this.stage.appendChild(this.preview);

      this.boardEl = document.createElement('div');
      this.boardEl.className = 'c4-board';
      this.stage.appendChild(this.boardEl);

      this.rematchBtn = document.createElement('button');
      this.rematchBtn.className = 'hw-btn primary';
      this.rematchBtn.textContent = 'REMATCH';
      this.rematchBtn.onclick = () => this.reset(false);
      this.stage.appendChild(this.rematchBtn);

      container.appendChild(this.stage);

      this.boardEl.addEventListener('pointermove', (e) => {
        const cell = e.target.closest('.c4-cell');
        if (!cell) return;
        this.hoverCol = +cell.dataset.c;
        this._renderPreview();
      });
      this.boardEl.addEventListener('click', (e) => {
        if (this.audio) this.audio.unlock();
        const cell = e.target.closest('.c4-cell');
        if (!cell) return;
        this._drop(+cell.dataset.c, false);
      });

      this.reset(true);
    },

    _renderPreview() {
      const dots = this.preview.children;
      for (let c = 0; c < COLS; c++) {
        dots[c].style.opacity = (!this.winner && c === this.hoverCol) ? '0.9' : '0';
        dots[c].style.background = this.turn === 1 ? '#ef4444' : '#eab308';
      }
    },

    _findWin(p) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] !== p) continue;
          for (const [dr, dc] of dirs) {
            const line = [[r, c]];
            for (let k = 1; k < 4; k++) {
              const nr = r + dr * k, nc = c + dc * k;
              if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || this.grid[nr][nc] !== p) break;
              line.push([nr, nc]);
            }
            if (line.length === 4) return line;
          }
        }
      }
      return null;
    },

    _drop(col, fromNet) {
      if (this.winner || this.draw) return;
      let targetR = -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (this.grid[r][col] === 0) { targetR = r; break; }
      }
      if (targetR === -1) return;
      this.grid[targetR][col] = this.turn;
      if (this.audio) this.audio.bounce();

      const w = this._findWin(this.turn);
      if (w) {
        this.winner = this.turn;
        this.winLine = w;
        this.tally[this.turn]++;
        if (this.audio) this.audio.win();
      } else if (this.grid[0].every((v) => v !== 0)) {
        this.draw = true;
      } else {
        this.turn = this.turn === 1 ? 2 : 1;
      }

      if (!fromNet) {
        const msg = { kind: 'c4_drop', col };
        if (this.net.role === 'host') this.net.broadcast(msg);
        else if (this.net.role === 'guest') this.net.sendToHost(msg);
      }
      this.render();
    },

    onMessage(msg) {
      if (!msg) return;
      if (msg.kind === 'c4_drop') this._drop(msg.col, true);
      else if (msg.kind === 'c4_reset') this.reset(true);
    },

    reset(fromNet = false) {
      this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      this.turn = 1;
      this.winner = 0;
      this.winLine = [];
      this.draw = false;
      if (!fromNet) {
        if (this.net.role === 'host') this.net.broadcast({ kind: 'c4_reset' });
        else if (this.net.role === 'guest') this.net.sendToHost({ kind: 'c4_reset' });
      }
      this.render();
    },

    render() {
      const isWin = (r, c) => this.winLine.some(([wr, wc]) => wr === r && wc === c);
      let html = '';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const v = this.grid[r][c];
          html += `<div class="c4-cell ${v === 1 ? 'p1' : v === 2 ? 'p2' : ''} ${isWin(r, c) ? 'win' : ''}" data-c="${c}"></div>`;
        }
      }
      this.boardEl.innerHTML = html;
      this._renderPreview();
      if (this.winner) this.ctx.setStatus(`P${this.winner} (${this.winner === 1 ? 'RED' : 'YELLOW'}) WINS!`);
      else if (this.draw) this.ctx.setStatus('DRAW!');
      else this.ctx.setStatus(`P${this.turn} (${this.turn === 1 ? 'RED' : 'YELLOW'}) TURN`);
      this.ctx.setScore(`RED ${this.tally[1]} - ${this.tally[2]} YEL`);
    },

    unmount() {}
  };
})();
