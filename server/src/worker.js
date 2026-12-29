// Wet Line room server: one small object per room, on Cloudflare Durable Objects.
// It passes each player's state on to the others and remembers it for newcomers. Nothing is written to storage: an empty room is gone.
// While a room is quiet (waiting in the lobby) it sleeps with the connections open, which costs nothing.
import { DurableObject } from 'cloudflare:workers';

const MAX = 8, KEYS = new Set(['v', 'nick', 'pick', 'seq', 'st', 'cfg', 'race', 'go', 'rdy', 's']);
const SIZE = 4096, KEPT = 9000, RATE = 30, QUIET = 45000;                      // characters a message, characters kept a player, messages a second, ms without a ping
const okOrigin = o => { try { const h = new URL(o).hostname; return h === 'a8dulaz1z.github.io' || h === 'localhost' || h === 'crazygames.com' || h.endsWith('.crazygames.com'); } catch { return false; } };

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = /^\/room\/([a-z]{2,8})\/([a-z0-9]{5})$/.exec(u.pathname);
    if (u.pathname === '/') return new Response('Wet Line rooms');
    if (!m) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!okOrigin(req.headers.get('Origin'))) return new Response('Not allowed', { status: 403 });
    if (!/^[0-9a-f]{16}$/.test(u.searchParams.get('id') || '') || !/^[0-9a-f]{32}$/.test(u.searchParams.get('key') || '')) return new Response('Bad request', { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1] + '/' + m[2])).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.live = new Map();                                                     // ws -> { id, key, state, left, at }
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && !a.out) this.live.set(ws, { ...a, left: RATE, at: Date.now() }); }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));   // answered without waking the room
  }
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id'), key = q.get('key'), [client, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws);
    const refuse = (code, why) => { ws.serializeAttachment({ out: true }); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    this.sweep();
    for (const [o, p] of this.live) if (p.id === id) { if (p.key !== key) return refuse(4003, 'taken'); this.drop(o, 4002, 'replaced', false); }     // the same player coming back
    if (this.live.size >= MAX) return refuse(4001, 'full');
    const p = { id, key, state: {}, left: RATE, at: Date.now(), since: Date.now() };
    this.live.set(ws, p); this.keep(ws, p);
    this.say(ws, { all: Object.fromEntries([...this.live.values()].filter(o => o !== p).map(o => [o.id, o.state])) });
    this.tell(ws, { i: id, p: {} });
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, text) {
    const p = this.live.get(ws); if (!p) return;
    const now = Date.now(); p.left = Math.min(RATE * 2, p.left + (now - p.at) / 1000 * RATE); p.at = now;
    if (--p.left < 0 || typeof text !== 'string' || text.length > SIZE) { this.drop(ws, 4008, 'too much'); return; }
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const patch = {}; let lasting = false;
    for (const k of Object.keys(m)) if (KEYS.has(k)) { patch[k] = m[k]; if (k !== 's') lasting = true; }
    const state = { ...p.state, ...patch };
    if (lasting && JSON.stringify(state).length > KEPT) { this.drop(ws, 4008, 'too much'); return; }
    p.state = state; if (lasting) this.keep(ws, p);
    this.tell(ws, { i: p.id, p: patch });
    if (now - (this.swept || 0) > 5000) this.sweep();
  }
  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }
  keep(ws, p) { const { s, ...state } = p.state; ws.serializeAttachment({ id: p.id, key: p.key, since: p.since, state }); }   // survives the room's sleep; positions need not
  say(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch {} }
  tell(from, m) { const t = JSON.stringify(m); for (const ws of this.live.keys()) if (ws !== from) this.say(ws, t); }
  drop(ws, code = 1000, why = '', aloud = true) {
    const p = this.live.get(ws); this.live.delete(ws);
    try { ws.serializeAttachment({ out: true }); } catch {} try { ws.close(code, why); } catch {}
    if (p && aloud) this.tell(null, { x: p.id });
  }
  sweep() {                                                                    // connections that died without a word, such as a sleeping phone
    const now = this.swept = Date.now();
    for (const [ws, p] of this.live) if (now - Math.max(p.at, p.since, +(this.ctx.getWebSocketAutoResponseTimestamp(ws) || 0)) > QUIET) this.drop(ws, 4004, 'quiet');
  }
}
