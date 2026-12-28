/* ==========================================================================
   ChessEngine — Complete Legal FIDE Chess Rules Module
   - Shared identically by BOTH Chess 2D and Chess 3D!
   - Castling (O-O, O-O-O), En Passant, Pawn Promotion, Check, Checkmate,
     Stalemate, Threefold Repetition, 50-Move Rule, Move History & Undo
   ========================================================================== */
(function () {
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  class ChessEngine {
    constructor(fen = START_FEN) {
      this.load(fen);
    }

    load(fen = START_FEN) {
      const parts = fen.trim().split(/\s+/);
      this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') c += parseInt(ch, 10);
          else {
            const color = ch === ch.toUpperCase() ? 'w' : 'b';
            this.board[r][c] = { type: ch.toLowerCase(), color };
            c++;
          }
        }
      }
      this.turn = parts[1] || 'w';
      this.castling = {
        wK: (parts[2] || '').includes('K'),
        wQ: (parts[2] || '').includes('Q'),
        bK: (parts[2] || '').includes('k'),
        bQ: (parts[2] || '').includes('q')
      };
      this.ep = (parts[3] && parts[3] !== '-') ? this._sqToRC(parts[3]) : null;
      this.halfmove = parseInt(parts[4] || '0', 10) || 0;
      this.fullmove = parseInt(parts[5] || '1', 10) || 1;
      this.history = [];
      this.captured = { w: [], b: [] };
      this.posCounts = new Map();
      this._recordPos();
    }

    _sqToRC(sq) { return { r: 8 - parseInt(sq[1], 10), c: sq.charCodeAt(0) - 97 }; }
    _rcToSq(r, c) { return String.fromCharCode(97 + c) + (8 - r); }
    inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

    _posKey() {
      let s = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          s += p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.';
        }
      }
      const cst = (this.castling.wK ? 'K' : '') + (this.castling.wQ ? 'Q' : '') + (this.castling.bK ? 'k' : '') + (this.castling.bQ ? 'q' : '');
      return `${s} ${this.turn} ${cst} ${this.ep ? this._rcToSq(this.ep.r, this.ep.c) : '-'}`;
    }

    _recordPos() {
      const k = this._posKey();
      this.posCounts.set(k, (this.posCounts.get(k) || 0) + 1);
    }

    _cloneBoard(b = this.board) {
      return b.map((row) => row.map((p) => (p ? { ...p } : null)));
    }

    findKing(color, b = this.board) {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.color === color && p.type === 'k') return { r, c };
      }
      return null;
    }

    isAttacked(r, c, byColor, b = this.board) {
      // Pawn
      const pDir = byColor === 'w' ? 1 : -1;
      for (const dc of [-1, 1]) {
        const pr = r + pDir, pc = c + dc;
        if (this.inBounds(pr, pc) && b[pr][pc] && b[pr][pc].color === byColor && b[pr][pc].type === 'p') return true;
      }
      // Knight
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const nr = r + dr, nc = c + dc;
        if (this.inBounds(nr, nc) && b[nr][nc] && b[nr][nc].color === byColor && b[nr][nc].type === 'n') return true;
      }
      // King
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (this.inBounds(nr, nc) && b[nr][nc] && b[nr][nc].color === byColor && b[nr][nc].type === 'k') return true;
      }
      // Orthogonal sliders
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        let nr = r + dr, nc = c + dc;
        while (this.inBounds(nr, nc)) {
          const p = b[nr][nc];
          if (p) { if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true; break; }
          nr += dr; nc += dc;
        }
      }
      // Diagonal sliders
      for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
        let nr = r + dr, nc = c + dc;
        while (this.inBounds(nr, nc)) {
          const p = b[nr][nc];
          if (p) { if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true; break; }
          nr += dr; nc += dc;
        }
      }
      return false;
    }

    inCheck(color = this.turn, b = this.board) {
      const k = this.findKing(color, b);
      return k ? this.isAttacked(k.r, k.c, color === 'w' ? 'b' : 'w', b) : false;
    }

    _pseudoMovesFrom(r, c) {
      const p = this.board[r][c];
      if (!p) return [];
      const moves = [];
      const enemy = p.color === 'w' ? 'b' : 'w';
      const push = (tr, tc, extra = {}) => moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece: p, ...extra });

      if (p.type === 'p') {
        const dir = p.color === 'w' ? -1 : 1;
        const startR = p.color === 'w' ? 6 : 1;
        const promoR = p.color === 'w' ? 0 : 7;
        if (this.inBounds(r + dir, c) && !this.board[r + dir][c]) {
          push(r + dir, c, { promo: r + dir === promoR });
          if (r === startR && !this.board[r + dir * 2][c]) push(r + dir * 2, c, { doublePawn: true });
        }
        for (const dc of [-1, 1]) {
          const nr = r + dir, nc = c + dc;
          if (!this.inBounds(nr, nc)) continue;
          const t = this.board[nr][nc];
          if (t && t.color === enemy) push(nr, nc, { capture: t, promo: nr === promoR });
          else if (this.ep && this.ep.r === nr && this.ep.c === nc) {
            push(nr, nc, { enPassant: true, capture: this.board[r][nc] });
          }
        }
      } else if (p.type === 'n') {
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          const nr = r + dr, nc = c + dc;
          if (!this.inBounds(nr, nc)) continue;
          const t = this.board[nr][nc];
          if (!t || t.color === enemy) push(nr, nc, { capture: t || undefined });
        }
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = r + dr, nc = c + dc;
          if (!this.inBounds(nr, nc)) continue;
          const t = this.board[nr][nc];
          if (!t || t.color === enemy) push(nr, nc, { capture: t || undefined });
        }
        // Castling
        if (!this.inCheck(p.color)) {
          const row = p.color === 'w' ? 7 : 0;
          if (r === row && c === 4) {
            if ((p.color === 'w' ? this.castling.wK : this.castling.bK) &&
                !this.board[row][5] && !this.board[row][6] &&
                !this.isAttacked(row, 5, enemy) && !this.isAttacked(row, 6, enemy)) {
              push(row, 6, { castle: 'K' });
            }
            if ((p.color === 'w' ? this.castling.wQ : this.castling.bQ) &&
                !this.board[row][1] && !this.board[row][2] && !this.board[row][3] &&
                !this.isAttacked(row, 2, enemy) && !this.isAttacked(row, 3, enemy)) {
              push(row, 2, { castle: 'Q' });
            }
          }
        }
      } else {
        const dirs = [];
        if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (this.inBounds(nr, nc)) {
            const t = this.board[nr][nc];
            if (!t) push(nr, nc);
            else { if (t.color === enemy) push(nr, nc, { capture: t }); break; }
            nr += dr; nc += dc;
          }
        }
      }
      return moves;
    }

    legalMovesFrom(r, c) {
      const p = this.board[r][c];
      if (!p || p.color !== this.turn) return [];
      return this._pseudoMovesFrom(r, c).filter((m) => {
        const b = this._cloneBoard();
        b[m.toR][m.toC] = b[m.fromR][m.fromC];
        b[m.fromR][m.fromC] = null;
        if (m.enPassant) b[m.fromR][m.toC] = null;
        if (m.castle === 'K') { b[m.fromR][5] = b[m.fromR][7]; b[m.fromR][7] = null; }
        if (m.castle === 'Q') { b[m.fromR][3] = b[m.fromR][0]; b[m.fromR][0] = null; }
        return !this.inCheck(p.color, b);
      });
    }

    allLegalMoves() {
      const out = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.color === this.turn) out.push(...this.legalMovesFrom(r, c));
      }
      return out;
    }

    makeMove(fromR, fromC, toR, toC, promoType = 'q') {
      const legal = this.legalMovesFrom(fromR, fromC);
      const m = legal.find((x) => x.toR === toR && x.toC === toC);
      if (!m) return null;

      const snapshot = {
        board: this._cloneBoard(),
        turn: this.turn,
        castling: { ...this.castling },
        ep: this.ep ? { ...this.ep } : null,
        halfmove: this.halfmove,
        fullmove: this.fullmove,
        captured: { w: this.captured.w.slice(), b: this.captured.b.slice() },
        posKey: this._posKey(),
        move: { fromR, fromC, toR, toC, san: '' }
      };

      const p = this.board[fromR][fromC];
      const cap = m.enPassant ? this.board[fromR][toC] : this.board[toR][toC];
      this.board[toR][toC] = p;
      this.board[fromR][fromC] = null;
      if (m.enPassant) this.board[fromR][toC] = null;
      if (cap) this.captured[p.color].push(cap.type);

      if (m.castle === 'K') { this.board[fromR][5] = this.board[fromR][7]; this.board[fromR][7] = null; }
      if (m.castle === 'Q') { this.board[fromR][3] = this.board[fromR][0]; this.board[fromR][0] = null; }

      let promoApplied = null;
      if (m.promo) {
        promoApplied = ['q', 'r', 'b', 'n'].includes(promoType) ? promoType : 'q';
        this.board[toR][toC] = { type: promoApplied, color: p.color };
      }

      // Castling rights
      if (p.type === 'k') { if (p.color === 'w') { this.castling.wK = false; this.castling.wQ = false; } else { this.castling.bK = false; this.castling.bQ = false; } }
      if (fromR === 7 && fromC === 7 || toR === 7 && toC === 7) this.castling.wK = false;
      if (fromR === 7 && fromC === 0 || toR === 7 && toC === 0) this.castling.wQ = false;
      if (fromR === 0 && fromC === 7 || toR === 0 && toC === 7) this.castling.bK = false;
      if (fromR === 0 && fromC === 0 || toR === 0 && toC === 0) this.castling.bQ = false;

      this.ep = m.doublePawn ? { r: (fromR + toR) / 2, c: fromC } : null;
      this.halfmove = (p.type === 'p' || cap) ? 0 : this.halfmove + 1;
      if (this.turn === 'b') this.fullmove++;
      this.turn = this.turn === 'w' ? 'b' : 'w';
      this._recordPos();

      const san = m.castle === 'K' ? 'O-O' : m.castle === 'Q' ? 'O-O-O' :
        ((p.type === 'p' ? '' : p.type.toUpperCase()) + (cap ? 'x' : '') + this._rcToSq(toR, toC) + (promoApplied ? '=' + promoApplied.toUpperCase() : ''));
      const st = this.getStatus();
      snapshot.move.san = san + (st.checkmate ? '#' : st.inCheck ? '+' : '');
      this.history.push(snapshot);
      return { ...m, san: snapshot.move.san, promoApplied, status: st };
    }

    undo() {
      const snap = this.history.pop();
      if (!snap) return false;
      const curKey = this._posKey();
      this.posCounts.set(curKey, Math.max(0, (this.posCounts.get(curKey) || 1) - 1));
      this.board = snap.board;
      this.turn = snap.turn;
      this.castling = snap.castling;
      this.ep = snap.ep;
      this.halfmove = snap.halfmove;
      this.fullmove = snap.fullmove;
      this.captured = snap.captured;
      return true;
    }

    getStatus() {
      const inCheck = this.inCheck(this.turn);
      const hasMoves = this.allLegalMoves().length > 0;
      const checkmate = inCheck && !hasMoves;
      const stalemate = !inCheck && !hasMoves;
      const threefold = (this.posCounts.get(this._posKey()) || 0) >= 3;
      const fiftyMove = this.halfmove >= 100;
      return {
        turn: this.turn,
        inCheck,
        checkmate,
        stalemate,
        threefold,
        fiftyMove,
        over: checkmate || stalemate || threefold || fiftyMove,
        winner: checkmate ? (this.turn === 'w' ? 'b' : 'w') : null
      };
    }

    getLastMove() {
      return this.history.length ? this.history[this.history.length - 1].move : null;
    }
  }

  window.ChessEngine = ChessEngine;
})();
