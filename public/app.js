'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = (box, k, v) => { try { if (v === undefined) return JSON.parse(box().getItem(k)); if (v === null) box().removeItem(k); else box().setItem(k, JSON.stringify(v)); } catch { return null; } };
const LS = () => localStorage, SS = () => sessionStorage;
const UNITS = ['變數', 'for 迴圈', '陣列和 string', '密碼特務'], EMO = ['厲害！', '加油', '哇！', '再來啊'];
const TEAM = ['藍隊', '橘隊'];

/* guest account: name and picture stay on this device; the id lives per tab, so two tabs can play each other */
const uid = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const me = { name: '', av: Math.random() * 8 | 0, wins: 0, games: 0, ...store(LS, 'bb-me') };
if (!me.name) me.name = '訪客' + (100 + Math.random() * 900 | 0);
const saveMe = () => store(LS, 'bb-me', me);
let id = store(SS, 'bb-id'); if (!id) { id = uid(); store(SS, 'bb-id', id); }

/* box characters */
const AVC = [['#ffc72e', '#8a6100'], ['#33c4a0', '#0b5c48'], ['#ff8fb1', '#8c1d42'], ['#9b8cff', '#392a99'], ['#63c8ff', '#0d5278'], ['#ff9a5c', '#8a3a08'], ['#b7d84b', '#4b5f06'], ['#e3e7f3', '#414a68']];
const FACE = ['M19 27v4M29 27v4M19 36q5 4 10 0', 'M17 29h5M27 29h5M20 36h8', 'M19 28v3M29 28v3M21 35a3 3 0 0 0 6 0z', 'M17 31l3-3 3 3M26 31l3-3 3 3M20 36q4 3 8 0', 'M19 27v5M29 27v5M22 37h4', 'M17 27l5 3M31 27l-5 3M20 37q4-3 8 0', 'M19 28v3M26 29h6M20 36q5 3 8-1', 'M18 28h3v3h-3zM27 28h3v3h-3zM20 37h8'];
const av = n => { const [c, d] = AVC[n % 8]; return `<svg class="av" viewBox="0 0 48 48" aria-hidden="true"><path d="M6 17h36v22a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="${c}" stroke="#131a33" stroke-width="2.5"/><path d="M4 9a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v9H4z" fill="${c}" stroke="#131a33" stroke-width="2.5"/><path d="M20 6h8v12h-8z" fill="${d}" opacity=".35"/><path d="${FACE[n % 8]}" fill="none" stroke="#131a33" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };

/* sound: short beeps, off with one tap */
let ac = null, mute = !!store(LS, 'bb-mute');
const beep = (...n) => { if (mute) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); n.forEach(([f, t, d = .12]) => { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, at); g.gain.exponentialRampToValueAtTime(.001, at + d); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + d); }); } catch {} };
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); };

/* ---------- connection ---------- */
let ws = null, room = null, S = null, until = 0, tries = 0, retryT = 0, pong = 0;
const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else toast('還沒連上，等一下再按'); };
function join(code, opt = {}) {
  if (room && room.code !== code) drop();
  room = { code, ...store(SS, 'bb-room-' + code), ...opt }; store(SS, 'bb-room-' + code, room); store(SS, 'bb-now', code);
  connect();
}
function connect() {
  clearTimeout(retryT); if (!room) return;
  if (ws) { ws.onclose = ws.onmessage = null; try { ws.close(); } catch {} }
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${room.code}`);
  w.onopen = () => { pong = Date.now(); w.send(JSON.stringify({ t: 'hello', id, name: me.name, av: me.av, want: room.want || 'play', hostKey: room.hostKey })); };
  w.onmessage = e => {
    pong = Date.now(); if (e.data === 'pong') return;
    const m = JSON.parse(e.data);
    if (m.t === 'err') { const gone = m.code; drop(); home(); return toast(m.msg + (gone === 'noroom' ? '' : '')); }
    if (m.t === 'emo') return bubble(m);
    if (m.t === 's') { tries = 0; $('#net').hidden = true; until = performance.now() + m.left; const old = S; S = m; draw(old); }
  };
  w.onclose = () => { if (w !== ws || !room) return; $('#net').hidden = false; retryT = setTimeout(connect, Math.min(5000, 400 * 2 ** tries++)); };
}
function drop() { clearTimeout(retryT); store(SS, 'bb-now', null); room = S = null; $('#net').hidden = true; if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch {} ws = null; } }
setInterval(() => { if (!ws || ws.readyState !== 1) return; if (Date.now() - pong > 35000) return connect(); ws.send('ping'); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && room && (!ws || ws.readyState > 1)) connect(); });

/* ---------- home ---------- */
let mk = { mode: '1v1', units: [0, 1], count: 5, want: 'play', ...store(LS, 'bb-mk') };
const seg = (name, opts, on, dis) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${on(v)}"${dis ? ' disabled' : ''}>${t}</button>`).join('')}</div>`;
const cfgHtml = (c, dis) => `<div><label>人數</label>${seg('mode', [['1v1', '1 對 1'], ['2v2', '2 對 2']], v => v === c.mode, dis)}</div>
  <div><label>題目（可以選好幾個）</label>${seg('unit', UNITS.map((u, i) => [i, u]), v => c.units.includes(v), dis)}</div>
  <div><label>題數</label>${seg('count', [[5, '5 題'], [8, '8 題']], v => v === c.count, dis)}</div>`;
function wireCfg(get, set) {
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => set({ ...get(), mode: b.dataset.mode }));
  app.querySelectorAll('[data-count]').forEach(b => b.onclick = () => set({ ...get(), count: +b.dataset.count }));
  app.querySelectorAll('[data-unit]').forEach(b => b.onclick = () => { const c = get(), u = +b.dataset.unit, l = c.units.includes(u) ? c.units.filter(x => x !== u) : [...c.units, u]; if (!l.length) return toast('至少要選一種題目'); set({ ...c, units: l }); });
}
function home(tab = 'join', code = '') {
  S = null;
  app.innerHTML = `<div class="title"><h1>盒子對決</h1><p>C++ 搶答，一場 5 題</p></div>
  <section class="card stack"><div><label for="nm">你的名字（訪客，不用註冊）</label><input type="text" id="nm" maxlength="10" autocomplete="off" value="${esc(me.name)}"></div>
    <div class="avs" role="group" aria-label="選角色">${AVC.map((_, i) => `<button data-av="${i}" aria-pressed="${i === me.av}" aria-label="角色 ${i + 1}">${av(i)}</button>`).join('')}</div>
    ${me.games ? `<p class="small muted">玩過 ${me.games} 場，贏了 ${me.wins} 場</p>` : ''}</section>
  <section class="card stack">${seg('tab', [['join', '輸入房號'], ['make', '開房間']], v => v === tab)}
  ${tab === 'join' ? `<form id="jf" class="stack"><input type="text" class="codein" id="cd" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" aria-label="四位數房號" value="${esc(code)}"><button class="btn go wide" id="jo">加入</button></form>`
    : `${cfgHtml(mk)}<div><label>我要</label>${seg('want', [['play', '下場比賽'], ['watch', '只當主持人']], v => v === mk.want)}</div><button class="btn go wide" id="mk">開房間</button>`}</section>`;
  const nm = $('#nm'), keep = () => { me.name = nm.value.trim().slice(0, 10) || me.name; saveMe(); };
  nm.onchange = keep;
  app.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { me.av = +b.dataset.av; keep(); app.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { keep(); home(b.dataset.tab, $('#cd') ? $('#cd').value : code); });
  if (tab === 'join') $('#jf').onsubmit = e => { e.preventDefault(); keep(); const c = $('#cd').value.replace(/[０-９]/g, d => '０１２３４５６７８９'.indexOf(d)).trim(); if (!/^\d{4}$/.test(c)) return toast('房號是 4 個數字'); beep([520, 0]); join(c); };
  else {
    const set = c => { keep(); mk = c; store(LS, 'bb-mk', mk); home('make', code); };
    wireCfg(() => mk, set);
    app.querySelectorAll('[data-want]').forEach(b => b.onclick = () => set({ ...mk, want: b.dataset.want }));
    $('#mk').onclick = async e => {
      keep(); const b = e.currentTarget; b.disabled = true; b.textContent = '開房間中…'; beep([520, 0]);
      try { const r = await fetch('/api/room', { method: 'POST', body: JSON.stringify(mk) }), j = await r.json(); if (!r.ok) throw new Error(j.error); join(j.code, { hostKey: j.hostKey, want: mk.want }); }
      catch (err) { toast(err.message && !/fetch|JSON/i.test(err.message) ? err.message : '連不上伺服器，再試一次'); b.disabled = false; b.textContent = '開房間'; }
    };
  }
}

/* ---------- screens ---------- */
const my = () => S.players.find(p => p.pid === S.you) || { team: -1 };
const isBoss = () => S.boss === S.you, team = t => S.players.filter(p => p.team === t);
let key = '', mine = null, sent = false;
function draw(old) {
  const k = S.phase + S.round;
  if (S.phase === 'lobby') { key = k; return lobby(old); }
  if (k !== key) {
    key = k; scrollTo(0, 0);
    if (S.phase === 'ready') { count3(); beep([440, 0], [440, 1], [440, 2]); }
    if (S.phase === 'q') { mine = null; sent = !!my().done; question(); beep([660, 0], [880, .1]); }
    if (S.phase === 'reveal') { reveal(); const r = S.rev.res[S.you]; if (r) r.ok ? beep([660, 0], [880, .1], [1100, .2, .2]) : beep([260, 0, .2]); }
    if (S.phase === 'end') { end(!old || old.phase !== 'reveal'); }
  } else if (S.phase === 'end') end(true);
  hud(); tick();
}
const person = (p, kick) => `<div class="who${p.on ? '' : ' off'}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}<span class="tag">${[p.pid === S.you && '你', p.host && '房主', !p.on && '離線'].filter(Boolean).join('・')}</span></span>${kick && p.pid !== S.you ? `<button class="x" data-kick="${p.pid}" aria-label="請 ${esc(p.name)} 離開">✕</button>` : ''}</div>`;
function lobby() {
  const m = my(), boss = isBoss(), kick = !!m.host, ok = team(0).some(p => p.on) && team(1).some(p => p.on), w = team(-1), bossP = S.players.find(p => p.pid === S.boss);
  app.innerHTML = `<div class="code"><span>房號</span><b>${S.code}</b><button class="btn ghost sm" id="cp">複製邀請網址</button></div>
  <div class="sides">${[0, 1].map(t => `<section class="side t${t}"><h2>${TEAM[t]}</h2>${team(t).map(p => person(p, kick)).join('')}${team(t).length < S.cap ? `<button class="slot" data-to="${t}"${m.team === t ? ' disabled' : ''}>${m.team === t ? '等隊友加入' : '坐這裡'}</button>` : ''}</section>`).join('')}</div>
  ${w.length || m.team >= 0 ? `<section class="card"><div class="row"><b>觀戰</b>${m.team >= 0 ? '<button class="btn ghost sm" data-to="-1">我要觀戰</button>' : ''}</div>${w.map(p => person(p, kick)).join('')}</section>` : ''}
  <section class="card stack">${cfgHtml(S, !boss)}
  ${boss ? `<button class="btn go wide" id="st"${ok ? '' : ' disabled'}>${ok ? '開始' : '兩隊都要有人才能開始'}</button>` : `<p class="muted" style="text-align:center;font-weight:700">等 ${esc(bossP ? bossP.name : '房主')} 按開始…</p>`}
  <button class="btn ghost wide sm" id="lv">離開房間</button></section>${emos()}`;
  wireCfg(() => ({ mode: S.mode, units: S.units, count: S.count }), c => { if (c.units.length) send({ t: 'cfg', ...c }); });
  app.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { const to = +b.dataset.to; room.want = to < 0 ? 'watch' : 'play'; store(SS, 'bb-room-' + room.code, room); send({ t: 'team', to }); });
  app.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => send({ t: 'kick', pid: +b.dataset.kick }));
  if ($('#st')) $('#st').onclick = () => send({ t: 'start' });
  $('#lv').onclick = leave; wireEmos();
  $('#cp').onclick = async () => { const u = `${location.origin}/?r=${S.code}`; try { await navigator.clipboard.writeText(u); toast('已複製：' + u); } catch { toast(u); } };
}
function leave() { const c = room && room.code; if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'leave' })); const w = ws; ws = null; if (w) w.onclose = w.onmessage = null; store(SS, 'bb-room-' + c, null); drop(); home(); }
const emos = () => `<div class="emos">${EMO.map((e, i) => `<button data-e="${i}">${e}</button>`).join('')}</div>`;
const wireEmos = () => app.querySelectorAll('[data-e]').forEach(b => b.onclick = () => send({ t: 'emo', e: +b.dataset.e }));
function bubble(m) { const el = app.querySelector(`[data-p="${m.pid}"]`); if (!el) return; el.querySelectorAll('.bub').forEach(x => x.remove()); const b = document.createElement('div'); b.className = 'bub'; b.textContent = EMO[m.e]; el.append(b); setTimeout(() => b.remove(), 1800); }

const HUD = '<div id="hud"></div>';
function hud() {
  const h = $('#hud'); if (!h) return;
  const side = t => `<div class="ht ${t ? 'r' : 'l'}"><div class="mates">${team(t).map(p => `<div class="mate${p.on ? '' : ' off'}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}</span>${p.done ? `<i class="ck" style="font-style:normal" title="好了">✓</i>` : ''}</div>`).join('')}</div><div class="pts">${S.teams[t]}</div></div>`;
  const [a, b] = S.teams, share = a + b ? 50 + 45 * (a - b) / Math.max(150, a + b) : 50, last = S.round === S.count - 1;
  if (!h.firstChild) h.innerHTML = '<div class="hud"><div id="h0"></div><div class="mid" id="mid"><b id="sec"></b><small></small></div><div id="h1"></div></div><div class="tug" style="margin-top:10px"><i></i></div>';
  $('#h0').innerHTML = side(0); $('#h1').innerHTML = side(1);
  $('#mid small').textContent = last ? '最後一題 ×2' : `第 ${S.round + 1} / ${S.count} 題`;
  requestAnimationFrame(() => { const i = h.querySelector('.tug i'); if (i) i.style.width = share + '%'; });
  const wt = $('#wait'); if (wt) wt.textContent = waitText();
}
function waitText() { const l = S.players.filter(p => p.team >= 0 && p.on && !p.done && p.pid !== S.you); return l.length ? `還在想：${l.map(p => p.name).join('、')}` : '大家都好了'; }
function tick() { const s = $('#sec'); if (!s || !S) return; const n = Math.max(0, Math.ceil((until - performance.now()) / 1000)); if (s.textContent !== String(n)) { s.textContent = n; const hot = S.phase === 'q' && n <= 5; $('#mid').classList.toggle('hot', hot); if (hot && n && !sent && my().team >= 0) beep([980, 0, .05]); } }
setInterval(() => { tick(); const c = $('#c3'); if (c && S) c.textContent = Math.max(1, Math.min(3, Math.ceil((until - performance.now()) / 1000))); }, 150);

function count3() {
  app.innerHTML = `<div class="count"><div class="vs">${[0, 1].map(t => `<div>${team(t).map(p => av(p.av) + esc(p.name)).join('<br>')}</div>`).join('')}</div><b id="c3">3</b><span style="font-weight:700">答對就有分，越快越多。最後一題兩倍！</span></div>`;
}

/* ---------- question ---------- */
const HOW = { choice: '選一個，點了就送出', line: '點出那一行，點了就送出', fill: '打好按送出', table: '點「?」換答案，再按送出', sort: '每一個都要選', order: '照順序點，點錯可以點回來' };
function question() {
  const q = S.q, play = my().team >= 0;
  app.innerHTML = `${HUD}<section class="card stack"><div class="q">${q.q}</div><div id="an"></div><div id="ft"></div></section>`;
  mine = q.k === 'table' ? Array(q.rows.flat().filter(c => c === null).length).fill(null) : q.k === 'sort' ? q.items.map(() => null) : q.k === 'order' ? [] : q.k === 'fill' ? '' : null;
  body(); foot();
  if (q.k === 'fill' && play && !sent) $('#fi').focus({ preventScroll: true });
}
function foot() {
  const q = S.q, f = $('#ft'), play = my().team >= 0;
  if (!play) { f.innerHTML = '<p class="hint">你在觀戰</p>'; return; }
  if (sent) { f.innerHTML = `<p class="hint" style="text-align:center">送出了。<span id="wait">${esc(waitText())}</span></p>`; return; }
  const inst = q.k === 'choice' || q.k === 'line';
  f.innerHTML = `<p class="hint">${HOW[q.k]}</p>${inst ? '' : '<button class="btn go wide" id="ok" style="margin-top:8px">送出</button>'}`;
  if (!inst) { ready(); $('#ok').onclick = submit; }
}
const full = () => { const k = S.q.k; return k === 'fill' ? !!mine.trim() : k === 'order' ? mine.length === S.q.n : mine.every(v => v !== null); };
const ready = () => { const b = $('#ok'); if (b) b.disabled = !full(); };
function submit() { if (sent || S.phase !== 'q') return; if (!ws || ws.readyState !== 1) return toast('還沒連上，等一下再按'); sent = true; send({ t: 'ans', r: S.round, a: mine }); beep([520, 0, .06]); body(); foot(); }

/* Draws the answer area. `rv` = {key} when the answer is out (reveal and the review list). */
function body(el = $('#an'), q = S.q, rv = null, a = mine) {
  const lock = !!rv || sent || my().team < 0, dis = lock ? ' disabled' : '', live = !lock;
  const mark = (i, sel) => rv ? (i === rv.key ? ' ok' : sel ? ' no' : '') : sel ? ' mine' : '';
  if (q.k === 'choice') el.innerHTML = `<div class="opts">${q.o.map((o, i) => `<button class="opt${mark(i, a === i)}" data-i="${i}"${dis}>${o}</button>`).join('')}</div>`;
  if (q.k === 'line') el.innerHTML = `<div class="code-lines">${q.lines.map((o, i) => `<button class="ln${mark(i, a === i)}" data-i="${i}"${dis}>${esc(o)}</button>`).join('')}</div>`;
  if (q.k === 'fill') {
    if (rv) el.innerHTML = `<div class="ans">答案：<code>${esc(rv.key)}</code></div>`;
    else { el.innerHTML = `<input type="text" id="fi" aria-label="你的答案" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="40" ${q.num ? 'inputmode="numeric"' : ''} placeholder="${q.num ? '輸入數字' : '輸入答案'}" value="${esc(a)}"${dis}>`;
      if (live) { const f = $('#fi'); f.oninput = () => { mine = f.value; ready(); }; f.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && full()) submit(); }; } }
  }
  if (q.k === 'table') { let n = 0; el.innerHTML = `<div class="tb"><table><tr>${q.head.map(h => `<th>${h}</th>`).join('')}</tr>${q.rows.map(r => `<tr>${r.map(c => { if (c !== null) return `<td>${c}</td>`; const i = n++, v = a && a[i]; return rv ? `<td><button class="cell ${v && v !== rv.key[i] ? 'no' : 'ok'}" disabled>${v && v !== rv.key[i] ? `<s>${esc(v)}</s> → ${esc(rv.key[i])}` : esc(rv.key[i])}</button></td>` : `<td><button class="cell${v === null ? '' : ' set'}" data-c="${i}"${dis}>${v === null ? '?' : esc(v)}</button></td>`; }).join('')}</tr>`).join('')}</table></div>`;
    if (live) el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const i = +b.dataset.c; mine[i] = q.vals[(q.vals.indexOf(mine[i]) + 1) % q.vals.length]; b.textContent = mine[i]; b.classList.add('set'); ready(); }); }
  if (q.k === 'sort') { el.innerHTML = q.items.map((it, i) => `<div class="srt"><span>${it}</span><div class="seg">${q.cats.map((c, j) => `<button data-s="${i}" data-j="${j}" class="${rv && rv.key[i] === j ? 'ok' : rv && a && a[i] === j ? 'no' : ''}" aria-pressed="${!rv && a[i] === j}"${dis}>${c}</button>`).join('')}</div></div>`).join('');
    if (live) el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { mine[+b.dataset.s] = +b.dataset.j; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); ready(); }); }
  if (q.k === 'order') {
    if (rv) el.innerHTML = `<div class="ans">答案：<code>${esc(rv.key.join(' '))}</code></div>`;
    else { el.innerHTML = `<div class="line" aria-label="你排的順序">${Array.from({ length: q.n }, (_, i) => a[i] === undefined ? '<span class="gap"></span>' : `<button class="chip" data-o="${i}"${dis}>${esc(q.bank[a[i]])}</button>`).join('')}</div><div class="chips" style="margin-top:12px">${q.bank.map((t, i) => `<button class="chip${a.includes(i) ? ' used' : ''}" data-b="${i}"${dis}>${esc(t)}</button>`).join('')}</div>`;
      if (live) { el.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { if (mine.length < q.n) { mine.push(+b.dataset.b); body(); ready(); } }); el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { mine.splice(+b.dataset.o, 1); body(); ready(); }); } }
  }
  if (live) el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { mine = +b.dataset.i; submit(); });
}

/* ---------- reveal ---------- */
function reveal() {
  const r = S.rev, m = my(), x = r.res[S.you], play = m.team >= 0, boss = isBoss();
  const head = play ? (x && x.ok ? `<div class="res good">答對了！<b>+${x.gain}</b></div>` : x && x.gain ? `<div class="res part">對了一部分<b>+${x.gain}</b></div>` : `<div class="res">${x && x.ms !== null ? '這題沒答對' : '時間到'}<b>+0</b></div>`)
    : `<div class="row">${S.players.filter(p => p.team >= 0).map(p => `<span><b>${esc(p.name)}</b> ${r.res[p.pid] && r.res[p.pid].ok ? '答對' : '沒答對'} +${r.res[p.pid] ? r.res[p.pid].gain : 0}</span>`).join('・')}</div>`;
  app.innerHTML = `${HUD}<section class="card stack">${head}<div class="why">${r.why}</div>${play || boss ? `<button class="btn go wide" id="nx">${play ? '看懂了' : '下一題'}</button>` : ''}<div class="q">${S.q.q}</div><div id="an"></div></section>${emos()}`;
  body($('#an'), S.q, { key: r.key }, mine);
  if ($('#nx')) $('#nx').onclick = e => { send({ t: 'next', r: S.round }); e.currentTarget.disabled = true; e.currentTarget.textContent = '等其他人…'; };
  wireEmos();
}

/* ---------- end ---------- */
function end(quiet) {
  const m = my(), [a, b] = S.teams, w = a === b ? -1 : a > b ? 0 : 1, boss = isBoss(), log = S.logs[S.you] || [], played = log.length > 0, won = played && m.team === w;
  if (!quiet && played) { me.games++; if (won) me.wins++; saveMe(); won ? beep([523, 0], [659, .12], [784, .24], [1046, .36, .4]) : beep([523, 0], [440, .15, .25]); }
  const right = log.filter(x => x.ok).length, fast = Math.min(...log.filter(x => x.ok).map(x => x.ms));
  const miss = S.review.filter(x => x.ok === false).length, open = [...app.querySelectorAll('details[open]')].map(d => d.dataset.n === undefined ? 'top' : +d.dataset.n);
  app.innerHTML = `<div class="win"><h1>${w < 0 ? '平手！' : !played ? TEAM[w] + '獲勝' : won ? '你們贏了！'.replace('你們', S.mode === '1v1' ? '你' : '你們') : '差一點，再來！'}</h1>
   ${played ? `<p style="font-weight:700">答對 ${right} / ${log.length} 題${right ? `，最快 ${(fast / 1000).toFixed(1)} 秒` : ''}</p>` : ''}</div>
  <div class="sides">${[0, 1].map(t => `<section class="side t${t}"><h2>${TEAM[t]}</h2><div class="fin">${S.teams[t]}</div>${team(t).map(p => `<div class="who${p.on ? '' : ' off'}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}<span class="tag">答對 ${p.right} 題・${p.score} 分</span></span></div>`).join('')}</section>`).join('')}</div>
  <section class="card stack">${boss ? '<button class="btn go wide" id="ag">再來一場</button><button class="btn ghost wide" id="lb">換隊伍或題目</button>' : '<p class="muted" style="text-align:center;font-weight:700">等房主開下一場…</p>'}<button class="btn ghost wide sm" id="lv">離開房間</button></section>
  <section class="card"><details class="top"${open.includes('top') ? ' open' : ''}><summary>${played ? (miss ? `看看沒答對的 ${miss} 題` : '全部答對！看看題目') : '這場的題目'}</summary>${S.review.map((x, i) => (x.ok && miss) ? '' : `<details data-n="${i}"${open.includes(i) ? ' open' : ''}><summary>${x.ok === null ? '' : `<span class="m${x.ok ? ' g' : ''}">${x.ok ? '✓' : '✗'}</span>`}第 ${i + 1} 題</summary><div class="stack"><div class="q">${x.q.q}</div><div data-rv="${i}"></div><div class="why">${x.why}</div></div></details>`).join('')}</details></section>${emos()}`;
  S.review.forEach((x, i) => { const el = app.querySelector(`[data-rv="${i}"]`); if (el) body(el, x.q, { key: x.key }, null); });
  if (boss) { $('#ag').onclick = () => send({ t: 'start' }); $('#lb').onclick = () => send({ t: 'lobby' }); }
  $('#lv').onclick = leave; wireEmos();
}

/* ---------- start ---------- */
const link = new URLSearchParams(location.search).get('r'), now = store(SS, 'bb-now');
if (link) history.replaceState(null, '', '/');
home('join', /^\d{4}$/.test(link || '') ? link : '');
if (now && !link) join(now);
