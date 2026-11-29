// APEX DROP — Cross-Play Multiplayer Client (Cloudflare Workers + Durable Objects)
// Connects to auto-scaling 32-player public lobbies or private ?room=CODE links,
// with 15Hz state sync, 60fps smooth interpolation, and automatic bot backfill to 32 riders!

import { DEFAULT_OUTFIT, decodeOutfit, encodeOutfit, normalizeOutfit } from '../meta/customization.js';

const SEND_INTERVAL = 1 / 15; // 15Hz upstream telemetry (~24 bytes/frame)
export const DEFAULT_MP_URL = 'https://apex-drop-mp.onrender.com';

function normalizeServerBase(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/\/+$/, '');
}

export function getConfiguredServerUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const qs = params.get('server');
    if (qs) return normalizeServerBase(qs);
  } catch (_) {}
  try {
    const envUrl = import.meta && import.meta.env && import.meta.env.VITE_MP_URL;
    if (envUrl) return normalizeServerBase(envUrl);
  } catch (_) {}
  return DEFAULT_MP_URL;
}

export function getUrlRoomCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 18);
    return code || '';
  } catch (_) {
    return '';
  }
}

export const MAX_PLAYER_NAME_LEN = 15; // Standard Riders Republic / Ubisoft Connect gamertag limit

export function sanitizePlayerName(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, MAX_PLAYER_NAME_LEN);
}

export class MultiplayerClient {
  constructor(opts = {}) {
    this.serverUrl = normalizeServerBase(opts.serverUrl ?? getConfiguredServerUrl());
    this.playerName = sanitizePlayerName(opts.playerName || '');
    this.outfit = normalizeOutfit(opts.outfit || DEFAULT_OUTFIT);
    this.encodedOutfit = encodeOutfit(this.outfit);
    this.status = 'offline'; // 'offline' | 'connecting' | 'connected' | 'unconfigured' | 'error'
    this.roomId = '';
    this.playerId = '';
    this.seed = null;
    this.humanCount = 1;
    this.maxHumans = 32;
    this.ws = null;
    this._sendAccum = 0;

    /** @type {Map<string, object>} remoteId -> interpolated rider record */
    this.remotePlayers = new Map();

    // Optional callbacks
    this.onWelcome = opts.onWelcome || null;
    this.onStatusChange = opts.onStatusChange || null;
  }

  setPlayerName(name) {
    this.playerName = sanitizePlayerName(name);
    return this.playerName;
  }

  setOutfit(outfit) {
    this.outfit = normalizeOutfit(outfit);
    this.encodedOutfit = encodeOutfit(this.outfit);
    if (this.ws && this.ws.readyState === 1) {
      try {
        this.ws.send(JSON.stringify({ t: 'outfit', outfit: this.encodedOutfit }));
      } catch (_) {}
    }
    return this.encodedOutfit;
  }

  _setStatus(st) {
    this.status = st;
    if (this.onStatusChange) {
      this.onStatusChange({
        status: this.status,
        roomId: this.roomId,
        humans: this.humanCount,
        maxHumans: this.maxHumans,
      });
    }
  }

  isConfigured() {
    return Boolean(this.serverUrl);
  }

  getShareUrl() {
    try {
      const url = new URL(window.location.href);
      if (this.roomId) url.searchParams.set('room', this.roomId);
      if (this.serverUrl && !import.meta?.env?.VITE_MP_URL && this.serverUrl !== DEFAULT_MP_URL) {
        url.searchParams.set('server', this.serverUrl);
      }
      return url.toString();
    } catch (_) {
      return '';
    }
  }

  async connect(requestedRoom = '') {
    this.disconnect();
    const cleanRoom = String(requestedRoom || '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 18);

    if (!this.serverUrl) {
      this.roomId = cleanRoom || 'LOCAL';
      this.humanCount = 1;
      this._setStatus('unconfigured');
      return { ok: false, reason: 'unconfigured', roomId: this.roomId };
    }

    this._setStatus('connecting');
    try {
      let targetRoom = cleanRoom;
      if (!targetRoom) {
        // Ask global Matchmaker for an open public lobby (auto-overflows into PUB-2, PUB-3, ...)
        const res = await fetch(`${this.serverUrl}/api/matchmake`, { method: 'POST' });
        if (!res.ok) throw new Error(`Matchmake HTTP ${res.status}`);
        const data = await res.json();
        targetRoom = data.roomId || 'PUB-1';
      }

      const wsBase = this.serverUrl.replace(/^http/i, 'ws');
      const queryParams = [];
      if (this.playerName) queryParams.push(`name=${encodeURIComponent(this.playerName)}`);
      if (this.encodedOutfit) queryParams.push(`outfit=${encodeURIComponent(this.encodedOutfit)}`);
      const queryStr = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
      const wsUrl = `${wsBase}/ws/room/${encodeURIComponent(targetRoom)}${queryStr}`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      this.roomId = targetRoom;

      return await new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (!settled) {
            settled = true;
            resolve(val);
          }
        };

        const timeout = setTimeout(() => {
          if (!settled) {
            this._setStatus('error');
            finish({ ok: false, reason: 'timeout', roomId: targetRoom });
          }
        }, 35000);

        ws.addEventListener('message', (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.t === 'welcome') {
              clearTimeout(timeout);
              this.playerId = msg.id;
              this.roomId = msg.roomId || targetRoom;
              this.seed = Number(msg.seed) || 1337;
              this.humanCount = Number(msg.humans) || 1;
              this.maxHumans = Number(msg.maxHumans) || 32;
              this._startPing();
              this._setStatus('connected');
              if (this.onWelcome) this.onWelcome(msg);
              finish({ ok: true, roomId: this.roomId, seed: this.seed, humans: this.humanCount });
            } else if (msg.t === 'snap' && Array.isArray(msg.p)) {
              this.applySnapshot(msg.p, msg.humans);
            }
          } catch (_) {}
        });

        ws.addEventListener('close', () => {
          clearTimeout(timeout);
          if (this.ws === ws) {
            this._stopPing();
            this.ws = null;
            this.remotePlayers.clear();
            this._setStatus('offline');
          }
          finish({ ok: false, reason: 'closed' });
        });

        ws.addEventListener('error', () => {
          clearTimeout(timeout);
          this._setStatus('error');
          finish({ ok: false, reason: 'error' });
        });
      });
    } catch (err) {
      this._setStatus('error');
      return { ok: false, reason: String(err && err.message ? err.message : err) };
    }
  }

  _startPing() {
    this._stopPing();
    this._pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        try {
          this.ws.send('{"t":"ping"}');
        } catch (_) {}
      }
    }, 5000);
  }

  _stopPing() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  disconnect() {
    this._stopPing();
    if (this.ws) {
      try {
        this.ws.close(1000, 'leave');
      } catch (_) {}
      this.ws = null;
    }
    this.remotePlayers.clear();
    this.humanCount = 1;
    this.playerId = '';
    if (this.status !== 'offline') {
      this._setStatus('offline');
    }
  }

  /** Apply a server room snapshot array: [id, name, color, s, u, h, vu, speed, vehicle, boosting, downedT, outfitCode?] */
  applySnapshot(entries, totalHumans) {
    const seen = new Set();
    for (let i = 0; i < entries.length; i++) {
      const row = entries[i];
      const id = row[0];
      if (!id || id === this.playerId) continue;
      seen.add(id);

      const rawOutfitCode = typeof row[11] === 'string' && row[11].trim() ? row[11].trim() : '';
      let rp = this.remotePlayers.get(id);
      if (!rp) {
        rp = {
          id,
          isHuman: true,
          name: row[1] || id,
          color: row[2] || '#00e5ff',
          s: Number(row[3]) || 0,
          u: Number(row[4]) || 0,
          h: Number(row[5]) || 0,
          vu: Number(row[6]) || 0,
          speed: Number(row[7]) || 32,
          vehicle: row[8] || 'board',
          boosting: Boolean(row[9]),
          downedT: Number(row[10]) || 0,
          outfitCode: rawOutfitCode,
          outfit: rawOutfitCode ? decodeOutfit(rawOutfitCode) : null,
          targetS: Number(row[3]) || 0,
          targetU: Number(row[4]) || 0,
          targetH: Number(row[5]) || 0,
          targetSpeed: Number(row[7]) || 32,
          overtaken: false,
          tier: 1,
        };
        this.remotePlayers.set(id, rp);
      } else {
        rp.name = row[1] || rp.name;
        rp.color = row[2] || rp.color;
        rp.targetS = Number(row[3]) || 0;
        rp.targetU = Number(row[4]) || 0;
        rp.targetH = Number(row[5]) || 0;
        rp.vu = Number(row[6]) || 0;
        rp.targetSpeed = Number(row[7]) || 32;
        rp.vehicle = row[8] || rp.vehicle;
        rp.boosting = Boolean(row[9]);
        rp.downedT = Number(row[10]) || 0;
        if (rawOutfitCode && rawOutfitCode !== rp.outfitCode) {
          rp.outfitCode = rawOutfitCode;
          rp.outfit = decodeOutfit(rawOutfitCode);
        }
      }
    }

    for (const id of this.remotePlayers.keys()) {
      if (!seen.has(id)) this.remotePlayers.delete(id);
    }

    const nextCount = typeof totalHumans === 'number' ? totalHumans : this.remotePlayers.size + 1;
    if (nextCount !== this.humanCount) {
      this.humanCount = nextCount;
      this._setStatus(this.status);
    }
  }

  /** Send local rider telemetry at 15Hz and interpolate remote humans into game.rivals (with bot backfill!) */
  syncIntoGame(game, dt) {
    if (!game) return;
    const stepDt = Math.min(dt || 0.016, 0.05);

    // 1. Upstream local player state at 15Hz when connected
    if (this.ws && this.ws.readyState === 1) {
      this._sendAccum += stepDt;
      if (this._sendAccum >= SEND_INTERVAL) {
        this._sendAccum = 0;
        try {
          this.ws.send(
            JSON.stringify({
              t: 'state',
              s: Math.round(game.s * 10) / 10,
              u: Math.round(game.u * 100) / 100,
              h: Math.round(game.h * 100) / 100,
              vu: Math.round(game.vu * 10) / 10,
              speed: Math.round(game.speed * 10) / 10,
              vehicle: game.vehicle,
              boosting: game.boosting || game.apexActiveT > 0,
              downedT: game.mode === 'wipeout' ? game.wipeoutT : 0,
              outfit: this.encodedOutfit,
            })
          );
        } catch (_) {}
      }
    }

    if (this.remotePlayers.size === 0) return;

    // 2. Smoothly dead-reckon & interpolate remote humans at 60fps
    const lerpK = Math.min(1, stepDt * 12);
    for (const rp of this.remotePlayers.values()) {
      // Dead-reckon forward by speed, then smoothly pull toward authoritative snapshot target
      rp.s += rp.targetSpeed * stepDt;
      const ds = rp.targetS - rp.s;
      if (Math.abs(ds) > 40) {
        rp.s = rp.targetS; // snap on respawn / teleport
      } else {
        rp.s += ds * lerpK;
      }
      rp.u += (rp.targetU - rp.u) * lerpK;
      rp.h += (rp.targetH - rp.h) * lerpK;
      rp.speed += (rp.targetSpeed - rp.speed) * lerpK;
    }

    // 3. Merge live humans + bot backfill into game.rivals so pack stays at exact target size (e.g. 32!)
    const targetBotsTotal = Math.max(0, (game.totalRiders || 32) - 1);
    const humansArr = Array.from(this.remotePlayers.values());
    const botsOnly = game.rivals.filter((r) => !r.isHuman);
    const keepBotsCount = Math.max(0, targetBotsTotal - humansArr.length);
    const merged = [...humansArr, ...botsOnly.slice(0, keepBotsCount)];
    game.rivals = merged;
  }
}
