'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = (box, k, v) => { try { if (v === undefined) return JSON.parse(box().getItem(k)); if (v === null) box().removeItem(k); else box().setItem(k, JSON.stringify(v)); } catch { return null; } };
const LS = () => localStorage, SS = () => sessionStorage;
const UNITS = ['變數', 'for 迴圈', '陣列和 string', '密碼特務', 'if 和布林'], EMO = ['厲害！', '加油', '哇！', '再來啊'];
const CHEER = ['👏', '🔥', '😂', '😱', '❤️', '💪'];
const teamName = t => S && S.mode === 'boss' ? '勇者隊' : ['藍隊', '紅隊'][t];
const ROLE = { a: ['⚔️', '攻擊手'], d: ['🛡️', '守護者'], ad: ['⚔️🛡️', '攻擊＋守護'] }, LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const STAGES = [
  { id: 'intro', badge: '新手推薦', title: '新手綜合試玩', desc: '變數與迴圈混合 5 題，快速體驗所有題型', units: [0, 1], count: 5, accent: 'gold' },
  { id: 'u0', badge: '關卡 1', title: '變數入門', desc: '變數賦值、運算順序與數值追蹤', units: [0], count: 5, accent: 'blue' },
  { id: 'u1', badge: '關卡 2', title: 'for 迴圈挑戰', desc: '迴圈次數、累加邏輯與抓錯練習', units: [1], count: 5, accent: 'teal' },
  { id: 'u2', badge: '關卡 3', title: '陣列和 string', desc: '索引位置、字串長度與陣列操作', units: [2], count: 5, accent: 'purple' },
  { id: 'u3', badge: '關卡 4', title: '密碼特務', desc: '綜合邏輯推理與實戰解密關卡', units: [3], count: 5, accent: 'orange' },
  { id: 'u4', badge: '關卡 5', title: 'if 和布林', desc: '條件判斷、&& 和 ||、取餘數與布林開關', units: [4], count: 5, accent: 'pink' },
];

/* guest account: name and picture stay on this device; the id lives per tab, so two tabs can play each other */
const uid = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const me = { name: '', av: Math.random() * 8 | 0, wins: 0, games: 0, ...store(LS, 'bb-me') };
if (!me.name) me.name = '訪客' + (100 + Math.random() * 900 | 0);
const saveMe = () => store(LS, 'bb-me', me);
const soloRec = { ...(store(LS, 'bb-solo') || {}) };
const slain = { ...(store(LS, 'bb-boss') || {}) };   // bosses beaten on this device, by unit
const saveSolo = () => store(LS, 'bb-solo', soloRec);
const totalStars = () => STAGES.reduce((n, s) => n + ((soloRec[s.id] && soloRec[s.id].stars) || 0), 0);
let id = store(SS, 'bb-id'); if (!id) { id = uid(); store(SS, 'bb-id', id); }

/* animal characters: distinct silhouettes and colours so players are easy to tell apart */
const ANIMALS = [
  ['貓咪', `<path d="M10 23L9 8l11 7q4-1 8 0l11-7-1 15q3 5 1 11-3 8-15 8T9 34q-2-6 1-11z" fill="#ff8cb3" stroke="#131a33" stroke-width="2.4" stroke-linejoin="round"/><path d="M12.5 18.5l-.3-6 5.3 3.5zm23 0l.3-6-5.3 3.5z" fill="#ffd6e5"/><circle cx="18" cy="27" r="2.3" fill="#131a33"/><circle cx="30" cy="27" r="2.3" fill="#131a33"/><circle cx="17.2" cy="26.2" r=".8" fill="#fff"/><circle cx="29.2" cy="26.2" r=".8" fill="#fff"/><path d="M22.5 30.5h3l-1.5 1.8z" fill="#131a33"/><path d="M20 33.8q2 2.2 4 0 2 2.2 4 0M4 28h7M5 32h6m26-4h7m-7 4h6" fill="none" stroke="#131a33" stroke-width="2" stroke-linecap="round"/>`],
  ['青蛙', `<circle cx="15" cy="16" r="7.5" fill="#44d67c" stroke="#131a33" stroke-width="2.4"/><circle cx="33" cy="16" r="7.5" fill="#44d67c" stroke="#131a33" stroke-width="2.4"/><ellipse cx="24" cy="29" rx="17" ry="12.5" fill="#44d67c" stroke="#131a33" stroke-width="2.4"/><circle cx="15" cy="16" r="6.3" fill="#44d67c"/><circle cx="33" cy="16" r="6.3" fill="#44d67c"/><circle cx="15" cy="16" r="4.3" fill="#fff"/><circle cx="33" cy="16" r="4.3" fill="#fff"/><circle cx="15.5" cy="16" r="2.1" fill="#131a33"/><circle cx="32.5" cy="16" r="2.1" fill="#131a33"/><circle cx="12" cy="31" r="2.6" fill="#ff9ab2"/><circle cx="36" cy="31" r="2.6" fill="#ff9ab2"/><path d="M15.5 31q8.5 7 17 0" fill="none" stroke="#131a33" stroke-width="2.3" stroke-linecap="round"/>`],
  ['企鵝', `<ellipse cx="24" cy="26" rx="16.5" ry="17" fill="#54c2ff" stroke="#131a33" stroke-width="2.4"/><path d="M24 18c-4-6-14-3-14 7 0 10 6 16.5 14 16.5S38 35 38 25c0-10-10-13-14-7z" fill="#fff"/><circle cx="17.5" cy="24.5" r="2.3" fill="#131a33"/><circle cx="30.5" cy="24.5" r="2.3" fill="#131a33"/><circle cx="16.7" cy="23.7" r=".8" fill="#fff"/><circle cx="29.7" cy="23.7" r=".8" fill="#fff"/><circle cx="13.5" cy="29.5" r="2.1" fill="#ff9eb5"/><circle cx="34.5" cy="29.5" r="2.1" fill="#ff9eb5"/><path d="M19.5 28.5q4.5-2.5 9 0L24 34.5z" fill="#ff9f1c" stroke="#131a33" stroke-width="2" stroke-linejoin="round"/>`],
  ['熊貓', `<circle cx="11.5" cy="13.5" r="6" fill="#1f2742" stroke="#131a33" stroke-width="2.4"/><circle cx="36.5" cy="13.5" r="6" fill="#1f2742" stroke="#131a33" stroke-width="2.4"/><ellipse cx="24" cy="27" rx="16.5" ry="14.5" fill="#fff" stroke="#131a33" stroke-width="2.4"/><ellipse cx="17" cy="26" rx="4.7" ry="5.5" transform="rotate(-18 17 26)" fill="#1f2742"/><ellipse cx="31" cy="26" rx="4.7" ry="5.5" transform="rotate(18 31 26)" fill="#1f2742"/><circle cx="17.6" cy="25.2" r="1.6" fill="#fff"/><circle cx="30.4" cy="25.2" r="1.6" fill="#fff"/><circle cx="12" cy="32" r="2.2" fill="#ff9eb5"/><circle cx="36" cy="32" r="2.2" fill="#ff9eb5"/><ellipse cx="24" cy="31" rx="2.6" ry="1.8" fill="#131a33"/><path d="M21 34.5q3 2.5 6 0" fill="none" stroke="#131a33" stroke-width="2" stroke-linecap="round"/>`],
  ['兔子', `<ellipse cx="16.5" cy="13.5" rx="4.8" ry="10.5" transform="rotate(-8 16.5 13.5)" fill="#c2abff" stroke="#131a33" stroke-width="2.4"/><ellipse cx="31.5" cy="13.5" rx="4.8" ry="10.5" transform="rotate(8 31.5 13.5)" fill="#c2abff" stroke="#131a33" stroke-width="2.4"/><ellipse cx="16.5" cy="14" rx="2.2" ry="6.5" transform="rotate(-8 16.5 14)" fill="#ffb8d0"/><ellipse cx="31.5" cy="14" rx="2.2" ry="6.5" transform="rotate(8 31.5 14)" fill="#ffb8d0"/><ellipse cx="24" cy="31" rx="15" ry="12.5" fill="#c2abff" stroke="#131a33" stroke-width="2.4"/><circle cx="18.5" cy="29.5" r="2.2" fill="#131a33"/><circle cx="29.5" cy="29.5" r="2.2" fill="#131a33"/><circle cx="17.8" cy="28.7" r=".8" fill="#fff"/><circle cx="28.8" cy="28.7" r=".8" fill="#fff"/><path d="M22.5 32.5h3l-1.5 1.8z" fill="#ff7aa8"/><path d="M21 36q1.5 1.8 3 0 1.5 1.8 3 0" fill="none" stroke="#131a33" stroke-width="2" stroke-linecap="round"/>`],
  ['狐狸', `<path d="M8 24V7l12 8q4-1 8 0l12-8v17q2 6-3 12l-13 7-13-7q-5-6-3-12z" fill="#ff7733" stroke="#131a33" stroke-width="2.4" stroke-linejoin="round"/><path d="M10.5 16v-5.5L16 14zm27 0v-5.5L32 14z" fill="#1f2742"/><path d="M9.5 29q6.5-1 14.5 5 8-6 14.5-5 .5 4-2.3 6.4L24 41.8l-12.2-6.4Q9 33 9.5 29z" fill="#fff"/><circle cx="17.5" cy="25.5" r="2.2" fill="#131a33"/><circle cx="30.5" cy="25.5" r="2.2" fill="#131a33"/><circle cx="16.8" cy="24.7" r=".8" fill="#fff"/><circle cx="29.8" cy="24.7" r=".8" fill="#fff"/><circle cx="24" cy="34" r="2.3" fill="#131a33"/><path d="M20.5 37.3q3.5 2.2 7 0" fill="none" stroke="#131a33" stroke-width="1.9" stroke-linecap="round"/>`],
  ['小雞', `<path d="M21.5 13q-2-7 3-4 3-4 3.5 4" fill="#ffe247" stroke="#131a33" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="27.5" r="15.5" fill="#ffe247" stroke="#131a33" stroke-width="2.4"/><path d="M20.5 14q4-3 8.5 0z" fill="#ffe247"/><circle cx="18" cy="25" r="2.3" fill="#131a33"/><circle cx="30" cy="25" r="2.3" fill="#131a33"/><circle cx="17.2" cy="24.2" r=".8" fill="#fff"/><circle cx="29.2" cy="24.2" r=".8" fill="#fff"/><circle cx="13" cy="30" r="2.5" fill="#ff9472"/><circle cx="35" cy="30" r="2.5" fill="#ff9472"/><path d="M20.5 29.5L24 27l3.5 2.5L24 33.5z" fill="#ff7b1c" stroke="#131a33" stroke-width="2" stroke-linejoin="round"/>`],
  ['小熊', `<circle cx="12" cy="14" r="6" fill="#cf7f45" stroke="#131a33" stroke-width="2.4"/><circle cx="36" cy="14" r="6" fill="#cf7f45" stroke="#131a33" stroke-width="2.4"/><circle cx="12" cy="14" r="2.8" fill="#ffe6c7"/><circle cx="36" cy="14" r="2.8" fill="#ffe6c7"/><ellipse cx="24" cy="27.5" rx="16" ry="14.5" fill="#cf7f45" stroke="#131a33" stroke-width="2.4"/><ellipse cx="24" cy="33" rx="6.8" ry="5.2" fill="#ffe6c7"/><circle cx="17.5" cy="24.5" r="2.2" fill="#131a33"/><circle cx="30.5" cy="24.5" r="2.2" fill="#131a33"/><circle cx="16.8" cy="23.7" r=".8" fill="#fff"/><circle cx="29.8" cy="23.7" r=".8" fill="#fff"/><ellipse cx="24" cy="30.5" rx="2.8" ry="2" fill="#131a33"/><path d="M24 32.5v2.2M21 35q3 2 6 0" fill="none" stroke="#131a33" stroke-width="1.9" stroke-linecap="round"/>`],
];
const av = n => `<svg class="av" viewBox="0 0 48 48" aria-hidden="true">${ANIMALS[((n | 0) % ANIMALS.length + ANIMALS.length) % ANIMALS.length][1]}</svg>`;

/* sound: short beeps, off with one tap */
let ac = null, mute = !!store(LS, 'bb-mute');
const beep = (...n) => { if (mute) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); n.forEach(([f, t, d = .12]) => { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, at); g.gain.exponentialRampToValueAtTime(.001, at + d); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + d); }); } catch {} };
const muteBtn = () => `<button class="icon-btn" id="mt" aria-label="${mute ? '開啟音效' : '靜音'}" title="${mute ? '開啟音效' : '靜音'}">${mute ? '🔇' : '🔊'}</button>`;
const wireMute = () => { const b = $('#mt'); if (b) b.onclick = () => { mute = !mute; store(LS, 'bb-mute', mute); b.textContent = mute ? '🔇' : '🔊'; b.setAttribute('aria-label', mute ? '開啟音效' : '靜音'); if (!mute) beep([660, 0, .08]); }; };
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); };

/* ---------- connection ---------- */
let ws = null, room = null, S = null, solo = null, until = 0, tries = 0, retryT = 0, pong = 0;
const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else toast('還沒連上，等一下再按'); };
function join(code, opt = {}) {
  solo = null;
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
    if (m.t === 'err') { drop(); home('join'); return toast(m.msg); }
    if (m.t === 'emo') return bubble(m);
    if (m.t === 'say') return feed(m);
    if (m.t === 'cheer') return float(m);
    if (m.t === 's') { tries = 0; $('#net').hidden = true; until = performance.now() + m.left; const old = S; S = m; draw(old); }
  };
  w.onclose = () => { if (w !== ws || !room) return; $('#net').hidden = false; retryT = setTimeout(connect, Math.min(5000, 400 * 2 ** tries++)); };
}
function drop() { clearTimeout(retryT); store(SS, 'bb-now', null); room = S = null; $('#net').hidden = true; crowdBar(); $('#feed').innerHTML = ''; if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch {} ws = null; } }
setInterval(() => { if (!ws || ws.readyState !== 1) return; if (Date.now() - pong > 35000) return connect(); ws.send('ping'); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && room && (!ws || ws.readyState > 1)) connect(); });

/* ---------- theme helper ---------- */
function setTheme(mode) {
  const cl = document.documentElement.classList;
  cl.toggle('flip', mode === 'flip');
  cl.toggle('solo', mode === 'solo');
  cl.toggle('raid', mode === 'boss');
}

/* ---------- home & navigation ---------- */
let mk = { mode: '1v1', units: [0, 1], count: 5, want: 'play', ...store(LS, 'bb-mk') };
const RULE = {
  '1v1': '答對就有分，越快越多。最後一題兩倍。',
  '2v2': '兩隊互相扣血。每題一人當攻擊手、一人當守護者，下一題交換。兩個都對就發動合體技。先答完可以打提示給隊友。',
  boss: '1 到 4 人一起打魔王。答對扣牠的血，答錯會被反擊。題目用完還沒打倒，牠就會逃走。',
};
const seg = (name, opts, on, dis) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${on(v)}"${dis ? ' disabled' : ''}>${t}</button>`).join('')}</div>`;
const cfgHtml = (c, dis) => `<div><label>模式</label>${seg('mode', [['1v1', '1 對 1'], ['2v2', '2 對 2'], ['boss', '打魔王']], v => v === c.mode, dis)}<p class="rule">${RULE[c.mode]}</p></div>
  <div><label>題目（可以選好幾個）</label>${seg('unit', UNITS.map((u, i) => [i, u]), v => c.units.includes(v), dis)}</div>
  <div><label>題數</label>${seg('count', [[5, '5 題'], [8, '8 題']], v => v === c.count, dis)}</div>`;
function wireCfg(get, set) {
  app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => set({ ...get(), mode: b.dataset.mode }));
  app.querySelectorAll('[data-count]').forEach(b => b.onclick = () => set({ ...get(), count: +b.dataset.count }));
  app.querySelectorAll('[data-unit]').forEach(b => b.onclick = () => { const c = get(), u = +b.dataset.unit, l = c.units.includes(u) ? c.units.filter(x => x !== u) : [...c.units, u]; if (!l.length) return toast('至少要選一種題目'); set({ ...c, units: l }); });
}
const starsHtml = (n, big) => `<span class="stars${big ? ' big' : ''}" aria-label="${n} 顆星">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const topbar = (title, right = '') => `<div class="topbar"><button class="pill-btn" id="bk">← 回首頁</button>${title ? `<span class="top-title">${title}</span>` : ''}<div class="top-r">${right}${muteBtn()}</div></div>`;
const meChip = () => `<span class="me-chip">${av(me.av)}<b>${esc(me.name)}</b></span>`;

function home(view = 'hub', code = '') {
  S = null; solo = null;
  setTheme(view === 'stages' ? 'solo' : 'normal');
  scrollTo(0, 0);
  if (view === 'hub') return renderHub();
  if (view === 'stages') return renderStages();
  if (view === 'join') return renderJoin(code);
  if (view === 'make') return renderMake();
}

function renderHub() {
  const earned = totalStars(), maxStars = STAGES.length * 3;
  const rival = (me.av + 1) % ANIMALS.length;
  app.innerHTML = `<div class="topbar hub-top"><div class="top-r">${muteBtn()}</div></div>
  <header class="hero">
    <div class="hero-mascots" aria-hidden="true"><span class="hm l">${av(me.av)}</span><span class="hm-vs">VS</span><span class="hm r">${av(rival)}</span></div>
    <h1>盒子對決</h1>
    <p>C++ 搶答：自己闖關、跟同學對打，或一起打魔王</p>
  </header>
  <section class="modes">
    <button class="mode-card featured" data-go="stages">
      <div class="mc-top"><span class="mc-badge">自己玩</span><span class="mc-star">★ ${earned} / ${maxStars}</span></div>
      <div class="mc-body"><div><h2>試玩關卡</h2><p>5 個主題，每題都有解說</p></div><span class="mc-cta">開始試玩 →</span></div>
    </button>
    <button class="mode-card raid" data-go="raid">
      <span class="raid-txt"><h2>打魔王</h2><p>1 到 4 人合力，用 C++ 打倒牠們</p><span class="mc-star">已打倒 ${Object.keys(slain).length} / ${BOSSES.length}</span></span>
      <span class="raid-row">${BOSSES.map((b, i) => bossArt(i, slain[i] ? '' : 'dark')).join('')}</span>
    </button>
    <div class="mode-pair">
      <button class="mode-card join" data-go="join">
        <h2>加入房間</h2>
        <p>輸入 4 位數房號加入對戰</p>
      </button>
      <button class="mode-card make" data-go="make">
        <h2>建立房間</h2>
        <p>選題目，1 對 1 或 2 對 2</p>
      </button>
    </div>
  </section>
  <section class="card stack profile-card">
    <div class="prof-head">
      <div class="prof-av" id="pav">${av(me.av)}</div>
      <div class="prof-info">
        <label for="nm">你的名字（免註冊）</label>
        <input type="text" id="nm" maxlength="10" autocomplete="off" value="${esc(me.name)}">
      </div>
    </div>
    <div>
      <div class="row" style="justify-content:space-between"><label>選你的動物角色</label>${me.games ? `<span class="stat-pill">🏆 對戰 ${me.wins} 勝 / ${me.games} 場</span>` : ''}</div>
      <div class="avs" role="group" aria-label="選動物角色">${ANIMALS.map(([label], i) => `<button data-av="${i}" aria-pressed="${i === me.av}" aria-label="${label}" title="${label}">${av(i)}<span>${label}</span></button>`).join('')}</div>
    </div>
  </section>`;
  wireMute();
  const nm = $('#nm'), keep = () => { me.name = nm.value.trim().slice(0, 10) || me.name; saveMe(); };
  nm.onchange = keep;
  app.querySelectorAll('[data-av]').forEach(b => b.onclick = () => {
    me.av = +b.dataset.av; keep(); beep([580, 0, .05]);
    $('#pav').innerHTML = av(me.av);
    const hl = app.querySelector('.hm.l'), hr = app.querySelector('.hm.r');
    if (hl) hl.innerHTML = av(me.av);
    if (hr) hr.innerHTML = av((me.av + 1) % ANIMALS.length);
    app.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { keep(); beep([520, 0, .05]); if (b.dataset.go === 'raid') { mk = { ...mk, mode: 'boss' }; return home('make'); } if (b.dataset.go === 'make' && mk.mode === 'boss') mk = { ...mk, mode: '2v2' }; home(b.dataset.go); });
}

function renderStages() {
  const earned = totalStars(), maxStars = STAGES.length * 3;
  app.innerHTML = `${topbar('', `<span class="star-pill">★ ${earned} / ${maxStars}</span>`)}
  <div class="page-head"><h1>試玩關卡</h1><p>不用等對手，選一關馬上練習所有 C++ 題型！</p></div>
  <div class="stage-list">${STAGES.map((st, i) => {
    const rec = soloRec[st.id];
    const stars = rec ? rec.stars : 0;
    return `<button class="stage-card ac-${st.accent}" data-stage="${i}">
      <div class="st-main">
        <div class="st-meta"><span class="st-badge">${st.badge}</span><span class="st-cnt">${st.count} 題</span>${rec ? `<span class="st-best">最高 ${rec.best} 分</span>` : ''}</div>
        <h3>${st.title}</h3>
        <p>${st.desc}</p>
      </div>
      <div class="st-side">${starsHtml(stars)}<span class="st-go">${rec ? '再挑戰' : '開始'} →</span></div>
    </button>`;
  }).join('')}</div>`;
  wireMute();
  $('#bk').onclick = () => home('hub');
  app.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => startSolo(+b.dataset.stage, b));
}

function renderJoin(code = '') {
  app.innerHTML = `${topbar()}
  <div class="page-head"><h1>加入房間</h1><p>輸入房主螢幕上的 4 位數房號就能開打</p></div>
  <section class="card stack">
    <div class="prof-head">
      <button type="button" class="prof-av" id="pav" title="切換動物角色" aria-label="切換動物角色">${av(me.av)}</button>
      <div class="prof-info">
        <label for="nm">你的名字（點左邊頭像可換動物）</label>
        <input type="text" id="nm" maxlength="10" autocomplete="off" value="${esc(me.name)}">
      </div>
    </div>
    <div class="avs" id="javs" role="group" aria-label="選動物角色" hidden>${ANIMALS.map(([label], i) => `<button type="button" data-av="${i}" aria-pressed="${i === me.av}" aria-label="${label}" title="${label}">${av(i)}<span>${label}</span></button>`).join('')}</div>
    <form id="jf" class="stack">
      <label for="cd">四位數房號</label>
      <input type="text" class="codein" id="cd" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" aria-label="四位數房號" value="${esc(code)}">
      <button class="btn go wide" id="jo">加入房間</button>
    </form>
    <div class="sub-links">
      <button class="link-btn" id="to-make">沒有房號？自己開一間</button>
      <button class="link-btn" id="to-stages">先玩試玩關卡 →</button>
    </div>
  </section>`;
  wireMute();
  const nm = $('#nm'), keep = () => { me.name = nm.value.trim().slice(0, 10) || me.name; saveMe(); };
  nm.onchange = keep;
  $('#pav').onclick = () => { $('#javs').hidden = !$('#javs').hidden; };
  app.querySelectorAll('[data-av]').forEach(b => b.onclick = () => {
    me.av = +b.dataset.av; keep(); beep([580, 0, .05]);
    $('#pav').innerHTML = av(me.av);
    app.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  $('#bk').onclick = () => { keep(); home('hub'); };
  $('#to-make').onclick = () => { keep(); home('make'); };
  $('#to-stages').onclick = () => { keep(); home('stages'); };
  $('#jf').onsubmit = e => {
    e.preventDefault(); keep();
    const c = $('#cd').value.replace(/[０-９]/g, d => '０１２３４５６７８９'.indexOf(d)).trim();
    if (!/^\d{4}$/.test(c)) return toast('房號是 4 個數字');
    beep([520, 0]); join(c);
  };
  const cd = $('#cd'); if (cd && !code) cd.focus({ preventScroll: true });
}

function renderMake() {
  app.innerHTML = `${topbar('', meChip())}
  <div class="page-head"><h1>建立房間</h1><p>選好模式和題目，把 4 位數房號給同學</p></div>
  <section class="card stack">
    ${cfgHtml(mk)}
    <div><label>我要</label>${seg('want', [['play', '一起玩'], ['watch', '只當主持人']], v => v === mk.want)}</div>
    <button class="btn go wide" id="mk">開房間</button>
  </section>`;
  wireMute();
  $('#bk').onclick = () => home('hub');
  const set = c => { mk = c; store(LS, 'bb-mk', mk); renderMake(); };
  wireCfg(() => mk, set);
  app.querySelectorAll('[data-want]').forEach(b => b.onclick = () => set({ ...mk, want: b.dataset.want }));
  $('#mk').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.textContent = '開房間中…'; beep([520, 0]);
    try {
      const r = await fetch('/api/room', { method: 'POST', body: JSON.stringify(mk) }), j = await r.json();
      if (!r.ok) throw new Error(j.error);
      join(j.code, { hostKey: j.hostKey, want: mk.want });
    } catch (err) {
      toast(err.message && !/fetch|JSON/i.test(err.message) ? err.message : '連不上伺服器，再試一次');
      b.disabled = false; b.textContent = '開房間';
    }
  };
}

/* ---------- solo trial gameplay ---------- */
const norm = s => String(s).toLowerCase().replace(/[\s"'“”‘’;]+/g, '');
function gradeLocal(q, a) {
  const k = q.pub.k;
  if (k === 'choice' || k === 'line') return a === q.key ? 1 : 0;
  if (k === 'fill') return typeof a === 'string' && (q.accept || [norm(q.key)]).includes(norm(a.slice(0, 40))) ? 1 : 0;
  if (!Array.isArray(a)) return 0;
  if (k === 'order') return a.length === q.key.length && new Set(a).size === a.length && a.every((v, i) => q.pub.bank[v] === q.key[i]) ? 1 : 0;
  return q.key.filter((v, i) => a[i] === v).length / q.key.length;
}
function pointsLocal(frac, leftShare, last) {
  const p = frac === 1 ? 100 + Math.round(50 * Math.max(0, Math.min(1, leftShare))) : Math.max(0, Math.round(120 * (frac - 0.5)));
  return last ? p * 2 : p;
}
async function startSolo(stageIdx, btn) {
  const st = STAGES[stageIdx]; if (!st) return;
  if (btn) { btn.disabled = true; const g = btn.querySelector('.st-go'); if (g) g.textContent = '載入中…'; }
  beep([520, 0, .06]);
  try {
    const r = await fetch('/api/practice', { method: 'POST', body: JSON.stringify({ units: st.units, count: st.count }) });
    const j = await r.json();
    if (!r.ok || !j.qs || !j.qs.length) throw new Error(j.error || '載入題目失敗');
    solo = { stage: stageIdx, st, qs: j.qs, i: 0, score: 0, right: 0, streak: 0, bestStreak: 0, rev: null, log: [], total: 0 };
    setTheme('solo');
    soloQ();
  } catch (err) {
    toast(err.message && !/fetch|JSON/i.test(err.message) ? err.message : '連不上伺服器，再試一次');
    if (btn) { btn.disabled = false; renderStages(); }
  }
}
function soloHud() {
  const h = $('#hud'); if (!h || !solo) return;
  const last = solo.i === solo.qs.length - 1;
  const pct = Math.round(((solo.i + (solo.rev ? 1 : 0)) / solo.qs.length) * 100);
  h.innerHTML = `<div class="hud solo-hud">
    <div class="ht l"><div class="mates"><div class="mate is-me">${av(me.av)}<span>${esc(me.name)}</span><em class="me-tag">你</em></div></div><div class="pts">${solo.score}</div></div>
    <div class="mid" id="mid"><b id="sec">${solo.rev ? '✓' : ''}</b><small>${last ? '最後一題 ×2' : `第 ${solo.i + 1} / ${solo.qs.length} 題`}</small></div>
    <div class="solo-right">${solo.streak >= 2 ? `<span class="streak-pill">🔥 連對 ${solo.streak}</span>` : `<span class="stage-pill">${esc(solo.st.title)}</span>`}<button class="pill-btn sm" id="sq">結束</button></div>
  </div>
  <div class="tug solo-bar" style="margin-top:10px"><i style="width:${pct}%"></i></div>`;
  $('#sq').onclick = () => home('stages');
}
function soloQ() {
  const cur = solo.qs[solo.i], q = cur.pub;
  solo.rev = null;
  solo.total = q.sec * 1000;
  until = performance.now() + solo.total;
  sent = false;
  mine = initMine(q);
  scrollTo(0, 0);
  app.innerHTML = `${HUD}<section class="card stack pop-in"><div class="q-meta"><span class="unit-tag">${UNITS[q.unit]}</span><span class="muted small">速度越快加分越多，時間歸零仍可作答</span></div><div class="q">${q.q}</div><div id="an"></div><div id="ft"></div></section>`;
  soloHud(); tick(); body(); foot();
  beep([660, 0], [880, .09]);
  if (q.k === 'fill') $('#fi').focus({ preventScroll: true });
}
function soloSubmit() {
  if (!solo || solo.rev || !full()) return;
  const cur = solo.qs[solo.i], last = solo.i === solo.qs.length - 1;
  const left = Math.max(0, until - performance.now());
  const frac = gradeLocal(cur, mine);
  const gain = pointsLocal(frac, left / solo.total, last);
  const ok = frac === 1;
  solo.score += gain;
  if (ok) { solo.right++; solo.streak++; solo.bestStreak = Math.max(solo.bestStreak, solo.streak); }
  else solo.streak = 0;
  solo.rev = { ok, frac, gain, key: cur.key, why: cur.why };
  solo.log.push({ q: cur.pub, key: cur.key, why: cur.why, ok, gain, mine });
  ok ? beep([660, 0], [880, .1], [1100, .2, .2]) : beep([260, 0, .2]);
  soloReveal();
}
function soloReveal() {
  const r = solo.rev, cur = solo.qs[solo.i], isLast = solo.i === solo.qs.length - 1;
  const head = r.ok ? `<div class="res good">答對了！${solo.streak >= 2 ? `<span class="res-sub">🔥 連對 ${solo.streak}</span>` : ''}<b>+${r.gain}</b></div>`
    : r.gain ? `<div class="res part">對了一部分<b>+${r.gain}</b></div>`
    : `<div class="res">這題沒答對，看看解析<b>+0</b></div>`;
  app.innerHTML = `${HUD}<section class="card stack pop-in">${head}<div class="why">${r.why}</div><button class="btn go wide" id="snx">${isLast ? '看本關成績' : '下一題 →'}</button><div class="q">${cur.pub.q}</div><div id="an"></div></section>`;
  soloHud();
  body($('#an'), cur.pub, { key: r.key }, mine);
  $('#snx').onclick = () => {
    if (isLast) soloEnd();
    else { solo.i++; soloQ(); }
  };
}
function soloEnd() {
  const n = solo.qs.length, right = solo.right;
  const stars = right === n ? 3 : right / n >= 0.6 ? 2 : right > 0 ? 1 : 0;
  const prev = soloRec[solo.st.id] || { stars: 0, best: 0 };
  const isNewBest = solo.score > prev.best;
  soloRec[solo.st.id] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, solo.score) };
  saveSolo();
  stars >= 2 ? beep([523, 0], [659, .12], [784, .24], [1046, .36, .4]) : beep([523, 0], [440, .15, .25]);
  const title = stars === 3 ? '完美通關！' : stars === 2 ? '表現超棒！' : stars === 1 ? '順利完成！' : '差一點，再試一次！';
  const next = STAGES[solo.stage + 1];
  const miss = solo.log.filter(x => !x.ok).length;
  scrollTo(0, 0);
  app.innerHTML = `${topbar(solo.st.title)}
  <div class="win solo-win">
    <div class="win-av">${av(me.av)}</div>
    ${starsHtml(stars, true)}
    <h1>${title}</h1>
    <p>${esc(solo.st.title)}${isNewBest ? '・✨ 新紀錄！' : ''}</p>
  </div>
  <section class="card">
    <div class="stat-grid">
      <div><b>${solo.score}</b><span>總分</span></div>
      <div><b>${right} / ${n}</b><span>答對題數</span></div>
      <div><b>${solo.bestStreak}</b><span>最高連對</span></div>
    </div>
  </section>
  <section class="card stack">
    ${next ? `<button class="btn go wide" id="snext">挑戰下一關：${esc(next.title)} →</button>` : ''}
    <button class="btn ${next ? 'ghost' : 'go'} wide" id="sagain">再玩一次</button>
    <div class="row2"><button class="btn ghost wide sm" id="sstages">選其他關卡</button><button class="btn ghost wide sm" id="shome">回首頁對戰</button></div>
  </section>
  <section class="card"><details class="top"><summary>${miss ? `看看沒答對的 ${miss} 題` : '全部答對！回顧這關題目'}</summary>${solo.log.map((x, i) => (x.ok && miss) ? '' : `<details data-n="${i}"><summary><span class="m${x.ok ? ' g' : ''}">${x.ok ? '✓' : '✗'}</span>第 ${i + 1} 題</summary><div class="stack"><div class="q">${x.q.q}</div><div data-rv="${i}"></div><div class="why">${x.why}</div></div></details>`).join('')}</details></section>`;
  wireMute();
  solo.log.forEach((x, i) => { const el = app.querySelector(`[data-rv="${i}"]`); if (el) body(el, x.q, { key: x.key }, x.mine); });
  $('#bk').onclick = () => home('hub');
  if (next) $('#snext').onclick = () => startSolo(solo.stage + 1);
  $('#sagain').onclick = () => startSolo(solo.stage);
  $('#sstages').onclick = () => home('stages');
  $('#shome').onclick = () => home('hub');
}

/* ---------- multiplayer screens ---------- */
const my = () => S ? (S.players.find(p => p.pid === S.you) || { team: -1 }) : { team: -1 };
const isBoss = () => S && S.boss === S.you, team = t => S.players.filter(p => p.team === t);
/* Your own team is always shown on the left (orange swaps left when you are on team 1). */
const sides = () => my().team === 1 ? [1, 0] : [0, 1];
let key = '', mine = null, sent = false;
function draw(old) {
  solo = null;
  setTheme(S.mode === 'boss' ? 'boss' : my().team === 1 ? 'flip' : 'normal');
  crowdBar();
  const k = S.phase + S.round;
  if (S.phase === 'lobby') { key = k; return lobby(old); }
  if (k !== key) {
    key = k; scrollTo(0, 0);
    if (S.phase === 'ready') { count3(); beep([440, 0], [440, 1], [440, 2]); }
    if (S.phase === 'q') { mine = null; hintSeen = 0; sent = !!my().done; question(); beep([660, 0], [880, .1]); }
    if (S.phase === 'reveal') { reveal(); const r = S.rev.res[S.you]; if (r) r.ok ? beep([660, 0], [880, .1], [1100, .2, .2]) : beep([260, 0, .2]); }
    if (S.phase === 'end') { end(!old || old.phase !== 'reveal'); }
  } else if (S.phase === 'end') end(true);
  hud(); tick();
}
const person = (p, kick) => `<div class="who${p.on ? '' : ' off'}${p.pid === S.you ? ' is-me' : ''}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}<span class="tag">${[p.pid === S.you && '你', p.host && '房主', !p.on && '離線'].filter(Boolean).join('・')}</span></span>${kick && p.pid !== S.you ? `<button class="x" data-kick="${p.pid}" aria-label="請 ${esc(p.name)} 離開">✕</button>` : ''}</div>`;
function lobby() {
  const m = my(), boss = isBoss(), kick = !!m.host, raid = S.mode === 'boss', ok = team(0).some(p => p.on) && (raid || team(1).some(p => p.on)), w = team(-1), bossP = S.players.find(p => p.pid === S.boss);
  app.innerHTML = `<div class="code"><span>房號</span><b>${S.code}</b><div class="code-acts"><button class="btn ghost sm" id="cp">複製邀請網址</button>${muteBtn()}</div></div>
  <div class="sides${raid ? ' solo-side' : ''}">${sides().filter(t => S.cap[t]).map(t => `<section class="side t${t}"><h2><span>${teamName(t)}</span>${m.team === t ? '<small class="you-pill">我方</small>' : ''}</h2>${team(t).map(p => person(p, kick)).join('')}${team(t).length < S.cap[t] ? `<button class="slot" data-to="${t}"${m.team === t ? ' disabled' : ''}>${m.team === t ? '等隊友加入' : '坐這裡'}</button>` : ''}</section>`).join('')}${raid ? `<section class="side foe-side"><h2><span>會遇到</span></h2><div class="foe-list">${S.units.map(u => `<div>${bossArt(u)}<span>${BOSSES[u].name}</span></div>`).join('')}</div></section>` : ''}</div>
  ${w.length || m.team >= 0 ? `<section class="card"><div class="row"><b>觀戰</b>${m.team >= 0 ? '<button class="btn ghost sm" data-to="-1">我要觀戰</button>' : ''}${quietBtn()}</div>${w.map(p => person(p, kick)).join('')}</section>` : ''}
  <section class="card stack">${cfgHtml(S, !boss)}
  ${boss ? `<button class="btn go wide" id="st"${ok ? '' : ' disabled'}>${ok ? (raid ? '挑戰魔王' : '開始對戰') : raid ? '要有人上場才能開始' : '兩隊都要有人才能開始'}</button>` : `<p class="muted" style="text-align:center;font-weight:700">等 ${esc(bossP ? bossP.name : '房主')} 按開始…</p>`}
  <button class="btn ghost wide sm" id="lv">離開房間</button></section>${emos()}`;
  wireMute();
  wireCfg(() => ({ mode: S.mode, units: S.units, count: S.count }), c => { if (c.units.length) send({ t: 'cfg', ...c }); });
  app.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { const to = +b.dataset.to; room.want = to < 0 ? 'watch' : 'play'; store(SS, 'bb-room-' + room.code, room); send({ t: 'team', to }); });
  app.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => send({ t: 'kick', pid: +b.dataset.kick }));
  if ($('#st')) $('#st').onclick = () => send({ t: 'start' });
  $('#lv').onclick = leave; wireEmos(); wireQuiet();
  $('#cp').onclick = async () => { const u = `${location.origin}/?r=${S.code}`; try { await navigator.clipboard.writeText(u); toast('已複製：' + u); } catch { toast(u); } };
}
function leave() { const c = room && room.code; if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'leave' })); const w = ws; ws = null; if (w) w.onclose = w.onmessage = null; store(SS, 'bb-room-' + c, null); drop(); home('hub'); }
const emos = () => my().team < 0 ? '' : `<div class="emos">${EMO.map((e, i) => `<button data-e="${i}">${e}</button>`).join('')}</div>`;
const wireEmos = () => app.querySelectorAll('[data-e]').forEach(b => b.onclick = () => send({ t: 'emo', e: +b.dataset.e }));
function bubble(m) { const el = app.querySelector(`[data-p="${m.pid}"]`); if (!el) return; el.querySelectorAll('.bub').forEach(x => x.remove()); const b = document.createElement('div'); b.className = 'bub'; b.textContent = EMO[m.e]; el.append(b); setTimeout(() => b.remove(), 1800); }

const HUD = '<div id="hud"></div>';
/* HP is drawn at its old value first and then moved, so a hit is visible. */
let shown = null;
const mate = p => `<div class="mate${p.on ? '' : ' off'}${p.pid === S.you ? ' is-me' : ''}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}</span>${p.pid === S.you ? '<em class="me-tag">你</em>' : ''}${p.done ? '<i class="ck" title="好了">✓</i>' : ''}${p.role && S.mode === '2v2' ? `<em class="role" title="${ROLE[p.role][1]}">${ROLE[p.role][0]}</em>` : ''}</div>`;
const hpBar = (t, cls) => `<div class="hp ${cls}"><i data-hp="${t}" style="width:${100 * (shown ? shown[t] : S.teams[t]) / S.max[t]}%"></i></div>`;
function hud() {
  const h = $('#hud'); if (!h || !S) return;
  const [L, R] = sides(), raid = S.mode === 'boss', last = S.round === S.count - 1, mid = '<div class="mid" id="mid"><b id="sec"></b><small></small></div>';
  if (raid) hudBoss(h, mid);
  else {
    const side = (t, pos) => `<div class="ht t${t} ${pos}"><div class="mates">${team(t).map(mate).join('')}</div>${S.max ? '' : `<div class="pts">${S.teams[t]}</div>`}</div>`;
    if (!h.firstChild) h.innerHTML = `<div class="hud"><div id="h0"></div>${mid}<div id="h1"></div></div>${S.max ? `<div class="hps"><div class="hpc t${L}"><b data-n="${L}"></b>${hpBar(L, 't' + L)}</div><div class="hpc r t${R}"><b data-n="${R}"></b>${hpBar(R, 'r t' + R)}</div></div>` : '<div class="tug"><i></i></div>'}`;
    $('#h0').innerHTML = side(L, 'l'); $('#h1').innerHTML = side(R, 'r');
    const a = S.teams[L], b = S.teams[R], share = a + b ? 50 + 45 * (a - b) / Math.max(150, a + b) : 50;
    requestAnimationFrame(() => { const i = h.querySelector('.tug i'); if (i) i.style.width = share + '%'; });
  }
  if (S.max) {
    const to = [...S.teams];
    h.querySelectorAll('[data-n]').forEach(b => { b.textContent = to[+b.dataset.n]; });
    requestAnimationFrame(() => requestAnimationFrame(() => h.querySelectorAll('[data-hp]').forEach(i => { const v = to[+i.dataset.hp] / S?.max?.[+i.dataset.hp]; if (v >= 0) { i.style.width = 100 * v + '%'; i.classList.toggle('low', v <= .3); } })));
    shown = to;
  }
  $('#mid small').textContent = last ? '最後一題 ×2' : `第 ${S.round + 1} / ${S.count} 題`;
  const wt = $('#wait'); if (wt) wt.textContent = waitText();
  hints();
}
function hudBoss(h, mid) {
  const b = BOSSES[S.foe];
  if (!h.firstChild) h.innerHTML = `<div class="foe"><div id="foe-art">${bossArt(S.foe)}</div><div class="foe-r"><div class="foe-n"><b>${b.name}</b><span id="foe-tag"></span><em id="foe-hp"></em></div>${hpBar(1, 'big')}</div>${mid}</div><div class="party"><div class="mates" id="h0"></div><div class="party-hp"><span id="our-hp"></span>${hpBar(0, 'ours')}</div></div>`;
  h.querySelector('.boss-art').classList.toggle('rage', S.rage);
  h.querySelector('.boss-art').classList.toggle('down', S.teams[1] === 0);
  $('#foe-tag').textContent = S.teams[1] === 0 ? '倒下了' : S.phase === 'q' && S.charge ? '正在蓄力！' : S.rage ? '生氣了' : '';
  $('#foe-hp').textContent = `${S.teams[1]} / ${S.max[1]}`;
  $('#our-hp').textContent = `隊伍體力 ${S.teams[0]}`;
  $('#h0').innerHTML = team(0).map(mate).join('');
}

/* ---------- helping a teammate ---------- */
let hintSeen = 0;
const helpful = () => S.phase === 'q' && my().team >= 0 && team(my().team).some(p => p.pid !== S.you && p.on && !p.done);
function hints() {
  const el = $('#hints'); if (!el || S.phase !== 'q') return;
  const l = S.hints || [], of = h => S.players.find(p => p.pid === h.pid) || { name: '隊友', av: 0, team: 0 };
  el.innerHTML = l.map(h => { const p = of(h); return `<div class="hintb${h.pid === S.you ? ' own' : ''}${my().team < 0 ? ' t' + p.team : ''}">${av(p.av)}<p><b>${h.pid === S.you ? '你' : esc(p.name)}</b>${h.show ? '的答案：' : '：'}${esc(h.txt)}</p></div>`; }).join('');
  if (l.length > hintSeen && l[l.length - 1].pid !== S.you) beep([740, 0, .07], [990, .08, .1]);
  hintSeen = l.length;
  const box = $('#help'); if (box) box.hidden = !helpful();
}
function helpBox() {
  return S.mode === '1v1' ? '' : `<form id="help" class="help"${helpful() ? '' : ' hidden'}><b>隊友還在想，幫他一下</b><div class="help-row"><input type="text" id="ht" maxlength="40" autocomplete="off" placeholder="打一句提示，例如：i 從 0 開始" aria-label="給隊友的提示"><button class="btn sm">送出</button></div><button type="button" class="btn ghost sm" id="hs">給隊友看我的答案</button></form>`;
}
function wireHelp() {
  const f = $('#help'); if (!f) return; let n = 3;
  f.onsubmit = e => { e.preventDefault(); const i = $('#ht'), txt = i.value.trim(); if (!txt) return; send({ t: 'hint', r: S.round, txt }); i.value = ''; if (!--n) f.querySelector('.help-row').innerHTML = '<span class="hint">提示用完了（一題 3 句）</span>'; };
  $('#hs').onclick = e => { send({ t: 'hint', r: S.round, show: true }); e.currentTarget.disabled = true; e.currentTarget.textContent = '給他看了'; };
}

/* ---------- people watching: messages and emojis in the bottom-right corner ---------- */
function feed(m) {
  const f = $('#feed'), d = document.createElement('div'); d.className = 'say';
  d.innerHTML = `${av(m.av)}<p><b>${esc(m.name)}</b>${esc(m.txt)}</p>`; f.append(d);
  while (f.children.length > 4) f.firstChild.remove();
  setTimeout(() => d.classList.add('bye'), my().team < 0 ? 14000 : 8000); setTimeout(() => d.remove(), my().team < 0 ? 14500 : 8500);
}
function float(m) {
  const f = $('#floats'); if (f.children.length > 24 || !CHEER[m.e]) return;
  const d = document.createElement('div'); d.textContent = CHEER[m.e]; d.style.right = 4 + Math.random() * 74 + 'px'; d.style.setProperty('--sway', (Math.random() * 40 - 20 | 0) + 'px');
  f.append(d); setTimeout(() => d.remove(), 2600);
}
/* Lives outside #app, so typing is not interrupted when the screen redraws. */
function crowdBar() {
  const b = $('#bar'), on = !!S && my().team < 0; b.hidden = !on; document.documentElement.classList.toggle('watching', on); if (!on) return;
  if (!b.firstChild) {
    b.innerHTML = `<div class="cheers">${CHEER.map((e, i) => `<button type="button" data-ch="${i}" aria-label="送出 ${e}">${e}</button>`).join('')}</div><div class="bar-row"><input type="text" id="bi" maxlength="40" autocomplete="off" aria-label="觀戰留言"><button class="btn sm">送出</button></div>`;
    b.querySelectorAll('[data-ch]').forEach(x => x.onclick = () => send({ t: 'cheer', e: +x.dataset.ch }));
    let at = 0;
    b.onsubmit = e => { e.preventDefault(); const i = $('#bi'), txt = i.value.trim(); if (!txt) return; if (Date.now() - at < 1300) return toast('慢一點，一句一句來'); at = Date.now(); send({ t: 'say', txt }); i.value = ''; };
  }
  b.querySelectorAll('button,input').forEach(x => { x.disabled = S.quiet; });
  $('#bi').placeholder = S.quiet ? '房主關掉了觀戰留言' : S.phase === 'q' ? '選手揭曉後才看得到' : '說點什麼…';
}
const quietBtn = () => isBoss() && (S.quiet || team(-1).some(p => p.on && p.pid !== S.you)) ? `<button class="btn ghost sm" id="qt">${S.quiet ? '開啟觀戰留言' : '關掉觀戰留言'}</button>` : '';
const wireQuiet = () => { const b = $('#qt'); if (b) b.onclick = () => send({ t: 'quiet', on: !S.quiet }); };

function waitText() { const l = S.players.filter(p => p.team >= 0 && p.on && !p.done && p.pid !== S.you); return l.length ? `還在想：${l.map(p => p.name).join('、')}` : '大家都好了'; }
function tick() {
  const s = $('#sec'); if (!s || (!S && !solo)) return;
  if (solo && solo.rev) return;
  if (!solo && S.phase === 'reveal') { s.textContent = '✓'; $('#mid').classList.remove('hot'); return; }   // no clock while reading the answer
  const n = Math.max(0, Math.ceil((until - performance.now()) / 1000));
  if (s.textContent !== String(n)) {
    s.textContent = n;
    const hot = solo ? (n <= 5 && n > 0) : (S.phase === 'q' && n <= 5);
    $('#mid').classList.toggle('hot', hot);
    if (!solo && hot && n && !sent && my().team >= 0) beep([980, 0, .05]);
  }
}
setInterval(() => { tick(); const c = $('#c3'); if (c && S) c.textContent = Math.max(1, Math.min(5, Math.ceil((until - performance.now()) / 1000))); }, 150);

function count3() {
  shown = null;
  const p1 = p => `<div class="vs-p">${av(p.av)}<span>${esc(p.name)}${p.pid === S.you ? '（你）' : ''}</span></div>`;
  app.innerHTML = S.mode === 'boss'
    ? `<div class="count"><div class="entry">${bossArt(S.foe)}<h1>${BOSSES[S.foe].name}</h1><p>「${BOSSES[S.foe].say}」</p></div><b id="c3">5</b><div class="vs party-row">${team(0).map(p1).join('')}</div></div>`
    : `<div class="count"><div class="vs">${sides().map(t => `<div class="vs-t t${t}"><h2>${teamName(t)}</h2>${team(t).map(p1).join('')}</div>`).join('')}</div><b id="c3">3</b><span class="vs-rule">${RULE[S.mode]}</span></div>`;
}

/* ---------- shared question renderer (multiplayer + solo) ---------- */
const HOW = { choice: '選好答案後，按「確認送出」', line: '點出那一行後，按「確認送出」', fill: '打好答案後，按「確認送出」', table: '把每個「?」都點完，再按「確認送出」', sort: '每一個都選好，再按「確認送出」', order: '照順序排好，再按「確認送出」（點錯可以點回來）' };
const initMine = q => q.k === 'table' ? Array(q.rows.flat().filter(c => c === null).length).fill(null) : q.k === 'sort' ? q.items.map(() => null) : q.k === 'order' ? [] : q.k === 'fill' ? '' : null;
const activeQ = () => solo ? solo.qs[solo.i].pub : S.q;
function question() {
  const q = S.q, play = my().team >= 0;
  const role = my().role, duty = !play ? '' : S.mode === '2v2' ? { a: '⚔️ 這題你是攻擊手：答對就扣對手的血', d: '🛡️ 這題你是守護者：答對就擋掉一半傷害', ad: '⚔️🛡️ 這題你一個人：又攻又守' }[role] || '' : S.mode === 'boss' && S.charge ? '魔王在蓄力！全部答對就能打斷牠，答錯傷害兩倍' : '';
  app.innerHTML = `${HUD}<section class="card stack pop-in"><div class="q-meta"><span class="unit-tag">${UNITS[q.unit]}</span></div>${duty ? `<p class="duty${S.mode === 'boss' ? ' warn' : ''}">${duty}</p>` : ''}<div class="q">${q.q}</div><div id="hints" aria-live="polite"></div><div id="an"></div><div id="ft"></div></section>`;
  mine = initMine(q);
  body(); foot();
  if (q.k === 'fill' && play && !sent) $('#fi').focus({ preventScroll: true });
}
function foot() {
  const q = activeQ(), f = $('#ft');
  if (!solo) {
    const play = my().team >= 0;
    if (!play) { f.innerHTML = '<p class="hint">你在觀戰</p>'; return; }
    if (sent) { f.innerHTML = `<p class="hint" style="text-align:center">送出了。<span id="wait">${esc(waitText())}</span></p>${helpBox()}`; wireHelp(); return; }
  }
  f.innerHTML = `<p class="hint">${HOW[q.k]}</p><button class="btn go wide" id="ok" style="margin-top:8px">確認送出</button>`;
  ready(); $('#ok').onclick = submit;
}
const full = () => { const q = activeQ(), k = q.k; return k === 'choice' || k === 'line' ? mine !== null : k === 'fill' ? !!mine.trim() : k === 'order' ? mine.length === q.n : mine.every(v => v !== null); };
const ready = () => { const b = $('#ok'); if (b) b.disabled = !full(); };
function submit() {
  if (solo) return soloSubmit();
  if (sent || S.phase !== 'q' || !full()) return;
  if (!ws || ws.readyState !== 1) return toast('還沒連上，等一下再按');
  sent = true; send({ t: 'ans', r: S.round, a: mine }); beep([520, 0, .06]); body(); foot();
}

/* Draws the answer area. `rv` = {key} when the answer is out (reveal and the review list). */
function body(el = $('#an'), q = activeQ(), rv = null, a = mine) {
  const lock = !!rv || (solo ? !!solo.rev : (sent || my().team < 0)), dis = lock ? ' disabled' : '', live = !lock;
  const mark = (i, sel) => rv ? (i === rv.key ? ' ok' : sel ? ' no' : '') : sel ? ' mine' : '';
  if (q.k === 'choice') el.innerHTML = `<div class="opts">${q.o.map((o, i) => `<button class="opt${mark(i, a === i)}" data-i="${i}" aria-pressed="${!rv && a === i}"${dis}><span class="opt-k">${LETTERS[i] || i + 1}</span><span class="opt-v">${o}</span></button>`).join('')}</div>`;
  if (q.k === 'line') el.innerHTML = `<div class="code-lines">${q.lines.map((o, i) => `<button class="ln${mark(i, a === i)}" data-i="${i}" aria-pressed="${!rv && a === i}"${dis}><span class="ln-no">${i + 1}</span><span class="ln-txt">${esc(o)}</span></button>`).join('')}</div>`;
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
  if (live) el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { mine = +b.dataset.i; el.querySelectorAll('[data-i]').forEach(x => { const on = x === b; x.classList.toggle('mine', on); x.setAttribute('aria-pressed', on); }); ready(); });
}

/* ---------- reveal ---------- */
function reveal() {
  const r = S.rev, m = my(), x = r.res[S.you], play = m.team >= 0, boss = isBoss();
  const head = play ? (x && x.ok ? `<div class="res good">答對了！<b>+${x.gain}</b></div>` : x && x.gain ? `<div class="res part">對了一部分<b>+${x.gain}</b></div>` : `<div class="res">${x && x.ms !== null ? '這題沒答對' : '時間到'}<b>+0</b></div>`)
    : `<div class="row">${S.players.filter(p => p.team >= 0).map(p => `<span><b>${esc(p.name)}</b> ${r.res[p.pid] && r.res[p.pid].ok ? '答對' : '沒答對'} +${r.res[p.pid] ? r.res[p.pid].gain : 0}</span>`).join('・')}</div>`;
  app.innerHTML = `${HUD}${battle(r.hit)}<section class="card stack pop-in">${head}${r.helped.includes(S.you) ? '<p class="duty">助攻成功！隊友看了你的提示後答對了</p>' : ''}<div class="why">${r.why}</div>${play || boss ? `<button class="btn go wide" id="nx">${play ? '看懂了' : r.over ? '看結果' : '下一題'}</button>` : ''}<div class="q">${S.q.q}</div><div id="an"></div></section>${quietBtn() ? `<div class="emos">${quietBtn()}</div>` : ''}${emos()}`;
  body($('#an'), S.q, { key: r.key }, mine);
  if ($('#nx')) $('#nx').onclick = e => { send({ t: 'next', r: S.round }); e.currentTarget.disabled = true; e.currentTarget.textContent = '等其他人…'; };
  wireEmos(); wireQuiet();
}

/* What this round's answers did to the HP bars. */
function battle(h) {
  if (!h) return '';
  const num = n => n ? '−' + n : '0', bit = (t, c = '') => `<span class="${c}">${t}</span>`;
  if (S.mode === 'boss') return `<section class="fight pop-in"><div class="blow t0"><b>${num(h.dmg)}</b><p>${h.dmg ? '打中魔王' : '沒打中魔王'}${h.combo ? bit(`全員答對 +${h.combo}`, 'plus') : ''}${h.broke ? bit('打斷蓄力 +40', 'plus') : ''}</p></div><div class="blow foe-b"><b>${num(h.hurt)}</b><p>${S.teams[1] === 0 ? '魔王倒下，沒有反擊' : h.hurt ? '被魔王反擊' : '沒有受傷'}</p></div></section>`;
  return `<section class="fight pop-in">${sides().map(t => { const x = h.sides[t]; return `<div class="blow t${t}"><b>${num(x.dmg)}</b><p>${teamName(t)}${x.dmg ? '打中對手' : '沒打中'}${x.blocked ? bit('被擋掉一半', 'minus') : ''}${x.combo ? bit(team(t).length > 1 ? `合體技 +${x.combo}` : `單人加成 +${x.combo}`, 'plus') : ''}</p></div>`; }).join('')}</section>`;
}

/* ---------- end ---------- */
function end(quiet) {
  const m = my(), w = S.win, raid = S.mode === 'boss', boss = isBoss(), log = S.logs[S.you] || [], played = log.length > 0, won = played && m.team === w;
  if (!quiet && played) { if (raid) { if (won) { slain[S.foe] = 1; store(LS, 'bb-boss', slain); } } else { me.games++; if (won) me.wins++; saveMe(); } won ? beep([523, 0], [659, .12], [784, .24], [1046, .36, .4]) : beep([523, 0], [440, .15, .25]); }
  const right = log.filter(x => x.ok).length, fast = Math.min(...log.filter(x => x.ok).map(x => x.ms));
  const miss = S.review.filter(x => x.ok === false).length, open = [...app.querySelectorAll('details[open]')].map(d => d.dataset.n === undefined ? 'top' : +d.dataset.n);
  const title = raid ? (w === 0 ? `打倒${BOSSES[S.foe].name}了！` : S.teams[0] ? `${BOSSES[S.foe].name}逃走了` : '隊伍倒下了') : '';
  app.innerHTML = `<div class="win">${raid ? bossArt(S.foe, w === 0 ? 'down' : 'rage') : ''}<h1>${raid ? title : w < 0 ? '平手！' : !played ? teamName(w) + '獲勝' : won ? '你們贏了！'.replace('你們', S.mode === '1v1' ? '你' : '你們') : '差一點，再來！'}</h1>
   ${played ? `<p style="font-weight:700">答對 ${right} / ${log.length} 題${right ? `，最快 ${(fast / 1000).toFixed(1)} 秒` : ''}</p>` : ''}</div>
  <div class="sides${raid ? ' one' : ''}">${sides().filter(t => S.cap[t]).map(t => `<section class="side t${t}"><h2><span>${teamName(t)}</span>${m.team === t ? '<small class="you-pill">我方</small>' : ''}</h2><div class="fin">${S.teams[t]}<small>${S.max ? (raid ? `體力・魔王剩 ${S.teams[1]}` : '剩下的血') : '分'}</small></div>${S.combos && S.combos[t] && (raid ? team(0).length > 1 : team(t).length > 1) ? `<p class="feat">${raid ? '全員答對' : '合體技'} ${S.combos[t]} 次</p>` : ''}${team(t).map(p => `<div class="who${p.on ? '' : ' off'}${p.pid === S.you ? ' is-me' : ''}" data-p="${p.pid}">${av(p.av)}<span>${esc(p.name)}<span class="tag">${p.pid === S.you ? '你・' : ''}答對 ${p.right} 題・${p.score} 分${p.assist ? `・助攻 ${p.assist}` : ''}</span></span></div>`).join('')}</section>`).join('')}</div>
  <section class="card stack">${boss ? `<button class="btn go wide" id="ag">${raid ? '再打一次' : '再來一場'}</button><button class="btn ghost wide" id="lb">換隊伍或題目</button>` : '<p class="muted" style="text-align:center;font-weight:700">等房主開下一場…</p>'}<button class="btn ghost wide sm" id="lv">離開房間</button></section>
  <section class="card"><details class="top"${open.includes('top') ? ' open' : ''}><summary>${played ? (miss ? `看看沒答對的 ${miss} 題` : '全部答對！看看題目') : '這場的題目'}</summary>${S.review.map((x, i) => (x.ok && miss) ? '' : `<details data-n="${i}"${open.includes(i) ? ' open' : ''}><summary>${x.ok === null ? '' : `<span class="m${x.ok ? ' g' : ''}">${x.ok ? '✓' : '✗'}</span>`}第 ${i + 1} 題</summary><div class="stack"><div class="q">${x.q.q}</div><div data-rv="${i}"></div><div class="why">${x.why}</div></div></details>`).join('')}</details></section>${emos()}`;
  S.review.forEach((x, i) => { const el = app.querySelector(`[data-rv="${i}"]`); if (el) body(el, x.q, { key: x.key }, null); });
  if (boss) { $('#ag').onclick = () => send({ t: 'start' }); $('#lb').onclick = () => send({ t: 'lobby' }); }
  $('#lv').onclick = leave; wireEmos();
}

/* ---------- start ---------- */
const link = new URLSearchParams(location.search).get('r'), now = store(SS, 'bb-now');
if (link) history.replaceState(null, '', '/');
if (/^\d{4}$/.test(link || '')) home('join', link);
else home('hub');
if (now && !link) join(now);
