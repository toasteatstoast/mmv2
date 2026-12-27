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
  const installModal = document.getElementById('install-modal');
  const installBtn = document.getElementById('btn-install-help');
  const shakeBtn = document.getElementById('btn-shake');
  const suiteThemeSel = document.getElementById('suite-theme');
  const toastEl = document.getElementById('suite-toast');
  const metaTheme = document.getElementById('meta-theme-color');

  const minesweeper = new window.MinesweeperGame();
  const manhole = new window.ManholeGame();
  const chef = new window.ChefGame();
  const octopus = new window.OctopusGame();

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
    screenMenu.classList.toggle('active', target === 'menu');
    screenMinesweeper.classList.toggle('active', target === 'minesweeper');
    screenManhole.classList.toggle('active', target === 'manhole');
    screenChef.classList.toggle('active', target === 'chef');
    screenOctopus.classList.toggle('active', target === 'octopus');

    if (target === 'minesweeper') {
      manhole.onDeactivate(); chef.onDeactivate(); octopus.onDeactivate();
      minesweeper.onActivate();
    } else if (target === 'manhole') {
      minesweeper.onDeactivate(); chef.onDeactivate(); octopus.onDeactivate();
      manhole.onActivate();
      updateMenuStats();
    } else if (target === 'chef') {
      minesweeper.onDeactivate(); manhole.onDeactivate(); octopus.onDeactivate();
      chef.onActivate();
      updateMenuStats();
    } else if (target === 'octopus') {
      minesweeper.onDeactivate(); manhole.onDeactivate(); chef.onDeactivate();
      octopus.onActivate();
      updateMenuStats();
    } else {
      minesweeper.onDeactivate(); manhole.onDeactivate(); chef.onDeactivate(); octopus.onDeactivate();
      window.SoundFX.stopMusic();
      updateMenuStats();
      manhole.renderMenuPreview();
      chef.renderMenuPreview();
      octopus.renderMenuPreview();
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
  }
  window.updateMenuStats = updateMenuStats;

  /* ---------------- RESET ACTIVE GAME (R KEY & SHAKE) ---------------- */
  function isCurrentGameOver() {
    if (activeScreen === 'minesweeper') return minesweeper.state === 'lost';
    if (activeScreen === 'manhole') return manhole.status === 'gameover';
    if (activeScreen === 'chef') return chef.status === 'gameover';
    if (activeScreen === 'octopus') return octopus.status === 'gameover';
    return false;
  }

  function resetCurrentGame() {
    if (activeScreen === 'minesweeper') {
      minesweeper.newGame();
    } else if (activeScreen === 'manhole') {
      manhole.startGame(manhole.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
    } else if (activeScreen === 'chef') {
      chef.startGame(chef.mode);
    } else if (activeScreen === 'octopus') {
      octopus.startGame(octopus.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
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

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  syncSoundIcons();
  updateMenuStats();
  showScreen('menu');
})();
