/* ==========================================================================
   MODERN 2D / SEMI-3D RENDER ENGINE (modern-fx.js)
   - Gives every Game & Watch title a rich, shaded 2.5D remastered look
     with atmospheric gradients, drop shadows, bevels, specular highlights,
     and volumetric lighting — using the exact live game state `st`.
   - Toggleable globally between MODERN (2.5D) and CLASSIC (original LCD).
   ========================================================================== */
(function () {
  const VW = 480, VH = 300;
  const saved = (typeof localStorage !== 'undefined' && localStorage.getItem('gw_visual_style')) || 'modern';
  let currentStyle = saved === 'classic' ? 'classic' : 'modern';
  const listeners = new Set();

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  }

  function gradFill(ctx, x1, y1, x2, y2, stops) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [p, c] of stops) g.addColorStop(p, c);
    return g;
  }

  function drawHudChip(ctx, score, misses, mode, darkBg = false) {
    // Semi-3D glass/matte score pill
    ctx.save();
    ctx.fillStyle = darkBg ? 'rgba(12,16,22,0.72)' : 'rgba(16,20,26,0.76)';
    rrect(ctx, 368, 12, 98, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#F5B700';
    ctx.font = '800 21px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, Math.min(999, score || 0))).padStart(3, '0'), 454, 30);

    // Mode pill top-left
    ctx.fillStyle = 'rgba(16,20,26,0.68)';
    rrect(ctx, 14, 12, 74, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
    ctx.fillStyle = '#ECEEF0';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mode === 'TIME' ? 'TIME' : (mode === 'GAME_B' ? 'GAME B' : 'GAME A'), 51, 24.5);

    // 3D miss LEDs
    for (let i = 0; i < 3; i++) {
      const lx = 104 + i * 18, ly = 24;
      ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < (misses || 0) ? '#DC3E36' : 'rgba(255,255,255,0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (i < (misses || 0)) {
        ctx.beginPath(); ctx.arc(lx - 2, ly - 2, 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw3DBall(ctx, x, y, r, color, hiColor) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, hiColor);
    g.addColorStop(0.65, color);
    g.addColorStop(1, '#11151a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.24, 0, Math.PI * 2); ctx.fill();
  }

  function drawPerson3D(ctx, x, y, shirt = '#38bdf8', scale = 1, armsUp = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 26, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Legs
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 10); ctx.lineTo(-8, 25);
    ctx.moveTo(4, 10); ctx.lineTo(8, 25);
    ctx.stroke();
    // Torso
    ctx.fillStyle = gradFill(ctx, -9, -6, 9, 12, [[0, shirt], [1, '#1e293b']]);
    rrect(ctx, -8, -5, 16, 18, 6); ctx.fill();
    // Arms
    ctx.strokeStyle = shirt; ctx.lineWidth = 4.5;
    ctx.beginPath();
    if (armsUp) {
      ctx.moveTo(-7, 0); ctx.lineTo(-16, -12);
      ctx.moveTo(7, 0); ctx.lineTo(16, -12);
    } else {
      ctx.moveTo(-7, 1); ctx.lineTo(-14, 9);
      ctx.moveTo(7, 1); ctx.lineTo(14, 9);
    }
    ctx.stroke();
    // Head
    draw3DBall(ctx, 0, -14, 8.5, '#f5c7a3', '#ffe5cf');
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-2.5, -14.5, 1.3, 0, Math.PI * 2); ctx.arc(2.5, -14.5, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBrickDeck(ctx, x, y, w, h) {
    // 3D top lip
    ctx.fillStyle = '#e27d60';
    ctx.fillRect(x, y - 5, w, 6);
    // Front masonry
    ctx.fillStyle = gradFill(ctx, x, y, x, y + h, [[0, '#c04848'], [1, '#6b2222']]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    for (let r = 0; r < h; r += 10) {
      ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + w, y + r); ctx.stroke();
      const off = (r / 10) % 2 === 0 ? 0 : 12;
      for (let c = off; c < w; c += 24) {
        ctx.beginPath(); ctx.moveTo(x + c, y + r); ctx.lineTo(x + c, y + Math.min(h, r + 10)); ctx.stroke();
      }
    }
    // Bottom shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, y + h - 4, w, 4);
  }

  /* ========================================================================
     1. MANHOLE (MH-06) — Modern 2.5D City Bridge & Sewer
     ======================================================================== */
  function manhole(ctx, st) {
    const t = performance.now() / 1000;
    // Atmospheric sky + distant city skyline
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#385170'], [0.52, '#7395ae'], [1, '#142d4c']]);
    ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = 'rgba(20,30,45,0.42)';
    [[20, 62, 50], [82, 40, 44], [140, 72, 60], [230, 50, 52], [310, 64, 58], [390, 42, 66]].forEach(([x, h, w]) => {
      ctx.fillRect(x, 122 - h, w, h);
    });
    // Animated sewer river below
    ctx.fillStyle = gradFill(ctx, 0, 250, 0, VH, [[0, '#1e6f85'], [1, '#0c3547']]);
    ctx.fillRect(0, 256, VW, 44);
    ctx.strokeStyle = 'rgba(180,240,255,0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const wx = ((i * 96 + t * 28) % (VW + 80)) - 40;
      ctx.beginPath(); ctx.moveTo(wx, 272 + (i % 2) * 10); ctx.lineTo(wx + 42, 272 + (i % 2) * 10); ctx.stroke();
    }

    // 2.5D brick walkways (exact MH-06 gap coordinates)
    const UPPER_Y = 122, LOWER_Y = 232, BRICK_H = 30;
    drawBrickDeck(ctx, 0, UPPER_Y, 136, BRICK_H);
    drawBrickDeck(ctx, 216, UPPER_Y, 66, BRICK_H);
    drawBrickDeck(ctx, 362, UPPER_Y, 118, BRICK_H);
    drawBrickDeck(ctx, 0, LOWER_Y, 136, BRICK_H);
    drawBrickDeck(ctx, 216, LOWER_Y, 66, BRICK_H);
    drawBrickDeck(ctx, 362, LOWER_Y, 118, BRICK_H);

    // Steel manhole plate slots
    const slots = [
      { x: 136, y: UPPER_Y }, { x: 282, y: UPPER_Y },
      { x: 136, y: LOWER_Y }, { x: 282, y: LOWER_Y }
    ];
    slots.forEach((s, idx) => {
      if (idx === st.playerPos) {
        ctx.fillStyle = gradFill(ctx, s.x, s.y - 6, s.x, s.y + 8, [[0, '#e2e8f0'], [0.5, '#94a3b8'], [1, '#334155']]);
        rrect(ctx, s.x - 2, s.y - 6, 84, 12, 3); ctx.fill();
        ctx.strokeStyle = '#F5B700'; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(s.x, s.y - 1, 80, 4);
      }
    });

    // Walkers
    const UPPER_X = [46, 102, 176, 234, 266, 322, 392, 444];
    const LOWER_X = [436, 386, 322, 266, 234, 176, 102, 46];
    (st.walkers || []).forEach((w) => {
      const x = w.lane === 'upper' ? UPPER_X[w.step] : LOWER_X[w.step];
      const y = (w.lane === 'upper' ? UPPER_Y : LOWER_Y) - 28;
      drawPerson3D(ctx, x, y, w.lane === 'upper' ? '#38bdf8' : '#fbbf24', 0.96, false);
    });

    // Falling splash
    if (st.fallingEvent) {
      const fy = st.fallingEvent.lane === 'upper' ? UPPER_Y + 42 : LOWER_Y + 26;
      const fx = st.fallingEvent.gapX || 176;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SPLASH!', fx, fy);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     2. OCTOPUS (OC-22) — Sunlit Deep Ocean & Volumetric God Rays
     ======================================================================== */
  function octopus(ctx, st) {
    const t = performance.now() / 1000;
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#38bdf8'], [0.22, '#0284c7'], [0.65, '#0c4a6e'], [1, '#082f49']]);
    ctx.fillRect(0, 0, VW, VH);

    // God rays
    ctx.save();
    ctx.fillStyle = 'rgba(186,230,253,0.12)';
    for (let i = 0; i < 4; i++) {
      const rx = 50 + i * 105 + Math.sin(t * 0.7 + i) * 14;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 42, 0); ctx.lineTo(rx + 96, VH); ctx.lineTo(rx + 18, VH); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Water surface & boat
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 64, [[0, '#e0f2fe'], [1, '#7dd3fc']]);
    ctx.fillRect(0, 0, VW, 58);
    // Boat hull
    ctx.fillStyle = gradFill(ctx, 60, 42, 60, 68, [[0, '#b45309'], [1, '#451a03']]);
    ctx.beginPath(); ctx.moveTo(64, 48); ctx.lineTo(156, 48); ctx.lineTo(142, 68); ctx.lineTo(78, 68); ctx.closePath(); ctx.fill();
    // Rope
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(96, 66); ctx.lineTo(96, 178); ctx.stroke();

    // Sandy seabed + sunken ship + glowing chest
    ctx.fillStyle = gradFill(ctx, 0, 232, 0, VH, [[0, '#d6b47e'], [1, '#855828']]);
    ctx.beginPath(); ctx.moveTo(0, 236); ctx.quadraticCurveTo(220, 270, VW, 240); ctx.lineTo(VW, VH); ctx.lineTo(0, VH); ctx.closePath(); ctx.fill();
    // Chest glow
    const glow = ctx.createRadialGradient(386, 236, 4, 386, 236, 42);
    glow.addColorStop(0, 'rgba(250,204,21,0.75)'); glow.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(386, 236, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gradFill(ctx, 366, 224, 366, 252, [[0, '#92400e'], [1, '#451a03']]);
    rrect(ctx, 366, 226, 40, 26, 4); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.fillRect(366, 233, 40, 4);

    // Tentacles
    const TPATHS = [
      [{x:326,y:112,r:11},{x:280,y:124,r:10},{x:232,y:142,r:9},{x:192,y:168,r:8},{x:166,y:204,r:7.5}],
      [{x:336,y:132,r:10.5},{x:296,y:156,r:9.5},{x:256,y:184,r:8.5},{x:228,y:216,r:7.5}],
      [{x:356,y:148,r:10},{x:326,y:176,r:9},{x:296,y:202,r:8}],
      [{x:380,y:156,r:9.5},{x:364,y:186,r:8.5},{x:348,y:210,r:7.5}]
    ];
    const lens = st.tentacleLens || [0, 0, 0, 0];
    TPATHS.forEach((path, ti) => {
      const len = Math.min(path.length, lens[ti] || 0);
      for (let i = 0; i < len; i++) {
        const pt = path[i];
        draw3DBall(ctx, pt.x, pt.y, pt.r, '#7c3aed', '#c4b5fd');
      }
    });

    // Octopus head
    draw3DBall(ctx, 366, 110, 38, '#5b21b6', '#a78bfa');
    // Glowing eyes
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.ellipse(350, 108, 6, 8, -0.2, 0, Math.PI * 2); ctx.ellipse(370, 110, 5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(348, 109, 2.6, 0, Math.PI * 2); ctx.arc(368, 111, 2.4, 0, Math.PI * 2); ctx.fill();

    // Diver
    const DPOS = [{x:96,y:152},{x:162,y:214},{x:224,y:226},{x:286,y:230},{x:342,y:232}];
    const dp = DPOS[st.diverPos || 0] || DPOS[0];
    drawPerson3D(ctx, dp.x, dp.y - 10, '#f97316', 0.9, !!st.carrying);
    // Helmet glass bubble
    ctx.strokeStyle = 'rgba(224,242,254,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dp.x, dp.y - 23, 10, 0, Math.PI * 2); ctx.stroke();
    if (st.carrying) draw3DBall(ctx, dp.x + 14, dp.y - 18, 6, '#eab308', '#fef08a');

    drawHudChip(ctx, st.score, 3 - (st.lives !== undefined ? st.lives : 3), st.mode, true);
  }

  /* ========================================================================
     3. PARACHUTE (PR-21) — Sunset Island & Glossy Canopies
     ======================================================================== */
  function parachute(ctx, st) {
    const t = performance.now() / 1000;
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 232, [[0, '#1e3a8a'], [0.45, '#fb923c'], [1, '#fde68a']]);
    ctx.fillRect(0, 0, VW, 236);
    // Sun glow
    draw3DBall(ctx, 320, 180, 42, '#fb923c', '#fef9c3');
    // Ocean
    ctx.fillStyle = gradFill(ctx, 0, 232, 0, VH, [[0, '#0284c7'], [1, '#082f49']]);
    ctx.fillRect(0, 232, VW, 68);
    // Animated waves
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const wx = ((i * 92 + t * 24) % (VW + 60)) - 30;
      ctx.beginPath(); ctx.moveTo(wx, 246 + (i % 2) * 14); ctx.lineTo(wx + 38, 246 + (i % 2) * 14); ctx.stroke();
    }
    // Palm tree left
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.moveTo(14, 242); ctx.quadraticCurveTo(34, 152, 58, 102); ctx.lineTo(68, 106); ctx.quadraticCurveTo(46, 158, 32, 242); ctx.fill();
    ctx.fillStyle = gradFill(ctx, 30, 80, 96, 128, [[0, '#4ade80'], [1, '#14532d']]);
    [[-34, -8], [-22, -26], [8, -28], [34, -6], [20, 14]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.ellipse(62 + dx, 104 + dy, 26, 9, Math.atan2(dy, dx), 0, Math.PI * 2); ctx.fill();
    });
    // Helicopter top-right
    ctx.fillStyle = gradFill(ctx, 386, 22, 386, 54, [[0, '#ef4444'], [1, '#7f1d1d']]);
    rrect(ctx, 392, 26, 56, 26, 12); ctx.fill();
    ctx.fillRect(446, 36, 30, 8);
    ctx.fillStyle = '#bae6fd'; rrect(ctx, 398, 31, 22, 12, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(368 + Math.sin(t * 28) * 14, 18, 92, 4);

    // Jumpers
    const BOAT_X = [120, 240, 360], LANE_Y = [78, 126, 174, 222];
    (st.jumpers || []).forEach((j) => {
      const jx = BOAT_X[j.lane], jy = LANE_Y[j.row];
      // Canopy
      ctx.fillStyle = gradFill(ctx, jx, jy - 30, jx, jy - 6, [[0, '#f8fafc'], [0.6, '#e11d48'], [1, '#881337']]);
      ctx.beginPath(); ctx.arc(jx, jy - 10, 20, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(jx - 16, jy - 10); ctx.lineTo(jx, jy + 8); ctx.moveTo(jx + 16, jy - 10); ctx.lineTo(jx, jy + 8); ctx.stroke();
      drawPerson3D(ctx, jx, jy + 8, '#facc15', 0.56, true);
    });

    // Boat
    const bx = BOAT_X[st.boatPos || 1];
    ctx.fillStyle = gradFill(ctx, bx, 222, bx, 248, [[0, '#f59e0b'], [1, '#78350f']]);
    ctx.beginPath(); ctx.moveTo(bx - 36, 226); ctx.lineTo(bx + 36, 226); ctx.lineTo(bx + 24, 248); ctx.lineTo(bx - 24, 248); ctx.closePath(); ctx.fill();
    drawPerson3D(ctx, bx, 212, '#38bdf8', 0.6, false);

    if (st.splash) {
      const sx = BOAT_X[st.splash.lane];
      ctx.fillStyle = '#e0f2fe'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SPLASH!', sx, 222);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     4. FIRE ATTACK (ID-29) — Desert Sunset Fort & Glowing Flames
     ======================================================================== */
  function fireAttack(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 200, [[0, '#1e293b'], [0.55, '#ea580c'], [1, '#fcd34d']]);
    ctx.fillRect(0, 0, VW, 205);
    ctx.fillStyle = gradFill(ctx, 0, 198, 0, VH, [[0, '#d97706'], [1, '#78350f']]);
    ctx.fillRect(0, 198, VW, 102);

    // Timber Fort
    ctx.fillStyle = gradFill(ctx, 160, 106, 160, 260, [[0, '#b45309'], [1, '#451a03']]);
    rrect(ctx, 154, 134, 172, 126, 4); ctx.fill();
    rrect(ctx, 186, 86, 108, 52, 4); ctx.fill();
    // Gate
    ctx.fillStyle = '#291506'; rrect(ctx, 214, 194, 52, 66, 6); ctx.fill();
    // Flag
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(240, 86); ctx.lineTo(240, 38); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(240, 40, 30, 18);
    ctx.fillStyle = '#3b82f6'; ctx.fillRect(240, 40, 14, 10);

    // 4 Corner hit markers & defenders
    const HIT = [{x:148,y:122},{x:332,y:122},{x:118,y:224},{x:362,y:224}];
    const pp = HIT[st.playerPos || 0];
    drawPerson3D(ctx, pp.x, pp.y, '#38bdf8', 0.88, true);

    // Attackers with glowing torches
    (st.attackers || []).forEach((a) => {
      const c = a.corner;
      const t = (a.step || 0) / 3;
      const start = [{x:42,y:86},{x:438,y:86},{x:26,y:248},{x:454,y:248}][c];
      const end = HIT[c];
      const ax = start.x + (end.x - start.x) * t;
      const ay = start.y + (end.y - start.y) * t;
      drawPerson3D(ctx, ax, ay, '#dc2626', 0.72, true);
      const fg = ctx.createRadialGradient(ax + (c % 2 ? -10 : 10), ay - 16, 2, ax + (c % 2 ? -10 : 10), ay - 16, 18);
      fg.addColorStop(0, '#fef08a'); fg.addColorStop(0.5, '#f97316'); fg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(ax + (c % 2 ? -10 : 10), ay - 16, 18, 0, Math.PI * 2); ctx.fill();
    });

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     5. LION (LN-27) — Spotlit Circus Brass Cage
     ======================================================================== */
  function lion(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#450a0a'], [0.6, '#7f1d1d'], [1, '#1c1917']]);
    ctx.fillRect(0, 0, VW, VH);
    // Warm spotlight cone
    ctx.fillStyle = 'rgba(254,240,138,0.14)';
    ctx.beginPath(); ctx.moveTo(180, 0); ctx.lineTo(300, 0); ctx.lineTo(400, VH); ctx.lineTo(80, VH); ctx.closePath(); ctx.fill();
    // Brass 3-tier cage
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    rrect(ctx, 134, 76, 212, 184, 8); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
    for (let x = 138; x <= 342; x += 26) {
      ctx.beginPath(); ctx.moveTo(x, 76); ctx.lineTo(x, 260); ctx.stroke();
    }
    [76, 138, 198, 260].forEach((y) => {
      ctx.fillStyle = gradFill(ctx, 134, y - 3, 134, y + 4, [[0, '#fde68a'], [1, '#92400e']]);
      ctx.fillRect(130, y - 3, 220, 7);
    });

    const ROWS_Y = [110, 166, 222];
    // Left & right ringmasters
    drawPerson3D(ctx, 88, ROWS_Y[st.leftRow || 0], '#ef4444', 0.9, true);
    drawPerson3D(ctx, 392, ROWS_Y[st.rightRow || 0], '#ef4444', 0.9, true);

    // Lions
    const XMAP = [164, 214, 266, 316];
    (st.lions || []).forEach((l) => {
      const lx = XMAP[Math.max(0, Math.min(3, l.x || 0))];
      const ly = ROWS_Y[Math.max(0, Math.min(2, l.row || 0))];
      draw3DBall(ctx, lx, ly - 4, 15, '#b45309', '#f59e0b');
      draw3DBall(ctx, lx, ly - 4, 10, '#f59e0b', '#fef08a');
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(lx - 3, ly - 6, 1.8, 0, Math.PI * 2); ctx.arc(lx + 3, ly - 6, 1.8, 0, Math.PI * 2); ctx.fill();
    });

    drawHudChip(ctx, st.score, st.misses, st.mode, true);
  }

  /* ========================================================================
     6. VERMIN (MT-03) — Sunny Backyard Lawn & 3D Moles
     ======================================================================== */
  function vermin(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 128, [[0, '#38bdf8'], [1, '#bae6fd']]);
    ctx.fillRect(0, 0, VW, 130);
    // Garden fence
    ctx.fillStyle = '#fef3c7';
    for (let x = 0; x < VW; x += 28) rrect(ctx, x, 72, 22, 60, 4), ctx.fill();
    // Lush lawn
    ctx.fillStyle = gradFill(ctx, 0, 124, 0, VH, [[0, '#4ade80'], [1, '#166534']]);
    ctx.fillRect(0, 124, VW, 176);

    const HOLE_X = [68, 154, 240, 326, 412];
    const ROW_Y = [150, 184, 218, 252];
    // Dirt trails & holes
    HOLE_X.forEach((hx) => {
      ctx.fillStyle = 'rgba(68,40,18,0.4)';
      rrect(ctx, hx - 20, 138, 40, 124, 16); ctx.fill();
      ctx.fillStyle = '#291506';
      ctx.beginPath(); ctx.ellipse(hx, 256, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
    });
    // Moles
    (st.moles || []).forEach((m) => {
      const mx = HOLE_X[m.lane], my = ROW_Y[Math.min(3, m.row)];
      draw3DBall(ctx, mx, my, 14, '#78350f', '#b45309');
      draw3DBall(ctx, mx, my + 2, 4.5, '#f43f5e', '#fda4af');
    });
    // Player with twin mallets
    const px = HOLE_X[st.playerPos || 2];
    drawPerson3D(ctx, px, 102, '#f97316', 0.96, true);
    ctx.fillStyle = '#94a3b8';
    rrect(ctx, px - 26, 80, 16, 12, 3); ctx.fill();
    rrect(ctx, px + 10, 80, 16, 12, 3); ctx.fill();

    if (st.whackFx) {
      ctx.fillStyle = '#fef08a'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('BONK!', HOLE_X[st.whackFx.lane], 238);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     7. FIRE (RC-04) — Dusk City Rescue & Glowing Ambulance
     ======================================================================== */
  function fire(ctx, st) {
    const t = performance.now() / 1000;
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#0f172a'], [0.65, '#334155'], [1, '#1e293b']]);
    ctx.fillRect(0, 0, VW, VH);
    // Burning building
    ctx.fillStyle = gradFill(ctx, 0, 24, 70, 270, [[0, '#475569'], [1, '#1e293b']]);
    ctx.fillRect(0, 24, 70, 246);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i === 0 ? '#f97316' : '#fef08a';
      ctx.fillRect(18, 52 + i * 48, 22, 24);
    }
    const fg = ctx.createRadialGradient(84, 52, 6, 84, 52, 54);
    fg.addColorStop(0, 'rgba(254,240,138,0.95)'); fg.addColorStop(0.5, 'rgba(249,115,22,0.7)'); fg.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(84, 52, 50 + Math.sin(t * 14) * 5, 0, Math.PI * 2); ctx.fill();
    // Road
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 266, VW, 34);
    ctx.fillStyle = '#facc15'; for (let x = 20; x < VW; x += 56) ctx.fillRect(x, 281, 28, 3);
    // Ambulance
    ctx.fillStyle = '#f8fafc'; rrect(ctx, 386, 186, 78, 58, 8); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(386, 222, 78, 10);
    ctx.fillRect(420, 194, 8, 24); ctx.fillRect(412, 202, 24, 8);
    ctx.fillStyle = Math.floor(t * 6) % 2 ? '#ef4444' : '#3b82f6';
    ctx.beginPath(); ctx.arc(412, 183, 6, 0, Math.PI * 2); ctx.fill();
    draw3DBall(ctx, 404, 250, 11, '#1e293b', '#64748b');
    draw3DBall(ctx, 446, 250, 11, '#1e293b', '#64748b');

    // Trampoline + firemen
    const TX = [145, 240, 335], tx = TX[st.trampPos || 0];
    ctx.fillStyle = '#f8fafc'; rrect(ctx, tx - 30, 212, 60, 8, 4); ctx.fill();
    drawPerson3D(ctx, tx - 38, 218, '#ef4444', 0.78, true);
    drawPerson3D(ctx, tx + 38, 218, '#ef4444', 0.78, true);

    // Victims
    const ARC = [
      {x:78,y:74},{x:108,y:98},{x:145,y:174},{x:168,y:130},{x:192,y:92},{x:218,y:128},{x:240,y:174},
      {x:264,y:130},{x:288,y:92},{x:312,y:128},{x:335,y:174},{x:362,y:140},{x:394,y:178}
    ];
    (st.victims || []).forEach((v) => {
      const p = ARC[v.step]; if (p) drawPerson3D(ctx, p.x, p.y, '#38bdf8', 0.65, true);
    });
    if (st.splat) {
      ctx.fillStyle = '#ef4444'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('MISS!', TX[st.splat.pos], 254);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode, true);
  }

  /* ========================================================================
     8. BALL (AC-01) — Warm Stage Spotlight & Glossy Spheres
     ======================================================================== */
  function ball(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, VH, [[0, '#312e81'], [0.6, '#1e1b4b'], [1, '#0f172a']]);
    ctx.fillRect(0, 0, VW, VH);
    const sp = ctx.createRadialGradient(240, 140, 20, 240, 140, 220);
    sp.addColorStop(0, 'rgba(254,240,138,0.22)'); sp.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = gradFill(ctx, 0, 250, 0, VH, [[0, '#b45309'], [1, '#451a03']]);
    ctx.fillRect(0, 250, VW, 50);

    const ARCS = [
      { rx: 132, ry: 132, cy: 196, col: '#f43f5e', hi: '#fecdd3' },
      { rx: 92, ry: 100, cy: 196, col: '#38bdf8', hi: '#e0f2fe' },
      { rx: 54, ry: 68, cy: 196, col: '#facc15', hi: '#fef9c3' }
    ];
    // Faint arc tracks
    ARCS.forEach((a) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(240, a.cy, a.rx, a.ry, 0, Math.PI, 0); ctx.stroke();
    });
    // Balls
    (st.balls || []).forEach((b) => {
      const a = ARCS[b.arc];
      const ang = Math.PI * (1 - b.pos / 6);
      draw3DBall(ctx, 240 + Math.cos(ang) * a.rx, a.cy - Math.sin(ang) * a.ry, 11, a.col, a.hi);
    });
    // Juggler + hands
    const ARM_L = [108, 148, 186], ARM_R = [372, 332, 294];
    const ap = st.armPos || 0;
    drawPerson3D(ctx, 240, 212, '#e2e8f0', 1.25, false);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(222, 214); ctx.lineTo(ARM_L[ap], 196);
    ctx.moveTo(258, 214); ctx.lineTo(ARM_R[ap], 196);
    ctx.stroke();
    draw3DBall(ctx, ARM_L[ap], 194, 8, '#f59e0b', '#fef08a');
    draw3DBall(ctx, ARM_R[ap], 194, 8, '#f59e0b', '#fef08a');

    if (st.crash) {
      ctx.fillStyle = '#fb7185'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('DROP!', st.crash.side < 0 ? 86 : 394, 240);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode, true);
  }

  /* ========================================================================
     9. TURTLE BRIDGE (TL-28) — Tropical River & Domed Turtles
     ======================================================================== */
  function turtleBridge(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 180, [[0, '#0ea5e9'], [1, '#bae6fd']]);
    ctx.fillRect(0, 0, VW, 180);
    ctx.fillStyle = gradFill(ctx, 0, 178, 0, VH, [[0, '#0284c7'], [1, '#082f49']]);
    ctx.fillRect(0, 178, VW, 122);
    // Cliffs
    ctx.fillStyle = gradFill(ctx, 0, 110, 0, VH, [[0, '#92400e'], [1, '#451a03']]);
    ctx.fillRect(0, 114, 86, 186); ctx.fillRect(394, 114, 86, 186);
    ctx.fillStyle = '#22c55e';
    rrect(ctx, -6, 104, 94, 18, 8); ctx.fill();
    rrect(ctx, 392, 104, 94, 18, 8); ctx.fill();

    const PX = [56, 118, 178, 240, 302, 362, 424];
    // Receiver
    drawPerson3D(ctx, 446, 80, '#f43f5e', 0.85, true);
    // 5 Turtles
    for (let i = 0; i < 5; i++) {
      const tx = PX[i + 1], state = (st.turtles || [])[i] || 0;
      const ty = state === 2 ? 216 : (state === 1 ? 190 : 178);
      ctx.save(); ctx.translate(tx, ty); if (state === 2) ctx.rotate(0.5);
      draw3DBall(ctx, 0, -4, 17, '#15803d', '#86efac');
      draw3DBall(ctx, 18, -4, 6, '#22c55e', '#bbf7d0');
      ctx.restore();
      if ((st.fish || [])[i]) draw3DBall(ctx, tx, 242, 7, '#f97316', '#fed7aa');
    }
    // Courier
    if (st.splash) {
      ctx.fillStyle = '#e0f2fe'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SPLASH!', PX[st.splash.pos], 162);
    } else {
      const p = st.pos || 0;
      const py = (p === 0 || p === 6) ? 80 : 138;
      drawPerson3D(ctx, PX[p], py, '#facc15', 0.88, !!st.carrying);
      if (st.carrying) {
        ctx.fillStyle = '#d97706'; rrect(ctx, PX[p] + 6, py - 18, 16, 12, 3); ctx.fill();
      }
    }

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  /* ========================================================================
     10. HELMET (CN-07) — Bright Construction Site & Metallic Tools
     ======================================================================== */
  function helmet(ctx, st) {
    ctx.fillStyle = gradFill(ctx, 0, 0, 0, 260, [[0, '#38bdf8'], [1, '#e0f2fe']]);
    ctx.fillRect(0, 0, VW, 260);
    // Pine trees
    ctx.fillStyle = '#15803d';
    ctx.beginPath(); ctx.moveTo(408, 152); ctx.lineTo(436, 80); ctx.lineTo(464, 152); ctx.closePath(); ctx.fill();
    // Building left
    ctx.fillStyle = gradFill(ctx, 0, 0, 44, 0, [[0, '#78350f'], [1, '#d97706']]);
    ctx.fillRect(0, 44, 44, 214);
    ctx.fillStyle = '#e2e8f0'; rrect(ctx, 6, 206, 28, 50, 3); ctx.fill();
    // Shed right
    ctx.fillStyle = gradFill(ctx, 394, 146, 480, 256, [[0, '#475569'], [1, '#1e293b']]);
    ctx.beginPath(); ctx.moveTo(394, 166); ctx.lineTo(480, 142); ctx.lineTo(480, 258); ctx.lineTo(394, 258); ctx.closePath(); ctx.fill();
    ctx.fillStyle = st.doorOpen ? '#fef08a' : '#0f172a';
    rrect(ctx, 408, 198, 36, 56, 3); ctx.fill();
    // Ground
    ctx.fillStyle = gradFill(ctx, 0, 254, 0, VH, [[0, '#a16207'], [1, '#451a03']]);
    ctx.fillRect(0, 254, VW, 46);

    const PX = [64, 126, 184, 242, 300, 358, 418], TY = [66, 114, 162, 210];
    // Falling tools
    (st.tools || []).forEach((t) => {
      const tx = PX[t.lane + 1], ty = TY[t.row];
      draw3DBall(ctx, tx, ty, 11, t.kind === 0 ? '#64748b' : (t.kind === 1 ? '#dc2626' : '#0284c7'), '#f8fafc');
    });
    // Worker with yellow hard hat
    const wp = st.bonk ? st.bonk.pos : (st.pos || 0);
    drawPerson3D(ctx, PX[wp], 226, '#38bdf8', 0.92, !!st.bonk);
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(PX[wp], 208, 10, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillRect(PX[wp] - 12, 207, 24, 3);

    if (st.bonk) {
      ctx.fillStyle = '#ef4444'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('BONK!', PX[wp], 192);
    }

    drawHudChip(ctx, st.score, st.misses, st.mode);
  }

  const RENDERERS = {
    manhole, octopus, parachute, 'fire-attack': fireAttack, lion, vermin,
    fire, ball, 'turtle-bridge': turtleBridge, helmet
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
