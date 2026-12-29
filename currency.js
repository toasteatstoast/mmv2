/* ==========================================================================
   Suite Currency & Upgrade Shop (window.SuiteCurrency)
   - Zero-dependency global coin balance, lifetime earnings & tool upgrades
   - Persists in localStorage: mm_coins, mm_lifetime_coins, mm_owned_tools
   - Auto-syncs #suite-coins-val and all .coins-val elements on change
   - Safe audio chime: respects window.SoundFX.muted and never creates an
     AudioContext before a user gesture
   ========================================================================== */

(function () {
  'use strict';

  const KEY_COINS = 'mm_coins';
  const KEY_LIFETIME = 'mm_lifetime_coins';
  const KEY_OWNED = 'mm_owned_tools';
  const DEFAULT_COINS = 50;

  const CATALOG = [
    { id: 'golden_can', name: 'GOLDEN CAN', game: 'agriculture', cost: 40, desc: 'Wider watering radius' },
    { id: 'auto_water', name: 'AUTO SPRINKLER', game: 'agriculture', cost: 90, desc: 'Slowly waters dry plots' },
    { id: 'fertilizer', name: 'BIO FERTILIZER', game: 'agriculture', cost: 65, desc: '1.7x faster crop growth' },
    { id: 'wide_deck', name: 'WIDE MOWER DECK', game: 'lawn-mowing', cost: 50, desc: 'Wider mowing swath' },
    { id: 'turbo_mower', name: 'TURBO BLADE', game: 'lawn-mowing', cost: 85, desc: 'Faster cut + clipping burst' },
    { id: 'magnet_litter', name: 'LITTER MAGNET', game: 'lawn-mowing', cost: 60, desc: 'Auto-pulls nearby litter' },
    { id: 'heated_shovel', name: 'HEATED SHOVEL', game: 'snow-box', cost: 55, desc: 'Wider snow clear + melt' },
    { id: 'snow_blower', name: 'SNOW BLOWER', game: 'snow-box', cost: 95, desc: 'High-power drift clearing' },
    { id: 'revive_pack', name: 'REVIVE TOKEN', game: 'global', cost: 25, desc: 'Spend 25 coins to revive in games' },
    // Repeatable / Infinite Marketplace Boosters
    { id: 'growth_booster', name: 'GROWTH BOOSTER', game: 'agriculture', cost: 30, repeatable: true, desc: '+15% permanent crop growth speed' },
    { id: 'yield_booster', name: 'YIELD BOOSTER', game: 'agriculture', cost: 45, repeatable: true, desc: '+10% permanent harvest coin yield' },
    { id: 'golden_seed_pack', name: 'GOLDEN SEEDS', game: 'agriculture', cost: 35, repeatable: true, desc: '+12% lucky +5¢ harvest drop chance' },
    { id: 'xp_booster', name: 'XP BOOSTER', game: 'agriculture', cost: 30, repeatable: true, desc: '+20% permanent farming XP gain' },
    { id: 'lawn_tip_jar', name: 'LAWN TIP JAR', game: 'lawn-mowing', cost: 40, repeatable: true, desc: '+5¢ extra tip per mowed yard' },
    { id: 'snow_scoop_pro', name: 'SNOW SCOOP +', game: 'snow-box', cost: 35, repeatable: true, desc: '+2 extra snow per shovel swipe' },
    { id: 'revive_bundle', name: 'REVIVE +3 PACK', game: 'global', cost: 60, repeatable: true, desc: 'Stock 3 extra revive charges' },
    { id: 'mystery_crate', name: 'LUCKY CRATE', game: 'global', cost: 25, repeatable: true, desc: 'Roll 10¢–65¢ instant coin payout!' },
    // v22 Expanded Marketplace (Arcade, Space, ASMR & Prestige)
    { id: 'nitro_tank', name: 'NITRO TANK', game: 'global', cost: 45, desc: 'Unlocks longer boost trails in Lane Rage' },
    { id: 'graze_magnet', name: 'GRAZE AMP', game: 'global', cost: 55, repeatable: true, desc: '+10% near-miss combo bonus' },
    { id: 'plasma_core', name: 'PLASMA CORE', game: 'global', cost: 70, desc: 'Longer weapon power-ups in Boolets' },
    { id: 'emp_capacitor', name: 'EMP CAPACITOR', game: 'global', cost: 65, repeatable: true, desc: 'Faster EMP charge from grazing bullets' },
    { id: 'wingman_chip', name: 'WINGMAN CHIP', game: 'global', cost: 80, desc: 'Longer twin drone escort duration' },
    { id: 'cosmic_hull', name: 'COSMIC HULL', game: 'global', cost: 90, desc: 'Reinforced Highway to Space plating' },
    { id: 'coin_rain', name: 'COIN SHOWER', game: 'global', cost: 50, repeatable: true, desc: 'Instant gamble: win 20¢–140¢!' },
    { id: 'cat_nip', name: 'COZY CATNIP', game: 'global', cost: 35, repeatable: true, desc: 'Extra bliss & purr boost in Purr & Brush' },
    { id: 'artisan_flour', name: 'ARTISAN FLOUR', game: 'global', cost: 40, repeatable: true, desc: 'Extra flour puffs in Stretch & Slap' },
    { id: 'defrost_pro', name: 'DEFROST PRO', game: 'global', cost: 45, desc: 'Faster heater vent in Frost & Fog' },
    { id: 'silicone_mat', name: 'SLIDE MAT', game: 'global', cost: 40, desc: 'Low-friction surface for Velvet Putty' },
    { id: 'mega_sprinkler', name: 'MEGA SPRINKLER', game: 'agriculture', cost: 110, repeatable: true, desc: '+25% faster farm auto-moisture' },
    // v24 Bowling, Bishi Bashi, Noodle & Prestige Expansion
    { id: 'bowling_pro_ball', name: 'PRO BOWL BALL', game: 'global', cost: 65, desc: 'Larger radius & speed in Bowling' },
    { id: 'bowling_oil_grip', name: 'PRO OIL GRIP', game: 'global', cost: 55, desc: 'Sharper hook curve in Bowling' },
    { id: 'bowling_strike_bonus', name: 'STRIKE BONUS', game: 'global', cost: 50, repeatable: true, desc: '+3¢ extra coins per Bowling strike' },
    { id: 'bowling_golden_pins', name: 'GOLDEN PINS', game: 'global', cost: 90, desc: 'Golden pin deck & spark bursts' },
    { id: 'bishi_extra_time', name: 'BISHI CLOCK +', game: 'global', cost: 60, repeatable: true, desc: '+0.8s bonus time per Bishi round' },
    { id: 'bishi_combo_mult', name: 'BISHI HYPE', game: 'global', cost: 55, repeatable: true, desc: '+10% score bonus in Bishi Bashi' },
    { id: 'bishi_shield', name: 'BISHI SHIELD', game: 'global', cost: 85, desc: 'Extra chance on tough microgames' },
    { id: 'noodle_golden_ladle', name: 'GOLDEN LADLE', game: 'global', cost: 50, desc: 'Luxury broth sheen in Stretch & Slap' },
    { id: 'noodle_master_pack', name: 'MASTER FLOUR', game: 'global', cost: 45, repeatable: true, desc: '+5¢ bonus on saved noodle bowls' },
    { id: 'diamond_crate', name: 'DIAMOND CRATE', game: 'global', cost: 120, repeatable: true, desc: 'High-roller roll: win 60¢–300¢!' },
    { id: 'coin_doubler_temp', name: 'JACKPOT CHARM', game: 'global', cost: 75, repeatable: true, desc: 'Instant reward burst: +80¢–130¢' },
    { id: 'arcade_crown', name: 'ARCADE CROWN', game: 'global', cost: 250, desc: 'Prestige badge for true legends' }
  ];

  const GAME_META = {
    agriculture: { label: 'AGRICULTURE', color: '#4d9b52', icon: '🌱' },
    'lawn-mowing': { label: 'LAWN MOWING', color: '#2f9e66', icon: '🚜' },
    'snow-box': { label: 'SNOW BOX', color: '#3b82b6', icon: '❄️' },
    global: { label: 'GLOBAL', color: '#c48a1e', icon: '✨' }
  };

  const TOOL_ICONS = {
    golden_can: '🚿',
    auto_water: '💧',
    fertilizer: '🌿',
    wide_deck: '✂️',
    turbo_mower: '⚡',
    magnet_litter: '🧲',
    heated_shovel: '🔥',
    snow_blower: '🌬️',
    revive_pack: '❤️',
    growth_booster: '⏱️',
    yield_booster: '💰',
    golden_seed_pack: '🌾',
    xp_booster: '⭐',
    lawn_tip_jar: '🫙',
    snow_scoop_pro: '🪣',
    revive_bundle: '🎟️',
    mystery_crate: '🎁',
    nitro_tank: '🏎️',
    graze_magnet: '⚡',
    plasma_core: '🔮',
    emp_capacitor: '💥',
    wingman_chip: '🛸',
    cosmic_hull: '🛡️',
    coin_rain: '🌧️',
    cat_nip: '🐱',
    artisan_flour: '🍜',
    defrost_pro: '🌡️',
    silicone_mat: '🫧',
    mega_sprinkler: '💦',
    bowling_pro_ball: '🎳',
    bowling_oil_grip: '🌀',
    bowling_strike_bonus: '🎯',
    bowling_golden_pins: '🏆',
    bishi_extra_time: '⏳',
    bishi_combo_mult: '🔥',
    bishi_shield: '🛡️',
    noodle_golden_ladle: '🥄',
    noodle_master_pack: '🥡',
    diamond_crate: '💎',
    coin_doubler_temp: '🍀',
    arcade_crown: '👑'
  };

  /* -------------------- Storage Helpers -------------------- */

  function readInt(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null || raw === '') return fallback;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeRaw(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage quota or private-mode errors
    }
  }

  function readOwned() {
    try {
      const raw = window.localStorage.getItem(KEY_OWNED);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      const seen = new Set();
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const id = String(arr[i] || '');
        if (id && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  /* -------------------- State -------------------- */

  let coins = readInt(KEY_COINS, DEFAULT_COINS);
  let lifetimeCoins = readInt(KEY_LIFETIME, Math.max(coins, DEFAULT_COINS));
  let ownedTools = readOwned();
  const listeners = new Set();

  // Ensure starter coins are persisted on first visit
  try {
    if (window.localStorage.getItem(KEY_COINS) === null) {
      writeRaw(KEY_COINS, String(coins));
    }
    if (window.localStorage.getItem(KEY_LIFETIME) === null) {
      writeRaw(KEY_LIFETIME, String(lifetimeCoins));
    }
    if (window.localStorage.getItem(KEY_OWNED) === null) {
      writeRaw(KEY_OWNED, JSON.stringify(ownedTools));
    }
  } catch (_) {}

  /* -------------------- DOM Sync & Listeners -------------------- */

  function syncDom() {
    if (typeof document === 'undefined') return;
    const text = String(coins);
    const primary = document.getElementById('suite-coins-val');
    if (primary) {
      primary.textContent = text;
    }
    const nodes = document.querySelectorAll('.coins-val');
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text;
    }
  }

  function emitChange(delta, reason) {
    syncDom();
    const info = { coins: coins, lifetime: lifetimeCoins, delta: delta || 0, reason: reason || '', owned: ownedTools.slice() };
    listeners.forEach(function (fn) {
      try {
        fn(coins, info);
      } catch (_) {}
    });
  }

  /* -------------------- Safe Web Audio Coin Chime -------------------- */

  let userGestureSeen = false;
  let localAudioCtx = null;

  function markGesture() {
    userGestureSeen = true;
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pointerdown', markGesture, { once: true, passive: true });
    window.addEventListener('touchstart', markGesture, { once: true, passive: true });
    window.addEventListener('keydown', markGesture, { once: true, passive: true });
  }

  function getSafeAudioContext() {
    // Prefer an already-unlocked SoundFX context
    if (window.SoundFX && window.SoundFX.ctx) {
      const ctx = window.SoundFX.ctx;
      if (ctx.state === 'suspended' && userGestureSeen) {
        try { ctx.resume().catch(function () {}); } catch (_) {}
      }
      return ctx;
    }
    // Never create a new AudioContext before a user gesture
    if (!userGestureSeen) return null;
    if (!localAudioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        localAudioCtx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (localAudioCtx.state === 'suspended') {
      try { localAudioCtx.resume().catch(function () {}); } catch (_) {}
    }
    return localAudioCtx;
  }

  function playCoin() {
    if (typeof window === 'undefined') return;
    if (window.SoundFX && window.SoundFX.muted) return;

    const ctx = getSafeAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Bright two-tone metallic coin ding (B5 -> E6)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(987.77, now);
      osc1.frequency.setValueAtTime(1318.51, now + 0.065);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1975.53, now);
      osc2.frequency.setValueAtTime(2637.02, now + 0.065);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.28, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.34);
      osc2.stop(now + 0.34);
    } catch (_) {}
  }

  /* -------------------- Core API -------------------- */

  function get() {
    return coins;
  }

  function getLifetime() {
    return lifetimeCoins;
  }

  function add(amount, reason) {
    const n = Math.floor(Number(amount));
    if (!Number.isFinite(n) || n <= 0) return coins;
    coins += n;
    lifetimeCoins += n;
    writeRaw(KEY_COINS, String(coins));
    writeRaw(KEY_LIFETIME, String(lifetimeCoins));
    emitChange(n, reason || 'earn');
    return coins;
  }

  function spend(amount, reason) {
    const n = Math.floor(Number(amount));
    if (!Number.isFinite(n) || n <= 0) return false;
    if (coins < n) return false;
    coins -= n;
    writeRaw(KEY_COINS, String(coins));
    emitChange(-n, reason || 'spend');
    return true;
  }

  function findTool(id) {
    for (let i = 0; i < CATALOG.length; i++) {
      if (CATALOG[i].id === id) return CATALOG[i];
    }
    return null;
  }

  function hasTool(id) {
    return ownedTools.indexOf(id) !== -1;
  }

  function getOwned() {
    return ownedTools.slice();
  }

  const KEY_STACKS = 'mm_tool_stacks';
  function readStacks() {
    try {
      const raw = window.localStorage.getItem(KEY_STACKS);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (_) { return {}; }
  }
  let toolStacks = readStacks();
  function getStack(id) {
    return Math.max(0, parseInt(toolStacks[id], 10) || 0);
  }
  function addStack(id, delta) {
    toolStacks[id] = Math.max(0, getStack(id) + (parseInt(delta, 10) || 0));
    writeRaw(KEY_STACKS, JSON.stringify(toolStacks));
    return toolStacks[id];
  }

  function buyTool(id) {
    const item = findTool(id);
    if (!item) return false;
    if (item.repeatable) {
      if (!spend(item.cost, 'buy:' + id)) return false;
      if (id === 'mystery_crate') {
        const win = 10 + Math.floor(Math.random() * 56);
        add(win, 'mystery-crate');
      } else if (id === 'coin_rain') {
        const win = 20 + Math.floor(Math.random() * 121);
        add(win, 'coin-rain');
      } else if (id === 'revive_bundle') {
        addStack('revive_charges', 3);
      }
      addStack(id, 1);
      playCoin();
      emitChange(0, 'stack:' + id);
      return true;
    }
    if (hasTool(id)) return false;
    if (!spend(item.cost, 'buy:' + id)) return false;
    ownedTools.push(id);
    writeRaw(KEY_OWNED, JSON.stringify(ownedTools));
    playCoin();
    emitChange(0, 'unlock:' + id);
    return true;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.add(fn);
    return function unsubscribe() {
      listeners.delete(fn);
    };
  }

  /* -------------------- Score Award (Throttled) -------------------- */

  const lastAwardByGame = new Map();
  const AWARD_COOLDOWN_MS = 1200;

  function awardFromScore(gameId, score) {
    const key = String(gameId || 'global');
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore <= 0) return 0;

    const now = Date.now();
    const lastAt = lastAwardByGame.get(key) || 0;
    if (now - lastAt < AWARD_COOLDOWN_MS) return 0;

    // Small fair coin burst scaled softly from score, clamped 1..25
    let reward = Math.floor(Math.sqrt(numericScore) * 0.55);
    if (reward < 1) reward = 1;
    if (reward > 25) reward = 25;

    lastAwardByGame.set(key, now);
    add(reward, 'score:' + key);
    playCoin();
    return reward;
  }

  /* -------------------- Shop UI Renderer -------------------- */

  function ensureShopStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('suite-currency-shop-styles')) return;

    const style = document.createElement('style');
    style.id = 'suite-currency-shop-styles';
    style.textContent = [
      '.sc-shop { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif; color: inherit; }',
      '.sc-shop-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; margin-bottom: 12px; border-radius: 14px; background: rgba(255, 200, 61, 0.14); border: 1px solid rgba(212, 152, 24, 0.35); }',
      '.sc-shop-bal { display: flex; align-items: baseline; gap: 6px; font-weight: 800; font-size: 18px; letter-spacing: 0.02em; }',
      '.sc-shop-bal-label { font-size: 11px; font-weight: 700; opacity: 0.72; text-transform: uppercase; letter-spacing: 0.08em; }',
      '.sc-shop-life { font-size: 11px; font-weight: 600; opacity: 0.72; }',
      '.sc-shop-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(195px, 1fr)); gap: 10px; }',
      '.sc-card { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; padding: 11px 12px; border-radius: 14px; background: rgba(127, 127, 138, 0.12); border: 1px solid rgba(127, 127, 138, 0.24); transition: transform 0.12s ease, border-color 0.15s ease; }',
      '.sc-card.is-owned { background: rgba(58, 168, 92, 0.12); border-color: rgba(58, 168, 92, 0.38); }',
      '.sc-card-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }',
      '.sc-badge { font-size: 9.5px; font-weight: 800; letter-spacing: 0.07em; padding: 2px 7px; border-radius: 999px; color: #fff; }',
      '.sc-icon { font-size: 17px; line-height: 1; }',
      '.sc-title { font-size: 12.5px; font-weight: 800; letter-spacing: 0.03em; margin: 2px 0 0; }',
      '.sc-desc { font-size: 11.5px; line-height: 1.35; opacity: 0.78; margin: 0; }',
      '.sc-buy-btn { width: 100%; border: none; border-radius: 10px; padding: 8px 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.04em; cursor: pointer; background: #e09f1f; color: #1b1300; transition: transform 0.1s ease, opacity 0.15s ease, background 0.15s ease; }',
      '.sc-buy-btn:active { transform: scale(0.97); }',
      '.sc-buy-btn:disabled { cursor: default; opacity: 0.58; }',
      '.sc-buy-btn.is-owned { background: #2f9e56; color: #ffffff; opacity: 0.92; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderShop(containerEl) {
    if (!containerEl) return;
    ensureShopStyles();

    const cardsHtml = CATALOG.map(function (item) {
      const meta = GAME_META[item.game] || GAME_META.global;
      const icon = TOOL_ICONS[item.id] || '🪙';
      const owned = !item.repeatable && hasTool(item.id);
      const stack = item.repeatable ? getStack(item.id) : 0;
      const canAfford = coins >= item.cost;

      let btnLabel = item.repeatable
        ? ('BUY • ' + item.cost + ' 🪙' + (stack > 0 ? ' (×' + stack + ')' : ''))
        : ('BUY • ' + item.cost + ' 🪙');
      let btnClass = 'sc-buy-btn';
      let disabled = false;

      if (owned) {
        btnLabel = '✓ OWNED';
        btnClass = 'sc-buy-btn is-owned';
        disabled = true;
      } else if (!canAfford) {
        btnLabel = 'NEED ' + (item.cost - coins) + ' MORE';
        disabled = true;
      }

      return (
        '<div class="sc-card' + (owned ? ' is-owned' : '') + '">' +
          '<div>' +
            '<div class="sc-card-top">' +
              '<span class="sc-badge" style="background:' + meta.color + '">' + escapeHtml(meta.label) + (item.repeatable ? ' · ∞' : '') + '</span>' +
              '<span class="sc-icon" aria-hidden="true">' + icon + '</span>' +
            '</div>' +
            '<div class="sc-title">' + escapeHtml(item.name) + '</div>' +
            '<p class="sc-desc">' + escapeHtml(item.desc) + '</p>' +
          '</div>' +
          '<button type="button" class="' + btnClass + '" data-tool-id="' + escapeHtml(item.id) + '"' + (disabled ? ' disabled' : '') + '>' +
            btnLabel +
          '</button>' +
        '</div>'
      );
    }).join('');

    containerEl.innerHTML =
      '<div class="sc-shop">' +
        '<div class="sc-shop-head">' +
          '<div class="sc-shop-bal">' +
            '<span aria-hidden="true">🪙</span>' +
            '<span class="coins-val">' + coins + '</span>' +
            '<span class="sc-shop-bal-label">COINS</span>' +
          '</div>' +
          '<div class="sc-shop-life">LIFETIME: ' + lifetimeCoins + '</div>' +
        '</div>' +
        '<div class="sc-shop-grid">' + cardsHtml + '</div>' +
      '</div>';

    const buttons = containerEl.querySelectorAll('button[data-tool-id]');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        userGestureSeen = true;
        const id = this.getAttribute('data-tool-id');
        if (buyTool(id)) {
          renderShop(containerEl);
        }
      });
    }
  }

  /* -------------------- Initial Sync -------------------- */

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', syncDom, { once: true });
    } else {
      syncDom();
    }
  }

  /* -------------------- Export -------------------- */

  window.SuiteCurrency = {
    CATALOG: CATALOG,
    get: get,
    getLifetime: getLifetime,
    add: add,
    addCoins: add,
    spend: spend,
    hasTool: hasTool,
    buyTool: buyTool,
    getOwned: getOwned,
    getStack: getStack,
    getCount: getStack,
    addStack: addStack,
    onChange: onChange,
    awardFromScore: awardFromScore,
    playCoin: playCoin,
    renderShop: renderShop
  };

  // Universal passive score-to-coins watcher so EVERY classic game earns coins
  // (Game & Watch classics, Purr & Brush, Frost & Fog, Velvet Putty, etc.)
  const _lastScoreMap = new Map();
  setInterval(() => {
    try {
      const active = document.querySelector('.screen.active');
      if (!active || active.id === 'screen-menu') return;
      const sid = active.id;
      if (/agriculture|lawn-mowing|snow-box|lane-rage|boolets-aliens|highway-space|bishi-bashi|bowling|claw-machine/.test(sid)) return;
      const boxes = active.querySelectorAll('.readout-box');
      for (const box of boxes) {
        const lbl = box.querySelector('.readout-lbl');
        const val = box.querySelector('.readout-val');
        if (!lbl || !val) continue;
        const name = (lbl.textContent || '').trim().toUpperCase();
        if (name !== 'SCORE' && name !== 'PTS' && name !== 'CATCHES' && name !== 'COATS' && name !== 'CLEARED' && name !== 'HITS') continue;
        const cur = parseInt((val.textContent || '').replace(/[^0-9]/g, ''), 10);
        if (!Number.isFinite(cur)) continue;
        const key = `${sid}:${name}`;
        const prev = _lastScoreMap.has(key) ? _lastScoreMap.get(key) : cur;
        _lastScoreMap.set(key, cur);
        if (cur > prev && cur - prev <= 500) {
          const reward = Math.max(1, Math.min(10, Math.ceil((cur - prev) / 2)));
          add(reward);
        }
      }
    } catch (_) {}
  }, 1100);
})();
