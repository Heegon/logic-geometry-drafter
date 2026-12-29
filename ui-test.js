/* 실행: npm i --no-save playwright && npx playwright install chromium && node ui-test.js — 브라우저 조작 시험. 화면 그림은 임시 폴더에 남는다 */
const { chromium } = require('playwright'), path = require('path'), TMP = require('os').tmpdir();
const url = require('url').pathToFileURL(path.join(__dirname, 'index.html')).href;
let bad = 0; const errs = [], ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) bad++; };
const free = (id, name, x, y) => ({ id, name, op: 'free', par: [], v: {}, x, y }), ln = (id, name, a, b) => ({ id, name, op: '점점-1', par: [a, b], v: {}, slot: 0 }), ci = (id, name, a, b, full) => ({ id, name, op: '점점-6', par: [a, b], v: {}, slot: 0, ...(full && { full }) });
/* 화면 한가운데가 원점, 1칸 = 40픽셀 */
const page = async (b, doc, o = {}, extra = {}) => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(4000);
  await p.route('**/*googleapis*', r => r.abort()); p.on('pageerror', e => errs.push(e.message));
  if (doc) await p.addInitScript(s => { if (!localStorage.getItem('logic-geo-1')) localStorage.setItem('logic-geo-1', s); }, JSON.stringify({ ver: 2, doc, nextId: 100, view: { x: 0, y: 0, k: 40 }, opts: { grid: true, snap: true, gsnap: false, keep: true }, ...extra }));
  await p.goto(url); await p.waitForTimeout(150);
  const box = () => p.locator('#cv').boundingBox(), at = async (x, y) => { const q = await box(); return [q.x + q.width / 2 + x * 40, q.y + q.height / 2 - y * 40]; };
  return Object.assign(p, {
    at, c: async (x, y, m) => p.mouse.click(...await at(x, y), m), rc: async (x, y) => p.mouse.click(...await at(x, y), { button: 'right' }), mv: async (x, y) => p.mouse.move(...await at(x, y)),
    steps: () => p.locator('.steps button').count(), last: async (n = 1) => (await p.locator('.steps button').allInnerTexts()).slice(-n).join(' / ').replace(/\n/g, ' '), tip: () => p.innerText('#tip'), list: () => p.innerText('#list'),
    aux: () => p.locator('#cv .cand').count(), doc: () => p.evaluate(() => JSON.parse(localStorage.getItem('logic-geo-1')).doc), tool: t => p.click(`[data-tool=${t}]`), shot: n => p.screenshot({ path: path.join(TMP, n + '.png') }),
    op: t => p.locator('.op > button').filter({ has: p.locator(`b:text-is("${t}")`) }), step: n => p.locator('.steps button').filter({ has: p.locator(`b:text-is("${n}")`) }).click(),
  });
};
const AB = [free(1, 'A', -4, 0), free(2, 'B', 4, 0)], CROSS = [...AB, free(3, 'C', 1, -3), free(4, 'D', 1, 3), ln(5, 'a', 1, 2), ln(6, 'b', 3, 4)];

const parts = {
  async 보조선(b) {
    const p = await page(b, AB); await p.c(-4, 0); ok(await p.aux() === 0, '점 하나는 보조선 없음'); await p.c(4, 0); ok(await p.aux() === 6, '두 점의 보조선: ' + await p.aux()); await p.shot('aux2');
    await p.c(0, 0); ok((await p.last()).includes('중점'), '점 후보를 누르면 그 점이 생김: ' + await p.last());
    await p.keyboard.press('Control+z'); await p.c(-4, 0); await p.c(4, 0); await p.c(0, 1); ok((await p.last()).includes('수직이등분선'), '선 후보를 누르면 그 선: ' + await p.last());
    await p.keyboard.press('Control+z'); await p.c(-4, 0); await p.c(4, 0); await p.c(2, 0); ok((await p.last()).includes('선분') && await p.steps() === 3, '선분');
    const q = await page(b, [free(1, 'A', -4, -2), free(2, 'B', 4, -2), free(3, 'C', -1, 3)]); for (const s of ['A', 'B', 'C']) await q.step(s); ok(await q.aux() > 25, '세 점의 보조선 ' + await q.aux()); await q.mv(-2.5, .5); await q.shot('aux3');
    const n = await q.steps(); await q.c(-4 + 8 * .27, -2); if (await q.locator('#pick').isVisible()) { ok(true, '겹친 후보는 물어봄: ' + (await q.innerText('#pick')).split('\n')[0]); await q.shot('pick'); await q.locator('#pick button').first().click(); } ok(await q.steps() > n, '후보에서 만들기');
  },
  async 늘리기(b) {
    const p = await page(b, [...AB, ln(5, 'a', 1, 2)]); await p.rc(2, 0); ok((await p.doc())[2].full && (await p.tip()).includes('직선 a'), '우클릭하면 무한 직선: ' + await p.tip()); await p.rc(6, 0); ok(!(await p.doc())[2].full, '다시 우클릭하면 선분');
    const q = await page(b, [...AB, free(3, 'C', 0, 2), { id: 5, name: '원1', op: '점점점-1', par: [1, 2, 3], v: {}, slot: 0 }]); ok(await q.locator('#cv path[d*="A"]').count() > 0, '원은 호로 생김'); await q.c(0, 2); await q.step('호1'); ok((await q.innerText('#sel')).includes('호1'), '호라고 부름'); await q.click('#stretch'); ok((await q.innerText('#sel')).includes('원1'), '단추로 완전한 원');
    await q.keyboard.press('Escape'); await q.c(-4, 0); await q.c(4, 0); await q.rc(0, 1.2); const d = (await q.doc()).at(-1); ok(d.op === '점점-4' && d.full, '보조선을 우클릭하면 바로 무한 직선');
    const old = await page(b, [free(1, 'A', -4, 0), free(2, 'B', 4, 0), { id: 5, name: 'a', op: '점점-2', par: [1, 2], v: {}, slot: 0 }, ci(6, '원1', 1, 2), { id: 7, name: 'b', op: '점점-1', par: [1, 2], v: {}, slot: 0 }], {}, { ver: undefined }); const o = await old.doc(); ok(o[2].full && o[3].full && !o[4].full, '예전 그림은 예전 모습대로');
  },
  async 스냅(b) {
    const p = await page(b, [...AB, free(3, 'C', 1, -3), free(4, 'D', 1, 1), ln(5, 'a', 1, 2), ln(6, 'b', 3, 4)]); await p.click('#mPt'); await p.mv(1.1, .1); ok((await p.locator('#cv').innerHTML()).includes('교점'), '교점 표시'); await p.shot('snap'); await p.c(1.1, .1); let d = (await p.doc()).at(-1); ok(d.op === '선선-1' && d.par.length === 2, '교점에 붙음');
    await p.c(.05, -.1); d = (await p.doc()).at(-1); ok(d.op === '1-4', '중점에 붙음'); await p.c(-2.5, .1); d = (await p.doc()).at(-1); ok(d.op === 'on', '선 위에 붙음');
    await p.c(-3.13, 2.88); d = (await p.doc()).at(-1); ok(d.op === 'free' && Math.abs(d.x + 3.13) < .03, '격자 스냅이 꺼지면 그 자리'); await p.click('#gsnap'); await p.c(-5.2, 2.9); d = (await p.doc()).at(-1); ok(d.x === -5 && d.y === 3, '격자 스냅'); await p.click('#snap'); await p.click('#gsnap'); await p.c(2.5, .1); d = (await p.doc()).at(-1); ok(d.op === 'free', '스냅을 끄면 붙지 않음');
    const t = await p.locator('#cv .ax text').allTextContents(); ok(['x', 'y', '0', '1', '−1'].every(k => t.includes(k)), '축과 숫자 ' + t.slice(0, 6)); await p.click('#grid'); ok(await p.locator('#cv .ax').count() === 0, '격자를 끄면 축도 사라짐');
  },
  async 다듬기(b) {
    const p = await page(b, CROSS), dx = async i => (await p.doc()).find(o => o.id === i);
    await p.tool('trimM'); await p.c(-2, 0); await p.c(1, 2); ok((await dx(5)).rng && (await dx(6)).rng, '서로 다듬기'); await p.shot('trim');
    await p.click('#undo'); await p.tool('trim1'); await p.c(3, 0); await p.c(1, 2); ok((await dx(5)).rng && !(await dx(6)).rng, '한쪽 다듬기'); await p.click('#undo');
    await p.tool('brk'); await p.c(3, 0); await p.c(1, 2); ok(await p.steps() === 7, '끊기: ' + await p.tip()); await p.click('#mSel');
    /* 자른 기준을 지워도 모양은 남는다 */
    await p.tool('trim1'); await p.c(1, 2); await p.c(-2, 0); ok((await dx(6)).rng, '조각을 기준으로 다듬기: ' + await p.tip()); await p.click('#mSel'); await p.c(-2, 0); await p.keyboard.press('Delete'); ok((await dx(6)).rng.some(e => e && 'k' in e), '기준을 지우면 굳음');
    const j = await page(b, CROSS); await j.tool('brk'); await j.c(3, 0); await j.c(1, 2); await j.tool('join'); await j.c(-2, 0); await j.c(3, 0); ok(await j.steps() === 6, '합치기: ' + await j.tip());
    const q = await page(b, [...CROSS, { id: 9, name: 'E', op: '선선-1', par: [5, 6], v: {}, slot: 0 }]); await q.tool('trimM'); await q.c(-2, 0); await q.c(1, 0); const r = JSON.stringify((await q.doc())[4].rng); ok(r.includes('"p":9'), '점에서 자르기'); await q.rc(-5, 3); ok(JSON.stringify((await q.doc())[4].rng) !== r, '우클릭으로 남는 쪽 바꾸기');
    const c = await page(b, [...AB, free(3, 'C', -2, 0), free(4, 'D', 0, 0), ln(5, 'a', 1, 2), ci(6, '원1', 4, 3, true)]); await c.tool('trimM'); await c.c(-2, 2); await c.c(3, 0); let o = (await c.doc())[5]; ok(o.rng && !o.full, '원 다듬기: ' + await c.tip()); await c.shot('trimc');
  },
  async 옮기기(b) {
    const p = await page(b, CROSS); await p.tool('move'); await p.c(-2, 0); await p.fill('#n-x', '0'); await p.fill('#n-y', '1'); await p.fill('#n-n', '3'); await p.click('#run'); ok((await p.doc()).filter(o => o.op === 'xf').length === 3, '이동 3개'); await p.shot('move');
    await p.click('#undo'); await p.c(-2, 0); await p.c(1, -3); await p.c(1, 3); ok((await p.last(3)).includes('이동 (C→D)'), '두 점으로 이동: ' + await p.last(3));
    await p.click('#undo'); await p.tool('rotate'); await p.c(-2, 0); await p.c(-4, 0); await p.fill('#n-a', '30'); await p.click('#run'); ok((await p.last(2)).includes('회전 (중심 A, 30°)'), '회전: ' + await p.last(2));
    await p.click('#undo'); await p.tool('mirror'); await p.c(-4, 0); await p.c(1, 2); ok((await p.last()).includes('선대칭 (축 b)'), '선대칭: ' + await p.last()); await p.click('#undo'); await p.c(1, 2); await p.c(-4, 0); ok((await p.last(3)).includes('점대칭 (중심 A)'), '점대칭');
    await p.click('#undo'); await p.click('#multi'); await p.c(-4, 0); await p.c(4, 0); await p.click('#next'); await p.c(1, 2); ok((await p.doc()).filter(o => o.op === 'xf').length === 2, '여러 개 대칭'); await p.click('#undo'); await p.click('#keep'); await p.click('#multi'); await p.c(-4, 0); await p.c(1, 2); ok((await p.doc())[0].hid, '원본 남기기를 끄면 숨김');
    await p.tool('del'); await p.c(1, 2); ok((await p.doc()).every(o => o.id !== 6), '삭제');
  },
  async 목록(b) {
    const p = await page(b, null); ok(await p.locator('.op').count() === 8, '두 점의 항목 8가지'); await p.shot('start');
    await p.step('A'); await p.step('B'); await p.step('C'); await p.step('A'); await p.step('a'); const t1 = await p.list(); await p.keyboard.press('Escape'); await p.step('a'); await p.step('B'); await p.step('C'); ok(false === /undefined|NaN/.test(t1), '글자 정상');
    await p.keyboard.press('Escape'); await p.step('A'); await p.step('B'); await p.step('a'); const x = await p.list(); await p.keyboard.press('Escape'); await p.step('a'); await p.step('B'); await p.step('A'); ok(x === await p.list(), '고른 순서와 무관');
    await p.op('두 점을 지나고 선에 접하는 원').click(); await p.shot('open'); await p.locator('[data-make]').first().click(); ok((await p.last()).includes('접하는 원'), '목록에서 만들기');
    await p.step('C'); await p.op('이 점이 중심인 원').click(); await p.fill('#f-r', '0'); ok((await p.innerText('#outs')).includes('0보다 커야'), '반지름 0 이유'); await p.fill('#f-r', '2'); await p.locator('[data-len]').click(); await p.step('a'); ok((await p.innerText('.more')).includes('의 길이'), '선분 길이를 반지름으로'); await p.locator('[data-make]').first().click();
    await p.step('A'); await p.step('a'); await p.op('점을 지나는 평행선').click(); await p.step('a'); await p.step('b'); ok((await p.list()).includes('평행해서 만나지 않아요'), '평행 교점 이유');
    await p.keyboard.press('Escape'); for (const s of ['A', 'B', 'C', 'D']) await p.step(s); ok((await p.tip()).includes('3개까지'), '4개째 안내'); await p.op('삼각형').click(); const k = await p.steps(); await p.reload(); await p.waitForTimeout(150); ok(await p.steps() === k, '새로고침 후 유지');
    const n = (await p.locator('.steps b').allInnerTexts()); let c = 0; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j += 2) { await p.step(n[i]); await p.step(n[j]); c++; const w = (await p.innerText('aside') + await p.locator('#cv').innerHTML()).match(/.{60}(undefined|NaN|null|Infinity).{40}/); if (w) ok(false, `이상한 글자 ${n[i]} ${n[j]} ${w[0]}`); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); } console.log('조합 훑기', c);
    await p.click('#clear'); ok(await p.steps() === 0, '새로');
  },
  async 숫자(b) {
    const X = [free(1, 'A', -4, 0), free(2, 'B', 4, 0), free(3, 'C', -2, -3), free(4, 'D', 3, 4), ln(5, 'a', 1, 2), ln(6, 'b', 3, 4)], K = (p, s) => p.keyboard.type(s), two = async p => { await p.step('a'); await p.step('b'); };
    const p = await page(b, X); await two(p); await K(p, '2'); const names = async () => (await p.locator('[data-ty] b').allInnerTexts()).join(' / '); ok(await p.locator('[data-ty]').count() === 3 && await p.aux() === 2 + 4 + 4, "'2'는 모든 뜻: " + await names() + ' ' + await p.aux()); await p.shot('num2');
    await K(p, '.'); ok(await p.locator('[data-ty]').count() === 2 && (await p.list()).includes('실수로 보아서'), "'2.'은 반지름만: " + await names()); await p.shot('num2dot'); await K(p, '5'); ok(await p.locator('[data-ty]').count() === 2, "'2.5'도 반지름만");
    await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); ok(await p.locator('[data-ty]').count() === 3, "소수점을 지우면 다시 모두");
    let n = await p.steps(); await p.keyboard.press('Tab'); ok((await p.innerText('#mean')).includes('두 선에 모두 접하는 원 · 반지름 2'), 'Tab은 다음 뜻'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); ok((await p.innerText('#mean')).includes('2번'), '하나만 고르기'); await p.shot('num2tab'); await p.keyboard.press('Enter'); ok(await p.steps() === n + 1 && await p.locator('#typing').isHidden(), 'Enter로 하나만 만들기 ' + await p.last());
    await two(p); await K(p, '/3'); ok(await p.locator('[data-ty]').count() === 1, "'/3'은 등분만"); n = (await p.doc()).filter(o => o.op === '선선-5').length; await p.keyboard.press('Enter'); ok((await p.doc()).filter(o => o.op === '선선-5').length === n + 4, '3등분선 모두'); await p.keyboard.press('Control+z'); ok(!(await p.doc()).some(o => o.op === '선선-5'), '한 번에 취소');
    await two(p); await p.keyboard.press('r'); await K(p, '1'); ok(await p.locator('[data-ty]').count() === 2 && await p.inputValue('#num') === 'r1', "'r1'은 반지름만"); await p.keyboard.press('Escape'); ok(await p.locator('#typing').isHidden() && await p.locator('.chip').count() === 2, 'Esc는 숫자만 닫음');
    await K(p, '-3,5'); await p.keyboard.press('Enter'); let d = (await p.doc()).at(-1); ok(d.op === 'free' && d.x === -3 && d.y === 5, '좌표로 점'); await K(p, '-3,5'); n = await p.steps(); await p.keyboard.press('Enter'); ok(await p.steps() === n && (await p.tip()).includes('이미 점이'), '같은 좌표'); await p.click('#mPt'); await K(p, '6,-2'); await p.keyboard.press('Enter'); d = (await p.doc()).at(-1); ok(d.x === 6 && d.y === -2, '점 찍기에서도 좌표'); await p.click('#mSel');
    await two(p); await K(p, '3'); n = await p.steps(); const q = await p.evaluate(() => { const c = [...document.querySelectorAll('#cv .cand circle')].map(c => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), r: +c.getAttribute('r') }))[0], z = document.querySelector('#cv').getBoundingClientRect(); return c && [z.x + c.x + c.r * Math.cos(.9), z.y + c.y + c.r * Math.sin(.9)]; });
    if (q) { await p.mouse.click(...q); if (await p.locator('#pick').isVisible()) await p.locator('#pick button').first().click(); ok(await p.steps() === n + 1, '보조선을 눌러 만들기 ' + await p.last()); } else { await p.locator('[data-tm]').first().click(); ok(await p.steps() === n + 1, '목록에서 하나 만들기 ' + await p.last()); }
    const e = await page(b, [free(1, 'A', -4, 0), free(2, 'B', 4, 0), free(3, 'C', -4, 2), free(4, 'D', 4, 2), ln(5, 'a', 1, 2), ln(6, 'b', 3, 4)]); await two(e); await K(e, '3'); ok(await e.locator('[data-ty]').count() === 1 && (await e.list()).includes('이 숫자로는 안 되는 것 2가지'), '평행한 두 선: 등분만, 이유 표시'); await e.shot('numpar');
    const h = await page(b, X, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await two(h); await h.tap('#type'); await h.locator('#num').pressSequentially('2'); ok(await h.locator('[data-ty]').count() === 3 && await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '휴대폰은 숫자 치기 버튼'); await h.shot('numphone');
  },
  async 화면크기(b) {
    const m = await page(b, CROSS, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '휴대폰 가로 넘침 없음'); await m.touchscreen.tap(...await m.at(-4, 0)); await m.touchscreen.tap(...await m.at(4, 0)); ok(await m.aux() > 0, '손가락으로 고르기'); await m.shot('phone');
    await m.keyboard.press('Escape'); const [x, y] = await m.at(-2, 0), s = await m.context().newCDPSession(m); await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await m.waitForTimeout(750); await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); ok((await m.doc())[4].full, '길게 누르면 무한 직선: ' + await m.tip());
    const d = await page(b, CROSS, { viewport: { width: 1000, height: 700 }, colorScheme: 'dark' }); await d.step('a'); await d.step('b'); await d.shot('dark'); ok(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '좁은 화면 가로 넘침 없음');
  },
};
(async () => {
  const b = await chromium.launch(), pick = process.argv.slice(2);
  await Promise.all(Object.entries(parts).filter(([n]) => !pick.length || pick.includes(n)).map(([n, f]) => f(b).catch(e => ok(false, `${n}: ${e.message.slice(0, 300)} ${(e.stack.match(/ui-test\.js:\d+/g) || []).slice(0, 2)}`))));
  ok(!errs.length, '오류 없음 ' + [...new Set(errs)].join(' | ')); await b.close(); process.exit(bad ? 1 : 0);
})();
