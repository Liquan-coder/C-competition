// Plays real matches against a running server: BASE=http://localhost:8787 node test/play.mjs
import assert from 'node:assert/strict';
import { solve } from './solve.mjs';
const BASE = process.env.BASE || 'http://localhost:8787', WS = BASE.replace(/^http/, 'ws');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = async cfg => { const r = await fetch(BASE + '/api/room', { method: 'POST', body: JSON.stringify(cfg) }); assert.equal(r.status, 200); return r.json(); };
class P {
  constructor(name, code, x = {}) { Object.assign(this, { name, code, id: 'test-id-' + name + '-' + Math.random(), emos: 0, cheers: 0, says: [], leaks: [], ...x }); }
  async in() {
    this.ws = new WebSocket(`${WS}/ws/${this.code}`); this.err = null;
    this.ws.onmessage = e => { if (e.data === 'pong') return; const m = JSON.parse(e.data);
      if (m.t === 'err') this.err = m.code; if (m.t === 'emo') this.emos++; if (m.t === 'cheer') this.cheers++; if (m.t === 'say') this.says.push(m.txt + (this.s ? '@' + this.s.phase : ''));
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
async function match(ps, count, { slow, smart } = {}) {
  const kinds = []; let total = Object.fromEntries(ps.map(p => [p.name, 0]));
  for (let r = 0; r < count; r++) {
    await Promise.all(ps.map(p => p.until(s => s.phase === 'q' && s.round === r, 'question ' + r)));
    kinds.push(ps[0].s.q.k); for (const p of ps) assert.deepEqual(p.s.q, ps[0].s.q, 'same question for everyone');
    for (const p of ps) { if (slow && r === 0 && p === ps[0]) continue; const a = smart ? solve(p.s.q) : guess(p.s.q); p.send({ t: 'ans', r, a }); p.send({ t: 'ans', r, a: guess(p.s.q) }); }
    await Promise.all(ps.map(p => p.until(s => s.phase === 'reveal' && s.round === r, 'reveal ' + r, 45000)));
    { const { hit } = ps[0].s.rev, s = ps[0].s; if (s.mode === '2v2') assert.deepEqual(s.teams, [0, 1].map(t => Math.max(0, hit.before[t] - hit.sides[1 - t].dmg)), 'hp follows the hits'); }
    for (const p of ps) { const x = p.s.rev.res[p.s.you]; total[p.name] += x.gain; assert.equal(p.me.score, total[p.name]); if (x.ok) assert.ok(x.gain >= (r === count - 1 ? 200 : 100) && x.gain <= 300); if (slow && r === 0 && p === ps[0]) assert.equal(x.ms, null); p.send({ t: 'next', r }); }
    if (ps[0].s.rev.over) { count = r + 1; break; }
  }
  await Promise.all(ps.map(p => p.until(s => s.phase === 'end', 'end')));
  const s = ps[0].s;
  if (s.mode === '1v1') ps.forEach(p => assert.equal(s.teams[p.me.team], total[p.name]));
  else { assert.ok(s.teams.every((h, i) => h >= 0 && h <= s.max[i])); assert.equal(s.win, s.mode === 'boss' ? (s.teams[1] ? 1 : 0) : Math.sign(s.teams[1] - s.teams[0]) === 0 ? -1 : s.teams[0] > s.teams[1] ? 0 : 1); }
  assert.equal(s.review.length, count); return kinds;
}
const all = [];
const jobs = [];   // separate rooms, so they all run at once
// 1 on 1, host plays, one player lets the clock run out once, then a rematch
jobs.push(async () => { const { code, hostKey } = await open({ mode: '1v1', units: [0, 1], count: 5 }), a = await new P('A', code, { hostKey }).in(), b = await new P('B', code).in(), c = await new P('C', code).in(); all.push(a, b, c);
  assert.deepEqual([a.me.team, b.me.team, c.me.team], [0, 1, -1]); assert.equal(a.s.boss, a.s.you);
  b.send({ t: 'start' }); b.send({ t: 'cfg', count: 8 }); b.send({ t: 'kick', pid: a.s.you }); await sleep(200); assert.equal(a.s.phase, 'lobby'); assert.equal(a.s.count, 5);
  a.send({ t: 'start' }); console.log('1v1 kinds:', (await match([a, b], 5, { slow: true })).join(' '));
  c.send({ t: 'ans', r: 0, a: 1 }); a.send({ t: 'emo', e: 1 }); await sleep(150); assert.equal(b.emos, 1);
  const f = a.s.teams.join(); await b.out(); assert.equal(a.s.teams.join(), f, 'final score frozen'); await b.in(); a.send({ t: 'lobby' }); await sleep(200); assert.equal(b.me.team, 1);
  a.send({ t: 'start' }); console.log('rematch:', (await match([a, b], 5)).join(' ')); });
// 2 on 2, teacher hosts without playing, a player drops and comes back, junk messages
jobs.push(async () => { const { code, hostKey } = await open({ mode: '2v2', units: [0, 1, 2, 3], count: 8 }), T = await new P('T', code, { hostKey, want: 'watch' }).in(), ps = []; for (const n of ['a', 'b', 'c', 'd']) ps.push(await new P(n, code).in()); all.push(T, ...ps);
  assert.equal(T.me.team, -1); assert.deepEqual(ps.map(p => p.me.team), [0, 1, 0, 1]);
  T.send({ t: 'start' }); await ps[0].until(s => s.phase === 'q', 'q'); const before = ps[1].s.round; await ps[1].out(); assert.equal(ps[0].s.players.find(p => p.name === 'b').on, false); await ps[1].in(); assert.equal(ps[1].me.team, 1); assert.equal(ps[1].s.round, before);
  for (const j of ['', '{', 'null', '[]', '{"t":"ans"}', '{"t":"ans","r":0,"a":{"length":9}}x', 'x'.repeat(5000), '{"t":"team","to":0}', '{"t":"start"}', '{"t":"__proto__"}']) ps[2].send(j);
  console.log('2v2 kinds:', (await match(ps, 8)).join(' ')); });
// 2 on 1, teacher skips the reveal
jobs.push(async () => { const { code, hostKey } = await open({ mode: '2v2', units: [0], count: 5 }), T = await new P('T2', code, { hostKey, want: 'watch' }).in(), ps = []; for (const n of ['x', 'y', 'z']) ps.push(await new P(n, code).in()); all.push(T, ...ps);
  T.send({ t: 'start' }); await match(ps, 5); console.log('2v1 ok');
  // host leaves: someone else can run the room; kicked players stay out
  T.send({ t: 'lobby' }); await sleep(200); T.send({ t: 'kick', pid: ps[2].s.you }); await sleep(250); assert.equal(ps[2].err, 'kicked'); await ps[2].in(); assert.equal(ps[2].err, 'kicked');
  await T.out(); assert.equal(ps[0].s.boss, ps[0].s.you); ps[0].send({ t: 'cfg', count: 8 }); await sleep(150); assert.equal(ps[0].s.count, 8); });
jobs.push(async () => { const n = await new P('N', '0001').in(); assert.equal(n.err, 'noroom'); const x = await open({ mode: 'zzz', units: ['a', 99], count: 1e9 }), q = await new P('<img src=x>', x.code, { hostKey: x.hostKey }).in(); assert.equal(q.s.mode, '1v1'); assert.equal(q.s.count, 5); assert.equal(q.me.name, 'img src=x'); all.push(q); });
jobs.push(async () => { const r = await fetch(BASE + '/api/room', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' }); assert.equal(r.status, 403); });
// 2 on 2: roles swap, hints reach only the teammate (and watchers), watchers' words wait for the reveal
jobs.push(async () => { const { code, hostKey } = await open({ mode: '2v2', units: [0, 4], count: 5 }), ps = []; for (const n of ['h1', 'h2', 'h3', 'h4']) ps.push(await new P(n, code, n === 'h1' ? { hostKey } : {}).in());
  const [a, b, c, d] = ps, w = await new P('w1', code).in(), w2 = await new P('w2', code).in(); all.push(...ps, w, w2);
  assert.deepEqual(ps.map(p => p.me.team), [0, 1, 0, 1]); assert.equal(w.me.team, -1);
  w.send({ t: 'say', txt: '  i < 5\n<b>hi</b>  ' }); w.send({ t: 'say', txt: 'too fast' }); a.send({ t: 'say', txt: 'players cannot' }); await sleep(200); assert.deepEqual(a.says, ['i < 5 <b>hi</b>@lobby']); assert.deepEqual(w2.says, a.says);
  w.send({ t: 'cheer', e: 2 }); w.send({ t: 'cheer', e: 99 }); b.send({ t: 'cheer', e: 1 }); await sleep(150); assert.equal(a.cheers, 1);
  a.send({ t: 'start' }); await Promise.all(ps.map(p => p.until(s => s.phase === 'q', 'q')));
  const role = p => p.me.role; assert.deepEqual([role(a), role(c)].sort(), ['a', 'd']); assert.deepEqual([role(b), role(d)].sort(), ['a', 'd']); const first = role(a);
  w2.send({ t: 'say', txt: '答案是 B' }); await sleep(150); assert.deepEqual(w.says.at(-1), '答案是 B@q'); assert.equal(a.says.length, 1, 'players do not see it yet');
  a.send({ t: 'hint', r: 0, txt: 'early' }); await sleep(100); assert.equal(c.s.hints.length, 0, 'answer first');
  a.send({ t: 'ans', r: 0, a: guess(a.s.q) }); await sleep(100); for (let i = 0; i < 5; i++) a.send({ t: 'hint', r: 0, txt: 'tip ' + i }); a.send({ t: 'hint', r: 0, show: true }); a.send({ t: 'hint', r: 0, show: true }); await sleep(200);
  assert.deepEqual(c.s.hints.map(h => h.show), [false, false, false, true]); assert.equal(b.s.hints.length, 0, 'other team sees nothing'); assert.equal(w.s.hints.length, 4);
  for (const p of [b, c, d]) p.send({ t: 'ans', r: 0, a: guess(p.s.q) }); await Promise.all(ps.map(p => p.until(s => s.phase === 'reveal', 'reveal'))); await sleep(150); assert.equal(a.says.at(-1), '答案是 B@reveal');
  for (const p of ps) p.send({ t: 'next', r: 0 }); await a.until(s => s.phase === 'q' && s.round === 1, 'q1'); assert.notEqual(role(a), first, 'roles swap');
  b.send({ t: 'quiet', on: true }); await sleep(100); assert.equal(a.s.quiet, false); a.send({ t: 'quiet', on: true }); await sleep(100); w2.send({ t: 'say', txt: 'nope' }); await sleep(100); assert.notEqual(w.says.at(-1), 'nope@q'); console.log('2v2 hints and crowd ok'); });
// boss: alone and as a party of four; changing mode moves people to free seats
for (const n of [1, 4]) jobs.push(async () => { const { code, hostKey } = await open({ mode: 'boss', units: [1, 3], count: 5 }), ps = []; for (let i = 0; i < n; i++) ps.push(await new P('m' + n + i, code, i ? {} : { hostKey }).in()); const w = await new P('mw', code, { want: 'watch' }).in(); all.push(...ps, w);
  assert.deepEqual(ps.map(p => p.me.team), ps.map(() => 0)); ps[0].send({ t: 'team', to: 1 }); await sleep(120); assert.equal(ps[0].me.team, 0, 'nobody sits on the boss side');
  ps[0].send({ t: 'start' }); await w.until(s => s.phase === 'ready', 'ready'); assert.ok([1, 3].includes(w.s.foe));
  const kinds = await match(ps, 5); console.log(`boss x${n}:`, kinds.join(' '), '| hp', w.s.teams.join(' '), '| win', ps[0].s.win);
  if (n === 4) { ps[0].send({ t: 'lobby' }); await sleep(150); ps[0].send({ t: 'cfg', mode: '2v2' }); await sleep(150); assert.deepEqual(ps.map(p => p.me.team).sort(), [0, 0, 1, 1]); ps[0].send({ t: 'cfg', mode: '1v1' }); await sleep(150); assert.deepEqual(ps.map(p => p.me.team).sort((x, y) => x - y), [-1, -1, 0, 1]); } });
// two players who know the answers: every round is right, so the boss falls before the questions run out
jobs.push(async () => { const { code, hostKey } = await open({ mode: 'boss', units: [4], count: 8 }), ps = [await new P('s1', code, { hostKey }).in(), await new P('s2', code).in()]; all.push(...ps);
  ps[0].send({ t: 'start' }); const kinds = await match(ps, 8, { smart: true }), s = ps[0].s; assert.equal(s.win, 0); assert.equal(s.teams[1], 0); assert.equal(s.teams[0], 100); assert.ok(kinds.length < 8, 'ends early'); assert.equal(s.review.length, kinds.length); console.log('boss beaten in', kinds.length, 'rounds'); });
await Promise.all(jobs.map(f => f()));
assert.deepEqual(all.flatMap(p => p.leaks), [], 'no answers or ids leaked');
all.forEach(p => p.ws.close()); console.log('play tests passed');
