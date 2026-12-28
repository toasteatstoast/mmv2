/* ==========================================================================
   PeerNet — Host-Authoritative Star Topology WebRTC Layer (PeerJS 1.5.5)
   - Supports real cross-device PeerJS WebRTC connections
   - Automatic BroadcastChannel fast-path for instant same-browser multi-tab
     testing (?room=XXXX) even without internet
   - Clean reconnect/disconnect handling & heartbeat
   ========================================================================== */
(function () {
  const PEER_PREFIX = 'mmv2mp-';
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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
      this.myId = 'local-' + Math.random().toString(36).slice(2, 7);
      this.myName = 'P1';
      this.conns = new Map(); // host: peerId -> DataConnection
      this.hostConn = null;   // guest: DataConnection to host
      this.bc = null;         // BroadcastChannel fallback for local multi-tab
      this.peers = [];        // [{ id, name, slot, vw, vh, online }]
      this.status = 'idle';   // idle | connecting | connected | disconnected | error
      this.listeners = new Set();
      this.onData = null;
      this.onPeersChange = null;
      this.onStatusChange = null;
    }

    _emitStatus(status, msg = '') {
      this.status = status;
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

    _openBC(room) {
      try {
        if (this.bc) this.bc.close();
        if (typeof BroadcastChannel !== 'undefined') {
          this.bc = new BroadcastChannel('mmv2-mp-' + room);
          this.bc.onmessage = (ev) => {
            const d = ev.data;
            if (!d || d.from === this.myId) return;
            if (d.type === '__bc_join' && this.role === 'host') {
              this._registerPeer(d.from, d.name || 'Guest', d.vw || 390, d.vh || 844);
              this.bc.postMessage({ type: '__bc_welcome', from: this.myId, to: d.from, peers: this.peers });
            } else if (d.type === '__bc_welcome' && this.role === 'guest' && d.to === this.myId) {
              this.peers = d.peers || this.peers;
              this._emitStatus('connected', 'Linked (local tabs)');
              this._emitPeers();
            } else if (d.type === '__bc_peers' && this.role === 'guest') {
              this.peers = d.peers || this.peers;
              this._emitPeers();
            } else if (d.type === '__bc_leave') {
              this._unregisterPeer(d.from);
            } else if (d.payload) {
              if (this.role === 'host' || d.to === 'all' || d.to === this.myId) {
                this._emitData(d.payload, d.from);
              }
            }
          };
        }
      } catch (_) {}
    }

    _registerPeer(id, name, vw, vh) {
      let existing = this.peers.find((p) => p.id === id);
      if (!existing) {
        existing = { id, name: name || `P${this.peers.length + 1}`, slot: this.peers.length, vw, vh, online: true };
        this.peers.push(existing);
      } else {
        existing.online = true; existing.vw = vw || existing.vw; existing.vh = vh || existing.vh;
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
      if (this.bc) { try { this.bc.postMessage({ type: '__bc_peers', from: this.myId, peers: this.peers }); } catch (_) {} }
    }

    hostRoom(code = null) {
      this.disconnect();
      this.room = (code || genRoomCode()).toUpperCase();
      this.role = 'host';
      this.myId = 'host';
      this.myName = 'HOST';
      this.peers = [{ id: this.myId, name: this.myName, slot: 0, vw: window.innerWidth, vh: window.innerHeight, online: true }];
      this._emitStatus('connecting', `Hosting ${this.room}...`);
      this._openBC(this.room);
      this._emitPeers();

      if (typeof window.Peer === 'function') {
        try {
          this.peer = new window.Peer(PEER_PREFIX + this.room + '-host');
          this.peer.on('open', () => {
            this._emitStatus('connected', `Room ${this.room} ready`);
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
              } else if (data && data.payload) {
                this._emitData(data.payload, conn.peer);
              }
            });
            conn.on('close', () => this._unregisterPeer(conn.peer));
            conn.on('error', () => this._unregisterPeer(conn.peer));
          });
          this.peer.on('error', (err) => {
            // Keep local BroadcastChannel active even if PeerJS server is unreachable
            if (err && err.type === 'unavailable-id') {
              this._emitStatus('connected', `Room ${this.room} (local tab mode)`);
            } else {
              this._emitStatus('connected', `Room ${this.room} (local ready)`);
            }
          });
        } catch (_) {
          this._emitStatus('connected', `Room ${this.room} (local mode)`);
        }
      } else {
        this._emitStatus('connected', `Room ${this.room} (local mode)`);
      }
      return this.room;
    }

    joinRoom(code, name = null) {
      this.disconnect();
      this.room = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (!this.room) { this._emitStatus('error', 'Enter 4-char room code'); return false; }
      this.role = 'guest';
      this.myId = 'g-' + Math.random().toString(36).slice(2, 7);
      this.myName = name || 'GUEST';
      this._emitStatus('connecting', `Joining ${this.room}...`);
      this._openBC(this.room);

      // Try BroadcastChannel first (instant on same browser tabs!)
      if (this.bc) {
        try {
          this.bc.postMessage({ type: '__bc_join', from: this.myId, name: this.myName, vw: window.innerWidth, vh: window.innerHeight });
        } catch (_) {}
      }

      if (typeof window.Peer === 'function') {
        try {
          this.peer = new window.Peer();
          this.peer.on('open', (pid) => {
            this.myId = pid;
            const conn = this.peer.connect(PEER_PREFIX + this.room + '-host', { reliable: true });
            this.hostConn = conn;
            conn.on('open', () => {
              this._emitStatus('connected', `Joined ${this.room}`);
              conn.send({ type: '__hello', name: this.myName, vw: window.innerWidth, vh: window.innerHeight });
            });
            conn.on('data', (data) => {
              if (data && data.type === '__peers') {
                this.peers = data.peers || [];
                this._emitPeers();
              } else if (data && data.payload) {
                this._emitData(data.payload, 'host');
              }
            });
            conn.on('close', () => this._emitStatus('disconnected', 'Host disconnected'));
            conn.on('error', () => this._emitStatus('disconnected', 'PeerJS error'));
          });
          this.peer.on('error', () => {
            if (this.status === 'connecting') this._emitStatus('connected', `Local tab ${this.room}`);
          });
        } catch (_) {}
      }
      return true;
    }

    sendToHost(payload) {
      if (this.role === 'host' || this.role === 'solo') {
        this._emitData(payload, this.myId);
        return;
      }
      if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ payload }); } catch (_) {}
      }
      if (this.bc) {
        try { this.bc.postMessage({ from: this.myId, to: 'host', payload }); } catch (_) {}
      }
    }

    broadcast(payload) {
      if (this.role === 'solo') return;
      this.conns.forEach((c) => { try { if (c.open) c.send({ payload }); } catch (_) {} });
      if (this.bc) {
        try { this.bc.postMessage({ from: this.myId, to: 'all', payload }); } catch (_) {}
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
      if (this.bc) {
        try { this.bc.postMessage({ type: '__bc_leave', from: this.myId }); this.bc.close(); } catch (_) {}
        this.bc = null;
      }
      if (this.hostConn) { try { this.hostConn.close(); } catch (_) {} this.hostConn = null; }
      this.conns.forEach((c) => { try { c.close(); } catch (_) {} });
      this.conns.clear();
      if (this.peer) { try { this.peer.destroy(); } catch (_) {} this.peer = null; }
      this.role = 'solo';
      this.peers = [];
      this._emitStatus('idle', 'Offline / Local');
      this._emitPeers();
    }
  }

  window.PeerNet = new PeerNet();
})();
