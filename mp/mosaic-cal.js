/* ==========================================================================
   MosaicCal — Automatic "Swipe-to-Link" Multi-Phone Calibration
   - Computes left-to-right chain order (0, 1, 2, ..., ∞)
   - Vertical alignment offset between mixed phone heights
   - Bezel gap / travel time derived from swipe exit->entry timestamps
   - Manual fallback (+ / - slot order & bezel gap slider)
   - Live "Send Test Dot" across all linked screens
   ========================================================================== */
(function () {
  class MosaicCal {
    constructor() {
      this.slot = 0;         // 0-indexed left-to-right position
      this.totalSlots = 1;
      this.yOffset = 0;      // vertical offset in normalized coords (-0.25..+0.25)
      this.bezelGap = 0.04;  // normalized bezel travel gap (0..0.25)
      this.lastSwipeOut = null;
      this.dot = null;       // { x, y, vx, active }
    }

    // World coordinate width = totalSlots + (totalSlots - 1) * bezelGap
    worldWidth(total = this.totalSlots) {
      return Math.max(1, total) + Math.max(0, total - 1) * this.bezelGap;
    }

    // My slice [x0, x1] in normalized world units
    mySlice(slot = this.slot) {
      const x0 = slot * (1 + this.bezelGap);
      return { x0, x1: x0 + 1 };
    }

    // Convert normalized world (wx, wy) to local canvas pixel (lx, ly)
    worldToLocal(wx, wy, cw, ch, slot = this.slot) {
      const s = this.mySlice(slot);
      return {
        x: (wx - s.x0) * cw,
        y: (wy + this.yOffset) * ch
      };
    }

    // Convert local canvas pixel (lx, ly) to normalized world (wx, wy)
    localToWorld(lx, ly, cw, ch, slot = this.slot) {
      const s = this.mySlice(slot);
      return {
        x: s.x0 + lx / Math.max(1, cw),
        y: ly / Math.max(1, ch) - this.yOffset
      };
    }

    recordSwipeExit(yNorm, speedNorm) {
      this.lastSwipeOut = { ts: Date.now(), yNorm, speedNorm, fromSlot: this.slot, fromId: window.PeerNet.myId };
      window.PeerNet.broadcast({ kind: 'mosaic_swipe_out', ...this.lastSwipeOut });
      if (window.PeerNet.role === 'guest') {
        window.PeerNet.sendToHost({ kind: 'mosaic_swipe_out', ...this.lastSwipeOut });
      }
    }

    recordSwipeEntry(yNorm, tsIn, net) {
      if (!this.lastSwipeOut) return;
      const dtSec = Math.max(0.02, Math.min(1.5, (tsIn - this.lastSwipeOut.ts) / 1000));
      const estGap = Math.max(0, Math.min(0.22, dtSec * Math.max(0.15, Math.abs(this.lastSwipeOut.speedNorm)) * 0.25));
      this.bezelGap = +(estGap.toFixed(3));
      this.yOffset = +Math.max(-0.22, Math.min(0.22, this.lastSwipeOut.yNorm - yNorm)).toFixed(3);
      if (net) {
        this.slot = Math.min(Math.max(0, net.getPlayerCount() - 1), this.lastSwipeOut.fromSlot + 1);
      }
      this.lastSwipeOut = null;
      return { slot: this.slot, yOffset: this.yOffset, bezelGap: this.bezelGap };
    }

    triggerTestDot() {
      this.dot = { wx: -0.05, wy: 0.5, vx: 0.65, active: true };
      if (window.PeerNet.role === 'host') {
        window.PeerNet.broadcast({ kind: 'mosaic_dot', wx: this.dot.wx, wy: this.dot.wy, vx: this.dot.vx });
      } else {
        window.PeerNet.sendToHost({ kind: 'mosaic_dot_req' });
      }
    }

    stepDot(dt) {
      if (!this.dot || !this.dot.active) return;
      this.dot.wx += this.dot.vx * dt;
      if (this.dot.wx > this.worldWidth() + 0.2) this.dot.active = false;
    }

    drawDot(ctx, cw, ch) {
      if (!this.dot || !this.dot.active) return;
      const p = this.worldToLocal(this.dot.wx, this.dot.wy, cw, ch);
      if (p.x < -30 || p.x > cw + 30) return;
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 28);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#F5B700');
      g.addColorStop(1, 'rgba(245,183,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, Math.PI * 2); ctx.fill();
    }
  }

  window.MosaicCal = new MosaicCal();
})();
