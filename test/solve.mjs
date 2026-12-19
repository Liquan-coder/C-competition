// Looks a question up in the bank and returns the right answer. Only for questions without random parts.
import { MORE, LINES } from '../src/extra.js';
export function solve(p) {
  if (p.k === 'line') return LINES.find(l => l[1] === p.q && l[2].join() === p.lines.join())[3];
  const s = MORE.map(m => m[1]).find(x => (x.ctx || '') + x.q === p.q && x.k === p.k && (p.k !== 'choice' || p.o.every(o => x.o.includes(o))));
  if (!s) throw new Error('not in extra.js: ' + p.q);
  if (p.k === 'choice') return p.o.indexOf(s.o[s.a]);
  if (p.k === 'fill') return s.ans[0];
  if (p.k === 'table') return s.rows.flat().filter(c => c[0] === '?').map(c => c.slice(1));
  if (p.k === 'sort') return p.items.map(t => s.items.find(i => i[0] === t)[1]);
  const used = new Set(); return s.seq.map(w => { const i = p.bank.findIndex((x, j) => x === w && !used.has(j)); used.add(i); return i; });
}
