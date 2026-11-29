// APEX DROP — Cloudflare Workers + Durable Objects Global Multiplayer Server
// Auto-scales multiple 32-player Mass Drop lobbies for viral traffic + private friend rooms!

const MAX_HUMANS_PER_ROOM = 32;
const BROADCAST_MS = 66; // ~15 Hz batched room snapshots (lightweight on mobile 4G/5G)
const STALE_ROOM_MS = 120_000;

const PALETTE = [
  '#38f57b', '#ff2e93', '#00d4ff', '#ffc400', '#ff6b2b', '#b967ff',
  '#10e88a', '#ff4d6d', '#38bdf8', '#facc15', '#fb923c', '#e879f9',
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function sanitizeRoomId(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 18);
}

// ============================================================================
// Worker Entrypoint — routes /api/matchmake, /api/status, /ws/room/:roomId
// ============================================================================
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Public Matchmaker: finds an open lobby (<32 humans) or auto-spawns a new overflow lobby!
    if (path === '/api/matchmake') {
      const mmId = env.MATCHMAKER.idFromName('global-matchmaker');
      const mmStub = env.MATCHMAKER.get(mmId);
      return mmStub.fetch(new Request('https://internal/matchmake', { method: 'POST' }));
    }

    // 2. Global live player & lobby count for Title Screen badge
    if (path === '/api/status') {
      const mmId = env.MATCHMAKER.idFromName('global-matchmaker');
      const mmStub = env.MATCHMAKER.get(mmId);
      return mmStub.fetch(new Request('https://internal/status'));
    }

    // 3. WebSocket Room Connection: /ws/room/:roomId
    if (path.startsWith('/ws/room/')) {
      const rawId = decodeURIComponent(path.slice('/ws/room/'.length));
      const roomId = sanitizeRoomId(rawId) || 'PUB-1';
      // Clients on different course versions build different mountains from the same seed, so
      // each course version gets its own room instance (legacy clients send no cv)
      const cv = Math.max(1, Math.min(999, parseInt(url.searchParams.get('cv') || '1', 10) || 1));
      const roomObjId = env.RACE_ROOM.idFromName(cv > 1 ? `${roomId}~cv${cv}` : roomId);
      const roomStub = env.RACE_ROOM.get(roomObjId);

      // Forward upgrade request with roomId header
      const fwd = new Request(request, {
        headers: new Headers([
          ...request.headers.entries(),
          ['X-Apex-Room-Id', roomId],
        ]),
      });
      return roomStub.fetch(fwd);
    }

    return jsonResp({
      service: 'apex-drop-mp',
      status: 'ok',
      endpoints: ['/api/matchmake', '/api/status', '/ws/room/:roomId'],
    });
  },
};

// ============================================================================
// MatchmakerDO — Coordinates Multiple Auto-Scaling Public Lobbies
// ============================================================================
export class MatchmakerDO {
  constructor(state) {
    this.state = state;
    /** @type {Map<string, { id: string, count: number, updatedAt: number }>} */
    this.rooms = new Map();
    this.nextLobbyNum = 1;
  }

  _prune() {
    const now = Date.now();
    for (const [id, info] of this.rooms.entries()) {
      if (now - info.updatedAt > STALE_ROOM_MS || info.count <= 0) {
        this.rooms.delete(id);
      }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    this._prune();

    // Room heartbeat reporting its live human count
    if (url.pathname === '/report' && request.method === 'POST') {
      const body = await request.json();
      const id = sanitizeRoomId(body.roomId);
      const count = Math.max(0, Math.floor(Number(body.count) || 0));
      if (id && id.startsWith('PUB-')) {
        if (count === 0) {
          this.rooms.delete(id);
        } else {
          this.rooms.set(id, { id, count, updatedAt: Date.now() });
        }
      }
      return jsonResp({ ok: true });
    }

    // Assign player to the fullest non-full public lobby, or spawn a fresh overflow lobby!
    if (url.pathname === '/matchmake') {
      let bestRoom = null;
      for (const info of this.rooms.values()) {
        if (info.count < MAX_HUMANS_PER_ROOM) {
          if (!bestRoom || info.count > bestRoom.count) {
            bestRoom = info;
          }
        }
      }

      if (!bestRoom) {
        const newId = `PUB-${this.nextLobbyNum++}`;
        bestRoom = { id: newId, count: 0, updatedAt: Date.now() };
        this.rooms.set(newId, bestRoom);
      }

      // Reserve slot optimistically so burst clicks from Twitter don't overfill one room
      bestRoom.count = Math.min(MAX_HUMANS_PER_ROOM, bestRoom.count + 1);
      bestRoom.updatedAt = Date.now();

      return jsonResp({
        roomId: bestRoom.id,
        humans: bestRoom.count,
        maxHumans: MAX_HUMANS_PER_ROOM,
      });
    }

    // Global online status
    if (url.pathname === '/status') {
      let totalPlayers = 0;
      const lobbies = [];
      for (const info of this.rooms.values()) {
        totalPlayers += info.count;
        lobbies.push({ id: info.id, count: info.count, max: MAX_HUMANS_PER_ROOM });
      }
      return jsonResp({ online: totalPlayers, lobbies });
    }

    return jsonResp({ error: 'not found' }, 404);
  }
}

// ============================================================================
// RaceRoomDO — Authoritative 32-Player Mass Drop Room (15Hz Batched Sync)
// ============================================================================
export class RaceRoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.roomId = 'PUB-1';
    this.seed = Math.floor(1000 + Math.random() * 60000);
    this.nextPlayerSeq = 1;
    /** @type {Map<string, { ws: WebSocket, id: string, name: string, color: string, s: number, u: number, h: number, vu: number, speed: number, vehicle: string, boosting: boolean, downedT: number, lastSeen: number }>} */
    this.players = new Map();
    this.broadcastTimer = null;
  }

  _startBroadcastLoop() {
    if (this.broadcastTimer !== null) return;
    this.broadcastTimer = setInterval(() => {
      if (this.players.size === 0) {
        clearInterval(this.broadcastTimer);
        this.broadcastTimer = null;
        return;
      }

      const now = Date.now();
      const snapshot = [];
      for (const [pid, p] of this.players.entries()) {
        if (now - p.lastSeen > 15_000) {
          try {
            p.ws.close(1000, 'timeout');
          } catch (_) {}
          this.players.delete(pid);
          continue;
        }
        snapshot.push([
          p.id,
          p.name,
          p.color,
          Math.round(p.s * 10) / 10,
          Math.round(p.u * 100) / 100,
          Math.round(p.h * 100) / 100,
          Math.round(p.vu * 10) / 10,
          Math.round(p.speed * 10) / 10,
          p.vehicle,
          p.boosting ? 1 : 0,
          Math.round(p.downedT * 10) / 10,
        ]);
      }

      const payload = JSON.stringify({
        t: 'snap',
        roomId: this.roomId,
        humans: snapshot.length,
        p: snapshot,
      });

      for (const p of this.players.values()) {
        try {
          p.ws.send(payload);
        } catch (_) {}
      }
    }, BROADCAST_MS);
  }

  async _reportToMatchmaker() {
    if (!this.roomId.startsWith('PUB-')) return;
    try {
      const mmId = this.env.MATCHMAKER.idFromName('global-matchmaker');
      const mmStub = this.env.MATCHMAKER.get(mmId);
      await mmStub.fetch(
        new Request('https://internal/report', {
          method: 'POST',
          body: JSON.stringify({ roomId: this.roomId, count: this.players.size }),
        })
      );
    } catch (_) {}
  }

  async fetch(request) {
    const upgradeHeader = request.headers.get('Upgrade');
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      return jsonResp({ roomId: this.roomId, humans: this.players.size, seed: this.seed });
    }

    const headerRoom = request.headers.get('X-Apex-Room-Id');
    if (headerRoom) this.roomId = headerRoom;

    if (this.players.size >= MAX_HUMANS_PER_ROOM) {
      return jsonResp({ error: 'Room full', maxHumans: MAX_HUMANS_PER_ROOM }, 429);
    }

    // Rotate mountain seed whenever an empty room wakes up fresh!
    if (this.players.size === 0) {
      this.seed = Math.floor(1000 + Math.random() * 60000);
    }

    const url = new URL(request.url);
    const rawName = (url.searchParams.get('name') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 15).toUpperCase();
    const seq = this.nextPlayerSeq++;
    const playerId = `P${seq}`;
    const name = rawName || `RIDER-${String(seq).padStart(2, '0')}`;
    const color = PALETTE[seq % PALETTE.length];

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const player = {
      ws: server,
      id: playerId,
      name,
      color,
      s: 0,
      u: 0,
      h: 0,
      vu: 0,
      speed: 32,
      vehicle: 'board',
      boosting: false,
      downedT: 0,
      lastSeen: Date.now(),
    };
    this.players.set(playerId, player);
    this._startBroadcastLoop();
    this._reportToMatchmaker();

    // Send welcome packet with shared mountain seed & assigned ID
    server.send(
      JSON.stringify({
        t: 'welcome',
        id: playerId,
        name,
        color,
        roomId: this.roomId,
        seed: this.seed,
        cv: Math.max(1, parseInt(url.searchParams.get('cv') || '1', 10) || 1),
        humans: this.players.size,
        maxHumans: MAX_HUMANS_PER_ROOM,
      })
    );

    server.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.t === 'state') {
          player.s = Number(msg.s) || 0;
          player.u = Number(msg.u) || 0;
          player.h = Number(msg.h) || 0;
          player.vu = Number(msg.vu) || 0;
          player.speed = Number(msg.speed) || 0;
          player.vehicle =
            msg.vehicle === 'ski' || msg.vehicle === 'bike' || msg.vehicle === 'wing'
              ? msg.vehicle
              : 'board';
          player.boosting = Boolean(msg.boosting);
          player.downedT = Math.max(0, Number(msg.downedT) || 0);
          player.lastSeen = Date.now();
        }
      } catch (_) {
        /* ignore malformed packets */
      }
    });

    const onDisconnect = () => {
      this.players.delete(playerId);
      this._reportToMatchmaker();
    };
    server.addEventListener('close', onDisconnect);
    server.addEventListener('error', onDisconnect);

    return new Response(null, { status: 101, webSocket: client });
  }
}
