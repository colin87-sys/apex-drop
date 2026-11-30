// APEX DROP — Free-Tier Cloud Multiplayer Server (Node.js + ws for Render.com)
// Auto-scales multiple 32-player Mass Drop lobbies (PUB-1, PUB-2, ...) + private ?room=CODE rooms!

import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 8787;
const MAX_HUMANS_PER_ROOM = 32;
const BROADCAST_MS = 66; // ~15 Hz batched snapshots
const IDLE_TIMEOUT_MS = 18_000;

const PALETTE = [
  '#38f57b', '#ff2e93', '#00d4ff', '#ffc400', '#ff6b2b', '#b967ff',
  '#10e88a', '#ff4d6d', '#38bdf8', '#facc15', '#fb923c', '#e879f9',
];

function sanitizeRoomId(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 18);
}

const VALID_EMOTES = new Set(['🔥', '⚡', '👑', 'GG']);
const EXCLUSIVE_ZONES = new Set(['board_park', 'bike_downhill', 'wing_corridor', 'ski_slalom']);
const ZONE_MIN_CAPTURE = 1500;

/** @type {Map<string, { id: string, seed: number, nextSeq: number, players: Map<string, any>, zoneKings: Record<string, { id: string, name: string, score: number }> }>} */
const rooms = new Map();
let nextPublicNum = 1;

function getOrCreateRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      id: roomId,
      seed: Math.floor(1000 + Math.random() * 60000),
      nextSeq: 1,
      players: new Map(),
      zoneKings: {},
    };
    rooms.set(roomId, room);
  }
  return room;
}

function broadcastRoom(room, obj) {
  const payload = JSON.stringify(obj);
  for (const p of room.players.values()) {
    if (p.ws.readyState === 1) {
      try {
        p.ws.send(payload);
      } catch (_) {}
    }
  }
}

/** Room id as players see it (course-version rooms share their public name). */
function publicRoomId(id) {
  return id.replace(/~cv\d+$/, '');
}

function pickPublicRoom() {
  // 1. Prefer an active public room with players already in it that still has room (< 32)
  let best = null;
  for (const room of rooms.values()) {
    if (!room.id.startsWith('PUB-')) continue;
    if (room.players.size > 0 && room.players.size < MAX_HUMANS_PER_ROOM) {
      if (!best || room.players.size > best.players.size) {
        best = room;
      }
    }
  }
  if (best) return best;

  // 2. Otherwise pick the lowest-numbered available PUB-N (always PUB-1 first!)
  for (let n = 1; n <= 999; n++) {
    const id = `PUB-${n}`;
    const existing = rooms.get(id);
    if (!existing || existing.players.size < MAX_HUMANS_PER_ROOM) {
      return getOrCreateRoom(id);
    }
  }
  return getOrCreateRoom(`PUB-${nextPublicNum++}`);
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/health') {
    return sendJson(res, { ok: true });
  }

  if (url.pathname === '/api/matchmake') {
    const room = pickPublicRoom();
    return sendJson(res, {
      roomId: publicRoomId(room.id),
      humans: room.players.size,
      maxHumans: MAX_HUMANS_PER_ROOM,
    });
  }

  if (url.pathname === '/api/status') {
    let online = 0;
    const lobbies = [];
    for (const room of rooms.values()) {
      if (room.players.size === 0) continue;
      online += room.players.size;
      if (room.id.startsWith('PUB-')) {
        lobbies.push({ id: publicRoomId(room.id), count: room.players.size, max: MAX_HUMANS_PER_ROOM });
      }
    }
    return sendJson(res, { online, lobbies });
  }

  return sendJson(res, {
    service: 'apex-drop-mp-node',
    status: 'ok',
    endpoints: ['/api/matchmake', '/api/status', '/ws/room/:roomId'],
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (!url.pathname.startsWith('/ws/room/')) {
    socket.destroy();
    return;
  }

  const rawId = decodeURIComponent(url.pathname.slice('/ws/room/'.length));
  const roomId = sanitizeRoomId(rawId) || 'PUB-1';
  // One room instance per course version (legacy clients send no cv): mixed versions would
  // build different mountains from the same seed
  const cv = Math.max(1, Math.min(999, parseInt(url.searchParams.get('cv') || '1', 10) || 1));
  const room = getOrCreateRoom(cv > 1 ? `${roomId}~cv${cv}` : roomId);

  if (room.players.size >= MAX_HUMANS_PER_ROOM) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    const rawName = (url.searchParams.get('name') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 15).toUpperCase();
    const seq = room.nextSeq++;
    const playerId = `P${seq}`;
    const name = rawName || `RIDER-${String(seq).padStart(2, '0')}`;
    const color = PALETTE[seq % PALETTE.length];

    const player = {
      ws,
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
      score: 0,
      zoneId: '',
      zoneScore: 0,
      emote: '',
      emoteUntil: 0,
      shoveImmuneUntil: 0,
      lastApexWaveMs: 0,
      lastSeen: Date.now(),
    };
    room.players.set(playerId, player);

    ws.send(
      JSON.stringify({
        t: 'welcome',
        id: playerId,
        name,
        color,
        roomId: roomId,
        seed: room.seed,
        cv,
        humans: room.players.size,
        maxHumans: MAX_HUMANS_PER_ROOM,
        zoneKings: room.zoneKings,
      })
    );

    ws.on('message', (buf) => {
      try {
        const msg = JSON.parse(String(buf));
        if (msg.t === 'ping') {
          player.lastSeen = Date.now();
        } else if (msg.t === 'emote') {
          const icon = String(msg.icon || '').slice(0, 4);
          if (VALID_EMOTES.has(icon)) {
            player.emote = icon;
            player.emoteUntil = Date.now() + 2600;
            player.lastSeen = Date.now();
            broadcastRoom(room, { t: 'emote', id: playerId, name: player.name, icon });
          }
        } else if (msg.t === 'shove') {
          const targetId = String(msg.targetId || '').slice(0, 16);
          const dir = Number(msg.dir) >= 0 ? 1 : -1;
          const target = room.players.get(targetId);
          const now = Date.now();
          if (target && target.id !== playerId && target.ws.readyState === 1 && now >= target.shoveImmuneUntil) {
            target.shoveImmuneUntil = now + 4000;
            try {
              target.ws.send(
                JSON.stringify({
                  t: 'shoved',
                  fromId: playerId,
                  fromName: player.name,
                  dir,
                  kind: 'shove',
                })
              );
            } catch (_) {}
          }
        } else if (msg.t === 'apexWave') {
          const now = Date.now();
          if (now - player.lastApexWaveMs >= 6000) {
            player.lastApexWaveMs = now;
            const waveS = Number(msg.s) || player.s;
            const waveU = Number(msg.u) || player.u;
            for (const other of room.players.values()) {
              if (other.id === playerId || other.ws.readyState !== 1) continue;
              if (now < other.shoveImmuneUntil) continue;
              if (Math.abs(other.s - waveS) <= 18 && Math.abs(other.u - waveU) <= 11) {
                other.shoveImmuneUntil = now + 4000;
                const pushDir = other.u >= waveU ? 1 : -1;
                try {
                  other.ws.send(
                    JSON.stringify({
                      t: 'shoved',
                      fromId: playerId,
                      fromName: player.name,
                      dir: pushDir,
                      kind: 'apexWave',
                    })
                  );
                } catch (_) {}
              }
            }
          }
        } else if (msg.t === 'state') {
          player.s = Math.max(-50, Math.min(1_000_000, Number(msg.s) || 0));
          player.u = Math.max(-30, Math.min(30, Number(msg.u) || 0));
          player.h = Math.max(-20, Math.min(200, Number(msg.h) || 0));
          player.vu = Math.max(-60, Math.min(60, Number(msg.vu) || 0));
          player.speed = Math.max(0, Math.min(150, Number(msg.speed) || 0));
          player.vehicle =
            msg.vehicle === 'ski' || msg.vehicle === 'bike' || msg.vehicle === 'wing'
              ? msg.vehicle
              : 'board';
          player.boosting = Boolean(msg.boosting);
          player.downedT = Math.max(0, Math.min(10, Number(msg.downedT) || 0));
          player.score = Math.max(0, Math.min(99_999_999, Math.round(Number(msg.score) || 0)));
          player.zoneId = typeof msg.zoneId === 'string' ? msg.zoneId.slice(0, 24) : '';
          player.zoneScore = Math.max(0, Math.min(9_999_999, Math.round(Number(msg.zoneScore) || 0)));
          player.lastSeen = Date.now();

          // Check Zone King / District Capture!
          if (EXCLUSIVE_ZONES.has(player.zoneId) && player.zoneScore >= ZONE_MIN_CAPTURE) {
            const curKing = room.zoneKings[player.zoneId];
            if (!curKing || player.zoneScore > curKing.score + 250) {
              const isNewOwner = !curKing || curKing.id !== playerId;
              room.zoneKings[player.zoneId] = {
                id: playerId,
                name: player.name,
                score: player.zoneScore,
              };
              if (isNewOwner) {
                broadcastRoom(room, {
                  t: 'zoneKing',
                  zoneId: player.zoneId,
                  id: playerId,
                  name: player.name,
                  score: player.zoneScore,
                });
              }
            }
          }
        }
      } catch (_) {}
    });

    const cleanup = () => {
      room.players.delete(playerId);
      if (room.players.size === 0) {
        rooms.delete(room.id);
      }
    };
    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });
});

// 15 Hz batched room snapshot broadcast loop
setInterval(() => {
  const now = Date.now();
  for (const [roomId, room] of rooms.entries()) {
    if (room.players.size === 0) {
      rooms.delete(roomId);
      continue;
    }

    const snapshot = [];
    const scoreBoard = [];
    for (const [pid, p] of room.players.entries()) {
      if (now - p.lastSeen > IDLE_TIMEOUT_MS || p.ws.readyState !== 1) {
        try {
          p.ws.close(1000, 'timeout');
        } catch (_) {}
        room.players.delete(pid);
        continue;
      }
      const activeEmote = p.emoteUntil > now ? p.emote : '';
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
        p.score || 0,
        activeEmote,
      ]);
      scoreBoard.push([p.id, p.name, p.score || 0]);
    }

    if (snapshot.length === 0) {
      rooms.delete(roomId);
      continue;
    }

    scoreBoard.sort((a, b) => b[2] - a[2]);
    const topScores = scoreBoard.slice(0, 3);
    const trickKingId = topScores.length > 0 && topScores[0][2] >= 1000 ? topScores[0][0] : '';

    broadcastRoom(room, {
      t: 'snap',
      roomId: publicRoomId(room.id),
      humans: snapshot.length,
      trickKingId,
      topScores,
      zoneKings: room.zoneKings,
      p: snapshot,
    });
  }
}, BROADCAST_MS);

server.listen(PORT, () => {
  console.log(`[APEX DROP MP] Listening on port ${PORT}`);
});
