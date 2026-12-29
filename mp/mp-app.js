/* ==========================================================================
   mp-app.js — Multiplayer & Mosaic Mode Hub Controller (v24)
   - ONLINE (PeerJS 1.5.5 + QR Code)
   - OFFLINE (Local Tabs + Manual WebRTC Offer/Answer for Hotspot/BT PAN)
   - BLUETOOTH (Web Bluetooth UART Relay scanner + honest iOS guidance)
   - Swipe-to-Link Mosaic Calibration + 7 Multiplayer Games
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
  let activeGameId = null;
  let manualSlot = false;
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

  // Register Service Worker for offline caching
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./mp/sw.js').catch(() => {});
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

  // Mode Tabs (ONLINE / OFFLINE / BLUETOOTH / GUIDE)
  document.querySelectorAll('[data-mp-mode]').forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.mpMode;
      document.querySelectorAll('[data-mp-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      ['pane-online', 'pane-offline', 'pane-bt', 'pane-guide'].forEach((pid) => {
        const el = $(pid);
        if (el) el.style.display = pid === `pane-${m}` ? 'flex' : 'none';
      });
    };
  });

  function updateRoomUI() {
    const statusBadge = $('mp-status-badge');
    const countBadge = $('mp-player-count');
    const qrBox = $('mp-qr-box');
    const qrImg = $('mp-qr-img');
    const roomText = $('mp-room-code-display');

    const connected = net.status === 'connected';
    statusBadge.textContent = net.statusMsg || (net.room ? `${net.role.toUpperCase()} · ${net.room}` : 'LOCAL SOLO');
    statusBadge.className = 'mp-badge ' + (connected ? 'ok' : (net.status === 'connecting' ? 'warn' : ''));
    const count = net.getPlayerCount();
    cal.totalSlots = count;
    // Automatically assign left-to-right slots by join order unless user manually picked one!
    if (!manualSlot && net.role !== 'solo') {
      cal.slot = net.getMySlot();
    }
    if (cal.slot >= count) cal.slot = Math.max(0, count - 1);
    countBadge.textContent = `${count}P`;
    const slotBtn = $('btn-game-slot');
    if (slotBtn) slotBtn.textContent = `SCR ${cal.slot + 1}/${count}`;

    // If Host is already inside a game and a new peer connects, send them straight into the SAME game!
    if (net.role === 'host' && activeGameId && count > 1) {
      net.broadcast({ kind: 'mp_launch', gameId: activeGameId, totalSlots: count });
    }

    if (net.room && net.transport === 'online') {
      qrBox.style.display = 'flex';
      roomText.textContent = net.room;
      const url = net.getJoinUrl();
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(url)}`;
      $('mp-join-url').textContent = url;
    } else {
      qrBox.style.display = 'none';
    }
    updateCalUI();
    renderRoster();
  }

  function renderRoster() {
    const el = $('mp-roster');
    if (!el) return;
    if (!net.room || net.role === 'solo') {
      el.innerHTML = `<span class="mp-peer-pill"><span class="mp-dot warn"></span>LOCAL SOLO (1 DEVICE)</span>`;
      return;
    }
    if (!net.peers.length) {
      el.innerHTML = `<span class="mp-peer-pill"><span class="mp-dot warn"></span>CONNECTING TO ${net.room}...</span>`;
      return;
    }
    const now = Date.now();
    el.innerHTML = net.peers.map((p) => {
      const me = p.id === net.myId;
      const stale = !me && p.lastSeen && (now - p.lastSeen > 9000);
      const cls = stale ? 'warn' : (p.online === false ? 'off' : 'on');
      const rtt = !me && p.rtt ? ` · ${p.rtt}ms` : '';
      return `<span class="mp-peer-pill"><span class="mp-dot ${cls}"></span>${p.name || 'P'}${me ? ' (YOU)' : ''} [S${p.slot}]${rtt}</span>`;
    }).join('');
  }

  function updateCalUI() {
    const info = $('cal-info');
    if (info) {
      info.textContent = `SCREEN ${cal.slot + 1} OF ${Math.max(1, cal.totalSlots)}  ·  Y-OFF ${cal.yOffset}  ·  BEZEL ${cal.bezelGap}`;
    }
    const slider = $('cal-bezel-slider');
    if (slider) slider.value = String(cal.bezelGap);
    const slotBtn = $('btn-game-slot');
    if (slotBtn) slotBtn.textContent = `SCR ${cal.slot + 1}/${Math.max(1, cal.totalSlots)}`;

    // Render 1-tap visual position buttons: [1 LEFT] [2 MID] [3 RIGHT]
    const quick = $('cal-quick-slots');
    if (quick) {
      const n = Math.max(2, cal.totalSlots);
      quick.innerHTML = Array.from({ length: n }, (_, i) => {
        const lbl = n === 2 ? (i === 0 ? 'LEFT' : 'RIGHT') : (i === 0 ? 'LEFT' : (i === n - 1 ? 'RIGHT' : `MID ${i + 1}`));
        return `<button class="mp-slot-btn ${cal.slot === i ? 'active' : ''}" data-qslot="${i}" type="button">${i + 1} · ${lbl}</button>`;
      }).join('');
      quick.querySelectorAll('[data-qslot]').forEach((b) => {
        b.onclick = () => {
          manualSlot = true;
          cal.slot = parseInt(b.dataset.qslot, 10) || 0;
          cal.totalSlots = Math.max(cal.totalSlots, n);
          audio.unlock(); audio.click();
          updateCalUI();
        };
      });
    }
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
    activeGameId = id;
    $('mp-game-title').textContent = meta.title;
    $('mp-game-status').textContent = 'READY';
    $('mp-game-score').textContent = '—';
    showView('view-game');
    updateCalUI();

    mod.mount($('mp-game-mount'), {
      net,
      cal,
      audio,
      setStatus: (t) => { $('mp-game-status').textContent = t; },
      setScore: (t) => { $('mp-game-score').textContent = t; }
    });

    if (!fromNet && (net.role === 'host')) {
      net.broadcast({ kind: 'mp_launch', gameId: id, totalSlots: net.getPlayerCount() });
    }
  }

  function backToLobby() {
    const wasHost = net.role === 'host';
    if (activeGame && activeGame.unmount) {
      try { activeGame.unmount(); } catch (_) {}
    }
    activeGame = null;
    activeGameId = null;
    showView('view-lobby');
    if (wasHost) net.broadcast({ kind: 'mp_lobby' });
  }

  // Online buttons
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
  if ($('btn-ping-all')) {
    $('btn-ping-all').onclick = () => {
      audio.unlock(); audio.click();
      net.pingAll();
      renderRoster();
    };
  }
  if ($('btn-share-ios')) {
    $('btn-share-ios').onclick = async () => {
      if (!net.room) return;
      const url = net.getJoinUrl();
      if (navigator.share) {
        try {
          await navigator.share({ title: `Join Room ${net.room}`, text: `Tap to join my Arcade Deck room (${net.room})`, url });
          return;
        } catch (_) {}
      }
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      $('btn-share-ios').textContent = 'LINK COPIED!';
      setTimeout(() => { $('btn-share-ios').textContent = 'AIRDROP / SHARE'; }, 1400);
    };
  }

  // Offline Manual WebRTC Offer/Answer buttons (works on Hotspot OR Bluetooth Tethering!)
  const offOut = $('off-sdp-out');
  const offIn = $('off-sdp-in');
  const offMsg = $('off-status-msg');
  if ($('btn-off-offer')) {
    $('btn-off-offer').onclick = async () => {
      try {
        audio.unlock();
        offMsg.textContent = 'Generating offer (wait 1-2s)...';
        offOut.value = await net.createManualOffer();
        if (navigator.clipboard) navigator.clipboard.writeText(offOut.value).catch(() => {});
        offMsg.textContent = 'OFFER copied! AirDrop/text it to Phone 2, then wait for their ANSWER.';
      } catch (err) {
        offMsg.textContent = 'Error: ' + (err.message || err);
      }
    };
  }
  if ($('btn-off-answer')) {
    $('btn-off-answer').onclick = async () => {
      try {
        audio.unlock();
        if (!offIn.value.trim() && navigator.clipboard && navigator.clipboard.readText) {
          try { offIn.value = (await navigator.clipboard.readText()).trim(); } catch (_) {}
        }
        if (!offIn.value.trim()) { offMsg.textContent = 'Paste Host OFFER into input box first.'; return; }
        offOut.value = await net.acceptManualOffer(offIn.value);
        if (navigator.clipboard) navigator.clipboard.writeText(offOut.value).catch(() => {});
        offMsg.textContent = 'ANSWER copied! AirDrop/text it back to Host!';
      } catch (err) {
        offMsg.textContent = 'Error: ' + (err.message || err);
      }
    };
  }
  if ($('btn-off-connect')) {
    $('btn-off-connect').onclick = async () => {
      try {
        audio.unlock();
        if (!offIn.value.trim() && navigator.clipboard && navigator.clipboard.readText) {
          try { offIn.value = (await navigator.clipboard.readText()).trim(); } catch (_) {}
        }
        if (!offIn.value.trim()) { offMsg.textContent = 'Paste Guest ANSWER into input box first.'; return; }
        await net.finishManualAnswer(offIn.value);
        offMsg.textContent = 'Handshake sent! Connecting offline...';
      } catch (err) {
        offMsg.textContent = 'Error: ' + (err.message || err);
      }
    };
  }
  if ($('btn-off-copy')) {
    $('btn-off-copy').onclick = () => {
      if (!offOut.value) return;
      if (navigator.clipboard) navigator.clipboard.writeText(offOut.value).catch(() => {});
      offOut.select();
      offMsg.textContent = 'Copied to clipboard!';
    };
  }

  // Bluetooth button
  const btStatus = $('bt-status-msg');
  if (btStatus) {
    btStatus.textContent = net.isBluetoothSupported()
      ? 'Web Bluetooth detected. Tap SCAN BLE RELAY to pair with a Nordic UART bridge.'
      : 'This browser (e.g. iOS Safari) does not support Web Bluetooth. Use Bluetooth Tethering + OFFLINE tab instead!';
  }
  if ($('btn-bt-scan')) {
    $('btn-bt-scan').onclick = async () => {
      try {
        audio.unlock();
        const name = await net.connectBluetoothRelay();
        btStatus.textContent = `Connected to BLE relay: ${name}`;
      } catch (err) {
        btStatus.textContent = err.message || String(err);
      }
    };
  }

  // Navigation
  $('btn-open-cal').onclick = () => { showView('view-cal'); updateCalUI(); };
  $('btn-cal-back').onclick = () => showView('view-lobby');
  $('btn-game-back').onclick = backToLobby;
  $('btn-game-reset').onclick = () => { if (activeGame && activeGame.reset) activeGame.reset(); };
  if ($('btn-game-slot')) {
    $('btn-game-slot').onclick = () => {
      manualSlot = true;
      const n = Math.max(2, cal.totalSlots);
      cal.totalSlots = n;
      cal.slot = (cal.slot + 1) % n;
      audio.unlock(); audio.click();
      updateCalUI();
    };
  }

  // Mosaic Calibration controls
  $('cal-slot-minus').onclick = () => { manualSlot = true; cal.slot = Math.max(0, cal.slot - 1); updateCalUI(); };
  $('cal-slot-plus').onclick = () => { manualSlot = true; cal.slot = Math.min(Math.max(1, cal.totalSlots) - 1, cal.slot + 1); updateCalUI(); };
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
    if (msg.kind === 'mp_launch' && msg.gameId) {
      if (msg.totalSlots) cal.totalSlots = Math.max(cal.totalSlots, msg.totalSlots);
      if (activeGameId !== msg.gameId) launchGame(msg.gameId, true);
      return;
    }
    if (msg.kind === 'mp_lobby' && net.role === 'guest') {
      if (activeGame && activeGame.unmount) { try { activeGame.unmount(); } catch (_) {} }
      activeGame = null; activeGameId = null;
      showView('view-lobby');
      return;
    }
    if (msg.kind === 'mosaic_swipe_out') { cal.lastSwipeOut = msg; return; }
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
