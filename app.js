{
const G = Geo, $ = id => document.getElementById(id), cv = $('cv'), TAU = 2 * Math.PI;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const f1 = n => String(+n.toFixed(2));

/* ───── 문서: 만든 순서대로의 목록. 좌표는 매번 다시 계산한다 ─────
   {id,name,op,par:[id],v:{},slot,part,hid} — op: 'free'|'on'|'end'(처음 구간의 끝)|'tip'(보이는 끝, 다듬으면 따라감)|'xf'(이동·회전·대칭)|항목번호
   full:true 무한 직선이나 완전한 원으로 보임(우클릭) · vir:true 가상점 · tmp:true 아직 아무것도 만들지 않은 가상점(선택을 풀면 사라짐) · rng:[끝,끝] 다듬어서 정한 구간
   st:{c 색, w 굵기, d 선 종류, s 점 지름, p 점 모양} 기본과 다른 것만 · hid:true 숨김
   iv:[…] 만들 때 고른 선의 보이는 구간(재료마다 하나, 처음 구간에 대한 비율). 새 선분의 길이를 여기서 정한다 · lg:1 이 규칙이 생기기 전에 그린 것 */
const VER = 3;
let doc = [], nextId = 1, raw = new Map(), geo = new Map(), seen = new Map(), sel = [], open = null, mode = 'sel', vals = {}, pickLen = null;
const DEF = { pc: null, ps: 7, pp: 'dot', lc: null, lw: 1.5, ld: 'solid' };
let opts = { grid: true, snap: true, gsnap: false, keep: true, nopt: false, def: { ...DEF } };
let ghost = false, peek = null, byTouch = false, multi = false, an = null, spot = null, lookOpen = false; /* 숨긴 것 보기, 잠깐 보일 숨긴 것, 손가락으로 눌렀는지, 해석에서 여러 개 고르기, 해석 결과, 해석에서 가리킨 자리 */
let undo = [], redo = [], view = { x: 0, y: 0, k: 42 }, tipT, flash = [], hover = null, cands = [], hot = [], mark = null, T = null, live = null;
let typed = null, tyAt = 0, tyOne = -1, ty = null; /* 치고 있는 글자, 지금 보는 뜻, 그 안의 하나(-1은 모두), 풀이 */

/* 다듬은 구간은 나중에 만든 도형을 기준으로 삼을 수도 있어서, 값이 멈출 때까지 다시 계산한다 */
const calc = () => {
  let prev = new Map(), last = '';
  const anyRng = doc.some(o => o.rng);
  for (let n = 0; n < (anyRng ? 6 : 1); n++) {
    raw = new Map(); geo = new Map(); seen = new Map(); /* seen: 늘리기 전의 모습 */
    for (const o of doc) {
      let g = base(o); if (!g) continue;
      g = { ...g, id: o.id, name: o.name }; raw.set(o.id, g);
      if (o.rng) g = { ...G.ranged(g, o.rng, id => geo.get(id) || prev.get(id)), id: o.id, name: o.name };
      seen.set(o.id, g);
      if (o.full) { const own = raw.get(o.id), seg = own.t === 'S' || own.own ? G.segOf(g) : null; g = G.widen(g); if (seg) g.seg = seg; }
      geo.set(o.id, g);
    }
    if (!anyRng) break;
    const now = JSON.stringify([...geo.values()].map(g => [g.r, g.arc, g.x1, g.y1, g.x2, g.y2, g.x, g.y])); if (now === last) break;
    last = now; prev = geo;
  }
};
const base = o => {
  if (o.op === 'free') return G.P(o.x, o.y);
  const ps = o.par.map(id => geo.get(id)); if (!ps.every(Boolean)) return null;
  if (o.op === 'on') return onPoint(raw.get(o.par[0]), o.k);
  if (o.op === 'end') { const r = raw.get(o.par[0]); return r.t === 'S' ? G.ends(r)[o.slot] : null; }
  if (o.op === 'tip') return tipOf(seen.get(o.par[0]), o.slot);
  if (o.op === 'xf') return G.xform(ps[0], ps.slice(1), o.v);
  const v = real(o.v), op = G.byId[o.op]; if (!v) return null;
  const objs = o.iv ? ps.map((g, i) => o.iv[i] ? { ...g, ex: spanPts(raw.get(o.par[i]), o.iv[i]) } : g) : ps, r = G.evaluate(op, objs, v), s = r.bad ? null : r.raw[o.slot];
  if (!s) return null;
  return G.dress(op, objs, o.part != null ? s.s && s.s[o.part] : s, o.lg);
};
const tipOf = (g, k) => !g ? null : g.t === 'S' ? G.ends(g)[k] : g.t === 'C' ? (g.arc ? G.at1(g, g.arc[0] + k * g.arc[1]) : null) : g.r && isFinite(g.r[k]) ? G.at1(g, g.r[k]) : null;
/* 고른 선의 보이는 구간을 처음 구간에 대한 비율로 적고, 다시 두 끝으로 푼다. 끝이 없으면 null */
const base0 = r => r.t === 'S' ? [0, G.len(r)] : r.r && isFinite(r.r[0] + r.r[1]) ? r.r : [0, 1];
const spanOf = id => { const r = raw.get(id), g = geo.get(id); if (r.t === 'P' || r.t === 'C') return null; const [a, b] = base0(r); return (g.full || (g.t === 'L' && !g.r) ? [-Infinity, Infinity] : G.shown(r, g)).map(t => isFinite(t) ? (t - a) / (b - a) : null); };
const spanPts = (r, f) => { const [a, b] = base0(r); return f.map(k => k === null ? null : G.at1(r, a + k * (b - a))); };
const born = (op, objs) => ({ op: op.id, par: objs.map(o => o.id), ...(objs.some(G.isLine) && { iv: objs.map(o => spanOf(o.id)) }) });
/* par는 만들 때 이미 정해진 순서로 저장한다. 점을 합쳐도 그 순서를 지켜야 자리 번호가 바뀌지 않는다 */
/* 값 자리에 선분을 찍었으면 그 길이를 쓴다 */
const real = v => {
  const r = {};
  for (const k in v) { if (v[k] && v[k].ref) { const s = geo.has(v[k].ref) && G.segOf(geo.get(v[k].ref)); if (!s) return null; r[k] = G.len(s); } else r[k] = v[k]; }
  return r;
};
const onPoint = (g, k) => g.t === 'S' ? G.P(g.x1 + k * (g.x2 - g.x1), g.y1 + k * (g.y2 - g.y1)) : G.at1(g, k);
const param = (g, p) => g.t === 'S' ? G.par1(g, p) / G.len(g) : G.par1(g, p);
const byId = id => doc.find(o => o.id === id);
const refs = o => [...o.par, ...Object.values(o.v || {}).map(x => x && x.ref).filter(Boolean)];
const visible = () => doc.filter(o => !o.hid && geo.has(o.id));
const specs = o => o.full ? [null, null] : o.rng || [{ d: 0 }, { d: 1 }];

const LAST = 'logic-geo-1-last'; /* 모두 지우기 직전의 그림. 새로 고친 뒤에도 취소로 되살린다 */
const save = () => { try { localStorage.setItem('logic-geo-1', JSON.stringify(state())); if (doc.length) localStorage.removeItem(LAST); } catch {} };
const state = () => ({ ver: VER, doc, nextId, view, opts });
const pack = v => JSON.stringify(v ? [doc, nextId, view] : [doc, nextId]);
const snap = v => { undo.push(pack(v)); if (undo.length > 200) undo.shift(); redo = []; };
const go = (from, to) => { if (!from.length) return; $('tip').innerHTML = ''; typed = null; const was = JSON.parse(from.pop()); to.push(pack(was[2])); [doc, nextId] = was; if (was[2]) view = was[2]; sel = []; open = null; pickLen = null; live = null; if (T) reset(); all(); };

const naming = t => {
  const used = new Set(doc.map(o => o.name));
  if (t === 'C') { for (let i = 1; ; i++) if (!used.has('원' + i)) return '원' + i; }
  const base = t === 'P' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; ; i++) { const n = base[i % 26] + (i >= 26 ? Math.floor(i / 26) : ''); if (!used.has(n)) return n; }
};
/* 새로 만드는 것에 지금 정해 둔 모양을 입힌다. 기본과 같으면 적지 않는다 */
const stamp = t => { const d = opts.def, k = t === 'P' ? { c: 'pc', s: 'ps', p: 'pp' } : { c: 'lc', w: 'lw', d: 'ld' }, st = {}; for (const x in k) if (d[k[x]] !== DEF[k[x]]) st[x] = d[k[x]]; return Object.keys(st).length ? { st } : {}; };
const styled = o => ({ c: null, w: 1.5, d: 'solid', s: 7, p: 'dot', ...o.st });
const add = (o, t) => { const n = { id: nextId++, name: naming(t), v: {}, ...stamp(t), ...o }; doc.push(n); return n.id; };
/* 같은 것이 이미 있으면 새로 만들지 않는다. 두 끝이 정해진 선분은 끝까지 같아야 같은 것 */
const existing = g => visible().find(o => { const x = geo.get(o.id); return G.same(x, g) || (g.t === 'S' && x.t === 'L' && x.r && G.segOf(x) && G.same(G.segOf(x), g)); });
/* 세 점을 지나는 원 하나와 호 셋은 같은 원 위에 있어도 다른 후보 */
const ARC = ['점점점-1', '점점점-15'], near0 = x => Math.min(G.norm(x), G.norm(-x)) < 1e-6, sameArc = (a, b) => !a.arc === !b.arc && (!a.arc || (near0(a.arc[0] - b.arc[0]) && Math.abs(a.arc[1] - b.arc[1]) < 1e-6));
const drawn = (op, g) => { const e = existing(g); return e && !(ARC.includes(op.id) && !sameArc(geo.get(e.id), g)) ? e : null; };
const say = (m, why = '') => { $('tip').innerHTML = `<span>${esc(m)}${why ? `<small>${esc(why)}</small>` : ''}</span>`; clearTimeout(tipT); tipT = setTimeout(() => { $('tip').innerHTML = ''; }, why ? 8000 : 4200); };
const blink = (ids, ms = 1400) => { flash = ids; setTimeout(() => { flash = []; draw(); }, ms); };
const names = ids => ids.map(i => geo.has(i) ? G.nm(geo.get(i)) : '').filter(Boolean).join(', ');
/* 뜻이 있는 끝에는 점도 함께 생긴다 */
const addEnds = id => { calc(); const g = raw.get(id); if (!g || g.t !== 'S') return; G.ends(g).forEach((p, k) => { if (!existing(p)) { add({ op: 'end', par: [id], slot: k }, 'P'); calc(); } }); };

/* 후보에서 고른 자리들을 실제 객체로 만든다 */
const make = (op, slots, second, given, from, keep) => {
  const objs = from || selObjs(), v = { ...(given || vals[op.id]) }, r = G.evaluate(op, objs, real(v) || {}), ids = [], had = [], full = op.inf ? !second : op.whole || second; let turned = false;
  if (r.bad) return;
  const kept = keep ? [...sel] : []; snap();
  for (const i of slots) {
    const g = r.slots[i], parts = g.t === 'T' ? g.s.map((s, part) => [s, part]) : [[G.dress(op, objs, g), null]];
    for (const [s, part] of parts) {
      const e = existing(s);
      if (e && ARC.includes(op.id)) {
        /* 이미 있는 원이나 호의 모양만 바꾼다 */
        if (!drawn(op, full ? G.widen(s) : s)) { turned = true; if (full) e.full = true; else { delete e.full; if ([...ARC, '점점점-14'].includes(e.op) && [...e.par].sort().join() === objs.map(o => o.id).sort().join()) { delete e.rng; delete e.lg; Object.assign(e, { op: op.id, par: objs.map(o => o.id), slot: i }); } else setRng(e, [s.arc[0], s.arc[0] + s.arc[1]].map(t => ({ p: objs.find(o => G.dist(o, G.at1(s, t)) < 1e-5).id }))); } }
        had.push(e.id); continue;
      }
      if (e) { had.push(e.id); if (second && !op.inf && s.t !== 'P') e.full = true; continue; }
      const id = add({ ...born(op, objs), v, slot: i, ...(part != null && { part }), ...(full && (s.t === 'P' ? { vir: true } : { full: true })) }, s.t);
      ids.push(id); addEnds(id);
    }
  }
  calc(); sel = []; open = null; typed = null;
  if (keep) joinSel(ids[0] || had[0], kept);
  if (turned) { blink(had); say(names(had) + ' 모양으로 바꿨어요.', op.fact); }
  else if (!ids.length) { if (!second) undo.pop(); blink(had); say('이미 그려져 있어요: ' + names(had)); }
  else { blink(ids); say('만들었어요: ' + names(ids) + (keep ? '. 함께 골랐어요.' : '') + (op.arcs && !full && byTouch ? '. 길게 누르면 완전한 원이 돼요.' : ''), op.fact); }
  all();
};

/* 새로 생긴 점을 고른 것에 이어서 더한다 */
const joinSel = (id, kept) => { if (kept.length && kept.length < 3 && !kept.includes(id)) { sel = [...kept, id]; mode = 'sel'; return true; } sel = kept; return false; };
/* 같은 항목을 값만 바꿔 여러 개 */
const makeBatch = (w, full) => {
  const objs = w.objs, ids = [], had = []; snap();
  w.each.forEach(({ v, slot }, i) => {
    const e = existing(G.dress(w.op, objs, w.slots[i])), t = w.slots[i].t; if (e) { had.push(e.id); if (full && t !== 'P') e.full = true; return; }
    const id = add({ ...born(w.op, objs), v, slot, ...(full && (t === 'P' ? { vir: true } : { full: true })) }, t); ids.push(id); addEnds(id);
  });
  calc(); sel = []; typed = null;
  if (!ids.length) { if (!full) undo.pop(); blink(had); say('이미 그려져 있어요: ' + names(had)); } else { blink(ids); say(`${ids.length}개를 만들었어요.${w.note ? ' ' + w.note : ''}${had.length ? ` ${had.length}개는 이미 있어요.` : ''}`, w.op.fact); }
  all();
};
/* 친 숫자의 뜻 하나를 만든다 */
const makeTyped = (w, slots, full) => {
  if (w.batch) return makeBatch(w, full);
  if (!w.xy) return make(w.op, slots, full, w.v, w.objs, w.rel);
  const n = doc.length; snap(); const { x, y } = w.slots[0], id = place({ p: G.P(x, y) });
  if (doc.length === n) undo.pop(); typed = null; const j = joinSel(id, sel); blink([id]); say(j ? `${names([id])}도 함께 골랐어요.` : doc.length === n ? '이미 점이 있는 자리예요.' : '만들었어요: ' + names([id])); all();
};
const take = (c, full) => c.done ? (blink([c.done]), say('이미 그려져 있어요: ' + names([c.done])), draw()) : c.w ? makeTyped(c.w, [c.slot], full) : make(c.op, [c.slot], full);
const slotsOf = w => w.slots.map((g, i) => g ? i : -1).filter(i => i >= 0);

const selObjs = () => G.canon(sel.map(i => geo.get(i)).filter(Boolean).map(G.asSeen));
const toggle = id => {
  if (pickLen) {
    const g = geo.get(id);
    if (g.t === 'P' || g.t === 'C' || !G.segOf(g)) return say('길이로 쓰려면 두 끝이 정해진 선분을 골라 주세요.');
    vals[pickLen.op][pickLen.key] = { ref: id }; pickLen = null; return all();
  }
  if (sel.includes(id)) sel = sel.filter(x => x !== id);
  else if (sel.length === 3) return say('한 번에 3개까지 고를 수 있어요.');
  else sel = [...sel, id];
  open = null; all();
};
/* 우클릭: 선분 ↔ 무한 직선, 호 ↔ 완전한 원 */
const stretch = ids => {
  const cs = ids.map(byId).filter(o => geo.get(o.id).t !== 'P'); if (!cs.length) return;
  snap(); const same = [];
  cs.forEach(o => { if (o.full) { delete o.full; calc(); const g = geo.get(o.id); if ((g.t === 'C' && !g.arc) || (g.t === 'L' && !g.r)) same.push(o.id); } else { const g = geo.get(o.id); if ((g.t === 'C' && !g.arc) || (g.t === 'L' && !g.r)) same.push(o.id); else o.full = true; } });
  calc(); if (same.length === cs.length) { undo.pop(); say(`${names(same)}: 줄여 보일 구간이 정해져 있지 않아요. 다듬기로 자를 수 있어요.`); } else say(names(cs.map(o => o.id)) + ' 모양으로 바꿨어요.');
  all();
};

/* ───── 작도판에 보일 모든 후보 ───── */
const findCands = () => {
  cands = []; ty = null;
  if (typed != null) {
    const objs = selObjs(); ty = G.typed(objs, typed, visible().map(o => G.asSeen(geo.get(o.id))).filter(G.isLine)); tyAt = Math.min(tyAt, Math.max(0, ty.list.length - 1));
    /* 한꺼번에 만드는 뜻의 '양쪽'은 그것을 볼 때만 한 묶음으로 나온다 */
    const at0 = ty.list[tyAt], veil = w => w.batch && (w.both ? w !== at0 : at0.both && at0.grp === w.grp);
    ty.list.forEach((w, at) => (veil(w) ? [] : slotsOf(w)).forEach((slot, k) => { const g0 = w.slots[slot]; cands.push({ w, at, k, op: w.op, slot, g: w.op ? G.look(w.op, w.objs, g0) : g0, title: w.name + (g0.lab ? ` · ${g0.lab}` : '') }); }));
    return;
  }
  if (mode !== 'sel' || ghost || !sel.length || pickLen) return;
  const objs = selObjs(), list = open ? [G.byId[open]] : G.opsFor(objs).filter(o => !o.input.length);
  for (const op of list) {
    const v = op.input.length ? real(vals[op.id] || {}) : {}; if (!v) continue;
    const r = G.evaluate(op, objs, v); if (r.bad) continue;
    r.slots.forEach((g0, slot) => {
      if (!g0) return; const g = G.look(op, objs, g0);
      const was = !open && (g.t === 'T' ? g.s.every(existing) : drawn(op, g)); if (was && !ARC.includes(op.id)) return;
      if (!open && cands.some(c => G.same(c.g, g) && !(ARC.includes(op.id) && ARC.includes(c.op.id)))) return;
      cands.push({ op, slot, g, ...(was && { done: was.id }), title: op.name + (g0.lab ? ` · ${g0.lab}` : '') + (g0.ext ? ' · 연장하면 만나는 점' : '') });
    });
  }
};

/* ───── 그리기 ───── */
const W = () => cv.clientWidth, H = () => cv.clientHeight;
const X = x => W() / 2 + (x - view.x) * view.k, Y = y => H() / 2 - (y - view.y) * view.k;
const inv = (px, py) => ({ x: view.x + (px - W() / 2) / view.k, y: view.y - (py - H() / 2) / view.k });
/* 도형 → SVG. 화면 변환 함수와 화면 크기를 받아 작은 그림에도 같이 쓴다 */
const shape = (g, fx, fy, k, w, h, at, r = 5) => {
  if (g.t === 'T') return g.s.map(s => shape(s, fx, fy, k, w, h, at, r)).join('');
  if (g.t === 'P') return `<circle cx="${fx(g.x)}" cy="${fy(g.y)}" r="${r}" ${at.replace(/fill="none"/, 'fill="currentColor"')}/>`;
  if (g.t === 'S' && g.full) g = G.li(g);
  if (g.t === 'S') return `<line x1="${fx(g.x1)}" y1="${fy(g.y1)}" x2="${fx(g.x2)}" y2="${fy(g.y2)}" ${at}/>`;
  if (g.t === 'C' && g.arc) {
    const [a, s] = g.arc, q = t => { const p = G.at1(g, t); return `${fx(p.x)} ${fy(p.y)}`; };
    if (g.r * k < 20000) return `<path d="M${q(a)}A${g.r * k} ${g.r * k} 0 ${s > Math.PI ? 1 : 0} 0 ${q(a + s)}" ${at}/>`;
    return `<path d="M${Array.from({ length: 121 }, (_, i) => q(a + s * i / 120)).join('L')}" ${at}/>`;
  }
  if (g.t === 'C' && g.r * k < 20000) return `<circle cx="${fx(g.x)}" cy="${fy(g.y)}" r="${g.r * k}" ${at}/>`;
  let x = fx(g.x), y = fy(g.y), dx = g.dx, dy = -g.dy;
  if (g.t === 'C') { /* 아주 큰 원은 화면 근처에서 접선으로 근사 */ const a = Math.atan2(h / 2 - y, w / 2 - x); x += g.r * k * Math.cos(a); y += g.r * k * Math.sin(a); dx = -Math.sin(a); dy = Math.cos(a); }
  const t = (w / 2 - x) * dx + (h / 2 - y) * dy, m = w + h; let lo = t - m, hi = t + m;
  if (g.t === 'L' && g.r) { lo = Math.max(lo, g.r[0] * k); hi = Math.min(hi, g.r[1] * k); if (lo >= hi) return ''; }
  return `<line x1="${x + lo * dx}" y1="${y + lo * dy}" x2="${x + hi * dx}" y2="${y + hi * dy}" ${at}/>`;
};
const big = (g, at, r) => shape(g, X, Y, view.k, W(), H(), at, r);
const midT = g => g.t === 'C' ? (g.arc ? g.arc[0] + g.arc[1] / 2 : Math.PI / 4) : null;
const anchor = g => { /* 이름표와 번호를 놓을 자리 (화면 좌표) */
  if (g.t === 'T') { const m = (i, j) => g.s.reduce((a, s) => a + s[i] + s[j], 0) / g.s.length / 2; return [X(m('x1', 'x2')), Y(m('y1', 'y2'))]; }
  if (g.t === 'P') return [X(g.x) + 9, Y(g.y) - 9];
  if (g.t === 'S' && !g.full) return [X((g.x1 + g.x2) / 2) + 8, Y((g.y1 + g.y2) / 2) - 8];
  const inside = p => p[0] > 24 && p[0] < W() - 60 && p[1] > 24 && p[1] < H() - 24, c = [], put = p => c.push([X(p.x) + 6, Y(p.y) - 6]);
  if (g.t === 'C') { const n = g.arc ? g.arc[1] / 24 : Math.PI / 12 * 5; for (let i = 0; i < 24; i++) put(G.at1(g, midT(g) + (g.arc ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * n : i * n))); }
  else if (g.r && isFinite(g.r[0] + g.r[1])) for (const f of [.8, .6, .4, .2, .5]) put(G.at1(g, g.r[0] + f * (g.r[1] - g.r[0])));
  else { const l = G.li(g), t = G.par1(l, inv(W() / 2, H() / 2)), R = Math.min(W(), H()) / view.k; for (const s of [.42, .36, .3, -.42, -.3, .2, -.2, 0]) { const u = t + s * R; if (!g.r || (u > g.r[0] && u < g.r[1])) put(G.at1(l, u)); } if (!c.length) put(G.at1(l, isFinite(g.r[0]) ? g.r[0] : g.r[1])); }
  return c.find(inside) || c[0];
};
const badge = (g, n) => {
  const ok = ([x, y]) => x > 16 && x < W() - 16 && y > 16 && y < H() - 16, sc = p => [X(p.x), Y(p.y)];
  if (g.t === 'C') { /* 번호가 겹치지 않게 둘레에서 돌려 놓고, 아주 큰 원은 화면에 보이는 호 위에 놓는다 */
    if (g.arc) { const [a, s] = g.arc; return [.5, .35, .65, .2, .8, .1, .9].map((f, i) => sc(G.at1(g, a + s * ((f + n * .13) % 1)))).find(ok) || sc(G.at1(g, midT(g))); }
    const o = inv(W() / 2, H() / 2), a0 = Math.atan2(o.y - g.y, o.x - g.x), st = 40 / (g.r * view.k);
    const as = [...Array(16).keys()].map(i => n * 2.4 + i * .4).concat([...Array(60).keys()].map(i => a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * st));
    return as.map(a => sc(G.at1(g, a))).find(ok) || sc(G.at1(g, a0));
  }
  if (g.t === 'S') { const p = onPoint(g, .5 + (n % 5 - 2) * .1); return sc(p); }
  if (g.t === 'L' && g.r) return sc(G.at1(g, g.r[0] + (g.r[1] - g.r[0]) * (n % 2 ? .15 : .85)));
  const [x, y] = anchor(g); return g.t === 'T' ? [x, y] : [x + 8, y - 8];
};
/* 격자, 축, 눈금 숫자 */
const gridStep = () => { const q = 36 / view.k, p = 10 ** Math.floor(Math.log10(q)); return ([1, 2, 5, 10].find(m => m * p >= q) || 10) * p; };
const drawGrid = () => {
  const w = W(), h = H(), g = gridStep(), a = inv(0, h), b = inv(w, 0), ox = X(0), oy = Y(0); let d = '', t = '';
  const dec = Math.max(0, -Math.floor(Math.log10(g) + 1e-9)), num = n => n.toFixed(dec).replace('-', '−');
  const ly = Math.min(Math.max(oy + 15, 15), h - 5), right = ox < 34, lx = right ? Math.max(ox + 5, 5) : Math.min(ox - 5, w - 5), at = 'fill="var(--soft)" font-size="13" style="font-weight:400"';
  for (let i = Math.ceil(a.x / g); i * g < b.x; i++) { const x = X(i * g); d += `M${x} 0V${h}`; if (i) t += `<text x="${x}" y="${ly}" text-anchor="middle" ${at}>${num(i * g)}</text>`; }
  for (let i = Math.ceil(a.y / g); i * g < b.y; i++) { const y = Y(i * g); d += `M0 ${y}H${w}`; if (i) t += `<text x="${lx}" y="${y + 4}" text-anchor="${right ? 'start' : 'end'}" ${at}>${num(i * g)}</text>`; }
  if (ox > 0 && ox < w && oy > 0 && oy < h) t += `<text x="${ox - 5}" y="${oy + 15}" text-anchor="end" ${at}>0</text>`;
  const ax = `<path d="M0 ${oy}H${w}M${ox} 0V${h}" stroke="var(--soft)" stroke-width="1.5" fill="none"/>`;
  if (oy > 0 && oy < h) t += `<text x="${w - 8}" y="${oy - 8}" text-anchor="end" fill="var(--soft)" font-size="15">x</text>`;
  if (ox > 0 && ox < w) t += `<text x="${ox + 8}" y="16" fill="var(--soft)" font-size="15">y</text>`;
  return `<path d="${d}" stroke="var(--grid)" stroke-width="1.5" fill="none"/>${ax}<g class="ax">${t}</g>`;
};
const cur = () => {
  if (!open) return null;
  const op = G.byId[open], objs = selObjs(), v = real(vals[open] || {});
  return { op, r: v ? G.evaluate(op, objs, v) : { slots: [], bad: { kind: '없음', msg: '길이로 쓴 선분이 사라졌어요.', who: [] } } };
};
/* 끝없는 선은 보조선 모양으로. 두 점을 잇는 선분에서 나온 것이면 원래 구간만 진하게 */
const endless = g => g.t === 'S' ? !!g.full : g.t === 'L' && !(g.r && isFinite(g.r[0] + g.r[1]));
const core = o => {
  const r = raw.get(o.id), g = o.rng ? G.ranged(r, o.rng, id => geo.get(id)) : r; if (g.t === 'S') return g; if (r.t !== 'S' && !(r.own && isFinite(r.r[0] + r.r[1]))) return null;
  const [a, b] = G.shown(r, g), [p, q] = base0(r), lo = Math.max(p, a), hi = Math.min(q, b); return hi - lo > 1e-6 ? G.S(G.at1(r, lo), G.at1(r, hi)) : null;
};
const DASH = { dash: [8, 5], dot: [.1, 4], dashdot: [10, 4, .1, 4] }, dashOf = (d, w) => DASH[d] ? ` stroke-dasharray="${DASH[d].map(x => +(x * Math.max(1, w / 1.5)).toFixed(2)).join(' ')}"` : '';
/* 점 하나. 속이 찬 점은 끌 수 있고, 속이 빈 점은 다른 것에서 정해진다 */
const dot = (g, st, col, free) => {
  const x = X(g.x), y = Y(g.y), r = st.s / 2, k = st.p === 'x' ? r * .85 + .5 : r + 1;
  if (st.p === 'cross') return `<path d="M${x - k} ${y}H${x + k}M${x} ${y - k}V${y + k}" stroke="${col}" stroke-width="1.6" fill="none"/>`;
  if (st.p === 'x') return `<path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" stroke="${col}" stroke-width="1.6" fill="none"/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${free && st.p === 'dot' ? col : 'var(--bg)'}" stroke="${col}" stroke-width="1.6"/>`;
};
/* 해석에서 겹쳐 그리는 거리와 각 */
const overlay = ms => ms.map(m => {
  const at = 'fill="none" stroke="var(--hot)" stroke-width="1.5"', txt = (x, y, t, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" fill="var(--why)" font-size="15">${esc(t)}</text>`;
  if (m.t === 'pt') return `<circle cx="${X(m.p.x)}" cy="${Y(m.p.y)}" r="5" ${at}/>`;
  if (m.t === 'seg') { const [x1, y1, x2, y2] = [X(m.a.x), Y(m.a.y), X(m.b.x), Y(m.b.y)], h = Math.hypot(x2 - x1, y2 - y1) || 1; let nx = -(y2 - y1) / h, ny = (x2 - x1) / h; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; } return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${at} stroke-dasharray="5 4"/>${txt((x1 + x2) / 2 + nx * 14, (y1 + y2) / 2 + ny * 14 + 5, m.label, Math.abs(nx) > .7 ? (nx > 0 ? 'start' : 'end') : 'middle')}`; }
  const x = X(m.c.x), y = Y(m.c.y), R = 30, q = (t, r = R) => [x + r * Math.cos(t), y - r * Math.sin(t)], a = q(m.a0), b = q(m.a0 + m.sw), l = q(m.a0 + m.sw / 2, 52);
  if (m.right) { const k = 14, [p, c, r] = [q(m.a0, k), q(m.a0 + Math.PI / 4, k * Math.SQRT2), q(m.a0 + m.sw, k)]; return `<path d="M${p}L${c}L${r}" ${at}/>${txt(l[0], l[1] + 5, m.label)}`; }
  return `<path d="M${a}A${R} ${R} 0 ${m.sw > Math.PI ? 1 : 0} 0 ${b}" ${at}/>${txt(l[0], l[1] + 5, m.label)}`;
}).join('');
/* 작도판 전체의 그림. out이면 내보낼 그림이라 그린 것과 이름만 */
const scene = out => {
  let s = opts.grid ? drawGrid() : '';
  const c = out ? null : cur(), bad = c && c.r.bad ? c.r.bad.who : [], on = out ? [] : T ? [...T.tg, ...T.rf] : sel, fl = out ? [] : flash, hv = out ? null : hover;
  const ord = [...visible()].sort((a, b) => (geo.get(a.id).t === 'P') - (geo.get(b.id).t === 'P')), aux = !out && !open && cands.length, now = x => typed != null && x.at === tyAt && (tyOne < 0 || x.k === tyOne);
  /* 점 숨기기: 고른 것, 가리킨 것, 고른 도형을 정하는 점, 방금 만든 점, 끄는 점만 보인다 */
  const near = opts.nopt ? new Set(out ? [] : [...on, ...flash, ...bad, hover, g0 && g0.moved && g0.drag && g0.drag.id, g0 && g0.to, ...on.flatMap(i => byId(i) ? byId(i).par : [])]) : null, veil = o => (out && o.vir) || (near && geo.get(o.id).t === 'P' && !near.has(o.id));
  for (const o of ord) if (on.includes(o.id)) { const z = styled(o); s += `<g class="halo" opacity=".28">${big(geo.get(o.id), `fill="none" stroke="var(--sel)" stroke-width="${z.w + 7}" stroke-linecap="round" style="color:var(--sel)"`, z.s / 2 + 1.5)}</g>`; }
  /* 숨긴 것 보기, 작도 순서에서 가리킨 숨긴 것 */
  if (!out) for (const o of doc) if (o.hid && geo.has(o.id) && (ghost || peek === o.id)) {
    const g = geo.get(o.id), h = hv === o.id || peek === o.id, col = h ? 'var(--hot)' : 'var(--soft)', [x, y] = anchor(g);
    s += `<g class="ghost" opacity="${h ? 1 : .35}">${g.t === 'P' ? dot(g, styled(o), col, true) : big(g, `fill="none" stroke="${col}" stroke-width="${h ? 2.6 : 1.5}" stroke-linecap="round"`)}<text x="${x}" y="${y}" fill="${col}" font-size="16">${esc(g.t === 'C' ? G.nm(g) : o.name)}</text></g>`;
  }
  /* 선 후보는 그린 것 아래에, 점 후보는 위에. 이미 있는 것, 목록에만 두는 것, 겹친 호 셋은 가리킬 때만 */
  const cand = (x, i) => {
    const h = hot.includes(i), str = open || h || now(x), col = h ? 'var(--hot)' : 'var(--new)'; if (!str && (x.done || (x.op && (x.op.quiet || x.op.arcs)))) return '';
    if (x.g.t === 'P') return `<g class="cand" data-c="${i}"><circle cx="${X(x.g.x)}" cy="${Y(x.g.y)}" r="${h ? 7 : 5}" fill="${col}" stroke="var(--bg)" stroke-width="2"/></g>`;
    return `<g class="cand" data-c="${i}" style="color:${col}" opacity="${str ? 1 : .85}">` + big(x.g, `fill="none" stroke="${col}" stroke-width="${h ? 2.6 : open || now(x) ? 1.5 : .8}"${h ? '' : ' stroke-dasharray="5 4"'}`) + '</g>';
  };
  if (aux) cands.forEach((x, i) => { if (x.g.t !== 'P' && !hot.includes(i)) s += cand(x, i); });
  for (const o of ord) {
    if (veil(o)) continue;
    const g = geo.get(o.id), st = styled(o), sl = on.includes(o.id), hi = fl.includes(o.id) || bad.includes(o.id), col = hi ? 'var(--hot)' : sl ? 'var(--sel)' : st.c || 'var(--ink)', free = o.op === 'free' || o.op === 'on', w = hi ? st.w + 1 : st.w;
    if (o.vir) { s += `<g class="vir"${hi || sl ? '' : ' opacity=".7"'}><circle cx="${X(g.x)}" cy="${Y(g.y)}" r="4.5" fill="var(--bg)" stroke="${hi || sl ? col : 'var(--soft)'}" stroke-width="1.5" stroke-dasharray="2.5 2"/><circle cx="${X(g.x)}" cy="${Y(g.y)}" r="1.5" fill="${hi || sl ? col : 'var(--soft)'}"/></g>`; continue; }
    if (endless(g)) { const c = core(o); s += `<g class="inf">${big(g, `fill="none" stroke="${hi || sl ? col : 'var(--inf)'}" stroke-width="${hi || sl ? 1.5 : .8}" stroke-dasharray="8 5"`)}${c ? big(c, `fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${dashOf(st.d, w)}`) : ''}</g>`; continue; }
    s += g.t === 'P' ? dot(g, st, col, free) : big(g, `fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${dashOf(st.d, w)}`);
  }
  for (const o of ord) { if (veil(o)) continue; const g = geo.get(o.id); if (g.t === 'P' || on.includes(o.id) || fl.includes(o.id) || hv === o.id || bad.includes(o.id)) { const [x, y] = anchor(g); s += `<text x="${x}" y="${y}" fill="var(${o.vir ? '--soft' : '--ink'})" font-size="16">${esc(g.t === 'C' ? G.nm(g) : o.name)}</text>`; } }
  if (mode === 'ana' && an) s += overlay(an.marks) + (spot && !out ? spot.map(p => `<g class="spot"><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="none" stroke="var(--hot)" stroke-width="2"/><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.5" fill="var(--hot)"/></g>`).join('') : '');
  if (out) return s;
  if (aux) cands.forEach((x, i) => { if (x.g.t === 'P' && !hot.includes(i)) s += cand(x, i); });
  hot.forEach(i => { if (cands[i]) s += cand(cands[i], i); });
  const tag = ([x, y], n) => `<circle cx="${x}" cy="${y}" r="13" fill="var(--new)"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" style="stroke:none;fill:var(--bg)">${n}</text>`;
  if (open) {
    cands.forEach((x, i) => { if (!hot.includes(i)) s += cand(x, i); });
    /* 호 셋의 번호는 가운데 점 바로 바깥에 */
    const objs = selObjs(), spotOf = (q, n) => { if (!q.op.arcs) return badge(q.g, n); const t = G.par1(q.g, objs[q.slot]), o = objs[q.slot]; return [X(o.x) + 24 * Math.cos(t), Y(o.y) - 24 * Math.sin(t)]; };
    if (cands.length > 1) cands.forEach((q, i) => { s += tag(spotOf(q, i + 1), i + 1); });
  }
  for (const g of lost()) s += '<g class="lost">' + big(g, 'fill="none" stroke="var(--soft)" stroke-width="1.2" stroke-dasharray="3 5"') + '</g>';
  if (typed != null) { const mine = cands.filter(x => x.at === tyAt); if (mine.length > 1 && !mine[0].w.batch) mine.forEach(x => { if (tyOne >= 0 && x.k !== tyOne) return; s += tag(badge(x.g, x.k + 1), x.k + 1); }); }
  if (mark) { const x = X(mark.p.x), y = Y(mark.p.y); s += `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="none" stroke="var(--hot)" stroke-width="2"/><text x="${x + 14}" y="${y + 22}" fill="var(--why)" font-size="14">${esc(mark.kind)}</text>`; }
  /* 상대좌표는 고른 점에서 가는 화살표로 */
  const w0 = typed != null && ty && ty.list[tyAt]; if (w0 && w0.rel) { let a = w0.objs[0]; for (const b of w0.slots) { const x1 = X(a.x), y1 = Y(a.y), x2 = X(b.x), y2 = Y(b.y), t = Math.atan2(y2 - y1, x2 - x1), e = Math.hypot(x2 - x1, y2 - y1); if (e > 22) { const q = [x2 - 9 * Math.cos(t), y2 - 9 * Math.sin(t)], h = d => `L${q[0] - 11 * Math.cos(t + d)} ${q[1] - 11 * Math.sin(t + d)}`; s += `<path class="arrow" d="M${x1 + 9 * Math.cos(t)} ${y1 + 9 * Math.sin(t)}L${q}${h(.42)}M${q}${h(-.42)}" fill="none" stroke="var(--new)" stroke-width="1.5"/>`; } a = b; } }
  return s;
};
const draw = () => { const s = scene(); fact(); cv.innerHTML = s; };
/* 가리킨 후보의 이름과 되는 이유. 작도판에서는 커서 옆에, 목록에서는 그 줄 옆에 */
let fy0 = null;
const fact = () => {
  const b = $('fact'), c = hot.length && $('pick').hidden ? cands[hot[0]] : null, op = c && c.op, gh = ghost && hover && hot.xy && geo.get(hover); if (!gh && (!c || !(hot.xy || fy0 != null))) { b.hidden = true; return; }
  b.innerHTML = gh ? `<b>${esc(G.nm(gh))}</b><span>누르면 다시 보여요.</span>` : `<b>${esc(hot.xy ? c.title : op.name)}${hot.xy && hot.length > 1 && !(c.w && c.w.batch) ? ` 외 ${hot.length - 1}개` : ''}</b>${op && op.fact ? `<span>${esc(op.fact)}</span>` : ''}${op && op.arcs && hot.xy && !open ? '<small>우클릭하면 원</small>' : ''}`; b.hidden = false;
  const w = b.offsetWidth, h = b.offsetHeight, [x, y] = hot.xy || [W() - w - 24, fy0];
  b.style.left = Math.max(4, x + 18 + w > W() - 4 && hot.xy ? x - w - 18 : hot.xy ? x + 18 : x) + 'px'; b.style.top = Math.max(4, Math.min(H() - h - 4, hot.xy ? y + 18 : y)) + 'px';
};
/* 방금 자르고 남지 않은 쪽 */
const lost = () => live && raw.has(live.id) ? live.ps.filter((_, i) => i !== live.k).map(e => G.ranged(raw.get(live.id), e, i => geo.get(i))) : [];
/* 후보 옆의 작은 그림 */
const thumb = (objs, slots) => {
  const box = [], pt = (x, y) => box.push([x, y]);
  const grow = g => { if (g.seg) grow(g.seg); else if (g.t === 'P') pt(g.x, g.y); else if (g.t === 'S') { pt(g.x1, g.y1); pt(g.x2, g.y2); } else if (g.t === 'C') { if (g.arc) for (let i = 0; i < 9; i++) { const p = G.at1(g, g.arc[0] + g.arc[1] * i / 8); pt(p.x, p.y); } else { pt(g.x - g.r, g.y - g.r); pt(g.x + g.r, g.y + g.r); } } else if (g.t === 'L' && g.r && isFinite(g.r[0] + g.r[1])) g.r.forEach(t => { const p = G.at1(g, t); pt(p.x, p.y); }); else if (g.t === 'T') g.s.forEach(grow); };
  const span = () => { const a = [0, 1].map(i => [Math.min(...box.map(p => p[i])), Math.max(...box.map(p => p[i]))]); return [(a[0][0] + a[0][1]) / 2, (a[1][0] + a[1][1]) / 2, Math.max(a[0][1] - a[0][0], a[1][1] - a[1][0], .5)]; };
  objs.forEach(grow);
  const lines = objs.filter(g => g.t === 'L' && !g.seg && !(g.r && isFinite(g.r[0] + g.r[1])));
  if (lines.length > 1) { for (let i = 1; i < lines.length; i++) { const r = G.meet(lines[0], lines[i])[0]; if (r) pt(r.x, r.y); else pt(lines[i].x, lines[i].y); } }
  if (lines.length) { const c = box.length ? span() : [lines[0].x, lines[0].y]; lines.forEach(l => { const f = G.foot({ x: c[0], y: c[1] }, l); pt(f.x, f.y); }); }
  let [x, y, d] = span(); const b0 = [x, y, Math.max(d, 1.5)];
  slots.forEach(g => { if (g.t === 'C' && !g.arc && g.r > b0[2] * 1.6) return; grow(g); });
  [x, y, d] = span(); if (d > b0[2] * 3.2 || d < 1) { d = b0[2] * 1.6; x = b0[0]; y = b0[1]; }
  const k = 48 / d, fx = q => 32 + (q - x) * k, fy = q => 32 - (q - y) * k;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${objs.map(g => shape(g, fx, fy, k, 64, 64, 'fill="none" stroke="currentColor" stroke-width="1.5"', 2.6)).join('')}<g style="color:var(--new)">${slots.map(g => shape(g, fx, fy, k, 64, 64, 'fill="none" stroke="currentColor" stroke-width="1.8"', 3)).join('')}</g></svg>`;
};

/* ───── 오른쪽 목록 ───── */
const info = g => G.isLine(g) && !g.full && !g.seg && G.segOf(g) ? ` · 길이 ${f1(G.len(G.segOf(g)))}` : g.t === 'C' ? ` · 반지름 ${f1(g.r)}` : g.t === 'P' ? ` (${f1(g.x)}, ${f1(g.y)})` : '';
const defs = op => { vals[op.id] ||= Object.fromEntries(op.input.map(f => [f.key, f.def])); for (const f of op.input) { const x = vals[op.id][f.key]; if (x && x.ref && !(geo.get(x.ref) && G.segOf(geo.get(x.ref)))) vals[op.id][f.key] = f.def; } return vals[op.id]; };
const panel = () => {
  an = null; shapePanel();
  if (ghost) return ghostPanel();
  if (T) return toolPanel();
  if (mode === 'ana') return anaPanel();
  const objs = selObjs(), curves = objs.filter(g => g.t !== 'P');
  $('sel').innerHTML = objs.length ? `<div class="chips">${objs.map(g => `<button class="chip" data-un="${g.id}" aria-label="${esc(G.nm(g))} 고르기 취소">${esc(G.nm(g))}${esc(info(g))} ✕</button>`).join('')}</div>${typed == null && G.opsFor(objs).some(o => o.input.length === 1) ? '<button class="alt wide" id="type">숫자 치기</button> ' : ''}${curves.length ? `<button class="alt wide" id="stretch">${curves.every(g => byId(g.id).full) ? '선분·호로 줄이기' : '직선·원으로 늘리기'}</button>` : ''}${objs.length === 1 && G.byId[byId(objs[0].id).op] ? `<p class="why"><b>${esc(how(byId(objs[0].id)))}</b> ${esc(G.byId[byId(objs[0].id).op].fact)}</p>` : ''}` : '<p>점, 선, 원을 3개까지 골라 보세요.</p>';
  if (typed != null) return typedPanel(objs);
  if (!objs.length) {
    $('list').innerHTML = `<h2>시작하기</h2><div class="start"><ul><li>‘점 찍기’를 누르고 작도판을 누르면 점이 생겨요. 스냅을 켜 두면 교점, 중점, 중심, 선 위에 붙어요.</li><li>‘고르기’에서 객체를 누르면 만들 수 있는 것이 모두 보조선으로 나타나요. 원하는 보조선이나 점을 누르면 그려져요. 고르는 순서는 상관없어요.</li><li>고른 다음 키보드로 숫자를 치면 그 숫자로 만들 수 있는 것이 모두 나타나요. 3,5처럼 치면 그 좌표에 점이 생기고, 점 하나를 고르고 치면 그 점에서 잰 자리에 생겨요. 2*5는 간격 2인 평행선 5개처럼 *로 개수를 붙여요. 뜻을 바로 정하려면 d(거리), &lt;(각도), r(반지름), /(등분)를 앞에 붙이세요.</li><li>빈 곳을 우클릭하면 가상점을 골라요. 보통 점처럼 쓰고, 아무것도 만들지 않으면 사라져요.</li><li>후보를 가리키면 왜 그렇게 되는지 한 줄로 알려 줘요.</li><li>선은 선분, 원은 호로 생겨요. 우클릭하거나 길게 누르면 무한한 직선과 완전한 원으로 바뀌어요.</li><li>속이 찬 점은 끌어서 움직일 수 있고, 그 점으로 만든 것도 함께 움직여요. 다른 점 위에 놓으면 하나로 합쳐져요.</li><li>‘해석’을 켜면 고른 것에서 알 수 있는 길이, 각, 관계가 나와요.</li></ul></div>`;
    return;
  }
  const A = [], B = [], Z = [];
  for (const op of G.opsFor(objs)) {
    const v = defs(op), r = G.evaluate(op, objs, real(v) || {});
    (op.input.length ? B : r.bad ? Z : A).push([op, r]);
  }
  const row = ([op, r]) => {
    const on = open === op.id, gs = r.bad ? [] : r.slots.filter(Boolean).map(g => G.look(op, objs, g)), need = op.input.length;
    if (r.bad && !need) return `<div class="op no${on ? ' open' : ''}"><button data-op="${op.id}" aria-expanded="${on}"><span><b>${esc(op.name)}</b><i><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</i></span></button></div>`;
    const ext = gs.length && gs.every(g => g.ext);
    return `<div class="op${on ? ' open' : ''}"><button data-op="${op.id}" aria-expanded="${on}">${thumb(objs, gs)}<span><b>${esc(op.name)}</b>${need ? `<i>${esc(op.input.map(f => f.label).join(', '))} 넣기</i>${r.bad && !on ? `<i><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</i>` : ''}` : op.quiet && !on ? '<i>가리키거나 누르면 작도판에 보여요.</i>' : ext ? '<i>보이는 부분끼리는 닿지 않지만 연장하면 만나요. 그 교점을 만들까요?</i>' : ''}</span><em>${gs.length ? gs.length + '개' : '없음'}</em></button>${on ? more(op, r, gs) : ''}</div>`;
  };
  const next = G.routes(objs);
  $('list').innerHTML = (A.length ? `<h2>바로 만들 수 있는 것 <small>${A.length}가지</small></h2>${A.map(row).join('')}` : '') + (B.length ? `<h2>값을 넣어 만드는 것 <small>${B.length}가지</small></h2>${B.map(row).join('')}` : '') + (Z.length ? `<h2>지금은 만들 수 없는 것 <small>${Z.length}가지</small></h2>${Z.map(row).join('')}` : '') + (next ? `<h2>후속 작도 <small>${next.list.length}가지</small></h2><p class="lead">${esc(next.lead)}</p><dl class="next">${next.list.map(([n, t]) => `<div><dt>${esc(n)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>` : '');
};
/* ───── 모양: 앞으로 만들 것(위쪽 메뉴)과 고른 것(오른쪽) ───── */
const PP = { dot: '채운 원', ring: '빈 원', cross: '십자', x: 'X자' }, LD = { solid: '실선', dash: '파선', dot: '점선', dashdot: '일점쇄선' }, COLOR = /^#[0-9a-f]{6}$/i;
const pickOf = (k, label, v, list) => `<label>${label}<select data-st="${k}">${(list.some(([x]) => x === v) ? list : [...list, [v, v]]).map(([x, n]) => `<option value="${x}"${x === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
const colorOf = (k, label, v) => `<label>${label}<span class="c"><input type="color" data-st="${k}" value="${v || '#14110f'}" aria-label="${label}"><button class="alt" data-auto="${k}" aria-pressed="${!v}" title="밝은 화면과 어두운 화면에 맞춰 바뀌어요">자동</button></span></label>`;
const nums0 = xs => xs.map(x => [x, x]), lineOf = (s, k) => colorOf(k.c, '선 색', s.c) + pickOf(k.w, '선 굵기', s.w, nums0([.5, 1, 1.5, 2, 3, 4, 6, 8])) + pickOf(k.d, '선 종류', s.d, Object.entries(LD)), dotOf = (s, k) => colorOf(k.c, '점 색', s.c) + pickOf(k.s, '점 크기', s.s, nums0([4, 5, 7, 9, 11, 14])) + pickOf(k.p, '점 모양', s.p, Object.entries(PP));
const readSt = e => { const k = e.dataset.st, v = e.type === 'color' ? e.value : e.value; return [k, ['w', 's', 'lw', 'ps'].includes(k) ? +v : v]; };
const styleBox = () => { const d = opts.def, on = !$('style').hidden; $('look').setAttribute('aria-expanded', on); if (on) $('style').innerHTML = `<h2>앞으로 만들 것의 모양</h2><p>이미 그린 것은 고른 다음 오른쪽 ‘모양’에서 바꿔요.</p><div class="sty">${dotOf({ c: d.pc, s: d.ps, p: d.pp }, { c: 'pc', s: 'ps', p: 'pp' })}${lineOf({ c: d.lc, w: d.lw, d: d.ld }, { c: 'lc', w: 'lw', d: 'ld' })}</div>`; };
const setDef = (k, v) => { opts.def = { ...opts.def, [k]: v }; styleBox(); const f = $('style').querySelector(`[data-st="${k}"]`); if (f) f.focus({ preventScroll: true }); save(); };
const shapePanel = () => {
  const os = ghost || T || mode === 'ana' ? [] : sel.map(byId).filter(Boolean), ps = os.filter(o => geo.has(o.id) && isP(o.id) && !o.vir), ls = os.filter(o => geo.has(o.id) && !isP(o.id));
  if (!ps.length && !ls.length) { $('shape').innerHTML = ''; return; }
  const name = os.length === 1 ? `<label>이름<input id="rename" maxlength="8" autocomplete="off" value="${esc(os[0].name)}"></label>` : '';
  $('shape').innerHTML = `<details${lookOpen ? ' open' : ''}><summary>모양</summary><div class="body"><div class="sty">${name}${ps.length ? dotOf(styled(ps[0]), { c: 'c:P', s: 's', p: 'p' }) : ''}${ls.length ? lineOf(styled(ls[0]), { c: 'c:L', w: 'w', d: 'd' }) : ''}</div></div></details>`;
};
const setSt = (key, v) => {
  const [k, only] = key.split(':'), P = only ? only === 'P' : 'sp'.includes(k), base = styled({})[k]; snap();
  for (const o of sel.map(byId)) if (isP(o.id) === P) { const st = { ...o.st, [k]: v }; if (v === base) delete st[k]; if (Object.keys(st).length) o.st = st; else delete o.st; }
  all(); const f = $('shape').querySelector(`[data-st="${key}"]`); if (f) f.focus({ preventScroll: true });
};
const rename = t => {
  const o = byId(sel[0]); t = t.trim(); if (!o || t === o.name) return shapePanel();
  if (!t) { shapePanel(); return say('이름은 비워 둘 수 없어요.'); } if (doc.some(x => x !== o && x.name === t)) { shapePanel(); return say(`‘${t}’은(는) 이미 쓰는 이름이에요.`); }
  snap(); o.name = t; delete o.tmp; all();
};

/* ───── 숨긴 것 보기 ───── */
const hiddenOnes = () => doc.filter(o => o.hid && geo.has(o.id));
const ghostPanel = () => { $('sel').innerHTML = '<h2>숨긴 것 보기</h2><p>흐리게 보이는 것을 누르면 그것만 다시 보여요.</p>'; $('list').innerHTML = `<div class="start"><p>숨긴 것 ${hiddenOnes().length}개. 보는 동안에는 꺼내기만 하고, 고르거나 만들지 않아요.</p><p><button class="alt" id="ghostEnd">숨긴 것 보기 끝내기</button></p></div>`; };
const reveal = id => { const o = byId(id); snap(); delete o.hid; hover = null; peek = null; all(); blink([id], 700); draw(); say(`${G.jo(names([id]), '을/를')} 다시 보여요.${hiddenOnes().length ? '' : ' 숨긴 것을 모두 꺼냈어요.'}`); };

/* ───── 해석: 같은 선택에서 알 수 있는 것 ───── */
const anaPanel = () => {
  const objs = G.canon(sel.map(i => geo.get(i)).filter(Boolean)), o = objs.length === 1 && byId(objs[0].id); an = Ana.analyze(objs);
  $('sel').innerHTML = `${objs.length ? `<div class="chips">${objs.map(g => `<button class="chip" data-un="${g.id}" aria-label="${esc(G.nm(g))} 고르기 취소">${esc(G.nm(g))} ✕</button>`).join('')}</div>` : '<p>알아볼 점, 선, 원을 누르세요.</p>'}<button class="alt wide" id="anaMulti" aria-pressed="${multi}">여러 개 고르기</button>${objs.length === 1 && !multi ? '<p class="why">Shift를 누르고 하나 더 고르면 둘의 관계가 나와요.</p>' : ''}${o && G.byId[o.op] ? `<p class="why"><b>${esc(how(o))}</b> ${esc(G.byId[o.op].fact)}</p>` : ''}`;
  $('list').innerHTML = objs.length ? `<h2>알 수 있는 것</h2>${an.groups.map((g, i) => `<h2><small>${esc(g.title)}</small></h2>${g.note ? `<p class="lead">${esc(g.note)}</p>` : ''}<dl class="ana">${g.rows.map((r, j) => `<div${r.p ? ` class="at" data-at="${i},${j}"` : ''}><dt>${esc(r.k)}</dt><dd>${esc(r.v)}</dd>${r.how ? `<dd class="way">${esc(r.how)}</dd>` : ''}</div>`).join('')}</dl>`).join('')}<div class="start"><p><button class="alt" id="copy">결과 복사</button></p></div>` : '<div class="start"><ul><li>하나를 누르면 그 도형의 길이, 각, 방정식 같은 성질이 나와요.</li><li>Shift를 누른 채 2개, 3개까지 고르면 서로의 관계가 나와요.</li><li>속이 찬 점을 끌면 값이 함께 바뀌어요. 무엇이 그대로인지 살펴보세요.</li></ul></div>';
};
const anaPick = (id, more) => {
  if (!more) sel = [id]; else if (sel.includes(id)) sel = sel.filter(x => x !== id); else if (sel.length === 3) { say('한 번에 3개까지 고를 수 있어요.'); return all(); } else sel = [...sel, id];
  spot = null; all();
};
const anaMode = on => { if (on && T) sel = []; mode = on ? 'ana' : 'sel'; T = null; live = null; typed = null; open = null; pickLen = null; mark = null; ghost = false; multi = false; spot = null; all(); };
const typedPanel = objs => {
  $('list').innerHTML = (ty.list.length ? `<h2>‘${esc(typed)}’의 뜻 <small>${ty.list.length}가지</small></h2>` : '') + ty.list.map((w, i) => {
    const gs = w.slots.filter(Boolean).map(g => w.op ? G.look(w.op, w.objs, g) : g), on = i === tyAt, is = slotsOf(w);
    return `<div class="op${on ? ' open' : ''}"><button data-ty="${i}" aria-expanded="${on}">${thumb(w.objs || objs, gs)}<span><b>${esc(w.name)}</b>${w.note ? `<i>${esc(w.note)}</i>` : ''}</span><em>${gs.length}개</em></button>${on ? `<div class="more">${w.op && w.op.fact ? `<p>${esc(w.op.fact)}</p>` : ''}<div class="outs">${is.length > 1 && !w.batch ? is.map((s, k) => `<button class="alt" data-tm="${s}" aria-pressed="${tyOne === k}">${k + 1}${w.slots[s].lab ? ' · ' + esc(w.slots[s].lab) : ''}</button>`).join('') : ''}<button class="go" data-tm="all">${is.length > 1 ? '모두 만들기' : '만들기'}</button></div></div>` : ''}</div>`;
  }).join('') + (ty.no.length ? `<h2>이 숫자로는 안 되는 것 <small>${ty.no.length}가지</small></h2>${ty.no.map(n => `<div class="op no"><button tabindex="-1"><span><b>${esc(n.name)}</b><i><span class="kind">${esc(n.kind)}</span> ${esc(n.msg)}</i></span></button></div>`).join('')}` : '') + (ty.msg ? `<div class="start"><p>${esc(ty.msg)}</p></div>` : '');
};
/* 작도판 위의 숫자 칸 */
const typeBox = () => {
  const on = typed != null; $('typing').hidden = !on; if (!on) { if (document.activeElement === $('num')) $('num').blur(); return; }
  if ($('num').value !== typed) $('num').value = typed;
  const w = ty.list[tyAt], many = w && !w.batch && slotsOf(w).length > 1;
  $('mean').innerHTML = w ? `<b>${esc(w.name)}${tyOne >= 0 && many ? ` · ${tyOne + 1}번` : ''}</b><small>Enter 만들기${ty.list.length > 1 ? ' · Tab 다른 뜻' : ''}${many ? ' · ↑↓ 하나만' : ''} · Esc 닫기</small>` : `<b>${esc(ty.msg || (ty.no[0] && ty.no[0].msg) || '')}</b>`;
};
const setTyped = t => { typed = t; tyAt = 0; tyOne = -1; open = null; pickLen = null; hot = []; mark = null; all(); if (t != null) { aside.scrollTop = 0; $('num').focus({ preventScroll: true }); } };
const step = (d, one) => {
  if (!ty.list.length) return; const n = ty.list[tyAt].batch ? 1 : slotsOf(ty.list[tyAt]).length;
  if (one) { if (n > 1) tyOne = (tyOne + 1 + d + n + 1) % (n + 1) - 1; } else { tyAt = (tyAt + d + ty.list.length) % ty.list.length; tyOne = -1; }
  hot = []; findCands(); panel(); typeBox(); draw(); const r = $('list').querySelector('.op.open'); if (r) r.scrollIntoView({ block: 'nearest' });
};
const enter = () => { const w = ty.list[tyAt]; if (!w) return; const is = slotsOf(w); makeTyped(w, tyOne >= 0 ? [is[tyOne]] : is); };
/* 숫자 치기에 쓰는 키면 처리하고 true. 한글 상태의 ㄱ은 r, ㅇ은 d로 본다 */
const typeKey = e => {
  if (T || ghost || mode === 'ana' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  const el = e.target, mine = el === $('num'), btn = el.tagName === 'BUTTON';
  if ((el.tagName === 'INPUT' && !mine) || el.tagName === 'SELECT') return false;
  if (typed == null || !mine) {
    const ch = /^[0-9.\-/<]$/.test(e.key) || (typed != null && /^[,rd*x×]$/.test(e.key)) ? e.key : !e.shiftKey && sel.length ? { KeyR: 'r', KeyD: 'd' }[e.code] || '' : '';
    if (ch) { setTyped((typed ?? '') + ch); return true; }
    if (typed == null) return false;
    if (e.key === 'Backspace') { setTyped(typed.slice(0, -1)); return true; }
  }
  if (e.key === 'Escape') { if (!$('pick').hidden) return false; setTyped(null); return true; }
  if (btn) return false;
  if (e.key === 'Enter') { enter(); return true; }
  if (e.key === 'Tab' && ty.list.length > 1) { step(e.shiftKey ? -1 : 1); return true; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { step(e.key === 'ArrowDown' ? 1 : -1, true); return true; }
  return false;
};
const more = (op, r, gs) => {
  const v = vals[op.id]; let h = `<p>${esc(op.fact)}</p>`;
  if (op.input.length) h += `<div class="fields">${op.input.map(f => { const x = v[f.key], ref = x && x.ref; return `<label for="f-${f.key}">${esc(f.label)}<input id="f-${f.key}" data-f="${f.key}" inputmode="${f.any ? 'text' : 'decimal'}" value="${ref ? esc(f1(G.len(G.segOf(geo.get(x.ref))))) : esc(x ?? '')}"></label>${f.len ? `<button class="alt" data-len="${f.key}" aria-pressed="${!!pickLen}">${ref ? esc(G.nm(geo.get(x.ref))) + '의 길이' : '선분 길이 쓰기'}</button>` : ''}`; }).join('')}</div>${pickLen ? '<p>작도판에서 길이로 쓸 선분을 눌러 주세요.</p>' : ''}`;
  return `<div class="more">${h}<div id="outs">${outs(r, gs, op)}</div></div>`;
};
const outs = (r, gs, op = {}) => {
  if (r.bad) return `<p><span class="kind">${esc(r.bad.kind)}</span> ${esc(r.bad.msg)}</p>`;
  if (gs.length === 1) return `<div class="outs"><button class="go" data-make="${r.slots.findIndex(Boolean)}">만들기</button></div>`;
  let n = 0;
  return `<p>원하는 것을 작도판이나 여기에서 고르세요.</p><div class="outs">${r.slots.map((g, i) => g ? `<button class="alt" data-make="${i}">${++n}${g.lab ? ' · ' + esc(g.lab) : ''}${g.ext ? ' · 연장선' : ''}</button>` : '').join('')}${op.arcs ? '' : '<button class="go" data-make="all">모두 만들기</button>'}</div>`;
};
const how = o => {
  const n = i => geo.has(i) ? (geo.get(i).t === 'C' ? G.nm(geo.get(i)) : geo.get(i).name) : byId(i) ? byId(i).name : '?', cut = o.rng ? ' · 다듬음' : '';
  if (o.vir) return '가상점' + (o.op === 'free' ? '' : ' · ' + how({ ...o, vir: false }));
  if (o.op === 'free') return '찍은 점';
  if (o.op === 'on') return `${n(o.par[0])} 위의 점`;
  if (o.op === 'end' || o.op === 'tip') return `${n(o.par[0])}의 끝점`;
  if (o.op === 'xf') { const [a, ...r] = o.par.map(n), v = o.v, m = v.m > 1 ? `, ${v.m}번째` : ''; return (v.k === 't' ? `${a} → 이동 (${r.length ? `${r[0]}→${r[1]}` : `${v.x}, ${v.y}`}${m})` : v.k === 'r' ? `${a} → 회전 (중심 ${r[0]}, ${r.length > 1 ? `${r[1]}→${r[2]}` : v.a + '°'}${m})` : `${a} → ${v.k === 'm' ? '선대칭 (축' : '점대칭 (중심'} ${r[0]})`) + cut; }
  const v = Object.entries(o.v || {}).map(([k, x]) => { const f = G.byId[o.op].input.find(f => f.key === k); return f ? `${f.label.replace('(°)', '')} ${x.ref ? n(x.ref) + '의 길이' : x + (/°/.test(f.label) ? '°' : '')}` : ''; }).filter(Boolean);
  const op = G.byId[o.op];
  return `${o.par.map(n).join(', ')} → ${op.arcs && o.full ? '세 점을 지나는 원' : op.name + (op.arcs ? ` (가운데 ${n(o.par[o.slot])})` : '')}${v.length ? ` (${v.join(', ')})` : ''}${cut}`;
};
const hist = () => {
  $('hist').innerHTML = doc.length ? `<h2>작도 순서 <small>${doc.length}개</small></h2><ol class="steps">${doc.map(o => `<li><button data-step="${o.id}" class="${(T ? [...T.tg, ...T.rf] : sel).includes(o.id) ? 'on ' : ''}${o.hid || !geo.has(o.id) ? 'hid' : ''}"><b>${esc(geo.has(o.id) && geo.get(o.id).t === 'C' ? G.nm(geo.get(o.id)) : o.name)}</b><span>${esc(how(o))}${!geo.has(o.id) ? ' · 지금 위치에서는 만들 수 없음' : o.hid ? ' · 숨김' : ''}</span></button></li>`).join('')}</ol>` : '';
};
const press = (id, on) => $(id).setAttribute('aria-pressed', !!on);
const bar = () => {
  press('ana', mode === 'ana'); press('ghost', ghost); $('ghost').disabled = !ghost && !hiddenOnes().length;
  for (const [k, on] of [['gDraw', !T && mode !== 'ana'], ['ed', T], ['gAna', mode === 'ana']]) $(k).classList.toggle('on', !!on);
  $('badge').hidden = !(mode === 'ana' || ghost); $('badge').textContent = ghost ? '숨긴 것 보는 중' : '해석 중'; $('save').disabled = $('png').disabled = !doc.length;
  press('mSel', mode === 'sel'); press('mPt', mode === 'pt'); press('grid', opts.grid); press('snap', opts.snap); press('gsnap', opts.gsnap); press('nopt', opts.nopt);
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', !!T && T.id === b.dataset.tool));
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('hide').disabled = !sel.length; $('showAll').disabled = !doc.some(o => o.hid); $('clear').disabled = !doc.length;
  cv.classList.toggle('pt', mode === 'pt');
};
/* 가상점: 쓰이면 남고, 쓰이지 않은 채 선택이 풀리면 사라진다 */
const prune = () => {
  if (!doc.some(o => o.tmp)) return;
  const used = new Set(doc.flatMap(o => [...refs(o), ...(o.rng || []).map(e => e && e.p)])), held = new Set([...sel, ...(T ? [...T.tg, ...T.rf] : [])]);
  doc = doc.filter(o => { if (!o.tmp) return true; if (used.has(o.id)) { delete o.tmp; return true; } return held.has(o.id); });
};
const all = () => { prune(); calc(); sel = sel.filter(i => geo.has(i)); if (ghost && !hiddenOnes().length) ghost = false; hot = []; shut(); findCands(); panel(); typeBox(); hist(); bar(); draw(); save(); };

/* ───── 스냅: 점 → 끝점·중점·중심·교점 → 선 위 → 격자 ───── */
const curveDist = (g, p) => {
  if (g.t === 'P') return G.dist(g, p);
  if (g.t === 'T') return Math.min(...g.s.map(s => curveDist(s, p)));
  if (g.t === 'C') { if (!g.arc || G.norm(G.par1(g, p) - g.arc[0]) <= g.arc[1]) return Math.abs(G.dist(g, p) - g.r); return Math.min(...[0, g.arc[1]].map(t => G.dist(G.at1(g, g.arc[0] + t), p))); }
  const l = G.li(g), t = G.par1(l, p), [a, b] = g.t === 'S' ? (g.full ? [-Infinity, Infinity] : [0, G.len(g)]) : g.r || [-Infinity, Infinity];
  return G.dist(G.at1(l, Math.max(a, Math.min(b, t))), p);
};
const keyPts = o => {
  const g = geo.get(o.id), r = raw.get(o.id), on = (p, kind) => ({ p, kind, o: { op: 'on', par: [o.id], k: param(r, p) } });
  const tip = k => ({ p: tipOf(g, k), kind: '끝점', o: { op: 'tip', par: [o.id], slot: k } }), seg = G.segOf(g), mid = seg && { p: onPoint(seg, .5), kind: '중점', o: { op: '1-4', par: [o.id], slot: 0 } };
  if (G.isLine(g)) return [...(g.full || g.t === 'L' && !g.r ? [] : [0, 1].filter(k => tipOf(g, k)).map(tip)), ...(mid ? [mid] : [])];
  if (g.t !== 'C') return [];
  const c = { p: G.P(g.x, g.y), kind: '중심', o: { op: '1-10', par: [o.id], slot: 0 } };
  return [c, ...(g.arc ? [tip(0), tip(1), on(G.at1(g, g.arc[0] + .5 * g.arc[1]), '중점')] : [0, 1, 2, 3].map(i => on(G.at1(g, i * Math.PI / 2), '사분점')))];
};
const snapAt = (px, py, touch) => {
  const p = inv(px, py), tol = (touch ? 18 : 11) / view.k; let best = null, bd = tol;
  if (opts.snap) {
    const vis = visible(), tryIt = (q, d = G.dist(q.p, p)) => { if (d < bd) { bd = d; best = q; } };
    const curves = vis.filter(o => geo.get(o.id).t !== 'P');
    curves.forEach(o => keyPts(o).forEach(q => tryIt(q)));
    const near = curves.filter(o => curveDist(geo.get(o.id), p) < tol * 1.6).slice(0, 12);
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const [a, b] = G.canon([geo.get(near[i].id), geo.get(near[j].id)]), op = a.t === 'C' ? '원원-1' : b.t === 'C' ? '선원-1' : '선선-1';
      G.meet(a, b).forEach((q, slot) => { if (q && G.within(a, q) && G.within(b, q)) tryIt({ p: q, kind: '교점', o: { op, par: [a.id, b.id], slot } }); });
    }
    let pd = tol; for (const o of vis) { const g = geo.get(o.id); if (g.t === 'P') { const d = G.dist(g, p); if (d < pd && d <= bd + tol * .35) { pd = d; best = { p: g, kind: '점', id: o.id }; } } }
    if (best) return best;
    let od = tol * .7; for (const o of near) { const d = curveDist(geo.get(o.id), p); if (d < od) { od = d; const r = raw.get(o.id); best = { p: onPoint(r, param(r, p)), kind: '선 위', o: { op: 'on', par: [o.id], k: param(r, p) } }; } }
    if (best) return best;
  }
  if (opts.gsnap) { const s = gridStep(); return { p: G.P(Math.round(p.x / s) * s, Math.round(p.y / s) * s), kind: '격자' }; }
  return { p: G.P(p.x, p.y), kind: '' };
};
/* 점 찍기. 이미 있으면 그 점을 돌려준다 */
const place = q => { const e = q.id || (existing(G.P(q.p.x, q.p.y)) || {}).id; if (e) return e; const id = add(q.o || { op: 'free', par: [], x: q.p.x, y: q.p.y }, 'P'); calc(); return id; };

/* ───── 편집: 대상을 먼저, 기준을 나중에 ───── */
const TOOLS = {
  trimM: { name: '서로 다듬기', tip: '두 선이나 원을 서로의 교점까지 다듬어요. 누른 쪽이 남고, 모자라면 늘어나요. 점을 고르면 그 점에서, 선 밖의 점이면 거기서 내린 수선의 발에서 잘라요. 빈 곳을 우클릭하면 가상점이에요.' },
  trim1: { name: '한쪽 다듬기', tip: '다듬을 것을 남길 쪽에서 누르고, 기준이 되는 선·원·점을 누르세요. 기준은 그대로 남아요.', group: true },
  brk: { name: '끊기', tip: '끊을 선이나 원을 누르고, 기준이 되는 선·원·점을 누르세요. 나누기만 하고 지우지 않아요.', group: true },
  join: { name: '합치기', tip: '같은 직선 위의 두 선, 또는 같은 원 위의 두 호를 하나로 이어요. 먼저 고른 것의 이름이 남아요.' },
  move: { name: '이동', tip: '옮길 것을 누르고, 기준점과 목표점을 차례로 누르거나 옮길 거리를 넣으세요.', group: true, pts: true },
  rotate: { name: '회전', tip: '돌릴 것과 회전 중심을 누르고, 각도를 넣거나 점·선 2개로 각도를 정하세요.', group: true, pts: true },
  mirror: { name: '대칭', tip: '뒤집을 것을 누르고, 대칭축이 될 선이나 대칭 중심이 될 점을 누르세요.', group: true, pts: true },
  del: { name: '삭제', tip: '지울 것을 누르세요. 그것으로 만든 것도 함께 지워져요.' },
};
let nums = { move: { x: 3, y: 0, n: 1 }, rotate: { a: 90, n: 1 } };
const startTool = id => {
  const pre = !T && sel.length && TOOLS[id].group && id !== 'trim1' ? sel.filter(i => TOOLS[id].pts || geo.get(i).t !== 'P') : [];
  mode = 'ed'; T = { id, tg: pre, rf: [], at: {}, multi: false, next: pre.length > 0 }; sel = []; open = null; pickLen = null; mark = null;
};
const reset = () => { T = { id: T.id, tg: [], rf: [], at: {}, multi: T.multi, next: false }; };
const isP = id => geo.get(id).t === 'P', whole = o => { const g = geo.get(o.id); return g.t === 'C' && !g.arc; };
const prompt = () => {
  const { id, tg, rf, next, multi } = T, t = TOOLS[id];
  if (id === 'trimM') return !tg.length ? (rf.length ? '자를 선이나 원을 남길 쪽에서 누르세요.' : '첫 번째 선이나 원을 남길 쪽에서 누르세요. 자를 점을 먼저 눌러도 돼요.') : rf.length ? '원은 자를 점이 2개 필요해요. 점을 하나 더 누르세요.' : '두 번째 선이나 원을 남길 쪽에서 누르거나, 자를 점을 누르세요.';
  if (id === 'join') return tg.length ? '이어 붙일 두 번째 것을 누르세요.' : '합칠 선이나 호를 누르세요.';
  if (id === 'del') return '지울 것을 누르세요.';
  if (!next) return `${{ trim1: '다듬을 선이나 원을 남길 쪽에서 누르세요.', brk: '끊을 선이나 원을 누르세요.', move: '옮길 것을 누르세요.', rotate: '돌릴 것을 누르세요.', mirror: '뒤집을 것을 누르세요.' }[id]}${multi && tg.length ? ` (${tg.length}개 골랐어요)` : ''}`;
  if (id === 'trim1') return '기준이 되는 선, 원, 점을 누르세요.';
  if (id === 'brk') return rf.length ? '원은 끊을 점이 2개 필요해요. 하나 더 누르세요.' : '끊는 기준이 되는 선, 원, 점을 누르세요.';
  if (id === 'move') return rf.length ? '목표점을 누르세요.' : '기준점을 누르거나, 아래에 옮길 거리를 넣으세요.';
  if (id === 'rotate') return !rf.length ? '회전 중심을 누르세요.' : rf.length === 1 ? '아래에 각도를 넣거나, 각도를 정할 첫 번째 점이나 선을 누르세요.' : '두 번째 점이나 선을 누르세요. 첫 번째 방향이 이 방향으로 가게 돌아요.';
  return '대칭축이 될 선이나 대칭 중심이 될 점을 누르세요.';
};
const toolPanel = () => {
  const t = TOOLS[T.id], num = (k, l) => `<label for="n-${k}">${l}<input id="n-${k}" data-n="${k}" inputmode="text" value="${esc(nums[T.id][k])}"></label>`;
  let h = `<div class="start"><p>${esc(t.tip)}</p>`;
  if (t.group) h += `<div class="outs"><button class="alt" id="multi" aria-pressed="${T.multi}">여러 개 고르기</button>${T.multi && !T.next && T.tg.length ? '<button class="go" id="next">다 골랐어요</button>' : ''}${t.pts ? `<button class="alt" id="keep" aria-pressed="${opts.keep}">원본 남기기</button>` : ''}</div>`;
  if (T.id === 'move' && T.next && !T.rf.length) h += `<div class="fields outs">${num('x', '가로')}${num('y', '세로')}${num('n', '개수')}<button class="go" id="run">옮기기</button></div>`;
  if (T.id === 'rotate' && T.next && T.rf.length === 1) h += `<div class="fields outs">${num('a', '각도(°)')}${num('n', '개수')}<button class="go" id="run">돌리기</button></div>`;
  if (live) h += '<div class="outs"><button class="alt" id="other">남는 쪽 바꾸기</button></div>';
  $('sel').innerHTML = `<h2>${esc(t.name)}</h2><p>${esc(prompt())}</p>`;
  $('list').innerHTML = h + '<p><button class="alt" id="quit">편집 끝내기</button></p></div>';
};
/* 자르는 기준: 선이나 원이면 교점들, 점이면 그 점(선 밖이면 수선의 발) */
const cutsBy = (o, ref, real) => {
  const r = raw.get(o.id), c = geo.get(ref);
  if (c.t !== 'P') return G.cuts(r, ref, c, real);
  if (r.t === 'C' && G.dist(r, c) < 1e-6) return [];
  const t = G.par1(r, c); return [{ e: { p: ref }, t, p: G.at1(r, t) }];
};
const pin = (k, q) => { const L = byId(k.par[0]); for (const x of ['slot', 'v', 'iv', 'lg']) delete k[x]; Object.assign(k, { op: 'on', v: {}, k: param(raw.get(L.id), q) }); };
const setRng = (o, e) => {
  /* 끝점이 정한 도형으로 다시 그 선을 자르면 서로를 따라가게 되므로, 그 끝점은 지금 자리에 굳힌다 */
  for (const k of doc.filter(k => k.op === 'tip' && k.par[0] === o.id && geo.has(k.id))) if (e.some(x => x && [x.c, x.p].some(i => i && depends(i, k.id)))) pin(k, geo.get(k.id));
  const kids = doc.filter(k => (k.op === 'tip' || k.op === '1-4') && k.par[0] === o.id && geo.has(k.id)).map(k => [k, geo.get(k.id)]);
  delete o.full; o.rng = e; calc();
  /* 끝이 없어지면 끝점과 중점은 마지막 자리에서 선 위의 점으로 남는다 */
  if (kids.some(([k]) => !geo.has(k.id))) { kids.forEach(([k, q]) => { if (!geo.has(k.id)) pin(k, q); }); calc(); }
};
const trimBy = (o, at, refsIn) => { const e = G.trim(raw.get(o.id), geo.get(o.id), specs(o), at, refsIn.flatMap(r => cutsBy(o, r))); return e; };
const after = (ids, msg) => { reset(); all(); blink(ids); draw(); say(msg); };
const onEdit = (id, p, q, shift) => {
  live = null; const t = TOOLS[T.id];
  if (T.id === 'del') { if (id) { sel = [id]; remove(); } return; }
  if (T.id === 'trimM') {
    if (!id) return;
    if (isP(id)) { if (!T.rf.includes(id)) T.rf.push(id); if (T.rf.length > 2) T.rf.shift(); }
    else if (T.tg.includes(id)) return say('다른 것을 골라 주세요.');
    else { if (T.rf.length && T.tg.length) return say('점에서 자를 때는 선이나 원을 하나만 골라요.'); T.tg.push(id); T.at[id] = p; }
    if (T.tg.length === 2) {
      const [a, b] = T.tg.map(byId), ea = trimBy(a, T.at[a.id], [b.id]), eb = trimBy(b, T.at[b.id], [a.id]);
      if (!ea && !eb) { reset(); all(); return say(G.meet(raw.get(a.id), raw.get(b.id)).some(Boolean) ? '다듬을 부분이 없어요. 완전한 원은 교점이 2개 있어야 잘려요.' : '연장해도 만나지 않아서 다듬을 수 없어요.'); }
      snap(); if (ea) setRng(a, ea); if (eb) setRng(b, eb); return after([a.id, b.id], ea && eb ? '서로 다듬었어요.' : '한쪽은 다듬을 부분이 없어서 그대로 두었어요.');
    }
    if (T.tg.length && T.rf.length >= (whole(byId(T.tg[0])) ? 2 : 1)) {
      const o = byId(T.tg[0]), g = raw.get(o.id);
      if (g.t === 'C' && T.rf.some(r => G.dist(g, geo.get(r)) < 1e-6)) { reset(); all(); return say('원의 중심에서는 자를 자리가 정해지지 않아요.'); }
      const ps = G.pieces(g, geo.get(o.id), specs(o), T.rf.flatMap(r => cutsBy(o, r)));
      if (!ps) { const e = trimBy(o, T.at[o.id], T.rf); if (!e) { reset(); all(); return say('점이 끝에 있어서 자를 부분이 없어요.'); } snap(); setRng(o, e); return after([o.id], '점까지 늘렸어요.'); }
      snap(); const d = ps.map(e => curveDist(G.ranged(g, e, i => geo.get(i)), T.at[o.id])), k = d.indexOf(Math.min(...d));
      setRng(o, ps[k]); const L = { id: o.id, ps, k }; after([o.id], '잘랐어요. 자른 것을 우클릭하면 남는 쪽이 바뀌어요.'); live = L; panel(); draw(); return;
    }
    return all();
  }
  if (T.id === 'join') {
    if (!id) return; const g = geo.get(id);
    if (g.t === 'P') return say('선이나 호를 골라 주세요.');
    if (T.tg.includes(id)) return say('다른 것을 골라 주세요.');
    if (T.tg.length && !G.carrier(raw.get(T.tg[0]), raw.get(id))) return say(raw.get(T.tg[0]).t === 'C' ? '같은 원 위에 있지 않아요.' : '같은 직선 위에 있지 않아요.');
    T.tg.push(id); if (T.tg.length < 2) return all();
    const [a, b] = T.tg.map(byId), r = raw.get(a.id), e = G.join(r, geo.get(a.id), geo.get(b.id));
    snap();
    if (e === 'full') { a.full = true; } else { const pin = visible().filter(o => isP(o.id)); setRng(a, e.map(x => { if (!x) return x; const q = G.at1(r, x.k), h = pin.find(o => G.dist(geo.get(o.id), q) < 1e-6 && !depends(o.id, a.id) && !depends(o.id, b.id)); return h ? { p: h.id } : x; })); }
    if (doc.some(o => refs(o).includes(b.id))) b.hid = true; else { freeze(new Set([b.id])); doc = doc.filter(o => o !== b); }
    return after([a.id], '하나로 합쳤어요.');
  }
  /* 대상 고르기 */
  if (!T.next) {
    if (!id) return; if (!t.pts && isP(id)) return say('선이나 원을 골라 주세요.');
    if (T.tg.includes(id)) { T.tg = T.tg.filter(x => x !== id); return all(); }
    T.tg.push(id); T.at[id] = p; if (!T.multi && !shift) T.next = true; return all();
  }
  if (T.id === 'trim1' || T.id === 'brk') {
    if (!id) return; if (T.tg.includes(id)) return say('기준은 다른 것으로 골라 주세요.');
    T.rf.push(id); const os = T.tg.map(byId);
    if (T.id === 'trim1') {
      if (isP(id) && os.every(whole)) { reset(); all(); return say('완전한 원은 점 하나로 자를 수 없어요. 서로 다듬기에서 점 2개를 고르세요.'); }
      const es = os.map(o => trimBy(o, T.at[o.id], [id])), n = es.filter(Boolean).length;
      if (!n) { reset(); all(); return say('다듬을 수 있는 것이 없어요. 연장해도 기준과 만나지 않거나, 이미 맞닿아 있어요.'); }
      snap(); es.forEach((e, i) => e && setRng(os[i], e)); return after(os.map(o => o.id), `${n}개를 다듬었어요.${n < os.length ? ` ${os.length - n}개는 다듬을 수 없었어요.` : ''}`);
    }
    if (isP(id) && T.rf.length < 2 && os.some(whole)) return all();
    const plan = os.map(o => [o, G.pieces(raw.get(o.id), geo.get(o.id), specs(o), T.rf.flatMap(r => cutsBy(o, r, true)))]).filter(x => x[1]);
    if (!plan.length) { reset(); all(); return say('끊을 곳이 없어요. 기준과 만나지 않거나, 완전한 원은 만나는 점이 2개 필요해요.'); }
    snap(); const ids = [];
    for (const [o, ps] of plan) { setRng(o, ps[0]); ids.push(o.id); const t1 = geo.get(o.id), far = doc.filter(k => k.op === 'tip' && k.slot === 1 && k.par[0] === o.id); for (const e of ps.slice(1)) { const { id: _, name: __, full, ...c } = JSON.parse(JSON.stringify(o)); ids.push(add({ ...c, st: o.st, rng: e }, raw.get(o.id).t)); } if (far.length && t1.t !== 'P') { far.forEach(k => { k.par = [ids.at(-1)]; }); arrange(); calc(); } }
    return after(ids, `${plan.length}개를 ${ids.length}조각으로 끊었어요.`);
  }
  /* 이동·회전·대칭의 기준 */
  const wantP = T.id === 'move' || (T.id === 'rotate' && !T.rf.length);
  if (wantP || !id) { const before = JSON.stringify([doc, nextId]); const n = doc.length, pid = id && isP(id) ? id : place(q); if (doc.length > n) { undo.push(before); redo = []; } id = pid; }
  if (T.id === 'move') { T.rf.push(id); if (T.rf.length === 2) { if (T.rf[0] === T.rf[1]) { T.rf.pop(); return say('기준점과 다른 점을 골라 주세요.'); } return xf([{ k: 't' }], T.rf); } return all(); }
  if (T.id === 'rotate') {
    if (T.rf.length && isP(id) && G.dist(geo.get(T.rf[0]), geo.get(id)) < 1e-6) return say('회전 중심과 같은 점은 방향이 없어요.');
    if (T.rf.slice(1).includes(id)) return say('다른 것을 골라 주세요.');
    if (T.rf.length && geo.get(id).t === 'C') return say('점이나 선을 골라 주세요.');
    T.rf.push(id); if (T.rf.length === 3) return xf([{ k: 'r' }], T.rf); return all();
  }
  if (geo.get(id).t === 'C') return say('대칭축이 될 선이나 중심이 될 점을 골라 주세요.');
  xf([{ k: isP(id) ? 'h' : 'm' }], [id]);
};
const xf = (vs, rf) => {
  const ids = [], had = []; snap();
  for (const t of T.tg) for (const v of vs) {
    const g = G.xform(geo.get(t), rf.map(i => geo.get(i)), v), e = existing(g);
    if (e) { had.push(e.id); continue; }
    const id = add({ op: 'xf', par: [t, ...rf], v }, g.t); ids.push(id); addEnds(id);
  }
  if (!ids.length) { undo.pop(); reset(); all(); return say('결과가 이미 있는 것과 같아요: ' + names(had)); }
  if (!opts.keep) T.tg.forEach(i => { if (!rf.includes(i)) byId(i).hid = true; });
  after(ids, `만들었어요: ${names(ids)}${opts.keep ? '' : '. 원본은 숨겼어요.'}`);
};
const runNums = () => {
  const v = nums[T.id], n = Number(v.n), xs = T.id === 'move' ? [v.x, v.y] : [v.a];
  if (xs.some(x => String(x).trim() === '' || !isFinite(Number(x)))) return say('숫자로 넣어 주세요.');
  if (!(n >= 1 && n <= 100 && n % 1 === 0)) return say('개수는 1부터 100까지의 자연수로 넣어 주세요.');
  if (T.tg.length * n > 300) return say('한 번에 300개까지 만들 수 있어요.');
  xf(Array.from({ length: n }, (_, i) => T.id === 'move' ? { k: 't', x: +v.x, y: +v.y, m: i + 1 } : { k: 'r', a: +v.a, m: i + 1 }), T.id === 'move' ? [] : T.rf);
};
const other = () => { const o = live && byId(live.id); if (!o) return; snap(); live.k = (live.k + 1) % live.ps.length; const L = live; setRng(o, L.ps[L.k]); all(); live = L; panel(); say('남는 쪽을 바꿨어요.'); };

/* ───── 지우기 ───── */
const depends = (id, on) => { const o = byId(id); return id === on || (o ? refs(o).some(r => depends(r, on)) : false); };
const withKids = ids => { const s = new Set(ids); for (const o of doc) if (refs(o).some(r => s.has(r))) s.add(o.id); return s; };
/* 사라질 도형을 기준으로 다듬은 것은 지금 모양 그대로 굳힌다 */
const freeze = s => { for (const o of doc) if (o.rng && !s.has(o.id)) o.rng = o.rng.map((e, i) => { if (!e || !(s.has(e.c) || s.has(e.p))) return e; const x = G.endAt(raw.get(o.id), e, i, id => geo.get(id)); return x ? { k: x.t } : { d: i }; }); };
const remove = () => {
  if (!sel.length) return; snap();
  const s = withKids(sel), n = s.size - sel.length; freeze(s); doc = doc.filter(o => !s.has(o.id)); sel = []; open = null; all();
  say(n ? `지웠어요. 이것으로 만든 ${n}개도 함께 지웠어요.` : '지웠어요.');
};

/* ───── 점 합치기: 끌던 점 a를 b 위에 놓으면 b가 남고, a로 만든 것은 b에 이어진다 ───── */
const meetPt = (o, p, g) => {
  if (!opts.snap || mode === 'ana') return null; let best = null, bd = (g.touch ? 18 : 11) / view.k;
  const here = o.op === 'on' && raw.get(o.par[0]) ? onPoint(raw.get(o.par[0]), param(raw.get(o.par[0]), p)) : p;
  for (const x of visible()) { if (x.id === o.id || !isP(x.id) || g.near.has(x.id)) continue; const c = geo.get(x.id), d = Math.max(G.dist(c, p), G.dist(c, here)); if (d < bd) { bd = d; best = x.id; } }
  return best;
};
/* 재료가 먼저 오도록 다시 줄 세운다 */
const arrange = () => { const done = new Set(), out = [], put = o => { if (!o || done.has(o.id)) return; done.add(o.id); refs(o).forEach(i => put(byId(i))); out.push(o); }; doc.forEach(put); doc = out; };
const relink = (from, to) => { for (const o of doc) { o.par = o.par.map(i => i === from ? to : i); for (const k in o.v || {}) if (o.v[k] && o.v[k].ref === from) o.v[k] = { ref: to }; if (o.rng) o.rng = o.rng.map(e => e && e.p === from ? { p: to } : e && e.c === from ? { ...e, c: to } : e); } };
/* 합친 뒤 재료와 모양이 똑같아진 것은 하나만 남긴다. 방향이 뒤집힌 선분에 딸린 것이 있으면 자리를 다시 맞춘다 */
const dedupe = () => {
  for (let again = true; again;) {
    again = false; calc();
    for (let i = 0; i < doc.length && !again; i++) for (let j = 0; j < i && !again; j++) {
      let a = doc[j], b = doc[i]; const ga = raw.get(a.id), gb = raw.get(b.id);
      if (a.op !== b.op || a.op === 'free' || a.op === 'on' || a.op === 'xf' || a.rng || b.rng || a.hid || b.hid || !ga || !gb || !G.same(ga, gb) || JSON.stringify(a.v || {}) !== JSON.stringify(b.v || {}) || [...a.par].sort().join() !== [...b.par].sort().join()) continue;
      const kids = o => doc.filter(x => refs(x).includes(o.id) || (x.rng || []).some(e => e && e.c === o.id));
      if (ga.t === 'S' && G.dist(G.ends(ga)[0], G.ends(gb)[0]) > 1e-6 && kids(b).length) {
        if (!kids(a).length) [a, b] = [b, a];
        else { if (!kids(b).every(k => k.op === 'on' || k.op === 'end' || k.op === 'tip')) continue; kids(b).forEach(k => { if (k.op === 'on') k.k = 1 - k.k; else k.slot = 1 - k.slot; }); }
      }
      if (b.full) a.full = true; relink(b.id, a.id); doc = doc.filter(x => x !== b); sel = sel.filter(x => x !== b.id); again = true;
    }
  }
};
const merge = (aId, bId, was) => {
  const a = byId(aId), b = byId(bId), nm = i => G.nm(was.get(i)), back = why => { [doc, nextId] = JSON.parse(undo.pop()); all(); say(why); };
  if (depends(bId, aId)) return back(`${G.jo(nm(bId), '은/는')} ${nm(aId)}에서 만들어진 점이라 합칠 수 없어요.`);
  const both = doc.find(o => o.par.includes(aId) && o.par.includes(bId));
  if (both) return back(both.op === '점점-1' ? `${G.jo(nm(aId), '과/와')} ${G.jo(nm(bId), '은/는')} ${was.has(both.id) ? nm(both.id) : '한 선분'}의 양 끝이라 합칠 수 없어요.` : `${G.jo(was.has(both.id) ? nm(both.id) : both.name, '을/를')} 이 두 점으로 만들어서 합칠 수 없어요.`);
  /* 선 위의 점은 그 성질을 지킨다 */
  if (a.op === 'on') {
    const La = a.par[0], c = geo.get(bId);
    if (b.op === 'free' && !depends(La, bId)) { const k = param(raw.get(La), c); delete b.x; delete b.y; Object.assign(b, { op: 'on', par: [La], k }); }
    else if (b.op === 'on' && b.par[0] !== La && !depends(La, bId)) {
      const os = G.canon([La, b.par[0]].map(i => geo.get(i))), op = os[0].t === 'C' ? '원원-1' : os[1].t === 'C' ? '선원-1' : '선선-1', ds = G.meet(...os).map(q => q ? G.dist(q, c) : Infinity), slot = ds.indexOf(Math.min(...ds));
      if (!(ds[slot] < 40 / view.k)) return back(`${G.jo(nm(La), '과/와')} ${G.jo(nm(b.par[0]), '이/가')} 여기서 만나지 않아서 합칠 수 없어요.`);
      delete b.k; Object.assign(b, { op, par: os.map(g => g.id), slot, v: {} });
    }
  }
  if (!a.vir || !b.vir) { delete b.vir; } delete b.tmp;
  relink(aId, bId); doc = doc.filter(o => o !== a); arrange(); calc();
  const gone = doc.find(o => was.has(o.id) && !geo.has(o.id)); if (gone) return back(`합치면 ${G.jo(nm(gone.id), '이/가')} 사라져서 합칠 수 없어요.`);
  sel = [...new Set(sel.map(i => i === aId ? bId : i))]; dedupe(); all(); blink([bId]);
  say(`${G.jo(nm(aId), '을/를')} ${nm(bId)}에 합쳤어요.${['free', 'on'].includes(b.op) ? '' : ' 이제 다른 것을 따라가는 점이라 직접 끌 수 없어요.'}`);
};

/* ───── 작도판 조작 ───── */
const hit = (px, py, touch, only, from = visible()) => {
  const p = inv(px, py), tol = (touch ? 20 : 11) / view.k; let best = null;
  for (const o of from) {
    const g = geo.get(o.id), pt = g.t === 'P'; if (only && (only === 'P') !== pt) continue;
    const d = pt ? G.dist(g, p) - tol * .2 : curveDist(g, p);
    if (d > tol) continue;
    const s = pt ? d - 1e6 : d; if (!best || s < best.s) best = { s, id: o.id };
  }
  return best && best.id;
};
/* 세 점을 지나는 원 가까이에서는 원을 따라 가장 가까운 점이 가운데인 호 하나만. 나머지 호와 원은 뺀다 */
const arcAt = p => { const c = cands.find(c => c.op && c.op.arcs); if (!c) return -1; const t = G.par1(c.g, p), d = selObjs().map(o => { const x = G.norm(G.par1(c.g, o) - t); return Math.min(x, TAU - x); }); return d.indexOf(Math.min(...d)); };
const hitCands = (px, py, touch, pts) => { const p = inv(px, py), tol = (touch ? 18 : 9) / view.k, k = pts ? -1 : arcAt(p); return cands.map((c, i) => [i, curveDist(c.g, p), c.g.t === 'P']).filter(([i]) => { const op = cands[i].op; return !op || !(op.quiet && !open) && !(k >= 0 && (op.arcs ? cands[i].slot !== k : op.whole)); }).filter(x => x[2] === pts && x[1] < tol * (pts ? 1.2 : 1)).sort((a, b) => a[1] - b[1]).map(x => x[0]); };
/* 고르기에서 선분이나 호의 끝 가까이를 누르면 그 끝을 점으로 고른다. 짧으면 범위를 길이의 1/4까지로 줄인다 */
const tipAt = (px, py, touch) => {
  if (!opts.snap || (mode !== 'sel' && mode !== 'ana') || open || typed != null || pickLen) return null;
  const p = inv(px, py); let best = null, bd = Infinity;
  for (const o of visible()) {
    const g = geo.get(o.id); if (g.t === 'P' || g.full) continue; const L = g.t === 'C' ? (g.arc ? g.arc[1] * g.r : 0) : G.segOf(g) ? G.len(G.segOf(g)) : g.r ? Infinity : 0;
    if (L) for (const q of keyPts(o)) if (q.kind === '끝점') { const d = G.dist(q.p, p); if (d < Math.min((touch ? 18 : 10) / view.k, L / 4) && d < bd) { bd = d; best = q; } }
  }
  return best;
};
/* 누른 자리에 무엇이 있는지: 있는 점 → 선분이나 호의 끝 → 점 후보 → 있는 선·원 → 선·원 후보 (한 항목을 펼쳤을 때는 그 후보가 선·원보다 먼저) */
const under = (px, py, touch) => {
  const P = hit(px, py, touch, 'P'); if (P) return { id: P };
  const tip = tipAt(px, py, touch); if (tip) return { tip };
  const cp = hitCands(px, py, touch, true); if (cp.length) return { c: cp };
  const cc = hitCands(px, py, touch, false); if ((open || typed != null) && cc.length) return { c: cc };
  /* 3개를 다 골랐으면 더 고를 수 없으니, 그려 둔 선·원보다 후보가 먼저 */
  const id = hit(px, py, touch, 'X'); if (id && !(cc.length && sel.length === 3 && !sel.includes(id))) return { id };
  return cc.length ? { c: cc } : {};
};
/* 한꺼번에 만드는 묶음은 하나만 가리켜도 묶음 전체. [진하게 보일 것, 고를 것(묶음마다 하나)] */
const bunch = is => {
  const seen = new Set(), pick = is.filter(i => { const c = cands[i]; if (!c.w || !c.w.batch) return true; if (seen.has(c.at)) return false; seen.add(c.at); return true; });
  const first = pick.length && cands[pick[0]]; return [first && first.w && first.w.batch ? cands.map((x, i) => x.at === first.at ? i : -1).filter(i => i >= 0) : is, pick];
};
const shut = () => { $('pick').hidden = true; };
const choose = (is, x, y, full) => {
  is = bunch(is)[1];
  if (is.length === 1) return take(cands[is[0]], full);
  const b = $('pick'); b.innerHTML = `<p>이 자리에 후보가 ${is.length}개 있어요</p>` + is.map(i => `<button data-ci="${i}">${esc(cands[i].title)}</button>`).join(''); b.hidden = false; b.dataset.full = full ? 1 : '';
  b.style.left = Math.max(4, Math.min(x + 10, W() - 256)) + 'px'; b.style.top = Math.max(4, Math.min(y + 10, H() - b.offsetHeight - 6)) + 'px';
  hot = is; hot.xy = null; draw();
};
$('pick').addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (b) { const c = cands[+b.dataset.ci]; shut(); take(c, !!$('pick').dataset.full); } });
const glow = e => { const b = e.target.closest('[data-ci]'); if (b) { hot = [+b.dataset.ci]; draw(); } };
$('pick').addEventListener('pointerover', glow); $('pick').addEventListener('focusin', glow);

const pts = new Map(); let g0 = null, longT = 0, longDone = -1e9;
const xy = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
/* 가상점을 지금 메뉴에서 쓸 수 없으면 그 까닭 */
const noVirtual = () => {
  if (pickLen) return '길이로 쓸 선분을 고르는 중이라 점은 쓸 수 없어요.';
  if (!T) return sel.length === 3 ? '이미 3개를 골라서 가상점을 더할 수 없어요.' : '';
  if (T.id === 'join') return '합치기는 선이나 호끼리만 이어서 가상점을 쓸 곳이 없어요.';
  if (T.id === 'del') return '빈 곳에는 지울 것이 없어요.';
  if (T.id !== 'trimM' && !T.next) return '가상점은 기준으로 써요. ' + prompt();
  return '';
};
/* 우클릭 또는 길게 누르기: 메뉴가 아니라 누른 자리가 뜻을 정한다.
   점 → 보통 점 ↔ 가상점 · 교점·중점·중심이나 빈 곳 → 가상점을 고름 · 선·원 → 늘리기 · 보조선 → 처음부터 늘린 모양 */
const second = (x, y, touch) => {
  shut(); const p = inv(x, y), tol = (touch ? 18 : 9) / view.k;
  if (ghost) return say('숨긴 것을 보는 동안에는 꺼내기만 해요.');
  const P = hit(x, y, touch, 'P');
  if (P && mode === 'ana') return anaPick(P, true);
  if (P) { const o = byId(P); if (o.tmp) return say(o.vir ? '이 가상점으로 무언가를 만들면 남고, 선택을 풀면 사라져요.' : '이 끝점으로 무언가를 만들면 남고, 선택을 풀면 사라져요.'); snap(); if (o.vir) delete o.vir; else o.vir = true; all(); return say(`점 ${o.name}: ${o.vir ? '가상점으로 바꿨어요.' : '보통 점으로 바꿨어요.'}`); }
  if (T && live && [geo.get(live.id), ...lost()].some(g => g && curveDist(g, p) < tol)) return other();
  const q = snapAt(x, y, touch), key = !q.id && (['교점', '중점', '중심'].includes(q.kind) || (q.kind === '끝점' && (!T || (T.next && T.id !== 'trimM')))) && G.dist(q.p, p) < (touch ? 14 : 8) / view.k;
  if (!key) {
    const u = mode === 'sel' ? under(x, y, touch) : { id: hit(x, y, touch, 'X') };
    if (u.id && mode === 'ana') return say('해석하는 동안에는 그림을 바꾸지 않아요. 늘리려면 고르기에서 우클릭하세요.');
    if (u.id) return stretch([u.id]);
    if (u.tip) { const id = hit(x, y, touch, 'X'); return id && stretch([id]); }
    if (u.c) { const w = cands.findIndex(c => c.op && c.op.whole); return choose(u.c.map(i => cands[i].op && cands[i].op.arcs && w >= 0 ? w : i), x, y, true); }
  }
  const no = noVirtual(); if (no) return say(no);
  live = null; const id = add({ ...(key ? q.o : { op: 'free', par: [], x: p.x, y: p.y }), vir: true, tmp: true }, 'P'); calc();
  if (T) return onEdit(id, geo.get(id), { p: geo.get(id), id });
  open = null; if (sel.length && mode !== 'ana') mode = 'sel'; sel = [...sel, id]; all(); say(`가상점을 골랐어요.`);
};
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (performance.now() - longDone < 900 || g0) return; second(...xy(e), false); });
cv.addEventListener('pointerdown', e => {
  if (e.button > 0 || (e.ctrlKey && e.pointerType === 'mouse' && !(mode === 'ana' && !/Mac/.test(navigator.platform)))) return;
  shut(); const [x, y] = xy(e), touch = byTouch = e.pointerType !== 'mouse'; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [x, y]); clearTimeout(longT);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; g0 = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; }
  const u = ghost ? { id: hit(x, y, touch, null, hiddenOnes()) } : mode === 'sel' || mode === 'ana' ? under(x, y, touch) : { id: hit(x, y, touch) }, o = !ghost && u.id && byId(u.id);
  g0 = { x, y, vx: view.x, vy: view.y, u, touch, shift: e.shiftKey || (mode === 'ana' && (e.ctrlKey || e.metaKey)), drag: o && !T && (o.op === 'free' || o.op === 'on') ? o : null, moved: false };
  if (touch) longT = setTimeout(() => { if (g0 && !g0.moved && !g0.pinch) { g0 = null; longDone = performance.now(); second(x, y, true); } }, 550);
});
cv.addEventListener('pointermove', e => {
  const [x, y] = xy(e);
  if (!pts.has(e.pointerId)) {
    if (e.pointerType !== 'mouse') return;
    if (ghost) { hover = hit(x, y, false, null, hiddenOnes()) || null; mark = null; hot = []; hot.xy = [x, y]; cv.style.cursor = hover ? 'pointer' : ''; return draw(); }
    if (mode === 'pt' || (T && TOOLS[T.id].pts && T.next)) { const q = snapAt(x, y); mark = q.kind ? q : null; hover = null; return draw(); }
    if (!$('pick').hidden) return;
    const u = mode === 'sel' || mode === 'ana' ? under(x, y) : { id: hit(x, y) }; hover = u.id || null; mark = u.tip || null; hot = bunch(u.c || [])[0] || []; hot.xy = [x, y]; cv.style.cursor = u.id || u.c || u.tip ? 'pointer' : ''; return draw();
  }
  pts.set(e.pointerId, [x, y]);
  if (pts.size === 2 && g0 && g0.pinch) {
    const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const p = inv(g0.mx, g0.my); view.k = Math.max(4, Math.min(600, view.k * d / g0.pinch)); view.x = p.x - (mx - W() / 2) / view.k; view.y = p.y + (my - H() / 2) / view.k;
    Object.assign(g0, { pinch: d, mx, my }); return draw();
  }
  if (!g0 || g0.pinch) return;
  if (!g0.moved && Math.hypot(x - g0.x, y - g0.y) < (g0.touch ? 9 : 6)) return;
  if (!g0.moved) { g0.moved = true; clearTimeout(longT); hot = []; mark = null; if (g0.drag) { snap(); g0.was = new Map(geo); const c = geo.get(g0.drag.id); g0.near = new Set(visible().filter(o => o.id !== g0.drag.id && isP(o.id) && G.dist(geo.get(o.id), c) < (g0.touch ? 18 : 11) / view.k).map(o => o.id)); } }
  if (g0.drag) {
    const o = g0.drag, p = inv(x, y), to = g0.to = meetPt(o, p, g0); mark = to ? { p: geo.get(to), kind: '합치기' } : null;
    if (to && o.op === 'free' && !depends(to, o.id)) { const b = geo.get(to); o.x = b.x; o.y = b.y; }
    else if (o.op === 'free') { if (opts.gsnap) { const s = gridStep(); p.x = Math.round(p.x / s) * s; p.y = Math.round(p.y / s) * s; } Object.assign(o, p); }
    else { const r = raw.get(o.par[0]), g = geo.get(o.par[0]); if (r && g) { let k = param(r, p); const s = G.shown(r, g); if (s && r.t !== 'C') { const z = r.t === 'S' ? G.len(r) : 1; k = Math.max(s[0] / z, Math.min(s[1] / z, k)); } o.k = k; } }
    calc(); findCands(); draw(); g0.busy ||= requestAnimationFrame(() => { if (g0) g0.busy = 0; panel(); });
  } else { view.x = g0.vx - (x - g0.x) / view.k; view.y = g0.vy + (y - g0.y) / view.k; draw(); }
});
const up = e => {
  clearTimeout(longT); if (!pts.has(e.pointerId)) return;
  pts.delete(e.pointerId); const g = g0;
  if (!g || g.pinch) { if (!pts.size) { g0 = null; save(); } return; }
  g0 = null;
  mark = null;
  if (g.moved) { if (g.drag && g.to && e.type !== 'pointercancel') return merge(g.drag.id, g.to, g.was); return all(); }
  if (e.type === 'pointercancel') return;
  const p = inv(g.x, g.y);
  if (ghost) return g.u.id ? reveal(g.u.id) : undefined;
  if (mode === 'ana') {
    const more = g.shift || multi; aside.scrollTop = 0; if (g.u.id) return anaPick(g.u.id, more);
    if (g.u.tip) { if (more && sel.length === 3) return say('한 번에 3개까지 고를 수 있어요.'); const id = add({ ...g.u.tip.o, tmp: true }, 'P'); calc(); return anaPick(id, more); }
    if (sel.length && !more) { sel = []; all(); } return;
  }
  if (mode === 'pt') {
    const q = snapAt(g.x, g.y, g.touch), n = doc.length; snap(); const id = place(q); mark = null;
    if (doc.length === n) { undo.pop(); if (joinSel(id, sel)) { say(`${names([id])}도 함께 골랐어요.`); return all(); } return say('이미 점이 있는 자리예요.'); }
    blink([id], 700); typed = null; if (joinSel(id, sel)) say(`${names([id])}도 함께 골랐어요.`); return all();
  }
  if (T) return onEdit(g.u.id || null, p, snapAt(g.x, g.y, g.touch), g.shift);
  if (g.u.c && !pickLen) return choose(g.u.c, g.x, g.y);
  if (g.u.id) return toggle(g.u.id);
  if (g.u.tip) { if (sel.length === 3) return say('한 번에 3개까지 고를 수 있어요.'); const id = add({ ...g.u.tip.o, tmp: true }, 'P'); sel = [...sel, id]; open = null; mark = null; calc(); all(); return say(`${G.jo(names([id]), '을/를')} 골랐어요. ${names([g.u.tip.o.par[0]])}의 끝점이에요.`); }
  if (pickLen) { pickLen = null; return all(); }
  if (typed != null) return setTyped(null);
  if (open) { open = null; return all(); }
  if (sel.length) { sel = []; all(); }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { if ((hover || hot.length || mark) && $('pick').hidden) { hover = null; hot = []; mark = null; draw(); } });
const zoom = (f, px = W() / 2, py = H() / 2) => { shut(); const p = inv(px, py); view.k = Math.max(4, Math.min(600, view.k * f)); view.x = p.x - (px - W() / 2) / view.k; view.y = p.y + (py - H() / 2) / view.k; draw(); save(); };
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = xy(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), x, y); }, { passive: false });
const fit = () => {
  const b = []; for (const o of visible()) { const g = geo.get(o.id); if (g.t === 'P') b.push([g.x, g.y]); if (g.t === 'S') b.push([g.x1, g.y1], [g.x2, g.y2]); if (g.t === 'C') b.push([g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]); }
  if (!b.length) view = { x: 0, y: 0, k: 42 };
  else { const m = i => [Math.min(...b.map(p => p[i])), Math.max(...b.map(p => p[i]))], [a, c] = m(0), [d, f] = m(1); view = { x: (a + c) / 2, y: (d + f) / 2, k: Math.max(4, Math.min(90, (W() - 90) / Math.max(c - a, 1), (H() - 90) / Math.max(f - d, 1))) }; }
  draw(); save();
};

/* ───── 버튼 ───── */
const leave = m => { mode = m; ghost = false; multi = false; typed = null; T = null; live = null; mark = null; sel = []; open = null; pickLen = null; all(); };
$('mSel').onclick = () => { if (mode === 'ana') return anaMode(false); if (mode !== 'sel') return leave('sel'); if (ghost) { ghost = false; all(); } };
$('ana').onclick = () => anaMode(mode !== 'ana');
$('ghost').onclick = () => { ghost = !ghost; typed = null; open = null; pickLen = null; hover = null; mark = null; all(); };
addEventListener('pointerdown', e => { if (!$('style').hidden && !e.target.closest('#style, #look')) { $('style').hidden = true; styleBox(); } }, true);
$('look').onclick = () => { $('style').hidden = !$('style').hidden; styleBox(); };
$('style').addEventListener('change', e => { if (e.target.dataset.st) setDef(...readSt(e.target)); });
$('style').addEventListener('click', e => { const b = e.target.closest('[data-auto]'); if (b) setDef(b.dataset.auto, null); }); $('mPt').onclick = () => { const full = mode === 'sel' && sel.length === 3, kept = mode === 'sel' && !full ? sel : []; leave('pt'); if (full) say('이미 3개를 골라서 점을 더할 수 없어, 선택을 풀었어요.'); if (kept.length) { sel = kept; all(); say('점을 찍으면 고른 것에 더해져요.'); } };
$('ed').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (!b) return; const id = b.dataset.tool; live = null; ghost = false; multi = false; if (mode === 'ana') mode = 'sel'; if (id === 'del' && !T && sel.length) return remove(); typed = null; startTool(id); all(); });
$('undo').onclick = () => go(undo, redo); $('redo').onclick = () => go(redo, undo);
$('hide').onclick = () => { snap(); doc.forEach(o => { if (sel.includes(o.id)) o.hid = true; }); sel = []; open = null; typed = null; all(); };
$('showAll').onclick = () => { snap(); doc.forEach(o => delete o.hid); all(); };
for (const k of ['grid', 'snap', 'gsnap', 'nopt']) $(k).onclick = () => { opts[k] = !opts[k]; bar(); draw(); save(); };
$('clear').onclick = () => { const was = pack(true); snap(true); doc = []; leave('sel'); fit(); try { localStorage.setItem(LAST, was); } catch {} say('모두 지웠어요. ‘취소’로 되돌릴 수 있어요.'); };
$('zin').onclick = () => zoom(1.3); $('zout').onclick = () => zoom(1 / 1.3); $('fit').onclick = fit;
const aside = document.querySelector('aside');
aside.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'multi') { T.multi = !T.multi; return panel(); } if (b.id === 'next') { T.next = true; return all(); } if (b.id === 'keep') { opts.keep = !opts.keep; save(); return panel(); }
  if (b.id === 'ghostEnd') { ghost = false; return all(); } if (b.id === 'anaMulti') { multi = !multi; return panel(); }
  if (b.id === 'copy') { const t = Ana.text(an), ok = () => say('결과를 복사했어요.'), no = () => say('이 브라우저에서는 복사할 수 없어요.'); return navigator.clipboard ? navigator.clipboard.writeText(t).then(ok, no) : no(); }
  if (d.auto) return setSt(d.auto, null);
  if (b.id === 'run') return runNums(); if (b.id === 'other') return other(); if (b.id === 'quit') return leave('sel'); if (b.id === 'stretch') return stretch(sel);
  if (b.id === 'type') return setTyped('');
  if (d.ty) { const i = +d.ty; if (i !== tyAt) step(i - tyAt); return; }
  if (d.tm) { const w = ty.list[tyAt]; return makeTyped(w, d.tm === 'all' ? slotsOf(w) : [+d.tm]); }
  if (d.un) return toggle(+d.un);
  if (d.step) {
    const id = +d.step, o = byId(id); if (!geo.has(id)) return say('지금 위치에서는 만들 수 없는 객체예요.');
    if (o.hid) return reveal(id); if (ghost) return say('숨긴 것을 보는 동안에는 꺼내기만 해요.'); if (mode === 'ana') return anaPick(id, e.shiftKey || e.ctrlKey || e.metaKey || multi);
    if (T) { const g = geo.get(id), q = G.P(g.x ?? g.x1, g.y ?? g.y1); return onEdit(id, g.t === 'P' ? q : inv(...anchor(g)), { p: q, id: g.t === 'P' ? id : null }, e.shiftKey); }
    if (mode === 'pt') leave('sel'); return toggle(id);
  }
  if (d.op) {
    const op = G.byId[d.op], r = cur0(op); pickLen = null;
    if (open === d.op) open = null;
    else if (!r.bad && !op.quiet && !op.input.length && r.slots.filter(Boolean).length === 1) return make(op, [r.slots.findIndex(Boolean)]);
    else open = d.op;
    hot = []; findCands(); panel(); draw(); if (open) { const f = $('list').querySelector(`[data-op="${open}"]`); f.focus({ preventScroll: true }); f.parentNode.scrollIntoView({ block: 'nearest' }); } return;
  }
  if (d.len) { pickLen = pickLen ? null : { op: open, key: d.len }; return all(); }
  if (d.make) { const { op, r } = cur(); make(op, d.make === 'all' ? r.slots.map((g, i) => g ? i : -1).filter(i => i >= 0) : [+d.make]); }
});
/* 목록에 올린 항목의 보조선을 작도판에서 진하게 */
aside.addEventListener('pointerover', e => { if (open || !cands.length || e.pointerType !== 'mouse') return; const b = e.target.closest('[data-op]'), is = b ? cands.map((c, i) => c.op.id === b.dataset.op ? i : -1).filter(i => i >= 0) : []; if (is.join() !== hot.join()) { hot = is; fy0 = b ? b.getBoundingClientRect().top - cv.getBoundingClientRect().top : null; draw(); } });
/* 해석에서 자리가 있는 줄, 작도 순서의 숨긴 이름을 가리키면 작도판에 표시 */
aside.addEventListener('pointerover', e => {
  const a = e.target.closest('[data-at]'), s = a && an ? an.groups[+a.dataset.at.split(',')[0]].rows[+a.dataset.at.split(',')[1]].p : null, h = e.target.closest('[data-step]'), o = h && byId(+h.dataset.step), p = o && o.hid && geo.has(o.id) ? o.id : null;
  if (s !== spot || p !== peek) { spot = s; peek = p; draw(); }
});
aside.addEventListener('pointerleave', () => { if (spot || peek) { spot = null; peek = null; draw(); } });
aside.addEventListener('change', e => { if (e.target.id === 'rename') rename(e.target.value); else if (e.target.dataset.st) setSt(...readSt(e.target)); });
$('shape').addEventListener('click', e => { if (e.target.closest('summary')) lookOpen = !$('shape').querySelector('details').open; });
aside.addEventListener('pointerleave', () => { if (fy0 != null) { fy0 = null; if (!hot.xy) hot = []; draw(); } });
const cur0 = op => G.evaluate(op, selObjs(), real(defs(op)) || {});
aside.addEventListener('input', e => {
  if (e.target.dataset.n) { nums[T.id][e.target.dataset.n] = e.target.value; return; }
  const k = e.target.dataset.f; if (!k) return;
  const t = e.target.value.trim(); vals[open][k] = t === '' ? NaN : Number(t);
  const { op, r } = cur(); $('outs').innerHTML = outs(r, r.bad ? [] : r.slots.filter(Boolean), op); findCands(); draw();
});
aside.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'rename') return e.target.blur(); if (e.target.dataset.n) return runNums(); if (e.target.dataset.f) { const b = $('outs').querySelector('.go'); if (b) b.click(); } });
$('num').addEventListener('input', e => { typed = e.target.value; tyAt = 0; tyOne = -1; hot = []; findCands(); panel(); typeBox(); draw(); aside.scrollTop = 0; });
addEventListener('keydown', e => {
  if (typeKey(e)) return e.preventDefault();
  if (e.target.tagName === 'INPUT' || (e.target.tagName === 'SELECT' && e.key !== 'Escape')) return;
  const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
  if (z === 'z') { e.preventDefault(); e.shiftKey ? go(redo, undo) : go(undo, redo); } else if (z === 'y') { e.preventDefault(); go(redo, undo); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { if (mode === 'ana' && sel.length) say('해석하는 동안에는 지우지 않아요.'); else if (!T && !ghost) remove(); }
  else if (e.key === 'Enter' && T && T.multi && T.tg.length && !T.next && e.target.tagName !== 'BUTTON') { T.next = true; all(); }
  else if (e.key === 'Escape') {
    if (!$('pick').hidden) { hot = []; shut(); return draw(); }
    if (!$('style').hidden) { $('style').hidden = true; return styleBox(); }
    if (ghost) { ghost = false; hover = null; return all(); }
    if (mode === 'ana') { if (!sel.length) return anaMode(false); sel = []; return all(); }
    if (T) { if (T.tg.length || T.rf.length) { reset(); return all(); } return leave('sel'); }
    if (pickLen) pickLen = null; else if (open) open = null; else sel = []; all();
  }
});
addEventListener('keyup', e => { if (e.key === 'Shift' && T && TOOLS[T.id].group && !T.multi && !T.next && T.tg.length) { T.next = true; all(); } });

/* ───── 시작 ───── */
const sample = () => {
  const p = (x, y) => add({ op: 'free', par: [], x, y }, 'P');
  const a = p(-5, 2), b = p(-1, 3), c = p(-6, -3), d = p(5, -2), e = p(3, 2), f = p(5, 2);
  add({ op: '점점-1', par: [c, d], slot: 0 }, 'L'); add({ op: '점점-6', par: [e, f], slot: 0, full: true }, 'C'); sel = [a, b];
};
/* 저장된 그림을 펼친다. 예전 버전의 것도 그때 모습대로 */
const load = s => {
  doc = s.doc; nextId = Math.max(s.nextId || 1, ...doc.map(o => o.id + 1));
  if (!(s.ver >= 3)) doc.forEach(o => { if (G.byId[o.op]) o.lg = 1; });
  /* 예전 그림의 직선과 원은 그때 모습대로 */
  if (!s.ver) { calc(); doc.forEach(o => { const g = raw.get(o.id); if (g && g.t !== 'P' && !['점점-1', '점점점-2', '점점점-5', '선선선-3'].includes(o.op)) { const src = o.op === '1-12' || o.op === '점선-6' || o.op === '점점선-3' || o.op === '선선-4' ? null : 1; if (src || g.t !== 'S') o.full = true; } }); }
};
const boot = d => {
  let s = d && d.doc ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem('logic-geo-1')); } catch {}
  if (s && Array.isArray(s.doc) && s.doc.every(o => ['free', 'on', 'end', 'tip', 'xf'].includes(o.op) || G.byId[o.op])) {
    view = s.view || view; if (s.opts) opts = { ...opts, ...s.opts, def: { ...DEF, ...s.opts.def } }; load(s);
    if (!doc.length) try { const w = localStorage.getItem(LAST); if (w) undo.push(w); } catch {}
    all();
  } else { sample(); all(); fit(); }
};

/* ───── 파일: 저장, 열기, 그림으로 ─────
   파일에는 app(어느 작도기의 것인지)과 ver(형식 버전)를 적어, 열 때 참고 작도기의 파일과 구분한다 */
const APP = 'logic-geometry-drafter';
const stampName = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `논리작도-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
const download = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); say(`${G.jo(name, '을/를')} 내려받았어요.`); };
$('save').onclick = () => download(new Blob([JSON.stringify({ app: APP, ...state(), doc: doc.filter(o => !o.tmp) }, null, 1)], { type: 'application/json' }), stampName() + '.json');
/* 내보낼 그림은 언제나 밝은 화면의 색으로 */
const picture = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${W() * 2}" height="${H() * 2}" viewBox="0 0 ${W()} ${H()}"><style>svg{--bg:#ffffff;--ink:#14110f;--soft:#5f6470;--grid:#eef0f4;--sel:#1d2bd8;--new:#0f9d6b;--hot:#e2580b;--why:#b84300;--inf:#9aa3b5;font-family:Inter,Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif}text{font-weight:500;paint-order:stroke;stroke:#ffffff;stroke-width:4px}</style><rect width="100%" height="100%" fill="#ffffff"/>${scene(true)}</svg>`;
$('png').onclick = () => {
  const img = new Image(), no = () => say('그림을 만들지 못했어요. 다른 브라우저에서 해 보세요.'), name = stampName() + '.png'; img.onerror = no;
  img.onload = () => { const c = document.createElement('canvas'); c.width = W() * 2; c.height = H() * 2; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b ? download(b, name) : no(), 'image/png'); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(picture());
};
/* 파일의 내용을 하나씩 살펴 아는 것만 옮긴다. 맞지 않으면 null */
const cleanSt = st => { const r = {}; if (st && typeof st === 'object') { if (COLOR.test(st.c)) r.c = st.c; if (st.w > 0 && st.w <= 20) r.w = +st.w; if (LD[st.d] && st.d !== 'solid') r.d = st.d; if (st.s > 0 && st.s <= 40) r.s = +st.s; if (PP[st.p] && st.p !== 'dot') r.p = st.p; } return Object.keys(r).length ? r : null; };
const clean = list => {
  const num = x => typeof x === 'number' && isFinite(x), int = x => Number.isInteger(x) && x >= 0, ids = new Set(), known = new Set(list.map(o => o && o.id)), out = [];
  for (const o of list) {
    if (!o || !int(o.id) || !o.id || ids.has(o.id) || typeof o.name !== 'string' || !o.name || !Array.isArray(o.par) || !o.par.every(i => ids.has(i))) return null;
    const op = G.byId[o.op], n = { id: o.id, name: o.name.slice(0, 20), op: o.op, par: [...o.par], v: {} };
    if (op) { if (o.par.length !== (op.kinds.length || 1) || !int(o.slot)) return null; }
    else if (o.op === 'free') { if (!num(o.x) || !num(o.y) || o.par.length) return null; n.x = o.x; n.y = o.y; }
    else if (o.op === 'on') { if (!num(o.k) || o.par.length !== 1) return null; n.k = o.k; }
    else if (o.op === 'end' || o.op === 'tip') { if (![0, 1].includes(o.slot) || o.par.length !== 1) return null; }
    else if (o.op === 'xf') { if (!o.v || !'trhm'.includes(o.v.k || '?') || !o.par.length) return null; }
    else return null;
    for (const [k, x] of Object.entries(o.v || {})) { if (num(x)) n.v[k] = x; else if (x && ids.has(x.ref)) n.v[k] = { ref: x.ref }; else if (k === 'k' && o.op === 'xf') n.v.k = x; else return null; }
    if (o.slot != null) { if (!int(o.slot)) return null; n.slot = o.slot; } if (o.part != null) { if (!int(o.part)) return null; n.part = o.part; }
    if (o.rng) { if (!Array.isArray(o.rng) || o.rng.length !== 2 || !o.rng.every(e => e === null || (e && (num(e.k) || known.has(e.p) || (known.has(e.c) && int(e.i)) || e.d === 0 || e.d === 1)))) return null; n.rng = o.rng.map(e => e && (num(e.k) ? { k: e.k } : e.p ? { p: e.p } : e.c ? { c: e.c, i: e.i } : { d: e.d })); }
    if (o.iv) { if (!Array.isArray(o.iv) || !o.iv.every(x => x === null || (Array.isArray(x) && x.length === 2 && x.every(y => y === null || num(y))))) return null; n.iv = o.iv; }
    for (const k of ['hid', 'full', 'vir']) if (o[k]) n[k] = true; if (o.lg) n.lg = 1; const st = cleanSt(o.st); if (st) n.st = st;
    ids.add(o.id); out.push(n);
  }
  return out;
};
/* 참고 작도기(geometry-drafter)의 파일은 결과의 자리만 담고 있어서 그림만 가져온다. 같은 자리의 점은 하나로 합친다 */
const foreign = d => {
  const out = [], at = [], used = new Set(), num = x => typeof x === 'number' && isFinite(x), xy = p => p && num(p.x) && num(p.y); let id = 1, lost = Array.isArray(d.anns) ? d.anns.length : 0;
  const reserve = new Set(d.objs.map(o => o && o.name).filter(Boolean)), name = (o, t) => { let n = o && typeof o.name === 'string' && o.name.slice(0, 20); if (n && !used.has(n)) { used.add(n); return n; } const A = t === 'P' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'abcdefghijklmnopqrstuvwxyz'; for (let i = 0; ; i++) { n = t === 'C' ? '원' + (i + 1) : A[i % 26] + (i >= 26 ? Math.floor(i / 26) : ''); if (!used.has(n) && !reserve.has(n)) { used.add(n); return n; } } };
  const st = (o, P) => { const s = o.style || {}, c = COLOR.test(s.color) ? s.color : undefined, r = cleanSt(P ? { c, s: num(s.psize) ? s.psize + 2 : 7, p: s.pshape } : { c, w: s.width, d: s.dash }); if (r && r.s === 7) delete r.s; if (r && r.w === 1.5) delete r.w; return r && Object.keys(r).length ? { st: r } : {}; };
  const put = (o, x) => { out.push({ id: id++, v: {}, ...x, ...(o && o.hidden && { hid: true }) }); return id - 1; };
  const point = (p, o) => { const e = at.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 1e-6); if (e) return e.id; const n = put(o, { name: name(o, 'P'), op: 'free', par: [], x: p.x, y: p.y, ...(o ? st(o, true) : {}) }); at.push({ x: p.x, y: p.y, id: n }); return n; };
  for (const o of d.objs) if (o && o.type === 'point') { if (xy(o)) point(o, o); else lost++; }
  for (const o of d.objs) {
    if (!o || o.type === 'point') continue; const k = o.type, two = (a, b, x = {}) => { const p = point(a), q = point(b); if (p === q) { lost++; return; } put(o, { name: name(o, 'L'), op: '점점-1', par: [p, q], slot: 0, ...st(o), ...x }); };
    if (k === 'segment' && xy(o.a) && xy(o.b)) two(o.a, o.b);
    else if ((k === 'line' || k === 'ray') && xy(o.p) && xy(o.d) && Math.hypot(o.d.x, o.d.y) > 1e-9) two(o.p, { x: o.p.x + o.d.x, y: o.p.y + o.d.y }, k === 'line' ? { full: true } : { rng: [{ d: 0 }, null] });
    else if ((k === 'circle' || k === 'arc') && xy(o.c) && o.r > 0) { const c = point(o.c), sw = k === 'arc' && num(o.a0) && num(o.sw) && Math.abs(o.sw) < TAU - 1e-9 ? o.sw : 0, a = sw < 0 ? o.a0 + sw : o.a0; put(o, { name: name(o, 'C'), op: '1-1', par: [c], v: { r: o.r }, slot: 0, ...st(o), ...(sw && { rng: [{ k: a }, { k: a + Math.abs(sw) }] }) }); }
    else lost++;
  }
  return { doc: out, lost };
};
const openText = text => {
  let d; try { d = JSON.parse(text); } catch { return say('열 수 없어요. JSON 파일이 아니거나 내용이 끊겼어요.'); }
  const mine = d && Array.isArray(d.doc) && (!d.app || d.app === APP), other = d && !mine && Array.isArray(d.objs);
  if (!mine && !other) return say('열 수 없어요. 작도기에서 저장한 파일이 아니에요.');
  if (mine && d.ver > VER) return say('열 수 없어요. 이 작도기보다 새 버전에서 저장한 파일이에요. 페이지를 새로 고친 뒤 다시 열어 보세요.');
  const f = other ? foreign(d) : { doc: clean(d.doc) }, was = pack(true); if (!f.doc) return say('열 수 없어요. 파일의 내용이 끊겼거나 맞지 않아요.');
  try { load({ doc: f.doc, nextId: Number.isInteger(d.nextId) ? d.nextId : 1, ver: other ? VER : d.ver }); calc(); [...geo.values()].forEach(g => big(g, '')); if (doc.length && !geo.size) throw 0; }
  catch { [doc, nextId, view] = JSON.parse(was); all(); return say('열 수 없어요. 파일의 내용이 끊겼거나 맞지 않아요.'); }
  undo.push(was); redo = []; leave('sel'); fit(); say(other ? `그림만 가져왔어요. 만든 관계는 이 파일에 없어요.${f.lost ? ` 이 작도기에 없는 표시 ${f.lost}개는 뺐어요.` : ''}` : `열었어요: ${doc.length}개. ‘취소’로 이전 그림으로 돌아갈 수 있어요.`);
};
$('open').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) openText(await f.text()); };
{
  const st = $('stage'), has = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  addEventListener('dragover', e => { if (has(e)) { e.preventDefault(); st.classList.add('drop'); } });
  addEventListener('dragleave', e => { if (!e.relatedTarget) st.classList.remove('drop'); });
  addEventListener('drop', async e => { st.classList.remove('drop'); if (!has(e)) return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) openText(await f.text()); });
}
/* 손가락으로 메뉴 단추를 길게 누르면 이름이 나온다 */
{
  const h = document.querySelector('header'); let t = 0, held = false;
  h.addEventListener('pointerdown', e => { held = false; clearTimeout(t); const b = e.target.closest('button'); if (b && e.pointerType !== 'mouse') t = setTimeout(() => { held = true; say(b.title); }, 500); });
  for (const k of ['pointerup', 'pointercancel', 'scroll']) h.addEventListener(k, () => clearTimeout(t), true);
  h.addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
  h.addEventListener('contextmenu', e => { if (e.target.closest('button')) e.preventDefault(); });
}
const hotApi = window.claude && window.claude.hot;
if (hotApi && hotApi.snapshot) hotApi.snapshot(state);
hotApi && hotApi.ready ? hotApi.ready(boot) : boot(hotApi && hotApi.data);
const ro = new ResizeObserver(() => draw()); ro.observe(cv);
}
