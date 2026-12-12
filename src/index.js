// Worker: POST /api/room opens a room, GET /ws/1234 joins it. Everything else is a static file from public/.
// Each room is one Durable Object. It owns the clock, the answers and the score; browsers only show and send.
import { DurableObject } from 'cloudflare:workers';
import { drawMatch, grade, points, UNITS } from './quiz.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const sameSite = (req, url) => { const o = req.headers.get('origin'); try { return !o || new URL(o).host === url.host; } catch { return false; } };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/practice' && req.method === 'POST') {
      if (!sameSite(req, url)) return json({ error: '來源不對' }, 403);
      let b = {}; try { b = JSON.parse((await req.text()).slice(0, 500)) || {}; } catch {}
      const cfg = cleanCfg({ mode: '1v1', units: b.units, count: b.count }, { mode: '1v1', units: [0, 1], count: 5 });
      const qs = drawMatch(cfg.units, cfg.count, []);
      return json({ qs: qs.map(q => ({ pub: q.pub, key: q.key, why: q.why, accept: q.accept || null })) });
    }
    if (url.pathname === '/api/room' && req.method === 'POST') {
      if (!sameSite(req, url)) return json({ error: '來源不對' }, 403);
      let b = {}; try { b = JSON.parse((await req.text()).slice(0, 500)) || {}; } catch {}
      const cfg = cleanCfg(b);
      for (let i = 0; i < 12; i++) {
        const code = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
        const hostKey = await env.ROOM.get(env.ROOM.idFromName(code)).open(code, cfg);
        if (hostKey) return json({ code, hostKey });
      }
      return json({ error: '房間都滿了，等一下再試' }, 503);
    }
    const m = url.pathname.match(/^\/ws\/(\d{4})$/);
    if (m) {
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426);
      if (!sameSite(req, url)) return json({ error: '來源不對' }, 403);
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    return json({ error: 'not found' }, 404);
  },
};

function cleanCfg(b, old = { mode: '1v1', units: [0, 1], count: 5 }) {
  const u = Array.isArray(b.units) ? [...new Set(b.units)].filter(x => Number.isInteger(x) && x >= 0 && x < UNITS.length).sort() : [];
  return { mode: ['1v1', '2v2'].includes(b.mode) ? b.mode : old.mode, units: u.length ? u : old.units, count: [5, 8].includes(b.count) ? b.count : old.count };
}
const cleanName = s => [...String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join('') || '訪客';

const READY = 3500, IDLE = 20 * 60e3, GRACE = 400;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.g = (await ctx.storage.get('g')) || null; });
  }
  save() { return this.ctx.storage.put('g', this.g); }

  /* called by the Worker; returns the host key, or null when this code is taken */
  async open(code, cfg) {
    if (this.g) return null;
    const hostKey = crypto.randomUUID();
    this.g = { code, hostKey, ...cfg, phase: 'lobby', round: -1, qs: [], ans: {}, next: [], players: [], used: [], banned: [], nextPid: 1, deadline: 0, total: 0 };
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + IDLE);
    return hostKey;
  }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const stop = !this.g ? ['noroom', '找不到這個房間，檢查一下房號'] : this.ctx.getWebSockets().length > 40 ? ['full', '房間人太多了'] : null;
    if (stop) { server.send(JSON.stringify({ t: 'err', code: stop[0], msg: stop[1] })); server.close(4000, stop[0]); }
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---------- people ---------- */
  sock(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  socketsOf(pid) { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && this.sock(w).pid === pid); }
  cap() { return this.g.mode === '1v1' ? 1 : 2; }
  team(t) { return this.g.players.filter(p => p.team === t); }
  playing() { return this.g.phase === 'ready' || this.g.phase === 'q' || this.g.phase === 'reveal'; }
  freeTeam() { const a = this.team(0).length, b = this.team(1).length, c = this.cap(); return a <= b && a < c ? 0 : b < c ? 1 : a < c ? 0 : -1; }
  /* The host runs the room. While the host is away, the first person still here does. */
  boss() { const on = this.g.players.filter(p => p.on); return on.find(p => p.host) || on.find(p => p.team >= 0) || on[0]; }

  hello(ws, m) {
    const g = this.g, id = String(m.id || '').slice(0, 64);
    if (id.length < 16) return;
    if (g.banned.includes(id)) { ws.send(JSON.stringify({ t: 'err', code: 'kicked', msg: '你已經被請出這個房間' })); ws.close(4000, 'kicked'); return; }
    const host = m.hostKey === g.hostKey;
    let p = g.players.find(x => x.id === id);
    if (p) {
      this.socketsOf(p.pid).forEach(w => { if (w !== ws) { w.send(JSON.stringify({ t: 'err', code: 'moved', msg: '你在別的地方打開了這個房間' })); w.close(4000, 'moved'); } });
      p.on = true;
      if (g.phase === 'lobby' && p.was >= 0 && p.team < 0 && this.team(p.was).length < this.cap()) p.team = p.was;
      p.was = -1;
    } else {
      let name = cleanName(m.name), n = 2; const base = name;
      while (g.players.some(x => x.name === name)) name = [...base].slice(0, 8).join('') + n++;
      p = { pid: g.nextPid++, id, name, av: Math.abs(m.av | 0) % 8, team: -1, on: true, host, score: 0, right: 0, log: [] };
      if (!this.playing() && m.want !== 'watch') p.team = this.freeTeam();
      g.players.push(p);
    }
    if (host) p.host = true;
    ws.serializeAttachment({ pid: p.pid, emo: 0 });
  }

  async gone(ws) {
    const g = this.g, { pid } = this.sock(ws);
    if (!g || !pid) return;
    ws.serializeAttachment({});
    const p = g.players.find(x => x.pid === pid);
    if (!p || this.socketsOf(pid).some(w => w !== ws)) return;
    p.on = false;
    if (p.host && !this.playing()) { p.was = p.team; p.team = -1; }   // seat is free again, and restored if the host returns in time
    // Outside a match an empty seat is given up at once; during one it is kept so the player can come back.
    if (!p.host && (!this.playing() || p.team < 0)) g.players = g.players.filter(x => x !== p);
    if (g.phase === 'q' && this.everyone(x => g.ans[x.pid])) return this.reveal();
    if (g.phase === 'reveal' && this.everyone(x => g.next.includes(x.pid))) return this.advance();   // the last one still reading left
    await this.save();
    this.sync();
  }
  webSocketClose(ws) { return this.gone(ws); }
  webSocketError(ws) { return this.gone(ws); }

  /* ---------- messages ---------- */
  async webSocketMessage(ws, raw) {
    if (!this.g || typeof raw !== 'string' || raw.length > 1500) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const g = this.g;
    if (m.t === 'hello') { this.hello(ws, m); await this.save(); return this.sync(); }
    const at = this.sock(ws), p = g.players.find(x => x.pid === at.pid);
    if (!p) return;
    const boss = this.boss() === p, idle = !this.playing();
    if (m.t === 'emo') {
      if (!(m.e >= 0 && m.e < 4) || Date.now() - (at.emo || 0) < 900) return;
      ws.serializeAttachment({ ...at, emo: Date.now() });
      return this.all(JSON.stringify({ t: 'emo', pid: p.pid, e: m.e | 0 }));
    }
    if (m.t === 'ans') return this.answer(p, m);
    if (m.t === 'next' && g.phase === 'reveal' && m.r === g.round) {
      if (!g.next.includes(p.pid)) g.next.push(p.pid);
      if ((boss && p.team < 0) || this.everyone(x => g.next.includes(x.pid))) return this.advance();
      await this.save(); return this.sync();
    }
    if (m.t === 'leave') { if (p.host) p.host = false; if (!this.playing()) g.players = g.players.filter(x => x !== p); return ws.close(4000, 'left'), this.gone(ws); }
    const lobby = g.phase === 'lobby';
    if (m.t === 'team' && lobby && [0, 1, -1].includes(m.to)) { if (m.to === -1 || this.team(m.to).length < this.cap() || p.team === m.to) p.team = m.to; }
    else if (m.t === 'cfg' && boss && lobby) { Object.assign(g, cleanCfg(m, g)); [0, 1].forEach(t => this.team(t).slice(this.cap()).forEach(x => { x.team = -1; })); }
    else if (m.t === 'kick' && p.host && idle) {
      const k = g.players.find(x => x.pid === m.pid && x !== p); if (!k) return;
      g.banned.push(k.id); g.players = g.players.filter(x => x !== k);
      this.socketsOf(k.pid).forEach(w => { w.send(JSON.stringify({ t: 'err', code: 'kicked', msg: '你被請出房間了' })); w.serializeAttachment({}); w.close(4000, 'kicked'); });
    }
    else if (m.t === 'lobby' && boss && g.phase === 'end') g.phase = 'lobby';
    else if (m.t === 'start' && boss && idle) return this.start();
    else return;
    await this.save();
    this.sync();
  }

  /* ---------- match ---------- */
  fighters() { return this.g.players.filter(p => p.team >= 0); }
  everyone(f) { const on = this.fighters().filter(p => p.on); return on.length > 0 && on.every(f); }
  /* ms = 0 means no clock: the phase only ends when players act (the reveal waits for everyone's 「看懂了」). */
  async phase(name, ms) { const g = this.g; g.phase = name; g.total = ms; g.deadline = ms ? Date.now() + ms : 0; await this.save(); await this.ctx.storage.setAlarm(ms ? g.deadline + (name === 'q' ? GRACE : 0) : Date.now() + IDLE); this.sync(); }

  async start() {
    const g = this.g;
    g.players = g.players.filter(p => p.on || p.host);
    g.players.forEach(p => { if (!p.on) p.team = -1; p.score = 0; p.right = 0; p.log = []; });
    if (!this.team(0).length || !this.team(1).length) { await this.save(); return this.sync(); }
    g.size = [this.team(0).length, this.team(1).length];
    g.qs = drawMatch(g.units, g.count, g.used);
    g.round = -1; g.ans = {}; g.next = [];
    return this.phase('ready', READY);
  }

  async answer(p, m) {
    const g = this.g;
    if (g.phase !== 'q' || m.r !== g.round || p.team < 0 || g.ans[p.pid]) return;
    const q = g.qs[g.round], left = Math.max(0, g.deadline - Date.now()), frac = grade(q, m.a);
    g.ans[p.pid] = { frac, gain: points(frac, left / g.total, g.round === g.count - 1), ms: g.total - left };
    if (this.everyone(x => g.ans[x.pid])) return this.reveal();
    await this.save();
    this.sync();
  }

  async reveal() {
    const g = this.g;
    if (g.phase !== 'q') return;
    this.fighters().forEach(p => {
      const a = g.ans[p.pid];
      if (a) { p.score += a.gain; if (a.frac === 1) p.right++; }
      p.log.push(a ? { ok: a.frac === 1, gain: a.gain, ms: a.ms } : { ok: false, gain: 0, ms: null });
    });
    g.next = [];
    return this.phase('reveal', 0);
  }

  async advance() {
    const g = this.g;
    if (g.phase === 'ready' || (g.phase === 'reveal' && g.round < g.count - 1)) { g.round++; g.ans = {}; return this.phase('q', g.qs[g.round].pub.sec * 1000); }
    if (g.phase === 'reveal') {
      g.final = this.scores(); g.phase = 'end'; g.deadline = 0;
      await this.save(); await this.ctx.storage.setAlarm(Date.now() + IDLE);
      this.sync();
      return;
    }
  }

  async alarm() {
    const g = this.g;
    if (!g) return;
    if (this.playing() && g.deadline) {
      if (Date.now() < g.deadline - 20) return this.ctx.storage.setAlarm(g.deadline);
      return g.phase === 'q' ? this.reveal() : this.advance();
    }
    if (this.ctx.getWebSockets().some(w => w.readyState === 1)) return this.ctx.storage.setAlarm(Date.now() + IDLE);
    this.g = null;                       // nobody here: free the room code
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  /* Team score = average per member, so 2 against 1 is still fair. */
  scores() { return [0, 1].map(t => Math.round(this.team(t).reduce((a, p) => a + p.score, 0) / Math.max(1, this.g.size[t]))); }

  /* ---------- what browsers see ---------- */
  view(pid) {
    const g = this.g, boss = this.boss(), o = {
      t: 's', code: g.code, mode: g.mode, units: g.units, count: g.count, phase: g.phase, round: g.round, you: pid, boss: boss ? boss.pid : 0, cap: this.cap(),
      left: g.deadline ? Math.max(0, g.deadline - Date.now()) : 0, total: g.total,
      teams: g.phase === 'end' ? g.final : this.playing() ? this.scores() : [0, 0],
      players: g.players.map(p => ({ pid: p.pid, name: p.name, av: p.av, team: p.team, on: p.on, host: !!p.host, score: p.score, right: p.right, done: g.phase === 'q' ? !!g.ans[p.pid] : g.phase === 'reveal' ? g.next.includes(p.pid) : false })),
    };
    if (g.phase === 'q' || g.phase === 'reveal') o.q = g.qs[g.round].pub;
    if (g.phase === 'reveal') {
      const q = g.qs[g.round];
      o.rev = { key: q.key, why: q.why, res: Object.fromEntries(this.fighters().map(p => [p.pid, p.log[g.round] || null])) };
    }
    if (g.phase === 'end') {
      const me = g.players.find(p => p.pid === pid);
      o.review = g.qs.map((q, i) => ({ q: q.pub, key: q.key, why: q.why, ok: me && me.log[i] ? me.log[i].ok : null }));
      o.logs = Object.fromEntries(this.fighters().map(p => [p.pid, p.log]));
    }
    return o;
  }
  sync() { if (!this.g) return; for (const w of this.ctx.getWebSockets()) { const { pid } = this.sock(w); if (pid && w.readyState === 1) try { w.send(JSON.stringify(this.view(pid))); } catch {} } }
  all(s) { for (const w of this.ctx.getWebSockets()) if (this.sock(w).pid && w.readyState === 1) try { w.send(s); } catch {} }
}
