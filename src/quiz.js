// Question bank, drawing a match, hiding answers, grading. No network code here, so it can be tested in Node.
import { buildTopic } from './bank.gen.js';
import { LINES, MORE } from './extra.js';

export const UNITS = ['變數', 'for 迴圈', '陣列和 string', '密碼特務', 'if 和布林'];
export const SECONDS = { choice: 25, line: 25, fill: 30, order: 35, table: 40, sort: 40 };
const KINDS = ['choice', 'fill', 'table', 'sort', 'order'];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = s => String(s).toLowerCase().replace(/[\s"'“”‘’;]+/g, '');
const tableCost = s => s.rows.flat().filter(c => typeof c === 'string' && c[0] === '?').length * (s.vals || ['0', '1']).length;

let BANK = null; // built on first use: Workers do not allow Math.random() while a module is loading
export function bank() {
  if (BANK) return BANK;
  const list = [], seen = new Set();
  let order = 0;
  const topic = buildTopic().units;
  UNITS.forEach((_, unit) => {
    (topic[unit] ? topic[unit].nodes : []).forEach(n => n.steps.forEach(d => {
      const s = d.gen ? d.gen() : d;
      if (!KINDS.includes(s.k)) return;                     // cards, guides, pairs… are too slow for a battle
      if (s.k === 'table' && tableCost(s) > 16) return;     // big trace tables too
      const id = d.gen || d.q;
      if (seen.has(id)) return;                             // the same generator appears several times in a lesson
      seen.add(id);
      list.push({ key: unit + '/' + (d.gen ? 'g' + order : d.q), unit, order: order++, k: s.k, make: () => (d.gen ? d.gen() : d) });
    }));
    LINES.filter(l => l[0] === unit).forEach(l => list.push({ key: unit + '/' + l[2].join('|'), unit, order: order++, k: 'line', make: () => ({ k: 'line', q: l[1], lines: l[2], a: l[3], why: l[4] }) }));
    MORE.filter(m => m[0] === unit).forEach(([, s]) => list.push({ key: unit + '/x/' + s.q, unit, order: order++, k: s.k, make: () => s }));
  });
  return (BANK = list);
}

/* One question ready to play. `pub` goes to the players, `key`/`show`/`why` stay on the server until the reveal. */
export function prepare(s, unit = 0) {
  const q = { pub: { k: s.k, unit, q: (s.ctx || '') + s.q, sec: SECONDS[s.k] }, why: s.why || '' }, p = q.pub;
  if (s.k === 'choice') { const o = s.keep ? s.o.map((_, i) => i) : shuffle(s.o.map((_, i) => i)); p.o = o.map(i => s.o[i]); q.key = o.indexOf(s.a); }
  if (s.k === 'line') { p.lines = s.lines; q.key = s.a; }
  if (s.k === 'fill') { p.num = !!s.num; q.accept = s.ans.map(norm); q.key = s.ans[0]; }
  if (s.k === 'table') { p.head = s.head; p.vals = s.vals || ['0', '1']; q.key = []; p.rows = s.rows.map(r => r.map(c => { if (typeof c === 'string' && c[0] === '?') { q.key.push(c.slice(1)); return null; } return c; })); }
  if (s.k === 'sort') { const it = shuffle(s.items); p.cats = s.cats; p.items = it.map(x => x[0]); q.key = it.map(x => x[1]); }
  if (s.k === 'order') { p.n = s.seq.length; p.bank = shuffle([...s.seq, ...(s.extra || [])]); q.key = s.seq; }
  return q;
}

/* Draws `count` questions: mixed kinds, at most a third plain multiple choice, easier lessons first. */
export function drawMatch(units, count, used = []) {
  const pool = bank().filter(b => units.includes(b.unit));
  // Avoid what came up in the last two matches; loosen that when too little or too uniform a set is left.
  let free = pool;
  for (const back of [2, 1]) {
    const recent = used.slice(-back * count), f = pool.filter(b => !recent.includes(b.key));
    if (f.length >= count && new Set(f.map(b => b.k)).size >= 4) { free = f; break; }
  }
  const by = {};
  shuffle(free).forEach(b => (by[b.k] = by[b.k] || []).push(b));
  const kinds = shuffle(Object.keys(by)), cap = Math.ceil(count / 3), got = [];
  let choices = 0;
  while (got.length < count) {
    const before = got.length;
    for (const k of kinds) {
      if (got.length >= count || !by[k].length) continue;
      const others = kinds.some(x => x !== 'choice' && by[x].length);
      if (k === 'choice' && choices >= cap && others) continue;
      if (k === 'choice') choices++;
      got.push(by[k].pop());
    }
    if (got.length === before) break;
  }
  used.push(...got.map(b => b.key));
  used.splice(0, Math.max(0, used.length - 2 * count));
  return got.sort((a, b) => a.order - b.order).map(b => prepare(b.make(), b.unit));
}

/* Share of the answer that is right, 0 to 1. Anything malformed counts as 0. */
export function grade(q, a) {
  const k = q.pub.k;
  if (k === 'choice' || k === 'line') return a === q.key ? 1 : 0;
  if (k === 'fill') return typeof a === 'string' && q.accept.includes(norm(a.slice(0, 40))) ? 1 : 0;
  if (!Array.isArray(a)) return 0;
  if (k === 'order') return a.length === q.key.length && new Set(a).size === a.length && a.every((v, i) => q.pub.bank[v] === q.key[i]) ? 1 : 0;
  return q.key.filter((v, i) => a[i] === v).length / q.key.length;
}

/* Right: 100 + up to 50 for speed. Tables and sorting give part marks above half right. The last question is worth double. */
export function points(frac, leftShare, last) {
  const p = frac === 1 ? 100 + Math.round(50 * Math.max(0, Math.min(1, leftShare))) : Math.max(0, Math.round(120 * (frac - 0.5)));
  return last ? p * 2 : p;
}

/* ---------- fights (2v2 and the boss): what one round's answers do ---------- */
/* Each entry: { role, frac, gain }. role: 'a' attacks, 'd' guards, 'ad' does both (no teammate around), '' just came back. */
const all1 = l => l.length > 0 && l.every(x => x.frac === 1);

/* 2v2. The attacker's points hurt the other team. A right guard halves the attacker's hit. Both right = an extra hit nobody can block. */
export function clash(teams, last) {
  const x = last ? 2 : 1;
  return teams.map((l, t) => {
    const foe = teams[1 - t], atk = l.filter(p => p.role.includes('a')).reduce((s, p) => s + p.gain, 0);
    const blocked = atk > 0 && foe.some(p => p.role.includes('d') && p.frac === 1);
    const combo = all1(l) ? (l.length > 1 ? 50 : 25) * x : 0;   // a lone player gets a smaller one, since no teammate can join in
    return { atk, blocked, combo, dmg: (blocked ? Math.round(atk / 2) : atk) + combo };
  });
}
export const teamHp = count => 150 * (count + 1);

/* Boss. Everyone attacks (average points, so any party size is fair); every wrong answer lets the boss hit back. */
export const raidHp = count => 85 * (count + 1);
export const charging = round => round % 3 === 2;                // every third question is the boss's big move
export function raid(l, { count, charge, rage }, last) {
  if (!l.length) return { atk: 0, combo: 0, broke: false, dmg: 0, hurt: 0 };
  const perfect = all1(l), atk = Math.round(l.reduce((s, p) => s + p.gain, 0) / l.length);
  const combo = perfect && l.length > 1 ? 30 * (last ? 2 : 1) : 0, broke = perfect && charge;
  const wrong = l.reduce((s, p) => s + 1 - p.frac, 0) / l.length, base = 150 / count * (charge ? 2 : 1) * (rage ? 1.3 : 1);
  return { atk, combo, broke, dmg: atk + combo + (broke ? 40 : 0), hurt: Math.round(base * wrong) };
}

/* A player's answer as plain text, for showing it to a teammate. Built from the question, never from raw input (except fill). */
export function describe(q, a) {
  const p = q.pub, k = p.k;
  if (k === 'choice') return p.o[a] === undefined ? '' : '選 ' + 'ABCDEF'[a];
  if (k === 'line') return p.lines[a] === undefined ? '' : `第 ${a + 1} 行`;
  if (k === 'fill') return typeof a === 'string' ? a.slice(0, 40) : '';
  if (!Array.isArray(a)) return '';
  if (k === 'order') return a.slice(0, p.n).map(i => p.bank[i] ?? '?').join(' ');
  if (k === 'table') return a.slice(0, q.key.length).map(v => p.vals.includes(v) ? v : '?').join('、');
  return a.slice(0, q.key.length).map((j, i) => `${i + 1}. ${p.cats[j] ?? '?'}`).join('　');
}
