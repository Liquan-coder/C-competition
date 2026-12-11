// Drives two real browser pages through a whole match by clicking. Usage: node test/ui.mjs <screenshot dir>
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
const ANSWER = `(()=>{const q=S.q,c=s=>document.querySelectorAll(s);if(q.k==='choice'||q.k==='line'){c('[data-i]')[Math.random()*c('[data-i]').length|0].click()}
 else{if(q.k==='fill'){const f=document.querySelector('#fi');f.value='4';f.oninput()}if(q.k==='table')c('[data-c]').forEach(b=>{b.click();if(Math.random()<.5)b.click()});if(q.k==='sort')q.items.forEach((_,i)=>c('[data-s="'+i+'"]')[Math.random()*q.cats.length|0].click());if(q.k==='order')for(let i=0;i<q.n;i++)document.querySelector('[data-b]:not(.used)').click();
 const ok=document.querySelector('#ok');if(ok.disabled)throw new Error('send stays disabled for '+q.k);ok.click()}return q.k})()`;
try {
  const a = await page(390, 844, true), b = await page(1100, 800, false); await a.go(BASE); await a.shot('01-home');
  await a.ev(`document.querySelector('#nm').value='小藍';document.querySelector('#nm').onchange()`); await a.click('[data-tab=make]'); await sleep(200); await a.click('[data-unit="2"]'); await sleep(100); await a.click('[data-count="8"]'); await sleep(100); await a.shot('02-make'); await a.click('#mk'); await a.until(`!!document.querySelector('.code b')`, 'lobby');
  const code = await a.ev('S.code'); await b.go(BASE + '/?r=' + code); await b.ev(`document.querySelector('#nm').value='阿橘';document.querySelector('#nm').onchange()`); await b.click('#jo'); await a.until(`S&&S.players.length===2`, 'second player'); await sleep(200); await b.click('[data-e="0"]'); await sleep(250); await a.shot('03-lobby'); await b.shot('04-lobby-wide');
  await a.click('#st'); await a.until(`S.phase==='ready'`, 'ready'); await sleep(300); await a.shot('05-ready');
  const seen = [];
  for (let r = 0; r < 8; r++) {
    for (const p of [a, b]) await p.until(`S.phase==='q'&&S.round===${r}&&!!document.querySelector('#ft').innerHTML`, 'q' + r); await sleep(250);
    const k = await a.ev('S.q.k'), first = !seen.includes(k); seen.push(k); if (first) { await a.shot('q-' + k); await b.shot('w-' + k); }
    await a.ev(ANSWER); await sleep(250); if (r === 0) await a.shot('06-sent');
    if (r === 2) { await a.go(BASE); await a.until(`S&&S.phase==='q'&&sent`, 'reload mid-question'); }
    await b.ev(ANSWER); for (const p of [a, b]) await p.until(`S.phase==='reveal'&&!!document.querySelector('#nx')`, 'reveal'); await sleep(700); if (first) await b.shot('r-' + k); if (r === 1) await a.shot('07-reveal');
    await a.click('#nx'); await b.click('#nx');
  }
  await a.until(`S.phase==='end'`, 'end'); await sleep(400); await a.ev(`document.querySelectorAll('details').forEach((d,i)=>d.open=i<3)`); await a.shot('08-end', true); await b.shot('09-end-wide');
  await a.click('#ag'); await b.until(`S.phase==='ready'`, 'rematch'); console.log('kinds seen:', seen.join(' '), '| page errors:', errs, '| sideways overflow:', [...over]);
} finally { ch.kill(); await sleep(500); fs.rmSync(prof, { recursive: true, force: true }); }
process.exit(errs.length || over.size ? 1 : 0);
