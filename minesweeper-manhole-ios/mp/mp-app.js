/* ==========================================================================
   mp-app.js — Multiplayer & Mosaic Mode Hub Controller
   - Manages PeerJS / BroadcastChannel rooms, QR pairing, Swipe-to-Link
     Mosaic Calibration, theme sync, mute toggle, and all 7 game modules
   ========================================================================== */
(function () {
  const net = window.PeerNet;
  const cal = window.MosaicCal;
  const audio = window.MPAudio;

  const GAMES = [
    { id: 'fishing',   tag: 'MOSAIC · ∞ PHONES', title: 'MOSAIC FISHING',  desc: 'Continuous river across unlimited phones. Flick to cast, reel with tension bar.', mod: () => window.MosaicFishingGame },
    { id: 'pong',      tag: 'MOSAIC · 2-4P',     title: 'MOSAIC PONG',     desc: 'Wide multi-phone Pong table. Middle phones act as mid-field bumper paddles.', mod: () => window.MosaicPongGame },
    { id: 'tennis',    tag: 'MOSAIC · 2-4P',     title: 'MOSAIC TENNIS',   desc: '1v1 or 2v2 arcade tennis with real 0/15/30/40/Deuce/Adv scoring & tiebreak.', mod: () => window.MosaicTennisGame },
    { id: 'chess2d',   tag: '2P · ONLINE/LOCAL', title: 'CHESS 2D',        desc: 'Full FIDE rules, tap + drag, clocks, promotion picker, undo & move list.', mod: () => window.Chess2DGame },
    { id: 'chess3d',   tag: '2P · THREE.JS 3D',  title: 'CHESS 3D',        desc: 'Interactive 3D wooden board, orbit camera, auto-flip, shared ChessEngine.', mod: () => window.Chess3DGame },
    { id: 'airhockey', tag: '2P · MOSAIC/SPLIT', title: 'AIR HOCKEY',      desc: 'Side-by-side 2-phone rink or single-phone split-screen. First to 7.', mod: () => window.AirHockeyGame },
    { id: 'connect4',  tag: '2P · ONLINE/LOCAL', title: 'CONNECT 4',       desc: '7×6 grid with column preview, win highlight beam, tally & rematch.', mod: () => window.Connect4Game }
  ];

  let activeGame = null;
  const $ = (id) => document.getElementById(id);

  // Sync theme with main suite
  const savedTheme = localStorage.getItem('mm_suite_theme') || 'matte';
  document.documentElement.dataset.theme = savedTheme;
  const themeSel = $('mp-theme');
  if (themeSel) {
    themeSel.value = savedTheme;
    themeSel.onchange = () => {
      document.documentElement.dataset.theme = themeSel.value;
      localStorage.setItem('mm_suite_theme', themeSel.value);
    };
  }

  // Mute button
  const muteBtn = $('mp-mute');
  function syncMuteUI() {
    if (muteBtn) muteBtn.textContent = audio.muted ? 'MUTE' : 'SFX';
  }
  syncMuteUI();
  if (muteBtn) muteBtn.onclick = () => { audio.unlock(); audio.toggleMute(); syncMuteUI(); };

  function showView(id) {
    document.querySelectorAll('.mp-view').forEach((v) => v.classList.remove('active'));
    const el = $(id);
    if (el) el.classList.add('active');
  }

  function updateRoomUI() {
    const statusBadge = $('mp-status-badge');
    const countBadge = $('mp-player-count');
    const qrBox = $('mp-qr-box');
    const qrImg = $('mp-qr-img');
    const roomText = $('mp-room-code-display');

    const connected = net.status === 'connected';
    statusBadge.textContent = net.room ? `${net.role.toUpperCase()} · ${net.room}` : 'LOCAL SOLO';
    statusBadge.className = 'mp-badge ' + (connected ? 'ok' : (net.status === 'connecting' ? 'warn' : ''));
    const count = net.getPlayerCount();
    cal.totalSlots = count;
    if (cal.slot >= count) cal.slot = Math.max(0, count - 1);
    countBadge.textContent = `${count}P`;

    if (net.room) {
      qrBox.style.display = 'flex';
      roomText.textContent = net.room;
      const url = net.getJoinUrl();
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(url)}`;
      $('mp-join-url').textContent = url;
    } else {
      qrBox.style.display = 'none';
    }
    updateCalUI();
  }

  function updateCalUI() {
    const info = $('cal-info');
    if (info) {
      info.textContent = `SLOT ${cal.slot} / ${Math.max(1, cal.totalSlots)}  ·  Y-OFF ${cal.yOffset}  ·  BEZEL ${cal.bezelGap}`;
    }
    const slider = $('cal-bezel-slider');
    if (slider) slider.value = String(cal.bezelGap);
  }

  // Render game cards in lobby
  const grid = $('mp-game-grid');
  if (grid) {
    grid.innerHTML = GAMES.map((g) => `
      <button class="mp-game-card" data-gid="${g.id}" type="button">
        <span class="mp-game-tag">${g.tag}</span>
        <h3>${g.title}</h3>
        <p>${g.desc}</p>
      </button>
    `).join('');
    grid.querySelectorAll('.mp-game-card').forEach((btn) => {
      btn.onclick = () => {
        audio.unlock(); audio.click();
        launchGame(btn.dataset.gid, false);
      };
    });
  }

  function launchGame(id, fromNet) {
    const meta = GAMES.find((x) => x.id === id);
    if (!meta) return;
    const mod = meta.mod();
    if (!mod) return;
    if (activeGame && activeGame.unmount) {
      try { activeGame.unmount(); } catch (_) {}
    }
    activeGame = mod;
    $('mp-game-title').textContent = meta.title;
    $('mp-game-status').textContent = 'READY';
    $('mp-game-score').textContent = '—';
    showView('view-game');

    mod.mount($('mp-game-mount'), {
      net,
      cal,
      audio,
      setStatus: (t) => { $('mp-game-status').textContent = t; },
      setScore: (t) => { $('mp-game-score').textContent = t; }
    });

    if (!fromNet && net.role === 'host') {
      net.broadcast({ kind: 'mp_launch', gameId: id });
    }
  }

  function backToLobby() {
    if (activeGame && activeGame.unmount) {
      try { activeGame.unmount(); } catch (_) {}
    }
    activeGame = null;
    showView('view-lobby');
  }

  // Wire buttons
  $('btn-host-room').onclick = () => { audio.unlock(); audio.click(); net.hostRoom(); updateRoomUI(); };
  $('btn-join-room').onclick = () => {
    audio.unlock(); audio.click();
    const code = $('mp-code-input').value.trim();
    if (net.joinRoom(code)) updateRoomUI();
  };
  $('btn-sim-tab').onclick = () => { audio.unlock(); net.openSimulatedTab(); updateRoomUI(); };
  $('btn-copy-link').onclick = () => {
    if (!net.room) return;
    const url = net.getJoinUrl();
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
    $('btn-copy-link').textContent = 'COPIED!';
    setTimeout(() => { $('btn-copy-link').textContent = 'COPY LINK'; }, 1200);
  };
  $('btn-leave-room').onclick = () => { net.disconnect(); updateRoomUI(); };
  $('btn-open-cal').onclick = () => { showView('view-cal'); updateCalUI(); };
  $('btn-cal-back').onclick = () => showView('view-lobby');
  $('btn-game-back').onclick = backToLobby;
  $('btn-game-reset').onclick = () => { if (activeGame && activeGame.reset) activeGame.reset(); };

  // Mosaic Calibration controls
  $('cal-slot-minus').onclick = () => { cal.slot = Math.max(0, cal.slot - 1); updateCalUI(); };
  $('cal-slot-plus').onclick = () => { cal.slot = Math.min(Math.max(0, cal.totalSlots - 1), cal.slot + 1); updateCalUI(); };
  $('cal-bezel-slider').oninput = (e) => { cal.bezelGap = parseFloat(e.target.value) || 0; updateCalUI(); };
  $('cal-test-dot').onclick = () => { audio.unlock(); cal.triggerTestDot(); };

  // Swipe-to-Link gesture pad
  const pad = $('cal-swipe-pad');
  let swStart = null;
  pad.addEventListener('pointerdown', (e) => {
    audio.unlock();
    const r = pad.getBoundingClientRect();
    swStart = { x: e.clientX - r.left, y: e.clientY - r.top, ts: Date.now(), w: r.width, h: r.height };
    if (cal.lastSwipeOut && (e.clientX - r.left) < r.width * 0.35) {
      const res = cal.recordSwipeEntry((e.clientY - r.top) / r.height, Date.now(), net);
      if (res) {
        audio.score();
        pad.textContent = `LINKED! SLOT ${res.slot} · Y-OFF ${res.yOffset} · BEZEL ${res.bezelGap}`;
        updateCalUI();
      }
    }
  });
  pad.addEventListener('pointerup', (e) => {
    if (!swStart) return;
    const r = pad.getBoundingClientRect();
    const dx = (e.clientX - r.left) - swStart.x;
    const dt = Math.max(0.03, (Date.now() - swStart.ts) / 1000);
    if (dx > r.width * 0.35 && (e.clientX - r.left) > r.width * 0.65) {
      cal.recordSwipeExit((e.clientY - r.top) / r.height, (dx / r.width) / dt);
      audio.click();
      pad.textContent = 'EXIT SENT → SWIPE ON NEXT PHONE!';
    }
    swStart = null;
  });

  // PeerNet callbacks
  net.onStatusChange = () => updateRoomUI();
  net.onPeersChange = () => {
    updateRoomUI();
    if (activeGame && activeGame.onPeersChange) activeGame.onPeersChange(net.peers);
  };
  net.onData = (msg, fromId) => {
    if (!msg) return;
    if (msg.kind === 'mp_launch' && msg.gameId) { launchGame(msg.gameId, true); return; }
    if (msg.kind === 'mosaic_swipe_out') {
      cal.lastSwipeOut = msg;
      return;
    }
    if (msg.kind === 'mosaic_dot_req' && net.role === 'host') {
      cal.dot = { wx: -0.05, wy: 0.5, vx: 0.65, active: true };
      net.broadcast({ kind: 'mosaic_dot', wx: -0.05, wy: 0.5, vx: 0.65 });
      return;
    }
    if (msg.kind === 'mosaic_dot') {
      cal.dot = { wx: msg.wx, wy: msg.wy, vx: msg.vx, active: true };
      return;
    }
    if (activeGame && activeGame.onMessage) activeGame.onMessage(msg, fromId);
  };

  // Auto-join from ?room=XXXX query param
  const params = new URLSearchParams(window.location.search);
  const qRoom = params.get('room');
  if (qRoom) {
    $('mp-code-input').value = qRoom.toUpperCase();
    net.joinRoom(qRoom, params.get('sim') ? 'SIM' : 'PHONE');
  }
  updateRoomUI();
})();
