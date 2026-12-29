/* ==========================================================================
   Combined 3-Game Suite Router (Minesweeper · Manhole · Chef FP-24)
   - Global Themes (Matte, Amber CRT, Phosphor, Graphite, Paper)
   - Press R to reset active game (keyboard)
   - Shake to reset (strictly ONLY when active game is Game Over!)
   - Unified SFX mute sync across SoundFX & ChefSFX
   ========================================================================== */

(function () {
  const screenMenu = document.getElementById('screen-menu');
  const screenMinesweeper = document.getElementById('screen-minesweeper');
  const screenManhole = document.getElementById('screen-manhole');
  const screenChef = document.getElementById('screen-chef');
  const screenOctopus = document.getElementById('screen-octopus');
  const screenParachute = document.getElementById('screen-parachute');
  const screenFireAttack = document.getElementById('screen-fire-attack');
  const screenLion = document.getElementById('screen-lion');
  const screenVermin = document.getElementById('screen-vermin');
  const screenFire = document.getElementById('screen-fire');
  const screenBall = document.getElementById('screen-ball');
  const screenTurtleBridge = document.getElementById('screen-turtle-bridge');
  const screenHelmet = document.getElementById('screen-helmet');
  const screenEgg = document.getElementById('screen-egg');
  const screenFlagman = document.getElementById('screen-flagman');
  const screenBishiBashi = document.getElementById('screen-bishi-bashi');
  const screenPurrBrush = document.getElementById('screen-purr-brush');
  const screenStretchSlap = document.getElementById('screen-stretch-slap');
  const screenFrostFog = document.getElementById('screen-frost-fog');
  const screenVelvetPutty = document.getElementById('screen-velvet-putty');
  const screenAgriculture = document.getElementById('screen-agriculture');
  const screenLawnMowing = document.getElementById('screen-lawn-mowing');
  const screenSnowBox = document.getElementById('screen-snow-box');
  const screenLaneRage = document.getElementById('screen-lane-rage');
  const screenBooletsAliens = document.getElementById('screen-boolets-aliens');
  const screenHighwaySpace = document.getElementById('screen-highway-space');
  const screenBowling = document.getElementById('screen-bowling');
  const screenClawMachine = document.getElementById('screen-claw-machine');
  const installModal = document.getElementById('install-modal');
  const installBtn = document.getElementById('btn-install-help');
  const shopModal = document.getElementById('shop-modal');
  const shopGrid = document.getElementById('shop-grid');
  const shopBtn = document.getElementById('btn-suite-shop');
  const shopCloseBtn = document.getElementById('btn-shop-close');
  const shakeBtn = document.getElementById('btn-shake');
  const suiteThemeSel = document.getElementById('suite-theme');
  const globalStyleBtn = document.getElementById('btn-global-style');
  const toastEl = document.getElementById('suite-toast');
  const metaTheme = document.getElementById('meta-theme-color');

  const minesweeper = new window.MinesweeperGame();
  const manhole = new window.ManholeGame();
  const chef = new window.ChefGame();
  const octopus = new window.OctopusGame();
  const parachute = new window.ParachuteGame();
  const fireAttack = new window.FireAttackGame();
  const lion = new window.LionGame();
  const vermin = new window.VerminGame();
  const fire = new window.FireGame();
  const ball = new window.BallGame();
  const turtleBridge = new window.TurtleBridgeGame();
  const helmet = new window.HelmetGame();
  const egg = new window.EggGame();
  const flagman = new window.FlagmanGame();
  const bishiBashi = new window.BishiBashiGame();
  const purrBrush = new window.PurrBrushGame();
  const stretchSlap = new window.StretchSlapGame();
  const frostFog = new window.FrostFogGame();
  const velvetPutty = new window.VelvetPuttyGame();
  const agriculture = new window.AgricultureGame();
  const lawnMowing = new window.LawnMowingGame();
  const snowBox = new window.SnowBoxGame();
  const laneRage = new window.LaneRageGame();
  const booletsAliens = new window.BooletsAliensGame();
  const highwaySpace = new window.HighwaySpaceGame();
  const bowling = new window.BowlingGame();
  const clawMachine = new window.ClawMachineGame();

  const ALL_GAMES = {
    minesweeper, manhole, chef, octopus, parachute, 'fire-attack': fireAttack, lion, vermin,
    fire, ball, 'turtle-bridge': turtleBridge, helmet,
    egg, flagman, 'bishi-bashi': bishiBashi,
    'purr-brush': purrBrush, 'stretch-slap': stretchSlap,
    'frost-fog': frostFog, 'velvet-putty': velvetPutty,
    agriculture, 'lawn-mowing': lawnMowing, 'snow-box': snowBox,
    'lane-rage': laneRage, 'boolets-aliens': booletsAliens, 'highway-space': highwaySpace,
    bowling, 'claw-machine': clawMachine
  };
  const ALL_SCREENS = {
    menu: screenMenu,
    minesweeper: screenMinesweeper,
    manhole: screenManhole,
    chef: screenChef,
    octopus: screenOctopus,
    parachute: screenParachute,
    'fire-attack': screenFireAttack,
    lion: screenLion,
    vermin: screenVermin,
    fire: screenFire,
    ball: screenBall,
    'turtle-bridge': screenTurtleBridge,
    helmet: screenHelmet,
    egg: screenEgg,
    flagman: screenFlagman,
    'bishi-bashi': screenBishiBashi,
    'purr-brush': screenPurrBrush,
    'stretch-slap': screenStretchSlap,
    'frost-fog': screenFrostFog,
    'velvet-putty': screenVelvetPutty,
    agriculture: screenAgriculture,
    'lawn-mowing': screenLawnMowing,
    'snow-box': screenSnowBox,
    'lane-rage': screenLaneRage,
    'boolets-aliens': screenBooletsAliens,
    'highway-space': screenHighwaySpace,
    bowling: screenBowling,
    'claw-machine': screenClawMachine
  };

  let activeScreen = 'menu';
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 1700);
  }

  /* ---------------- GLOBAL SUITE THEME ---------------- */
  const THEME_COLORS = {
    matte: '#181A1D',
    amber: '#120D05',
    phosphor: '#09120B',
    graphite: '#1C1F24',
    paper: '#EAE7DF'
  };

  function applySuiteTheme(name) {
    const valid = THEME_COLORS[name] ? name : 'matte';
    document.documentElement.dataset.suiteTheme = valid;
    localStorage.setItem('mm_suite_theme', valid);
    if (suiteThemeSel) suiteThemeSel.value = valid;
    if (metaTheme) metaTheme.content = THEME_COLORS[valid];
  }

  applySuiteTheme(localStorage.getItem('mm_suite_theme') || 'matte');
  if (suiteThemeSel) {
    suiteThemeSel.addEventListener('change', () => applySuiteTheme(suiteThemeSel.value));
  }

  /* ---------------- GLOBAL MODERN 2.5D / CLASSIC LCD TOGGLE ---------------- */
  function syncVisualStyle() {
    const isModern = !!(window.ModernFX && window.ModernFX.isModern());
    if (globalStyleBtn) {
      globalStyleBtn.textContent = isModern ? '2.5D' : 'LCD';
      globalStyleBtn.classList.toggle('primary', isModern);
    }
    // Sync Chef's style if present
    if (chef && typeof chef.setStyle === 'function') {
      try { chef.setStyle(isModern ? 'modern' : 'classic'); } catch (_) {}
    }
    // Re-render all menu previews and active game canvas immediately
    ['manhole', 'chef', 'octopus', 'parachute', 'fire-attack', 'lion', 'vermin', 'fire', 'ball', 'turtle-bridge', 'helmet', 'egg', 'flagman', 'bishi-bashi', 'purr-brush', 'stretch-slap', 'frost-fog', 'velvet-putty', 'agriculture', 'lawn-mowing', 'snow-box', 'lane-rage', 'boolets-aliens', 'highway-space', 'bowling'].forEach((k) => {
      if (ALL_GAMES[k] && ALL_GAMES[k].renderMenuPreview) ALL_GAMES[k].renderMenuPreview();
    });
    if (activeScreen !== 'menu' && ALL_GAMES[activeScreen] && ALL_GAMES[activeScreen]._render) {
      ALL_GAMES[activeScreen]._render();
    }
  }
  if (globalStyleBtn && window.ModernFX) {
    globalStyleBtn.addEventListener('click', () => {
      window.SoundFX.unlock();
      window.ModernFX.toggle();
      showToast(window.ModernFX.isModern() ? 'MODERN 2.5D' : 'CLASSIC LCD');
    });
    window.ModernFX.onChange(syncVisualStyle);
  }
  syncVisualStyle();

  /* ---------------- AUDIO UNLOCK & SYNC ---------------- */
  const unlockOnce = () => {
    window.SoundFX.unlock();
    if (window.ChefSFX) window.ChefSFX.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('touchstart', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('touchstart', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce);

  function syncSoundIcons() {
    const muted = window.SoundFX.muted;
    if (window.ChefSFX) window.ChefSFX.muted = muted;
    const label = muted ? 'MUTE' : 'SFX';
    document.querySelectorAll('.sound-icon').forEach((el) => { el.textContent = label; });
    document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
      btn.classList.toggle('is-muted', muted);
    });
  }

  /* ---------------- NAVIGATION ---------------- */
  function showScreen(target) {
    activeScreen = target;
    Object.entries(ALL_SCREENS).forEach(([k, el]) => {
      if (el) el.classList.toggle('active', k === target);
    });
    Object.entries(ALL_GAMES).forEach(([k, inst]) => {
      if (k !== target && inst.onDeactivate) inst.onDeactivate();
    });

    if (target !== 'menu' && ALL_GAMES[target]) {
      if (ALL_GAMES[target].onActivate) ALL_GAMES[target].onActivate();
      updateMenuStats();
    } else {
      window.SoundFX.stopMusic();
      updateMenuStats();
      ['manhole', 'chef', 'octopus', 'parachute', 'fire-attack', 'lion', 'vermin', 'fire', 'ball', 'turtle-bridge', 'helmet', 'egg', 'flagman', 'bishi-bashi', 'purr-brush', 'stretch-slap', 'frost-fog', 'velvet-putty', 'agriculture', 'lawn-mowing', 'snow-box', 'lane-rage', 'boolets-aliens', 'highway-space'].forEach((k) => {
        if (ALL_GAMES[k].renderMenuPreview) ALL_GAMES[k].renderMenuPreview();
      });
    }
  }

  function updateMenuStats() {
    const msBestEl = document.getElementById('menu-ms-best');
    const mhBestEl = document.getElementById('menu-mh-best');
    const chBestEl = document.getElementById('menu-ch-best');
    const mhHudBestEl = document.getElementById('mh-hud-best');

    const bestMed = localStorage.getItem('ms_best_medium');
    const bestEasy = localStorage.getItem('ms_best_easy');
    const bestHard = localStorage.getItem('ms_best_hard');
    if (bestMed) msBestEl.textContent = `BEST ${bestMed}s`;
    else if (bestEasy) msBestEl.textContent = `BEST ${bestEasy}s`;
    else if (bestHard) msBestEl.textContent = `BEST ${bestHard}s`;
    else msBestEl.textContent = 'BEST --';

    const mhBest = parseInt(localStorage.getItem('mh_best') || '0', 10) || 0;
    const mhPad = String(mhBest).padStart(3, '0');
    mhBestEl.textContent = `HI ${mhPad}`;
    if (mhHudBestEl) mhHudBestEl.textContent = mhPad;

    const chA = parseInt(localStorage.getItem('chef_best_A') || '0', 10) || 0;
    const chB = parseInt(localStorage.getItem('chef_best_B') || '0', 10) || 0;
    if (chBestEl) chBestEl.textContent = `HI ${String(Math.max(chA, chB)).padStart(4, '0')}`;

    const ocBestEl = document.getElementById('menu-oc-best');
    const ocHudBestEl = document.getElementById('oc-hud-best');
    const ocBest = parseInt(localStorage.getItem('oc_best') || '0', 10) || 0;
    const ocPad = String(ocBest).padStart(3, '0');
    if (ocBestEl) ocBestEl.textContent = `HI ${ocPad}`;
    if (ocHudBestEl) ocHudBestEl.textContent = ocPad;

    [
      ['pr', 'menu-pr-best', 'pr-hud-best'],
      ['fa', 'menu-fa-best', 'fa-hud-best'],
      ['ln', 'menu-ln-best', 'ln-hud-best'],
      ['vm', 'menu-vm-best', 'vm-hud-best'],
      ['fi', 'menu-fi-best', 'fi-hud-best'],
      ['bl', 'menu-bl-best', 'bl-hud-best'],
      ['tb', 'menu-tb-best', 'tb-hud-best'],
      ['hm', 'menu-hm-best', 'hm-hud-best'],
      ['eg', 'menu-eg-best', 'eg-hud-best'],
      ['fm', 'menu-fm-best', 'fm-hud-best']
    ].forEach(([key, mId, hId]) => {
      const v = String(parseInt(localStorage.getItem(`${key}_best`) || '0', 10) || 0).padStart(3, '0');
      const mEl = document.getElementById(mId);
      const hEl = document.getElementById(hId);
      if (mEl) mEl.textContent = `HI ${v}`;
      if (hEl) hEl.textContent = v;
    });

    const bbBest = String(parseInt(localStorage.getItem('bb_best') || '0', 10) || 0).padStart(5, '0');
    const bbMenuBest = document.getElementById('menu-bb-best');
    const bbHudBest = document.getElementById('bb-hud-best');
    if (bbMenuBest) bbMenuBest.textContent = `HI ${bbBest}`;
    if (bbHudBest) bbHudBest.textContent = bbBest;

    const pbFelt = document.getElementById('menu-pb-best');
    if (pbFelt) pbFelt.textContent = `FELT ${String(parseInt(localStorage.getItem('pb_felt') || '0', 10) || 0).padStart(2, '0')}`;
    const ssBat = document.getElementById('menu-ss-best');
    if (ssBat) ssBat.textContent = `POT ${String(parseInt(localStorage.getItem('ss_batches') || '0', 10) || 0).padStart(2, '0')}`;
    const vpPops = document.getElementById('menu-vp-best');
    if (vpPops) vpPops.textContent = `POP ${String(parseInt(localStorage.getItem('vp_pops') || '0', 10) || 0).padStart(2, '0')}`;
    const agBest = document.getElementById('menu-ag-best');
    if (agBest) {
      try {
        const agState = JSON.parse(localStorage.getItem('agri_state_v1') || '{}');
        agBest.textContent = `LV ${String(agState.level || 1).padStart(2, '0')}`;
      } catch (_) {
        agBest.textContent = 'LV 01';
      }
    }
    const lmBest = document.getElementById('menu-lm-best');
    if (lmBest) lmBest.textContent = `JOB ${String(parseInt(localStorage.getItem('lm_jobs_done') || '0', 10) || 0).padStart(2, '0')}`;
    const sbBest = document.getElementById('menu-sb-best');
    if (sbBest) sbBest.textContent = `SNOW ${String(parseInt(localStorage.getItem('sb_snow_bank') || '0', 10) || 0)}`;
  }
  window.updateMenuStats = updateMenuStats;

  /* ---------------- RESET ACTIVE GAME (R KEY & SHAKE) ---------------- */
  function isCurrentGameOver() {
    if (activeScreen === 'minesweeper') return minesweeper.state === 'lost';
    const g = ALL_GAMES[activeScreen];
    return !!(g && g.status === 'gameover');
  }

  function resetCurrentGame() {
    // Award small respawn bonus coins when retrying after Game Over
    if (isCurrentGameOver() && window.SuiteCurrency && typeof window.SuiteCurrency.add === 'function') {
      const g = ALL_GAMES[activeScreen];
      const sc = activeScreen === 'minesweeper' ? (minesweeper.revealedCount || 0) : ((g && g.score) || 0);
      if (sc > 0) window.SuiteCurrency.add(Math.min(15, Math.max(2, Math.floor(sc / 10))), `${activeScreen}-respawn`);
    }
    if (activeScreen === 'minesweeper') {
      minesweeper.newGame();
    } else if (activeScreen === 'chef') {
      chef.startGame(chef.mode);
    } else if (ALL_GAMES[activeScreen]) {
      const g = ALL_GAMES[activeScreen];
      if (typeof g.startGame === 'function') {
        g.startGame(g.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
      } else if (typeof g.reset === 'function') {
        g.reset();
      }
    }
  }

  // Press 'R' anywhere to reset the active game (keyboard convenience)
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === 'r' && activeScreen !== 'menu') {
      e.preventDefault();
      window.SoundFX.unlock();
      if (window.ChefSFX) window.ChefSFX.unlock();
      resetCurrentGame();
      showToast('RESET');
    }
  });

  /* ---------------- SHAKE TO RESET (ONLY IF GAME OVER!) ---------------- */
  let shakeEnabled = false;
  let lastShakeTime = 0;
  let lastAcc = { x: null, y: null, z: null };
  let shakeHits = 0;
  let shakeHitReset = 0;

  function onDeviceMotion(e) {
    const acc = e.acceleration && (e.acceleration.x !== null)
      ? e.acceleration
      : e.accelerationIncludingGravity;
    if (!acc || acc.x === null) return;

    if (lastAcc.x === null) {
      lastAcc = { x: acc.x, y: acc.y, z: acc.z };
      return;
    }

    const delta = Math.abs(acc.x - lastAcc.x) + Math.abs(acc.y - lastAcc.y) + Math.abs(acc.z - lastAcc.z);
    lastAcc = { x: acc.x, y: acc.y, z: acc.z };

    const now = performance.now();
    if (now - shakeHitReset > 750) shakeHits = 0;

    if (delta > 22) {
      shakeHits++;
      shakeHitReset = now;
      if (shakeHits >= 2 && now - lastShakeTime > 1200) {
        shakeHits = 0;
        lastShakeTime = now;
        // STRICTLY ONLY reset when the active game is genuinely Game Over!
        if (isCurrentGameOver()) {
          resetCurrentGame();
          if (navigator.vibrate) { try { navigator.vibrate(60); } catch (_) {} }
          showToast('SHAKE RESET');
        }
      }
    }
  }

  function startShakeListener() {
    if (shakeEnabled) return;
    shakeEnabled = true;
    window.addEventListener('devicemotion', onDeviceMotion, true);
    if (shakeBtn) {
      shakeBtn.textContent = 'SHAKE ON';
      shakeBtn.classList.add('is-active');
    }
  }

  if (typeof window.DeviceMotionEvent !== 'undefined') {
    const needsPerm = typeof window.DeviceMotionEvent.requestPermission === 'function';
    if (needsPerm && shakeBtn) {
      shakeBtn.classList.remove('hidden');
      shakeBtn.addEventListener('click', () => {
        window.DeviceMotionEvent.requestPermission()
          .then((res) => {
            if (res === 'granted') {
              startShakeListener();
              showToast('SHAKE READY (GAME OVER)');
            } else {
              showToast('MOTION DENIED');
            }
          })
          .catch(() => showToast('SHAKE UNAVAILABLE'));
      });
    } else if (!needsPerm) {
      startShakeListener();
    }
  }

  /* ---------------- UI BUTTON WIRING ---------------- */
  document.getElementById('card-minesweeper').addEventListener('click', () => {
    window.SoundFX.unlock();
    showScreen('minesweeper');
  });
  document.getElementById('card-manhole').addEventListener('click', () => {
    window.SoundFX.unlock();
    showScreen('manhole');
  });
  document.getElementById('card-chef').addEventListener('click', () => {
    window.SoundFX.unlock();
    if (window.ChefSFX) window.ChefSFX.unlock();
    showScreen('chef');
  });
  document.getElementById('card-octopus').addEventListener('click', () => {
    window.SoundFX.unlock();
    showScreen('octopus');
  });
  [
    ['card-parachute', 'parachute'],
    ['card-fire-attack', 'fire-attack'],
    ['card-lion', 'lion'],
    ['card-vermin', 'vermin'],
    ['card-fire', 'fire'],
    ['card-ball', 'ball'],
    ['card-turtle-bridge', 'turtle-bridge'],
    ['card-helmet', 'helmet'],
    ['card-egg', 'egg'],
    ['card-flagman', 'flagman'],
    ['card-bishi-bashi', 'bishi-bashi'],
    ['card-purr-brush', 'purr-brush'],
    ['card-stretch-slap', 'stretch-slap'],
    ['card-frost-fog', 'frost-fog'],
    ['card-velvet-putty', 'velvet-putty'],
    ['card-agriculture', 'agriculture'],
    ['card-lawn-mowing', 'lawn-mowing'],
    ['card-snow-box', 'snow-box'],
    ['card-lane-rage', 'lane-rage'],
    ['card-boolets-aliens', 'boolets-aliens'],
    ['card-highway-space', 'highway-space'],
    ['card-bowling', 'bowling'],
    ['card-claw-machine', 'claw-machine']
  ].forEach(([id, screen]) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { window.SoundFX.unlock(); showScreen(screen); });
  });

  document.querySelectorAll('[data-nav-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.SoundFX.unlock();
      if (window.ChefSFX) window.ChefSFX.unlock();
      showScreen(btn.dataset.navTarget);
    });
  });

  const mhResetBtn = document.getElementById('btn-mh-reset');
  if (mhResetBtn) {
    mhResetBtn.addEventListener('click', () => {
      window.SoundFX.unlock();
      manhole.startGame(manhole.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
    });
  }

  const ocResetBtn = document.getElementById('btn-oc-reset');
  if (ocResetBtn) {
    ocResetBtn.addEventListener('click', () => {
      window.SoundFX.unlock();
      octopus.startGame(octopus.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
    });
  }

  document.getElementById('btn-ms-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-ms-classic-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-mh-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-ch-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-oc-home').addEventListener('click', () => showScreen('menu'));
  [
    ['btn-pr-home', 'btn-pr-reset', parachute],
    ['btn-fa-home', 'btn-fa-reset', fireAttack],
    ['btn-ln-home', 'btn-ln-reset', lion],
    ['btn-vm-home', 'btn-vm-reset', vermin],
    ['btn-fi-home', 'btn-fi-reset', fire],
    ['btn-bl-home', 'btn-bl-reset', ball],
    ['btn-tb-home', 'btn-tb-reset', turtleBridge],
    ['btn-hm-home', 'btn-hm-reset', helmet],
    ['btn-eg-home', 'btn-eg-reset', egg],
    ['btn-fm-home', 'btn-fm-reset', flagman],
    ['btn-bb-home', 'btn-bb-reset', bishiBashi]
  ].forEach(([hId, rId, inst]) => {
    const h = document.getElementById(hId);
    const r = document.getElementById(rId);
    if (h) h.addEventListener('click', () => showScreen('menu'));
    if (r) r.addEventListener('click', () => { window.SoundFX.unlock(); inst.startGame(inst.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A'); });
  });
  const pbHome = document.getElementById('btn-pb-home');
  if (pbHome) pbHome.addEventListener('click', () => showScreen('menu'));
  const ssHome = document.getElementById('btn-ss-home');
  if (ssHome) ssHome.addEventListener('click', () => showScreen('menu'));
  const ffHome = document.getElementById('btn-ff-home');
  if (ffHome) ffHome.addEventListener('click', () => showScreen('menu'));
  const vpHome = document.getElementById('btn-vp-home');
  if (vpHome) vpHome.addEventListener('click', () => showScreen('menu'));
  const agHome = document.getElementById('btn-ag-home');
  if (agHome) agHome.addEventListener('click', () => showScreen('menu'));
  const lmHome = document.getElementById('btn-lm-home');
  if (lmHome) lmHome.addEventListener('click', () => showScreen('menu'));
  const sbHome = document.getElementById('btn-sb-home');
  if (sbHome) sbHome.addEventListener('click', () => showScreen('menu'));
  const lrHome = document.getElementById('btn-lr-home');
  if (lrHome) lrHome.addEventListener('click', () => showScreen('menu'));
  const baHome = document.getElementById('btn-ba-home');
  if (baHome) baHome.addEventListener('click', () => showScreen('menu'));
  const hsHome = document.getElementById('btn-hs-home');
  if (hsHome) hsHome.addEventListener('click', () => showScreen('menu'));
  const bwHome = document.getElementById('btn-bw-home');
  if (bwHome) bwHome.addEventListener('click', () => showScreen('menu'));
  const cmHome = document.getElementById('btn-cm-home');
  if (cmHome) cmHome.addEventListener('click', () => showScreen('menu'));

  document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.SoundFX.unlock();
      if (window.ChefSFX) window.ChefSFX.unlock();
      window.SoundFX.toggleMute();
      syncSoundIcons();
    });
  });

  const isStandalone = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  if (isStandalone && installBtn) installBtn.classList.add('hidden');
  if (installBtn) installBtn.addEventListener('click', () => installModal.classList.remove('hidden'));
  document.getElementById('btn-install-close').addEventListener('click', () => installModal.classList.add('hidden'));
  installModal.addEventListener('click', (e) => {
    if (e.target === installModal) installModal.classList.add('hidden');
  });

  if (shopBtn && shopModal) {
    shopBtn.addEventListener('click', () => {
      window.SoundFX.unlock();
      if (window.SuiteCurrency && shopGrid) window.SuiteCurrency.renderShop(shopGrid);
      shopModal.classList.remove('hidden');
    });
  }
  if (shopCloseBtn && shopModal) {
    shopCloseBtn.addEventListener('click', () => shopModal.classList.add('hidden'));
  }
  if (shopModal) {
    shopModal.addEventListener('click', (e) => {
      if (e.target === shopModal) shopModal.classList.add('hidden');
    });
  }
  if (window.SuiteCurrency && typeof window.SuiteCurrency.onChange === 'function') {
    window.SuiteCurrency.onChange(() => {
      if (shopModal && !shopModal.classList.contains('hidden') && shopGrid) {
        window.SuiteCurrency.renderShop(shopGrid);
      }
    });
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  syncSoundIcons();
  updateMenuStats();
  showScreen('menu');
})();
