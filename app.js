{
const G = Geo, $ = id => document.getElementById(id), cv = $('cv');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const f1 = n => String(+n.toFixed(2));

/* ───── 문서: 만든 순서대로의 목록. 좌표는 매번 다시 계산한다 ─────
   {id,name,op:'free'|'on'|'end'|항목번호, par:[id], v:{}, slot, part, ext, hid} */
let doc = [], nextId = 1, geo = new Map(), sel = [], open = null, mode = 'sel', vals = {}, pickLen = null, grid = true;
let undo = [], redo = [], view = { x: 0, y: 0, k: 42 }, tipT, flash = [], hover = null;

const calc = () => {
  geo = new Map();
  const get = id => geo.get(id);
  for (const o of doc) {
    let g = null; const ps = o.par.map(get);
    if (o.op === 'free') g = G.P(o.x, o.y);
    else if (ps.every(Boolean)) {
      if (o.op === 'on') g = onPoint(ps[0], o.k);
      else if (o.op === 'end') g = G.ends(ps[0])[o.slot];
      else {
        const v = real(o.v);
        if (v) {
          const r = G.evaluate(G.byId[o.op], G.canon(ps), v), s = r.bad ? null : (r.raw[o.slot] || null);
          g = s && (o.part != null ? s.s && s.s[o.part] : s);
          if (g && g.ext && !o.ext) g = null;
        }
      }
    }
    if (g) geo.set(o.id, { ...g, id: o.id, name: o.name });
  }
};
/* 값 자리에 선분을 찍었으면 그 길이를 쓴다 */
const real = v => {
  const r = {};
  for (const k in v) { if (v[k] && v[k].ref) { const s = geo.get(v[k].ref); if (!s) return null; r[k] = G.len(s); } else r[k] = v[k]; }
  return r;
};
const onPoint = (g, k) => g.t === 'C' ? G.P(g.x + g.r * Math.cos(k), g.y + g.r * Math.sin(k)) : g.t === 'S' ? G.P(g.x1 + k * (g.x2 - g.x1), g.y1 + k * (g.y2 - g.y1)) : G.P(g.x + k * g.dx, g.y + k * g.dy);
const param = (g, p) => g.t === 'C' ? Math.atan2(p.y - g.y, p.x - g.x) : g.t === 'S' ? Math.max(0, Math.min(1, ((p.x - g.x1) * (g.x2 - g.x1) + (p.y - g.y1) * (g.y2 - g.y1)) / G.len(g) ** 2)) : (p.x - g.x) * g.dx + (p.y - g.y) * g.dy;
const byId = id => doc.find(o => o.id === id);
const refs = o => [...o.par, ...Object.values(o.v || {}).map(x => x && x.ref).filter(Boolean)];
const visible = () => doc.filter(o => !o.hid && geo.has(o.id));

const save = () => { try { localStorage.setItem('logic-geo-1', JSON.stringify(state())); } catch {} };
const state = () => ({ doc, nextId, view, grid });
const snap = () => { undo.push(JSON.stringify([doc, nextId])); if (undo.length > 200) undo.shift(); redo = []; };
const go = (from, to) => { if (!from.length) return; $('tip').innerHTML = ''; to.push(JSON.stringify([doc, nextId])); [doc, nextId] = JSON.parse(from.pop()); sel = []; open = null; pickLen = null; all(); };

const naming = t => {
  const used = new Set(doc.map(o => o.name));
  if (t === 'C') { for (let i = 1; ; i++) if (!used.has('원' + i)) return '원' + i; }
  const base = t === 'P' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; ; i++) { const n = base[i % 26] + (i >= 26 ? Math.floor(i / 26) : ''); if (!used.has(n)) return n; }
};
const add = (o, t) => { const n = { id: nextId++, name: naming(t), v: {}, ...o }; doc.push(n); return n.id; };
const existing = g => visible().find(o => G.same(geo.get(o.id), g));
const say = m => { $('tip').innerHTML = `<span>${esc(m)}</span>`; clearTimeout(tipT); tipT = setTimeout(() => { $('tip').innerHTML = ''; }, 4200); };

/* 후보에서 고른 자리들을 실제 객체로 만든다 */
const make = (op, slots) => {
  const objs = selObjs(), v = { ...vals[op.id] }, r = G.evaluate(op, objs, real(v) || {}), ids = [], had = [];
  if (r.bad) return;
  snap();
  for (const i of slots) {
    const g = r.slots[i], parts = g.t === 'T' ? g.s.map((s, part) => [s, part]) : [[g, null]];
    for (const [s, part] of parts) {
      const e = existing(s);
      if (e) { had.push(e.id); continue; }
      const id = add({ op: op.id, par: objs.map(o => o.id), v, slot: i, ...(part != null && { part }), ...(g.ext && { ext: true }) }, s.t);
      ids.push(id);
      if (s.t === 'S') { calc(); G.ends(s).forEach((p, k) => { if (!existing(p)) { add({ op: 'end', par: [id], slot: k }, 'P'); calc(); } }); }
      else calc();
    }
  }
  if (!ids.length) { undo.pop(); flash = had; sel = []; open = null; say('이미 그려져 있어요: ' + had.map(i => G.nm(geo.get(i))).join(', ')); }
  else { flash = ids; sel = []; open = null; say('만들었어요: ' + ids.map(i => G.nm(geo.get(i))).join(', ')); }
  setTimeout(() => { flash = []; draw(); }, 1400);
  all();
};

const selObjs = () => G.canon(sel.map(i => geo.get(i)).filter(Boolean));
const toggle = id => {
  if (pickLen) {
    const g = geo.get(id);
    if (g.t !== 'S') return say('길이로 쓰려면 선분을 골라 주세요.');
    vals[pickLen.op][pickLen.key] = { ref: id }; pickLen = null; return all();
  }
  if (sel.includes(id)) sel = sel.filter(x => x !== id);
  else if (sel.length === 3) return say('한 번에 3개까지 고를 수 있어요.');
  else sel = [...sel, id];
  open = null; all();
};

/* ───── 그리기 ───── */
const W = () => cv.clientWidth, H = () => cv.clientHeight;
const X = x => W() / 2 + (x - view.x) * view.k, Y = y => H() / 2 - (y - view.y) * view.k;
const inv = (px, py) => ({ x: view.x + (px - W() / 2) / view.k, y: view.y - (py - H() / 2) / view.k });
/* 도형 → SVG. 화면 변환 함수와 화면 크기를 받아 작은 그림에도 같이 쓴다 */
const shape = (g, fx, fy, k, w, h, at, r = 5) => {
  if (g.t === 'T') return g.s.map(s => shape(s, fx, fy, k, w, h, at, r)).join('');
  if (g.t === 'P') return `<circle cx="${fx(g.x)}" cy="${fy(g.y)}" r="${r}" ${at.replace(/fill="none"/, 'fill="currentColor"')}/>`;
  if (g.t === 'S') return `<line x1="${fx(g.x1)}" y1="${fy(g.y1)}" x2="${fx(g.x2)}" y2="${fy(g.y2)}" ${at}/>`;
  if (g.t === 'C' && g.r * k < 20000) return `<circle cx="${fx(g.x)}" cy="${fy(g.y)}" r="${g.r * k}" ${at}/>`;
  let x = fx(g.x), y = fy(g.y), dx = g.dx, dy = -g.dy;
  if (g.t === 'C') { /* 아주 큰 원은 화면 근처에서 접선으로 근사 */ const a = Math.atan2(h / 2 - y, w / 2 - x); x += g.r * k * Math.cos(a); y += g.r * k * Math.sin(a); dx = -Math.sin(a); dy = Math.cos(a); }
  const t = (w / 2 - x) * dx + (h / 2 - y) * dy, m = w + h; x += t * dx; y += t * dy;
  return `<line x1="${x - m * dx}" y1="${y - m * dy}" x2="${x + m * dx}" y2="${y + m * dy}" ${at}/>`;
};
const big = (g, at, r) => shape(g, X, Y, view.k, W(), H(), at, r);
const anchor = g => { /* 이름표와 번호를 놓을 자리 (화면 좌표) */
  if (g.t === 'T') return [X((g.s[0].x1 + g.s[1].x1 + g.s[2].x1) / 3), Y((g.s[0].y1 + g.s[1].y1 + g.s[2].y1) / 3)];
  if (g.t === 'P') return [X(g.x) + 9, Y(g.y) - 9];
  if (g.t === 'S') return [X((g.x1 + g.x2) / 2) + 8, Y((g.y1 + g.y2) / 2) - 8];
  const inside = p => p[0] > 24 && p[0] < W() - 60 && p[1] > 24 && p[1] < H() - 24;
  const c = [];
  if (g.t === 'C') for (let i = 1; i < 24; i++) { const a = Math.PI / 4 + i * Math.PI / 12 * 5; c.push([X(g.x + g.r * Math.cos(a)) + 6, Y(g.y + g.r * Math.sin(a)) - 6]); }
  else { const o = inv(W() / 2, H() / 2), t = (o.x - g.x) * g.dx + (o.y - g.y) * g.dy, R = Math.min(W(), H()) / view.k; for (const s of [.42, .36, .3, -.42, -.3, .2, -.2, 0]) c.push([X(g.x + (t + s * R) * g.dx) + 6, Y(g.y + (t + s * R) * g.dy) - 6]); }
  return c.find(inside) || c[0];
};
const cur = () => {
  if (!open) return null;
  const op = G.byId[open], objs = selObjs(), v = real(vals[open] || {});
  return { op, r: v ? G.evaluate(op, objs, v) : { slots: [], bad: { kind: '없음', msg: '길이로 쓴 선분이 사라졌어요.', who: [] } } };
};
const draw = () => {
  const w = W(), h = H(); let s = '';
  if (grid) {
    const st = [0.1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 500, 5000].find(x => x * view.k > 26) || 1e5, a = inv(0, h), b = inv(w, 0);
    let d = '';
    for (let x = Math.ceil(a.x / st) * st; x < b.x; x += st) d += `M${X(x)} 0V${h}`;
    for (let y = Math.ceil(a.y / st) * st; y < b.y; y += st) d += `M0 ${Y(y)}H${w}`;
    s += `<path d="${d}" stroke="var(--grid)" stroke-width="1.5" fill="none"/>`;
  }
  const c = cur(), bad = c && c.r.bad ? c.r.bad.who : [], vs = visible();
  const ord = [...vs].sort((a, b) => (geo.get(a.id).t === 'P') - (geo.get(b.id).t === 'P'));
  for (const o of ord) if (sel.includes(o.id)) s += big(geo.get(o.id), 'fill="none" stroke="var(--sel)" stroke-width="11" stroke-linecap="round" style="color:var(--sel)"', 8);
  for (const o of ord) {
    const g = geo.get(o.id), hot = flash.includes(o.id) || bad.includes(o.id), col = hot ? 'var(--new)' : 'var(--ink)';
    const free = o.op === 'free' || o.op === 'on';
    s += g.t === 'P' ? `<circle cx="${X(g.x)}" cy="${Y(g.y)}" r="5.5" fill="${free ? col : 'var(--bg)'}" stroke="${col}" stroke-width="2.5"/>` : big(g, `fill="none" stroke="${col}" stroke-width="${hot ? 3.5 : 2}" stroke-linecap="round"`);
  }
  for (const o of ord) { const g = geo.get(o.id); if (g.t === 'P' || sel.includes(o.id) || flash.includes(o.id) || hover === o.id || bad.includes(o.id)) { const [x, y] = anchor(g); s += `<text x="${x}" y="${y}" fill="var(--ink)" font-size="16">${esc(o.name)}</text>`; } }
  if (c && !c.r.bad) {
    let n = 0; const many = c.r.slots.filter(Boolean).length > 1;
    c.r.slots.forEach((g, i) => {
      if (!g) return; n++;
      s += `<g data-slot="${i}" style="cursor:pointer;color:var(--new)">` + big(g, 'fill="none" stroke="transparent" stroke-width="18"', 14).replace(/fill="currentColor"/g, 'fill="transparent"') + big(g, 'fill="none" stroke="var(--new)" stroke-width="2.5" stroke-dasharray="7 5"', 6);
      if (many) { const [x, y] = badge(g, n); s += `<circle cx="${x}" cy="${y}" r="13" fill="var(--new)"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" style="stroke:none;fill:var(--bg)">${n}</text>`; }
      s += '</g>';
    });
  }
  cv.innerHTML = s;
};
const badge = (g, n) => {
  if (g.t === 'C') { /* 번호가 겹치지 않게 둘레에서 돌려 놓고, 아주 큰 원은 화면에 보이는 호 위에 놓는다 */
    const o = inv(W() / 2, H() / 2), a0 = Math.atan2(o.y - g.y, o.x - g.x), st = 40 / (g.r * view.k), at = a => [X(g.x + g.r * Math.cos(a)), Y(g.y + g.r * Math.sin(a))];
    const as = [...Array(16).keys()].map(i => n * 2.4 + i * .4).concat([...Array(60).keys()].map(i => a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * st));
    return as.map(at).find(([x, y]) => x > 16 && x < W() - 16 && y > 16 && y < H() - 16) || at(a0);
  }
  if (g.t === 'L') { const o = inv(W() / 2, H() / 2), t = (o.x - g.x) * g.dx + (o.y - g.y) * g.dy, q = (n % 2 ? 1 : -1) * (.2 + .07 * (n % 4)) * Math.min(W(), H()) / view.k; return [X(g.x + (t + q) * g.dx), Y(g.y + (t + q) * g.dy)]; }
  const [x, y] = anchor(g); return g.t === 'T' ? [x, y] : [x + 8, y - 8];
};
/* 후보 옆의 작은 그림 */
const thumb = (objs, slots) => {
  const box = [], pt = (x, y) => box.push([x, y]);
  const grow = g => { if (g.t === 'P') pt(g.x, g.y); else if (g.t === 'S') { pt(g.x1, g.y1); pt(g.x2, g.y2); } else if (g.t === 'C') { pt(g.x - g.r, g.y - g.r); pt(g.x + g.r, g.y + g.r); } else if (g.t === 'T') g.s.forEach(grow); };
  const span = () => { const a = [0, 1].map(i => [Math.min(...box.map(p => p[i])), Math.max(...box.map(p => p[i]))]); return [(a[0][0] + a[0][1]) / 2, (a[1][0] + a[1][1]) / 2, Math.max(a[0][1] - a[0][0], a[1][1] - a[1][0], .5)]; };
  objs.forEach(grow);
  const lines = objs.filter(g => g.t === 'L');
  if (lines.length > 1) { for (let i = 1; i < lines.length; i++) { const r = G.byId['선선-1'].run([lines[0], lines[i]])[0]; if (r) pt(r.x, r.y); else pt(lines[i].x, lines[i].y); } }
  if (lines.length) { const c = box.length ? span() : [lines[0].x, lines[0].y]; lines.forEach(l => { const f = G.foot({ x: c[0], y: c[1] }, l); pt(f.x, f.y); }); }
  let [x, y, d] = span(); const base = [x, y, Math.max(d, 1.5)];
  slots.forEach(g => { if (g.t === 'C' && g.r > base[2] * 1.6) return; grow(g); });
  [x, y, d] = span(); if (d > base[2] * 3.2 || d < 1) { d = base[2] * 1.6; x = base[0]; y = base[1]; }
  const k = 48 / d, fx = q => 32 + (q - x) * k, fy = q => 32 - (q - y) * k;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${objs.map(g => shape(g, fx, fy, k, 64, 64, 'fill="none" stroke="currentColor" stroke-width="1.5"', 2.6)).join('')}<g style="color:var(--new)">${slots.map(g => shape(g, fx, fy, k, 64, 64, 'fill="none" stroke="currentColor" stroke-width="1.8"', 3)).join('')}</g></svg>`;
};

/* ───── 오른쪽 목록 ───── */
const info = g => g.t === 'S' ? ` · 길이 ${f1(G.len(g))}` : g.t === 'C' ? ` · 반지름 ${f1(g.r)}` : g.t === 'P' ? ` (${f1(g.x)}, ${f1(g.y)})` : '';
const defs = op => { vals[op.id] ||= Object.fromEntries(op.input.map(f => [f.key, f.def])); for (const f of op.input) { const x = vals[op.id][f.key]; if (x && x.ref && !geo.has(x.ref)) vals[op.id][f.key] = f.def; } return vals[op.id]; };
const panel = () => {
  const objs = selObjs(); sel = sel.filter(i => geo.has(i));
  $('sel').innerHTML = objs.length ? `<div class="chips">${objs.map(g => `<button class="chip" data-un="${g.id}" aria-label="${esc(G.nm(g))} 고르기 취소">${esc(G.nm(g))}${esc(info(g))} ✕</button>`).join('')}</div>` : '<p>점, 선, 원을 3개까지 골라 보세요.</p>';
  if (!objs.length) {
    $('list').innerHTML = `<h2>시작하기</h2><div class="start"><ul><li>‘점 찍기’를 누르고 빈 곳을 누르면 점이 생겨요. 선이나 원을 누르면 그 위에 붙은 점이 생겨요.</li><li>‘고르기’에서 객체를 누르면 만들 수 있는 것이 모두 나와요. 고르는 순서는 상관없어요.</li><li>속이 찬 점은 끌어서 움직일 수 있고, 그 점으로 만든 것도 함께 움직여요.</li></ul></div>`;
    return;
  }
  const A = [], B = [], Z = [];
  for (const op of G.opsFor(objs)) {
    const v = defs(op), rv = real(v), r = rv ? G.evaluate(op, objs, rv) : null;
    (op.input.length ? B : r.bad ? Z : A).push([op, r]);
  }
  const row = ([op, r]) => {
    const on = open === op.id, gs = r.bad ? [] : r.slots.filter(Boolean), need = op.input.length;
    if (r.bad && !need) return `<div class="op no${on ? ' open' : ''}"><button data-op="${op.id}" aria-expanded="${on}"><span><b>${esc(op.name)}</b><i><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</i></span></button></div>`;
    const ext = gs.length && gs.every(g => g.ext);
    return `<div class="op${on ? ' open' : ''}"><button data-op="${op.id}" aria-expanded="${on}">${thumb(objs, gs)}<span><b>${esc(op.name)}</b>${need ? `<i>${esc(op.input.map(f => f.label).join(', '))} 넣기</i>${r.bad && !on ? `<i><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</i>` : ''}` : ext ? '<i>선분끼리는 닿지 않지만 연장하면 만나요. 연장선의 교점을 만들까요?</i>' : ''}</span><em>${gs.length ? gs.length + '개' : '없음'}</em></button>${on ? more(op, r, gs) : ''}</div>`;
  };
  const nm = objs.map(G.nm).join(', ');
  $('list').innerHTML = (A.length ? `<h2>바로 만들 수 있는 것 <small>${A.length}가지</small></h2>${A.map(row).join('')}` : '') + (B.length ? `<h2>값을 넣어 만드는 것 <small>${B.length}가지</small></h2>${B.map(row).join('')}` : '') + (Z.length ? `<h2>지금은 만들 수 없는 것 <small>${Z.length}가지</small></h2>${Z.map(row).join('')}` : '');
  $('list').setAttribute('aria-label', nm + '(으)로 만들 수 있는 것');
};
const more = (op, r, gs) => {
  const v = vals[op.id]; let h = '';
  if (op.input.length) h += `<div class="fields">${op.input.map(f => { const x = v[f.key], ref = x && x.ref; return `<label for="f-${f.key}">${esc(f.label)}<input id="f-${f.key}" data-f="${f.key}" inputmode="${f.any ? 'text' : 'decimal'}" value="${ref ? esc(f1(G.len(geo.get(x.ref)))) : esc(x ?? '')}"></label>${f.len ? `<button class="alt" data-len="${f.key}" aria-pressed="${!!pickLen}">${ref ? esc(G.nm(geo.get(x.ref))) + '의 길이' : '선분 길이 쓰기'}</button>` : ''}`; }).join('')}</div>${pickLen ? '<p>작도판에서 길이로 쓸 선분을 눌러 주세요.</p>' : ''}`;
  return `<div class="more">${h}<div id="outs">${outs(r, gs)}</div></div>`;
};
const outs = (r, gs) => {
  if (r.bad) return `<p><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</p>`;
  if (gs.length === 1) return `<div class="outs"><button class="go" data-make="${r.slots.findIndex(Boolean)}">만들기</button></div>`;
  let n = 0;
  return `<p>원하는 것을 작도판이나 여기에서 고르세요.</p><div class="outs">${r.slots.map((g, i) => g ? `<button class="alt" data-make="${i}">${++n}${g.lab ? ' · ' + esc(g.lab) : ''}${g.ext ? ' · 연장선' : ''}</button>` : '').join('')}<button class="go" data-make="all">모두 만들기</button></div>`;
};
const how = o => {
  const n = i => { const g = byId(i); return g ? (g.name.startsWith('원') ? g.name : g.name) : '?'; };
  if (o.op === 'free') return '찍은 점';
  if (o.op === 'on') return `${n(o.par[0])} 위의 점`;
  if (o.op === 'end') return `${n(o.par[0])}의 끝점`;
  const v = Object.entries(o.v || {}).map(([k, x]) => { const f = G.byId[o.op].input.find(f => f.key === k); return f ? `${f.label.replace('(°)', '')} ${x.ref ? n(x.ref) + '의 길이' : x + (/°/.test(f.label) ? '°' : '')}` : ''; }).filter(Boolean);
  return `${o.par.map(n).join(', ')} → ${G.byId[o.op].name}${v.length ? ` (${v.join(', ')})` : ''}`;
};
const hist = () => {
  $('hist').innerHTML = doc.length ? `<h2>작도 순서 <small>${doc.length}개</small></h2><ol class="steps">${doc.map(o => `<li><button data-step="${o.id}" class="${sel.includes(o.id) ? 'on ' : ''}${o.hid || !geo.has(o.id) ? 'hid' : ''}"><b>${esc(o.name)}</b><span>${esc(how(o))}${!geo.has(o.id) ? ' · 지금 위치에서는 만들 수 없음' : o.hid ? ' · 숨김' : ''}</span></button></li>`).join('')}</ol>` : '';
};
const bar = () => {
  $('mSel').setAttribute('aria-pressed', mode === 'sel'); $('mPt').setAttribute('aria-pressed', mode === 'pt'); $('grid').setAttribute('aria-pressed', grid);
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('del').disabled = $('hide').disabled = !sel.length; $('showAll').disabled = !doc.some(o => o.hid); $('clear').disabled = !doc.length;
  cv.classList.toggle('pt', mode === 'pt');
};
const all = () => { calc(); sel = sel.filter(i => geo.has(i)); panel(); hist(); bar(); draw(); save(); };

/* ───── 작도판 조작 ───── */
const hit = (px, py, touch) => {
  const p = inv(px, py), tol = (touch ? 20 : 11) / view.k; let best = null;
  for (const o of visible()) {
    const g = geo.get(o.id); let d;
    if (g.t === 'P') d = G.dist(g, p) - tol * 1.2;
    else if (g.t === 'C') d = Math.abs(G.dist(g, p) - g.r);
    else { const f = G.foot(p, g); d = G.within(g, f) ? G.dist(f, p) : Math.min(...G.ends(g).map(e => G.dist(e, p))); }
    if (d > (g.t === 'P' ? 0 : tol)) continue;
    const score = g.t === 'P' ? d - 1e6 : d;
    if (!best || score < best.s) best = { s: score, id: o.id };
  }
  return best && best.id;
};
const snapTo = p => { if (!grid) return p; const st = view.k > 60 ? .5 : 1, q = { x: Math.round(p.x / st) * st, y: Math.round(p.y / st) * st }; return G.dist(p, q) * view.k < 13 ? q : p; };
const pts = new Map(); let g0 = null;
const xy = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const [x, y] = xy(e); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [x, y]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; g0 = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; }
  const slotEl = e.target.closest && e.target.closest('[data-slot]'), id = hit(x, y, e.pointerType === 'touch'), o = id && byId(id);
  g0 = { x, y, vx: view.x, vy: view.y, slot: slotEl ? +slotEl.dataset.slot : null, id, drag: o && (o.op === 'free' || o.op === 'on') ? o : null, moved: false };
});
cv.addEventListener('pointermove', e => {
  const [x, y] = xy(e);
  if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { const h = hit(x, y); if (h !== hover) { hover = h; cv.style.cursor = h && mode === 'sel' ? 'pointer' : ''; draw(); } } return; }
  pts.set(e.pointerId, [x, y]);
  if (pts.size === 2 && g0 && g0.pinch) {
    const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const p = inv(g0.mx, g0.my); view.k = Math.max(4, Math.min(600, view.k * d / g0.pinch)); view.x = p.x - (mx - W() / 2) / view.k; view.y = p.y + (my - H() / 2) / view.k;
    Object.assign(g0, { pinch: d, mx, my }); return draw();
  }
  if (!g0 || g0.pinch) return;
  if (!g0.moved && Math.hypot(x - g0.x, y - g0.y) < 6) return;
  if (!g0.moved) { g0.moved = true; if (g0.drag) snap(); }
  if (g0.drag) { const o = g0.drag, p = inv(x, y); if (o.op === 'free') Object.assign(o, snapTo(p)); else o.k = param(geo.get(o.par[0]), p); calc(); draw(); g0.busy ||= requestAnimationFrame(() => { if (g0) g0.busy = 0; panel(); }); }
  else { view.x = g0.vx - (x - g0.x) / view.k; view.y = g0.vy + (y - g0.y) / view.k; draw(); }
});
const up = e => {
  if (!pts.has(e.pointerId)) return;
  pts.delete(e.pointerId); const g = g0;
  if (!g || g.pinch) { if (!pts.size) { g0 = null; save(); } return; }
  g0 = null;
  if (g.moved) return all();
  if (e.type === 'pointercancel') return;
  if (mode === 'pt') {
    const p = inv(g.x, g.y), on = g.id && geo.get(g.id);
    if (on && on.t === 'P') return say('이미 점이 있는 자리예요.');
    snap(); const id = on ? add({ op: 'on', par: [g.id], k: param(on, p) }, 'P') : add({ op: 'free', par: [], ...snapTo(p) }, 'P');
    flash = [id]; setTimeout(() => { flash = []; draw(); }, 700); return all();
  }
  /* 점은 후보보다 먼저 고른다. 그다음이 후보, 그다음이 선과 원 */
  const pt = g.id && geo.get(g.id).t === 'P';
  if (g.slot != null && !pt && !pickLen) return make(G.byId[open], [g.slot]);
  if (g.id) return toggle(g.id);
  if (pickLen) { pickLen = null; return all(); }
  if (open) { open = null; return all(); }
  if (sel.length) { sel = []; all(); }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
const zoom = (f, px = W() / 2, py = H() / 2) => { const p = inv(px, py); view.k = Math.max(4, Math.min(600, view.k * f)); view.x = p.x - (px - W() / 2) / view.k; view.y = p.y + (py - H() / 2) / view.k; draw(); save(); };
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = xy(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), x, y); }, { passive: false });
const fit = () => {
  const b = []; for (const o of visible()) { const g = geo.get(o.id); if (g.t === 'P') b.push([g.x, g.y]); if (g.t === 'S') b.push([g.x1, g.y1], [g.x2, g.y2]); if (g.t === 'C') b.push([g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]); }
  if (!b.length) view = { x: 0, y: 0, k: 42 };
  else { const m = i => [Math.min(...b.map(p => p[i])), Math.max(...b.map(p => p[i]))], [a, c] = m(0), [d, f] = m(1); view = { x: (a + c) / 2, y: (d + f) / 2, k: Math.max(4, Math.min(90, (W() - 90) / Math.max(c - a, 1), (H() - 90) / Math.max(f - d, 1))) }; }
  draw(); save();
};

/* ───── 버튼 ───── */
const withKids = ids => { const s = new Set(ids); for (const o of doc) if (refs(o).some(r => s.has(r))) s.add(o.id); return s; };
const remove = () => {
  if (!sel.length) return; snap();
  /* 자동으로 붙은 끝점은 그 선분과 함께 사라진다 */
  const s = withKids(sel), n = s.size - sel.length; doc = doc.filter(o => !s.has(o.id)); sel = []; open = null; all();
  say(n ? `지웠어요. 이것으로 만든 ${n}개도 함께 지웠어요.` : '지웠어요.');
};
$('mSel').onclick = () => { mode = 'sel'; bar(); }; $('mPt').onclick = () => { mode = 'pt'; sel = []; open = null; pickLen = null; all(); };
$('undo').onclick = () => go(undo, redo); $('redo').onclick = () => go(redo, undo); $('del').onclick = remove;
$('hide').onclick = () => { snap(); doc.forEach(o => { if (sel.includes(o.id)) o.hid = true; }); sel = []; open = null; all(); };
$('showAll').onclick = () => { snap(); doc.forEach(o => delete o.hid); all(); };
$('grid').onclick = () => { grid = !grid; bar(); draw(); save(); };
$('clear').onclick = () => { snap(); doc = []; sel = []; open = null; all(); fit(); say('모두 지웠어요. ‘취소’로 되돌릴 수 있어요.'); };
$('zin').onclick = () => zoom(1.3); $('zout').onclick = () => zoom(1 / 1.3); $('fit').onclick = fit;
document.querySelector('aside').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.un) return toggle(+d.un);
  if (d.step) { const id = +d.step, o = byId(id); mode = 'sel'; if (!geo.has(id)) return say('지금 위치에서는 만들 수 없는 객체예요.'); if (o.hid) { snap(); delete o.hid; return all(); } return toggle(id); }
  if (d.op) {
    const op = G.byId[d.op], r = cur0(op); pickLen = null;
    if (open === d.op) open = null;
    else if (!r.bad && !op.input.length && r.slots.filter(Boolean).length === 1) return make(op, [r.slots.findIndex(Boolean)]);
    else open = d.op;
    panel(); draw(); if (open) { const f = $('list').querySelector(`[data-op="${open}"]`); f.focus({ preventScroll: true }); f.parentNode.scrollIntoView({ block: 'nearest' }); } return;
  }
  if (d.len) { pickLen = pickLen ? null : { op: open, key: d.len }; return all(); }
  if (d.make) { const { op, r } = cur(); make(op, d.make === 'all' ? r.slots.map((g, i) => g ? i : -1).filter(i => i >= 0) : [+d.make]); }
});
const cur0 = op => G.evaluate(op, selObjs(), real(defs(op)) || {});
$('list').addEventListener('input', e => {
  const k = e.target.dataset.f; if (!k) return;
  const t = e.target.value.trim(); vals[open][k] = t === '' ? NaN : Number(t);
  const { r } = cur(); $('outs').innerHTML = outs(r, r.bad ? [] : r.slots.filter(Boolean)); draw();
});
$('list').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f) { const b = $('outs').querySelector('.go'); if (b) b.click(); } });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
  if (z === 'z') { e.preventDefault(); e.shiftKey ? go(redo, undo) : go(undo, redo); } else if (z === 'y') { e.preventDefault(); go(redo, undo); }
  else if (e.key === 'Delete' || e.key === 'Backspace') remove();
  else if (e.key === 'Escape') { if (pickLen) pickLen = null; else if (open) open = null; else sel = []; all(); }
});

/* ───── 시작 ───── */
const sample = () => {
  const p = (x, y) => add({ op: 'free', par: [], x, y }, 'P');
  const a = p(-5, 2), b = p(-1, 3), c = p(-6, -3), d = p(5, -2), e = p(3, 2), f = p(5, 2);
  add({ op: '점점-2', par: [c, d], slot: 0 }, 'L'); add({ op: '점점-6', par: [e, f], slot: 0 }, 'C'); sel = [a, b];
};
const boot = d => {
  let s = d && d.doc ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem('logic-geo-1')); } catch {}
  if (s && Array.isArray(s.doc) && s.doc.every(o => ['free', 'on', 'end'].includes(o.op) || G.byId[o.op])) { doc = s.doc; nextId = s.nextId; view = s.view || view; grid = s.grid !== false; all(); }
  else { sample(); all(); fit(); }
};
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(state);
hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
const ro = new ResizeObserver(() => draw()); ro.observe(cv);
}
