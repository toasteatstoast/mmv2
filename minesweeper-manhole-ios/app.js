/* ==========================================================================
   Main App Router, Sound Sync, Menu Stats & iOS Standalone Helper
   ========================================================================== */

(function () {
  const screenMenu = document.getElementById('screen-menu');
  const screenMinesweeper = document.getElementById('screen-minesweeper');
  const screenManhole = document.getElementById('screen-manhole');
  const installModal = document.getElementById('install-modal');
  const installBtn = document.getElementById('btn-install-help');
  const metaTheme = document.getElementById('meta-theme-color');

  const minesweeper = new window.MinesweeperGame();
  const manhole = new window.ManholeGame();

  // Unlock iOS Web Audio on very first interaction anywhere
  const unlockOnce = () => {
    window.SoundFX.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('touchstart', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('touchstart', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce);

  function showScreen(target) {
    screenMenu.classList.toggle('active', target === 'menu');
    screenMinesweeper.classList.toggle('active', target === 'minesweeper');
    screenManhole.classList.toggle('active', target === 'manhole');

    if (metaTheme) metaTheme.content = '#181A1D';

    if (target === 'minesweeper') {
      manhole.onDeactivate();
      minesweeper.onActivate();
    } else if (target === 'manhole') {
      minesweeper.onDeactivate();
      manhole.onActivate();
      updateMenuStats();
    } else {
      minesweeper.onDeactivate();
      manhole.onDeactivate();
      window.SoundFX.stopMusic();
      updateMenuStats();
      manhole.renderMenuPreview();
    }
  }

  function updateMenuStats() {
    const msBestEl = document.getElementById('menu-ms-best');
    const mhBestEl = document.getElementById('menu-mh-best');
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
  }
  window.updateMenuStats = updateMenuStats;

  function syncSoundIcons() {
    const label = window.SoundFX.muted ? 'MUTE' : 'SFX';
    document.querySelectorAll('.sound-icon').forEach((el) => {
      el.textContent = label;
    });
    document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
      btn.classList.toggle('is-muted', window.SoundFX.muted);
    });
  }

  // Starting menu navigation (Left: Minesweeper, Right: Manhole)
  document.getElementById('card-minesweeper').addEventListener('click', () => {
    window.SoundFX.unlock();
    showScreen('minesweeper');
  });

  document.getElementById('card-manhole').addEventListener('click', () => {
    window.SoundFX.unlock();
    showScreen('manhole');
  });

  // Physical segmented Minesweeper / Manhole switcher in top deck bar
  document.querySelectorAll('[data-nav-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.SoundFX.unlock();
      showScreen(btn.dataset.navTarget);
    });
  });

  // Manhole HUD Reset button (restarts current game mode cleanly)
  const mhResetBtn = document.getElementById('btn-mh-reset');
  if (mhResetBtn) {
    mhResetBtn.addEventListener('click', () => {
      window.SoundFX.unlock();
      manhole.startGame(manhole.mode === 'GAME_B' ? 'GAME_B' : 'GAME_A');
    });
  }

  // Back-to-Menu buttons
  document.getElementById('btn-ms-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-ms-classic-home').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-mh-home').addEventListener('click', () => showScreen('menu'));

  // Sound toggle buttons across all screens
  document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.SoundFX.unlock();
      window.SoundFX.toggleMute();
      syncSoundIcons();
    });
  });

  // iOS Add to Home Screen modal (hide button if already launched from Home Screen)
  const isStandalone = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  if (isStandalone && installBtn) {
    installBtn.classList.add('hidden');
  }
  if (installBtn) {
    installBtn.addEventListener('click', () => installModal.classList.remove('hidden'));
  }
  document.getElementById('btn-install-close').addEventListener('click', () => {
    installModal.classList.add('hidden');
  });
  installModal.addEventListener('click', (e) => {
    if (e.target === installModal) installModal.classList.add('hidden');
  });

  // Register offline Service Worker when served over HTTP/HTTPS
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Initialize UI state
  syncSoundIcons();
  updateMenuStats();
  showScreen('menu');
})();
