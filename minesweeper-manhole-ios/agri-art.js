/* ==========================================================================
   AgriArt — Procedural Botanical & Environmental Art for Agriculture Game
   Exports: window.AgriArt = { CROPS, CROPS_BY_ID, getCrop, drawEnvironment, drawPlotSoil, drawCrop }
   ========================================================================== */
(function () {
  'use strict';

  var TWO_PI = Math.PI * 2;

  /* ------------------------------------------------------------------------
     20 Ordered Progressive Crops
     ------------------------------------------------------------------------ */
  var CROPS = [
    { id: 'carrots',        name: 'Carrots',        unlockLevel: 1,  growTime: 10, value: 12,  xp: 10,  stageColors: ['#b58a5e', '#6db33f', '#4e9630', '#f06e1e'] },
    { id: 'radish',         name: 'Radish',         unlockLevel: 1,  growTime: 8,  value: 10,  xp: 9,   stageColors: ['#9c7556', '#72ba44', '#4d8f2d', '#d62d54'] },
    { id: 'bok_choy',       name: 'Bok Choy',       unlockLevel: 2,  growTime: 12, value: 16,  xp: 13,  stageColors: ['#8c7d5e', '#7cc453', '#529b38', '#e6f0d8'] },
    { id: 'potatoes',       name: 'Potatoes',       unlockLevel: 2,  growTime: 14, value: 18,  xp: 14,  stageColors: ['#9c8058', '#68ab41', '#47842c', '#c89b62'] },
    { id: 'onions',         name: 'Onions',         unlockLevel: 3,  growTime: 15, value: 22,  xp: 16,  stageColors: ['#8a7052', '#70b356', '#4a9044', '#c96b3b'] },
    { id: 'wheat',          name: 'Wheat',          unlockLevel: 4,  growTime: 16, value: 26,  xp: 18,  stageColors: ['#c2a76e', '#88bf4e', '#a9b346', '#e6b843'] },
    { id: 'morning_glory',  name: 'Morning Glory',  unlockLevel: 5,  growTime: 18, value: 30,  xp: 22,  stageColors: ['#7d634a', '#5da340', '#3d7d31', '#6b4ee6'] },
    { id: 'beetroots',      name: 'Beetroots',      unlockLevel: 6,  growTime: 18, value: 34,  xp: 24,  stageColors: ['#855c50', '#63a83d', '#3e7f34', '#9c1747'] },
    { id: 'tomatoes',       name: 'Tomatoes',       unlockLevel: 7,  growTime: 22, value: 40,  xp: 28,  stageColors: ['#9b8352', '#64ad3c', '#3c7d2c', '#e03526'] },
    { id: 'strawberries',   name: 'Strawberries',   unlockLevel: 8,  growTime: 22, value: 44,  xp: 30,  stageColors: ['#a68854', '#66b042', '#3f842e', '#d92638'] },
    { id: 'sweet_potatoes', name: 'Sweet Potatoes', unlockLevel: 9,  growTime: 24, value: 48,  xp: 33,  stageColors: ['#8f694f', '#60a63e', '#467c39', '#c95f3c'] },
    { id: 'rice',           name: 'Rice',           unlockLevel: 10, growTime: 26, value: 54,  xp: 36,  stageColors: ['#a39f6f', '#72c44e', '#58ad3c', '#dfc461'] },
    { id: 'broccoli',       name: 'Broccoli',       unlockLevel: 11, growTime: 26, value: 58,  xp: 38,  stageColors: ['#7e6f56', '#61a44c', '#3f7c42', '#2f7f3f'] },
    { id: 'corn',           name: 'Corn',           unlockLevel: 12, growTime: 28, value: 64,  xp: 42,  stageColors: ['#c2a048', '#6fb33b', '#4d8e2e', '#f2c12e'] },
    { id: 'chillies',       name: 'Chillies',       unlockLevel: 13, growTime: 28, value: 70,  xp: 45,  stageColors: ['#b59457', '#5ca638', '#3c7f2a', '#d91f1f'] },
    { id: 'blueberries',    name: 'Blueberries',    unlockLevel: 14, growTime: 30, value: 78,  xp: 50,  stageColors: ['#6e6150', '#589e48', '#3b7938', '#4259b5'] },
    { id: 'melons',         name: 'Melons',         unlockLevel: 15, growTime: 34, value: 90,  xp: 56,  stageColors: ['#b89c68', '#60a83e', '#448231', '#d6bf8d'] },
    { id: 'watermelons',    name: 'Watermelons',    unlockLevel: 16, growTime: 36, value: 105, xp: 64,  stageColors: ['#5c4c38', '#5fa63c', '#3d7d2c', '#2b6b33'] },
    { id: 'pumpkins',       name: 'Pumpkins',       unlockLevel: 18, growTime: 40, value: 130, xp: 78,  stageColors: ['#c4ae7c', '#5fa338', '#3f7e2b', '#e8731a'] },
    { id: 'golden_wheat',   name: 'Golden Wheat',   unlockLevel: 20, growTime: 45, value: 260, xp: 140, stageColors: ['#d9b64e', '#e3c859', '#f0cf4d', '#ffe066'] }
  ];

  var CROPS_BY_ID = {};
  for (var i = 0; i < CROPS.length; i++) {
    CROPS_BY_ID[CROPS[i].id] = CROPS[i];
  }

  function getCrop(id) {
    return CROPS_BY_ID[id] || CROPS[0];
  }

  /* ------------------------------------------------------------------------
     Utility Math & Color Helpers
     ------------------------------------------------------------------------ */
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(rgbA, rgbB, t) {
    var r = Math.round(lerp(rgbA[0], rgbB[0], t));
    var g = Math.round(lerp(rgbA[1], rgbB[1], t));
    var b = Math.round(lerp(rgbA[2], rgbB[2], t));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  // Deterministic pseudo-random hash in [0, 1)
  function hash(n) {
    var s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function hash2(x, y) {
    var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function shadowEllipse(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 6, ' + (alpha == null ? 0.28 : alpha) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Botanical Drawing Primitives
     ------------------------------------------------------------------------ */
  function drawStem(ctx, x0, y0, cx, cy, x1, y1, w0, w1, color, highlight) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = (w0 + w1) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    if (highlight) {
      ctx.strokeStyle = highlight;
      ctx.lineWidth = Math.max(0.6, w1 * 0.45);
      ctx.beginPath();
      ctx.moveTo(x0 - w0 * 0.16, y0);
      ctx.quadraticCurveTo(cx - w0 * 0.14, cy, x1 - w1 * 0.12, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLeaf(ctx, x, y, len, wid, angle, colLit, colShade, veinCol, curl) {
    var c = curl || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Base leaf body (lit side)
    ctx.fillStyle = colLit;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.72, -wid * 0.85 + c, len, c * 0.4);
    ctx.bezierCurveTo(len * 0.72, wid * 0.82 + c, len * 0.25, wid * 0.95, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Shaded lower half for crisp 3D depth
    ctx.fillStyle = colShade;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, c * 0.25, len, c * 0.4);
    ctx.bezierCurveTo(len * 0.72, wid * 0.82 + c, len * 0.25, wid * 0.95, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Midrib & subtle lateral veins
    if (veinCol && len > 5) {
      ctx.strokeStyle = veinCol;
      ctx.lineWidth = Math.max(0.55, len * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(len * 0.04, 0);
      ctx.quadraticCurveTo(len * 0.5, c * 0.25, len * 0.92, c * 0.36);
      ctx.stroke();

      if (len > 11) {
        ctx.lineWidth = Math.max(0.4, len * 0.025);
        for (var v = 1; v <= 3; v++) {
          var t = 0.24 * v;
          var vx = len * t;
          var vy = c * 0.25 * t;
          var vw = wid * (0.58 - t * 0.25);
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.lineTo(vx + len * 0.13, vy - vw);
          ctx.moveTo(vx, vy);
          ctx.lineTo(vx + len * 0.13, vy + vw);
          ctx.stroke();
        }
      }
    }

    // Crisp rim outline
    ctx.strokeStyle = 'rgba(20, 42, 16, 0.26)';
    ctx.lineWidth = Math.max(0.4, len * 0.026);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.72, -wid * 0.85 + c, len, c * 0.4);
    ctx.bezierCurveTo(len * 0.72, wid * 0.82 + c, len * 0.25, wid * 0.95, 0, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawLobedLeaf(ctx, x, y, len, wid, angle, colLit, colShade, veinCol) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = colLit;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.18, -wid * 0.72, len * 0.32, -wid * 0.48);
    ctx.quadraticCurveTo(len * 0.50, -wid * 1.05, len * 0.66, -wid * 0.58);
    ctx.quadraticCurveTo(len * 0.86, -wid * 0.92, len, 0);
    ctx.quadraticCurveTo(len * 0.86, wid * 0.92, len * 0.66, wid * 0.58);
    ctx.quadraticCurveTo(len * 0.50, wid * 1.05, len * 0.32, wid * 0.48);
    ctx.quadraticCurveTo(len * 0.18, wid * 0.72, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Shaded lower lobe half
    ctx.fillStyle = colShade;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.quadraticCurveTo(len * 0.86, wid * 0.92, len * 0.66, wid * 0.58);
    ctx.quadraticCurveTo(len * 0.50, wid * 1.05, len * 0.32, wid * 0.48);
    ctx.quadraticCurveTo(len * 0.18, wid * 0.72, 0, 0);
    ctx.closePath();
    ctx.fill();

    if (veinCol) {
      ctx.strokeStyle = veinCol;
      ctx.lineWidth = Math.max(0.5, len * 0.045);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.88, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSeedMound(ctx, cx, cy, s, seedColor, seedShape) {
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.34, s * 0.14, 0.25);

    // Small raised freshly-sown earth patch
    var g = ctx.createRadialGradient(cx - s * 0.06, cy, s * 0.02, cx, cy + s * 0.06, s * 0.36);
    g.addColorStop(0, 'rgba(92, 62, 38, 0.9)');
    g.addColorStop(1, 'rgba(56, 36, 20, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.06, s * 0.36, s * 0.16, 0, 0, TWO_PI);
    ctx.fill();

    // 3 distinct seeds
    var pts = [
      [-0.14, -0.02, -0.5],
      [0.02, 0.05, 0.4],
      [0.14, -0.03, 0.95]
    ];
    for (var k = 0; k < pts.length; k++) {
      ctx.save();
      ctx.translate(cx + pts[k][0] * s, cy + pts[k][1] * s);
      ctx.rotate(pts[k][2]);
      ctx.fillStyle = seedColor;
      ctx.beginPath();
      if (seedShape === 'round') {
        ctx.arc(0, 0, s * 0.055, 0, TWO_PI);
      } else {
        ctx.ellipse(0, 0, s * 0.075, s * 0.042, 0, 0, TWO_PI);
      }
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 220, 0.38)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.018, -s * 0.014, s * 0.028, s * 0.013, 0, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSprout(ctx, cx, cy, s, t, sway, leafLit, leafShade, stemCol) {
    var grow = clamp(t, 0, 1);
    var h = s * (0.24 + 0.24 * grow);
    var tipX = cx + sway * h * 0.4;
    var tipY = cy - h;

    shadowEllipse(ctx, cx, cy + s * 0.05, s * 0.18, s * 0.08, 0.28);
    drawStem(ctx, cx, cy + s * 0.02, cx + sway * h * 0.15, cy - h * 0.5, tipX, tipY, s * 0.055, s * 0.038, stemCol || '#5c9c33', 'rgba(210,245,165,0.45)');

    var lLen = s * (0.16 + 0.15 * grow);
    var lWid = lLen * 0.55;
    drawLeaf(ctx, tipX, tipY, lLen, lWid, -Math.PI * 0.8 + sway * 0.25, leafLit || '#87d14d', leafShade || '#589c31', 'rgba(220,250,175,0.55)');
    drawLeaf(ctx, tipX, tipY, lLen, lWid, -Math.PI * 0.2 + sway * 0.25, leafLit || '#7bc744', leafShade || '#4c8e2a', 'rgba(220,250,175,0.45)');

    // Tiny emergent central shoot
    if (grow > 0.45) {
      var mLen = lLen * 0.58 * ((grow - 0.45) / 0.55);
      drawLeaf(ctx, tipX, tipY - s * 0.01, mLen, mLen * 0.42, -Math.PI * 0.5 + sway * 0.3, '#a4e364', '#6ab339', null);
    }
  }

  /* ------------------------------------------------------------------------
     Environment — Sunlit Golden-Hour Farm Surroundings
     ------------------------------------------------------------------------ */
  function drawEnvironment(ctx, vw, vh, isPortrait, time) {
    var t = time || 0;
    var horizonY = isPortrait ? vh * 0.145 : vh * 0.195;

    // 1. Warm golden-hour sky strip
    var skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    skyGrad.addColorStop(0, '#5a99c7');
    skyGrad.addColorStop(0.55, '#9ec9df');
    skyGrad.addColorStop(0.85, '#f2d9a5');
    skyGrad.addColorStop(1, '#f7cfa0');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, vw, horizonY + 16);

    // Subtle warm sun halo near top-left
    var sunX = isPortrait ? vw * 0.78 : vw * 0.84;
    var sunY = horizonY * 0.44;
    var sunR = Math.max(vw, vh) * 0.16;
    var sunGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.04, sunX, sunY, sunR);
    sunGrad.addColorStop(0, 'rgba(255, 248, 214, 0.92)');
    sunGrad.addColorStop(0.28, 'rgba(255, 228, 152, 0.42)');
    sunGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TWO_PI);
    ctx.fill();

    // Soft drifting wispy clouds
    ctx.save();
    for (var c = 0; c < 4; c++) {
      var cw = 54 + c * 18;
      var cx = ((c * vw * 0.34 + t * (4 + c * 1.4)) % (vw + cw * 2)) - cw;
      var cy = horizonY * (0.24 + (c % 2) * 0.28);
      ctx.fillStyle = 'rgba(255, 249, 236, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.42, 9 + (c % 2) * 3, 0, 0, TWO_PI);
      ctx.ellipse(cx - cw * 0.22, cy + 3, cw * 0.26, 7, 0, 0, TWO_PI);
      ctx.ellipse(cx + cw * 0.24, cy + 2, cw * 0.28, 8, 0, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // 2. Distant rolling hills (2 atmospheric depth layers)
    ctx.fillStyle = '#89a870';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 18);
    for (var hx = 0; hx <= vw + 20; hx += 20) {
      var hy = horizonY - Math.sin(hx * 0.008 + 0.6) * 14 - Math.cos(hx * 0.017) * 6;
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(vw, vh);
    ctx.lineTo(0, vh);
    ctx.closePath();
    ctx.fill();

    // Mid-distance sunlit hill
    var hillGrad = ctx.createLinearGradient(0, horizonY - 8, 0, horizonY + 42);
    hillGrad.addColorStop(0, '#78a14d');
    hillGrad.addColorStop(1, '#5d8a3c');
    ctx.fillStyle = hillGrad;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 26);
    for (var mx = 0; mx <= vw + 16; mx += 16) {
      var my = horizonY + 4 - Math.sin(mx * 0.011 + 2.4) * 10 - Math.sin(mx * 0.025) * 3;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(vw, vh);
    ctx.lineTo(0, vh);
    ctx.closePath();
    ctx.fill();

    // 3. Lush meadow grass ground across the farm yard
    var grassTop = horizonY + 12;
    var grassGrad = ctx.createLinearGradient(0, grassTop, 0, vh);
    grassGrad.addColorStop(0, '#6c9c40');
    grassGrad.addColorStop(0.28, '#5f9037');
    grassGrad.addColorStop(0.75, '#4e7c2d');
    grassGrad.addColorStop(1, '#3f6724');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, grassTop, vw, vh - grassTop);

    // Subtle sunlit mowing bands across the verge
    ctx.save();
    ctx.fillStyle = 'rgba(225, 240, 150, 0.06)';
    var bandW = isPortrait ? 34 : 44;
    for (var bx = 0; bx < vw; bx += bandW * 2) {
      ctx.fillRect(bx, grassTop, bandW, vh - grassTop);
    }
    ctx.restore();

    // 4. Weathered wooden split-rail fence along upper ridge
    var fenceY = grassTop + (isPortrait ? 4 : 6);
    var postCount = isPortrait ? 6 : 9;
    var postGap = (vw - 24) / (postCount - 1);

    // Fence drop shadow onto grass
    ctx.fillStyle = 'rgba(24, 38, 12, 0.22)';
    ctx.fillRect(0, fenceY + 17, vw, 6);

    // Horizontal weathered rails
    var railOffsets = [5, 13];
    for (var r = 0; r < railOffsets.length; r++) {
      var ry = fenceY + railOffsets[r];
      var railGrad = ctx.createLinearGradient(0, ry - 2, 0, ry + 3);
      railGrad.addColorStop(0, '#b58d5e');
      railGrad.addColorStop(0.5, '#8c6640');
      railGrad.addColorStop(1, '#66492c');
      ctx.fillStyle = railGrad;
      ctx.fillRect(0, ry - 2, vw, 5);
      // Faint wood grain lines
      ctx.strokeStyle = 'rgba(54, 34, 16, 0.26)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(vw, ry);
      ctx.stroke();
    }

    // Vertical wooden fence posts
    for (var p = 0; p < postCount; p++) {
      var px = 12 + p * postGap;
      var tilt = (hash(p * 3.7) - 0.5) * 0.05;
      ctx.save();
      ctx.translate(px, fenceY + 19);
      ctx.rotate(tilt);

      // Post shadow
      ctx.fillStyle = 'rgba(20, 32, 10, 0.28)';
      ctx.fillRect(3, -18, 6, 20);

      var pGrad = ctx.createLinearGradient(-4, 0, 4, 0);
      pGrad.addColorStop(0, '#ba9162');
      pGrad.addColorStop(0.55, '#8a633e');
      pGrad.addColorStop(1, '#5e4226');
      ctx.fillStyle = pGrad;
      ctx.fillRect(-4, -21, 8, 22);

      // Sunlit beveled post cap
      ctx.fillStyle = '#cfa97b';
      ctx.fillRect(-4.5, -22, 9, 2.5);
      ctx.restore();
    }

    // 5. Flagstone farm path border framing the central field area
    var padX = isPortrait ? 12 : 18;
    var padTop = fenceY + (isPortrait ? 28 : 26);
    var padBot = vh - (isPortrait ? 12 : 10);
    var padW = vw - padX * 2;
    var padH = Math.max(80, padBot - padTop);

    // Mortar base bed
    ctx.save();
    roundRectPath(ctx, padX - 4, padTop - 4, padW + 8, padH + 8, 12);
    ctx.fillStyle = 'rgba(54, 48, 36, 0.34)';
    ctx.fill();
    roundRectPath(ctx, padX, padTop, padW, padH, 10);
    ctx.fillStyle = '#8b806c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(48, 42, 30, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle stone slabs along top & bottom edges
    var stonePalette = ['#b8ad98', '#a99d88', '#c4b8a1', '#9c927d'];
    var sw = 24;
    for (var sx = padX + 3; sx < padX + padW - 6; sx += sw) {
      var actW = Math.min(sw - 3, padX + padW - 3 - sx);
      var colTop = stonePalette[Math.floor(hash(sx * 0.31) * stonePalette.length)];
      var colBot = stonePalette[Math.floor(hash(sx * 0.57 + 9) * stonePalette.length)];
      ctx.fillStyle = colTop;
      roundRectPath(ctx, sx, padTop + 2, actW, 6, 2);
      ctx.fill();
      ctx.fillStyle = colBot;
      roundRectPath(ctx, sx, padTop + padH - 8, actW, 6, 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Swaying grassy blades & tiny meadow wildflowers around verges
    var bladeCount = isPortrait ? 38 : 54;
    for (var g = 0; g < bladeCount; g++) {
      var side = g % 4;
      var gx, gy;
      if (side === 0) {
        gx = hash(g * 1.9 + 1) * vw;
        gy = fenceY + 18 + hash(g * 2.3) * 9;
      } else if (side === 1) {
        gx = hash(g * 2.7 + 4) * (padX - 2);
        gy = padTop + hash(g * 3.1) * padH;
      } else if (side === 2) {
        gx = padX + padW + 2 + hash(g * 4.1) * (vw - padX - padW - 2);
        gy = padTop + hash(g * 5.3) * padH;
      } else {
        gx = hash(g * 6.1 + 7) * vw;
        gy = padTop + padH + 2 + hash(g * 1.7) * Math.max(4, vh - padTop - padH - 2);
      }

      var sway = Math.sin(t * 2.1 + g * 0.7) * 2.2;
      var bh = 4.5 + hash(g * 7.7) * 5;
      ctx.strokeStyle = g % 2 === 0 ? '#7ab545' : '#436f23';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway * 0.5, gy - bh * 0.5, gx + sway, gy - bh);
      ctx.stroke();

      // Occasional tiny daisy / buttercup wildflower
      if (g % 9 === 0) {
        ctx.fillStyle = g % 18 === 0 ? '#fff6d6' : '#f7cf48';
        ctx.beginPath();
        ctx.arc(gx + sway, gy - bh, 1.8, 0, TWO_PI);
        ctx.fill();
      }
    }

    // 7. Soft drifting dappled cloud shadows across the whole scene
    ctx.save();
    for (var sh = 0; sh < 2; sh++) {
      var sxCloud = ((sh * vw * 0.65 + t * 9) % (vw + 260)) - 130;
      var syCloud = grassTop + vh * (0.28 + sh * 0.34);
      var cg = ctx.createRadialGradient(sxCloud, syCloud, 20, sxCloud, syCloud, 140);
      cg.addColorStop(0, 'rgba(18, 30, 14, 0.085)');
      cg.addColorStop(1, 'rgba(18, 30, 14, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(sxCloud, syCloud, 145, 72, -0.15, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Soil Plot Renderer — Dry Cracked Loam <-> Rich Dark Wet Furrows
     ------------------------------------------------------------------------ */
  function drawPlotSoil(ctx, x, y, w, h, state) {
    var st = state || {};
    var m = clamp(st.moisture == null ? 0.35 : st.moisture, 0, 1);
    var plowed = st.plowed !== false;
    var fertilized = !!st.fertilized;
    var hover = !!st.hover;

    var seed = Math.round(x * 13 + y * 29);
    var rad = Math.min(8, Math.min(w, h) * 0.14);

    // Outer recessed timber/earth lip shadow
    ctx.save();
    roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, rad + 1.5);
    ctx.fillStyle = 'rgba(32, 20, 10, 0.42)';
    ctx.fill();

    // Base soil color smoothly interpolated by moisture
    var dryBase = [154, 114, 72];
    var wetBase = [70, 44, 24];
    var dryRidge = [178, 137, 92];
    var wetRidge = [94, 62, 34];
    var dryTrough = [118, 84, 50];
    var wetTrough = [44, 26, 13];

    roundRectPath(ctx, x, y, w, h, rad);
    ctx.fillStyle = lerpColor(dryBase, wetBase, m);
    ctx.fill();

    // Clip interior details strictly to the rounded soil bed
    ctx.save();
    roundRectPath(ctx, x, y, w, h, rad);
    ctx.clip();

    // Horizontal tilled furrows
    if (plowed) {
      var rows = Math.max(3, Math.round(h / 13));
      var rowH = h / rows;
      var colRidge = lerpColor(dryRidge, wetRidge, m);
      var colTrough = lerpColor(dryTrough, wetTrough, m);
      for (var r = 0; r < rows; r++) {
        var ry = y + r * rowH;
        var fg = ctx.createLinearGradient(0, ry, 0, ry + rowH);
        fg.addColorStop(0.0, colTrough);
        fg.addColorStop(0.28, colRidge);
        fg.addColorStop(0.55, lerpColor(dryBase, wetBase, m));
        fg.addColorStop(0.92, colTrough);
        fg.addColorStop(1.0, colTrough);
        ctx.fillStyle = fg;
        ctx.fillRect(x, ry, w, rowH + 0.5);

        // Specular damp sheen along ridge crest when watered
        if (m > 0.35) {
          ctx.fillStyle = 'rgba(210, 232, 255, ' + ((m - 0.35) * 0.19).toFixed(3) + ')';
          ctx.fillRect(x + 2, ry + rowH * 0.24, w - 4, Math.max(1.2, rowH * 0.16));
        }
      }
    }

    // Dry soil hairline cracks when moisture is low
    if (m < 0.45) {
      var crackAlpha = (0.45 - m) * 0.72;
      ctx.strokeStyle = 'rgba(66, 42, 22, ' + crackAlpha.toFixed(3) + ')';
      ctx.lineWidth = 0.85;
      var cracks = 4;
      for (var ck = 0; ck < cracks; ck++) {
        var cx0 = x + (0.14 + hash2(seed, ck * 5.1) * 0.72) * w;
        var cy0 = y + (0.14 + hash2(seed + 7, ck * 3.7) * 0.72) * h;
        var a1 = hash2(seed + 13, ck) * TWO_PI;
        var len1 = Math.min(w, h) * (0.12 + hash2(seed + 2, ck) * 0.1);
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + Math.cos(a1) * len1, cy0 + Math.sin(a1) * len1);
        ctx.lineTo(cx0 + Math.cos(a1 + 0.7) * len1 * 1.45, cy0 + Math.sin(a1 + 0.7) * len1 * 1.45);
        ctx.stroke();
      }
    }

    // Tiny deterministic pebbles & organic loam flecks
    var pebbles = 7;
    for (var pb = 0; pb < pebbles; pb++) {
      var px = x + 6 + hash2(seed + pb, 1.3) * (w - 12);
      var py = y + 6 + hash2(seed + pb, 9.1) * (h - 12);
      var pr = 0.9 + hash2(seed + pb, 4.7) * 1.5;
      ctx.fillStyle = pb % 3 === 0
        ? (m > 0.5 ? 'rgba(98, 86, 72, 0.75)' : 'rgba(196, 174, 142, 0.7)')
        : 'rgba(54, 34, 18, 0.45)';
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.15, pr * 0.75, hash2(seed, pb) * 3, 0, TWO_PI);
      ctx.fill();
    }

    // Subtle golden-amber fertilizer granules & vitality tint
    if (fertilized) {
      ctx.fillStyle = 'rgba(240, 198, 72, 0.08)';
      ctx.fillRect(x, y, w, h);
      for (var f = 0; f < 8; f++) {
        var fx = x + 6 + hash2(seed + 41, f * 2.1) * (w - 12);
        var fy = y + 6 + hash2(seed + 53, f * 3.3) * (h - 12);
        ctx.fillStyle = f % 2 === 0 ? 'rgba(248, 214, 96, 0.65)' : 'rgba(182, 232, 102, 0.55)';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.2, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Soft glossy wet edge highlight
    if (m > 0.65) {
      var wetG = ctx.createRadialGradient(x + w * 0.35, y + h * 0.25, 2, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.65);
      wetG.addColorStop(0, 'rgba(190, 224, 255, ' + ((m - 0.65) * 0.22).toFixed(3) + ')');
      wetG.addColorStop(1, 'rgba(190, 224, 255, 0)');
      ctx.fillStyle = wetG;
      ctx.fillRect(x, y, w, h);
    }

    // Inner recessed bevel shadow (top/left dark, bottom/right sunlit)
    ctx.strokeStyle = 'rgba(24, 14, 6, 0.42)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + w, y + 1);
    ctx.lineTo(x + 1, y + 1);
    ctx.lineTo(x + 1, y + h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 226, 178, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + h - 1);
    ctx.lineTo(x + w - 1, y + h - 1);
    ctx.lineTo(x + w - 1, y + 2);
    ctx.stroke();

    ctx.restore(); // end clip

    // Crisp outer rim
    roundRectPath(ctx, x, y, w, h, rad);
    ctx.strokeStyle = hover ? '#ffe27a' : (fertilized ? '#c9a644' : 'rgba(42, 26, 12, 0.58)');
    ctx.lineWidth = hover ? 2.4 : 1.1;
    ctx.stroke();

    if (hover) {
      roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(2, rad - 2));
      ctx.fillStyle = 'rgba(255, 240, 170, 0.14)';
      ctx.fill();
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Individual Botanical Crop Renderers (Growing + Mature)
     Each receives (ctx, cx, cy, s, g, sway, time) where g in [0..1] (0.5+ mature)
     ------------------------------------------------------------------------ */
  function drawCarrot(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.52;
    shadowEllipse(ctx, cx, cy + s * 0.1, s * 0.26 * scale, s * 0.1, 0.3);

    // Feathery fern-like carrot fronds in two layered fans
    var frondCount = 5;
    for (var i = 0; i < frondCount; i++) {
      var frac = (i / (frondCount - 1)) - 0.5;
      var ang = -Math.PI * 0.5 + frac * 1.15 + sway * 0.16;
      var len = s * (0.48 + (i % 2) * 0.12) * scale;
      var ex = cx + Math.cos(ang) * len;
      var ey = cy - s * 0.02 + Math.sin(ang) * len;
      drawStem(ctx, cx, cy, cx + Math.cos(ang) * len * 0.48, cy + Math.sin(ang) * len * 0.48, ex, ey, s * 0.036, s * 0.015, i % 2 === 0 ? '#42852a' : '#58a334');

      // Pinnate leaflets along each frond
      for (var p = 0.32; p <= 0.96; p += 0.22) {
        var px = lerp(cx, ex, p);
        var py = lerp(cy, ey, p);
        var lLen = s * (0.14 * (1 - p * 0.42)) * scale;
        drawLeaf(ctx, px, py, lLen, lLen * 0.3, ang - 0.72, '#6ec23e', '#468a28', null);
        drawLeaf(ctx, px, py, lLen, lLen * 0.3, ang + 0.72, '#63b535', '#3e7c24', null);
      }
    }

    // Mature orange carrot shoulder peeking through soil
    if (g > 0.42) {
      var emerge = clamp((g - 0.42) / 0.58, 0, 1);
      var rw = s * 0.22 * (0.65 + emerge * 0.35);
      var rh = s * 0.2 * (0.55 + emerge * 0.45);
      var cg = ctx.createRadialGradient(cx - rw * 0.28, cy + s * 0.01, rw * 0.08, cx, cy + s * 0.06, rw * 1.1);
      cg.addColorStop(0, '#ff9d42');
      cg.addColorStop(0.55, '#ed6915');
      cg.addColorStop(1, '#b3420a');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.05, rw, rh * 0.72, 0, Math.PI, TWO_PI);
      ctx.quadraticCurveTo(cx + rw * 0.85, cy + rh * 0.55, cx, cy + rh * 0.75);
      ctx.quadraticCurveTo(cx - rw * 0.85, cy + rh * 0.55, cx - rw, cy + s * 0.05);
      ctx.closePath();
      ctx.fill();

      // Subtle carrot horizontal root rings
      ctx.strokeStyle = 'rgba(130, 42, 6, 0.38)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.65, cy + s * 0.06);
      ctx.quadraticCurveTo(cx, cy + s * 0.1, cx + rw * 0.65, cy + s * 0.06);
      ctx.stroke();

      // Soil collar covering base
      ctx.fillStyle = 'rgba(64, 42, 22, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + rh * 0.55, rw * 1.08, s * 0.06, 0, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawRadish(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.28 * scale, s * 0.1, 0.3);

    // Broad lobed leafy greens
    var angles = [-2.25, -1.78, -1.32, -0.82];
    for (var i = 0; i < angles.length; i++) {
      var a = angles[i] + sway * 0.14;
      drawLobedLeaf(ctx, cx, cy - s * 0.04, s * (0.44 + (i % 2) * 0.07) * scale, s * 0.16 * scale, a, '#68b83d', '#3e7f25', 'rgba(205,245,165,0.45)');
    }

    // Bulbous crimson-magenta radish peeking with white tip
    if (g > 0.38) {
      var r = s * 0.22 * (0.55 + 0.45 * clamp((g - 0.38) / 0.62, 0, 1));
      var rg = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.18, r * 0.12, cx, cy + r * 0.15, r * 1.25);
      rg.addColorStop(0, '#ff6e91');
      rg.addColorStop(0.55, '#d62350');
      rg.addColorStop(0.84, '#f0dce0');
      rg.addColorStop(1, '#fff6f8');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.04, r, r * 0.88, 0, 0, TWO_PI);
      ctx.fill();

      // Glossy highlight crescent
      ctx.fillStyle = 'rgba(255, 225, 232, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.35, cy - r * 0.16, r * 0.24, r * 0.12, -0.6, 0, TWO_PI);
      ctx.fill();

      ctx.strokeStyle = 'rgba(95, 16, 38, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function drawBokChoy(ctx, cx, cy, s, g, sway) {
    var scale = 0.52 + g * 0.54;
    shadowEllipse(ctx, cx, cy + s * 0.11, s * 0.32 * scale, s * 0.12, 0.32);

    // Sculpted rosette of pale jade stems + dark glossy crinkled leaves
    var count = 7;
    for (var i = 0; i < count; i++) {
      var frac = (i / (count - 1)) - 0.5;
      var ang = -Math.PI * 0.5 + frac * 1.65 + sway * 0.08;
      var rDist = s * (0.36 + (1 - Math.abs(frac) * 0.6) * 0.14) * scale;
      var midX = cx + Math.cos(ang) * rDist * 0.45;
      var midY = cy + s * 0.03 + Math.sin(ang) * rDist * 0.45;
      var tipX = cx + Math.cos(ang) * rDist;
      var tipY = cy + s * 0.02 + Math.sin(ang) * rDist;

      // Broad glossy emerald blade
      drawLeaf(ctx, midX, midY, rDist * 0.72, s * 0.19 * scale, ang, i % 2 === 0 ? '#4ca338' : '#3d8f2d', '#245e1e', 'rgba(218, 240, 198, 0.62)');

      // Thick spoon-shaped pale jade-white petiole
      ctx.save();
      ctx.strokeStyle = '#e7f2d9';
      ctx.lineWidth = s * 0.11 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + frac * s * 0.12, cy + s * 0.08);
      ctx.quadraticCurveTo(midX, midY, lerp(midX, tipX, 0.35), lerp(midY, tipY, 0.35));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 168, 108, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    // Tight bright inner heart
    ctx.fillStyle = '#dcebc8';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.02, s * 0.13 * scale, s * 0.11 * scale, 0, 0, TWO_PI);
    ctx.fill();
  }

  function drawPotato(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.13, s * 0.36 * scale, s * 0.14, 0.32);

    // Subtle hilled earth mound at base
    if (g > 0.35) {
      ctx.fillStyle = '#6e4c2e';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.1, s * 0.34 * scale, s * 0.13 * scale, 0, Math.PI, TWO_PI);
      ctx.fill();
    }

    // Peeking golden-tan potato tubers when mature
    if (g > 0.62) {
      var tubers = [[-0.14, 0.1, 0.13, 0.09, -0.25], [0.15, 0.12, 0.11, 0.08, 0.3]];
      for (var t = 0; t < tubers.length; t++) {
        var tx = cx + tubers[t][0] * s;
        var ty = cy + tubers[t][1] * s;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(tubers[t][4]);
        var pg = ctx.createRadialGradient(-s * 0.03, -s * 0.02, 1, 0, 0, s * 0.14);
        pg.addColorStop(0, '#e3be82');
        pg.addColorStop(0.65, '#c29251');
        pg.addColorStop(1, '#8c612d');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, 0, tubers[t][2] * s, tubers[t][3] * s, 0, 0, TWO_PI);
        ctx.fill();
        // Potato eyes
        ctx.fillStyle = 'rgba(84, 52, 22, 0.55)';
        ctx.beginPath();
        ctx.arc(s * 0.04, -s * 0.01, 1.1, 0, TWO_PI);
        ctx.arc(-s * 0.03, s * 0.02, 1.0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }
    }

    // Bushy compound green foliage mound
    var clusters = [[-0.14, -0.1, -2.1], [0.14, -0.08, -0.95], [0, -0.24, -1.57], [-0.22, -0.02, -2.55], [0.22, -0.01, -0.58]];
    for (var i = 0; i < clusters.length; i++) {
      var lx = cx + clusters[i][0] * s * scale + sway * 1.6;
      var ly = cy + clusters[i][1] * s * scale;
      drawLeaf(ctx, lx, ly, s * 0.25 * scale, s * 0.14 * scale, clusters[i][2] + sway * 0.12, '#62a83d', '#3a7523', 'rgba(195,235,148,0.4)');
    }

    // Signature pale lavender-white star potato blossoms
    if (g > 0.5) {
      var blooms = [[-0.1, -0.28], [0.12, -0.22]];
      for (var b = 0; b < blooms.length; b++) {
        var bx = cx + blooms[b][0] * s * scale + sway * 2.1;
        var by = cy + blooms[b][1] * s * scale;
        for (var p = 0; p < 5; p++) {
          var pa = p * TWO_PI / 5;
          ctx.fillStyle = '#e5dcf5';
          ctx.beginPath();
          ctx.ellipse(bx + Math.cos(pa) * s * 0.048, by + Math.sin(pa) * s * 0.048, s * 0.046, s * 0.028, pa, 0, TWO_PI);
          ctx.fill();
        }
        ctx.fillStyle = '#f5c736';
        ctx.beginPath();
        ctx.arc(bx, by, s * 0.028, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  function drawOnion(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.26 * scale, s * 0.1, 0.3);

    // Tall hollow tubular blue-green onion shoots
    var shoots = [-0.26, -0.1, 0.06, 0.22];
    for (var i = 0; i < shoots.length; i++) {
      var bend = shoots[i] * s * 1.15 + sway * 4;
      var h = s * (0.58 - Math.abs(shoots[i]) * 0.45) * scale;
      drawStem(ctx, cx + shoots[i] * s * 0.18, cy - s * 0.04, cx + bend * 0.45, cy - h * 0.58, cx + bend, cy - h, s * 0.052, s * 0.018, i % 2 === 0 ? '#509e4a' : '#3f843a', 'rgba(182, 232, 175, 0.42)');
    }

    // Glossy copper-red papery onion bulb
    if (g > 0.35) {
      var r = s * 0.23 * (0.5 + 0.5 * clamp((g - 0.35) / 0.65, 0, 1));
      var og = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.12, r * 0.08, cx, cy + r * 0.12, r * 1.2);
      og.addColorStop(0, '#f2ab6e');
      og.addColorStop(0.5, '#c96332');
      og.addColorStop(0.9, '#8c3718');
      og.addColorStop(1, '#63230c');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.04, r, r * 0.86, 0, 0, TWO_PI);
      ctx.fill();

      // Vertical papery striations
      ctx.strokeStyle = 'rgba(255, 224, 185, 0.28)';
      ctx.lineWidth = 0.8;
      for (var st = -2; st <= 2; st++) {
        ctx.beginPath();
        ctx.moveTo(cx + st * r * 0.12, cy + s * 0.04 - r * 0.8);
        ctx.quadraticCurveTo(cx + st * r * 0.42, cy + s * 0.04, cx + st * r * 0.12, cy + s * 0.04 + r * 0.8);
        ctx.stroke();
      }
      // Gloss dot
      ctx.fillStyle = 'rgba(255, 238, 214, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.34, cy - r * 0.12, r * 0.2, r * 0.1, -0.5, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawWheatSheaf(ctx, cx, cy, s, g, sway, time, isGolden) {
    var scale = 0.52 + g * 0.55;
    shadowEllipse(ctx, cx, cy + s * 0.1, s * 0.3 * scale, s * 0.1, 0.28);

    // Radiant heirloom aura for Golden Wheat!
    if (isGolden && g > 0.65) {
      var pulse = 0.88 + Math.sin((time || 0) * 3.5) * 0.12;
      var ag = ctx.createRadialGradient(cx, cy - s * 0.26, s * 0.06, cx, cy - s * 0.24, s * 0.58 * pulse);
      ag.addColorStop(0, 'rgba(255, 238, 128, 0.55)');
      ag.addColorStop(0.5, 'rgba(255, 200, 62, 0.22)');
      ag.addColorStop(1, 'rgba(255, 190, 40, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.24, s * 0.58 * pulse, 0, TWO_PI);
      ctx.fill();
    }

    var stalks = 5;
    var stemCol = isGolden
      ? (g > 0.45 ? '#e0b034' : '#c9c24f')
      : (g > 0.55 ? '#c79f3e' : '#73ab42');
    var grainLit = isGolden ? '#fff08a' : (g > 0.55 ? '#f5cb5c' : '#b2cf55');
    var grainDark = isGolden ? '#d49a1a' : (g > 0.55 ? '#b88224' : '#7c9930');

    for (var i = 0; i < stalks; i++) {
      var f = (i / (stalks - 1)) - 0.5;
      var baseX = cx + f * s * 0.16;
      var h = s * (0.64 + (1 - Math.abs(f)) * 0.16) * scale;
      var tipX = baseX + f * s * 0.34 + sway * (4 + i * 0.6);
      var tipY = cy - h;

      drawStem(ctx, baseX, cy + s * 0.06, baseX + f * s * 0.1, cy - h * 0.5, tipX, tipY, s * 0.032, s * 0.018, stemCol, isGolden ? 'rgba(255,250,200,0.6)' : null);

      // Interlocking plump wheat ear spikelets
      var ang = Math.atan2(tipY - (cy - h * 0.5), tipX - (baseX + f * s * 0.1));
      var earStart = 0.56;
      for (var k = 0; k < 5; k++) {
        var t = lerp(earStart, 0.96, k / 4);
        var ex = lerp(baseX, tipX, t);
        var ey = lerp(cy + s * 0.06, tipY, t);
        var gw = s * 0.062 * scale * (1 - k * 0.08);
        var gh = s * 0.034 * scale;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = grainLit;
        ctx.beginPath();
        ctx.ellipse(0, -gh * 0.85, gw, gh, -0.35, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = grainDark;
        ctx.beginPath();
        ctx.ellipse(0, gh * 0.85, gw, gh, 0.35, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      // Fine golden awns whiskering from tip
      if (g > 0.45) {
        ctx.strokeStyle = isGolden ? 'rgba(255, 240, 150, 0.88)' : 'rgba(225, 192, 108, 0.72)';
        ctx.lineWidth = 0.7;
        for (var w = -1; w <= 1; w++) {
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX + Math.cos(ang + w * 0.24) * s * 0.16, tipY + Math.sin(ang + w * 0.24) * s * 0.16);
          ctx.stroke();
        }
      }
    }

    // Floating sparkle motes for Golden Wheat
    if (isGolden && g > 0.7) {
      var tt = time || 0;
      for (var sp = 0; sp < 4; sp++) {
        var phase = tt * 1.9 + sp * 1.57;
        var spx = cx + Math.cos(phase * 1.2 + sp) * s * 0.28;
        var spy = cy - s * 0.32 + Math.sin(phase) * s * 0.22;
        var sa = 0.45 + 0.55 * Math.sin(tt * 5 + sp * 2.1);
        ctx.save();
        ctx.translate(spx, spy);
        ctx.fillStyle = 'rgba(255, 248, 196, ' + sa.toFixed(3) + ')';
        var sr = s * 0.05;
        ctx.beginPath();
        ctx.moveTo(0, -sr);
        ctx.lineTo(sr * 0.28, -sr * 0.28);
        ctx.lineTo(sr, 0);
        ctx.lineTo(sr * 0.28, sr * 0.28);
        ctx.lineTo(0, sr);
        ctx.lineTo(-sr * 0.28, sr * 0.28);
        ctx.lineTo(-sr, 0);
        ctx.lineTo(-sr * 0.28, -sr * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawMorningGlory(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.3 * scale, s * 0.1, 0.28);

    // Delicate wooden trellis fan behind climbing vine
    ctx.save();
    ctx.strokeStyle = '#9c7348';
    ctx.lineWidth = Math.max(1.4, s * 0.042);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.08);
    ctx.lineTo(cx - s * 0.22, cy - s * 0.54);
    ctx.moveTo(cx, cy + s * 0.08);
    ctx.lineTo(cx, cy - s * 0.6);
    ctx.moveTo(cx, cy + s * 0.08);
    ctx.lineTo(cx + s * 0.22, cy - s * 0.54);
    ctx.moveTo(cx - s * 0.16, cy - s * 0.32);
    ctx.lineTo(cx + s * 0.16, cy - s * 0.32);
    ctx.stroke();
    ctx.restore();

    // Winding green vine + heart leaves
    drawStem(ctx, cx, cy + s * 0.05, cx - s * 0.2, cy - s * 0.2, cx + s * 0.06, cy - s * 0.52, s * 0.036, s * 0.02, '#3d7d2f');
    var leafPts = [[-0.14, -0.12, -2.5], [0.14, -0.18, -0.5], [-0.12, -0.34, -2.2], [0.12, -0.4, -0.8]];
    for (var i = 0; i < leafPts.length; i++) {
      drawLeaf(ctx, cx + leafPts[i][0] * s, cy + leafPts[i][1] * s, s * 0.21 * scale, s * 0.13 * scale, leafPts[i][2] + sway * 0.12, '#5aa83f', '#347024', 'rgba(195,235,148,0.45)');
    }

    // Vibrant purple-blue trumpet morning glory blooms
    if (g > 0.5) {
      var blooms = [[-0.15, -0.32, '#5e4ae3'], [0.14, -0.44, '#7d44e0'], [0.02, -0.22, '#4567e6']];
      for (var b = 0; b < blooms.length; b++) {
        var bx = cx + blooms[b][0] * s + sway * 1.8;
        var by = cy + blooms[b][1] * s;
        var br = s * 0.135 * clamp((g - 0.45) / 0.55, 0.4, 1);

        var bg = ctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
        bg.addColorStop(0, '#fff7dc');
        bg.addColorStop(0.28, '#e3e8ff');
        bg.addColorStop(0.62, blooms[b][2]);
        bg.addColorStop(1, '#312594');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TWO_PI);
        ctx.fill();

        // Crisp pale star throat lines
        ctx.strokeStyle = 'rgba(255, 250, 235, 0.78)';
        ctx.lineWidth = Math.max(0.7, br * 0.14);
        for (var st = 0; st < 5; st++) {
          var sa = st * TWO_PI / 5 + 0.3;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(sa) * br * 0.62, by + Math.sin(sa) * br * 0.62);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd859';
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.16, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  function drawBeetroot(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.28 * scale, s * 0.11, 0.3);

    // Distinct red-veined stems & glossy deep green leaves
    var angles = [-2.18, -1.78, -1.35, -0.92];
    for (var i = 0; i < angles.length; i++) {
      var a = angles[i] + sway * 0.12;
      var ex = cx + Math.cos(a) * s * 0.18;
      var ey = cy - s * 0.14 + Math.sin(a) * s * 0.12;
      drawStem(ctx, cx, cy - s * 0.04, cx + Math.cos(a) * s * 0.08, cy - s * 0.08, ex, ey, s * 0.048, s * 0.032, '#a61c4e');
      drawLeaf(ctx, ex, ey, s * 0.3 * scale, s * 0.15 * scale, a, '#48963c', '#295e23', '#cf386e');
    }

    // Deep burgundy-crimson beetroot shoulders peeking from loam
    if (g > 0.38) {
      var r = s * 0.23 * (0.55 + 0.45 * clamp((g - 0.38) / 0.62, 0, 1));
      var bg = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.18, r * 0.1, cx, cy + r * 0.12, r * 1.15);
      bg.addColorStop(0, '#c7265e');
      bg.addColorStop(0.55, '#8c113d');
      bg.addColorStop(1, '#4f0722');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.04, r, r * 0.85, 0, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = 'rgba(245, 175, 200, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.32, cy - r * 0.18, r * 0.24, r * 0.12, -0.5, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawTomato(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.32 * scale, s * 0.11, 0.32);

    // Tall bamboo stake behind plant
    ctx.save();
    ctx.strokeStyle = '#b59359';
    ctx.lineWidth = Math.max(2, s * 0.065);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.03, cy + s * 0.08);
    ctx.lineTo(cx + s * 0.05, cy - s * 0.66);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(84, 58, 22, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.01, cy - s * 0.28);
    ctx.lineTo(cx + s * 0.08, cy - s * 0.28);
    ctx.stroke();
    ctx.restore();

    // Compound tomato bush leaves
    var lPts = [[-0.14, -0.14, -2.5], [0.16, -0.16, -0.55], [-0.16, -0.36, -2.2], [0.16, -0.4, -0.7], [0, -0.5, -1.55]];
    for (var i = 0; i < lPts.length; i++) {
      drawLobedLeaf(ctx, cx + lPts[i][0] * s * 0.5 + sway * 1.4, cy + lPts[i][1] * s, s * 0.27 * scale, s * 0.13 * scale, lPts[i][2] + sway * 0.1, '#58a637', '#336e22', 'rgba(188,232,145,0.4)');
    }

    // Hanging clusters of glossy ribbed scarlet tomatoes
    if (g > 0.45) {
      var ripen = clamp((g - 0.45) / 0.55, 0, 1);
      var col = lerpColor([142, 184, 66], [224, 42, 32], ripen);
      var dark = lerpColor([88, 122, 38], [148, 18, 12], ripen);
      var fruits = [[-0.13, -0.18, 0.115], [0.11, -0.24, 0.125], [-0.02, -0.38, 0.105]];
      for (var f = 0; f < fruits.length; f++) {
        var fx = cx + fruits[f][0] * s + sway * 1.5;
        var fy = cy + fruits[f][1] * s;
        var fr = fruits[f][2] * s * (0.7 + ripen * 0.3);

        var fg = ctx.createRadialGradient(fx - fr * 0.32, fy - fr * 0.28, fr * 0.1, fx, fy, fr * 1.15);
        fg.addColorStop(0, '#ff8773');
        fg.addColorStop(0.42, col);
        fg.addColorStop(1, dark);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(fx, fy, fr * 1.08, fr * 0.94, 0, 0, TWO_PI);
        ctx.fill();

        // Specular gloss dot
        ctx.fillStyle = 'rgba(255, 240, 235, 0.65)';
        ctx.beginPath();
        ctx.ellipse(fx - fr * 0.36, fy - fr * 0.28, fr * 0.26, fr * 0.14, -0.6, 0, TWO_PI);
        ctx.fill();

        // Star green calyx cap
        ctx.fillStyle = '#3b7a24';
        for (var c = 0; c < 4; c++) {
          var ca = c * Math.PI * 0.5 + 0.4;
          ctx.beginPath();
          ctx.moveTo(fx, fy - fr * 0.72);
          ctx.lineTo(fx + Math.cos(ca) * fr * 0.52, fy - fr * 0.72 + Math.sin(ca) * fr * 0.24);
          ctx.strokeStyle = '#3b7a24';
          ctx.lineWidth = Math.max(1.2, fr * 0.22);
          ctx.stroke();
        }
      }
    }
  }

  function drawStrawberry(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.34 * scale, s * 0.12, 0.3);

    // Low spreading toothed dark-green strawberry foliage
    var leaves = [[-2.45, 0.3], [-1.92, 0.34], [-1.22, 0.34], [-0.68, 0.3], [-1.57, 0.28]];
    for (var i = 0; i < leaves.length; i++) {
      drawLobedLeaf(ctx, cx, cy - s * 0.06, s * leaves[i][1] * scale, s * 0.15 * scale, leaves[i][0] + sway * 0.1, '#58a33a', '#316e21', 'rgba(195,235,148,0.42)');
    }

    // Delicate white 5-petal blossom
    var bx = cx + s * 0.16;
    var by = cy - s * 0.22;
    for (var p = 0; p < 5; p++) {
      var pa = p * TWO_PI / 5;
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.ellipse(bx + Math.cos(pa) * s * 0.045, by + Math.sin(pa) * s * 0.045, s * 0.042, s * 0.028, pa, 0, TWO_PI);
      ctx.fill();
    }
    ctx.fillStyle = '#f7c936';
    ctx.beginPath();
    ctx.arc(bx, by, s * 0.028, 0, TWO_PI);
    ctx.fill();

    // Glossy ruby-red heart strawberries with golden seeds
    if (g > 0.45) {
      var berries = [[-0.17, 0.0, 0.11], [0.02, 0.04, 0.12], [0.19, 0.01, 0.1]];
      for (var b = 0; b < berries.length; b++) {
        var fx = cx + berries[b][0] * s;
        var fy = cy + berries[b][1] * s;
        var r = berries[b][2] * s * clamp((g - 0.4) / 0.6, 0.55, 1);

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate((b - 1) * 0.16);

        var bg = ctx.createRadialGradient(-r * 0.28, -r * 0.25, r * 0.1, 0, 0, r * 1.3);
        bg.addColorStop(0, '#ff5c6c');
        bg.addColorStop(0.55, '#d61c32');
        bg.addColorStop(1, '#8c0d1f');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(0, r * 1.15);
        ctx.bezierCurveTo(-r * 1.05, r * 0.3, -r * 1.02, -r * 0.85, 0, -r * 0.68);
        ctx.bezierCurveTo(r * 1.02, -r * 0.85, r * 1.05, r * 0.3, 0, r * 1.15);
        ctx.closePath();
        ctx.fill();

        // Tiny recessed golden achenes (seeds)
        ctx.fillStyle = '#ffe07d';
        var seeds = [[-0.36, -0.18], [0.32, -0.2], [0, 0.05], [-0.28, 0.32], [0.28, 0.3], [0, 0.62]];
        for (var sd = 0; sd < seeds.length; sd++) {
          ctx.beginPath();
          ctx.arc(seeds[sd][0] * r, seeds[sd][1] * r, Math.max(0.75, r * 0.1), 0, TWO_PI);
          ctx.fill();
        }

        // Leafy green cap
        ctx.fillStyle = '#408c28';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.65, r * 0.38, r * 0.18, -0.4, 0, TWO_PI);
        ctx.ellipse(r * 0.32, -r * 0.65, r * 0.38, r * 0.18, 0.4, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawSweetPotato(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.38 * scale, s * 0.14, 0.32);

    // Trailing vine stems
    drawStem(ctx, cx - s * 0.36, cy + s * 0.08, cx - s * 0.1, cy - s * 0.14, cx + s * 0.36, cy + s * 0.06, s * 0.032, s * 0.024, '#5a6e38');

    // Heart-shaped purplish-tinted trailing leaves
    var pts = [[-0.24, -0.02, -2.6], [-0.08, -0.14, -2.1], [0.1, -0.15, -1.0], [0.26, -0.02, -0.5], [0, -0.06, -1.57]];
    for (var i = 0; i < pts.length; i++) {
      drawLeaf(ctx, cx + pts[i][0] * s * scale, cy + pts[i][1] * s * scale, s * 0.25 * scale, s * 0.16 * scale, pts[i][2] + sway * 0.1, i % 2 === 0 ? '#5fa13f' : '#6c8a47', '#3f632e', 'rgba(195, 138, 178, 0.55)');
    }

    // Terracotta-rose tapered sweet potato peeking beneath canopy
    if (g > 0.55) {
      ctx.save();
      ctx.translate(cx + s * 0.04, cy + s * 0.1);
      ctx.rotate(-0.18);
      var sg = ctx.createRadialGradient(-s * 0.05, -s * 0.03, 1, 0, 0, s * 0.24);
      sg.addColorStop(0, '#eb8b60');
      sg.addColorStop(0.55, '#c25132');
      sg.addColorStop(1, '#7d2f1a');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.22, s * 0.095, 0, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRice(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;

    // Subtle flooded paddy water sheen beneath stalks
    var wg = ctx.createRadialGradient(cx, cy + s * 0.06, s * 0.04, cx, cy + s * 0.08, s * 0.42);
    wg.addColorStop(0, 'rgba(162, 212, 214, 0.48)');
    wg.addColorStop(0.7, 'rgba(102, 162, 168, 0.28)');
    wg.addColorStop(1, 'rgba(84, 130, 128, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.08, s * 0.42, s * 0.16, 0, 0, TWO_PI);
    ctx.fill();

    // Tall arching emerald grass blades + heavy drooping golden-jade panicles
    var stalks = 6;
    for (var i = 0; i < stalks; i++) {
      var f = (i / (stalks - 1)) - 0.5;
      var bx = cx + f * s * 0.24;
      var h = s * (0.58 + (i % 2) * 0.1) * scale;
      var droop = f * s * 0.42 + sway * 5;
      var tx = bx + droop;
      var ty = cy - h + Math.abs(f) * s * 0.2;

      drawStem(ctx, bx, cy + s * 0.08, bx + droop * 0.35, cy - h * 0.85, tx, ty, s * 0.028, s * 0.014, g > 0.65 ? '#8fae3e' : '#4fa83c');

      // Drooping beaded rice panicles when maturing
      if (g > 0.52) {
        var rCol = lerpColor([142, 198, 72], [235, 206, 102], clamp((g - 0.52) / 0.48, 0, 1));
        for (var k = 0; k < 4; k++) {
          var kt = k / 3;
          var px = tx + (f < 0 ? -1 : 1) * kt * s * 0.06;
          var py = ty + kt * s * 0.12;
          ctx.fillStyle = rCol;
          ctx.beginPath();
          ctx.ellipse(px, py, s * 0.028, s * 0.044, f * 0.6, 0, TWO_PI);
          ctx.fill();
        }
      }
    }
  }

  function drawBroccoli(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.32 * scale, s * 0.12, 0.32);

    // Broad wavy blue-green outer collar leaves
    var lAngles = [-2.6, -2.05, -1.08, -0.52];
    for (var i = 0; i < lAngles.length; i++) {
      drawLobedLeaf(ctx, cx, cy - s * 0.04, s * 0.36 * scale, s * 0.16 * scale, lAngles[i] + sway * 0.08, '#4f9952', '#2d6334', 'rgba(182, 224, 178, 0.52)');
    }

    // Thick pale-jade stalk
    ctx.fillStyle = '#7fc26b';
    ctx.fillRect(cx - s * 0.08 * scale, cy - s * 0.14 * scale, s * 0.16 * scale, s * 0.24 * scale);

    // Lush domed emerald broccoli floret head made of layered stippled puffs
    var puffs = [
      [-0.14, -0.2, 0.14, '#297036'],
      [0.14, -0.2, 0.14, '#256630'],
      [0, -0.29, 0.17, '#348742'],
      [-0.08, -0.28, 0.13, '#419c4d'],
      [0.09, -0.27, 0.13, '#31803c'],
      [0, -0.21, 0.15, '#2e7839']
    ];
    for (var p = 0; p < puffs.length; p++) {
      var px = cx + puffs[p][0] * s * scale + sway * 1.1;
      var py = cy + puffs[p][1] * s * scale;
      var pr = puffs[p][2] * s * scale;
      ctx.fillStyle = puffs[p][3];
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TWO_PI);
      ctx.fill();

      // Highlight florets
      ctx.fillStyle = 'rgba(155, 224, 130, 0.32)';
      ctx.beginPath();
      ctx.arc(px - pr * 0.28, py - pr * 0.28, pr * 0.42, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawCorn(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.52;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.28 * scale, s * 0.1, 0.3);

    // Long arching ribbon corn leaves
    var lDefs = [[-0.02, -0.1, -2.55], [0.02, -0.16, -0.58], [-0.02, -0.32, -2.4], [0.02, -0.38, -0.7]];
    for (var i = 0; i < lDefs.length; i++) {
      drawLeaf(ctx, cx + lDefs[i][0] * s, cy + lDefs[i][1] * s * scale, s * 0.38 * scale, s * 0.1 * scale, lDefs[i][2] + sway * 0.14, '#6ab33a', '#3d7823', 'rgba(218,242,165,0.5)', 4);
    }

    // Tall segmented sturdy corn stalk
    drawStem(ctx, cx, cy + s * 0.08, cx + sway * 2, cy - s * 0.3, cx + sway * 4, cy - s * 0.64 * scale, s * 0.072, s * 0.036, '#50942e', 'rgba(200,235,140,0.45)');

    // Top golden branching tassel
    if (g > 0.45) {
      var tx = cx + sway * 4;
      var ty = cy - s * 0.64 * scale;
      ctx.strokeStyle = '#d9b54a';
      ctx.lineWidth = Math.max(0.9, s * 0.026);
      for (var t = -1; t <= 1; t++) {
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + t * s * 0.11, ty - s * 0.11);
        ctx.stroke();
      }
    }

    // Plump partially-husked golden corn cob with silky amber tuft
    if (g > 0.55) {
      ctx.save();
      ctx.translate(cx + s * 0.09 + sway * 1.6, cy - s * 0.3 * scale);
      ctx.rotate(0.32);

      // Golden cob
      var cg = ctx.createLinearGradient(-s * 0.07, 0, s * 0.07, 0);
      cg.addColorStop(0, '#ffe366');
      cg.addColorStop(0.6, '#f2b824');
      cg.addColorStop(1, '#ba8212');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.085, s * 0.18, 0, 0, TWO_PI);
      ctx.fill();

      // Kernel grid lines
      ctx.strokeStyle = 'rgba(155, 102, 12, 0.38)';
      ctx.lineWidth = 0.7;
      for (var row = -2; row <= 2; row++) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.072, row * s * 0.055);
        ctx.lineTo(s * 0.072, row * s * 0.055);
        ctx.stroke();
      }

      // Peeled green husk base
      ctx.fillStyle = '#5da338';
      ctx.beginPath();
      ctx.ellipse(-s * 0.04, s * 0.1, s * 0.06, s * 0.11, -0.3, 0, TWO_PI);
      ctx.ellipse(s * 0.04, s * 0.1, s * 0.06, s * 0.11, 0.3, 0, TWO_PI);
      ctx.fill();

      // Flowing golden corn silk
      ctx.strokeStyle = '#d98f32';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.18);
      ctx.quadraticCurveTo(s * 0.06, -s * 0.25, s * 0.02, -s * 0.28);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawChilli(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.32 * scale, s * 0.11, 0.32);

    // Compact dark glossy pepper bush
    drawStem(ctx, cx, cy + s * 0.08, cx, cy - s * 0.16, cx + sway * 1.4, cy - s * 0.36 * scale, s * 0.05, s * 0.025, '#3b6b28');
    var leaves = [[-0.14, -0.18, -2.5], [0.14, -0.2, -0.6], [-0.12, -0.36, -2.1], [0.12, -0.36, -0.9], [0, -0.44, -1.57]];
    for (var i = 0; i < leaves.length; i++) {
      drawLeaf(ctx, cx + leaves[i][0] * s * 0.6 + sway * 1.1, cy + leaves[i][1] * s * scale, s * 0.26 * scale, s * 0.12 * scale, leaves[i][2] + sway * 0.1, '#4b9c33', '#29631d', 'rgba(182, 232, 145, 0.4)');
    }

    // Hanging fiery crimson & emerald curved chilli pods
    if (g > 0.48) {
      var pods = [[-0.15, -0.12, 0.35, '#e02121', '#8f0c0c'], [0.02, -0.08, -0.15, '#ff3526', '#9e100c'], [0.17, -0.14, -0.4, '#3da12f', '#216119']];
      for (var p = 0; p < pods.length; p++) {
        ctx.save();
        ctx.translate(cx + pods[p][0] * s + sway * 1.3, cy + pods[p][1] * s);
        ctx.rotate(pods[p][2]);
        var cg = ctx.createLinearGradient(-s * 0.04, 0, s * 0.05, 0);
        cg.addColorStop(0, pods[p][3]);
        cg.addColorStop(1, pods[p][4]);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(-s * 0.042, -s * 0.08);
        ctx.quadraticCurveTo(s * 0.055, -s * 0.06, s * 0.03, s * 0.15);
        ctx.quadraticCurveTo(-s * 0.015, s * 0.12, -s * 0.042, -s * 0.08);
        ctx.closePath();
        ctx.fill();

        // Crisp glossy highlight
        ctx.strokeStyle = 'rgba(255, 225, 210, 0.58)';
        ctx.lineWidth = Math.max(0.8, s * 0.02);
        ctx.beginPath();
        ctx.moveTo(-s * 0.01, -s * 0.05);
        ctx.quadraticCurveTo(s * 0.02, s * 0.02, s * 0.012, s * 0.08);
        ctx.stroke();

        // Green calyx stem cap
        ctx.fillStyle = '#337522';
        ctx.beginPath();
        ctx.ellipse(-s * 0.01, -s * 0.085, s * 0.045, s * 0.025, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawBlueberry(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.12, s * 0.34 * scale, s * 0.12, 0.32);

    // Compact twiggy shrub base
    drawStem(ctx, cx, cy + s * 0.06, cx - s * 0.14, cy - s * 0.16, cx - s * 0.2, cy - s * 0.34 * scale, s * 0.036, s * 0.018, '#6b5239');
    drawStem(ctx, cx, cy + s * 0.06, cx + s * 0.14, cy - s * 0.14, cx + s * 0.2, cy - s * 0.32 * scale, s * 0.036, s * 0.018, '#6b5239');

    var leaves = [
      [-0.22, -0.14, -2.5], [0.22, -0.14, -0.6], [-0.14, -0.3, -2.1],
      [0.14, -0.3, -0.9], [0, -0.38, -1.57], [-0.06, -0.18, -1.8], [0.06, -0.18, -1.3]
    ];
    for (var i = 0; i < leaves.length; i++) {
      drawLeaf(ctx, cx + leaves[i][0] * s * 0.65 + sway, cy + leaves[i][1] * s * scale, s * 0.22 * scale, s * 0.12 * scale, leaves[i][2] + sway * 0.1, '#4c994a', '#2c662e', 'rgba(190,230,175,0.42)');
    }

    // Lush clusters of dusty indigo-cobalt blueberries
    if (g > 0.48) {
      var berries = [
        [-0.14, -0.22], [-0.06, -0.16], [-0.18, -0.12],
        [0.1, -0.24], [0.18, -0.18], [0.08, -0.12],
        [0, -0.3]
      ];
      for (var b = 0; b < berries.length; b++) {
        var bx = cx + berries[b][0] * s + sway * 1.1;
        var by = cy + berries[b][1] * s;
        var br = s * 0.072 * clamp((g - 0.44) / 0.56, 0.5, 1);

        var bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
        bg.addColorStop(0, '#8ba3f5');
        bg.addColorStop(0.55, '#4155ad');
        bg.addColorStop(1, '#202b63');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TWO_PI);
        ctx.fill();

        // Powdery bloom highlight
        ctx.fillStyle = 'rgba(220, 232, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.28, br * 0.28, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  function drawMelon(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.14, s * 0.36 * scale, s * 0.13, 0.34);

    // Broad vine leaves behind melon
    drawLobedLeaf(ctx, cx - s * 0.06, cy - s * 0.06, s * 0.3 * scale, s * 0.18 * scale, -2.55 + sway * 0.08, '#5aa63c', '#357324', 'rgba(195,235,148,0.42)');
    drawLobedLeaf(ctx, cx + s * 0.06, cy - s * 0.08, s * 0.28 * scale, s * 0.16 * scale, -0.65 + sway * 0.08, '#519c35', '#2e691e', 'rgba(195,235,148,0.4)');

    // Coiled curling tendril
    ctx.strokeStyle = '#6db342';
    ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath();
    ctx.arc(cx + s * 0.26, cy - s * 0.1, s * 0.055, 0, Math.PI * 1.65);
    ctx.stroke();

    // Netted cantaloupe melon
    if (g > 0.38) {
      var r = s * 0.24 * (0.55 + 0.45 * clamp((g - 0.38) / 0.62, 0, 1));
      var mg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.26, r * 0.08, cx, cy, r * 1.2);
      mg.addColorStop(0, '#f0dec0');
      mg.addColorStop(0.55, '#cbb181');
      mg.addColorStop(1, '#8c7448');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.05, r * 0.94, 0, 0, TWO_PI);
      ctx.fill();

      // Authentic corky netting criss-cross
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.05, r * 0.94, 0, 0, TWO_PI);
      ctx.clip();
      ctx.strokeStyle = 'rgba(246, 236, 212, 0.48)';
      ctx.lineWidth = Math.max(0.7, s * 0.02);
      for (var n = -3; n <= 3; n++) {
        ctx.beginPath();
        ctx.moveTo(cx + n * r * 0.36 - r, cy - r);
        ctx.lineTo(cx + n * r * 0.36 + r, cy + r);
        ctx.moveTo(cx + n * r * 0.36 + r, cy - r);
        ctx.lineTo(cx + n * r * 0.36 - r, cy + r);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawWatermelon(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.14, s * 0.4 * scale, s * 0.14, 0.36);

    // Broad lobed dark-green vine leaves
    drawLobedLeaf(ctx, cx - s * 0.08, cy - s * 0.08, s * 0.32 * scale, s * 0.17 * scale, -2.55 + sway * 0.08, '#4e9634', '#2c611c', 'rgba(182,228,138,0.42)');
    drawLobedLeaf(ctx, cx + s * 0.1, cy - s * 0.08, s * 0.3 * scale, s * 0.16 * scale, -0.58 + sway * 0.08, '#4a9131', '#285919', 'rgba(182,228,138,0.4)');

    // Large striped emerald watermelon
    if (g > 0.38) {
      var rx = s * 0.31 * (0.55 + 0.45 * clamp((g - 0.38) / 0.62, 0, 1));
      var ry = rx * 0.78;

      var wg = ctx.createRadialGradient(cx - rx * 0.32, cy - ry * 0.32, rx * 0.08, cx, cy, rx * 1.15);
      wg.addColorStop(0, '#62b352');
      wg.addColorStop(0.55, '#2f7a34');
      wg.addColorStop(1, '#143d18');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.01, rx, ry, 0, 0, TWO_PI);
      ctx.fill();

      // Wavy dark-forest vertical watermelon stripes
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.01, rx, ry, 0, 0, TWO_PI);
      ctx.clip();
      ctx.strokeStyle = 'rgba(16, 48, 20, 0.65)';
      ctx.lineWidth = Math.max(2.2, rx * 0.16);
      for (var st = -2; st <= 2; st++) {
        ctx.beginPath();
        ctx.moveTo(cx + st * rx * 0.34, cy - ry * 1.1);
        ctx.bezierCurveTo(
          cx + st * rx * 0.48 - 2, cy - ry * 0.25,
          cx + st * rx * 0.48 + 2, cy + ry * 0.35,
          cx + st * rx * 0.34, cy + ry * 1.1
        );
        ctx.stroke();
      }
      ctx.restore();

      // Glossy sunlit rind sheen
      ctx.fillStyle = 'rgba(218, 250, 205, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.28, cy - ry * 0.32, rx * 0.32, ry * 0.18, -0.35, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawPumpkin(ctx, cx, cy, s, g, sway) {
    var scale = 0.55 + g * 0.5;
    shadowEllipse(ctx, cx, cy + s * 0.15, s * 0.4 * scale, s * 0.14, 0.38);

    // Broad pumpkin vine leaves & curling tendril
    drawLobedLeaf(ctx, cx - s * 0.12, cy - s * 0.1, s * 0.3 * scale, s * 0.19 * scale, -2.55 + sway * 0.08, '#4e9434', '#2c5c1c', 'rgba(182,226,136,0.42)');
    drawLobedLeaf(ctx, cx + s * 0.12, cy - s * 0.12, s * 0.28 * scale, s * 0.17 * scale, -0.58 + sway * 0.08, '#488a2f', '#265218', 'rgba(182,226,136,0.4)');

    // Multi-ribbed plump harvest orange pumpkin
    if (g > 0.36) {
      var ripen = clamp((g - 0.36) / 0.64, 0, 1);
      var rx = s * 0.31 * (0.55 + 0.45 * ripen);
      var ry = rx * 0.72;
      var bodyLit = lerpColor([104, 150, 58], [247, 130, 32], ripen);
      var bodyMid = lerpColor([72, 112, 38], [224, 98, 16], ripen);
      var bodyShade = lerpColor([42, 68, 22], [156, 56, 8], ripen);

      // Outer left & right ribs
      ctx.fillStyle = bodyShade;
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.54, cy + s * 0.01, rx * 0.44, ry * 0.9, -0.1, 0, TWO_PI);
      ctx.ellipse(cx + rx * 0.54, cy + s * 0.01, rx * 0.44, ry * 0.9, 0.1, 0, TWO_PI);
      ctx.fill();

      // Inner left & right ribs
      ctx.fillStyle = bodyMid;
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.28, cy + s * 0.01, rx * 0.38, ry * 0.96, -0.05, 0, TWO_PI);
      ctx.ellipse(cx + rx * 0.28, cy + s * 0.01, rx * 0.38, ry * 0.96, 0.05, 0, TWO_PI);
      ctx.fill();

      // Center sunlit front rib
      var cg = ctx.createRadialGradient(cx - rx * 0.08, cy - ry * 0.3, rx * 0.05, cx, cy, rx * 0.6);
      cg.addColorStop(0, lerpColor([154, 198, 86], [255, 178, 72], ripen));
      cg.addColorStop(0.6, bodyLit);
      cg.addColorStop(1, bodyShade);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.01, rx * 0.34, ry, 0, 0, TWO_PI);
      ctx.fill();

      // Fluted woody curved stem
      ctx.save();
      ctx.strokeStyle = '#4e6326';
      ctx.lineWidth = Math.max(2.6, rx * 0.2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry * 0.85);
      ctx.quadraticCurveTo(cx + rx * 0.06, cy - ry * 1.25, cx + rx * 0.22, cy - ry * 1.32);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(182, 204, 128, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     Main Crop Dispatcher
     Accepts progress 0..1 (or discrete stage > 1 scaled as stage / 3).
     ------------------------------------------------------------------------ */
  function drawCrop(ctx, cropId, stage, cx, cy, size, time) {
    var s = Math.max(12, size || 40);
    var t = time || 0;
    var p = stage > 1 ? clamp(stage / 3, 0, 1) : clamp(stage || 0, 0, 1);
    var crop = getCrop(cropId);
    var sway = Math.sin(t * 2.2 + cx * 0.04 + cy * 0.03) * 0.7;

    // Stage 0: Seeds (0 .. 0.24)
    if (p < 0.24) {
      var shape = (cropId === 'radish' || cropId === 'broccoli' || cropId === 'bok_choy' || cropId === 'blueberries') ? 'round' : 'oval';
      drawSeedMound(ctx, cx, cy, s, crop.stageColors[0], shape);
      return;
    }

    // Stage 1: Tender Sprout (0.24 .. 0.50)
    if (p < 0.5) {
      var sp = (p - 0.24) / 0.26;
      drawSprout(ctx, cx, cy, s, sp, sway, crop.stageColors[1], crop.stageColors[2], crop.id === 'golden_wheat' ? '#c9b342' : '#589c31');
      return;
    }

    // Stage 2 -> 3: Growing & Fully Mature Botanical Spec (0.50 .. 1.0)
    var g = clamp((p - 0.5) / 0.5, 0, 1);

    ctx.save();
    switch (crop.id) {
      case 'carrots':        drawCarrot(ctx, cx, cy, s, g, sway); break;
      case 'radish':         drawRadish(ctx, cx, cy, s, g, sway); break;
      case 'bok_choy':       drawBokChoy(ctx, cx, cy, s, g, sway); break;
      case 'potatoes':       drawPotato(ctx, cx, cy, s, g, sway); break;
      case 'onions':         drawOnion(ctx, cx, cy, s, g, sway); break;
      case 'wheat':          drawWheatSheaf(ctx, cx, cy, s, g, sway, t, false); break;
      case 'morning_glory':  drawMorningGlory(ctx, cx, cy, s, g, sway); break;
      case 'beetroots':      drawBeetroot(ctx, cx, cy, s, g, sway); break;
      case 'tomatoes':       drawTomato(ctx, cx, cy, s, g, sway); break;
      case 'strawberries':   drawStrawberry(ctx, cx, cy, s, g, sway); break;
      case 'sweet_potatoes': drawSweetPotato(ctx, cx, cy, s, g, sway); break;
      case 'rice':           drawRice(ctx, cx, cy, s, g, sway); break;
      case 'broccoli':       drawBroccoli(ctx, cx, cy, s, g, sway); break;
      case 'corn':           drawCorn(ctx, cx, cy, s, g, sway); break;
      case 'chillies':       drawChilli(ctx, cx, cy, s, g, sway); break;
      case 'blueberries':    drawBlueberry(ctx, cx, cy, s, g, sway); break;
      case 'melons':         drawMelon(ctx, cx, cy, s, g, sway); break;
      case 'watermelons':    drawWatermelon(ctx, cx, cy, s, g, sway); break;
      case 'pumpkins':       drawPumpkin(ctx, cx, cy, s, g, sway); break;
      case 'golden_wheat':   drawWheatSheaf(ctx, cx, cy, s, g, sway, t, true); break;
      default:               drawWheatSheaf(ctx, cx, cy, s, g, sway, t, false); break;
    }
    ctx.restore();
  }

  window.AgriArt = {
    CROPS: CROPS,
    CROPS_BY_ID: CROPS_BY_ID,
    getCrop: getCrop,
    drawEnvironment: drawEnvironment,
    drawPlotSoil: drawPlotSoil,
    drawCrop: drawCrop
  };
})();
