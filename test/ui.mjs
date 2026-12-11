// Drives two real browser pages through solo trial + a whole multiplayer match by clicking. Usage: node test/ui.mjs <screenshot dir>
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const OUT = process.argv[2], BASE = process.env.BASE || 'http://localhost:8787', sleep = ms => new Promise(r => setTimeout(r, ms));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-'));
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=9333', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
const errs = [], over = new Set();
async function page(w, h, mobile) {
  let t; for (let i = 0; i < 40 && !t; i++) { try { t = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(t.webSocketDebuggerUrl), wait = {}; let n = 0; await new Promise(r => ws.onopen = r);
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait[m.id](m.result || m); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const cmd = (method, params = {}) => new Promise(r => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  const p = { ev: async x => (await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.value, go: async u => { await cmd('Page.navigate', { url: u }); await sleep(900); },
    shot: async (name, full) => { const wide = await p.ev('document.documentElement.scrollWidth-innerWidth'); if (wide > 0) over.add(name + ':' + wide); const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); },
    click: s => p.ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(!b||b.disabled)return false;b.click();return true})()`),
    until: async (x, what) => { for (let i = 0; i < 400; i++) { if (await p.ev(x)) return; await sleep(100); } throw new Error('timeout ' + what + ' / ' + await p.ev('document.body.innerText.slice(0,300)')); } };
  return p;
}
const ANSWER = `(()=>{const q=activeQ(),c=s=>document.querySelectorAll(s),ok=document.querySelector('#ok');
 if(!ok||!ok.disabled)throw new Error('confirm button should start disabled for '+q.k);
 if(q.k==='choice'||q.k==='line'){const items=c('[data-i]');items[0].click();if(!solo&&sent)throw new Error('submitted without confirm for '+q.k);if(items.length>1)items[1].click();items[Math.random()*items.length|0].click();}
 if(q.k==='fill'){const f=document.querySelector('#fi');f.value='4';f.oninput()}
 if(q.k==='table')c('[data-c]').forEach(b=>{b.click();if(Math.random()<.5)b.click()});
 if(q.k==='sort')q.items.forEach((_,i)=>c('[data-s="'+i+'"]')[Math.random()*q.cats.length|0].click());
 if(q.k==='order')for(let i=0;i<q.n;i++)document.querySelector('[data-b]:not(.used)').click();
 if(ok.disabled)throw new Error('send stays disabled for '+q.k);
 ok.click();return q.k})()`;
try {
  const a = await page(390, 844, true), b = await page(1100, 800, false);
  // 1. Landing Hub (mobile + desktop)
  await a.go(BASE); await a.click('[data-av="0"]'); await a.ev(`document.querySelector('#nm').value='小藍';document.querySelector('#nm').onchange()`); await sleep(150);
  await a.shot('01-home');
  await b.go(BASE); await b.click('[data-av="1"]'); await b.ev(`document.querySelector('#nm').value='阿橘';document.querySelector('#nm').onchange()`); await sleep(150);
  await b.shot('01-home-wide');

  // 2. Solo Trial Stage (complete a 5-question stage end-to-end)
  await a.click('[data-go="stages"]'); await a.until(`!!document.querySelector('[data-stage="0"]')`, 'stages'); await sleep(150);
  await a.shot('s1-stages');
  await a.click('[data-stage="0"]'); await a.until(`!!solo && !!document.querySelector('#ok')`, 'solo q0'); await sleep(200);
  await a.shot('s2-solo-q');
  for (let i = 0; i < 5; i++) {
    await a.until(`solo && solo.i === ${i} && !solo.rev && !!document.querySelector('#ok')`, 'solo q ' + i);
    await a.ev(ANSWER);
    await a.until(`solo && solo.rev && !!document.querySelector('#snx')`, 'solo reveal ' + i);
    if (i === 0) { await sleep(150); await a.shot('s3-solo-reveal'); }
    await a.click('#snx');
  }
  await a.until(`!!document.querySelector('#sagain')`, 'solo end'); await sleep(350);
  await a.shot('s4-solo-end', true);
  await a.click('#shome'); await a.until(`!!document.querySelector('[data-go="make"]')`, 'back to hub');

  // 3. Multiplayer create + join + full 8-round match
  await a.click('[data-go="make"]'); await a.until(`!!document.querySelector('#mk')`, 'make page');
  await a.click('[data-unit="2"]'); await sleep(100); await a.click('[data-count="8"]'); await sleep(100); await a.shot('02-make');
  await a.click('#mk'); await a.until(`!!document.querySelector('.code b')`, 'lobby');
  const code = await a.ev('S.code');
  await b.go(BASE + '/?r=' + code); await b.until(`!!document.querySelector('#jo')`, 'join page');
  await b.ev(`document.querySelector('#nm').value='阿橘';document.querySelector('#nm').onchange()`); await b.click('#pav'); await b.click('[data-av="1"]'); await sleep(100); await b.shot('02-join-wide');
  await b.click('#jo'); await a.until(`S&&S.players.length===2`, 'second player'); await sleep(200); await b.click('[data-e="0"]'); await sleep(250);
  if (!(await b.ev(`document.documentElement.classList.contains('flip') && document.querySelector('.sides .side').classList.contains('t1')`))) throw new Error('player B should see own team on left in lobby');
  await a.shot('03-lobby'); await b.shot('04-lobby-wide');
  await a.click('#st'); await a.until(`S.phase==='ready'`, 'ready'); await sleep(300); await a.shot('05-ready'); await b.shot('05-ready-b');
  const seen = [];
  for (let r = 0; r < 8; r++) {
    for (const p of [a, b]) await p.until(`S.phase==='q'&&S.round===${r}&&!!document.querySelector('#ft').innerHTML`, 'q' + r); await sleep(250);
    if (r === 0 && !(await b.ev(`document.querySelector('#h0 .mate.is-me') !== null && document.querySelector('#h1 .mate.is-me') === null`))) throw new Error('player B should be on left in HUD');
    const k = await a.ev('S.q.k'), first = !seen.includes(k); seen.push(k); if (first) { await a.shot('q-' + k); await b.shot('w-' + k); }
    if ((k === 'choice' || k === 'line') && first) {
      if (!(await a.ev(`document.querySelector('#ok').disabled`))) throw new Error('confirm should start disabled for ' + k);
      await a.click('[data-i="0"]'); await sleep(120); await a.shot('sel-' + k);
      if (await a.ev(`sent || document.querySelector('#ok').disabled`)) throw new Error('should be selected and ready for ' + k);
      await a.click('#ok');
    } else {
      await a.ev(ANSWER);
    }
    await sleep(250); if (r === 0) await a.shot('06-sent');
    if (r === 2) { await a.go(BASE); await a.until(`S&&S.phase==='q'&&sent`, 'reload mid-question'); }
    await b.ev(ANSWER); for (const p of [a, b]) await p.until(`S.phase==='reveal'&&!!document.querySelector('#nx')`, 'reveal'); await sleep(700); if (first) await b.shot('r-' + k); if (r === 1) await a.shot('07-reveal');
    await a.click('#nx'); await b.click('#nx');
  }
  await a.until(`S.phase==='end'`, 'end'); await sleep(400);
  if (!(await b.ev(`document.querySelector('.sides .side').classList.contains('t1')`))) throw new Error('player B should see own team on left in end screen');
  await a.ev(`document.querySelectorAll('details').forEach((d,i)=>d.open=i<3)`); await a.shot('08-end', true); await b.shot('09-end-wide');
  await a.click('#ag'); await b.until(`S.phase==='ready'`, 'rematch'); console.log('kinds seen:', seen.join(' '), '| page errors:', errs, '| sideways overflow:', [...over]);
} finally { ch.kill(); await sleep(500); fs.rmSync(prof, { recursive: true, force: true }); }
process.exit(errs.length || over.size ? 1 : 0);
