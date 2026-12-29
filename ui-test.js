/* 실행: npm i playwright && npx playwright install chromium && node ui-test.js — 브라우저 조작 시험 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), errs = []; let bad = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) bad++; };
  const mk = async o => { const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(4000); await p.route('**/*googleapis*', r => r.abort()); p.on('pageerror', e => errs.push(e.message)); await p.goto(require('url').pathToFileURL(require('path').join(__dirname, 'index.html')).href); await p.waitForTimeout(200); return p; };
  const p = await mk({ viewport: { width: 1280, height: 800 } });
  const txt = () => p.innerText('#list'), steps = () => p.locator('.steps button').count();
  const step = n => p.locator('.steps button').filter({ has: p.locator(`b:text-is("${n}")`) }).click();
  const op = t => p.locator('.op > button').filter({ has: p.locator(`b:text-is("${t}")`) });
  await p.screenshot({ path: '/tmp/1.png' });
  ok((await p.locator('.op').count()) === 11, '점+점 후보 11가지');
  const n0 = await steps(); await op('선분').click(); ok(await steps() === n0 + 1, '선분 만들기'); 
  await p.keyboard.press('Control+z'); ok(await steps() === n0, '취소');
  // 순서 무관
  await step('A'); await step('B'); await step('a'); const t1 = await txt(); await p.keyboard.press('Escape'); await step('a'); await step('B'); await step('A'); ok(t1 === await txt(), '고른 순서와 무관한 목록');
  await p.screenshot({ path: '/tmp/2.png' });
  await op('두 점을 지나고 선에 접하는 원').click(); await p.screenshot({ path: '/tmp/3.png' });
  ok(await p.locator('#cv [data-slot]').count() === 2, '후보 2개가 작도판에 표시');
  await p.locator('[data-make]').first().click(); ok(await steps() === n0 + 1, '한 개만 만들기');
  // 끌면 따라 움직임
  const pos = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('#cv > circle')].map(c => c.getAttribute('r'))));
  const box = await p.locator('#cv').boundingBox(); const A = await p.evaluate(() => { const t = [...document.querySelectorAll('#cv text')].find(t => t.textContent === 'A'); return [+t.getAttribute('x') - 9, +t.getAttribute('y') + 9]; });
  const r0 = await pos(); await p.mouse.move(box.x + A[0], box.y + A[1]); await p.mouse.down(); await p.mouse.move(box.x + A[0] + 40, box.y + A[1] - 50, { steps: 5 }); await p.mouse.up(); ok(r0 !== await pos(), '점을 끌면 원도 바뀜');
  // 값 입력, 잘못된 값, 선분 길이
  await p.keyboard.press('Escape'); await step('A'); await step('B'); await op('선분').click(); await step('C'); await op('이 점이 중심인 원').click(); await p.fill('#f-r', '0'); ok((await p.innerText('#outs')).includes('0보다 커야'), '반지름 0 이유'); await p.fill('#f-r', ''); ok((await p.innerText('#outs')).includes('숫자로'), '빈 값 이유');
  await p.fill('#f-r', '2'); await p.locator('[data-len]').click(); const sn = await p.evaluate(() => [...document.querySelectorAll('.steps button')].find(x => x.innerText.includes('→ 선분')).querySelector('b').textContent); await step(sn); ok((await p.innerText('.more')).includes('의 길이'), '선분 길이를 반지름으로'); await p.locator('[data-make]').first().click();
  ok((await p.innerText('.steps')).includes('길이'), '길이 참조 기록');
  // 만들 수 없는 이유: 평행
  await step('A'); await step('a'); await op('점을 지나는 평행선').click(); await step('a'); const pn = await p.locator('.steps b').allInnerTexts(); await step(pn.at(-1)); ok((await txt()).includes('평행해서 만나지 않아요'), '평행 교점 이유: ' + (await txt()).split('\n').find(x => x.includes('만나지')));
  await op('교점').click(); await p.screenshot({ path: '/tmp/4.png' });
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  // 네 번째는 거절
  for (const s of ['A', 'B', 'C', 'D']) await step(s); ok((await p.innerText('#tip')).includes('3개까지'), '4개째 안내'); await op('삼각형').click();
  // 점 찍기
  const m = await steps(); await p.click('#mPt'); await p.mouse.click(box.x + 100, box.y + 600); ok(await steps() === m + 1, '점 찍기'); await p.click('#mSel');
  await step('E'); await p.click('#del'); ok((await p.innerText('#tip')).includes('함께 지웠'), '삭제하면 딸린 것도: ' + await p.innerText('#tip'));
  const k = await steps(); await p.reload(); await p.waitForTimeout(200); ok(await steps() === k, '새로고침 후 유지');
  await p.click('#clear'); ok(await steps() === 0 && (await txt()).includes('시작하기'), '새로 시작');
  await p.screenshot({ path: '/tmp/5.png' });
  // 모든 종류 조합을 화면에서 훑기
  const q = await mk({ viewport: { width: 1280, height: 800 } });
  const names = await q.locator('.steps b').allInnerTexts(); let ops = 0;
  await q.keyboard.press('Escape');
  const S = n => q.locator('.steps button').filter({ has: q.locator(`b:text-is("${n}")`) }).click();
  for (let i = 0; i < names.length; i++) for (let j = i; j < names.length; j++) { await S(names[i]); if (j > i) await S(names[j]); for (const b of await q.locator('.op > button').all()) ops++; const t = await q.innerText('#list'); if (/undefined|NaN|null/.test(t)) { ok(false, '이상한 글자 ' + t); } await q.keyboard.press('Escape'); }
  console.log('훑은 항목', ops);
  for (const [n, o] of [['m', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['d', { viewport: { width: 1100, height: 720 }, colorScheme: 'dark' }]]) { const z = await mk(o); await z.screenshot({ path: `/tmp/${n}.png` }); ok(await z.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + ' 가로 넘침 없음'); }
  ok(!errs.length, '오류 없음 ' + errs.join('|')); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
