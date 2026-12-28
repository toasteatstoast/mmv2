/* ==========================================================================
   MODERN 2D / SEMI-3D RENDER ENGINE (modern-fx.js)
   - Deeply detailed, atmospheric 2.5D remastered visuals for ALL 12
     Game & Watch titles (including Egg EG-26, Flagman FL-02, and Wide Screen
     Fire FR-27), using the exact live game state `st`.
   - Toggleable globally between MODERN (2.5D) and CLASSIC (original LCD).
   - Preserves window.ModernFX API identically.
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const saved = (typeof localStorage !== 'undefined' && localStorage.getItem('gw_visual_style')) || 'modern';
  let currentStyle = saved === 'classic' ? 'classic' : 'modern';
  const listeners = new Set();

  /* ------------------------------------------------------------------------
     Shared Utilities & Material Primitives
     ------------------------------------------------------------------------ */
  function nowSec() {
    return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  function gradFill(ctx, x1, y1, x2, y2, stops) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function radFill(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function drawVignette(ctx, strength = 0.24, tint = '10,14,22') {
    const g = ctx.createRadialGradient(VW * 0.5, VH * 0.48, VH * 0.34, VW * 0.5, VH * 0.5, VW * 0.68);
    g.addColorStop(0, `rgba(${tint},0)`);
    g.addColorStop(1, `rgba(${tint},${strength})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  function drawCloud(ctx, x, y, scale = 1, topCol = 'rgba(255,255,255,0.88)', botCol = 'rgba(203,213,225,0.55)') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Soft underside
    ctx.fillStyle = botCol;
    ctx.beginPath();
    ctx.ellipse(0, 6, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Sunlit puffs
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.arc(-16, 1, 11, 0, Math.PI * 2);
    ctx.arc(-2, -6, 14, 0, Math.PI * 2);
    ctx.arc(14, -2, 11, 0, Math.PI * 2);
    ctx.arc(24, 3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFoliage(ctx, x, y, rx, ry, hi = '#86efac', mid = '#22c55e', dark = '#14532d') {
    ctx.save();
    // Soft AO shadow underneath
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.62, rx * 0.96, ry * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - rx * 0.25, y - ry * 0.4, rx * 0.1, x, y, Math.max(rx, ry) * 1.1);
    g.addColorStop(0, hi);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(x - rx * 0.48, y + ry * 0.12, rx * 0.56, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.ellipse(x + rx * 0.48, y + ry * 0.12, rx * 0.56, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Leaf specular flecks
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.24, y - ry * 0.32, rx * 0.28, ry * 0.18, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGrassTuft(ctx, x, y, s = 1, col = '#15803d', hi = '#4ade80') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5, -7, -7, -11);
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(5, -6, 7, -10);
    ctx.stroke();
    ctx.strokeStyle = hi;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-1, -8, 1, -13);
    ctx.stroke();
    ctx.restore();
  }

  function drawSmokePuff(ctx, x, y, r, alpha = 0.45, col = '51,65,85') {
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(${col},${alpha})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlame(ctx, x, y, scale, t, phase = 0) {
    const sway = Math.sin(t * 11 + phase) * 3.5;
    const stretch = 1 + Math.sin(t * 15 + phase * 1.7) * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale * stretch);
    // Outer crimson-orange tongue
    ctx.fillStyle = gradFill(ctx, 0, 12, 0, -28, [[0, '#dc2626'], [0.55, '#f97316'], [1, 'rgba(251,146,60,0.15)']]);
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.quadraticCurveTo(-16, -12, sway * 0.7, -28);
    ctx.quadraticCurveTo(16, -12, 14, 6);
    ctx.quadraticCurveTo(0, 14, -14, 6);
    ctx.fill();
    // Inner gold core
    ctx.fillStyle = gradFill(ctx, 0, 8, 0, -18, [[0, '#fb923c'], [0.6, '#fde047'], [1, '#fef9c3']]);
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.quadraticCurveTo(-8, -6, sway * 0.4, -16);
    ctx.quadraticCurveTo(8, -6, 7, 5);
    ctx.quadraticCurveTo(0, 10, -7, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawStarburst(ctx, x, y, rOut, rIn, spikes, fill, stroke, text, textCol = '#1e293b') {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (Math.PI * i) / spikes - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (text) {
      ctx.fillStyle = textCol;
      ctx.font = '900 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0.5);
    }
    ctx.restore();
  }

  function drawHudChip(ctx, score, misses, mode, opts = {}) {
    const darkBg = typeof opts === 'boolean' ? opts : !!opts.darkBg;
    const brass = !!(opts && opts.brass);
    const maxMiss = (opts && opts.maxMiss) || 3;
    const scoreVal = String(clamp(Math.floor(score || 0), 0, 999)).padStart(3, '0');
    const missRaw = clamp(misses || 0, 0, maxMiss);
    const missFull = Math.floor(missRaw);
    const missHalf = (missRaw - missFull) >= 0.25;

    ctx.save();
    // Score pill drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    rrect(ctx, 366, 14, 102, 36, 9);
    ctx.fill();

    // Score pill body
    if (brass) {
      ctx.fillStyle = gradFill(ctx, 366, 10, 366, 46, [[0, '#fde68a'], [0.4, '#b45309'], [0.7, '#f59e0b'], [1, '#78350f']]);
      rrect(ctx, 364, 10, 104, 38, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,251,235,0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Recessed dark bezel
      ctx.fillStyle = '#14181f';
      rrect(ctx, 370, 15, 92, 28, 6);
      ctx.fill();
    } else {
      ctx.fillStyle = darkBg
        ? gradFill(ctx, 366, 11, 366, 45, [[0, 'rgba(30,41,59,0.88)'], [1, 'rgba(10,14,22,0.92)']])
        : gradFill(ctx, 366, 11, 366, 45, [[0, 'rgba(28,35,44,0.84)'], [1, 'rgba(12,16,22,0.88)']]);
      rrect(ctx, 366, 11, 100, 35, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Top glass sheen
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      rrect(ctx, 368, 12.5, 96, 12, 6);
      ctx.fill();
    }

    // Subtle LED ghost segments
    ctx.font = '800 21px "SF Mono", ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(245,183,0,0.14)';
    ctx.fillText('888', 454, 29.5);
    // Live score glow
    ctx.shadowColor = 'rgba(245,183,0,0.55)';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#FCD34D';
    ctx.fillText(scoreVal, 454, 29.5);
    ctx.shadowBlur = 0;

    // Mode pill top-left
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    rrect(ctx, 13, 13, 74, 25, 7);
    ctx.fill();
    ctx.fillStyle = brass
      ? gradFill(ctx, 12, 11, 12, 35, [[0, '#78350f'], [1, '#451a03']])
      : gradFill(ctx, 12, 11, 12, 35, [[0, 'rgba(30,41,59,0.84)'], [1, 'rgba(15,23,42,0.88)']]);
    rrect(ctx, 12, 11, 74, 25, 7);
    ctx.fill();
    ctx.strokeStyle = brass ? 'rgba(253,230,138,0.6)' : 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mode === 'TIME' ? 'TIME' : (mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 49, 24);

    // 3D Ruby Miss LEDs (supports EG-26 half-miss 0.5!)
    for (let i = 0; i < maxMiss; i++) {
      const lx = 104 + i * 19, ly = 23.5;
      const litFull = i < missFull;
      const litHalf = !litFull && missHalf && i === missFull;
      // Bezel ring
      ctx.fillStyle = 'rgba(15,23,42,0.68)';
      ctx.beginPath(); ctx.arc(lx, ly, 7.6, 0, Math.PI * 2); ctx.fill();
      if (litFull || litHalf) {
        const mg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 12);
        mg.addColorStop(0, litHalf ? 'rgba(251,191,36,0.65)' : 'rgba(248,113,113,0.72)');
        mg.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(lx, ly, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(lx, ly, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = litFull
        ? radFill(ctx, lx - 1.5, ly - 1.5, 0.5, 6, [[0, '#fca5a5'], [0.45, '#ef4444'], [1, '#7f1d1d']])
        : radFill(ctx, lx - 1.5, ly - 1.5, 0.5, 6, [[0, 'rgba(148,163,184,0.42)'], [1, 'rgba(30,41,59,0.75)']]);
      ctx.fill();
      if (litHalf) {
        ctx.save();
        ctx.beginPath(); ctx.arc(lx, ly, 5.4, Math.PI * 0.5, Math.PI * 1.5); ctx.closePath(); ctx.clip();
        ctx.fillStyle = radFill(ctx, lx - 1.5, ly - 1.5, 0.5, 6, [[0, '#fef08a'], [0.5, '#f97316'], [1, '#991b1b']]);
        ctx.fillRect(lx - 6, ly - 6, 12, 12);
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(lx - 1.8, ly - 1.9, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = (litFull || litHalf) ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
    ctx.restore();
  }

  function draw3DBall(ctx, x, y, r, color, hiColor, rimColor = null) {
    const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.36, r * 0.08, x, y, r);
    g.addColorStop(0, hiColor);
    g.addColorStop(0.58, color);
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (rimColor) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = Math.max(1, r * 0.11);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.9, 0.25, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.28, r * 0.19, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPerson3D(ctx, x, y, shirt = '#38bdf8', scale = 1, armsUp = false, opts = {}) {
    const pants = opts.pants || '#1e293b';
    const skin = opts.skin || '#f5c7a3';
    const skinHi = opts.skinHi || '#ffe6d2';
    const hat = opts.hat || null;
    const hatCol = opts.hatCol || '#facc15';
    const facing = opts.facing || 0; // -1 left, 0 front, 1 right
    const walk = opts.walk || 0;
    const eyeCol = opts.eyeCol || '#0f172a';
    const bob = Math.abs(Math.sin(walk)) * -2;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 26 - bob, 12.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stride legs
    const stride = Math.sin(walk) * 4;
    ctx.strokeStyle = pants;
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.5, 10); ctx.lineTo(-7.5 + stride, 23.5);
    ctx.moveTo(3.5, 10); ctx.lineTo(7.5 - stride, 23.5);
    ctx.stroke();

    // Shoes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-7.5 + stride + facing * 1.5, 24.5, 4.5, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(7.5 - stride + facing * 1.5, 24.5, 4.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso with rim lighting
    ctx.fillStyle = gradFill(ctx, -9, -6, 9, 13, [[0, '#ffffff'], [0.16, shirt], [0.85, shirt], [1, '#0f172a']]);
    rrect(ctx, -8.5, -5.5, 17, 18.5, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Optional stripe/badge on chest
    if (opts.vest) {
      ctx.fillStyle = opts.vest;
      ctx.fillRect(-3, -4, 6, 15);
    }

    // Arms + hands
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 4.5;
    let lhx = -14.5, lhy = 9, rhx = 14.5, rhy = 9;
    ctx.beginPath();
    if (armsUp) {
      lhx = -16; lhy = -12; rhx = 16; rhy = -12;
      ctx.moveTo(-7.5, 0); ctx.lineTo(lhx, lhy);
      ctx.moveTo(7.5, 0); ctx.lineTo(rhx, rhy);
    } else {
      lhx = -13.5 - stride * 0.4; lhy = 8.5;
      rhx = 13.5 + stride * 0.4; rhy = 8.5;
      ctx.moveTo(-7.5, 1); ctx.lineTo(lhx, lhy);
      ctx.moveTo(7.5, 1); ctx.lineTo(rhx, rhy);
    }
    ctx.stroke();
    draw3DBall(ctx, lhx, lhy, 3, skin, skinHi);
    draw3DBall(ctx, rhx, rhy, 3, skin, skinHi);

    // Head
    draw3DBall(ctx, 0, -14, 8.8, skin, skinHi);
    // Hair back cap
    if (opts.hair) {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(0, -16, 8.8, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
    }
    // Eyes + subtle cheeks
    const exOff = facing * 2.2;
    ctx.fillStyle = eyeCol;
    ctx.beginPath();
    ctx.arc(-2.6 + exOff, -14.2, 1.35, 0, Math.PI * 2);
    ctx.arc(2.6 + exOff, -14.2, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,63,94,0.28)';
    ctx.beginPath();
    ctx.ellipse(-4.5 + exOff, -11.5, 1.8, 1.1, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5 + exOff, -11.5, 1.8, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hats
    if (hat === 'helmet') {
      ctx.fillStyle = gradFill(ctx, 0, -24, 0, -16, [[0, '#fef08a'], [0.5, hatCol], [1, '#a16207']]);
      ctx.beginPath(); ctx.arc(0, -16.5, 10, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hatCol; rrect(ctx, -12, -18, 24, 3.6, 1.6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.ellipse(-3.5, -20.5, 3, 1.4, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (hat === 'fire') {
      ctx.fillStyle = gradFill(ctx, 0, -25, 0, -16, [[0, '#fca5a5'], [0.45, '#dc2626'], [1, '#7f1d1d']]);
      ctx.beginPath(); ctx.arc(0, -16.5, 9.8, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#991b1b'; rrect(ctx, -12.5, -18, 25, 3.4, 1.6); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(-2.5, -24.5, 5, 6);
    } else if (hat === 'cowboy') {
      ctx.fillStyle = '#78350f';
      rrect(ctx, -14, -20, 28, 3.5, 1.8); ctx.fill();
      ctx.fillStyle = gradFill(ctx, -8, -28, 8, -19, [[0, '#b45309'], [1, '#451a03']]);
      rrect(ctx, -7, -27, 14, 9, 3.5); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(-7, -21, 14, 2);
    } else if (hat === 'tophat') {
      ctx.fillStyle = '#0f172a';
      rrect(ctx, -11.5, -20.5, 23, 3.2, 1.5); ctx.fill();
      rrect(ctx, -7.2, -31.5, 14.4, 12, 2); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-7.2, -23.5, 14.4, 3);
    } else if (hat === 'bowler') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, -18.5, 8.6, Math.PI, 0); ctx.closePath(); ctx.fill();
      rrect(ctx, -11.5, -19.5, 23, 3.2, 1.6); ctx.fill();
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(-8, -20.6, 16, 1.8);
    } else if (hat === 'cap') {
      ctx.fillStyle = gradFill(ctx, 0, -24, 0, -16, [[0, '#f8fafc'], [1, '#cbd5e1']]);
      ctx.beginPath(); ctx.arc(0, -17, 9.6, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-9.5, -18.5, 19, 2.5);
      ctx.fillStyle = '#1e293b'; rrect(ctx, -3, -17, 14, 2.8, 1.2); ctx.fill();
    } else if (hat === 'diver') {
      // Brass collar + glass dome
      ctx.fillStyle = gradFill(ctx, -9, -10, 9, -4, [[0, '#fde68a'], [1, '#92400e']]);
      rrect(ctx, -9, -9.5, 18, 4.5, 2); ctx.fill();
      ctx.fillStyle = 'rgba(186,230,253,0.28)';
      ctx.strokeStyle = 'rgba(224,242,254,0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -14, 10.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(-4, -18, 3.2, 1.6, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBrickDeck(ctx, x, y, w, h) {
    // Drop shadow underneath walkway
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x, y + h, w, 7);
    // Steel support girder
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + h - 2, w - 4, 5);
    // 3D beveled stone cap lip
    ctx.fillStyle = gradFill(ctx, x, y - 6, x, y + 1, [[0, '#f3a683'], [0.45, '#e27d60'], [1, '#a94b3b']]);
    ctx.fillRect(x, y - 6, w, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, y - 6, w, 1.5);
    // Front masonry body
    ctx.fillStyle = gradFill(ctx, x, y, x, y + h, [[0, '#c84b45'], [0.55, '#9b2d2d'], [1, '#581c1c']]);
    ctx.fillRect(x, y, w, h);
    // Subtle varied bricks
    const hues = ['rgba(255,190,150,0.09)', 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.04)'];
    for (let r = 0; r < h; r += 10) {
      const off = ((r / 10) % 2) * 12;
      for (let c = -off; c < w; c += 24) {
        const bx = Math.max(x, x + c);
        const bw = Math.min(x + w, x + c + 24) - bx;
        if (bw > 0) {
          ctx.fillStyle = hues[(Math.abs(Math.floor(c + r * 3))) % hues.length];
          ctx.fillRect(bx + 1, y + r + 1, Math.max(0, bw - 2), 8);
        }
      }
    }
    // Mortar lines
    ctx.strokeStyle = 'rgba(30,10,10,0.42)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= h; r += 10) {
      ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + w, y + r); ctx.stroke();
      if (r < h) {
        const off = ((r / 10) % 2) * 12;
        for (let c = off; c < w; c += 24) {
          ctx.beginPath(); ctx.moveTo(x + c, y + r); ctx.lineTo(x + c, y + Math.min(h, r + 10)); ctx.stroke();
        }
      }
    }
    // Rivets on girder
    ctx.fillStyle = '#94a3b8';
    for (let rx = x + 10; rx < x + w - 6; rx += 22) {
      ctx.beginPath(); ctx.arc(rx, y + h + 0.5, 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawWoodPlank(ctx, x, y, w, h, hi = '#d49a5d', mid = '#9c622b', dark = '#5a3210') {
    ctx.fillStyle = gradFill(ctx, x, y, x, y + h, [[0, hi], [0.45, mid], [1, dark]]);
    ctx.fillRect(x, y, w, h);
    // Highlight edge
    ctx.fillStyle = 'rgba(255,244,214,0.22)';
    ctx.fillRect(x, y, w, 1.5);
    // Subtle grain streaks
    ctx.strokeStyle = 'rgba(40,18,5,0.22)';
    ctx.lineWidth = 1;
    for (let gy = y + 5; gy < y + h - 2; gy += 6) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.quadraticCurveTo(x + w * 0.5, gy + Math.sin(gy * 0.2) * 2, x + w, gy);
      ctx.stroke();
    }
  }

  /* ========================================================================
     1. MANHOLE (MH-06) — Golden-Hour City Bridge & Shimmering Sewer River
     ======================================================================== */
  function manhole(ctx, st) {
    const t = nowSec();
    // Twilight-amber horizon sky
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 140, [[0, '#1e3a5f'], [0.48, '#4a6fa5'], [0.82, '#95a5c6'], [1, '#e8b48c']]);
    ctx.fillRect(0, 0, VW, 148);
    // Subterranean chamber below upper deck
    ctx.fillStyle = gradFill(ctx, 0, 140, 0, VH, [[0, '#1b3148'], [0.5, '#102438'], [1, '#081624']]);
    ctx.fillRect(0, 140, VW, VH - 140);

    // Drifting clouds
    drawCloud(ctx, ((t * 9 + 60) % (VW + 120)) - 60, 46, 0.72, 'rgba(255,241,226,0.65)', 'rgba(148,163,184,0.35)');
    drawCloud(ctx, ((t * 6 + 290) % (VW + 120)) - 60, 62, 0.55, 'rgba(255,241,226,0.5)', 'rgba(148,163,184,0.28)');

    // Parallax city skyline with warm lit windows
    const buildings = [
      [12, 68, 46, '#273c56'], [64, 48, 38, '#1e324a'], [108, 76, 56, '#2c425f'],
      [172, 44, 42, '#22364f'], [220, 62, 50, '#29405b'], [278, 72, 62, '#1f334a'],
      [348, 52, 44, '#2a415d'], [398, 78, 68, '#233852']
    ];
    buildings.forEach(([bx, bh, bw, col], bi) => {
      ctx.fillStyle = col;
      ctx.fillRect(bx, 122 - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,220,140,0.45)';
      for (let wy = 122 - bh + 8; wy < 114; wy += 11) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
          if (((wx * 7 + wy * 3 + bi * 11) % 5) < 2) ctx.fillRect(wx, wy, 4.5, 6);
        }
      }
    });

    // Streetlamps with soft warm pools
    [88, 250, 412].forEach((lx) => {
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 118); ctx.lineTo(lx, 74); ctx.lineTo(lx + 7, 74); ctx.stroke();
      ctx.fillStyle = radFill(ctx, lx + 7, 76, 1, 28, [[0, 'rgba(254,240,138,0.85)'], [0.35, 'rgba(253,224,71,0.28)'], [1, 'rgba(253,224,71,0)']]);
      ctx.beginPath(); ctx.arc(lx + 7, 76, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(lx + 7, 75, 2.5, 0, Math.PI * 2); ctx.fill();
    });

    // Animated sewer river below
    ctx.fillStyle = gradFill(ctx, 0, 256, 0, VH, [[0, '#0f766e'], [0.35, '#155e75'], [1, '#082f49']]);
    ctx.fillRect(0, 256, VW, 44);
    ctx.strokeStyle = 'rgba(153,246,228,0.34)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const wx = ((i * 80 + t * 32) % (VW + 90)) - 45;
      const wy = 266 + (i % 3) * 10;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 20, wy - 3, wx + 40, wy);
      ctx.stroke();
    }

    // Subterranean arch piers between decks
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(36, 152, 22, 74);
    ctx.fillRect(238, 152, 22, 74);
    ctx.fillRect(422, 152, 22, 74);

    // 2.5D Brick walkways (exact MH-06 gap coordinates)
    const UPPER_Y = 122, LOWER_Y = 232, BRICK_H = 30;
    drawBrickDeck(ctx, 0, UPPER_Y, 136, BRICK_H);
    drawBrickDeck(ctx, 216, UPPER_Y, 66, BRICK_H);
    drawBrickDeck(ctx, 362, UPPER_Y, 118, BRICK_H);
    drawBrickDeck(ctx, 0, LOWER_Y, 136, BRICK_H);
    drawBrickDeck(ctx, 216, LOWER_Y, 66, BRICK_H);
    drawBrickDeck(ctx, 362, LOWER_Y, 118, BRICK_H);

    // Manhole gap slots + gleaming metallic steel plate
    const slots = [
      { x: 136, y: UPPER_Y }, { x: 282, y: UPPER_Y },
      { x: 136, y: LOWER_Y }, { x: 282, y: LOWER_Y }
    ];
    slots.forEach((s, idx) => {
      if (idx === st.playerPos) {
        // Warm glow beneath active plate
        ctx.fillStyle = 'rgba(251,191,36,0.28)';
        rrect(ctx, s.x - 4, s.y - 9, 88, 18, 5); ctx.fill();
        ctx.fillStyle = gradFill(ctx, s.x, s.y - 6, s.x, s.y + 8, [[0, '#f1f5f9'], [0.35, '#94a3b8'], [0.7, '#475569'], [1, '#1e293b']]);
        rrect(ctx, s.x - 2, s.y - 6, 84, 12, 3); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.6; ctx.stroke();
        // Diamond-plate ticks
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let dx = s.x + 8; dx < s.x + 76; dx += 12) ctx.fillRect(dx, s.y - 3, 4, 2);
      } else {
        // Open sewer chasm hint
        ctx.fillStyle = 'rgba(2,6,23,0.72)';
        ctx.fillRect(s.x, s.y - 2, 80, 5);
        ctx.strokeStyle = 'rgba(248,113,113,0.32)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(s.x + 4, s.y); ctx.lineTo(s.x + 76, s.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // Commuter walkers
    const UPPER_X = [46, 102, 176, 234, 266, 322, 392, 444];
    const LOWER_X = [436, 386, 322, 266, 234, 176, 102, 46];
    (st.walkers || []).forEach((w, wi) => {
      const x = w.lane === 'upper' ? UPPER_X[w.step] : LOWER_X[w.step];
      const y = (w.lane === 'upper' ? UPPER_Y : LOWER_Y) - 29;
      const walk = t * 7 + (w.step || 0) * 1.4 + wi;
      drawPerson3D(ctx, x, y, w.lane === 'upper' ? '#38bdf8' : '#fbbf24', 0.94, false, {
        facing: w.lane === 'upper' ? 1 : -1,
        walk,
        hair: w.lane === 'upper' ? '#451a03' : '#1e293b',
        vest: w.lane === 'upper' ? '#0284c7' : '#d97706'
      });
    });

    // Falling splash burst
    if (st.fallingEvent) {
      const fy = st.fallingEvent.lane === 'upper' ? UPPER_Y + 46 : LOWER_Y + 28;
      const fx = st.fallingEvent.gapX || 176;
      drawStarburst(ctx, fx, fy, 30, 19, 9, '#e0f2fe', '#0284c7', 'SPLASH!', '#0c4a6e');
    }

    // Chance Time banner
    if (st.chanceTime && st.blinkOn !== false) {
      ctx.save();
      ctx.fillStyle = gradFill(ctx, 180, 12, 300, 34, [[0, '#fef08a'], [1, '#f59e0b']]);
      rrect(ctx, 182, 12, 116, 22, 11); ctx.fill();
      ctx.fillStyle = '#451a03'; ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★ CHANCE TIME ★', 240, 23.5);
      ctx.restore();
    }

    drawVignette(ctx, 0.24);
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     2. OCTOPUS (OC-22) — Sunlit Deep Ocean, God Rays & Wreckage
     ======================================================================== */
  function octopus(ctx, st) {
    const t = nowSec();
    // Deep pelagic gradient
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#7dd3fc'], [0.22, '#0284c7'], [0.6, '#0c4a6e'], [1, '#041f36']]);
    ctx.fillRect(0, 0, VW, VH);

    // Animated volumetric god rays
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const rx = 28 + i * 94 + Math.sin(t * 0.55 + i * 1.1) * 16;
      const g = ctx.createLinearGradient(rx, 50, rx + 50, VH);
      g.addColorStop(0, 'rgba(224,242,254,0.22)');
      g.addColorStop(0.7, 'rgba(125,211,252,0.06)');
      g.addColorStop(1, 'rgba(125,211,252,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx, 46); ctx.lineTo(rx + 40, 46); ctx.lineTo(rx + 96, VH); ctx.lineTo(rx + 18, VH);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Water surface sky band + rolling crest
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 56, [[0, '#f0f9ff'], [0.7, '#bae6fd'], [1, '#7dd3fc']]);
    ctx.fillRect(0, 0, VW, 52);
    // Boat bobbing gently
    const bob = Math.sin(t * 2.1) * 2.2;
    ctx.save();
    ctx.translate(0, bob);
    // Rope anchor
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(96, 62); ctx.quadraticCurveTo(92 + Math.sin(t * 1.4) * 3, 120, 96, 178); ctx.stroke();
    // Boat hull
    ctx.fillStyle = gradFill(ctx, 62, 42, 62, 68, [[0, '#d97706'], [0.55, '#92400e'], [1, '#451a03']]);
    ctx.beginPath(); ctx.moveTo(58, 46); ctx.lineTo(160, 46); ctx.lineTo(144, 67); ctx.lineTo(76, 67); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(61, 50); ctx.lineTo(157, 50); ctx.stroke();
    // Diver teammate in boat
    drawPerson3D(ctx, 134, 29, '#f97316', 0.56, false, { hat: 'diver' });
    ctx.restore();

    // Animated wave surface line
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(0, 54);
    for (let x = 0; x <= VW; x += 24) ctx.lineTo(x, 54 + Math.sin(x * 0.04 + t * 2.8) * 3);
    ctx.lineTo(VW, 60); ctx.lineTo(0, 60); ctx.closePath(); ctx.fill();

    // Swaying kelp & coral background
    ctx.save();
    [[44, 250, 74, '#0f766e'], [62, 254, 58, '#14b8a6'], [438, 250, 82, '#0f766e'], [454, 256, 62, '#0d9488']].forEach(([kx, ky, kh, col], i) => {
      ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.quadraticCurveTo(kx + Math.sin(t * 1.8 + i) * 14, ky - kh * 0.5, kx + Math.cos(t * 1.4 + i) * 10, ky - kh);
      ctx.stroke();
    });
    ctx.restore();

    // Sandy seabed + caustic shimmer
    ctx.fillStyle = gradFill(ctx, 0, 232, 0, VH, [[0, '#e5c68f'], [0.45, '#b6894d'], [1, '#6b4420']]);
    ctx.beginPath(); ctx.moveTo(0, 236); ctx.quadraticCurveTo(220, 272, VW, 236); ctx.lineTo(VW, VH); ctx.lineTo(0, VH); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(254,249,195,0.22)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const cx = (i * 86 + Math.sin(t * 1.5 + i) * 20) % VW;
      ctx.beginPath(); ctx.ellipse(cx, 258 + (i % 2) * 14, 28, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Sunken glowing treasure chest
    const glow = radFill(ctx, 386, 234, 4, 52, [[0, 'rgba(253,224,71,0.82)'], [0.5, 'rgba(234,179,8,0.28)'], [1, 'rgba(234,179,8,0)']]);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(386, 234, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gradFill(ctx, 364, 224, 364, 254, [[0, '#b45309'], [1, '#451a03']]);
    rrect(ctx, 364, 228, 44, 25, 4); ctx.fill();
    ctx.fillStyle = '#78350f'; rrect(ctx, 362, 220, 48, 10, 5); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.fillRect(364, 235, 44, 4);
    ctx.fillRect(382, 228, 8, 10);
    // Shimmering gold pile inside lid edge
    for (let i = 0; i < 5; i++) draw3DBall(ctx, 370 + i * 7, 227, 3.6, '#eab308', '#fef9c3');

    // Tentacles — supports BOTH st.tentacles ([{len, maxLen}]) AND legacy st.tentacleLens
    const TPATHS = [
      [{ x: 326, y: 112, r: 12 }, { x: 280, y: 124, r: 10.8 }, { x: 232, y: 142, r: 9.8 }, { x: 192, y: 168, r: 8.6 }, { x: 166, y: 204, r: 7.8 }],
      [{ x: 336, y: 132, r: 11.4 }, { x: 296, y: 156, r: 10 }, { x: 256, y: 184, r: 8.8 }, { x: 228, y: 216, r: 7.8 }],
      [{ x: 356, y: 148, r: 10.8 }, { x: 326, y: 176, r: 9.5 }, { x: 296, y: 202, r: 8.2 }, { x: 278, y: 222, r: 7.4 }],
      [{ x: 380, y: 156, r: 10.4 }, { x: 364, y: 186, r: 9 }, { x: 348, y: 210, r: 7.8 }, { x: 340, y: 226, r: 7.2 }]
    ];
    const lens = Array.isArray(st.tentacles)
      ? st.tentacles.map((tn) => (typeof tn === 'number' ? tn : (tn && tn.len) || 0))
      : (st.tentacleLens || [0, 0, 0, 0]);
    TPATHS.forEach((path, ti) => {
      const len = Math.min(path.length, lens[ti] || 0);
      for (let i = 0; i < len; i++) {
        const pt = path[i];
        const wig = Math.sin(t * 4.5 + ti * 1.4 + i * 0.9) * 2;
        if (i > 0) {
          const prev = path[i - 1];
          ctx.strokeStyle = '#4c1d95';
          ctx.lineWidth = pt.r * 1.65;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(pt.x + wig, pt.y); ctx.stroke();
        }
        draw3DBall(ctx, pt.x + wig, pt.y, pt.r, '#7c3aed', '#d8b4fe', 'rgba(233,213,255,0.45)');
        // Suction cup highlight
        ctx.fillStyle = 'rgba(254,205,211,0.55)';
        ctx.beginPath(); ctx.arc(pt.x + wig, pt.y + pt.r * 0.45, pt.r * 0.28, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Huge expressive Octopus mantle
    ctx.fillStyle = radFill(ctx, 354, 96, 8, 44, [[0, '#c4b5fd'], [0.45, '#7c3aed'], [1, '#2e1065']]);
    ctx.beginPath(); ctx.ellipse(366, 108, 42, 37, -0.1, 0, Math.PI * 2); ctx.fill();
    // Mantle gloss
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.ellipse(352, 86, 16, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    // Expressive angry golden eyes
    [350, 372].forEach((ex, idx) => {
      const ey = idx === 0 ? 108 : 110;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.ellipse(ex, ey, 6.8, 8.4, idx === 0 ? -0.18 : 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(ex - 1.5, ey + 1, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex - 2.6, ey - 0.6, 1, 0, Math.PI * 2); ctx.fill();
      // Brow ridge
      ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ex - 6, ey - 7 + (idx === 0 ? 0 : 2)); ctx.lineTo(ex + 6, ey - 5 + (idx === 0 ? 2 : 0)); ctx.stroke();
    });

    // Diver
    const DPOS = [{ x: 96, y: 152 }, { x: 162, y: 214 }, { x: 224, y: 226 }, { x: 286, y: 230 }, { x: 342, y: 232 }];
    const dp = DPOS[st.diverPos || 0] || DPOS[0];
    drawPerson3D(ctx, dp.x, dp.y - 10, '#f97316', 0.92, !!st.carrying, { hat: 'diver', facing: 1 });
    if (st.carrying) draw3DBall(ctx, dp.x + 15, dp.y - 16, 6.5, '#eab308', '#fef9c3');

    // Rising ambient bubbles
    for (let i = 0; i < 10; i++) {
      const bx = (dp.x - 10 + i * 38 + Math.sin(t * 2 + i) * 8) % VW;
      const by = 246 - ((t * (26 + i * 4) + i * 43) % 192);
      const br = 2 + (i % 3) * 1.4;
      ctx.strokeStyle = 'rgba(224,242,254,0.65)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.3, 0, Math.PI * 2); ctx.fill();
    }

    if (st.caughtEvent) {
      drawStarburst(ctx, dp.x, dp.y - 26, 28, 18, 9, '#fef08a', '#7c3aed', 'GOTCHA!', '#4c1d95');
    }

    drawVignette(ctx, 0.28, '4,22,40');
    drawHudChip(ctx, st.score, 3 - (st.lives !== undefined ? st.lives : 3), st.mode, { darkBg: true });
  }

  /* ========================================================================
     3. PARACHUTE (PR-21) — Sunset Island, Glossy Canopies & Rescue Heli
     ======================================================================== */
  function parachute(ctx, st) {
    const t = nowSec();
    // Tropical dusk sky
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 232, [[0, '#1e3a8a'], [0.35, '#7c3aed'], [0.68, '#fb923c'], [1, '#fef08a']]);
    ctx.fillRect(0, 0, VW, 236);
    // Low golden sun with halo
    ctx.fillStyle = radFill(ctx, 326, 188, 18, 110, [[0, 'rgba(254,249,195,0.9)'], [0.38, 'rgba(251,146,60,0.42)'], [1, 'rgba(251,146,60,0)']]);
    ctx.beginPath(); ctx.arc(326, 188, 110, 0, Math.PI * 2); ctx.fill();
    draw3DBall(ctx, 326, 188, 38, '#fb923c', '#fef9c3');

    // Warm sunset clouds
    drawCloud(ctx, ((t * 7 + 90) % (VW + 120)) - 60, 74, 0.85, 'rgba(255,237,213,0.75)', 'rgba(194,65,12,0.28)');
    drawCloud(ctx, ((t * 5 + 310) % (VW + 120)) - 60, 112, 0.65, 'rgba(255,237,213,0.62)', 'rgba(194,65,12,0.22)');

    // Distant volcanic island silhouette
    ctx.fillStyle = 'rgba(76,29,149,0.38)';
    ctx.beginPath(); ctx.moveTo(150, 232); ctx.quadraticCurveTo(225, 190, 290, 232); ctx.closePath(); ctx.fill();

    // Ocean + sun reflection path
    ctx.fillStyle = gradFill(ctx, 0, 232, 0, VH, [[0, '#0284c7'], [0.45, '#0369a1'], [1, '#082f49']]);
    ctx.fillRect(0, 232, VW, 68);
    for (let i = 0; i < 6; i++) {
      const rw = 52 - i * 5 + Math.sin(t * 4 + i) * 6;
      ctx.fillStyle = `rgba(254,240,138,${0.48 - i * 0.06})`;
      ctx.fillRect(326 - rw / 2, 235 + i * 8, rw, 3);
    }
    // Rolling whitecaps
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.8;
    for (let i = 0; i < 7; i++) {
      const wx = ((i * 84 + t * 24) % (VW + 70)) - 35;
      ctx.beginPath(); ctx.moveTo(wx, 246 + (i % 3) * 14); ctx.quadraticCurveTo(wx + 18, 242 + (i % 3) * 14, wx + 36, 246 + (i % 3) * 14); ctx.stroke();
    }

    // Palm island mound + textured curved palm tree left
    ctx.fillStyle = gradFill(ctx, 0, 224, 0, 250, [[0, '#fde68a'], [1, '#b45309']]);
    ctx.beginPath(); ctx.ellipse(24, 240, 56, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gradFill(ctx, 14, 102, 68, 242, [[0, '#a16207'], [1, '#451a03']]);
    ctx.beginPath(); ctx.moveTo(14, 242); ctx.quadraticCurveTo(36, 152, 58, 102); ctx.lineTo(69, 106); ctx.quadraticCurveTo(47, 158, 33, 242); ctx.closePath(); ctx.fill();
    // Swaying fronds
    const fSway = Math.sin(t * 1.6) * 0.08;
    [[-36, -6], [-26, -24], [8, -28], [36, -6], [22, 14], [-8, 12]].forEach(([dx, dy], fi) => {
      ctx.save();
      ctx.translate(63, 104);
      ctx.rotate(Math.atan2(dy, dx) + fSway * (fi % 2 ? 1 : -1));
      ctx.fillStyle = gradFill(ctx, 0, -8, 36, 8, [[0, '#4ade80'], [0.6, '#16a34a'], [1, '#14532d']]);
      ctx.beginPath(); ctx.ellipse(19, 0, 24, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Detailed Rescue Helicopter top-right
    ctx.save();
    ctx.translate(0, Math.sin(t * 5) * 1.8);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(396, 58); ctx.lineTo(444, 58); ctx.moveTo(408, 50); ctx.lineTo(408, 58); ctx.moveTo(432, 50); ctx.lineTo(432, 58); ctx.stroke();
    ctx.fillStyle = gradFill(ctx, 390, 24, 390, 54, [[0, '#f87171'], [0.45, '#dc2626'], [1, '#7f1d1d']]);
    rrect(ctx, 390, 26, 56, 26, 13); ctx.fill();
    ctx.fillRect(442, 36, 32, 7.5);
    ctx.fillStyle = '#bae6fd'; rrect(ctx, 395, 31, 21, 12, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; rrect(ctx, 397, 32.5, 10, 4, 2); ctx.fill();
    // Tail rotor & beacon
    ctx.fillStyle = '#fecaca'; ctx.beginPath(); ctx.arc(474, 39, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = Math.floor(t * 6) % 2 ? '#fef08a' : '#ef4444';
    ctx.beginPath(); ctx.arc(432, 24, 3, 0, Math.PI * 2); ctx.fill();
    // Blurred spinning main rotor
    ctx.fillStyle = 'rgba(248,250,252,0.72)';
    const rw = 88 + Math.sin(t * 42) * 18;
    rrect(ctx, 418 - rw / 2, 19, rw, 3.6, 2); ctx.fill();
    ctx.restore();

    // Jumpers with multi-panel striped parachutes
    const BOAT_X = [120, 240, 360], LANE_Y = [78, 126, 174, 222];
    (st.jumpers || []).forEach((j, ji) => {
      const sway = Math.sin(t * 3.4 + ji * 1.9 + j.row) * 4;
      const jx = BOAT_X[j.lane] + sway, jy = LANE_Y[j.row];
      ctx.save();
      ctx.translate(jx, jy);
      ctx.rotate(sway * 0.025);
      // Canopy rigging lines
      ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-18, -10); ctx.lineTo(0, 8);
      ctx.moveTo(-6, -10); ctx.lineTo(0, 8);
      ctx.moveTo(6, -10); ctx.lineTo(0, 8);
      ctx.moveTo(18, -10); ctx.lineTo(0, 8);
      ctx.stroke();
      // Multi-panel canopy
      ctx.fillStyle = gradFill(ctx, 0, -32, 0, -8, [[0, '#fef2f2'], [0.45, '#e11d48'], [1, '#881337']]);
      ctx.beginPath(); ctx.arc(0, -10, 22, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath(); ctx.moveTo(-7, -10); ctx.quadraticCurveTo(0, -32, 7, -10); ctx.closePath(); ctx.fill();
      drawPerson3D(ctx, 0, 8, '#facc15', 0.56, true, { pants: '#1e3a8a', hat: 'helmet', hatCol: '#f8fafc' });
      ctx.restore();
    });

    // Rescue boat + catcher
    const bx = BOAT_X[st.boatPos || 1];
    ctx.save();
    ctx.translate(bx, Math.sin(t * 2.8) * 1.6);
    // Water wake foam
    ctx.fillStyle = 'rgba(224,242,254,0.52)';
    ctx.beginPath(); ctx.ellipse(0, 248, 36, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gradFill(ctx, 0, 222, 0, 248, [[0, '#fbbf24'], [0.55, '#b45309'], [1, '#451a03']]);
    ctx.beginPath(); ctx.moveTo(-40, 225); ctx.lineTo(40, 225); ctx.lineTo(28, 248); ctx.lineTo(-28, 248); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-38, 227, 76, 3);
    drawPerson3D(ctx, 0, 211, '#38bdf8', 0.62, true, { hat: 'cap' });
    ctx.restore();

    if (st.splash) {
      drawStarburst(ctx, BOAT_X[st.splash.lane], 222, 30, 19, 9, '#e0f2fe', '#0284c7', 'SPLASH!', '#0c4a6e');
    }

    drawVignette(ctx, 0.2, '30,15,10');
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     4. FIRE ATTACK (ID-29) — Desert Sunset Fort & Flickering Torches
     ======================================================================== */
  function fireAttack(ctx, st) {
    const t = nowSec();
    // Desert dusk sky
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 200, [[0, '#1e293b'], [0.35, '#9a3412'], [0.7, '#ea580c'], [1, '#fde047']]);
    ctx.fillRect(0, 0, VW, 205);
    // Distant mesas
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath(); ctx.moveTo(0, 198); ctx.lineTo(28, 134); ctx.lineTo(94, 134); ctx.lineTo(126, 198); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(356, 198); ctx.lineTo(392, 124); ctx.lineTo(448, 124); ctx.lineTo(480, 198); ctx.closePath(); ctx.fill();
    // Ground sand dunes
    ctx.fillStyle = gradFill(ctx, 0, 196, 0, VH, [[0, '#e08e36'], [0.55, '#b45309'], [1, '#5c280a']]);
    ctx.fillRect(0, 196, VW, 104);
    // Saguaro cactus accent
    ctx.fillStyle = '#14532d';
    rrect(ctx, 48, 168, 9, 34, 4); ctx.fill();
    rrect(ctx, 40, 178, 10, 5, 2.5); ctx.fill(); rrect(ctx, 40, 172, 5, 11, 2.5); ctx.fill();
    rrect(ctx, 434, 172, 8, 30, 4); ctx.fill();

    // Fort cast shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(240, 262, 102, 14, 0, 0, Math.PI * 2); ctx.fill();

    // Timber log fort
    ctx.fillStyle = gradFill(ctx, 154, 134, 326, 260, [[0, '#d97706'], [0.45, '#92400e'], [1, '#451a03']]);
    rrect(ctx, 154, 134, 172, 126, 4); ctx.fill();
    // Vertical palisade logs
    ctx.strokeStyle = 'rgba(40,16,4,0.45)'; ctx.lineWidth = 1.4;
    for (let lx = 166; lx < 322; lx += 12) {
      ctx.beginPath(); ctx.moveTo(lx, 134); ctx.lineTo(lx, 260); ctx.stroke();
      // Pointed log top
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.moveTo(lx - 5, 135); ctx.lineTo(lx, 127); ctx.lineTo(lx + 5, 135); ctx.closePath(); ctx.fill();
    }
    // Upper watchtower
    drawWoodPlank(ctx, 186, 86, 108, 52, '#d97706', '#92400e', '#451a03');
    ctx.strokeStyle = '#291506'; ctx.lineWidth = 1.5; ctx.strokeRect(186, 86, 108, 52);
    // Windows + dark arched gate
    ctx.fillStyle = '#1c0f06';
    rrect(ctx, 200, 100, 18, 22, 3); ctx.fill();
    rrect(ctx, 262, 100, 18, 22, 3); ctx.fill();
    rrect(ctx, 214, 192, 52, 68, 8); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.stroke();
    // Flag fluttering
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(240, 86); ctx.lineTo(240, 36); ctx.stroke();
    const wave = Math.sin(t * 7) * 3;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(240, 38); ctx.lineTo(272, 38 + wave); ctx.lineTo(272, 56 + wave); ctx.lineTo(240, 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d4ed8'; ctx.fillRect(240, 38, 14, 10);

    // Warm rim-lit hit corners
    const HIT = [{ x: 148, y: 122 }, { x: 332, y: 122 }, { x: 118, y: 224 }, { x: 362, y: 224 }];
    HIT.forEach((h, i) => {
      const active = i === (st.playerPos || 0);
      ctx.fillStyle = active ? 'rgba(254,240,138,0.34)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.arc(h.x, h.y + 4, active ? 22 : 14, 0, Math.PI * 2); ctx.fill();
    });

    const pp = HIT[st.playerPos || 0];
    drawPerson3D(ctx, pp.x, pp.y, '#0284c7', 0.9, true, { hat: 'cowboy', vest: '#ef4444' });

    // Attackers with animated glowing flame torches
    (st.attackers || []).forEach((a, ai) => {
      const c = a.corner;
      const frac = (a.step || 0) / 3;
      const start = [{ x: 42, y: 86 }, { x: 438, y: 86 }, { x: 26, y: 248 }, { x: 454, y: 248 }][c];
      const end = HIT[c];
      const ax = start.x + (end.x - start.x) * frac;
      const ay = start.y + (end.y - start.y) * frac;
      drawPerson3D(ctx, ax, ay, '#dc2626', 0.74, true, { facing: c % 2 ? -1 : 1, walk: t * 8 + ai });
      const tx = ax + (c % 2 ? -12 : 12), ty = ay - 14;
      const fg = radFill(ctx, tx, ty, 2, 26, [[0, 'rgba(254,240,138,0.85)'], [0.5, 'rgba(249,115,22,0.38)'], [1, 'rgba(249,115,22,0)']]);
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tx, ty, 26, 0, Math.PI * 2); ctx.fill();
      drawFlame(ctx, tx, ty + 2, 0.5, t, ai * 1.3);
    });

    drawVignette(ctx, 0.25, '30,10,5');
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     5. LION (LN-27) — Velvet Circus Big-Top & Ornate Brass Cage
     ======================================================================== */
  function lion(ctx, st) {
    const t = nowSec();
    // Crimson pleated tent backdrop
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#450a0a'], [0.55, '#7f1d1d'], [1, '#1c1917']]);
    ctx.fillRect(0, 0, VW, VH);
    for (let x = 0; x < VW; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,220,180,0.05)';
      ctx.fillRect(x, 0, 16, VH);
    }
    // Dual warm spotlight cones
    ctx.fillStyle = 'rgba(254,240,138,0.14)';
    ctx.beginPath(); ctx.moveTo(188, 0); ctx.lineTo(292, 0); ctx.lineTo(408, VH); ctx.lineTo(72, VH); ctx.closePath(); ctx.fill();
    // Festoon bulb lights
    for (let x = 24; x < VW; x += 38) {
      const ly = 22 + Math.sin(x * 0.02) * 8;
      ctx.fillStyle = radFill(ctx, x, ly, 1, 10, [[0, 'rgba(254,249,195,0.95)'], [1, 'rgba(251,191,36,0)']]);
      ctx.beginPath(); ctx.arc(x, ly, 10, 0, Math.PI * 2); ctx.fill();
    }

    // Wooden circus floor ring
    ctx.fillStyle = gradFill(ctx, 0, 260, 0, VH, [[0, '#b45309'], [1, '#451a03']]);
    ctx.fillRect(0, 260, VW, 40);
    ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 260, VW, 3);

    // 3-Tier ornate brass lion cage
    ctx.fillStyle = 'rgba(15,23,42,0.68)';
    rrect(ctx, 130, 74, 220, 188, 10); ctx.fill();
    // Vertical glossy brass bars
    for (let x = 138; x <= 342; x += 25.5) {
      ctx.fillStyle = gradFill(ctx, x - 2, 74, x + 3, 74, [[0, '#92400e'], [0.4, '#fef08a'], [1, '#78350f']]);
      ctx.fillRect(x - 2.2, 74, 4.4, 188);
    }
    // Horizontal tier ledges with gold bevels
    [74, 136, 198, 260].forEach((y) => {
      ctx.fillStyle = gradFill(ctx, 128, y - 4, 128, y + 6, [[0, '#fef08a'], [0.45, '#d97706'], [1, '#78350f']]);
      rrect(ctx, 126, y - 4, 228, 9, 4); ctx.fill();
    });

    // Side stand ladders
    [88, 392].forEach((sx) => {
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(sx - 18, 136); ctx.lineTo(sx - 18, 260); ctx.moveTo(sx + 18, 136); ctx.lineTo(sx + 18, 260); ctx.stroke();
    });

    const ROWS_Y = [110, 170, 230];
    // Left & right ringmasters with top hats & chairs
    drawPerson3D(ctx, 88, ROWS_Y[st.leftRow || 0], '#dc2626', 0.9, true, { hat: 'tophat', vest: '#facc15', facing: 1 });
    drawPerson3D(ctx, 392, ROWS_Y[st.rightRow || 0], '#dc2626', 0.9, true, { hat: 'tophat', vest: '#facc15', facing: -1 });

    // Lions with ruffled manes & curling tails
    const XMAP = [164, 214, 266, 316];
    (st.lions || []).forEach((l, li) => {
      const lx = XMAP[clamp(l.x || 0, 0, 3)];
      const ly = ROWS_Y[clamp(l.row || 0, 0, 2)];
      const dir = l.dir || (li % 2 ? 1 : -1);
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath(); ctx.ellipse(lx, ly + 17, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
      // Tail
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx - dir * 10, ly + 4); ctx.quadraticCurveTo(lx - dir * 20, ly - 6 + Math.sin(t * 7 + li) * 4, lx - dir * 18, ly - 12); ctx.stroke();
      // Ruffled mane
      draw3DBall(ctx, lx, ly - 2, 16.5, '#92400e', '#f59e0b');
      // Face
      draw3DBall(ctx, lx + dir * 2, ly - 3, 10.5, '#f59e0b', '#fef08a');
      // Ears
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.arc(lx - 7, ly - 11, 3.8, 0, Math.PI * 2); ctx.arc(lx + 7, ly - 11, 3.8, 0, Math.PI * 2); ctx.fill();
      // Glowing amber eyes + snout
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(lx + dir * 2 - 3.2, ly - 5.5, 1.9, 0, Math.PI * 2); ctx.arc(lx + dir * 2 + 3.2, ly - 5.5, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(lx + dir * 2, ly, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(lx + dir * 2, ly - 1, 1.9, 0, Math.PI * 2); ctx.fill();
    });

    drawVignette(ctx, 0.28, '24,6,6');
    drawHudChip(ctx, st.score, st.misses, st.mode, { darkBg: true, brass: true });
  }

  /* ========================================================================
     6. VERMIN (MT-03) — Sunny Garden Morning & Expressive 3D Moles
     ======================================================================== */
  function vermin(ctx, st) {
    const t = nowSec();
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 128, [[0, '#0ea5e9'], [0.65, '#7dd3fc'], [1, '#e0f2fe']]);
    ctx.fillRect(0, 0, VW, 130);
    drawCloud(ctx, ((t * 8 + 70) % (VW + 120)) - 60, 46, 0.72);
    drawCloud(ctx, ((t * 5 + 320) % (VW + 120)) - 60, 38, 0.56);

    // Distant hedges behind fence
    drawFoliage(ctx, 64, 114, 58, 22);
    drawFoliage(ctx, 240, 110, 72, 24);
    drawFoliage(ctx, 418, 114, 58, 22);

    // Beveled white picket garden fence
    for (let x = 2; x < VW; x += 26) {
      ctx.fillStyle = gradFill(ctx, x, 72, x + 20, 72, [[0, '#ffffff'], [0.65, '#fef3c7'], [1, '#d6d3d1']]);
      ctx.beginPath(); ctx.moveTo(x, 128); ctx.lineTo(x, 80); ctx.lineTo(x + 9.5, 68); ctx.lineTo(x + 19, 80); ctx.lineTo(x + 19, 128); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#e7e5e4'; ctx.fillRect(0, 90, VW, 6); ctx.fillRect(0, 112, VW, 6);

    // Mowed striped emerald lawn
    ctx.fillStyle = gradFill(ctx, 0, 124, 0, VH, [[0, '#4ade80'], [0.6, '#16a34a'], [1, '#14532d']]);
    ctx.fillRect(0, 124, VW, 176);
    for (let i = 0; i < 6; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(i * 80, 124, 80, 176);
      }
    }

    const HOLE_X = [68, 154, 240, 326, 412];
    const ROW_Y = [150, 184, 218, 252];
    // Dirt trails & beveled mole mounds
    HOLE_X.forEach((hx) => {
      ctx.fillStyle = gradFill(ctx, hx - 20, 136, hx + 20, 136, [[0, '#5c3416'], [0.5, '#7c4821'], [1, '#43240d']]);
      rrect(ctx, hx - 20, 136, 40, 128, 18); ctx.fill();
      ctx.fillStyle = '#9a6334';
      ctx.beginPath(); ctx.ellipse(hx, 260, 28, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f1006';
      ctx.beginPath(); ctx.ellipse(hx, 256, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
    });

    // Grass tufts & tiny flowers
    [[26, 156], [112, 232], [198, 174], [284, 244], [368, 168], [454, 218]].forEach(([gx, gy]) => drawGrassTuft(ctx, gx, gy, 0.95));

    // Expressive 3D Moles
    (st.moles || []).forEach((m) => {
      const mx = HOLE_X[m.lane], my = ROW_Y[Math.min(3, m.row)];
      draw3DBall(ctx, mx, my, 15, '#78350f', '#c27a3e');
      // Whiskers
      ctx.strokeStyle = 'rgba(255,248,230,0.65)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx - 8, my + 2); ctx.lineTo(mx - 18, my);
      ctx.moveTo(mx + 8, my + 2); ctx.lineTo(mx + 18, my);
      ctx.stroke();
      // Eyes + pink snout
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(mx - 5, my - 4, 2.2, 0, Math.PI * 2); ctx.arc(mx + 5, my - 4, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(mx - 5.8, my - 4.8, 0.8, 0, Math.PI * 2); ctx.arc(mx + 4.2, my - 4.8, 0.8, 0, Math.PI * 2); ctx.fill();
      draw3DBall(ctx, mx, my + 2.5, 5, '#f43f5e', '#fecdd3');
    });

    // Player gardener with twin glossy steel mallets
    const px = HOLE_X[st.playerPos || 2];
    drawPerson3D(ctx, px, 102, '#f97316', 0.96, true, { hat: 'helmet', hatCol: '#f8fafc', vest: '#ea580c' });
    [-26, 10].forEach((ox) => {
      ctx.fillStyle = '#92400e'; ctx.fillRect(px + ox + 6, 86, 4, 14);
      ctx.fillStyle = gradFill(ctx, px + ox, 76, px + ox, 90, [[0, '#f1f5f9'], [0.5, '#94a3b8'], [1, '#334155']]);
      rrect(ctx, px + ox, 76, 17, 13, 3); ctx.fill();
    });

    if (st.whackFx) {
      drawStarburst(ctx, HOLE_X[st.whackFx.lane], 238, 30, 18, 9, '#fef08a', '#ea580c', 'BONK!', '#7c2d12');
    }

    drawVignette(ctx, 0.16);
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     7. FIRE (FR-27 Wide Screen 1981) — Red-Balcony Burning Building,
        Green Hedges & Flashing Red/Blue Siren Ambulance
     ======================================================================== */
  function fire(ctx, st) {
    const t = nowSec();
    // Dramatic twilight sky kissed with firelight glow
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#0f172a'], [0.46, '#27364d'], [0.78, '#473036'], [1, '#1e293b']]);
    ctx.fillRect(0, 0, VW, VH);

    // Subtle background city silhouettes
    ctx.fillStyle = 'rgba(15,23,42,0.48)';
    [[112, 74, 48], [166, 98, 42], [220, 66, 56], [286, 88, 52], [344, 62, 46]].forEach(([x, h, w]) => {
      ctx.fillRect(x, 266 - h, w, h);
    });

    // Ambient warm fire glow wash radiating across left half
    const fireGlow = radFill(ctx, 64, 72, 12, 195, [
      [0, 'rgba(254,240,138,0.48)'],
      [0.32, 'rgba(249,115,22,0.28)'],
      [0.65, 'rgba(220,38,38,0.12)'],
      [1, 'rgba(220,38,38,0)']
    ]);
    ctx.fillStyle = fireGlow;
    ctx.fillRect(0, 0, 290, 270);

    // Billowing drifting smoke plumes from burning upper floor
    for (let i = 0; i < 6; i++) {
      const sp = ((t * 0.45 + i * 0.18) % 1);
      drawSmokePuff(ctx, 68 + sp * 110 + Math.sin(t * 2 + i) * 10, 42 - sp * 38, 16 + sp * 28, (1 - sp) * 0.42, '71,85,105');
    }

    // Multi-story brick burning building (left, FR-27 iconic look)
    ctx.fillStyle = gradFill(ctx, 0, 24, 76, 266, [[0, '#7c2d12'], [0.4, '#5c3329'], [1, '#292524']]);
    ctx.fillRect(0, 24, 76, 242);
    // Subtle brick courses
    ctx.strokeStyle = 'rgba(0,0,0,0.26)'; ctx.lineWidth = 1;
    for (let r = 28; r < 264; r += 10) {
      ctx.beginPath(); ctx.moveTo(0, r); ctx.lineTo(76, r); ctx.stroke();
    }
    // Parapet roofline
    ctx.fillStyle = '#44403c'; ctx.fillRect(0, 18, 82, 9);
    // 4 stories of arched glowing windows & iconic RED BALCONIES
    for (let i = 0; i < 4; i++) {
      const wy = 46 + i * 52;
      // Glowing interior window
      ctx.fillStyle = i === 0
        ? gradFill(ctx, 18, wy, 18, wy + 28, [[0, '#fef08a'], [0.6, '#f97316'], [1, '#b91c1c']])
        : (i === 1 ? '#fb923c' : '#fde68a');
      rrect(ctx, 18, wy, 28, 30, 4); ctx.fill();
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1.6; ctx.stroke();
      // Window mullions
      ctx.beginPath(); ctx.moveTo(32, wy); ctx.lineTo(32, wy + 30); ctx.moveTo(18, wy + 15); ctx.lineTo(46, wy + 15); ctx.stroke();
      // Iconic FR-27 Red Balcony extending right
      ctx.fillStyle = gradFill(ctx, 0, wy + 24, 0, wy + 34, [[0, '#ef4444'], [1, '#991b1b']]);
      ctx.fillRect(0, wy + 26, 86, 5);
      // Red wrought-iron railing
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
      ctx.strokeRect(10, wy + 14, 72, 12);
      for (let rx = 20; rx < 82; rx += 12) {
        ctx.beginPath(); ctx.moveTo(rx, wy + 14); ctx.lineTo(rx, wy + 26); ctx.stroke();
      }
    }

    // Roaring layered flames bursting from top floor & roof
    drawFlame(ctx, 76, 62, 1.32, t, 0);
    drawFlame(ctx, 44, 34, 0.95, t, 1.4);
    drawFlame(ctx, 94, 74, 0.8, t, 2.3);
    // Floating embers
    for (let i = 0; i < 8; i++) {
      const ep = (t * 0.9 + i * 0.13) % 1;
      const ex = 62 + ep * 88 + Math.sin(t * 6 + i * 2) * 8;
      const ey = 72 - ep * 66;
      ctx.fillStyle = `rgba(254,240,138,${1 - ep})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.7 + (1 - ep) * 1.4, 0, Math.PI * 2); ctx.fill();
    }

    // Asphalt road + dashed center line
    ctx.fillStyle = gradFill(ctx, 0, 266, 0, VH, [[0, '#1e293b'], [1, '#090d16']]);
    ctx.fillRect(0, 266, VW, 34);
    ctx.fillStyle = '#64748b'; ctx.fillRect(0, 264, VW, 4);
    ctx.fillStyle = '#facc15';
    for (let x = 18; x < VW; x += 56) ctx.fillRect(x, 282, 28, 3);

    // Iconic FR-27 Green Hedges along bottom row under the 3 bounce marks
    [[116, 255, 28, 12], [178, 256, 30, 11], [240, 255, 32, 12], [302, 256, 30, 11], [358, 255, 26, 12]].forEach(([hx, hy, rx, ry]) => {
      drawFoliage(ctx, hx, hy, rx, ry, '#4ade80', '#16a34a', '#052e16');
    });

    // 3 Subtle glowing red bounce marks
    const TX = [145, 240, 335];
    TX.forEach((bx, bi) => {
      ctx.fillStyle = bi === (st.trampPos || 0) ? 'rgba(248,113,113,0.9)' : 'rgba(220,38,38,0.45)';
      rrect(ctx, bx - 14, 259, 28, 5, 2.5); ctx.fill();
    });

    // Iconic rounded Vintage Ambulance (right) with flashing RED/BLUE siren
    const sirenRed = Math.floor(t * 7) % 2 === 0;
    const sirenCol = sirenRed ? 'rgba(239,68,68,' : 'rgba(59,130,246,';
    // Volumetric siren glow cone
    const sg = radFill(ctx, 418, 178, 4, 88, [[0, sirenCol + '0.85)'], [0.45, sirenCol + '0.26)'], [1, sirenCol + '0)']]);
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(418, 178, 88, 0, Math.PI * 2); ctx.fill();
    // Ambulance body
    ctx.fillStyle = gradFill(ctx, 384, 184, 384, 248, [[0, '#ffffff'], [0.6, '#f1f5f9'], [1, '#cbd5e1']]);
    rrect(ctx, 384, 186, 86, 58, 14); ctx.fill();
    // Red stripe + crisp red cross emblem
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(384, 224, 86, 8);
    ctx.fillRect(422, 195, 8, 22);
    ctx.fillRect(415, 202, 22, 8);
    // Windshield cabin hint
    ctx.fillStyle = gradFill(ctx, 386, 192, 404, 214, [[0, '#7dd3fc'], [1, '#1e3a8a']]);
    rrect(ctx, 386, 193, 18, 19, 4); ctx.fill();
    // Flashing dual roof beacon
    ctx.fillStyle = sirenRed ? '#ef4444' : '#7f1d1d';
    rrect(ctx, 408, 178, 10, 8, 3); ctx.fill();
    ctx.fillStyle = !sirenRed ? '#3b82f6' : '#1e3a8a';
    rrect(ctx, 419, 178, 10, 8, 3); ctx.fill();
    // Headlight beam left
    ctx.fillStyle = gradFill(ctx, 384, 228, 326, 248, [[0, 'rgba(254,249,195,0.45)'], [1, 'rgba(254,249,195,0)']]);
    ctx.beginPath(); ctx.moveTo(384, 226); ctx.lineTo(318, 216); ctx.lineTo(318, 256); ctx.lineTo(384, 236); ctx.closePath(); ctx.fill();
    // Wheels with chrome hubs
    [404, 448].forEach((wx) => {
      draw3DBall(ctx, wx, 249, 12, '#0f172a', '#475569');
      draw3DBall(ctx, wx, 249, 5, '#94a3b8', '#ffffff');
    });

    // Trampoline + twin helmeted firefighters
    const tx = TX[st.trampPos || 0];
    ctx.fillStyle = gradFill(ctx, tx - 32, 208, tx - 32, 218, [[0, '#ffffff'], [1, '#cbd5e1']]);
    rrect(ctx, tx - 30, 210, 60, 8, 4); ctx.fill();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.6; ctx.stroke();
    drawPerson3D(ctx, tx - 38, 216, '#ef4444', 0.8, true, { hat: 'fire', facing: 1 });
    drawPerson3D(ctx, tx + 38, 216, '#ef4444', 0.8, true, { hat: 'fire', facing: -1 });

    // Falling victims along exact bounce arc
    const ARC = [
      { x: 78, y: 74 }, { x: 108, y: 98 }, { x: 145, y: 174 }, { x: 168, y: 130 }, { x: 192, y: 92 }, { x: 218, y: 128 }, { x: 240, y: 174 },
      { x: 264, y: 130 }, { x: 288, y: 92 }, { x: 312, y: 128 }, { x: 335, y: 174 }, { x: 362, y: 140 }, { x: 394, y: 178 }
    ];
    (st.victims || []).forEach((v) => {
      const p = ARC[v.step];
      if (p) drawPerson3D(ctx, p.x, p.y, '#38bdf8', 0.66, true, { hair: '#451a03' });
    });
    if (st.splat) {
      drawStarburst(ctx, TX[st.splat.pos || 0], 250, 28, 17, 9, '#fef08a', '#dc2626', 'MISS!', '#991b1b');
    }

    drawVignette(ctx, 0.25, '16,8,12');
    drawHudChip(ctx, st.score, st.misses, st.mode, { darkBg: true });
  }

  /* ========================================================================
     8. BALL (AC-01) — Velvet Vaudeville Stage & Jewel-Toned Spheres
     ======================================================================== */
  function ball(ctx, st) {
    const t = nowSec();
    // Theater velvet backdrop
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#312e81'], [0.55, '#1e1b4b'], [1, '#0f172a']]);
    ctx.fillRect(0, 0, VW, VH);
    // Side pleated curtains
    [0, VW - 44].forEach((cx) => {
      ctx.fillStyle = gradFill(ctx, cx, 0, cx + 44, 0, [[0, '#4c0519'], [0.5, '#881337'], [1, '#4c0519']]);
      ctx.fillRect(cx, 0, 44, 250);
    });
    // Sweeping spotlight cone
    const sp = radFill(ctx, 240, 146, 18, 224, [[0, 'rgba(254,240,138,0.28)'], [0.6, 'rgba(254,240,138,0.06)'], [1, 'rgba(254,240,138,0)']]);
    ctx.fillStyle = sp; ctx.fillRect(0, 0, VW, VH);
    // Floating stage dust motes
    for (let i = 0; i < 12; i++) {
      const mx = 110 + ((i * 37 + t * 8) % 260);
      const my = 40 + ((i * 29 + Math.sin(t + i) * 18) % 190);
      ctx.fillStyle = 'rgba(254,249,195,0.38)';
      ctx.beginPath(); ctx.arc(mx, my, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    // Polished hardwood stage floor
    drawWoodPlank(ctx, 0, 250, VW, 50, '#d97706', '#92400e', '#451a03');
    ctx.fillStyle = 'rgba(254,240,138,0.18)';
    ctx.beginPath(); ctx.ellipse(240, 258, 120, 12, 0, 0, Math.PI * 2); ctx.fill();

    const ARCS = [
      { rx: 132, ry: 132, cy: 196, col: '#f43f5e', hi: '#fecdd3' },
      { rx: 92, ry: 100, cy: 196, col: '#38bdf8', hi: '#e0f2fe' },
      { rx: 54, ry: 68, cy: 196, col: '#facc15', hi: '#fef9c3' }
    ];
    ARCS.forEach((a) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(240, a.cy, a.rx, a.ry, 0, Math.PI, 0); ctx.stroke();
      ctx.setLineDash([]);
    });
    // Jewel-toned glossy balls
    (st.balls || []).forEach((b) => {
      const a = ARCS[b.arc];
      const ang = Math.PI * (1 - b.pos / 6);
      const bx = 240 + Math.cos(ang) * a.rx;
      const by = a.cy - Math.sin(ang) * a.ry;
      ctx.fillStyle = radFill(ctx, bx, by, 2, 18, [[0, a.hi + '66'], [1, 'rgba(255,255,255,0)']]);
      ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill();
      draw3DBall(ctx, bx, by, 11.5, a.col, a.hi, 'rgba(255,255,255,0.35)');
    });

    // Charismatic bowler-hatted juggler
    const ARM_L = [108, 148, 186], ARM_R = [372, 332, 294];
    const ap = st.armPos || 0;
    drawPerson3D(ctx, 240, 212, '#e2e8f0', 1.24, false, { hat: 'bowler', vest: '#dc2626', pants: '#0f172a' });
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(220, 214); ctx.lineTo(ARM_L[ap], 196);
    ctx.moveTo(260, 214); ctx.lineTo(ARM_R[ap], 196);
    ctx.stroke();
    draw3DBall(ctx, ARM_L[ap], 194, 8.8, '#f59e0b', '#fef08a');
    draw3DBall(ctx, ARM_R[ap], 194, 8.8, '#f59e0b', '#fef08a');

    if (st.crash) {
      drawStarburst(ctx, st.crash.side < 0 ? 92 : 388, 240, 32, 20, 9, '#fecdd3', '#be123c', 'DROP!', '#881337');
    }

    drawVignette(ctx, 0.28, '10,8,28');
    drawHudChip(ctx, st.score, st.misses, st.mode, { darkBg: true, brass: true });
  }

  /* ========================================================================
     9. TURTLE BRIDGE (TL-28) — Tropical River Gorge & Hex-Shell Turtles
     ======================================================================== */
  function turtleBridge(ctx, st) {
    const t = nowSec();
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 180, [[0, '#0284c7'], [0.6, '#7dd3fc'], [1, '#e0f2fe']]);
    ctx.fillRect(0, 0, VW, 180);
    drawCloud(ctx, ((t * 7 + 80) % (VW + 120)) - 60, 56, 0.8);
    drawCloud(ctx, ((t * 5 + 310) % (VW + 120)) - 60, 74, 0.58);

    // Distant mountain range
    ctx.fillStyle = 'rgba(56,189,248,0.45)';
    ctx.beginPath(); ctx.moveTo(60, 178); ctx.lineTo(154, 114); ctx.lineTo(240, 178); ctx.lineTo(318, 122); ctx.lineTo(410, 178); ctx.closePath(); ctx.fill();

    // Sparkling turquoise river
    ctx.fillStyle = gradFill(ctx, 0, 178, 0, VH, [[0, '#0ea5e9'], [0.4, '#0369a1'], [1, '#082f49']]);
    ctx.fillRect(0, 178, VW, 122);
    ctx.strokeStyle = 'rgba(224,242,254,0.42)'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const wx = ((i * 76 + t * 22) % (VW + 80)) - 40;
      ctx.beginPath(); ctx.moveTo(wx, 198 + (i % 3) * 26); ctx.lineTo(wx + 32, 198 + (i % 3) * 26); ctx.stroke();
    }

    // Terracotta cliffs with layered rocky bevels & lush turf caps
    [[0, 86], [394, 86]].forEach(([cx, cw]) => {
      ctx.fillStyle = gradFill(ctx, cx, 110, cx + cw, VH, [[0, '#b45309'], [0.5, '#78350f'], [1, '#451a03']]);
      ctx.fillRect(cx, 112, cw, 188);
      // Rock stratum
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(cx, 152, cw, 10); ctx.fillRect(cx, 206, cw, 12);
      // Overhanging green grass cap
      ctx.fillStyle = gradFill(ctx, cx, 100, cx, 122, [[0, '#4ade80'], [1, '#15803d']]);
      rrect(ctx, cx - 4, 102, cw + 8, 20, 8); ctx.fill();
    });
    drawGrassTuft(ctx, 22, 104, 0.9);
    drawGrassTuft(ctx, 464, 104, 0.9);

    const PX = [56, 118, 178, 240, 302, 362, 424];
    // Receiver waving on right cliff
    drawPerson3D(ctx, 446, 79, '#f43f5e', 0.86, true, { facing: -1, hat: 'cap' });

    // 5 Domed 3D Turtles with hex-pattern shells & diving ripples
    for (let i = 0; i < 5; i++) {
      const tx = PX[i + 1], state = (st.turtles || [])[i] || 0;
      const ty = state === 2 ? 218 : (state === 1 ? 192 : 179 + Math.sin(t * 2.5 + i) * 1.5);
      // Concentric water ripple ring
      ctx.strokeStyle = 'rgba(224,242,254,0.48)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(tx, 184, 22 + (state === 1 ? 4 : 0), 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.translate(tx, ty);
      if (state === 2) ctx.rotate(0.45);
      // Domed shell
      draw3DBall(ctx, 0, -4, 17.5, '#15803d', '#86efac');
      ctx.strokeStyle = 'rgba(5,46,22,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.stroke();
      // Turtle head & legs
      draw3DBall(ctx, 19, -5, 6.2, '#22c55e', '#bbf7d0');
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(21, -7, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Leaping orange fish below
      if ((st.fish || [])[i]) {
        const fy = 240 + Math.sin(t * 5 + i) * 4;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.moveTo(tx - 10, fy + 6); ctx.lineTo(tx, fy); ctx.lineTo(tx - 10, fy - 6); ctx.closePath(); ctx.fill();
        draw3DBall(ctx, tx + 2, fy, 7.5, '#f97316', '#fed7aa');
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(tx + 5, fy - 2, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Courier with parcel box
    if (st.splash) {
      drawStarburst(ctx, PX[st.splash.pos], 162, 30, 18, 9, '#e0f2fe', '#0284c7', 'SPLASH!', '#0c4a6e');
    } else {
      const p = st.pos || 0;
      const py = (p === 0 || p === 6) ? 79 : 138;
      drawPerson3D(ctx, PX[p], py, '#facc15', 0.88, !!st.carrying, { facing: 1, hat: 'cap' });
      if (st.carrying) {
        drawWoodPlank(ctx, PX[p] + 4, py - 24, 18, 13, '#fcd34d', '#d97706', '#78350f');
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.strokeRect(PX[p] + 4, py - 24, 18, 13);
      }
    }

    drawVignette(ctx, 0.16);
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     10. HELMET (CN-07) — Bright Construction Site & Metallic Tools
     ======================================================================== */
  function helmet(ctx, st) {
    const t = nowSec();
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 260, [[0, '#0ea5e9'], [0.55, '#7dd3fc'], [1, '#e0f2fe']]);
    ctx.fillRect(0, 0, VW, 260);
    drawCloud(ctx, ((t * 6 + 110) % (VW + 120)) - 60, 52, 0.72);
    drawCloud(ctx, ((t * 4 + 340) % (VW + 120)) - 60, 74, 0.56);

    // Distant yellow steel crane silhouette
    ctx.strokeStyle = 'rgba(202,138,4,0.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(186, 254); ctx.lineTo(186, 46); ctx.lineTo(318, 46); ctx.stroke();

    // Layered pine trees right
    [[416, 152, 34, 72], [452, 160, 32, 62]].forEach(([px, py, rw, rh]) => {
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.moveTo(px - rw, py); ctx.lineTo(px, py - rh); ctx.lineTo(px + rw, py); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.moveTo(px - rw * 0.8, py - rh * 0.35); ctx.lineTo(px, py - rh); ctx.lineTo(px + rw * 0.8, py - rh * 0.35); ctx.closePath(); ctx.fill();
    });

    // Building under construction left
    ctx.fillStyle = gradFill(ctx, 0, 0, 48, 0, [[0, '#78350f'], [0.6, '#b45309'], [1, '#d97706']]);
    ctx.fillRect(0, 44, 48, 212);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
    for (let y = 54; y < 252; y += 12) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(48, y); ctx.stroke(); }
    // Left doorway
    ctx.fillStyle = '#e2e8f0'; rrect(ctx, 8, 206, 28, 50, 4); ctx.fill();

    // Corrugated tool shed right with warm open door glow
    ctx.fillStyle = gradFill(ctx, 392, 146, 480, 256, [[0, '#64748b'], [0.55, '#334155'], [1, '#1e293b']]);
    ctx.beginPath(); ctx.moveTo(392, 166); ctx.lineTo(480, 140); ctx.lineTo(480, 258); ctx.lineTo(392, 258); ctx.closePath(); ctx.fill();
    if (st.doorOpen) {
      ctx.fillStyle = radFill(ctx, 426, 226, 6, 46, [[0, 'rgba(254,240,138,0.85)'], [1, 'rgba(254,240,138,0)']]);
      ctx.beginPath(); ctx.arc(426, 226, 46, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = st.doorOpen ? '#fef08a' : '#0f172a';
    rrect(ctx, 408, 198, 36, 56, 4); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6; ctx.stroke();

    // Construction earth road + curb hazard strip
    ctx.fillStyle = gradFill(ctx, 0, 254, 0, VH, [[0, '#b45309'], [0.45, '#78350f'], [1, '#3b1806']]);
    ctx.fillRect(0, 254, VW, 46);
    for (let x = 0; x < VW; x += 36) {
      ctx.fillStyle = (x / 36) % 2 === 0 ? '#facc15' : '#1e293b';
      ctx.fillRect(x, 254, 36, 5);
    }

    const PX = [64, 126, 184, 242, 300, 358, 418], TY = [66, 114, 162, 210];
    // Detailed metallic falling tools
    (st.tools || []).forEach((tool, ti) => {
      const tx = PX[tool.lane + 1], ty = TY[tool.row];
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.sin(t * 6 + ti) * 0.35 + tool.row * 0.4);
      if (tool.kind === 0) {
        // Steel Hammer
        ctx.fillStyle = '#92400e'; rrect(ctx, -2.5, -4, 5, 16, 2); ctx.fill();
        ctx.fillStyle = gradFill(ctx, -9, -11, 9, -2, [[0, '#f8fafc'], [0.5, '#64748b'], [1, '#1e293b']]);
        rrect(ctx, -10, -11, 20, 8, 2); ctx.fill();
      } else if (tool.kind === 1) {
        // Red Oilcan / Toolbox
        ctx.fillStyle = gradFill(ctx, -9, -7, 9, 9, [[0, '#fca5a5'], [0.4, '#dc2626'], [1, '#7f1d1d']]);
        rrect(ctx, -9, -6, 18, 13, 3); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.fillRect(-4, -10, 8, 4);
      } else {
        // Blue Paint Bucket
        ctx.fillStyle = gradFill(ctx, -8, -8, 8, 9, [[0, '#bae6fd'], [0.5, '#0284c7'], [1, '#0c4a6e']]);
        rrect(ctx, -8, -7, 16, 15, 3); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-9, -8, 18, 3);
      }
      ctx.restore();
    });

    // Hard-hatted worker
    const wp = st.bonk ? st.bonk.pos : (st.pos || 0);
    drawPerson3D(ctx, PX[wp], 226, '#0284c7', 0.94, !!st.bonk, { hat: 'helmet', hatCol: '#facc15', pants: '#1e3a8a', facing: 1 });

    if (st.bonk) {
      drawStarburst(ctx, PX[wp], 190, 28, 17, 9, '#fef08a', '#dc2626', 'BONK!', '#991b1b');
    }

    drawVignette(ctx, 0.16);
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     11. EGG (EG-26, 1981) — Cozy Farmhouse Barnyard, 4 Wooden Coops & Wolf
     ======================================================================== */
  function drawHen(ctx, x, y, facing, color, t, phase) {
    const bob = Math.sin(t * 3.4 + phase) * 1.4;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(facing, 1);
    // Shaded body
    ctx.fillStyle = radFill(ctx, -4, -6, 2, 16, [[0, '#fff7ed'], [0.55, color], [1, '#78350f']]);
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
    // Tail feathers
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(-20, -10); ctx.lineTo(-17, 3); ctx.closePath(); ctx.fill();
    // Head + red comb
    draw3DBall(ctx, 10, -8, 7.5, color, '#fff7ed');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(9, -15.5, 3, 0, Math.PI * 2); ctx.arc(12.5, -14.5, 2.6, 0, Math.PI * 2); ctx.fill();
    // Amber beak & eye
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(16, -9); ctx.lineTo(22, -7); ctx.lineTo(16, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(12.5, -9, 1.3, 0, Math.PI * 2); ctx.fill();
    // Wing detail
    ctx.strokeStyle = 'rgba(120,53,15,0.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-1, 1, 7, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }

  function drawCoop(ctx, x, y, w, h, alignRight) {
    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    rrect(ctx, x + 3, y + 6, w, h, 4); ctx.fill();
    // Timber wall
    drawWoodPlank(ctx, x, y, w, h, '#e8b982', '#b8763c', '#6e3d16');
    ctx.strokeStyle = '#5a2d0c'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
    // Shingled sloped roof
    ctx.fillStyle = gradFill(ctx, x, y - 16, x, y + 4, [[0, '#b91c1c'], [0.6, '#7f1d1d'], [1, '#450a0a']]);
    ctx.beginPath();
    if (alignRight) {
      ctx.moveTo(x - 6, y + 4); ctx.lineTo(x + w + 8, y - 14); ctx.lineTo(x + w + 8, y + 4);
    } else {
      ctx.moveTo(x - 8, y - 14); ctx.lineTo(x + w + 6, y + 4); ctx.lineTo(x - 8, y + 4);
    }
    ctx.closePath(); ctx.fill();
    // Golden straw nest
    const nx = alignRight ? x + 22 : x + w - 22;
    ctx.fillStyle = gradFill(ctx, nx - 18, y + h - 8, nx + 18, y + h, [[0, '#fde68a'], [1, '#b45309']]);
    ctx.beginPath(); ctx.ellipse(nx, y + h - 3, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  function egg(ctx, st) {
    const t = nowSec();
    // Golden sunlit barnyard sky
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 178, [[0, '#38bdf8'], [0.55, '#bae6fd'], [1, '#fef3c7']]);
    ctx.fillRect(0, 0, VW, 180);
    // Warm sunbeams top-right
    ctx.fillStyle = 'rgba(254,249,195,0.18)';
    ctx.beginPath(); ctx.moveTo(320, 0); ctx.lineTo(440, 0); ctx.lineTo(260, 220); ctx.lineTo(140, 220); ctx.closePath(); ctx.fill();

    drawCloud(ctx, ((t * 6 + 60) % (VW + 120)) - 60, 44, 0.72);
    drawCloud(ctx, ((t * 4.5 + 310) % (VW + 120)) - 60, 56, 0.62);

    // Distant rolling hills + cozy red barn silhouette
    ctx.fillStyle = gradFill(ctx, 0, 134, 0, 198, [[0, '#4ade80'], [1, '#15803d']]);
    ctx.beginPath(); ctx.moveTo(0, 178); ctx.quadraticCurveTo(130, 128, 250, 174); ctx.quadraticCurveTo(370, 126, VW, 178); ctx.lineTo(VW, 200); ctx.lineTo(0, 200); ctx.closePath(); ctx.fill();
    // Distant barn
    ctx.fillStyle = '#b91c1c'; rrect(ctx, 210, 128, 60, 38, 2); ctx.fill();
    ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.moveTo(204, 130); ctx.lineTo(240, 108); ctx.lineTo(276, 130); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.6;
    ctx.strokeRect(228, 144, 24, 22);
    ctx.beginPath(); ctx.moveTo(228, 144); ctx.lineTo(252, 166); ctx.moveTo(252, 144); ctx.lineTo(228, 166); ctx.stroke();

    // Lush sunlit barnyard meadow
    ctx.fillStyle = gradFill(ctx, 0, 176, 0, VH, [[0, '#4ade80'], [0.45, '#22c55e'], [1, '#14532d']]);
    ctx.fillRect(0, 176, VW, 124);
    // Warm dirt yard oval under the wolf
    ctx.fillStyle = gradFill(ctx, 180, 228, 300, 276, [[0, '#fde68a'], [1, '#a16207']]);
    ctx.globalAlpha = 0.42;
    ctx.beginPath(); ctx.ellipse(240, 256, 104, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // 4 Chicken Coops (0 TL, 1 TR, 2 BL, 3 BR)
    drawCoop(ctx, 0, 82, 82, 42, false);
    drawCoop(ctx, 398, 82, 82, 42, true);
    drawCoop(ctx, 0, 172, 82, 42, false);
    drawCoop(ctx, 398, 172, 82, 42, true);

    // Classic peeking rooster in top-left house window when st.rooster is true
    if (st.rooster) {
      ctx.save();
      ctx.fillStyle = '#451a03'; rrect(ctx, 118, 48, 32, 34, 6); ctx.fill();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.stroke();
      drawHen(ctx, 134, 70, 1, '#f97316', t, 0.2);
      if (st.blinkOn !== false) {
        ctx.fillStyle = 'rgba(120,53,15,0.86)';
        rrect(ctx, 110, 86, 48, 15, 7); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.font = '800 8.5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('½ MISS', 134, 94);
      }
      ctx.restore();
    }

    // 4 Shaded hens
    drawHen(ctx, 52, 110, 1, '#fef3c7', t, 0);
    drawHen(ctx, 428, 110, -1, '#fbbf24', t, 1.3);
    drawHen(ctx, 52, 200, 1, '#f59e0b', t, 2.4);
    drawHen(ctx, 428, 200, -1, '#fed7aa', t, 3.6);

    // 4 Slanted wooden egg chutes
    const CHUTES = [
      [{ x: 76, y: 112 }, { x: 100, y: 124 }, { x: 124, y: 136 }, { x: 148, y: 148 }, { x: 170, y: 162 }], // 0 TL
      [{ x: 404, y: 112 }, { x: 380, y: 124 }, { x: 356, y: 136 }, { x: 332, y: 148 }, { x: 310, y: 162 }], // 1 TR
      [{ x: 76, y: 202 }, { x: 100, y: 214 }, { x: 124, y: 226 }, { x: 148, y: 238 }, { x: 170, y: 250 }], // 2 BL
      [{ x: 404, y: 202 }, { x: 380, y: 214 }, { x: 356, y: 226 }, { x: 332, y: 238 }, { x: 310, y: 250 }]  // 3 BR
    ];
    CHUTES.forEach((pts) => {
      const a = pts[0], b = pts[4];
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y + 8); ctx.lineTo(b.x, b.y + 8); ctx.stroke();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y + 7); ctx.lineTo(b.x, b.y + 7); ctx.stroke();
    });

    // Rolling speckled 3D eggs
    (st.eggs || []).forEach((eg) => {
      const ch = CHUTES[clamp(eg.chute || 0, 0, 3)];
      const step = clamp(eg.step || 0, 0, 4);
      const pt = ch[step];
      const ang = (eg.chute % 2 === 0 ? 1 : -1) * step * 0.65;
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 7, 7, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.fillStyle = radFill(ctx, -3, -4, 1, 10, [[0, '#ffffff'], [0.65, '#fef3c7'], [1, '#d6c1a3']]);
      ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 8.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,0.28)'; ctx.lineWidth = 0.8; ctx.stroke();
      // Subtle speckles
      ctx.fillStyle = 'rgba(180,83,9,0.45)';
      ctx.beginPath(); ctx.arc(-2, -1, 1, 0, Math.PI * 2); ctx.arc(2.2, 2, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Dimensional Wolf holding a woven wicker basket at `pos` (0..3)
    const pos = clamp(st.pos || 0, 0, 3);
    const faceRight = pos === 1 || pos === 3;
    const reachHigh = pos === 0 || pos === 1;
    const wolfX = faceRight ? 266 : 214;
    const wolfY = 212;
    const basketX = faceRight ? 304 : 176;
    const basketY = reachHigh ? 168 : 244;

    ctx.save();
    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(wolfX, 266, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    // Tail
    const dir = faceRight ? 1 : -1;
    ctx.fillStyle = gradFill(ctx, wolfX - dir * 32, 224, wolfX - dir * 10, 240, [[0, '#64748b'], [1, '#1e293b']]);
    ctx.beginPath(); ctx.ellipse(wolfX - dir * 24, 232, 18, 7, dir * -0.45, 0, Math.PI * 2); ctx.fill();
    // Legs
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 8.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wolfX - 9, 234); ctx.lineTo(wolfX - 13, 262); ctx.moveTo(wolfX + 9, 234); ctx.lineTo(wolfX + 13, 262); ctx.stroke();
    // Sweater torso
    ctx.fillStyle = gradFill(ctx, wolfX - 16, 198, wolfX + 16, 238, [[0, '#f87171'], [0.55, '#dc2626'], [1, '#7f1d1d']]);
    rrect(ctx, wolfX - 15, 200, 30, 38, 10); ctx.fill();
    // Reaching arms to basket
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(wolfX + dir * 10, 210); ctx.lineTo(basketX - dir * 10, basketY); ctx.stroke();
    // Wolf head
    draw3DBall(ctx, wolfX, 186, 16, '#475569', '#94a3b8');
    // Pointed ears
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.moveTo(wolfX - 12, 178); ctx.lineTo(wolfX - 18, 162); ctx.lineTo(wolfX - 3, 173); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(wolfX + 12, 178); ctx.lineTo(wolfX + 18, 162); ctx.lineTo(wolfX + 3, 173); ctx.closePath(); ctx.fill();
    // Snout & nose
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.ellipse(wolfX + dir * 13, 188, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(wolfX + dir * 21, 186, 3.2, 0, Math.PI * 2); ctx.fill();
    // Expressive eyes
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(wolfX + dir * 5, 181, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(wolfX + dir * 6, 181, 1.5, 0, Math.PI * 2); ctx.fill();

    // Woven wicker basket
    ctx.fillStyle = gradFill(ctx, basketX - 18, basketY - 8, basketX + 18, basketY + 12, [[0, '#fcd34d'], [0.55, '#b45309'], [1, '#451a03']]);
    ctx.beginPath(); ctx.moveTo(basketX - 19, basketY - 6); ctx.lineTo(basketX + 19, basketY - 6); ctx.lineTo(basketX + 13, basketY + 12); ctx.lineTo(basketX - 13, basketY + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let bx = basketX - 12; bx <= basketX + 12; bx += 6) { ctx.moveTo(bx, basketY - 6); ctx.lineTo(bx * 0.999, basketY + 12); }
    ctx.moveTo(basketX - 16, basketY + 2); ctx.lineTo(basketX + 16, basketY + 2);
    ctx.stroke();
    // Basket rim
    ctx.fillStyle = '#d97706'; rrect(ctx, basketX - 21, basketY - 9, 42, 5, 2.5); ctx.fill();
    ctx.restore();

    // Lush foreground bushes & grass tufts
    drawFoliage(ctx, 48, 286, 46, 20, '#86efac', '#16a34a', '#052e16');
    drawFoliage(ctx, 434, 286, 48, 20, '#86efac', '#16a34a', '#052e16');
    drawGrassTuft(ctx, 118, 280, 1.1);
    drawGrassTuft(ctx, 362, 280, 1.1);

    // Cracked egg & peeking chick on miss!
    if (st.crack) {
      const cx = st.crack.side === 'right' ? 326 : 154;
      const cy = 266;
      drawStarburst(ctx, cx, cy - 10, 26, 16, 8, '#fef08a', '#d97706', '', '#451a03');
      // Tiny yellow chick head
      draw3DBall(ctx, cx, cy - 14, 7.5, '#facc15', '#fef9c3');
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(cx + 6, cy - 14); ctx.lineTo(cx + 11, cy - 12); ctx.lineTo(cx + 6, cy - 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(cx + 2, cy - 15, 1.2, 0, Math.PI * 2); ctx.fill();
    }

    drawVignette(ctx, 0.16, '20,30,10');
    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     12. FLAGMAN (FL-02, 1980) — Sunlit Coastal Boardwalk & Striped Sailor
     ======================================================================== */
  function flagman(ctx, st) {
    const t = nowSec();
    const active = typeof st.activeFlag === 'number' ? st.activeFlag : -1;

    // Crisp coastal sky
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 184, [[0, '#0284c7'], [0.55, '#7dd3fc'], [1, '#e0f2fe']]);
    ctx.fillRect(0, 0, VW, 184);
    drawCloud(ctx, ((t * 6 + 60) % (VW + 120)) - 60, 52, 0.8);
    drawCloud(ctx, ((t * 4.5 + 310) % (VW + 120)) - 60, 68, 0.58);

    // Distant sailboat & lighthouse on horizon
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(116, 174); ctx.lineTo(126, 148); ctx.lineTo(132, 174); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(114, 174, 22, 4);
    // Tiny striped lighthouse right
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(366, 142, 12, 34);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(366, 150, 12, 6); ctx.fillRect(366, 162, 12, 6);
    ctx.fillStyle = '#fef08a'; ctx.fillRect(368, 136, 8, 6);

    // Ocean band
    ctx.fillStyle = gradFill(ctx, 0, 178, 0, 224, [[0, '#0ea5e9'], [1, '#0c4a6e']]);
    ctx.fillRect(0, 178, VW, 46);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const wx = ((i * 80 + t * 20) % (VW + 60)) - 30;
      ctx.beginPath(); ctx.moveTo(wx, 190 + (i % 2) * 14); ctx.lineTo(wx + 34, 190 + (i % 2) * 14); ctx.stroke();
    }

    // Coastal wooden boardwalk deck
    drawWoodPlank(ctx, 0, 222, VW, 78, '#d49a5d', '#a46932', '#522c0d');
    // Rope railing posts
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
    for (let rx = 44; rx < VW; rx += 98) {
      ctx.beginPath(); ctx.moveTo(rx, 200); ctx.lineTo(rx, 226); ctx.stroke();
    }
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 204);
    for (let rx = 44; rx <= VW + 50; rx += 98) ctx.quadraticCurveTo(rx - 49, 212, rx, 204);
    ctx.stroke();

    // Left classic 1-2-3-4 glowing indicator lamps column
    ctx.fillStyle = gradFill(ctx, 22, 68, 66, 266, [[0, 'rgba(30,41,59,0.88)'], [1, 'rgba(15,23,42,0.92)']]);
    rrect(ctx, 20, 68, 48, 196, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(253,230,138,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    const lampCols = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981'];
    const lampHis = ['#fca5a5', '#93c5fd', '#fde68a', '#6ee7b7'];
    for (let i = 0; i < 4; i++) {
      const ly = 96 + i * 46;
      const lit = active === i;
      if (lit) {
        ctx.fillStyle = radFill(ctx, 44, ly, 4, 24, [[0, lampHis[i] + 'aa'], [1, 'rgba(255,255,255,0)']]);
        ctx.beginPath(); ctx.arc(44, ly, 24, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = lit
        ? radFill(ctx, 41, ly - 3, 2, 16, [[0, '#ffffff'], [0.45, lampCols[i]], [1, '#0f172a']])
        : radFill(ctx, 41, ly - 3, 2, 16, [[0, '#475569'], [1, '#0f172a']]);
      ctx.beginPath(); ctx.arc(44, ly, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? '#ffffff' : 'rgba(226,232,240,0.45)';
      ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 44, ly + 0.5);
    }

    // Right glowing countdown bar column
    const frac = clamp(typeof st.timerFrac === 'number' ? st.timerFrac : 1, 0, 1);
    ctx.fillStyle = gradFill(ctx, 412, 68, 456, 266, [[0, 'rgba(30,41,59,0.88)'], [1, 'rgba(15,23,42,0.92)']]);
    rrect(ctx, 412, 68, 48, 196, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(253,230,138,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    const totalBars = 10;
    const litBars = Math.ceil(frac * totalBars);
    for (let b = 0; b < totalBars; b++) {
      const by = 246 - b * 17.5;
      const isLit = b < litBars;
      const ratio = b / (totalBars - 1);
      const col = ratio < 0.35 ? '#ef4444' : (ratio < 0.7 ? '#f59e0b' : '#22c55e');
      if (isLit) {
        ctx.shadowColor = col; ctx.shadowBlur = 7;
        ctx.fillStyle = col;
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(148,163,184,0.16)';
      }
      rrect(ctx, 421, by, 30, 12, 3); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Center-stage dimensional striped-shirt FLAGMAN character
    const fx = 240, fy = 166;
    const idleSway = active === -1 ? Math.sin(t * 2.5) * 1.5 : 0;
    // Deck contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(fx, 258, 38, 9, 0, 0, Math.PI * 2); ctx.fill();

    // Animated legs + numbered paddles 3 (BL) / 4 (BR)
    const kickL = active === 2;
    const kickR = active === 3;
    ctx.lineCap = 'round';
    // Left leg
    const llx = kickL ? fx - 54 : fx - 14;
    const lly = kickL ? 214 : 252;
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(fx - 12, 198); ctx.lineTo(llx, lly); ctx.stroke();
    // Left shoe / paddle 3
    if (kickL) {
      ctx.fillStyle = radFill(ctx, llx - 16, lly - 4, 4, 24, [[0, '#fde68a'], [0.6, '#f59e0b'], [1, '#78350f']]);
      rrect(ctx, llx - 32, lly - 20, 34, 34, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1e293b'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('3', llx - 15, lly - 2);
    } else {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(llx - 4, lly + 2, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Right leg
    const rlx = kickR ? fx + 54 : fx + 14;
    const rly = kickR ? 214 : 252;
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(fx + 12, 198); ctx.lineTo(rlx, rly); ctx.stroke();
    if (kickR) {
      ctx.fillStyle = radFill(ctx, rlx + 16, rly - 4, 4, 24, [[0, '#6ee7b7'], [0.6, '#10b981'], [1, '#064e3b']]);
      rrect(ctx, rlx - 2, rly - 20, 34, 34, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#064e3b'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('4', rlx + 15, rly - 2);
    } else {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(rlx + 4, rly + 2, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Striped sailor torso
    ctx.save();
    ctx.translate(fx, fy + idleSway);
    ctx.fillStyle = '#f8fafc';
    rrect(ctx, -25, -24, 50, 58, 16); ctx.fill();
    ctx.save();
    rrect(ctx, -25, -24, 50, 58, 16); ctx.clip();
    ctx.fillStyle = '#1e3a8a';
    for (let sy = -18; sy < 36; sy += 13) ctx.fillRect(-26, sy, 52, 6);
    // Side shading for 3D cylindrical volume
    ctx.fillStyle = gradFill(ctx, -25, 0, 25, 0, [[0, 'rgba(15,23,42,0.34)'], [0.3, 'rgba(255,255,255,0.18)'], [0.7, 'rgba(255,255,255,0)'], [1, 'rgba(15,23,42,0.38)']]);
    ctx.fillRect(-26, -25, 52, 60);
    ctx.restore();
    // Red sailor neckerchief
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(14, -22); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();

    // Animated arms waving flags 1 (TL) & 2 (TR)
    const raiseL = active === 0;
    const raiseR = active === 1;
    // Left arm + flag 1
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(-22, -14); ctx.lineTo(raiseL ? -58 : -44, raiseL ? -54 : 18); ctx.stroke();
    if (raiseL) {
      // Flagpole + waving red flag 1
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-58, -54); ctx.lineTo(-92, -88); ctx.stroke();
      ctx.fillStyle = gradFill(ctx, -124, -108, -72, -62, [[0, '#fca5a5'], [0.4, '#dc2626'], [1, '#7f1d1d']]);
      rrect(ctx, -126, -108, 44, 34, 6); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('1', -104, -90);
    } else {
      draw3DBall(ctx, -44, 18, 6.5, '#f5c7a3', '#ffe6d2');
    }

    // Right arm + flag 2
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(22, -14); ctx.lineTo(raiseR ? 58 : 44, raiseR ? -54 : 18); ctx.stroke();
    if (raiseR) {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(58, -54); ctx.lineTo(92, -88); ctx.stroke();
      ctx.fillStyle = gradFill(ctx, 82, -108, 126, -62, [[0, '#93c5fd'], [0.4, '#2563eb'], [1, '#1e3a8a']]);
      rrect(ctx, 82, -108, 44, 34, 6); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('2', 104, -90);
    } else {
      draw3DBall(ctx, 44, 18, 6.5, '#f5c7a3', '#ffe6d2');
    }

    // Head & crisp white peaked sailor cap
    draw3DBall(ctx, 0, -44, 20, '#f5c7a3', '#ffe6d2');
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-6.5, -45, 2.5, 0, Math.PI * 2); ctx.arc(6.5, -45, 2.5, 0, Math.PI * 2); ctx.fill();
    // Cheerful smile
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -41, 6, 0.25, Math.PI - 0.25); ctx.stroke();
    // Peaked sailor cap
    ctx.fillStyle = gradFill(ctx, 0, -70, 0, -52, [[0, '#ffffff'], [1, '#cbd5e1']]);
    rrect(ctx, -21, -66, 42, 16, 8); ctx.fill();
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-20, -54, 40, 4);
    ctx.fillStyle = '#0f172a'; rrect(ctx, -14, -52, 28, 4.5, 2); ctx.fill();
    ctx.restore();

    // Sequence length pill in top center for Game A
    if (st.seqLen > 0) {
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      rrect(ctx, 198, 12, 84, 23, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(253,230,138,0.45)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.font = '800 10.5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`SEQ ${st.seqLen}`, 240, 24);
    }

    drawVignette(ctx, 0.16);
    drawHudChip(ctx, st.score, st.misses, st.mode, { brass: true });
  }

  /* ------------------------------------------------------------------------
     Registry & Public API
     ------------------------------------------------------------------------ */
  const RENDERERS = {
    manhole,
    octopus,
    parachute,
    'fire-attack': fireAttack,
    lion,
    vermin,
    fire,
    ball,
    'turtle-bridge': turtleBridge,
    helmet,
    egg,
    flagman
  };

  function applyDomAttribute() {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.visualStyle = currentStyle;
    }
  }
  applyDomAttribute();

  window.ModernFX = {
    get style() { return currentStyle; },
    isModern() { return currentStyle === 'modern'; },
    setStyle(next) {
      currentStyle = next === 'classic' ? 'classic' : 'modern';
      try { localStorage.setItem('gw_visual_style', currentStyle); } catch (_) {}
      applyDomAttribute();
      listeners.forEach((fn) => { try { fn(currentStyle); } catch (_) {} });
    },
    toggle() { this.setStyle(currentStyle === 'modern' ? 'classic' : 'modern'); },
    onChange(fn) { listeners.add(fn); },
    draw(gameId, ctx, st) {
      if (currentStyle !== 'modern') return false;
      const fn = RENDERERS[gameId];
      if (!fn) return false;
      fn(ctx, st);
      return true;
    }
  };
})();
