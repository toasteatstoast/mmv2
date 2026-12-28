/* ==========================================================================
   Chess 2D — Shared ChessEngine, Tap + Drag-and-Drop, Clocks, Promotion, Undo
   ========================================================================== */
(function () {
  const GLYPHS = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  };
  const CLOCKS = { off: 0, bullet: 60, blitz: 180, rapid: 600 };

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  window.Chess2DGame = {
    id: 'chess2d',
    title: 'CHESS 2D',
    needsMosaic: false,

    mount(container, ctx) {
      this.ctx = ctx;
      this.net = ctx.net;
      this.audio = ctx.audio;
      this.engine = new window.ChessEngine();
      this.selected = null;
      this.legal = [];
      this.flipped = false;
      this.preset = 'blitz';
      this.clocks = { w: CLOCKS.blitz, b: CLOCKS.blitz };
      this.pendingPromo = null;

      container.innerHTML = '';
      this.stage = document.createElement('div');
      this.stage.className = 'mp-board-stage';

      // Top bar: clocks + preset + undo + flip
      this.topBar = document.createElement('div');
      this.topBar.className = 'mp-panel-row';
      this.topBar.style.maxWidth = '460px';
      this.topBar.style.width = '100%';
      this.topBar.innerHTML = `
        <div class="mp-clocks">
          <div class="mp-clock" id="c2d-cw">W 3:00</div>
          <div class="mp-clock" id="c2d-cb">B 3:00</div>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <select id="c2d-preset" class="hw-select" style="height:30px;font-size:11px">
            <option value="off">NO CLOCK</option>
            <option value="bullet">BULLET 1m</option>
            <option value="blitz" selected>BLITZ 3m</option>
            <option value="rapid">RAPID 10m</option>
          </select>
          <button class="hw-btn" id="c2d-undo" style="height:30px;font-size:11px">UNDO</button>
          <button class="hw-btn" id="c2d-flip" style="height:30px;font-size:11px">FLIP</button>
        </div>
      `;
      this.stage.appendChild(this.topBar);

      this.capTop = document.createElement('div');
      this.capTop.style.cssText = 'font-size:16px;min-height:20px;max-width:460px;width:100%;color:var(--muted);';
      this.stage.appendChild(this.capTop);

      this.boardEl = document.createElement('div');
      this.boardEl.className = 'chess-board-2d';
      this.stage.appendChild(this.boardEl);

      this.promoBar = document.createElement('div');
      this.promoBar.style.cssText = 'display:none;gap:8px;padding:6px 10px;background:var(--deck);border:2px solid var(--accent);border-radius:4px;';
      this.stage.appendChild(this.promoBar);

      this.moveListEl = document.createElement('div');
      this.moveListEl.className = 'mp-movelist';
      this.stage.appendChild(this.moveListEl);

      container.appendChild(this.stage);

      this.topBar.querySelector('#c2d-preset').onchange = (e) => {
        this.preset = e.target.value;
        this.reset();
      };
      this.topBar.querySelector('#c2d-undo').onclick = () => {
        if (this.engine.undo()) {
          this.selected = null; this.legal = [];
          this.net.broadcast({ kind: 'chess_undo' });
          if (this.net.role === 'guest') this.net.sendToHost({ kind: 'chess_undo' });
          this.render();
        }
      };
      this.topBar.querySelector('#c2d-flip').onclick = () => {
        this.flipped = !this.flipped;
        this.render();
      };

      // Drag support
      this.dragFrom = null;
      this.boardEl.addEventListener('pointerdown', (e) => {
        if (this.audio) this.audio.unlock();
        const sq = e.target.closest('.chess-sq');
        if (!sq) return;
        const r = +sq.dataset.r, c = +sq.dataset.c;
        this.dragFrom = { r, c };
      });
      this.boardEl.addEventListener('pointerup', (e) => {
        const sq = e.target.closest('.chess-sq');
        if (!sq) { this.dragFrom = null; return; }
        const r = +sq.dataset.r, c = +sq.dataset.c;
        if (this.dragFrom && (this.dragFrom.r !== r || this.dragFrom.c !== c)) {
          this._tryMove(this.dragFrom.r, this.dragFrom.c, r, c);
        } else {
          this._handleTap(r, c);
        }
        this.dragFrom = null;
      });

      this.clockInt = setInterval(() => {
        if (this.preset === 'off' || this.engine.history.length === 0 || this.engine.getStatus().over) return;
        const t = this.engine.turn;
        this.clocks[t] = Math.max(0, this.clocks[t] - 0.25);
        this._updateClockUI();
        if (this.clocks[t] <= 0) {
          this.ctx.setStatus(`${t === 'w' ? 'BLACK' : 'WHITE'} WINS ON TIME`);
        }
      }, 250);

      this.render();
    },

    _handleTap(r, c) {
      if (this.pendingPromo) return;
      if (this.selected) {
        const hit = this.legal.find((m) => m.toR === r && m.toC === c);
        if (hit) {
          this._tryMove(this.selected.r, this.selected.c, r, c);
          return;
        }
      }
      const p = this.engine.board[r][c];
      if (p && p.color === this.engine.turn) {
        this.selected = { r, c };
        this.legal = this.engine.legalMovesFrom(r, c);
      } else {
        this.selected = null;
        this.legal = [];
      }
      this.render();
    },

    _tryMove(fr, fc, tr, tc, promo = null, fromNet = false) {
      const m = this.engine.legalMovesFrom(fr, fc).find((x) => x.toR === tr && x.toC === tc);
      if (!m) return;
      if (m.promo && !promo) {
        this.pendingPromo = { fr, fc, tr, tc };
        this._showPromo(m.piece.color);
        return;
      }
      const res = this.engine.makeMove(fr, fc, tr, tc, promo || 'q');
      if (!res) return;
      this.selected = null;
      this.legal = [];
      if (this.audio) {
        if (res.status.checkmate) this.audio.win();
        else if (res.capture) this.audio.capture();
        else this.audio.click();
      }
      if (!fromNet) {
        const payload = { kind: 'chess_move', fr, fc, tr, tc, promo: res.promoApplied || 'q' };
        if (this.net.role === 'host') this.net.broadcast(payload);
        else if (this.net.role === 'guest') this.net.sendToHost(payload);
      }
      this.render();
    },

    _showPromo(color) {
      this.promoBar.style.display = 'flex';
      this.promoBar.innerHTML = `<span style="font-size:11px;font-weight:800;align-self:center;color:var(--accent)">PROMOTE:</span>` +
        ['q', 'r', 'b', 'n'].map((t) => `<button class="hw-btn" data-p="${t}" style="font-size:22px;padding:2px 10px">${GLYPHS[color][t]}</button>`).join('');
      this.promoBar.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const pp = this.pendingPromo;
          this.pendingPromo = null;
          this.promoBar.style.display = 'none';
          this._tryMove(pp.fr, pp.fc, pp.tr, pp.tc, b.dataset.p);
        };
      });
    },

    onMessage(msg) {
      if (!msg) return;
      if (msg.kind === 'chess_move') this._tryMove(msg.fr, msg.fc, msg.tr, msg.tc, msg.promo, true);
      else if (msg.kind === 'chess_undo') { this.engine.undo(); this.selected = null; this.legal = []; this.render(); }
      else if (msg.kind === 'chess_reset') this.reset(true);
    },

    _updateClockUI() {
      const cw = this.topBar.querySelector('#c2d-cw');
      const cb = this.topBar.querySelector('#c2d-cb');
      if (!cw || !cb) return;
      cw.textContent = this.preset === 'off' ? 'W --:--' : `W ${fmt(this.clocks.w)}`;
      cb.textContent = this.preset === 'off' ? 'B --:--' : `B ${fmt(this.clocks.b)}`;
      cw.classList.toggle('active', this.engine.turn === 'w');
      cb.classList.toggle('active', this.engine.turn === 'b');
    },

    reset(fromNet = false) {
      this.engine.load();
      this.selected = null;
      this.legal = [];
      this.pendingPromo = null;
      this.promoBar.style.display = 'none';
      const base = CLOCKS[this.preset] || 0;
      this.clocks = { w: base, b: base };
      if (!fromNet) {
        if (this.net.role === 'host') this.net.broadcast({ kind: 'chess_reset' });
        else if (this.net.role === 'guest') this.net.sendToHost({ kind: 'chess_reset' });
      }
      this.render();
    },

    render() {
      const st = this.engine.getStatus();
      const last = this.engine.getLastMove();
      const kingPos = st.inCheck ? this.engine.findKing(st.turn) : null;
      let html = '';
      for (let vr = 0; vr < 8; vr++) {
        for (let vc = 0; vc < 8; vc++) {
          const r = this.flipped ? 7 - vr : vr;
          const c = this.flipped ? 7 - vc : vc;
          const light = (r + c) % 2 === 0;
          const isSel = this.selected && this.selected.r === r && this.selected.c === c;
          const isLast = last && ((last.fromR === r && last.fromC === c) || (last.toR === r && last.toC === c));
          const isLegal = this.legal.some((m) => m.toR === r && m.toC === c);
          const isCheck = kingPos && kingPos.r === r && kingPos.c === c;
          const p = this.engine.board[r][c];
          html += `<div class="chess-sq ${light ? 'light' : 'dark'} ${isSel ? 'sel' : ''} ${isLast ? 'last' : ''} ${isLegal ? 'legal' : ''} ${isCheck ? 'check' : ''}" data-r="${r}" data-c="${c}">` +
            (p ? `<span class="chess-piece-${p.color}">${GLYPHS[p.color][p.type]}</span>` : '') + `</div>`;
        }
      }
      this.boardEl.innerHTML = html;

      const capW = this.engine.captured.w.map((t) => GLYPHS.b[t]).join('');
      const capB = this.engine.captured.b.map((t) => GLYPHS.w[t]).join('');
      this.capTop.textContent = `W took: ${capW || '—'}   |   B took: ${capB || '—'}`;

      const moves = this.engine.history.map((h, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : '') + h.move.san).join(' ');
      this.moveListEl.textContent = moves || 'Tap or drag a piece to start.';

      this._updateClockUI();
      if (st.checkmate) this.ctx.setStatus(`CHECKMATE · ${st.winner === 'w' ? 'WHITE' : 'BLACK'} WINS`);
      else if (st.stalemate) this.ctx.setStatus('STALEMATE');
      else if (st.threefold) this.ctx.setStatus('DRAW · 3-FOLD');
      else if (st.fiftyMove) this.ctx.setStatus('DRAW · 50-MOVE');
      else this.ctx.setStatus(`${st.turn === 'w' ? 'WHITE' : 'BLACK'} TO MOVE${st.inCheck ? ' · CHECK!' : ''}`);
      this.ctx.setScore(`MOVE ${this.engine.fullmove}`);
    },

    unmount() {
      clearInterval(this.clockInt);
    }
  };
})();
