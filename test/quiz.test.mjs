import assert from 'node:assert/strict';
import { bank, prepare, drawMatch, grade, points, UNITS, clash, raid, describe, teamHp, raidHp } from '../src/quiz.js';
const B = bank(), kinds = {};
B.forEach(b => kinds[b.unit + b.k] = (kinds[b.unit + b.k] || 0) + 1);
console.log('questions:', B.length, '| per unit:', UNITS.map((_, u) => B.filter(b => b.unit === u).length).join('/'), '|', kinds);
assert.equal(new Set(B.map(b => b.key)).size, B.length, 'unique keys');
const right = q => q.pub.k === 'order' ? (u => q.key.map(w => { const i = q.pub.bank.findIndex((x, j) => x === w && !u.has(j)); u.add(i); return i; }))(new Set()) : q.key;
for (const b of B) for (let i = 0; i < 80; i++) {
  const q = prepare(b.make(), b.unit), p = q.pub;
  assert.equal(grade(q, right(q)), 1, b.key);
  assert.ok(q.why, 'why ' + b.key);
  assert.ok(!/undefined|NaN/.test(JSON.stringify(q)), b.key);
  assert.deepEqual(Object.keys(p).filter(k => ['key', 'a', 'why', 'show', 'ans', 'accept'].includes(k)), [], 'no answers in public part');
  if (p.k === 'choice') { assert.equal(new Set(p.o).size, p.o.length); p.o.forEach((_, i) => assert.equal(grade(q, i), i === q.key ? 1 : 0)); }
  if (p.k === 'table') { assert.ok(q.key.every(v => p.vals.includes(v)), b.key); assert.ok(p.rows.flat().every(c => c === null || c[0] !== '?')); }
  for (const bad of [null, undefined, {}, [], 'x'.repeat(9999), -1, 1e9, [[]], { length: 3 }]) assert.ok(grade(q, bad) < 1);
}
for (const units of [[0], [1], [2], [3], [4], [0, 1], [0, 1, 2, 3, 4]]) for (const n of [5, 8]) {
  const used = [];
  for (let i = 0; i < 200; i++) {
    const m = drawMatch(units, n, used); assert.equal(m.length, n);
    assert.ok(m.filter(q => q.pub.k === 'choice').length <= Math.ceil(n / 3), 'few multiple choice');
    assert.ok(new Set(m.map(q => q.pub.k)).size >= 3, 'mixed kinds ' + units);
    assert.ok(m.every(q => units.includes(q.pub.unit)));
  }
}
assert.equal(points(1, 1, false), 150); assert.equal(points(1, 0, true), 200); assert.equal(points(0.5, 1, false), 0); assert.equal(points(5 / 6, 1, false), 40);
// 2v2: guard halves the attack, both right adds a combo that cannot be blocked
const P = (role, frac, gain = frac * 100) => ({ role, frac, gain });
let [x, y] = clash([[P('a', 1), P('d', 1)], [P('a', 1), P('d', 0)]], false);
assert.deepEqual([x.dmg, x.combo, x.blocked, y.dmg, y.combo, y.blocked], [150, 50, false, 50, 0, true]);
[x, y] = clash([[P('ad', 1)], [P('a', 0), P('d', 1)]], true); assert.deepEqual([x.dmg, y.dmg], [100, 0]);   // 50 + lone bonus 25 x2
assert.deepEqual(clash([[], []], false).map(h => h.dmg), [0, 0]);
assert.ok(teamHp(5) >= 6 * 200 * .75 && raidHp(5) > 0);
// boss: wrong answers hurt, a perfect round breaks the big move
const R = { count: 5, charge: false, rage: false };
assert.deepEqual(raid([P('', 1), P('', 0)], R, false), { atk: 50, combo: 0, broke: false, dmg: 50, hurt: 15 });
assert.deepEqual(raid([P('', 1), P('', 1)], { ...R, charge: true }, false), { atk: 100, combo: 30, broke: true, dmg: 170, hurt: 0 });
assert.equal(raid([P('', 0)], { ...R, charge: true }, false).hurt, 60); assert.equal(raid([], R, false).hurt, 0);
// an answer shown to a teammate is plain text for every kind, and junk never throws
for (const b of B) { const q = prepare(b.make(), b.unit); assert.ok(describe(q, right(q)), b.key); for (const bad of [null, undefined, {}, [], [null], 99, '__proto__', [{}]]) assert.equal(typeof describe(q, bad), 'string'); }
console.log('quiz tests passed');
