// 2v2 with a watcher, then a boss fight, by clicking in real browser pages. Usage: node test/ui-modes.mjs <screenshot dir>
import assert from 'node:assert/strict';
import { browser, sleep, BASE, ANSWER } from './browser.mjs';
import { solve } from './solve.mjs';
const { page, errs, over, close } = browser(9334, process.argv[2]);
const name = (p, n, i) => p.ev(`me.name=${JSON.stringify(n)};me.av=${i};saveMe();home('hub')`);
/* Sets the right answer directly, then presses the real send button. */
const right = async p => { const a = solve(await p.ev('S.q')); await p.ev(`mine=${JSON.stringify(a)};body();ready();document.querySelector('#ok').click()`); };
const type = (p, sel, txt) => p.ev(`(()=>{const i=document.querySelector(${JSON.stringify(sel)});i.value=${JSON.stringify(txt)};i.form.requestSubmit()})()`);
try {
  const ps = await Promise.all([page(390, 844, true), page(1100, 800, false), page(390, 844, true), page(390, 844, true)]), w = await page(390, 844, true), [a, b, c, d] = ps;
  await Promise.all([...ps, w].map(p => p.go(BASE))); await Promise.all([...ps, w].map((p, i) => name(p, ['小藍', '阿橘', '小明', '阿美', '觀眾'][i], i)));
  await a.click('[data-go="make"]'); await a.until(`!!document.querySelector('#mk')`, 'make'); await a.click('[data-mode="2v2"]'); await a.click('[data-unit="4"]'); await a.click('[data-unit="0"]'); await a.click('[data-unit="1"]'); await sleep(150); await a.shot('m1-make'); await a.click('#mk');
  await a.until(`S&&S.phase==='lobby'`, 'lobby'); const code = await a.ev('S.code');
  for (const p of [b, c, d, w]) { await p.ev(`join('${code}')`); await p.until(`S&&S.you`, 'joined'); }
  assert.equal(await w.ev('my().team'), -1); assert.equal(await w.ev(`document.querySelector('#bar').hidden`), false); assert.equal(await a.ev(`document.querySelector('#bar').hidden`), true);
  await type(w, '#bi', '藍隊加油！<b>衝</b>'); await w.click('[data-ch="1"]'); await sleep(350); await w.click('[data-ch="0"]'); await sleep(500);
  assert.equal(await a.ev(`document.querySelector('#feed p').textContent`), '觀眾藍隊加油！<b>衝</b>'); assert.ok(await a.ev(`document.querySelectorAll('#floats div').length`) > 0);
  await a.shot('m2-lobby'); await b.shot('m2-lobby-wide'); await w.shot('m2-watch');
  await a.click('#st'); await a.until(`S.phase==='ready'`, 'ready'); await sleep(500); await a.shot('m3-ready'); await b.shot('m3-ready-wide');
  for (let r = 0; ; r++) {
    for (const p of [...ps, w]) await p.until(`S.phase==='q'&&S.round===${r}`, 'q' + r);
    if (r === 0) {
      await sleep(250); await a.shot('m4-q'); await right(a); await sleep(200); assert.equal(await a.ev(`document.querySelector('#help').hidden`), false);
      await type(a, '#ht', 'i 從 0 開始喔 a < b'); await a.click('#hs'); await w.ev(`document.querySelector('#bi').focus();document.querySelector('#bi').value='打到一半'`); await sleep(300);
      assert.equal(await c.ev(`document.querySelectorAll('.hintb').length`), 2); assert.equal(await b.ev(`document.querySelectorAll('.hintb').length`), 0);
      await a.shot('m5-help'); await c.shot('m5-hinted'); await right(c); await b.ev(ANSWER); await sleep(300);
      assert.equal(await w.ev(`document.querySelector('#bi').value+(document.activeElement.id)`), '打到一半bi', 'typing is not interrupted'); await type(w, '#bi', '這題好難'); await w.shot('m5-watch'); await d.ev(ANSWER);
    } else { await Promise.all([right(a), right(c), b.ev(ANSWER), d.ev(ANSWER)]); }
    for (const p of [...ps, w]) await p.until(`S.phase==='reveal'`, 'reveal'); if (r === 0) { await sleep(1100); await a.shot('m6-reveal'); await b.shot('m6-reveal-wide'); await w.shot('m6-watch'); assert.ok(await a.ev(`document.body.innerText.includes('助攻成功')`)); }
    const done = await a.ev('S.rev.over'); await Promise.all(ps.map(p => p.click('#nx'))); if (done) break;
  }
  await a.until(`S.phase==='end'`, 'end'); await sleep(400); await a.shot('m7-end', true); await b.shot('m7-end-wide'); assert.equal(await a.ev('S.win'), 0);
  // boss: same room, everybody on one side
  await a.click('#lb'); await a.until(`S.phase==='lobby'`, 'lobby'); await a.click('[data-mode="boss"]'); await a.until(`S.mode==='boss'`, 'boss'); await sleep(200); assert.equal(await a.ev('team(0).length'), 4); await a.shot('b1-lobby', true); await b.shot('b1-lobby-wide');
  await a.click('#st'); await a.until(`S.phase==='ready'`, 'ready'); await sleep(700); await a.shot('b2-ready'); await b.shot('b2-ready-wide');
  for (let r = 0; ; r++) {
    for (const p of [...ps, w]) await p.until(`S.phase==='q'&&S.round===${r}`, 'bq' + r); await sleep(200); if (r === 0 || r === 2) { await a.shot('b3-q' + r); await b.shot('b3-q' + r + '-wide'); }
    await Promise.all([right(a), right(b), right(c), r ? right(d) : d.ev(ANSWER)]);
    await Promise.all([...ps, w].map(p => p.until(`S.phase==='reveal'`, 'reveal'))); await sleep(r ? 300 : 1100); await a.shot('b4-reveal' + r); if (r === 0) await b.shot('b4-reveal-wide');
    const done = await a.ev('S.rev.over'); await Promise.all(ps.map(p => p.click('#nx'))); if (done) break;
  }
  await a.until(`S.phase==='end'`, 'end'); await sleep(400); assert.equal(await a.ev('S.win'), 0); await a.shot('b5-end', true); await a.click('#lv'); await sleep(200); await a.shot('b6-hub', true);
  console.log('modes ok | page errors:', errs, '| sideways overflow:', [...over]);
} finally { await close(); }
process.exit(errs.length || over.size ? 1 : 0);
