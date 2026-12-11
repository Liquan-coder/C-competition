// Plays real matches against a running server: BASE=http://localhost:8787 node test/play.mjs
import assert from 'node:assert/strict';
const BASE = process.env.BASE || 'http://localhost:8787', WS = BASE.replace(/^http/, 'ws');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = async cfg => { const r = await fetch(BASE + '/api/room', { method: 'POST', body: JSON.stringify(cfg) }); assert.equal(r.status, 200); return r.json(); };
class P {
  constructor(name, code, x = {}) { Object.assign(this, { name, code, id: 'test-id-' + name + '-' + Math.random(), emos: 0, leaks: [], ...x }); }
  async in() {
    this.ws = new WebSocket(`${WS}/ws/${this.code}`); this.err = null;
    this.ws.onmessage = e => { if (e.data === 'pong') return; const m = JSON.parse(e.data);
      if (m.t === 'err') this.err = m.code; if (m.t === 'emo') this.emos++;
      if (m.t === 's') { this.s = m; if (m.phase === 'q' && (m.rev || m.review || /"(key|accept|why)"/.test(JSON.stringify(m)))) this.leaks.push(m.round); if (JSON.stringify(m).includes('test-id-') || JSON.stringify(m).includes('hostKey')) this.leaks.push('id'); } };
    await new Promise((r, j) => { this.ws.onopen = r; this.ws.onerror = j; });
    this.send({ t: 'hello', id: this.id, name: this.name, av: 1, want: this.want, hostKey: this.hostKey }); await sleep(120); return this;
  }
  send(o) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  out() { this.ws.close(); return sleep(150); }
  get me() { return this.s.players.find(p => p.pid === this.s.you); }
  async until(f, what, ms = 15000) { const t = Date.now(); while (!(this.s && f(this.s))) { if (Date.now() - t > ms) throw new Error(`${this.name}: waited for ${what}, phase ${this.s && this.s.phase} ${this.err}`); await sleep(20); } return this.s; }
}
const guess = q => q.k === 'choice' ? Math.random() * q.o.length | 0 : q.k === 'line' ? Math.random() * q.lines.length | 0 : q.k === 'fill' ? '3' : q.k === 'table' ? q.rows.flat().filter(c => c === null).map(() => q.vals[Math.random() * q.vals.length | 0]) : q.k === 'sort' ? q.items.map(() => Math.random() * q.cats.length | 0) : q.bank.map((_, i) => i).sort(() => Math.random() - .5).slice(0, q.n);
async function match(ps, count, { slow } = {}) {
  const kinds = []; let total = Object.fromEntries(ps.map(p => [p.name, 0]));
  for (let r = 0; r < count; r++) {
    await Promise.all(ps.map(p => p.until(s => s.phase === 'q' && s.round === r, 'question ' + r)));
    kinds.push(ps[0].s.q.k); assert.deepEqual(ps[0].s.q, ps[1].s.q, 'same question for everyone');
    for (const p of ps) { if (slow && r === 0 && p === ps[0]) continue; const a = guess(p.s.q); p.send({ t: 'ans', r, a }); p.send({ t: 'ans', r, a: guess(p.s.q) }); }
    await Promise.all(ps.map(p => p.until(s => s.phase === 'reveal' && s.round === r, 'reveal ' + r, 45000)));
    for (const p of ps) { const x = p.s.rev.res[p.s.you]; total[p.name] += x.gain; assert.equal(p.me.score, total[p.name]); if (x.ok) assert.ok(x.gain >= (r === count - 1 ? 200 : 100) && x.gain <= 300); if (slow && r === 0 && p === ps[0]) assert.equal(x.ms, null); p.send({ t: 'next', r }); }
  }
  await Promise.all(ps.map(p => p.until(s => s.phase === 'end', 'end')));
  const s = ps[0].s; [0, 1].forEach(t => { const l = ps.filter(p => p.me.team === t); assert.equal(s.teams[t], Math.round(l.reduce((a, p) => a + total[p.name], 0) / l.length), 'team average'); });
  assert.equal(s.review.length, count); return kinds;
}
const all = [];
// 1 on 1, host plays, one player lets the clock run out once, then a rematch
{ const { code, hostKey } = await open({ mode: '1v1', units: [0, 1], count: 5 }), a = await new P('A', code, { hostKey }).in(), b = await new P('B', code).in(), c = await new P('C', code).in(); all.push(a, b, c);
  assert.deepEqual([a.me.team, b.me.team, c.me.team], [0, 1, -1]); assert.equal(a.s.boss, a.s.you);
  b.send({ t: 'start' }); b.send({ t: 'cfg', count: 8 }); b.send({ t: 'kick', pid: a.s.you }); await sleep(200); assert.equal(a.s.phase, 'lobby'); assert.equal(a.s.count, 5);
  a.send({ t: 'start' }); console.log('1v1 kinds:', (await match([a, b], 5, { slow: true })).join(' '));
  c.send({ t: 'ans', r: 0, a: 1 }); a.send({ t: 'emo', e: 1 }); await sleep(150); assert.equal(b.emos, 1);
  const f = a.s.teams.join(); await b.out(); assert.equal(a.s.teams.join(), f, 'final score frozen'); await b.in(); a.send({ t: 'lobby' }); await sleep(200); assert.equal(b.me.team, 1);
  a.send({ t: 'start' }); console.log('rematch:', (await match([a, b], 5)).join(' ')); }
// 2 on 2, teacher hosts without playing, a player drops and comes back, junk messages
{ const { code, hostKey } = await open({ mode: '2v2', units: [0, 1, 2, 3], count: 8 }), T = await new P('T', code, { hostKey, want: 'watch' }).in(), ps = []; for (const n of ['a', 'b', 'c', 'd']) ps.push(await new P(n, code).in()); all.push(T, ...ps);
  assert.equal(T.me.team, -1); assert.deepEqual(ps.map(p => p.me.team), [0, 1, 0, 1]);
  T.send({ t: 'start' }); await ps[0].until(s => s.phase === 'q', 'q'); const before = ps[1].s.round; await ps[1].out(); assert.equal(ps[0].s.players.find(p => p.name === 'b').on, false); await ps[1].in(); assert.equal(ps[1].me.team, 1); assert.equal(ps[1].s.round, before);
  for (const j of ['', '{', 'null', '[]', '{"t":"ans"}', '{"t":"ans","r":0,"a":{"length":9}}x', 'x'.repeat(5000), '{"t":"team","to":0}', '{"t":"start"}', '{"t":"__proto__"}']) ps[2].send(j);
  console.log('2v2 kinds:', (await match(ps, 8)).join(' ')); }
// 2 on 1, teacher skips the reveal
{ const { code, hostKey } = await open({ mode: '2v2', units: [0], count: 5 }), T = await new P('T2', code, { hostKey, want: 'watch' }).in(), ps = []; for (const n of ['x', 'y', 'z']) ps.push(await new P(n, code).in()); all.push(T, ...ps);
  T.send({ t: 'start' }); await match(ps, 5); console.log('2v1 ok');
  // host leaves: someone else can run the room; kicked players stay out
  T.send({ t: 'lobby' }); await sleep(200); T.send({ t: 'kick', pid: ps[2].s.you }); await sleep(250); assert.equal(ps[2].err, 'kicked'); await ps[2].in(); assert.equal(ps[2].err, 'kicked');
  await T.out(); assert.equal(ps[0].s.boss, ps[0].s.you); ps[0].send({ t: 'cfg', count: 8 }); await sleep(150); assert.equal(ps[0].s.count, 8); }
{ const n = await new P('N', '0001').in(); assert.equal(n.err, 'noroom'); const x = await open({ mode: 'zzz', units: ['a', 99], count: 1e9 }), q = await new P('<img src=x>', x.code, { hostKey: x.hostKey }).in(); assert.equal(q.s.mode, '1v1'); assert.equal(q.s.count, 5); assert.equal(q.me.name, 'img src=x'); all.push(q); }
{ const r = await fetch(BASE + '/api/room', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' }); assert.equal(r.status, 403); }
assert.deepEqual(all.flatMap(p => p.leaks), [], 'no answers or ids leaked');
all.forEach(p => p.ws.close()); console.log('play tests passed');
