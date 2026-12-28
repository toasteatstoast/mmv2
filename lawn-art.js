/* =====================================================================
   Lawn Art — Procedural Realistic HTML5 Canvas Turf, Yards & Hardware
   Exports window.LawnArt:
     - YARDS: 5 distinct shaped client contracts
     - drawYardBackdrop(ctx, yard, vw, vh, time)
     - drawYardOverlay(ctx, yard, vw, vh, time)   (optional crisp AO / tree shade)
     - buildGrassTexture(isCut, vw, vh)
     - drawLitterItem(ctx, item, time)
     - drawMower(ctx, x, y, angle, active, turbo, wideDeck, time)
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- Deterministic PRNG for organic non-flickering textures ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundedRectPath(ctx, x, y, w, h, r, ccw) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + rad, y);
    if (!ccw) {
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
    } else {
      ctx.quadraticCurveTo(x, y, x, y + rad);
      ctx.lineTo(x, y + h - rad);
      ctx.quadraticCurveTo(x, y + h, x + rad, y + h);
      ctx.lineTo(x + w - rad, y + h);
      ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - rad);
      ctx.lineTo(x + w, y + rad);
      ctx.quadraticCurveTo(x + w, y, x + w - rad, y);
      ctx.lineTo(x + rad, y);
    }
    ctx.closePath();
  }

  function traceRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    roundedRectPath(ctx, x, y, w, h, r, false);
  }

  /* ---------- Texture Pattern Caches ---------- */
  let _mulchCanvas = null;
  function getMulchPattern(ctx) {
    if (!_mulchCanvas) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const g = c.getContext('2d');
      const rng = mulberry32(4117);
      g.fillStyle = '#4a3222';
      g.fillRect(0, 0, 96, 96);
      // Warm deep earth mottling
      for (let i = 0; i < 40; i++) {
        g.fillStyle = rng() > 0.5 ? 'rgba(92,62,40,0.42)' : 'rgba(38,24,15,0.42)';
        g.beginPath();
        g.ellipse(rng() * 96, rng() * 96, 6 + rng() * 12, 4 + rng() * 8, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      // Wood chips
      for (let i = 0; i < 240; i++) {
        const x = rng() * 96;
        const y = rng() * 96;
        const len = 3 + rng() * 7;
        const wid = 1.2 + rng() * 2.2;
        const ang = rng() * Math.PI;
        const palette = ['#6c472d', '#5b3b24', '#7e5536', '#3d2718', '#8a6040', '#4f331f'];
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.fillStyle = palette[(rng() * palette.length) | 0];
        g.fillRect(-len * 0.5, -wid * 0.5, len, wid);
        g.restore();
      }
      _mulchCanvas = c;
    }
    return ctx.createPattern(_mulchCanvas, 'repeat');
  }

  let _gravelCanvas = null;
  function getGravelPattern(ctx) {
    if (!_gravelCanvas) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const g = c.getContext('2d');
      const rng = mulberry32(9031);
      g.fillStyle = '#c8c0b2';
      g.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 380; i++) {
        const x = rng() * 96;
        const y = rng() * 96;
        const rx = 1.1 + rng() * 2.6;
        const ry = 0.9 + rng() * 2.0;
        const tones = ['#dad3c7', '#b6ae9f', '#9f9687', '#e5dfd5', '#aaa294', '#c5baa9'];
        g.fillStyle = tones[(rng() * tones.length) | 0];
        g.beginPath();
        g.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      _gravelCanvas = c;
    }
    return ctx.createPattern(_gravelCanvas, 'repeat');
  }

  let _concreteCanvas = null;
  function getConcretePattern(ctx) {
    if (!_concreteCanvas) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const g = c.getContext('2d');
      const rng = mulberry32(7213);
      g.fillStyle = '#d3d0c8';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 700; i++) {
        const v = 190 + (rng() * 44) | 0;
        const warm = (rng() * 8) | 0;
        g.fillStyle = `rgba(${v + warm}, ${v + (warm >> 1)}, ${v - 2}, ${0.14 + rng() * 0.16})`;
        g.fillRect(rng() * 128, rng() * 128, 1 + rng() * 2.2, 1 + rng() * 2.2);
      }
      for (let i = 0; i < 18; i++) {
        g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(85,80,72,0.07)';
        g.beginPath();
        g.arc(rng() * 128, rng() * 128, 8 + rng() * 20, 0, Math.PI * 2);
        g.fill();
      }
      _concreteCanvas = c;
    }
    return ctx.createPattern(_concreteCanvas, 'repeat');
  }

  /* ---------- Realistic Grass Texture Builder ---------- */
  function buildGrassTexture(isCut, vw, vh) {
    const w = Math.max(120, Math.round(vw || 560));
    const h = Math.max(100, Math.round(vh || 340));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const rng = mulberry32(isCut ? 20251 : 10193);

    if (!isCut) {
      // === TALL UNCUT LUSH MEADOW TURF ===
      const base = ctx.createLinearGradient(0, 0, w * 0.9, h);
      base.addColorStop(0, '#3a6f28');
      base.addColorStop(0.5, '#2f5f21');
      base.addColorStop(1, '#264e1c');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Organic sunlit & shaded mottling patches
      const patchCount = Math.round((w * h) / 2600);
      for (let i = 0; i < patchCount; i++) {
        const px = rng() * w;
        const py = rng() * h;
        const rx = 20 + rng() * 44;
        const ry = 14 + rng() * 32;
        const grd = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
        if (rng() > 0.45) {
          grd.addColorStop(0, 'rgba(92,148,46,0.22)');
          grd.addColorStop(1, 'rgba(92,148,46,0)');
        } else {
          grd.addColorStop(0, 'rgba(20,52,18,0.26)');
          grd.addColorStop(1, 'rgba(20,52,18,0)');
        }
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Deep thatch under-shadows
      const thatchCount = Math.round((w * h) / 140);
      ctx.fillStyle = 'rgba(18, 42, 13, 0.35)';
      for (let i = 0; i < thatchCount; i++) {
        ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 3, 1.5 + rng() * 2.5);
      }

      // Dense tall curved grass blades
      const bladeCount = Math.min(18000, Math.round((w * h) / 16));
      const bladePalette = [
        '#3d7926', '#4a8b2c', '#2e631e', '#589c32',
        '#346b22', '#65a838', '#275419', '#4f8f2e',
      ];
      ctx.lineCap = 'round';
      for (let i = 0; i < bladeCount; i++) {
        const bx = rng() * w;
        const by = rng() * h;
        const bh = 4.5 + rng() * 6.5;
        const lean = (rng() - 0.46) * 5.2;
        ctx.strokeStyle = bladePalette[(rng() * bladePalette.length) | 0];
        ctx.lineWidth = 0.8 + rng() * 0.9;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + lean * 0.4, by - bh * 0.6, bx + lean, by - bh);
        ctx.stroke();
      }

      // Subtle clover clusters & occasional tiny meadow wildflowers
      const cloverCount = Math.round((w * h) / 9500);
      for (let i = 0; i < cloverCount; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        ctx.fillStyle = 'rgba(104, 168, 58, 0.52)';
        for (let k = 0; k < 3; k++) {
          const a = k * 2.09 + rng() * 0.4;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 2.2, cy + Math.sin(a) * 1.9, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const speckCount = Math.round((w * h) / 16000);
      for (let i = 0; i < speckCount; i++) {
        const sx = rng() * w;
        const sy = rng() * h;
        const isDandelion = rng() > 0.52;
        ctx.fillStyle = isDandelion ? 'rgba(248, 224, 92, 0.72)' : 'rgba(248, 250, 240, 0.68)';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.1 + rng() * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // === FRESHLY CUT MANICURED STRIPED EMERALD TURF ===
      const base = ctx.createLinearGradient(0, 0, w, h);
      base.addColorStop(0, '#62b644');
      base.addColorStop(0.5, '#55a83b');
      base.addColorStop(1, '#4a9834');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Alternating diagonal manicured lawnmower stripes
      ctx.save();
      const angle = -0.58; // ~-33 degrees classic ballpark/suburban angle
      const diag = Math.hypot(w, h) * 1.35;
      const stripeW = Math.max(22, Math.min(36, Math.round(w * 0.056)));
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(angle);
      let idx = 0;
      for (let x = -diag; x < diag; x += stripeW) {
        if (idx % 2 === 0) {
          // Sunlit blades bent away
          const sg = ctx.createLinearGradient(x, 0, x + stripeW, 0);
          sg.addColorStop(0, 'rgba(164, 232, 98, 0.24)');
          sg.addColorStop(0.5, 'rgba(182, 242, 118, 0.30)');
          sg.addColorStop(1, 'rgba(164, 232, 98, 0.18)');
          ctx.fillStyle = sg;
        } else {
          // Shaded blades bent toward viewer
          const sg = ctx.createLinearGradient(x, 0, x + stripeW, 0);
          sg.addColorStop(0, 'rgba(32, 84, 24, 0.18)');
          sg.addColorStop(0.5, 'rgba(26, 72, 20, 0.26)');
          sg.addColorStop(1, 'rgba(32, 84, 24, 0.16)');
          ctx.fillStyle = sg;
        }
        ctx.fillRect(x, -diag, stripeW + 0.6, diag * 2);

        // Soft feathered roller edge line between stripes
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(16,44,12,0.08)';
        ctx.fillRect(x, -diag, 1.5, diag * 2);
        idx++;
      }
      ctx.restore();

      // Velvety short turf micro-grain
      const grainCount = Math.min(14000, Math.round((w * h) / 20));
      for (let i = 0; i < grainCount; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const light = rng() > 0.48;
        ctx.fillStyle = light
          ? `rgba(188, 242, 120, ${0.12 + rng() * 0.16})`
          : `rgba(28, 76, 20, ${0.10 + rng() * 0.16})`;
        ctx.fillRect(gx, gy, 1.2 + rng() * 1.1, 2.0 + rng() * 1.6);
      }

      // Gentle directional morning sunlight sheen
      const sun = ctx.createRadialGradient(w * 0.22, h * 0.14, 10, w * 0.35, h * 0.35, Math.max(w, h) * 0.85);
      sun.addColorStop(0, 'rgba(255, 248, 198, 0.16)');
      sun.addColorStop(0.55, 'rgba(255, 248, 198, 0.03)');
      sun.addColorStop(1, 'rgba(18, 48, 16, 0.12)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
    }

    return canvas;
  }

  /* ---------- Architectural & Garden Drawing Helpers ---------- */
  function drawWoodFence(ctx, x1, y1, x2, y2, thickness, shadowDx, shadowDy) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const rng = mulberry32(Math.round(x1 * 13 + y1 * 29 + len));

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);

    // Cast shadow on ground
    ctx.fillStyle = 'rgba(22, 34, 16, 0.28)';
    ctx.fillRect(shadowDx, shadowDy, len, thickness);

    // Fence backing beam
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(0, 0, len, thickness);

    // Individual weathered cedar slats
    const slatW = 10;
    const slats = Math.ceil(len / slatW);
    for (let i = 0; i < slats; i++) {
      const sx = i * slatW;
      const w = Math.min(slatW - 1, len - sx);
      const tone = ['#a97f56', '#9b724b', '#b48a60', '#8f6742', '#a17850'][(rng() * 5) | 0];
      ctx.fillStyle = tone;
      ctx.fillRect(sx, 0.5, w, thickness - 1);
      // Top highlight
      ctx.fillStyle = 'rgba(255, 232, 200, 0.24)';
      ctx.fillRect(sx, 0.5, w, Math.max(1.5, thickness * 0.28));
      // Wood grain hairline
      ctx.fillStyle = 'rgba(62, 38, 20, 0.22)';
      ctx.fillRect(sx, thickness * 0.55, w, 1);
    }

    // Fence posts every ~78px
    const postCount = Math.max(2, Math.floor(len / 78) + 1);
    for (let i = 0; i < postCount; i++) {
      const px = Math.min(len - 8, (i / (postCount - 1)) * (len - 8));
      ctx.fillStyle = '#7e5938';
      ctx.fillRect(px - 1, -2, 10, thickness + 4);
      ctx.fillStyle = '#be966c';
      ctx.fillRect(px, -1, 8, thickness + 2);
      ctx.strokeStyle = 'rgba(54, 34, 18, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 1, -2, 10, thickness + 4);
    }

    ctx.restore();
  }

  function drawFlowerCluster(ctx, cx, cy, r, colors, rng) {
    // Leafy green cushion shadow
    ctx.fillStyle = 'rgba(18, 36, 14, 0.30)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 2.5, r * 1.12, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Layered dark-to-light foliage leaves
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
      const lr = r * (0.55 + rng() * 0.35);
      ctx.fillStyle = i % 2 === 0 ? '#2f6a24' : '#408530';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * lr * 0.65, cy + Math.sin(a) * lr * 0.58, lr * 0.6, lr * 0.42, a, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blossoms with petals & golden centers
    const blooms = 3 + ((rng() * 4) | 0);
    for (let b = 0; b < blooms; b++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * r * 0.58;
      const bx = cx + Math.cos(a) * d;
      const by = cy + Math.sin(a) * d;
      const col = colors[(rng() * colors.length) | 0];
      const br = 2.6 + rng() * 2.2;
      ctx.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + rng() * 0.3;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(pa) * br * 0.62, by + Math.sin(pa) * br * 0.62, br * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f8d85a';
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHydrangea(ctx, cx, cy, r, huePalette, rng) {
    // Ground drop shadow
    ctx.fillStyle = 'rgba(20, 32, 16, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 4, r * 1.15, r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lush deep green shrub base
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rng() * 0.35;
      ctx.fillStyle = i % 2 === 0 ? '#275920' : '#35742a';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.5, r * 0.56, r * 0.44, a, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rounded hydrangea floret heads
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r * 0.68;
      ctx.fillStyle = huePalette[(rng() * huePalette.length) | 0];
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.8 + rng() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit highlight puffs
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.24, cy - r * 0.22, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlagstonePath(ctx, points, width) {
    ctx.save();
    // Soft bedding shadow
    ctx.strokeStyle = 'rgba(36, 44, 24, 0.28)';
    ctx.lineWidth = width + 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();

    // Mortar/gravel base
    ctx.strokeStyle = '#9c9281';
    ctx.lineWidth = width + 2;
    ctx.stroke();

    // Individual flagstone slabs along the path
    const rng = mulberry32(5521);
    const totalSegs = points.length - 1;
    for (let s = 0; s < totalSegs; s++) {
      const [x1, y1] = points[s];
      const [x2, y2] = points[s + 1];
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const step = 21;
      const n = Math.max(1, Math.round(dist / step));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const cx = x1 + (x2 - x1) * t;
        const cy = y1 + (y2 - y1) * t;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang + (rng() - 0.5) * 0.08);
        const stones = ['#d8d0c2', '#cbc3b4', '#e0d9cc', '#c2b9a9', '#d2c9ba'];
        ctx.fillStyle = stones[(rng() * stones.length) | 0];
        const sw = step - 4 + rng() * 2;
        const sh = width - 7 + rng() * 2;
        traceRoundedRect(ctx, -sw * 0.5, -sh * 0.5, sw, sh, 4.5);
        ctx.fill();
        // Top sunlit bevel
        ctx.strokeStyle = 'rgba(255, 252, 244, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Lower edge groove
        ctx.fillStyle = 'rgba(84, 78, 68, 0.24)';
        ctx.fillRect(-sw * 0.45, sh * 0.36, sw * 0.9, 2);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawSteppingStone(ctx, x, y, rx, ry, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Recessed ambient shadow
    ctx.fillStyle = 'rgba(22, 34, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2.5, 3, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Carved limestone body
    const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
    grad.addColorStop(0, '#e5dfd2');
    grad.addColorStop(0.55, '#cbc3b4');
    grad.addColorStop(1, '#a9a091');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 84, 72, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Tiny stone speckles
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.22, -ry * 0.22, rx * 0.38, ry * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPottedPlant(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    // Shadow
    ctx.fillStyle = 'rgba(26, 18, 12, 0.34)';
    ctx.beginPath();
    ctx.ellipse(3, 4, r * 1.05, r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    // Terracotta rim
    ctx.fillStyle = '#b95c39';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d47c56';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Dark potting soil
    ctx.fillStyle = '#3d281a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    // Leaf rosette
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#3a7d2c' : '#4e9b3a';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.45, r * 0.24, a, 0, Math.PI * 2);
      ctx.fill();
    }
    if (color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCedarDeck(ctx, x, y, w, h, time) {
    ctx.save();
    // Deep drop shadow onto yard
    ctx.fillStyle = 'rgba(18, 28, 12, 0.34)';
    traceRoundedRect(ctx, x + 5, y + 6, w, h, 8);
    ctx.fill();

    // Clip to deck footprint
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, 8);
    ctx.clip();

    // Base warm cedar tone
    ctx.fillStyle = '#a67448';
    ctx.fillRect(x, y, w, h);

    // Individual horizontal cedar planks
    const plankH = 11;
    const rng = mulberry32(3191);
    const palette = ['#b68252', '#a87446', '#c08c5c', '#9c6a3e', '#b17d4e'];
    for (let py = y; py < y + h; py += plankH) {
      ctx.fillStyle = palette[(rng() * palette.length) | 0];
      ctx.fillRect(x, py, w, plankH - 1.2);
      // Warm grain highlight
      ctx.fillStyle = 'rgba(255, 224, 182, 0.16)';
      ctx.fillRect(x, py + 1, w, 2);
      // Seam gap
      ctx.fillStyle = '#4e311a';
      ctx.fillRect(x, py + plankH - 1.2, w, 1.2);
      // Occasional staggered plank end joint + nail heads
      const joint = x + ((rng() * 0.65 + 0.18) * w);
      ctx.fillStyle = 'rgba(58, 36, 18, 0.55)';
      ctx.fillRect(joint, py, 1.2, plankH);
      ctx.fillStyle = 'rgba(42, 26, 14, 0.58)';
      ctx.fillRect(joint - 4, py + 2.5, 1.5, 1.5);
      ctx.fillRect(joint - 4, py + plankH - 4, 1.5, 1.5);
      ctx.fillRect(joint + 3, py + 2.5, 1.5, 1.5);
      ctx.fillRect(joint + 3, py + plankH - 4, 1.5, 1.5);
    }

    // Subtle pergola sun slat shadows across upper corner
    ctx.fillStyle = 'rgba(48, 28, 12, 0.13)';
    for (let sx = -40; sx < w + 40; sx += 26) {
      ctx.beginPath();
      ctx.moveTo(x + sx, y);
      ctx.lineTo(x + sx + 10, y);
      ctx.lineTo(x + sx - 24, y + h);
      ctx.lineTo(x + sx - 34, y + h);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Beveled rim molding
    traceRoundedRect(ctx, x, y, w, h, 8);
    ctx.strokeStyle = '#6c4729';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 224, 185, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cozy patio bistro table & chairs
    const tx = x + w * 0.52;
    const ty = y + h * 0.54;
    const chairPos = [
      [tx - 26, ty - 4],
      [tx + 26, ty - 4],
    ];
    chairPos.forEach(([cx, cy], idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(idx === 0 ? -0.18 : 0.18);
      ctx.fillStyle = 'rgba(40,22,10,0.32)';
      ctx.beginPath();
      ctx.arc(2.5, 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e7e0d2';
      ctx.strokeStyle = '#5a5046';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream cushion
      ctx.fillStyle = '#c85a48';
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    // Round patio table
    ctx.fillStyle = 'rgba(40,22,10,0.36)';
    ctx.beginPath();
    ctx.arc(tx + 3, ty + 4, 18, 0, Math.PI * 2);
    ctx.fill();
    const tGrad = ctx.createRadialGradient(tx - 5, ty - 5, 2, tx, ty, 18);
    tGrad.addColorStop(0, '#f4efe4');
    tGrad.addColorStop(1, '#c8beb0');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.arc(tx, ty, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c6258';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Little coffee cup saucer
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tx - 5, ty - 4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.arc(tx - 5, ty - 4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Terracotta pots at deck corners
    drawPottedPlant(ctx, x + 20, y + 20, 11, '#f47b96');
    drawPottedPlant(ctx, x + 22, y + h - 20, 10, '#f7c948');
    drawPottedPlant(ctx, x + w - 22, y + h - 22, 11, '#a97bf4');

    // Subtle warm sun glint pulse on water glass
    const glint = 0.45 + 0.35 * Math.sin(time * 2.2);
    ctx.fillStyle = `rgba(255, 255, 255, ${glint.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tx + 6, ty + 4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPool(ctx, x, y, w, h, r, time) {
    ctx.save();
    // Outer concrete coping deck
    const pad = 16;
    ctx.fillStyle = 'rgba(20, 32, 16, 0.30)';
    traceRoundedRect(ctx, x - pad + 4, y - pad + 5, w + pad * 2, h + pad * 2, r + 10);
    ctx.fill();

    ctx.fillStyle = getConcretePattern(ctx);
    traceRoundedRect(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, r + 10);
    ctx.fill();
    ctx.strokeStyle = '#b4aea2';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Coping expansion joint lines
    ctx.strokeStyle = 'rgba(110, 104, 94, 0.38)';
    ctx.lineWidth = 1;
    for (let cx = x + 16; cx < x + w; cx += 36) {
      ctx.beginPath();
      ctx.moveTo(cx, y - pad);
      ctx.lineTo(cx, y);
      ctx.moveTo(cx, y + h);
      ctx.lineTo(cx, y + h + pad);
      ctx.stroke();
    }

    // Recessed pool wall bevel
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();

    // Deep-to-shallow sunlit turquoise gradient
    const waterGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    waterGrad.addColorStop(0, '#1ab4cc');
    waterGrad.addColorStop(0.5, '#1298b8');
    waterGrad.addColorStop(1, '#0c789a');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x, y, w, h);

    // Submerged square mosaic pool tiles
    const tile = 16;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let tx = x; tx < x + w; tx += tile) {
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + h);
      ctx.stroke();
    }
    for (let ty = y; ty < y + h; ty += tile) {
      ctx.beginPath();
      ctx.moveTo(x, ty);
      ctx.lineTo(x + w, ty);
      ctx.stroke();
    }

    // Shallow steps on left end
    for (let s = 0; s < 3; s++) {
      ctx.fillStyle = `rgba(170, 240, 250, ${0.28 - s * 0.08})`;
      ctx.fillRect(x + s * 10, y + 6, 10, h - 12);
    }

    // Animated caustic shimmer ribbons
    for (let i = 0; i < 6; i++) {
      const waveY = y + ((i + 0.5) / 6) * h;
      ctx.strokeStyle = `rgba(195, 252, 255, ${0.18 + 0.08 * Math.sin(time * 2.1 + i)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let px = x - 8; px <= x + w + 8; px += 12) {
        const dy = Math.sin(px * 0.055 + time * 1.9 + i * 1.3) * 4.2;
        if (px === x - 8) ctx.moveTo(px, waveY + dy);
        else ctx.lineTo(px, waveY + dy);
      }
      ctx.stroke();
    }

    // Floating coral swim ring bobbing gently
    const fx = x + w * 0.68 + Math.sin(time * 1.1) * 4;
    const fy = y + h * 0.48 + Math.cos(time * 0.9) * 3;
    ctx.fillStyle = 'rgba(6, 54, 72, 0.34)';
    ctx.beginPath();
    ctx.arc(fx + 3, fy + 4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#ff6b57';
    ctx.beginPath();
    ctx.arc(fx, fy, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([7, 11]);
    ctx.beginPath();
    ctx.arc(fx, fy, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner edge recessed shadow from concrete lip
    traceRoundedRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = 'rgba(6, 48, 66, 0.48)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Bright specular water sparkles
    for (let s = 0; s < 5; s++) {
      const sp = Math.max(0, Math.sin(time * 3.0 + s * 1.9));
      if (sp > 0.25) {
        const sx = x + w * (0.2 + s * 0.16);
        const sy = y + h * (0.26 + ((s * 37) % 48) / 100);
        ctx.fillStyle = `rgba(255,255,255,${(sp * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 * sp, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // White porcelain rim coping highlight
    traceRoundedRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = '#ece8df';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Stainless steel ladder on top-right edge
    const lx = x + w * 0.76;
    ctx.strokeStyle = '#d8e0e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, y - 9);
    ctx.lineTo(lx, y + 8);
    ctx.moveTo(lx + 16, y - 9);
    ctx.lineTo(lx + 16, y + 8);
    ctx.stroke();
    ctx.strokeStyle = '#6d7a84';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  function drawLounger(ctx, x, y, rot, stripeColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Ground shadow
    ctx.fillStyle = 'rgba(20, 32, 16, 0.30)';
    traceRoundedRect(ctx, -18 + 3, -7 + 3.5, 36, 15, 3);
    ctx.fill();
    // Teak frame
    ctx.fillStyle = '#a47348';
    traceRoundedRect(ctx, -18, -7, 36, 14, 3);
    ctx.fill();
    // Cushion pad
    ctx.fillStyle = '#f6f2e8';
    traceRoundedRect(ctx, -16, -5.5, 32, 11, 2);
    ctx.fill();
    // Stripes
    ctx.fillStyle = stripeColor;
    for (let sx = -12; sx <= 10; sx += 7) {
      ctx.fillRect(sx, -5.5, 3.2, 11);
    }
    // Raised backrest bar
    ctx.fillStyle = 'rgba(70,56,42,0.22)';
    ctx.fillRect(-5, -5.5, 2, 11);
    ctx.restore();
  }

  function drawFountainBirdbath(ctx, cx, cy, r, time) {
    ctx.save();
    // Outer crushed gravel ring
    ctx.fillStyle = getGravelPattern(ctx);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fill();

    // Stone coping bricks
    ctx.strokeStyle = '#7e7669';
    ctx.lineWidth = 1.5;
    const bricks = 16;
    for (let i = 0; i < bricks; i++) {
      const a0 = (i / bricks) * Math.PI * 2;
      const a1 = ((i + 0.92) / bricks) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2, a0, a1);
      ctx.strokeStyle = i % 2 === 0 ? '#dbd3c5' : '#cbc3b4';
      ctx.lineWidth = 10;
      ctx.stroke();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(20, 30, 16, 0.34)';
    ctx.beginPath();
    ctx.arc(cx + 3.5, cy + 4.5, r - 1, 0, Math.PI * 2);
    ctx.fill();

    // Carved limestone basin
    const rimGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 4, cx, cy, r);
    rimGrad.addColorStop(0, '#ebe6da');
    rimGrad.addColorStop(0.75, '#c7bfb0');
    rimGrad.addColorStop(1, '#9c9385');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.fill();

    // Fountain water pool
    const wr = r * 0.72;
    const wg = ctx.createRadialGradient(cx, cy, 2, cx, cy, wr);
    wg.addColorStop(0, '#6be0ef');
    wg.addColorStop(0.65, '#25a8c4');
    wg.addColorStop(1, '#12708a');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(cx, cy, wr, 0, Math.PI * 2);
    ctx.fill();

    // Animated expanding water ripples
    for (let i = 0; i < 3; i++) {
      const p = ((time * 0.65 + i / 3) % 1);
      const rr = 6 + p * (wr - 8);
      ctx.strokeStyle = `rgba(225, 252, 255, ${(1 - p) * 0.55})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center pedestal & bubbling spire
    ctx.fillStyle = '#ddd7ca';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#999082';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const bubble = 0.75 + 0.25 * Math.sin(time * 6.5);
    ctx.fillStyle = 'rgba(240, 254, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.12 * bubble, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ---------- 5 Shaped Client Yards ---------- */
  const YARDS = [
    {
      id: 'suburban',
      name: 'Suburban Front Yard',
      pay: 35,
      tipBonus: 15,
      requireLitter: false,
      litterCount: 3,
      bounds: { x: 0.06, y: 0.12, w: 0.88, h: 0.72 },
      obstacles: [
        { type: 'rect', x: 0.58, y: 0.12, w: 0.11, h: 0.74 },
      ],
      decor: ['fence', 'flowerbed', 'walkway', 'sidewalk', 'mailbox'],
      shapeFn(ctx, vw, vh) {
        const l = vw * 0.06;
        const r = vw * 0.94;
        const t = vh * 0.14;
        const b = vh * 0.83;
        const pL = vw * 0.585;
        const pR = vw * 0.675;
        ctx.beginPath();
        // Left lawn block
        roundedRectPath(ctx, l, t, pL - l, b - t, 12, false);
        // Right lawn strip (split by front stone walkway)
        roundedRectPath(ctx, pR, t, r - pR, b - t, 12, false);
      },
    },
    {
      id: 'lshape',
      name: 'L-Shaped Courtyard',
      pay: 55,
      tipBonus: 20,
      requireLitter: true,
      litterCount: 5,
      bounds: { x: 0.06, y: 0.12, w: 0.88, h: 0.76 },
      obstacles: [
        { type: 'rect', x: 0.56, y: 0.10, w: 0.39, h: 0.40 },
      ],
      decor: ['fence', 'cedar-deck', 'hydrangeas', 'bistro-table'],
      shapeFn(ctx, vw, vh) {
        const l = vw * 0.06;
        const r = vw * 0.94;
        const t = vh * 0.12;
        const b = vh * 0.88;
        const cutX = vw * 0.55;
        const cutY = vh * 0.50;
        const rad = 14;
        ctx.beginPath();
        ctx.moveTo(l + rad, t);
        ctx.lineTo(cutX - rad, t);
        ctx.quadraticCurveTo(cutX, t, cutX, t + rad);
        ctx.lineTo(cutX, cutY - rad);
        ctx.quadraticCurveTo(cutX, cutY, cutX + rad, cutY);
        ctx.lineTo(r - rad, cutY);
        ctx.quadraticCurveTo(r, cutY, r, cutY + rad);
        ctx.lineTo(r, b - rad);
        ctx.quadraticCurveTo(r, b, r - rad, b);
        ctx.lineTo(l + rad, b);
        ctx.quadraticCurveTo(l, b, l, b - rad);
        ctx.lineTo(l, t + rad);
        ctx.quadraticCurveTo(l, t, l + rad, t);
        ctx.closePath();
      },
    },
    {
      id: 'circle',
      name: 'Circular Garden Patio',
      pay: 75,
      tipBonus: 25,
      requireLitter: true,
      litterCount: 6,
      bounds: { x: 0.12, y: 0.07, w: 0.76, h: 0.86 },
      obstacles: [
        { type: 'circle', x: 0.50, y: 0.50, r: 0.16 },
      ],
      decor: ['gravel-courtyard', 'stone-fountain', 'flower-ring', 'bench'],
      shapeFn(ctx, vw, vh) {
        const cx = vw * 0.5;
        const cy = vh * 0.5;
        const rx = vw * 0.38;
        const ry = vh * 0.42;
        const innerR = Math.min(vw, vh) * 0.155;
        ctx.beginPath();
        // Outer lawn oval clockwise
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2, false);
        // Inner stone fountain hole counterclockwise (works with nonzero AND evenodd!)
        ctx.moveTo(cx + innerR, cy);
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
        ctx.closePath();
      },
    },
    {
      id: 'pool',
      name: 'Backyard Pool Deck',
      pay: 110,
      tipBonus: 35,
      requireLitter: true,
      litterCount: 7,
      bounds: { x: 0.06, y: 0.10, w: 0.88, h: 0.80 },
      obstacles: [
        { type: 'rrect', x: 0.30, y: 0.30, w: 0.42, h: 0.40, r: 0.06 },
      ],
      decor: ['fence', 'swimming-pool', 'loungers', 'umbrella'],
      shapeFn(ctx, vw, vh) {
        const l = vw * 0.06;
        const r = vw * 0.94;
        const t = vh * 0.10;
        const b = vh * 0.90;
        // Pool + coping cutout
        const px = vw * 0.30;
        const py = vh * 0.30;
        const pw = vw * 0.42;
        const ph = vh * 0.40;
        ctx.beginPath();
        roundedRectPath(ctx, l, t, r - l, b - t, 14, false);
        // Cut out coping area CCW
        roundedRectPath(ctx, px - 14, py - 14, pw + 28, ph + 28, 22, true);
      },
    },
    {
      id: 'estate',
      name: 'Corner Estate Lot',
      pay: 160,
      tipBonus: 50,
      requireLitter: true,
      litterCount: 9,
      bounds: { x: 0.05, y: 0.08, w: 0.90, h: 0.84 },
      obstacles: [
        { type: 'circle', x: 0.09, y: 0.13, r: 0.11 },
      ],
      decor: ['stone-wall', 'stepping-stones', 'mulch-beds', 'oak-shadow'],
      shapeFn(ctx, vw, vh) {
        ctx.beginPath();
        ctx.moveTo(vw * 0.14, vh * 0.09);
        ctx.bezierCurveTo(vw * 0.38, vh * 0.06, vw * 0.68, vh * 0.08, vw * 0.88, vh * 0.12);
        ctx.quadraticCurveTo(vw * 0.95, vh * 0.14, vw * 0.95, vh * 0.28);
        ctx.bezierCurveTo(vw * 0.96, vh * 0.56, vw * 0.92, vh * 0.78, vw * 0.84, vh * 0.88);
        ctx.bezierCurveTo(vw * 0.64, vh * 0.94, vw * 0.32, vh * 0.91, vw * 0.11, vh * 0.87);
        ctx.quadraticCurveTo(vw * 0.05, vh * 0.85, vw * 0.06, vh * 0.68);
        ctx.bezierCurveTo(vw * 0.04, vh * 0.44, vw * 0.06, vh * 0.25, vw * 0.14, vh * 0.09);
        ctx.closePath();
      },
    },
  ];

  /* ---------- Full Yard Backdrop Renderer ---------- */
  function drawYardBackdrop(ctx, yard, vw, vh, time) {
    const t = time || 0;
    const yid = yard ? yard.id : 'suburban';
    const rng = mulberry32(yid.charCodeAt(0) * 197 + yid.charCodeAt(1) * 53);

    // Base sunlit surround ground
    if (yid === 'circle') {
      ctx.fillStyle = getGravelPattern(ctx);
      ctx.fillRect(0, 0, vw, vh);
    } else if (yid === 'estate') {
      const bg = ctx.createLinearGradient(0, 0, vw, vh);
      bg.addColorStop(0, '#4f6d34');
      bg.addColorStop(1, '#3d5528');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);
    } else {
      ctx.fillStyle = getMulchPattern(ctx);
      ctx.fillRect(0, 0, vw, vh);
    }

    // Soft ambient warm vignette on surround
    const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.45, Math.min(vw, vh) * 0.25, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
    vig.addColorStop(0, 'rgba(255, 248, 210, 0.08)');
    vig.addColorStop(1, 'rgba(18, 24, 14, 0.30)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);

    // Draw recessed soil rim around mowable lawn footprint so edges feel crisp & tactile
    if (yard && typeof yard.shapeFn === 'function') {
      ctx.save();
      yard.shapeFn(ctx, vw, vh);
      ctx.strokeStyle = yid === 'circle' ? '#8c8476' : '#3a2819';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.fillStyle = '#335224';
      ctx.fill();
      ctx.restore();
    }

    // === Yard-specific architectural & botanical details ===
    if (yid === 'suburban') {
      // Concrete sidewalk strip along bottom
      const swY = vh * 0.87;
      ctx.fillStyle = getConcretePattern(ctx);
      ctx.fillRect(0, swY, vw, vh - swY);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(0, swY, vw, 2);
      ctx.strokeStyle = 'rgba(100,94,84,0.42)';
      ctx.lineWidth = 1.4;
      for (let x = 0; x < vw; x += 78) {
        ctx.beginPath();
        ctx.moveTo(x, swY);
        ctx.lineTo(x, vh);
        ctx.stroke();
      }
      // Curved-feel front flagstone walkway splitting the lawn
      const px = vw * 0.63;
      drawFlagstonePath(ctx, [[px, vh * 0.04], [px - 1, vh * 0.36], [px + 1, vh * 0.64], [px, swY + 4]], vw * 0.082);

      // Weathered cedar fence across top & sides
      drawWoodFence(ctx, 0, vh * 0.02, vw, vh * 0.02, 13, 0, 7);
      drawWoodFence(ctx, 2, vh * 0.02, 2, vh * 0.87, 11, 5, 3);
      drawWoodFence(ctx, vw - 13, vh * 0.02, vw - 13, vh * 0.87, 11, 5, 3);

      // Flower bed clusters along top fence border
      const flowerPalette1 = ['#ff6b81', '#ff9aa2', '#ffd166', '#ffffff'];
      const flowerPalette2 = ['#a78bfa', '#c4b5fd', '#f472b6', '#fde68a'];
      for (let fx = vw * 0.10; fx < vw * 0.54; fx += 34) {
        drawFlowerCluster(ctx, fx, vh * 0.10, 11 + rng() * 3, flowerPalette1, rng);
      }
      for (let fx = vw * 0.72; fx < vw * 0.91; fx += 32) {
        drawFlowerCluster(ctx, fx, vh * 0.10, 11 + rng() * 3, flowerPalette2, rng);
      }

      // Classic suburban mailbox beside walkway
      const mx = vw * 0.715;
      const my = vh * 0.85;
      ctx.fillStyle = 'rgba(20,24,18,0.34)';
      ctx.beginPath();
      ctx.ellipse(mx + 4, my + 4, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#384654';
      traceRoundedRect(ctx, mx - 6, my - 9, 12, 18, 3);
      ctx.fill();
      ctx.fillStyle = '#d94848';
      ctx.fillRect(mx + 5, my - 5, 3, 8);
    } else if (yid === 'lshape') {
      // Privacy fences framing courtyard
      drawWoodFence(ctx, 0, vh * 0.015, vw, vh * 0.015, 13, 0, 7);
      drawWoodFence(ctx, 2, vh * 0.015, 2, vh * 0.97, 11, 5, 3);
      drawWoodFence(ctx, 0, vh * 0.955, vw, vh * 0.955, 12, 0, 5);
      drawWoodFence(ctx, vw - 13, vh * 0.015, vw - 13, vh * 0.97, 11, 5, 3);

      // Cedar wooden deck inset in top-right corner
      drawCedarDeck(ctx, vw * 0.565, vh * 0.075, vw * 0.375, vh * 0.40, t);

      // Lush hydrangea bushes along top-left and lower courtyard borders
      const blueHyd = ['#6aa8f8', '#8cc1ff', '#5390e6', '#b7dcff'];
      const pinkHyd = ['#f28ab2', '#f7b2cd', '#e06d99', '#ffd6e6'];
      drawHydrangea(ctx, vw * 0.14, vh * 0.075, 16, blueHyd, rng);
      drawHydrangea(ctx, vw * 0.28, vh * 0.07, 14, pinkHyd, rng);
      drawHydrangea(ctx, vw * 0.42, vh * 0.075, 15, blueHyd, rng);
      drawHydrangea(ctx, vw * 0.85, vh * 0.92, 14, pinkHyd, rng);
      drawHydrangea(ctx, vw * 0.16, vh * 0.93, 13, blueHyd, rng);
    } else if (yid === 'circle') {
      // Outer decorative brick edging around the gravel courtyard
      ctx.save();
      ctx.strokeStyle = '#9c7864';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(vw * 0.5, vh * 0.5, vw * 0.40, vh * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Corner garden shrubs & blossoms framing the circular lawn
      const corners = [
        [vw * 0.10, vh * 0.12],
        [vw * 0.90, vh * 0.12],
        [vw * 0.10, vh * 0.88],
        [vw * 0.90, vh * 0.88],
      ];
      corners.forEach(([cx, cy], idx) => {
        drawHydrangea(ctx, cx, cy, 22, idx % 2 === 0
          ? ['#b98af4', '#d1b3ff', '#9c6ae0', '#e9dbff']
          : ['#ff9c7a', '#ffc1aa', '#f27852', '#ffe0d4'], rng);
      });

      // Curved stone garden bench at bottom edge
      ctx.save();
      ctx.translate(vw * 0.5, vh * 0.945);
      ctx.fillStyle = 'rgba(22, 26, 18, 0.30)';
      traceRoundedRect(ctx, -38, -5, 76, 14, 5);
      ctx.fill();
      ctx.fillStyle = '#ddd6c7';
      traceRoundedRect(ctx, -38, -8, 76, 13, 5);
      ctx.fill();
      ctx.strokeStyle = '#9e9587';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Central stone fountain / birdbath inside cutout!
      const fr = Math.min(vw, vh) * 0.145;
      drawFountainBirdbath(ctx, vw * 0.5, vh * 0.5, fr, t);
    } else if (yid === 'pool') {
      // Modern horizontal privacy fence
      drawWoodFence(ctx, 0, vh * 0.015, vw, vh * 0.015, 13, 0, 7);
      drawWoodFence(ctx, 2, vh * 0.015, 2, vh * 0.97, 11, 5, 3);
      drawWoodFence(ctx, 0, vh * 0.955, vw, vh * 0.955, 12, 0, 5);
      drawWoodFence(ctx, vw - 13, vh * 0.015, vw - 13, vh * 0.97, 11, 5, 3);

      // Sunlit turquoise tiled swimming pool cutout
      drawPool(ctx, vw * 0.30, vh * 0.30, vw * 0.42, vh * 0.40, 14, t);

      // Poolside loungers on top apron
      drawLounger(ctx, vw * 0.39, vh * 0.215, 0, '#2aa9c6');
      drawLounger(ctx, vw * 0.58, vh * 0.215, 0, '#2aa9c6');

      // Striped patio umbrella near left corner of pool
      const ux = vw * 0.22;
      const uy = vh * 0.50;
      ctx.save();
      ctx.translate(ux, uy);
      ctx.fillStyle = 'rgba(18, 32, 16, 0.34)';
      ctx.beginPath();
      ctx.arc(5, 6, 20, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2;
        const a1 = ((i + 1) / 8) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#f4f0e6' : '#e05848';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 20, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#c49860';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Corner potted palms
      drawPottedPlant(ctx, vw * 0.09, vh * 0.14, 10, null);
      drawPottedPlant(ctx, vw * 0.90, vh * 0.85, 10, null);
    } else if (yid === 'estate') {
      // Dark mulch borders tucked outside organic contours
      ctx.fillStyle = getMulchPattern(ctx);
      ctx.beginPath();
      ctx.ellipse(vw * 0.09, vh * 0.11, vw * 0.14, vh * 0.16, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(vw * 0.92, vh * 0.88, vw * 0.14, vh * 0.15, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Curved flower accents along estate mulch beds
      const warmPalette = ['#ff8552', '#ffd166', '#ff5964', '#fff3b0'];
      const coolPalette = ['#7c6cf0', '#a594f9', '#f284b6', '#ffffff'];
      drawFlowerCluster(ctx, vw * 0.18, vh * 0.055, 11, warmPalette, rng);
      drawFlowerCluster(ctx, vw * 0.84, vh * 0.94, 12, coolPalette, rng);
      drawFlowerCluster(ctx, vw * 0.94, vh * 0.72, 11, warmPalette, rng);

      // Low carved stone retaining wall accent along top-right
      ctx.save();
      ctx.fillStyle = '#b9b1a3';
      for (let sx = vw * 0.60; sx < vw * 0.94; sx += 26) {
        traceRoundedRect(ctx, sx, vh * 0.025, 24, 11, 3);
        ctx.fill();
        ctx.strokeStyle = '#7d7568';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------- Optional Overlays (Stepping Stones, Dappled Oak Shade, Crisp AO Rim) ---------- */
  function drawYardOverlay(ctx, yard, vw, vh, time) {
    if (!yard) return;
    const t = time || 0;
    const yid = yard.id;

    // Estate stepping stones & swaying dappled oak tree shadow
    if (yid === 'estate') {
      const stones = [
        [0.24, 0.76, 15, 10, -0.25],
        [0.32, 0.67, 14, 9.5, 0.15],
        [0.40, 0.59, 16, 10, -0.10],
        [0.49, 0.53, 14, 9.5, 0.20],
        [0.58, 0.46, 15, 10, -0.18],
        [0.67, 0.39, 14, 9.5, 0.12],
        [0.76, 0.31, 15, 10, -0.20],
      ];
      stones.forEach(([sx, sy, rx, ry, rot]) => {
        drawSteppingStone(ctx, vw * sx, vh * sy, rx, ry, rot);
      });

      // Soft swaying oak canopy dappled shadow over upper-left lawn
      ctx.save();
      const sway = Math.sin(t * 0.7) * 3.5;
      ctx.fillStyle = 'rgba(14, 34, 12, 0.20)';
      const blobs = [
        [0.09, 0.14, 62], [0.18, 0.12, 48], [0.13, 0.26, 44],
        [0.24, 0.20, 36], [0.06, 0.30, 38],
      ];
      blobs.forEach(([bx, by, br], i) => {
        ctx.beginPath();
        ctx.ellipse(vw * bx + sway * (i % 2 === 0 ? 1 : 0.6), vh * by + sway * 0.35, br, br * 0.78, 0.2, 0, Math.PI * 2);
        ctx.fill();
      });
      // Oak trunk peeking out top-left corner
      ctx.fillStyle = '#5a3d28';
      ctx.beginPath();
      ctx.arc(vw * 0.04, vh * 0.05, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp recessed ambient-occlusion border around lawn shape
    if (typeof yard.shapeFn === 'function') {
      ctx.save();
      yard.shapeFn(ctx, vw, vh);
      ctx.strokeStyle = 'rgba(18, 38, 12, 0.34)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- Realistic Litter Mini-Sprites ---------- */
  function drawLitterItem(ctx, item, time) {
    if (!item || item.picked) return;
    const x = item.x;
    const y = item.y;
    const rot = item.rot || 0;
    const scale = item.scale || 1;
    const type = item.type || 'can';
    const t = time || 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Subtle attention sheen pulse for pickable objects
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + (item.seed || x * 0.1));
    ctx.fillStyle = `rgba(255, 250, 210, ${(0.08 + pulse * 0.10).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(12, 26, 8, 0.42)';
    ctx.beginPath();
    ctx.ellipse(2.2, 3.0, 9.5, 5.8, rot * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(rot);

    if (type === 'can') {
      const bodyCol = item.color || '#d93d38';
      const g = ctx.createLinearGradient(0, -4.5, 0, 4.5);
      g.addColorStop(0, '#f26a63');
      g.addColorStop(0.35, bodyCol);
      g.addColorStop(1, '#7c1a18');
      ctx.fillStyle = g;
      traceRoundedRect(ctx, -7, -4.4, 14, 8.8, 2);
      ctx.fill();
      // White stripe
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(-1.6, -4.3, 3.2, 8.6);
      // Aluminum crimped rims
      ctx.fillStyle = '#d4dce2';
      ctx.fillRect(-7.6, -4.4, 2.0, 8.8);
      ctx.fillRect(5.6, -4.4, 2.0, 8.8);
      // Specular glint
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-5, -3.2, 9.5, 1.4);
    } else if (type === 'bottle') {
      // Translucent water bottle body
      const g = ctx.createLinearGradient(0, -4.6, 0, 4.6);
      g.addColorStop(0, 'rgba(220, 246, 255, 0.90)');
      g.addColorStop(0.5, 'rgba(140, 206, 238, 0.78)');
      g.addColorStop(1, 'rgba(84, 152, 194, 0.85)');
      ctx.fillStyle = g;
      traceRoundedRect(ctx, -8.5, -4.2, 14.5, 8.4, 3);
      ctx.fill();
      // Neck + blue cap
      ctx.fillStyle = 'rgba(195, 234, 250, 0.88)';
      ctx.fillRect(5.5, -2.5, 2.8, 5.0);
      ctx.fillStyle = '#2576cc';
      ctx.fillRect(7.6, -2.6, 2.8, 5.2);
      // White label band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.fillRect(-2.8, -4.2, 4.8, 8.4);
      ctx.fillStyle = '#2d93d6';
      ctx.fillRect(-1.8, -2.2, 2.8, 4.4);
      // Glint
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(-7, -2.8, 11, 1.2);
    } else if (type === 'branch') {
      // Forked gnarled oak twig
      ctx.strokeStyle = '#5a3b22';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 1.5);
      ctx.quadraticCurveTo(-2, -1, 10, -2);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -0.5);
      ctx.lineTo(5.5, -6.5);
      ctx.moveTo(-4, 0.5);
      ctx.lineTo(-1, 5.5);
      ctx.stroke();
      // Bark highlight
      ctx.strokeStyle = '#8b6340';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-9, 0.5);
      ctx.quadraticCurveTo(-2, -2, 9, -2.8);
      ctx.stroke();
      // Pale broken wood end
      ctx.fillStyle = '#d4b48c';
      ctx.beginPath();
      ctx.arc(-10, 1.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'leaves') {
      const leafCols = ['#c95f24', '#de8a2e', '#a8441e', '#e6b23e'];
      const offs = [[-4, -2, -0.5], [3.5, -2.5, 0.6], [1, 3, -0.2], [-3, 3.2, 1.1]];
      offs.forEach(([lx, ly, la], idx) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(la);
        ctx.fillStyle = leafCols[idx % leafCols.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(84, 34, 12, 0.45)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-4.8, 0);
        ctx.lineTo(4.8, 0);
        ctx.stroke();
        ctx.restore();
      });
    } else if (type === 'ball') {
      const ballCol = item.color || '#f4d03f';
      const g = ctx.createRadialGradient(-2.5, -2.5, 1, 0, 0, 7.2);
      g.addColorStop(0, '#fff7cc');
      g.addColorStop(0.5, ballCol);
      g.addColorStop(1, '#9f8214');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      // Classic tennis ball curved seams
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(-6, 0, 6.2, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, 0, 6.2, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
    } else {
      // 'wrapper' — crinkled metallic snack wrapper
      const col = item.color || '#e85d99';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-9, -3.5);
      ctx.lineTo(-5.5, -1.5);
      ctx.lineTo(-4, -5);
      ctx.lineTo(4, -4.5);
      ctx.lineTo(6, -1.5);
      ctx.lineTo(9.5, -3.8);
      ctx.lineTo(8.5, 3.8);
      ctx.lineTo(5.5, 1.8);
      ctx.lineTo(3.5, 4.8);
      ctx.lineTo(-4.5, 4.2);
      ctx.lineTo(-6, 1.8);
      ctx.lineTo(-9.2, 3.6);
      ctx.closePath();
      ctx.fill();
      // Bright foil center crinkle highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.5, -2.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(3.5, -2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ---------- Detailed Top-Down 2.5D Lawn Mower ---------- */
  function drawMower(ctx, x, y, angle, active, turbo, wideDeck, time) {
    const t = time || 0;
    const deckHalfW = wideDeck ? 22 : 16.5;
    const deckLen = wideDeck ? 34 : 30;
    const vib = active ? Math.sin(t * 58) * (turbo ? 0.9 : 0.45) : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.translate(vib * 0.4, vib * 0.6);

    // Subtle turbo aura ring when blazing
    if (turbo && active) {
      const glow = ctx.createRadialGradient(2, 0, 10, 2, 0, deckHalfW + 14);
      glow.addColorStop(0, 'rgba(255, 210, 60, 0.28)');
      glow.addColorStop(1, 'rgba(255, 180, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(2, 0, deckHalfW + 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grounded soft 2.5D drop shadow
    ctx.fillStyle = 'rgba(10, 22, 8, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-2, 5.5, deckLen * 0.64, deckHalfW + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spinning underside blade sheen peeking past deck front/side
    if (active) {
      const spin = (t * (turbo ? 32 : 20)) % (Math.PI * 2);
      ctx.save();
      ctx.translate(4, 0);
      ctx.rotate(spin);
      ctx.strokeStyle = turbo ? 'rgba(255, 244, 175, 0.46)' : 'rgba(235, 245, 235, 0.30)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, deckHalfW + 1.5, 0, Math.PI * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, deckHalfW + 1.5, Math.PI, Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
    }

    // 4 Rubber tread wheels
    const wheelOffsets = [
      [11, -(deckHalfW + 2.5), 11, 5.6],
      [11, deckHalfW + 2.5, 11, 5.6],
      [-10, -(deckHalfW + 3.2), 13.5, 6.4],
      [-10, deckHalfW + 3.2, 13.5, 6.4],
    ];
    wheelOffsets.forEach(([wx, wy, ww, wh]) => {
      ctx.fillStyle = '#1d2024';
      traceRoundedRect(ctx, wx - ww * 0.5, wy - wh * 0.5, ww, wh, 2);
      ctx.fill();
      // Tread notches
      ctx.strokeStyle = '#383d42';
      ctx.lineWidth = 1;
      for (let tx = wx - ww * 0.36; tx < wx + ww * 0.4; tx += 3) {
        ctx.beginPath();
        ctx.moveTo(tx, wy - wh * 0.45);
        ctx.lineTo(tx, wy + wh * 0.45);
        ctx.stroke();
      }
      // Hubcap glint
      ctx.fillStyle = turbo ? '#f2c94c' : '#cbd3da';
      ctx.fillRect(wx - 2.2, wy - wh * 0.22, 4.4, wh * 0.44);
    });

    // Side mulch / discharge chute flare on wideDeck
    if (wideDeck) {
      ctx.fillStyle = '#25292e';
      traceRoundedRect(ctx, -2, deckHalfW - 4, 14, 9, 2);
      ctx.fill();
      ctx.strokeStyle = '#525860';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Rear woven canvas grass-catcher bag
    ctx.fillStyle = '#2c3035';
    traceRoundedRect(ctx, -31, -12, 18, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#1b1d20';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Canvas seam & subtle handle bar
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-29, -4);
    ctx.lineTo(-14, -4);
    ctx.moveTo(-29, 4);
    ctx.lineTo(-14, 4);
    ctx.stroke();

    // Heavy stamped metallic mower deck
    const deckGrad = ctx.createLinearGradient(0, -deckHalfW, 0, deckHalfW);
    if (turbo) {
      deckGrad.addColorStop(0, '#ffe26a');
      deckGrad.addColorStop(0.45, '#f2b705');
      deckGrad.addColorStop(1, '#9e6f00');
    } else {
      deckGrad.addColorStop(0, '#ff6357');
      deckGrad.addColorStop(0.45, '#d62f26');
      deckGrad.addColorStop(1, '#7f1612');
    }
    ctx.fillStyle = deckGrad;
    traceRoundedRect(ctx, -14, -deckHalfW, deckLen, deckHalfW * 2, 11);
    ctx.fill();
    ctx.strokeStyle = turbo ? '#6e4e00' : '#58100d';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Front steel bumper rail
    ctx.strokeStyle = '#d4dce2';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(deckLen - 14.5, -deckHalfW * 0.62);
    ctx.lineTo(deckLen - 14.5, deckHalfW * 0.62);
    ctx.stroke();

    // Center OHV Engine shroud
    ctx.fillStyle = '#262a2e';
    ctx.beginPath();
    ctx.ellipse(2, 0, 10.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cooling fins
    ctx.strokeStyle = '#484f56';
    ctx.lineWidth = 1.2;
    for (let fy = -6; fy <= 6; fy += 3) {
      ctx.beginPath();
      ctx.moveTo(6, fy);
      ctx.lineTo(12, fy);
      ctx.stroke();
    }
    // Recoil starter cap & chrome bolt
    ctx.fillStyle = turbo ? '#f2c94c' : '#d62f26';
    ctx.beginPath();
    ctx.arc(1.5, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfe5ea';
    ctx.beginPath();
    ctx.arc(1.5, 0, 2.0, 0, Math.PI * 2);
    ctx.fill();
    // Fuel cap
    ctx.fillStyle = '#15171a';
    ctx.beginPath();
    ctx.arc(-5, -5.2, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Specular metallic highlight arc on deck
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -deckHalfW + 3.5);
    ctx.lineTo(12, -deckHalfW + 3.5);
    ctx.stroke();

    // Dual tubular steel handle extending rearward
    ctx.strokeStyle = '#aeb6be';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-42, -12.5);
    ctx.moveTo(-12, 10);
    ctx.lineTo(-42, 12.5);
    ctx.stroke();

    // Black ergonomic foam handlebar grip
    ctx.strokeStyle = '#1c1f23';
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(-42, -12.5);
    ctx.lineTo(-42, 12.5);
    ctx.stroke();

    // Red/Amber dead-man safety bail bar
    ctx.strokeStyle = active ? '#52e06e' : '#e0483e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-36.5, -10.5);
    ctx.lineTo(-36.5, 10.5);
    ctx.stroke();

    ctx.restore();
  }

  window.LawnArt = {
    YARDS,
    buildGrassTexture,
    drawYardBackdrop,
    drawYardOverlay,
    drawLitterItem,
    drawMower,
  };
})();
