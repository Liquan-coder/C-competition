// Shared by ui.mjs and ui-modes.mjs: a headless Chrome, driven by clicking the real buttons.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const BASE = process.env.BASE || 'http://localhost:8787';
export function browser(port, OUT) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-'));
  const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=' + port, '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
  const errs = [], over = new Set();
  async function page(w, h, mobile) {
    let t; for (let i = 0; i < 40 && !t; i++) { try { t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(); } catch { await sleep(250); } }
    const ws = new WebSocket(t.webSocketDebuggerUrl), wait = {}; let n = 0; await new Promise(r => ws.onopen = r);
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait[m.id](m.result || m); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    // Chrome sometimes never answers a command for a background tab, so every command has a time limit.
    const cmd = (method, params = {}, ms = 8000) => new Promise((r, j) => { const t = setTimeout(() => j(new Error(`Chrome did not answer ${method} ${params.expression || ''}`.slice(0, 200))), ms); wait[++n] = x => { clearTimeout(t); r(x); }; ws.send(JSON.stringify({ id: n, method, params })); });
    await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    const p = { ev: async x => (await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.value, go: async u => { await cmd('Page.navigate', { url: u }); await sleep(900); },
      shot: async (name, full) => { const wide = await p.ev('document.documentElement.scrollWidth-innerWidth'); if (wide > 0) over.add(name + ':' + wide); const snap = async () => { await cmd('Page.bringToFront'); return cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full }, 5000); }, r = await snap().catch(snap); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); },
      click: s => p.ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(!b||b.disabled)return false;b.click();return true})()`),
      until: async (x, what) => { for (let i = 0; i < 400; i++) { if (await p.ev(x)) return; await sleep(100); } throw new Error('timeout ' + what + ' / ' + await p.ev('document.body.innerText.slice(0,300)')); } };
    return p;
  }
  const close = async () => { ch.kill(); await sleep(500); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  return { page, errs, over, close };
}
export const ANSWER = `(()=>{const q=activeQ(),c=s=>document.querySelectorAll(s),ok=document.querySelector('#ok');
 if(!ok||!ok.disabled)throw new Error('confirm button should start disabled for '+q.k);
 if(q.k==='choice'||q.k==='line'){const items=c('[data-i]');items[0].click();if(!solo&&sent)throw new Error('submitted without confirm for '+q.k);if(items.length>1)items[1].click();items[Math.random()*items.length|0].click();}
 if(q.k==='fill'){const f=document.querySelector('#fi');f.value='4';f.oninput()}
 if(q.k==='table')c('[data-c]').forEach(b=>{b.click();if(Math.random()<.5)b.click()});
 if(q.k==='sort')q.items.forEach((_,i)=>c('[data-s="'+i+'"]')[Math.random()*q.cats.length|0].click());
 if(q.k==='order')for(let i=0;i<q.n;i++)document.querySelector('[data-b]:not(.used)').click();
 if(ok.disabled)throw new Error('send stays disabled for '+q.k);
 ok.click();return q.k})()`;
