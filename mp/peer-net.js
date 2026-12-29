/* ==========================================================================
   PeerNet — Offline, Online (PeerJS 1.5.5) & Bluetooth/Manual WebRTC Layer
   - ONLINE: PeerJS star topology + STUN servers (any internet network)
   - OFFLINE (same device): BroadcastChannel + localStorage event relay
   - OFFLINE (hotspot / Bluetooth Tethering PAN): Manual WebRTC Offer/Answer
     copy-paste exchange with ZERO internet & ZERO signaling server!
   - BLUETOOTH (BLE): Web Bluetooth API client scanner for Android/Chrome
     BLE UART/relay peripherals (with honest iOS Safari fallback note).
   ========================================================================== */
(function () {
  const PEER_PREFIX = 'mmv2mp-';
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const LS_KEY = 'mmv2-mp-bus';
  const RTC_CFG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };
  const BLE_UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'; // Nordic UART
  const BLE_UART_TX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
  const BLE_UART_RX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

  function genRoomCode() {
    let s = '';
    for (let i = 0; i < 4; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)];
    return s;
  }

  class PeerNet {
    constructor() {
      this.peer = null;
      this.room = '';
      this.role = 'solo'; // 'solo' | 'host' | 'guest'
      this.transport = 'local'; // 'local' | 'online' | 'manual' | 'ble'
      this.myId = 'local-' + Math.random().toString(36).slice(2, 7);
      this.myName = 'P1';
      this.conns = new Map(); // host: peerId -> DataConnection
      this.hostConn = null;   // guest: DataConnection to host
      this.bc = null;         // BroadcastChannel fallback for local multi-tab
      this.manualPC = null;   // Direct offline RTCPeerConnection
      this.manualDC = null;   // Direct offline RTCDataChannel
      this.bleDevice = null;
      this.bleTx = null;
      this.bleBuf = '';
      this.peers = [];        // [{ id, name, slot, vw, vh, online, rtt, lastSeen }]
      this.status = 'idle';   // idle | connecting | connected | disconnected | error
      this.statusMsg = 'Offline / Local';
      this.listeners = new Set();
      this.onData = null;
      this.onPeersChange = null;
      this.onStatusChange = null;
      this._retryTimer = null;
      this._retryCount = 0;

      // Heartbeat ping/pong every 3s so iOS Safari drops are spotted instantly
      this._hbTimer = setInterval(() => {
        if (this.role === 'solo' || !this.room) return;
        this.pingAll();
      }, 3000);

      // Cross-tab localStorage event fallback (works when BroadcastChannel blocked)
      window.addEventListener('storage', (ev) => {
        if (ev.key !== LS_KEY || !ev.newValue || !this.room) return;
        try {
          const pkg = JSON.parse(ev.newValue);
          if (pkg.room !== this.room) return;
          this._handleLocalBus(pkg.data);
        } catch (_) {}
      });
    }

    _emitStatus(status, msg = '') {
      this.status = status;
      this.statusMsg = msg || status;
      if (this.onStatusChange) this.onStatusChange(status, msg);
    }

    _emitPeers() {
      if (this.onPeersChange) this.onPeersChange(this.peers.slice());
    }

    _emitData(msg, fromId) {
      if (this.onData) this.onData(msg, fromId);
      this.listeners.forEach((fn) => { try { fn(msg, fromId); } catch (_) {} });
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _postLocalBus(data) {
      if (this.bc) {
        try { this.bc.postMessage(data); } catch (_) {}
      }
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ room: this.room, ts: Date.now() + '-' + Math.random(), data }));
      } catch (_) {}
    }

    _handleLocalBus(d) {
      if (!d || d.from === this.myId) return;
      if (d.type === '__bc_join' && this.role === 'host') {
        this._registerPeer(d.from, d.name || 'Guest', d.vw || 390, d.vh || 844);
        this._postLocalBus({ type: '__bc_welcome', from: this.myId, to: d.from, peers: this.peers });
      } else if (d.type === '__bc_welcome' && this.role === 'guest' && d.to === this.myId) {
        this.peers = d.peers || this.peers;
        this._emitStatus('connected', 'Linked (Offline Local)');
        this._emitPeers();
      } else if (d.type === '__bc_peers' && this.role === 'guest') {
        this.peers = d.peers || this.peers;
        this._emitPeers();
      } else if (d.type === '__bc_leave') {
        this._unregisterPeer(d.from);
      } else if (d.type === '__ping') {
        this._postLocalBus({ type: '__pong', from: this.myId, to: d.from, ts: d.ts });
      } else if (d.type === '__pong' && d.to === this.myId) {
        this._markPong(d.from, d.ts);
      } else if (d.payload) {
        if (this.role === 'host' || d.to === 'all' || d.to === this.myId) {
          this._emitData(d.payload, d.from);
        }
      }
    }

    _openBC(room) {
      try {
        if (this.bc) this.bc.close();
        if (typeof BroadcastChannel !== 'undefined') {
          this.bc = new BroadcastChannel('mmv2-mp-' + room);
          this.bc.onmessage = (ev) => this._handleLocalBus(ev.data);
        }
      } catch (_) {}
    }

    _markPong(peerId, ts) {
      const p = this.peers.find((x) => x.id === peerId);
      if (p) {
        p.rtt = Math.max(1, Date.now() - (ts || Date.now()));
        p.lastSeen = Date.now();
        p.online = true;
        this._emitPeers();
      }
    }

    pingAll() {
      const now = Date.now();
      this.conns.forEach((c) => { try { if (c.open) c.send({ type: '__ping', ts: now, from: this.myId }); } catch (_) {} });
      if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ type: '__ping', ts: now, from: this.myId }); } catch (_) {}
      }
      if (this.manualDC && this.manualDC.readyState === 'open') {
        try { this.manualDC.send(JSON.stringify({ type: '__ping', ts: now, from: this.myId })); } catch (_) {}
      }
      if (this.room) this._postLocalBus({ type: '__ping', ts: now, from: this.myId });
    }

    _registerPeer(id, name, vw, vh) {
      let existing = this.peers.find((p) => p.id === id);
      if (!existing) {
        existing = { id, name: name || `P${this.peers.length + 1}`, slot: this.peers.length, vw, vh, online: true, rtt: null, lastSeen: Date.now() };
        this.peers.push(existing);
      } else {
        existing.online = true; existing.vw = vw || existing.vw; existing.vh = vh || existing.vh; existing.lastSeen = Date.now();
      }
      this._broadcastPeers();
      this._emitPeers();
    }

    _unregisterPeer(id) {
      this.peers = this.peers.filter((p) => p.id !== id);
      this.peers.forEach((p, idx) => { p.slot = idx; });
      this.conns.delete(id);
      this._broadcastPeers();
      this._emitPeers();
    }

    _broadcastPeers() {
      if (this.role !== 'host') return;
      const msg = { type: '__peers', peers: this.peers };
      this.conns.forEach((c) => { try { if (c.open) c.send(msg); } catch (_) {} });
      if (this.manualDC && this.manualDC.readyState === 'open') {
        try { this.manualDC.send(JSON.stringify(msg)); } catch (_) {}
      }
      if (this.bc || this.room) {
        this._postLocalBus({ type: '__bc_peers', from: this.myId, peers: this.peers });
      }
    }

    /* ---------------- ONLINE (PeerJS) + LOCAL BUS ---------------- */
    hostRoom(code = null) {
      this.disconnect();
      this.room = (code || genRoomCode()).toUpperCase();
      this.role = 'host';
      this.transport = 'online';
      this.myId = 'host';
      this.myName = 'HOST';
      this.peers = [{ id: this.myId, name: this.myName, slot: 0, vw: window.innerWidth, vh: window.innerHeight, online: true }];
      this._emitStatus('connecting', `Hosting ${this.room}...`);
      this._openBC(this.room);
      this._emitPeers();

      if (navigator.onLine !== false && typeof window.Peer === 'function') {
        try {
          this.peer = new window.Peer(PEER_PREFIX + this.room + '-host', { config: RTC_CFG });
          this.peer.on('open', () => {
            this._emitStatus('connected', `Online ${this.room} ready`);
          });
          this.peer.on('connection', (conn) => {
            this.conns.set(conn.peer, conn);
            conn.on('open', () => {
              this._registerPeer(conn.peer, `P${this.peers.length + 1}`, 390, 844);
              conn.send({ type: '__peers', peers: this.peers });
            });
            conn.on('data', (data) => {
              if (data && data.type === '__hello') {
                this._registerPeer(conn.peer, data.name, data.vw, data.vh);
              } else if (data && data.type === '__ping') {
                try { conn.send({ type: '__pong', ts: data.ts, from: this.myId }); } catch (_) {}
              } else if (data && data.type === '__pong') {
                this._markPong(conn.peer, data.ts);
              } else if (data && data.payload) {
                this._emitData(data.payload, conn.peer);
              }
            });
            conn.on('close', () => this._unregisterPeer(conn.peer));
            conn.on('error', () => this._unregisterPeer(conn.peer));
          });
          this.peer.on('error', () => {
            this._emitStatus('connected', `Offline Bus ${this.room} ready`);
          });
        } catch (_) {
          this._emitStatus('connected', `Offline Bus ${this.room} ready`);
        }
      } else {
        this.transport = 'local';
        this._emitStatus('connected', `Offline Room ${this.room} ready`);
      }
      return this.room;
    }

    joinRoom(code, name = null) {
      this.disconnect();
      this.room = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (!this.room) { this._emitStatus('error', 'Enter 4-char room code'); return false; }
      this.role = 'guest';
      this.transport = 'online';
      this.myId = 'g-' + Math.random().toString(36).slice(2, 7);
      this.myName = name || 'GUEST';
      this._emitStatus('connecting', `Joining ${this.room}...`);
      this._openBC(this.room);

      // Instant same-device local bus handshake
      this._postLocalBus({ type: '__bc_join', from: this.myId, name: this.myName, vw: window.innerWidth, vh: window.innerHeight });

      if (navigator.onLine !== false && typeof window.Peer === 'function') {
        try {
          this.peer = new window.Peer({ config: RTC_CFG });
          this.peer.on('open', (pid) => {
            this.myId = pid;
            const conn = this.peer.connect(PEER_PREFIX + this.room + '-host', { reliable: true });
            this.hostConn = conn;
            conn.on('open', () => {
              this._emitStatus('connected', `Joined Online ${this.room}`);
              conn.send({ type: '__hello', name: this.myName, vw: window.innerWidth, vh: window.innerHeight });
            });
            conn.on('data', (data) => {
              if (data && data.type === '__peers') {
                this.peers = data.peers || [];
                this._emitPeers();
              } else if (data && data.type === '__ping') {
                try { conn.send({ type: '__pong', ts: data.ts, from: this.myId }); } catch (_) {}
              } else if (data && data.type === '__pong') {
                this._markPong('host', data.ts);
              } else if (data && data.payload) {
                this._emitData(data.payload, 'host');
              }
            });
            conn.on('close', () => this._emitStatus('disconnected', 'Host disconnected'));
            conn.on('error', () => this._emitStatus('disconnected', 'PeerJS error'));
          });
          this.peer.on('error', () => {
            if (this.status === 'connecting') this._emitStatus('connected', `Offline Tab ${this.room}`);
            // Auto-retry once if host wasn't open yet (helps when Guest taps JOIN first on iOS!)
            if (!this.hostConn && this._retryCount < 4) {
              this._retryCount++;
              clearTimeout(this._retryTimer);
              this._retryTimer = setTimeout(() => {
                if (this.role === 'guest' && this.room && (!this.hostConn || !this.hostConn.open)) {
                  try {
                    const c2 = this.peer.connect(PEER_PREFIX + this.room + '-host', { reliable: true });
                    this.hostConn = c2;
                    c2.on('open', () => {
                      this._emitStatus('connected', `Joined Online ${this.room}`);
                      c2.send({ type: '__hello', name: this.myName, vw: window.innerWidth, vh: window.innerHeight });
                    });
                  } catch (_) {}
                }
              }, 2200);
            }
          });
        } catch (_) {}
      } else {
        this.transport = 'local';
        this._emitStatus('connected', `Offline Bus ${this.room}`);
      }
      return true;
    }

    /* ---------------- OFFLINE DIRECT WEBRTC (Hotspot / BT Tethering) ---------------- */
    _attachManualDC(dc, isHost) {
      this.manualDC = dc;
      dc.onopen = () => {
        this.transport = 'manual';
        if (isHost) {
          this._registerPeer('direct-peer', 'P2', 390, 844);
          this._emitStatus('connected', 'Direct Offline Link Ready');
        } else {
          this._emitStatus('connected', 'Direct Offline Link Ready');
          dc.send(JSON.stringify({ type: '__hello', name: 'P2', vw: window.innerWidth, vh: window.innerHeight }));
        }
      };
      dc.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data && data.type === '__hello' && isHost) {
            this._registerPeer('direct-peer', data.name, data.vw, data.vh);
          } else if (data && data.type === '__peers' && !isHost) {
            this.peers = data.peers || [];
            this._emitPeers();
          } else if (data && data.type === '__ping') {
            dc.send(JSON.stringify({ type: '__pong', ts: data.ts, from: this.myId }));
          } else if (data && data.type === '__pong') {
            this._markPong(isHost ? 'direct-peer' : 'host', data.ts);
          } else if (data && data.payload) {
            this._emitData(data.payload, isHost ? 'direct-peer' : 'host');
          }
        } catch (_) {}
      };
      dc.onclose = () => this._emitStatus('disconnected', 'Direct link closed');
    }

    _waitIce(pc) {
      return new Promise((resolve) => {
        if (pc.iceGatheringState === 'complete') { resolve(); return; }
        const timer = setTimeout(resolve, 1800);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
        };
      });
    }

    async createManualOffer() {
      this.disconnect();
      this.room = 'OFFL';
      this.role = 'host';
      this.transport = 'manual';
      this.myId = 'host';
      this.myName = 'HOST';
      this.peers = [{ id: this.myId, name: this.myName, slot: 0, vw: window.innerWidth, vh: window.innerHeight, online: true }];
      this._emitPeers();
      this._emitStatus('connecting', 'Generating Offline Offer...');

      const pc = new RTCPeerConnection({ iceServers: [] });
      this.manualPC = pc;
      const dc = pc.createDataChannel('mmv2');
      this._attachManualDC(dc, true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._waitIce(pc);
      this._emitStatus('connecting', 'Send Offer to P2 & paste Answer');
      return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
    }

    async acceptManualOffer(offerB64) {
      this.disconnect();
      this.room = 'OFFL';
      this.role = 'guest';
      this.transport = 'manual';
      this.myId = 'direct-peer';
      this.myName = 'P2';
      this._emitStatus('connecting', 'Creating Offline Answer...');

      const pc = new RTCPeerConnection({ iceServers: [] });
      this.manualPC = pc;
      pc.ondatachannel = (ev) => this._attachManualDC(ev.channel, false);
      const offer = JSON.parse(decodeURIComponent(escape(atob(offerB64.trim()))));
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this._waitIce(pc);
      this._emitStatus('connecting', 'Send Answer back to Host');
      return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
    }

    async finishManualAnswer(answerB64) {
      if (!this.manualPC) throw new Error('Create an Offer first');
      const answer = JSON.parse(decodeURIComponent(escape(atob(answerB64.trim()))));
      await this.manualPC.setRemoteDescription(answer);
      this._emitStatus('connecting', 'Completing offline handshake...');
    }

    /* ---------------- WEB BLUETOOTH (BLE UART Relay) ---------------- */
    isBluetoothSupported() {
      return typeof navigator !== 'undefined' && !!navigator.bluetooth;
    }

    async connectBluetoothRelay() {
      if (!this.isBluetoothSupported()) {
        throw new Error('Web Bluetooth is unavailable on this browser (iOS Safari blocks it). Use Bluetooth Tethering + Offline Offer/Answer instead.');
      }
      this._emitStatus('connecting', 'Scanning BLE UART...');
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [BLE_UART_SERVICE] }],
        optionalServices: [BLE_UART_SERVICE]
      });
      this.bleDevice = device;
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_UART_SERVICE);
      this.bleTx = await service.getCharacteristic(BLE_UART_TX);
      const rx = await service.getCharacteristic(BLE_UART_RX);
      await rx.startNotifications();
      rx.addEventListener('characteristicvaluechanged', (ev) => {
        const dec = new TextDecoder().decode(ev.target.value);
        this.bleBuf += dec;
        let nl;
        while ((nl = this.bleBuf.indexOf('\n')) >= 0) {
          const line = this.bleBuf.slice(0, nl).trim();
          this.bleBuf = this.bleBuf.slice(nl + 1);
          if (!line) continue;
          try {
            const d = JSON.parse(line);
            if (d && d.payload) this._emitData(d.payload, d.from || 'ble-peer');
          } catch (_) {}
        }
      });
      device.addEventListener('gattserverdisconnected', () => {
        this._emitStatus('disconnected', 'BLE device disconnected');
      });
      this.transport = 'ble';
      this.room = 'BLE';
      this.role = 'host';
      this._registerPeer('ble-peer', device.name || 'BLE', 390, 844);
      this._emitStatus('connected', `BLE Connected: ${device.name || 'UART'}`);
      return device.name || 'BLE Relay';
    }

    _sendBLE(obj) {
      if (!this.bleTx) return;
      try {
        const bytes = new TextEncoder().encode(JSON.stringify(obj) + '\n');
        // Write in 20-byte chunks for BLE compatibility
        for (let i = 0; i < bytes.length; i += 20) {
          this.bleTx.writeValueWithoutResponse(bytes.slice(i, i + 20)).catch(() => {});
        }
      } catch (_) {}
    }

    /* ---------------- UNIFIED SEND / BROADCAST ---------------- */
    sendToHost(payload) {
      if (this.role === 'host' || this.role === 'solo') {
        this._emitData(payload, this.myId);
        return;
      }
      if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ payload }); } catch (_) {}
      }
      if (this.manualDC && this.manualDC.readyState === 'open') {
        try { this.manualDC.send(JSON.stringify({ payload })); } catch (_) {}
      }
      if (this.bleTx) this._sendBLE({ from: this.myId, payload });
      if (this.room) {
        this._postLocalBus({ from: this.myId, to: 'host', payload });
      }
    }

    broadcast(payload) {
      if (this.role === 'solo') return;
      this.conns.forEach((c) => { try { if (c.open) c.send({ payload }); } catch (_) {} });
      if (this.manualDC && this.manualDC.readyState === 'open') {
        try { this.manualDC.send(JSON.stringify({ payload })); } catch (_) {}
      }
      if (this.bleTx) this._sendBLE({ from: this.myId, payload });
      if (this.room) {
        this._postLocalBus({ from: this.myId, to: 'all', payload });
      }
    }

    getMySlot() {
      if (this.role === 'solo') return 0;
      const me = this.peers.find((p) => p.id === this.myId);
      return me ? me.slot : 0;
    }

    getPlayerCount() {
      return Math.max(1, this.peers.length);
    }

    getJoinUrl() {
      const u = new URL(window.location.href);
      u.searchParams.set('room', this.room);
      return u.toString();
    }

    openSimulatedTab() {
      if (!this.room) this.hostRoom();
      const url = this.getJoinUrl() + '&sim=1';
      window.open(url, '_blank');
    }

    disconnect() {
      clearTimeout(this._retryTimer);
      this._retryCount = 0;
      if (this.bc || this.room) {
        try { this._postLocalBus({ type: '__bc_leave', from: this.myId }); } catch (_) {}
      }
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }
      if (this.hostConn) { try { this.hostConn.close(); } catch (_) {} this.hostConn = null; }
      this.conns.forEach((c) => { try { c.close(); } catch (_) {} });
      this.conns.clear();
      if (this.manualDC) { try { this.manualDC.close(); } catch (_) {} this.manualDC = null; }
      if (this.manualPC) { try { this.manualPC.close(); } catch (_) {} this.manualPC = null; }
      if (this.bleDevice && this.bleDevice.gatt && this.bleDevice.gatt.connected) {
        try { this.bleDevice.gatt.disconnect(); } catch (_) {}
      }
      this.bleDevice = null; this.bleTx = null;
      if (this.peer) { try { this.peer.destroy(); } catch (_) {} this.peer = null; }
      this.role = 'solo';
      this.transport = 'local';
      this.room = '';
      this.peers = [];
      this._emitStatus('idle', 'Offline / Local');
      this._emitPeers();
    }
  }

  window.PeerNet = new PeerNet();
})();
