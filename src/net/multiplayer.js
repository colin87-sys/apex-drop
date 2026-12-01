// APEX DROP — Cross-Play Multiplayer Client (Cloudflare Workers + Durable Objects)
// Connects to auto-scaling 32-player public lobbies or private ?room=CODE links,
// with 15Hz state sync, 60fps smooth interpolation, and automatic bot backfill to 32 riders!

import { DEFAULT_OUTFIT, decodeOutfit, encodeOutfit, normalizeOutfit } from '../meta/customization.js';
import { COURSE_VERSION } from '../sim/grammar.js';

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
    this._lastEmoteMs = 0;

    // Competitive Social Features: Trick King, Zone Kings, Emotes, Live Nemesis
    this.trickKingId = '';
    this.topScores = []; // [{ id, name, score, isSelf }]
    this.zoneKings = {};
    this.nemesisId = '';
    this.nemesisName = '';
    this._prevPlayerS = 0;

    /** @type {Map<string, object>} remoteId -> interpolated rider record */
    this.remotePlayers = new Map();

    // Optional callbacks
    this.onWelcome = opts.onWelcome || null;
    this.onStatusChange = opts.onStatusChange || null;
    this.onZoneKing = opts.onZoneKing || null;
    this.onEmote = opts.onEmote || null;
    this.onNemesis = opts.onNemesis || null;
    this.onRevenge = opts.onRevenge || null;
    this.onShoved = opts.onShoved || null;
  }

  sendShove(targetId, dir = 1) {
    if (!targetId || !this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify({ t: 'shove', targetId: String(targetId), dir: dir >= 0 ? 1 : -1 }));
      return true;
    } catch (_) {
      return false;
    }
  }

  sendApexWave(s, u) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify({ t: 'apexWave', s: Math.round(s * 10) / 10, u: Math.round(u * 10) / 10 }));
      return true;
    } catch (_) {
      return false;
    }
  }

  sendEmote(icon) {
    const clean = String(icon || '').slice(0, 4);
    const now = Date.now();
    if (!clean || now - this._lastEmoteMs < 1400) return false;
    this._lastEmoteMs = now;
    if (this.ws && this.ws.readyState === 1) {
      try {
        this.ws.send(JSON.stringify({ t: 'emote', icon: clean }));
      } catch (_) {}
    }
    return true;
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
      // Course version: servers only put clients that build the same course from a seed together
      queryParams.push(`cv=${COURSE_VERSION}`);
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
              if (msg.cv !== undefined && Number(msg.cv) !== COURSE_VERSION) {
                console.warn(`[apex] room course version ${msg.cv} differs from this client (${COURSE_VERSION})`);
              }
              this.humanCount = Number(msg.humans) || 1;
              this.maxHumans = Number(msg.maxHumans) || 32;
              if (msg.zoneKings) this.zoneKings = msg.zoneKings;
              this._startPing();
              this._setStatus('connected');
              if (this.onWelcome) this.onWelcome(msg);
              finish({ ok: true, roomId: this.roomId, seed: this.seed, humans: this.humanCount });
            } else if (msg.t === 'snap' && Array.isArray(msg.p)) {
              this.applySnapshot(msg.p, msg.humans, msg);
            } else if (msg.t === 'zoneKing') {
              if (msg.zoneId) {
                this.zoneKings[msg.zoneId] = { id: msg.id, name: msg.name, score: msg.score };
              }
              if (this.onZoneKing) this.onZoneKing(msg);
            } else if (msg.t === 'emote') {
              if (this.onEmote) this.onEmote(msg);
            } else if (msg.t === 'shoved') {
              if (this.onShoved) this.onShoved(msg);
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
    this.topScores = [];
    this.trickKingId = '';
    this.nemesisId = '';
    this.nemesisName = '';
    this.humanCount = 1;
    this.playerId = '';
    if (this.status !== 'offline') {
      this._setStatus('offline');
    }
  }

  /** Apply a server room snapshot array: [id, name, color, s, u, h, vu, speed, vehicle, boosting, downedT, score, emote, outfitCode?] */
  applySnapshot(entries, totalHumans, meta = null) {
    if (meta) {
      if (typeof meta.trickKingId === 'string') this.trickKingId = meta.trickKingId;
      if (meta.zoneKings) this.zoneKings = meta.zoneKings;
      if (Array.isArray(meta.topScores)) {
        this.topScores = meta.topScores.map((row) => ({
          id: row[0],
          name: row[1] || row[0],
          score: Number(row[2]) || 0,
          isSelf: row[0] === this.playerId,
        }));
      }
    }

    const seen = new Set();
    for (let i = 0; i < entries.length; i++) {
      const row = entries[i];
      const id = row[0];
      if (!id || id === this.playerId) continue;
      seen.add(id);

      const isLegacyOutfitRow11 = row.length === 12 && typeof row[11] === 'string' && row[11].includes('.');
      const scoreVal = isLegacyOutfitRow11 ? 0 : Number(row[11]) || 0;
      const emoteVal = typeof row[12] === 'string' ? row[12] : '';
      const rawOutfitCandidate = typeof row[13] === 'string' ? row[13] : isLegacyOutfitRow11 ? row[11] : '';
      const rawOutfitCode = rawOutfitCandidate.trim();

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
          score: scoreVal,
          emote: emoteVal,
          isTrickKing: id === this.trickKingId,
          isNemesis: id === this.nemesisId,
          wasBehindPlayer: false,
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
        rp.score = scoreVal;
        rp.emote = emoteVal;
        rp.isTrickKing = id === this.trickKingId;
        rp.isNemesis = id === this.nemesisId;
      }
    }

    for (const id of this.remotePlayers.keys()) {
      if (!seen.has(id)) {
        this.remotePlayers.delete(id);
        if (id === this.nemesisId) {
          this.nemesisId = '';
          this.nemesisName = '';
        }
      }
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
        const zoneInfo = game.getZoneInfo ? game.getZoneInfo() : null;
        const liveScore = Math.round((game.score || 0) + (game.comboPts || 0) * (game.comboMult || 1));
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
              score: liveScore,
              zoneId: zoneInfo && zoneInfo.zone ? zoneInfo.zone.id : '',
              zoneScore: Math.round(game.currentZoneScore || 0),
            })
          );
        } catch (_) {}
      }
    }

    if (this.remotePlayers.size === 0) {
      this._prevPlayerS = game.s;
      return;
    }

    // 2. Smoothly dead-reckon & interpolate remote humans at 60fps + track Nemesis Rivalry!
    const lerpK = Math.min(1, stepDt * 12);
    for (const rp of this.remotePlayers.values()) {
      const prevRpS = rp.s;
      rp.s += rp.targetSpeed * stepDt;
      const ds = rp.targetS - rp.s;
      if (Math.abs(ds) > 40) {
        rp.s = rp.targetS;
      } else {
        rp.s += ds * lerpK;
      }
      rp.u += (rp.targetU - rp.u) * lerpK;
      rp.h += (rp.targetH - rp.h) * lerpK;
      rp.speed += (rp.targetSpeed - rp.speed) * lerpK;

      // Live Nemesis detection: if a real human overtakes you while you're riding (>30m in), tag them!
      if (game.s > 30) {
        if (prevRpS < this._prevPlayerS && rp.s >= game.s + 1.5 && rp.id !== this.nemesisId) {
          this.nemesisId = rp.id;
          this.nemesisName = rp.name;
          if (this.onNemesis) this.onNemesis({ id: rp.id, name: rp.name });
        } else if (
          rp.id === this.nemesisId &&
          this._prevPlayerS <= prevRpS &&
          game.s > rp.s + 1.5
        ) {
          const beatenName = rp.name;
          this.nemesisId = '';
          this.nemesisName = '';
          if (game.awardRevengeBonus) game.awardRevengeBonus(beatenName);
          if (this.onRevenge) this.onRevenge({ id: rp.id, name: beatenName });
        }
      }

      rp.isTrickKing = rp.id === this.trickKingId;
      rp.isNemesis = rp.id === this.nemesisId;
    }
    this._prevPlayerS = game.s;

    // 3. Merge live humans + bot backfill into game.rivals so pack stays at exact target size (e.g. 32!)
    const targetBotsTotal = Math.max(0, (game.totalRiders || 32) - 1);
    const humansArr = Array.from(this.remotePlayers.values());
    const botsOnly = game.rivals.filter((r) => !r.isHuman);
    const keepBotsCount = Math.max(0, targetBotsTotal - humansArr.length);
    const merged = [...humansArr, ...botsOnly.slice(0, keepBotsCount)];
    game.rivals = merged;
  }
}
