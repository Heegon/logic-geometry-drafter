/* 실행: node test.js — 만들기 79항목과 예전 그림용 33항목, 보이는 구간, 편집, 해석 계산을 검증한다. */
const G = require('./geo.js'), { P, S, C } = G, { hypot, abs, cos, sin, PI } = Math;
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd();
let bad = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { bad++; if (bad < 40) console.log('✗', m); } };
const mk = { P: () => P(u(-5, 5), u(-5, 5)), L: () => { const t = u(0, PI); return G.L(u(-4, 4), u(-4, 4), cos(t), sin(t)); }, S: () => S(P(u(-5, 5), u(-5, 5)), P(u(-5, 5), u(-5, 5))), C: () => C(P(u(-5, 5), u(-5, 5)), u(.4, 4)) };
const name = (os) => os.map((o, i) => ({ ...o, id: i + 1, name: 'ABCDEF'[i] }));
const E = 2e-5, eq = (a, b, s = 1) => abs(a - b) < E * Math.max(1, s, abs(a), abs(b));
const d = G.dist, off = (l, p) => { const k = G.li(l); return abs(k.nx * p.x + k.ny * p.y - k.c); };
const O = c => P(c.x, c.y);
/* 독립 판정식: g가 o를 지나거나 접하는가 */
const passC = (g, o) => o.t === 'P' ? eq(d(g, o), g.r, g.r) : o.t === 'C' ? eq(d(g, o), g.r + o.r, g.r) || eq(d(g, o), abs(g.r - o.r), g.r) : eq(off(o, g), g.r, g.r);
const lineHit = (g, o) => o.t === 'P' ? off(g, o) < E : eq(off(g, o), o.r);
const ang = (a, b) => { a = G.li(a); b = G.li(b); return Math.acos(Math.min(1, abs(a.dx * b.dx + a.dy * b.dy))) * 180 / PI; };
const par = (a, b) => ang(a, b) < 1e-3, per = (a, b) => abs(ang(a, b) - 90) < 1e-3;
const on = (p, o) => o.t === 'P' ? d(p, o) < E : o.t === 'C' ? eq(d(p, o), o.r) : off(o, p) < E;
const cenOn = (g, os) => os.some(o => on(O(g), o));
const all = (g, os) => os.every(o => passC(g, o));
/* 중심이 한쪽 위, 나머지에 접함 */
const role = (g, os, types = 'LSC') => os.some((o, i) => types.includes(o.t) && on(O(g), o) && os.every((x, j) => j === i || passC(g, x)));
const eqd = (p, a, b) => eq(d(p, a), d(p, b));
const two = l => [P(l.x, l.y), P(l.x + l.dx, l.y + l.dy)];
const mirrorOK = (g, a, l) => { const p = g.t === 'P' || g.t === 'C' ? [[g, a]] : null; return p ? p.every(([x, y]) => eq(off(l, x), off(l, y)) && per(G.L(x.x, x.y, y.x - x.x, y.y - y.y + y.y - x.y), l) && on(P((x.x + y.x) / 2, (x.y + y.y) / 2), l)) : eq(ang(g, l), ang(a, l)); };
const V = {
  '1-1': (g, [p], v) => on(O(g), p) && eq(g.r, v.r), '1-2': (g, [p]) => off(g, p) < E, '1-3': (g, [l], v) => par(g, l) && eq(off(l, g), v.r),
  '1-4': (g, [s]) => eqd(g, ...G.ends(s)) && on(g, s), '1-5': (g, [s]) => two(g).every(p => eqd(p, ...G.ends(s))), '1-6': (g, [s]) => G.ends(s).every(p => passC(g, p)) && eq(2 * g.r, G.len(s)),
  '1-7': (g, [s]) => { const [a, b] = G.ends(s); return (on(O(g), a) && passC(g, b)) || (on(O(g), b) && passC(g, a)); }, '1-8': (g, [s]) => G.ends(s).every(p => off(g, p) < E),
  '1-9': (g, [s], v) => { const [a] = G.ends(s), k = d(a, g) / G.len(s) * v.n; return on(g, s) && eq(k, Math.round(k)); }, '1-10': (g, [c]) => d(g, c) < E, '1-11': (g, [c], v) => d(g, c) < E && eq(g.r, v.r), '1-12': () => true,
  '점점-1': (g, [a, b]) => G.ends(g).every(p => d(p, a) < E || d(p, b) < E), '점점-2': (g, o) => o.every(p => off(g, p) < E), '점점-3': (g, [a, b]) => eqd(g, a, b) && eq(2 * d(g, a), d(a, b)), '점점-4': (g, [a, b]) => two(g).every(p => eqd(p, a, b)),
  '점점-5': (g, [a, b]) => all(g, [a, b]) && eq(2 * g.r, d(a, b)), '점점-6': (g, [a, b]) => eq(g.r, d(a, b)) && cenOn(g, [a, b]), '점점-7': (g, [a, b]) => [[a, b], [b, a]].some(([x, y]) => d(P((g.x + x.x) / 2, (g.y + x.y) / 2), y) < E),
  '점점-8': (g, [a, b], v) => { const k = d(a, g) / d(a, b) * v.n; return eq(k, Math.round(k)) && eq(d(a, g) + d(g, b), d(a, b)); }, '점점-9': (g, [a, b], v) => { const k = d(a, g) / d(b, g), q = v.m / v.n; return off(G.L(a.x, a.y, b.x - a.x, b.y - a.y), g) < E && (eq(k, q) || eq(k, 1 / q)); },
  '점점-10': (g, o, v) => all(g, o) && eq(g.r, v.r), '점점-11': (g, [a, b]) => eq(d(g, a), d(a, b)) || eq(d(g, b), d(a, b)),
  '점선-1': (g, [p, l]) => off(g, p) < E && per(g, l), '점선-2': (g, [p, l]) => off(g, p) < E && par(g, l), '점선-3': (g, [p, l]) => on(g, l) && eq(d(g, p), off(l, p)), '점선-4': (g, [p, l]) => on(O(g), p) && passC(g, l), '점선-5': (g, [p, l]) => mirrorOK(g, p, l),
  '점선-6': (g, [p, l]) => par(g, l) && eq(off(g, p), off(l, p)), '점선-7': (g, [p, l]) => on(O(g), p) && eq(g.r, G.len(l)), '점선-8': (g, [p, l], v) => off(g, p) < E && eq(ang(g, l), v.a), '점선-9': (g, o, v) => all(g, o) && eq(g.r, v.r), '점선-10': (g, [p, l], v) => on(O(g), l) && passC(g, p) && eq(g.r, v.r), '점선-11': (g, [p, l], v) => on(g, l) && eq(d(g, p), v.r), '점선-12': (g, [p, l], v) => eq(ang(g, l), v.a) && eq(off(g, p), off(l, p)),
  '점원-1': (g, o) => o.every(x => lineHit(g, x)), '점원-2': (g, [p, c]) => on(g, c) && eq(d(g, p) ** 2 + c.r ** 2, d(p, c) ** 2), '점원-3': (g, [p, c]) => off(g, p) < E && off(g, c) < E, '점원-4': (g, [p, c]) => on(g, c) && (eq(d(g, p), abs(d(p, c) - c.r)) || eq(d(g, p), d(p, c) + c.r)), '점원-5': (g, [p, c]) => on(O(g), p) && passC(g, c), '점원-6': (g, [p, c]) => d(g, c) < E && passC(g, p),
  '점원-7': (g, [p, c]) => on(O(g), p) && eq(g.r, c.r), '점원-8': (g, [p, c]) => eq(g.r, c.r) && d(P((g.x + c.x) / 2, (g.y + c.y) / 2), p) < E, '점원-9': (g, [p, c], v) => { if (!on(g, c)) return false; const t = (Math.atan2(g.y - c.y, g.x - c.x) - Math.atan2(p.y - c.y, p.x - c.x)) / 2 / PI * v.n; return eq(t, Math.round(t)); }, '점원-10': (g, [p, c], v) => on(g, c) && eq(d(g, p), v.r), '점원-11': (g, o, v) => all(g, o) && eq(g.r, v.r), '점원-12': (g, [p, c], v) => on(O(g), c) && passC(g, p) && eq(g.r, v.r), '점원-13': (g, [p, c]) => eq(g.r, c.r) && eq(d(g, p), d(c, p)),
  '선선-1': (g, o) => o.every(l => on(g, l)), '선선-2': (g, [a, b]) => two(g).every(p => eq(off(a, p), off(b, p))), '선선-3': (g, [a, b]) => two(g).every(p => eq(off(a, p), off(b, p))) && par(g, a), '선선-4': (g, [a, b]) => eq(ang(g, a), ang(a, b)) || eq(ang(g, b), ang(a, b)), '선선-5': (g, [a, b], v) => { const A = ang(a, b), x = ang(g, a) , y = ang(g, b); return [A, 180 - A].some(t => { const k = x / t * v.n, q = (180 - x) / t * v.n, w = z => eq(z, Math.round(z)); return w(k) || w(q); }) && y >= 0; },
  '선선-6': (g, o, v) => all(g, o) && eq(g.r, v.r), '선선-7': (g, o, v) => role(g, o) && eq(g.r, v.r),
  '선원-1': (g, o) => o.every(x => on(g, x)), '선원-2': (g, [l, c]) => par(g, l) && lineHit(g, c), '선원-3': (g, [l, c]) => per(g, l) && lineHit(g, c), '선원-4': (g, [l, c]) => per(g, l) && off(g, c) < E, '선원-5': (g, [l, c]) => par(g, l) && off(g, c) < E, '선원-6': (g, [l, c]) => d(g, c) < E && passC(g, l), '선원-7': (g, [l, c]) => eq(g.r, c.r) && mirrorOK(g, c, l), '선원-8': (g, [l, c], v) => lineHit(g, c) && eq(ang(g, l), v.a), '선원-9': (g, o, v) => all(g, o) && eq(g.r, v.r), '선원-10': (g, [l, c], v) => on(O(g), l) && passC(g, c) && eq(g.r, v.r), '선원-11': (g, [l, c], v) => on(O(g), c) && passC(g, l) && eq(g.r, v.r),
  '원원-1': (g, o) => o.every(x => on(g, x)), '원원-2': (g, o) => o.every(x => lineHit(g, x)), '원원-3': (g, [a, b]) => two(g).every(p => eq(d(p, a) ** 2 - a.r ** 2, d(p, b) ** 2 - b.r ** 2)), '원원-4': (g, o) => o.every(x => off(g, x) < E), '원원-5': (g, [a, b]) => (off(g, a) < E && lineHit(g, b)) || (off(g, b) < E && lineHit(g, a)), '원원-6': (g, [a, b]) => (d(g, a) < E && passC(g, b)) || (d(g, b) < E && passC(g, a)), '원원-7': (g, o, v) => all(g, o) && eq(g.r, v.r), '원원-8': (g, o, v) => role(g, o) && eq(g.r, v.r),
  '점점점-1': all, '점점점-2': (g, o) => g.s.length === 3 && g.s.flatMap(G.ends).every(p => o.some(q => d(p, q) < E)), '점점점-3': (g, [a, b, c]) => [[a, b], [b, c], [c, a]].every(([p, q]) => passC(g, G.L(p.x, p.y, q.x - p.x, q.y - p.y))),
  '점점점-4': (g, o) => o.some((a, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]], l = q => G.L(a.x, a.y, q.x - a.x, q.y - a.y); return two(g).every(p => eq(off(l(b), p), off(l(c), p))); }), '점점점-5': (g, o) => { const [a, m] = G.ends(g); return o.some((p, i) => d(p, a) < E && eqd(m, o[(i + 1) % 3], o[(i + 2) % 3]) && eq(2 * d(m, o[(i + 1) % 3]), d(o[(i + 1) % 3], o[(i + 2) % 3]))); },
  '점점점-6': (g, o) => o.some((p, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]]; return off(g, p) < E && per(g, G.L(b.x, b.y, c.x - b.x, c.y - b.y)); }), '점점점-7': (g, o) => o.some((p, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]]; return off(g, p) < E && par(g, G.L(b.x, b.y, c.x - b.x, c.y - b.y)); }), '점점점-8': (g, o) => o.some((p, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]], l = G.L(b.x, b.y, c.x - b.x, c.y - b.y); return off(l, g) < E && eq(d(g, p), off(l, p)); }),
  '점점점-9': (g, [a, b, c]) => eq(3 * g.x, a.x + b.x + c.x) && eq(3 * g.y, a.y + b.y + c.y), '점점점-10': (g, o) => o.every((a, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]]; return abs((g.x - a.x) * (b.x - c.x) + (g.y - a.y) * (b.y - c.y)) < E * (1 + d(g, a)) * 10; }), '점점점-11': (g, o) => o.some((a, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]]; return eq(g.x + a.x, b.x + c.x) && eq(g.y + a.y, b.y + c.y); }), '점점점-12': (g, o) => o.some((a, i) => on(O(g), a) && eq(g.r, d(o[(i + 1) % 3], o[(i + 2) % 3]))), '점점점-13': (g, o) => o.some((a, i) => { const [b, c] = [o[(i + 1) % 3], o[(i + 2) % 3]]; return mirrorOK(g, a, G.L(b.x, b.y, c.x - b.x, c.y - b.y)); }),
  '점점선-1': all, '점점선-2': (g, [a, b, l]) => all(g, [a, b]) && on(O(g), l), '점점선-3': (g, [a, b, l]) => par(g, l), '점점원-1': all, '점점원-2': (g, [a, b, c]) => all(g, [a, b]) && on(O(g), c), '점점원-3': (g, [a, b, c]) => eq(g.r, c.r) && eq(d(g, c), d(a, b)),
  '점선선-1': all, '점선선-2': (g, o) => role(g, o, 'LS'), '점선원-1': all, '점선원-2': (g, o) => role(g, o, 'LS'), '점원원-1': all, '선선선-1': all, '선선선-4': (g, o) => { const h = o.map(x => d(g, G.foot(g, G.li(x)))); return h.every(x => eq(x, h[0])); }, '선선선-2': (g, o) => role(g, o, 'LS'), '선선선-3': (g, o) => g.s.every(s => o.some(l => G.ends(s).every(p => on(p, l)))), '선선원-1': all, '선선원-2': (g, o) => role(g, o, 'C'), '선선원-3': (g, o) => role(g, o, 'LS'), '선원원-1': all, '선원원-2': (g, o) => role(g, o, 'LS'), '원원원-1': all,
};
Object.assign(V, {
  '점점점-14': all, '점점점-15': (g, o) => all(g, o) && g.arc && o.every(p => G.within(g, p)) && o.filter(p => G.ends && [0, 1].some(k => d(p, G.at1(g, g.arc[0] + k * g.arc[1])) < E)).length === 2, '1-14': (g, [p], v) => eq(g.x - p.x, v.x) && eq(g.y - p.y, v.y),
  '1-13': (g, [s]) => { const [a, b] = G.ends(s), [u, w] = g.s; return g.s.length === 2 && g.s.every(x => per(x, s) && eq(G.len(x), G.len(s))) && d(G.ends(u)[0], a) < E && d(G.ends(w)[0], b) < E && par(S(G.ends(u)[1], G.ends(w)[1]), s) && eq(d(G.ends(u)[1], G.ends(w)[1]), G.len(s)); },
});
ok(G.ops.length === 112, '규칙 112'); ok(G.ops.filter(o => !o.old).length === 79, '만들기 79항목'); ok(G.ops.every(o => o.old || o.fact), '되는 이유'); ok(G.ops.every(o => V[o.id]), '모든 항목에 판정식');
const vals = o => Object.fromEntries(o.input.map(f => [f.key, f.key === 'n' && f.int ? 2 + Math.floor(rnd() * 5) : f.key === 'a' ? u(5, 85) : u(.4, 4)]));
const counts = {}, made = {};
for (const o of G.ops) {
  const ks = o.kinds === '*' ? ['P', 'L', 'S', 'C'] : o.kinds === 'X' ? ['L', 'S'] : [o.kinds]; counts[o.id] = new Set(); made[o.id] = 0;
  for (let t = 0; t < 500; t++) {
    let k = ks[t % ks.length], os = [...k].map(c => c === 'L' && t % 2 && o.kinds !== 'X' && o.kinds !== '*' ? 'S' : c).map(c => mk[c]());
    if (o.id === '점원-9') os[0] = P(os[1].x + os[1].r * cos(t), os[1].y + os[1].r * sin(t));
    if (o.id === '선선-3') { const l = G.li(os[0]); os[1] = G.L(u(-4, 4), u(-4, 4), l.dx, l.dy); }
    os = name(os); const v = vals(o), c = G.canon(os), r = G.evaluate(o, c, v), gs = r.slots.filter(Boolean);
    made[o.id] += gs.length > 0; counts[o.id].add(gs.length);
    ok(gs.length || (r.bad && r.bad.msg && !/undefined|NaN/.test(r.bad.msg)), o.id + ' 이유 없음');
    for (const g of gs) ok(V[o.id](g, c, v), `${o.id} 판정 실패 ${JSON.stringify(g)}`);
    if (t < 120 && os.length > 1) {
      /* 고른 순서를 섞어도, 만든 순서를 바꿔도 같은 결과 */
      const sh = [...os].reverse(), r1 = G.evaluate(o, G.canon(sh), v), r2 = G.evaluate(o, G.canon(sh.map((x, i) => ({ ...x, id: i + 1 }))), v).slots.filter(Boolean);
      ok(JSON.stringify(r1.slots) === JSON.stringify(r.slots), o.id + ' 고른 순서');
      if (!/n등분|선선-5/.test(o.id + o.name)) ok(r2.length === gs.length && gs.every(g => r2.some(h => G.same(g, h))), `${o.id} 역할 순서 ${gs.length}/${r2.length}`);
    }
  }
}
for (const o of G.ops) ok(made[o.id] > 0, o.id + ' 한 번도 만들지 못함');
console.log(G.ops.map(o => `${o.id}:${[...counts[o.id]].sort((a, b) => a - b).join('/')}`).join('  '));
/* 특수 배치: [항목, 객체들, 기대 개수 또는 이유 종류, 값] */
const l = (x, y, a, b) => G.L(x, y, a, b), p = P, c = (x, y, r) => C(P(x, y), r), s = (a, b, e, f) => S(P(a, b), P(e, f)), H = l(0, 0, 1, 0), W = l(0, 0, 0, 1);
const N = '없음', M = '무수히 많음', I = '이미 있음', Z = '크기 없음', Q = '조건이 안 맞음';
for (const [id, os, want, v] of [
  ['1-3', [H], 2, { r: 1 }], ['1-3', [H], Q, { r: 0 }], ['1-11', [c(0, 0, 2)], I, { r: 2 }], ['1-12', [p(0, 0)], I, { x: 0, y: 0 }], ['1-12', [H], I, { x: 2, y: 0 }], ['1-9', [s(0, 0, 1, 0)], Q, { n: 1 }],
  ['점점-1', [p(1, 1), p(1, 1)], I], ['점점-9', [p(0, 0), p(1, 0)], 1, { m: 2, n: 2 }], ['점점-10', [p(0, 0), p(4, 0)], 1, { r: 2 }], ['점점-10', [p(0, 0), p(5, 0)], N, { r: 2 }], ['점점-11', [p(0, 0), p(5, 0)], I, { a: 360 }],
  ['점선-1', [p(3, 0), H], 1], ['점선-2', [p(3, 0), H], I], ['점선-2', [p(3, 0), s(0, 0, 1, 0)], I], ['점선-3', [p(3, 0), H], I], ['점선-4', [p(3, 0), H], Z], ['점선-5', [p(3, 0), H], I], ['점선-6', [p(3, 0), H], I], ['점선-6', [p(3, 0), s(0, 0, 1, 0)], 1], ['점선-7', [p(3, 1), H], Q], ['점선-7', [p(3, 1), s(0, 0, 1, 0)], 1],
  ['점선-8', [p(3, 1), H], 1, { a: 90 }], ['점선-9', [p(0, 0), H], 2, { r: 1 }], ['점선-9', [p(0, 2), H], 1, { r: 1 }], ['점선-9', [p(0, 3), H], N, { r: 1 }], ['점선-12', [p(0, 0), H], I, { a: 180 }],
  ['점원-1', [p(2, 0), c(0, 0, 1)], 2], ['점원-1', [p(1, 0), c(0, 0, 1)], 1], ['점원-1', [p(.5, 0), c(0, 0, 1)], N], ['점원-2', [p(1, 0), c(0, 0, 1)], I], ['점원-3', [p(0, 0), c(0, 0, 1)], M], ['점원-4', [p(1, 0), c(0, 0, 1)], 1], ['점원-4', [p(0, 0), c(0, 0, 1)], M], ['점원-5', [p(1, 0), c(0, 0, 1)], 1], ['점원-5', [p(0, 0), c(0, 0, 1)], N], ['점원-6', [p(0, 0), c(0, 0, 1)], Z], ['점원-6', [p(1, 0), c(0, 0, 1)], I], ['점원-7', [p(0, 0), c(0, 0, 1)], I], ['점원-8', [p(0, 0), c(0, 0, 1)], I], ['점원-9', [p(1, 0), c(0, 0, 1)], 4, { n: 5 }], ['점원-9', [p(2, 0), c(0, 0, 1)], Q, { n: 5 }], ['점원-13', [p(0, 0), c(0, 0, 1)], I, { a: 30 }], ['점원-10', [p(0, 0), c(0, 0, 1)], M, { r: 1 }], ['점원-12', [p(0, 0), c(0, 0, 1)], M, { r: 1 }], ['점원-11', [p(0, 0), c(0, 0, 1)], M, { r: .5 }],
  ['선선-1', [H, l(0, 1, 1, 0)], N], ['선선-1', [H, W], 1], ['선선-1', [s(1, 1, 2, 2), H], 1], ['선선-2', [H, l(0, 1, 1, 0)], Q], ['선선-3', [H, W], Q], ['선선-4', [H, W], I], ['선선-5', [H, W], 4, { n: 3 }], ['선선-5', [H, l(0, 3, 1, 0)], 2, { n: 3 }], ['선선-6', [H, l(0, 3, 1, 0)], N, { r: 1 }], ['선선-6', [H, l(0, 2, 1, 0)], M, { r: 1 }], ['선선-7', [H, l(0, 2, 1, 0)], M, { r: 2 }], ['선선-7', [H, l(0, 2, 1, 0)], N, { r: 1 }], ['선선-1', [H, s(1, 0, 2, 0)], M],
  ['선원-1', [H, c(0, 1, 1)], 1], ['선원-1', [H, c(0, 2, 1)], N], ['선원-2', [H, c(0, 1, 1)], 1], ['선원-5', [H, c(0, 0, 1)], I], ['선원-6', [H, c(0, 0, 1)], Z], ['선원-6', [H, c(0, 1, 1)], I], ['선원-7', [H, c(0, 0, 1)], I], ['선원-8', [H, c(0, 2, 1)], 2, { a: 90 }], ['선원-8', [H, c(0, 2, 1)], 2, { a: 0 }],
  ['원원-1', [c(0, 0, 1), c(3, 0, 1)], N], ['원원-1', [c(0, 0, 1), c(2, 0, 1)], 1], ['원원-1', [c(0, 0, 1), c(0, 0, 2)], N], ['원원-2', [c(0, 0, 1), c(3, 0, 1)], 4], ['원원-2', [c(0, 0, 1), c(2, 0, 1)], 3], ['원원-2', [c(0, 0, 2), c(2, 0, 1)], 2], ['원원-2', [c(0, 0, 2), c(1, 0, 1)], 1], ['원원-2', [c(0, 0, 2), c(.2, 0, 1)], N], ['원원-3', [c(0, 0, 1), c(2, 0, 1)], Q], ['원원-4', [c(0, 0, 1), c(0, 0, 2)], M], ['원원-5', [c(0, 0, 2), c(.2, 0, 1)], N], ['원원-6', [c(0, 0, 1), c(0, 0, 2)], N], ['원원-7', [c(0, 0, 1), c(0, 0, 3)], M, { r: 1 }],
  ['점점점-1', [p(0, 0), p(1, 0), p(2, 0)], N], ['점점점-2', [p(0, 0), p(1, 0), p(2, 0)], Q], ['점점점-11', [p(0, 0), p(1, 0), p(2, 0)], 2], ['점점점-12', [p(0, 0), p(1, 0), p(2, 0)], 3], ['점점점-10', [p(0, 0), p(1, 0), p(0, 1)], I], ['점점점-8', [p(0, 0), p(1, 0), p(0, 1)], 1],
  ['점점선-1', [p(0, 1), p(3, 2), H], 2], ['점점선-1', [p(0, 1), p(3, 1), H], 1], ['점점선-1', [p(0, 1), p(3, -1), H], N], ['점점선-1', [p(0, 0), p(3, 1), H], 1], ['점점선-1', [p(0, 0), p(3, 0), H], N], ['점점선-2', [p(0, 1), p(0, 3), H], N], ['점점선-2', [p(0, 1), p(0, -1), H], M], ['점점선-3', [p(0, 1), p(1, 1), H], I],
  ['점점원-1', [p(3, 1), p(-1, 4), c(0, 0, 1)], 2], ['점점원-1', [p(.2, .1), p(3, 1), c(0, 0, 1)], N], ['점점원-1', [p(1, 0), p(3, 1), c(0, 0, 1)], 1], ['점점원-1', [p(1, 0), p(0, 1), c(0, 0, 1)], N], ['점점원-2', [p(5, 0), p(7, 0), c(0, 0, 1)], N],
  ['점선선-1', [p(2, 1), H, W], 2], ['점선선-1', [p(0, 0), H, W], N], ['점선선-1', [p(0, 0), H, l(0, 1, 1, 0)], 1], ['점선선-1', [p(0, 3), H, l(0, 1, 1, 0)], N], ['점선선-1', [p(0, .4), H, l(0, 1, 1, 0)], 2], ['점선원-1', [p(0, 3), H, c(0, -3, 1)], N], ['점원원-1', [p(0, 0), c(0, 0, 1), c(0, 0, 3)], N],
  ['선선선-1', [H, W, l(3, 0, -1, 1)], 4], ['선선선-4', [H, W, l(3, 0, -1, 1)], 4], ['선선선-4', [H, l(0, 1, 1, 0), W], 2], ['선선선-4', [H, W, l(0, 0, 1, 1.3)], N], ['선선선-4', [H, l(0, 1, 1, 0), l(0, 3, 1, 0)], N], ['선선선-1', [H, l(0, 1, 1, 0), W], 2], ['선선선-1', [H, W, l(0, 0, 1, 1.3)], N], ['선선선-1', [H, l(0, 1, 1, 0), l(0, 3, 1, 0)], N], ['선선선-2', [H, W, l(3, 0, -1, 2)], 6], ['선선선-2', [H, W, l(3, 0, -1, 1)], 5], ['선선선-2', [H, l(0, 1, 1, 0), W], 5], ['선선선-2', [H, l(-1, 0, 1, Math.sqrt(3)), l(1, 0, -1, Math.sqrt(3))], 3], ['선선선-2', [H, l(0, 1, 1, 0), l(0, 2, 1, 0)], M], ['선선선-2', [H, W, l(0, 0, 1, 1)], M], ['선선선-2', [H, W, l(0, 0, 1, 1.3)], N], ['선선선-2', [H, l(0, 1, 1, 0), l(0, 3, 1, 0)], N], ['선선선-3', [H, l(0, 1, 1, 0), W], N], ['선선선-3', [H, W, l(3, 0, -1, 1)], 1],
  ['선원원-1', [H, c(0, 3, 1), c(0, -3, 1)], N], ['원원원-1', [c(0, 0, 1), c(0, 0, 2), c(0, 0, 3)], N], ['원원원-1', [c(0, 0, 1), c(5, 0, 1), c(0, 6, 1.5)], 8],
]) {
  const o = G.byId[id], r = G.evaluate(o, G.canon(name(os)), v || {}), got = r.bad ? r.bad.kind : r.slots.filter(Boolean).length;
  ok(got === want, `특수 ${id} ${JSON.stringify(v || '')}: ${got} (기대 ${want}) ${r.bad ? r.bad.msg : ''}`);
}
/* 보이는 구간: 같은 직선·원 위에 있고, 뜻있는 점(지나는 점, 접점)을 모두 담는다 */
const kinds = { S: 0, L: 0, arc: 0, C: 0 };
for (const o of G.ops.filter(o => !o.old)) for (let t = 0; t < 80; t++) {
  const ks = o.kinds === '*' ? 'C' : o.kinds === 'X' ? 'S' : o.kinds, os = name([...ks].map(k => mk[k === 'L' && t % 2 ? 'S' : k]())), v = vals(o), r = G.evaluate(o, os, v);
  for (const g of r.slots) {
    if (!g || !'LC'.includes(g.t)) continue;
    const x = G.dress(o, os, g); kinds[x.t === 'C' ? (x.arc ? 'arc' : 'C') : x.t]++;
    ok(G.carrier(g, x), o.id + ' 구간을 줄여도 같은 도형');
    ok(x.t !== 'C' || !x.arc || (x.arc[1] > 0 && x.arc[1] < 2 * PI), o.id + ' 호의 각');
    if (g.r < 50 || g.t === 'L') for (const q of os) {
      if (q.t === 'P' && on(q, g)) ok(G.within(x, q), o.id + ' 지나는 점이 구간 안');
      if (g.t === 'C' && q.t !== 'P' && q.t !== 'C' && eq(off(q, g), g.r)) ok(G.within(x, G.foot(g, q)), o.id + ' 접점이 호 안');
    }
  }
}
ok(Object.values(kinds).every(n => n > 50), '선분·선·호·원이 모두 나옴 ' + JSON.stringify(kinds));
/* 새 선분의 길이는 고른 선과 같다 */
{
  const SAME = ['1-3', '점선-2', '점선-8', '선원-2', '선원-5', '선원-8', '선선-2', '선선-5'];
  for (const id of SAME) for (let t = 0; t < 150; t++) {
    const o = G.byId[id], os = name([...(o.kinds === 'X' ? 'S' : o.kinds.replace(/L/g, 'S'))].map(k => mk[k]())), r = G.evaluate(o, os, vals(o)), want = Math.max(...os.filter(x => x.t === 'S').map(G.len));
    for (const g of r.slots.filter(Boolean)) { const x = G.dress(o, os, g); ok(x.r && eq(x.r[1] - x.r[0], want), `${id} 길이 ${x.r && x.r[1] - x.r[0]} / ${want}`); if (id === '1-3') ok(G.ends(os[0]).every(e => G.ends(G.segOf(x)).some(q => eq(d(e, q), off(os[0], g)))), '평행선은 그대로 옮긴 자리'); }
    const inf = os.map(x => x.t === 'S' ? G.asSeen({ ...x, full: true }) : x), q = G.evaluate(o, inf, vals(o)); for (const g of q.slots.filter(Boolean)) ok(!G.dress(o, inf, g).r, id + ' 무한 직선이면 무한 직선');
  }
  const a = { ...s(-1, 0, 5, 0), id: 1, name: 'a' }, run = (id, os, v) => { const o = G.byId[id]; return G.evaluate(o, os, v).slots.filter(Boolean).map(g => G.segOf(G.dress(o, os, g))); }, at = (g, pts, m) => ok(pts.every(p => G.ends(g).some(q => d(p, q) < 1e-6)), m + JSON.stringify(g));
  at(run('점선-1', [p(0, 0), a])[0], [p(0, -1), p(0, 5)], '선 위의 점에서 세운 수선은 90° 돌린 자리'); at(run('점선-1', [p(1, 3), a])[0], [p(1, 3), p(1, 0)], '선 밖의 점에서는 수선의 발까지'); at(run('점선-2', [p(9, 2), a])[0], [p(3, 2), p(9, 2)], '점이 밖이면 끝이 닿게 민다');
  at(run('선선-3', [a, { ...s(3, 4, 1, 4), id: 2, name: 'b' }])[0], [p(0, 2), p(4, 2)], '평행한 두 선은 끝을 이은 선의 가운데');
  const y = G.byId['1-5'], b5 = G.dress(y, [a], G.evaluate(y, [a], {}).slots[0]); ok(eq(b5.r[1] - b5.r[0], 6) && !G.look(y, [a], G.evaluate(y, [a], {}).slots[0]).r, '수직이등분선은 처음에 무한 직선, 줄이면 같은 길이');
  /* 양 끝이 보이면 어떤 선이든 선분 */
  const par5 = { ...G.dress(G.byId['1-3'], [a], G.evaluate(G.byId['1-3'], [a], { r: 2 }).slots[0]), id: 9, name: 'p' }, can = g => G.opsFor([g]).filter(o => !G.evaluate(o, [g], { n: 3, r: 1 }).bad).map(o => o.id).join();
  ok(can(par5) === can(a) && /1-4,1-5,1-6,1-7/.test(can(a)) && G.kindOf(par5) === '선분', '평행선에서도 선분용 항목 ' + can(par5)); ok(can(H) === '1-3', '끝이 없으면 평행선만'); ok(/1-4/.test(can(G.asSeen({ ...a, full: true }))), '늘린 선분은 원래 구간');
  for (const g of [{ ...H, name: 'h' }, { ...H, name: 'h', r: [0, Infinity] }]) ok(/끝이 없어요/.test(G.evaluate(G.byId['1-4'], [g], {}).bad.msg), '끝이 없는 이유');
  ok(G.evaluate(G.byId['점선-7'], name([p(0, 5), par5]), {}).slots[0].r === 6, '보이는 길이를 반지름으로');
}
/* 다듬기·끊기·합치기 */
{
  const D = [{ d: 0 }, { d: 1 }], h = { ...s(-3, 0, 3, 0), id: 1 }, w = { ...s(1, -2, 1, 2), id: 2 }, far = { ...s(5, -1, 5, 1), id: 3 }, get = i => ({ 1: h, 2: w, 3: far, 4: k0, 5: k1 })[i], k0 = { ...c(0, 0, 2), id: 4 }, k1 = { ...c(2, 0, 1.5), id: 5 };
  const T = (o, by, at, cur = D) => { const e = G.trim(o, o, cur, at, G.cuts(o, by.id, by)); return e && G.ranged(o, e, get); }, Eq = (g, a, m) => ok(g && a.every((v, i) => abs([g.x1, g.y1, g.x2, g.y2][i] - v) < 1e-6), m + JSON.stringify(g));
  Eq(T(h, w, p(-2, 0)), [-3, 0, 1, 0], '왼쪽을 누르면 왼쪽이 남음'); Eq(T(h, w, p(2, 0)), [1, 0, 3, 0], '오른쪽'); Eq(T(h, far, p(0, 0)), [-3, 0, 5, 0], '모자라면 늘림');
  const inf = G.widen(l(0, 0, 1, 0)), e = G.trim(inf, inf, [null, null], p(-2, 0), G.cuts(inf, 2, w)), ray = G.ranged(inf, e, get); ok(ray.t === 'L' && ray.r[0] === -Infinity && abs(ray.r[1] - 1) < 1e-9 && G.kindOf(ray) === '반직선', '무한 직선을 자르면 반직선');
  const a = T(k0, k1, p(-2, 0)); ok(a && a.arc && G.within(a, p(-2, 0)) && !G.within(a, p(2, 0)), '원을 다듬으면 누른 쪽 호');
  const ps = G.pieces(k0, k0, [null, null], G.cuts(k0, 5, k1, true)).map(q => G.ranged(k0, q, get)); ok(ps.length === 2 && abs(ps[0].arc[1] + ps[1].arc[1] - 2 * PI) < 1e-9, '원 끊기'); ok(G.join(k0, ps[0], ps[1]) === 'full', '두 호를 합치면 원');
  const q = G.pieces(h, h, D, G.cuts(h, 2, w, true)).map(q => G.ranged(h, q, get)); ok(q.length === 2, '선분 끊기'); Eq(G.ranged(h, G.join(h, q[0], q[1]), get), [-3, 0, 3, 0], '선분 합치기'); ok(G.pieces(h, h, D, G.cuts(h, 3, far, true)) === null, '닿지 않으면 못 끊음');
  const ar = { ...k0, arc: [.2, 1] };
  for (const [v, rf] of [[{ k: 't', x: 1, y: 2 }, []], [{ k: 'r', a: 50 }, [p(1, 1)]], [{ k: 'm' }, [l(1, 0, 1, 2)]], [{ k: 'h' }, [p(1, 1)]]]) { const g = G.xform(ar, rf, v), z = G.xform(G.at1(ar, .7), rf, v), y = G.xform(G.at1(ar, 1.4), rf, v); ok(abs(g.arc[1] - 1) < 1e-9 && G.within(g, z) && !G.within(g, y), v.k + ' 호도 함께 옮김'); }
}
/* 키보드로 친 숫자 */
{
  const x = [{ ...s(-3, 0, 3, 0), id: 1, name: 'a' }, { ...s(0, -2, 1, 2), id: 2, name: 'b' }], par = [x[0], { ...s(-3, 2, 3, 2), id: 3, name: 'c' }], ids = (o, t) => G.typed(o, t).list.map(w => w.op ? w.op.id : 'xy').join(), R = '선선-6,선선-7', all = '선선-5,' + R;
  for (const [t, want] of [['2', all], ['2.', R], ['2.0', R], ['2.5', R], ['.5', R], ['1', R], ['/3', '선선-5'], ['/2.5', ''], ['r3', R], ['ㄱ3', R], ['R3', R], ['r3.', R], ['3,5', 'xy'], ['-3.5, 2', 'xy'], ['3,', ''], ['-', ''], ['', ''], ['abc', ''], ['1.2.3', ''], ['-2', ''], ['0', ''], ['/', '']]) ok(ids(x, t) === want, `두 선에서 '${t}' → ${ids(x, t)}`);
  for (const t of ['2.5', '/1', '-2', '0', '3,', 'abc', '/99', '2.']) { const q = G.typed(x, t); ok(q.msg || q.no.length, `'${t}' 이유 있음`); }
  ok(G.typed(x, '3').list[0].name === '두 선 사이를 3등분하는 선' && G.typed(x, '3').list[0].slots.filter(Boolean).length === 4, '3등분선 4개');
  ok(ids(par, '3') === '선선-5' && ids(par, '1') === '' && G.typed(par, '1.').no.some(n => n.kind === '무수히 많음') && ids(par, '2') === '선선-5' && G.typed(par, '3').list[0].slots.filter(Boolean).length === 2, '평행한 두 선: 등분은 간격, 접하는 원은 간격의 절반이면 무수히 많음');
  ok(ids([], '3') === '' && G.typed([], '3').msg && ids([], '3,5') === 'xy', '고른 것이 없으면 좌표만'); ok(ids(x, '2') === ids(G.canon([x[1], x[0]]), '2'), '순서 무관');
  const names = (o, q, all) => G.typed(o, q, all).list.map(w => w.name.split(' · ').at(-1) + w.slots.length).join(), one = [x[0]], R5 = G.typed(one, 'd2*5').list;
  ok(names(one, 'd2*5') === '위쪽5,아래쪽5,양쪽10' && names(one, '2*5') === '위쪽5,아래쪽5,양쪽10' && names(one, 'ㅇ2x5') === names(one, 'D2*5'), 'd2*5 평행선 ' + names(one, 'd2*5'));
  ok(R5[0].slots.every((g, i) => abs(G.foot(p(0, 0), g).y - 2 * (i + 1)) < 1e-9) && R5[1].slots.every((g, i) => abs(G.foot(p(0, 0), g).y + 2 * (i + 1)) < 1e-9), '간격이 고름');
  const vert = G.typed([{ ...l(0, 0, 0, 1), id: 1, name: 'a' }], '2.5*4').list; ok(vert.map(w => w.name.split(' · ')[1]).join() === '오른쪽,왼쪽,양쪽' && vert[0].slots.every((g, i) => abs(G.foot(p(0, 0), g).x - 2.5 * (i + 1)) < 1e-9), '세로선은 좌우');
  const A = { ...p(1, 0), id: 7, name: 'A' }, O = { ...p(1, -4), id: 8, name: 'O' }, F = { ...p(9, 9), id: 9, name: 'F' }, deg = g => +(((Math.atan2(G.li(g).dy, G.li(g).dx) * 180 / PI) % 180 + 180) % 180).toFixed(6);
  const off1 = G.typed([O, x[0]], 'd2*3').list; ok(off1.length === 1 && off1[0].slots.every((g, i) => abs(G.foot(p(0, 0), g).y + 2 * (i + 1)) < 1e-9), '선 밖의 점: 점이 있는 쪽 평행선'); const off2 = G.typed([O, x[0]], '5*3').list; ok(off2[0].op.id === '1-3' && off2[1].op.id === '점선-8' && off2[1].slots.every(g => G.within(G.widen(g), O)), '선 밖의 점: 평행선이 먼저, 각도선이 다음');
  const on1 = G.typed([A, x[0]], '5*3').list; ok(on1[0].op.id === '점선-8' && on1.at(-1).op.id === '점선-11', '선 위의 점: 각도선이 먼저'); ok(names([A, x[0]], 'd2*3') === '오른쪽3,왼쪽3,양쪽6' && G.typed([A, x[0]], 'd2*3').list[0].slots.every((g, i) => abs(g.x - 1 - 2 * (i + 1)) < 1e-9 && abs(g.y) < 1e-9), '선을 따라 떨어진 점');
  const a3 = G.typed([A, x[0]], '<30*3').list; ok(a3.length === 3 && a3[0].slots.map(deg).join() === '30,60,90' && a3[1].slots.map(deg).join() === '150,120,90' && a3[2].slots.length === 5, '<30*3: 반시계, 시계, 양쪽 ' + a3.map(w => w.slots.map(deg)));
  const a5 = G.typed([A, x[0]], '<30*5').list; ok(a5.length === 1 && a5[0].slots.length === 5, '<30*5는 어느 쪽이나 같은 5개'); const a9 = G.typed([A, x[0]], '<30*9').list; ok(a9[0].slots.length === 5 && a9[0].note, '180°를 돌면 겹치는 것을 뺌'); ok(G.typed([A, x[0]], '<-30*2').list[0].name.endsWith('· 시계') && G.typed([A, x[0]], '<180*3').no.length === 1, '음수는 시계 방향, 180°는 이유');
  ok(G.typed([A], '<30*2', x).list.every(w => w.objs[1].id === 1) && G.typed([{ ...G.meet(x[0], x[1])[0], id: 7, name: 'A' }], '<30*2', x).list.filter(w => !w.both).length === 4, '점만 고르면 놓인 선이 기준, 교점이면 둘 다'); ok(G.typed([F], '<30*2', x).list[0].op.id === '1-2' && G.typed([F], '30*2', x).list.length === 3 && G.typed([F], 'd3*2', x).no.length === 1, '선 위에 없는 점은 x축 기준');
  ok(G.typed([A], '30', x).list.map(w => w.op.id).slice(0, 2).join() !== '' && G.typed([A], '30', x).list[0].name.includes('기준 선분 a') && G.typed([A], '30', x).list.some(w => w.name.includes('x축')), '점 하나에 30: 선 기준 먼저, x축도');
  for (const q of ['d2*2.5', 'd2*3.', 'd0*3', 'd-1*3', 'd2*0', 'd2*61', 'd2*', 'd', '<', '<30', '<30*3', 'r3*2', '/3*2', 'd5,3', '<30,3']) { const r = G.typed(one, q); ok(!r.list.length && (r.msg || r.no.length), `선 하나에 '${q}' 이유`); }
  ok(G.typed(x, '2*5').msg && G.typed([], '2*5').msg && ids(one, 'd5') === '1-3' && ids(one, 'r5') === '' && ids([O, x[0]], 'd5') === '1-3,점선-11', '선 하나나 점 하나일 때만, r은 반지름 d는 거리 ' + ids([O, x[0]], 'd5'));
  /* 상대좌표: 점 하나를 고르면 고른 점이 반드시 조건에 들어간다 */
  const r1 = G.typed([A], '3,2'), r5 = G.typed([A], '3,2*5'); ok(r1.list.length === 1 && r1.list[0].op.id === '1-14' && r1.list[0].slots[0].x === 4 && r1.list[0].slots[0].y === 2, '상대좌표만'); ok(r5.list.length === 1 && r5.list[0].slots.map(g => [g.x, g.y].join()).join(' ') === '4,2 7,4 10,6 13,8 16,10', '이어진 점 5개');
  ok(ids([O, A], '3,2') === 'xy' && ids(one, '3,2') === 'xy', '다른 것을 골랐으면 원점 기준'); for (const [os, q] of [[[A], '0,0'], [[A], '3,2*2.5'], [[A], '3,2*0'], [[A], '3,2,5'], [one, '3,2*5'], [[], '3,2*5'], [[A, O, F], '3,2'], [[A], '3,2*']]) { const r = G.typed(os, q); ok(!r.list.length && (r.msg || r.no.length), `상대좌표 '${q}' 이유`); }
  /* 다시 계산할 때와 같은 자리인지: 만든 값으로 evaluate 해도 같은 도형 */
  for (const [o, q] of [[one, '2*5'], [[O, x[0]], '35*7'], [[A, x[0]], '35*7'], [[F], '35*7']]) for (const w of G.typed(o, q, x).list) w.each.forEach((e, i) => { const r = G.evaluate(w.op, w.objs, e.v); ok(!r.bad && r.raw[e.slot] && G.same(r.raw[e.slot], w.slots[i]), `${q} 다시 계산 ${w.name}`); });
  const pl = [{ ...p(1, 2), id: 1, name: 'A' }, { ...l(0, 0, 1, 0), id: 2, name: 'a' }]; ok(ids(pl, '2.5').includes('점선-8') && !ids(pl, 'r2.5').includes('점선-8'), '각도는 소수도 되고 r에서는 빠짐');
}
/* 세 점을 지나는 호 셋, 후속 작도 */
{
  const o15 = G.byId['점점점-15'], pp = (a, i) => ({ ...p(...a), id: i + 1, name: 'ABC'[i] });
  for (let t = 0; t < 400; t++) {
    const os = name([mk.P(), mk.P(), mk.P()]), r = G.evaluate(o15, os, {}); if (r.bad) continue;
    r.slots.forEach((g, i) => { const e = [0, 1].map(k => G.at1(g, g.arc[0] + k * g.arc[1])); ok(e.every(q => d(q, os[i]) > 1e-6) && g.lab === '가운데 ' + os[i].name, '가운데 점은 끝이 아님'); });
    ok(Math.abs(r.slots.reduce((a, g) => a + g.arc[1], 0) - 4 * PI) < 1e-6, '호 셋은 원을 두 번 덮음');
    const a = u(0, 2 * PI), c0 = r.slots[0], q = G.at1(c0, a), k = os.map(x => { const w = G.norm(G.par1(c0, x) - a); return Math.min(w, 2 * PI - w); }), i = k.indexOf(Math.min(...k)); ok(G.within(r.slots[i], q), '가까운 점이 가운데인 호 위에 커서');
  }
  const R = os => { const r = G.routes(G.canon(name(os))); return r ? r.list.map(x => x[0]).join('|') : ''; }, T3 = [p(0, 0), p(4, 0), p(0, 3)], tr = [s(0, 0, 4, 0), s(4, 0, 0, 3), s(0, 3, 0, 0)];
  ok(G.routes(name(T3)).list.length === 10 && R(T3).includes('평행사변형') && !R([p(0, 0), p(1, 0), p(2, 0)]), '세 점의 후속 작도'); ok(!R(tr).includes('삼각형') && R(tr).includes('중심이 한 선 위'), '이미 닿은 세 선은 삼각형 뺌'); ok(R([s(1, 0, 2, 0), s(3, 1, 1, 2), s(0, 1, 0, 2)]).includes('삼각형'), '떨어진 세 선은 삼각형 길');
  ok(!R([H, W, l(0, 0, 1, 1)]).includes('삼각형') && G.routes(name([H, l(0, 2, 1, 0), W])).list[0][1].includes('한가운데 평행선'), '한 점에서 만나거나 평행하면 삼각형 없음'); ok(R([p(0, 1), p(3, 2), H]) && !R([p(0, 1), p(0, 3), H]) && R([p(3, 1), p(-1, 4), c(0, 0, 9)]) && R([H, W, c(0, 0, 2)]) && G.routes(name([p(0, 2), H, W])).list[0][1].includes("지름") && !R([p(0, 0), H, W]) && G.routes(name([H, W])) === null, '되는 배치에서만');
  ok(G.opsFor(name(T3)).map(o => o.id).join() === '점점점-1,점점점-15,점점점-2', '세 점은 셋만'); ok(G.opsFor(name(tr)).map(o => o.id).join() === '선선선-1,선선선-4', '세 선은 접하는 원과 중심'); ok(G.ops.filter(o => o.quiet).length === 2, '목록에만 두는 것 2');
}
/* 내심과 방심: 접하는 원의 중심과 같고, 삼각형이 뒤집혀도 이름이 바뀌지 않는다 */
{
  const C3 = G.byId['선선선-4'], T1 = G.byId['선선선-1'], nam = os => G.canon(os.map((o, i) => ({ ...o, id: i + 1, name: 'abc'[i] })));
  for (let t = 0; t < 400; t++) {
    const q = [0, 1, 2].map(() => p(u(-5, 5), u(-5, 5))), os = nam([[0, 1], [1, 2], [2, 0]].map(([i, j]) => s(q[i].x, q[i].y, q[j].x, q[j].y))), a = G.evaluate(C3, os).slots, b = G.evaluate(T1, os).slots.filter(Boolean);
    if (b.length < 4) continue;
    ok(a.length === 4 && a.every(x => b.some(y => d(x, y) < 1e-4)), '중심 넷'); ok(a[0].lab === '내심' && d(a[0], b.reduce((m, y) => y.r < m.r ? y : m)) < 1e-4 && a.slice(1).every(x => x.lab === '방심'), '내심은 가장 작은 원');
  }
  for (const id of Object.values(G.NEXT).flat().map(x => x[0])) for (let t = 0; t < 40; t++) {
    const k = G.byId[id].kinds, os = G.canon([...k].map((c, i) => ({ ...(c === 'P' ? p(u(-5, 5), u(-5, 5)) : c === 'L' ? s(u(-5, 5), u(-5, 5), u(-5, 5), u(-5, 5)) : G.C(p(u(-5, 5), u(-5, 5)), u(1, 4))), id: i + 1, name: 'n' + i })));
    const z = G.sketch(id, os), n = { '점점점-4': 3, '점점점-3': 1, '점점점-11': 5 }[id] || (/^중심이/.test(G.byId[id].name) ? 2 : 0); ok(!z.gs.length || !n || z.gs.length === n, `${id} 그림 ${z.gs.length}`); ok(!JSON.stringify(z).includes('null'), id + ' 그림 값');
  }
}
/* 해석 */
{
  const A = require('./ana.js'), get = (os, gi = 0) => Object.fromEntries((A.analyze(G.canon(name(os))).groups[gi] || { rows: [] }).rows.map(r => [r.k, r.v])), eqs = (os, want) => { const g = get(os); for (const k in want) ok(g[k] === want[k], `해석 ${k}: ${g[k]} (기대 ${want[k]})`); };
  eqs([s(0, 0, 3, 4)], { 길이: '5', 'Δx, Δy': '3, 4', 기울기: '1.333', 방정식: 'y = 1.333x', 중점: '(1.5, 2)' }); eqs([s(2, -1, 2, 5)], { 기울기: '없음 (세로선)', 방정식: 'x = 2' }); eqs([l(0, 2, 1, -1)], { 방정식: 'y = −x + 2', x절편: '2', y절편: '2' }); eqs([H], { 방정식: 'y = 0', x절편: '없음 (x축과 평행)' });
  eqs([c(1, -2, 2)], { 넓이: '12.566', 방정식: '(x − 1)² + (y + 2)² = 4' }); eqs([{ ...c(0, 0, 2), arc: [0, PI] }], { 중심각: '180°', '호의 길이': '6.283', '현의 길이': '4' }); eqs([{ ...H, r: [1, Infinity] }], { 시작점: '(1, 0)', 방향: '0°' }); eqs([{ ...H, r: [-Infinity, 1] }], { 방향: '180°' });
  eqs([p(0, 0), p(3, 4)], { 거리: '5' }); eqs([p(6, 2), s(0, 0, 4, 0)], { '위치 관계': '선 밖에 있음', '수직 거리': '2', '선분까지 최단 거리': '2.828', '수선의 발': '(6, 0) · 연장선 위' }); eqs([p(2, 0), s(0, 0, 4, 0)], { '위치 관계': '선 위에 있음' }); eqs([p(9, 0), s(0, 0, 4, 0)], { '위치 관계': '선의 연장선 위에 있음' });
  eqs([p(5, 0), c(0, 0, 3)], { '위치 관계': '원 밖에 있음', '접선의 길이': '4', '가장 가까운 점': '(3, 0)' }); eqs([p(3, 0), c(0, 0, 3)], { '위치 관계': '원 위에 있음' }); eqs([p(0, 0), c(0, 0, 3)], { '위치 관계': '원의 중심에 있음' });
  eqs([H, W], { '위치 관계': '수직으로 만남', 사잇각: '90°', 교점: '(0, 0)' }); eqs([H, l(0, 0, cos(89.9 * PI / 180), sin(89.9 * PI / 180))], { '위치 관계': '한 점에서 만남', 사잇각: '89.9° (다른 쪽 90.1°)' }); eqs([H, l(0, 3, 1, 0)], { '위치 관계': '평행', '두 선 사이 거리': '3' });
  eqs([H, c(0, 1, 1)], { '위치 관계': '접함', 접점: '(0, 0)' }); eqs([H, c(0, 3, 5)], { '위치 관계': '두 점에서 만남', '현의 길이': '8' }); eqs([H, c(0, 3, 1)], { '위치 관계': '만나지 않음' });
  for (const [x, r, w] of [[5, 1, '분리'], [3, 1, '외접'], [2, 1, '두 점'], [1, 1, '내접'], [.5, 1, '한 원이'], [0, 1, '동심원']]) ok(get([c(0, 0, 2), c(x, 0, r)])['위치 관계'].startsWith(w), '두 원 ' + w);
  eqs([p(0, 0), p(4, 0), p(0, 3)], { 둘레: '12', 넓이: '6', 외심: '(2, 1.5)', 내심: '(1, 1)', 수심: '(0, 0)', '각 A': '90°' }); eqs([H, W, l(4, 0, -4, 3)], { 넓이: '6', '외접원의 반지름': '2.5' }); for (const os of [[p(0, 0), p(1, 0), p(2, 0)], [H, W, l(0, 0, 1, 1)], [H, l(0, 1, 1, 0), W]]) ok(A.analyze(name(os)).groups[0].note.includes('삼각형이 되지 않아요') && A.analyze(name(os)).groups.length === 4, '삼각형이 안 되는 이유');
  /* 모든 조합: 이상한 글자가 없고, 3개면 셋 모두가 쓰인다 */
  for (const k of ['P', 'L', 'S', 'C', 'PP', 'PL', 'PS', 'PC', 'LL', 'SL', 'SS', 'LC', 'SC', 'CC', 'PPP', 'PPS', 'PPC', 'PSS', 'PLC', 'PCC', 'SSS', 'LLC', 'SCC', 'CCC']) for (let t = 0; t < 40; t++) { const os = name([...k].map((x, i) => { const g = mk[x](); return x === 'C' && (t + i) % 2 ? { ...g, arc: [u(0, 6), u(.2, 6)] } : g; })), r = A.analyze(os), x = A.text(r) + JSON.stringify(r.marks); ok(!/NaN|undefined|Infinity|null/.test(x) && r.groups.length >= (k.length === 3 && !/^(PPP|SSS)$/.test(k) ? 3 : 1), `해석 ${k} ${x.slice(0, 200)}`); }
}
/* 대칭으로 작도하는 길: 그대로 따라 하면 그 선 위가 중심인 후보와 같다 */
{
  const N = (g, id, name) => ({ ...g, id, name }), ev = (id, os) => G.evaluate(G.byId[id], G.canon(os), {}).slots.filter(Boolean), same = (A, B) => A.length === B.length && A.every(x => B.some(y => hypot(x.x - y.x, x.y - y.y) + Math.abs(x.r - y.r) < 1e-4)), ln = (q, t) => G.L(q.x, q.y, cos(t), sin(t));
  const on = (A, a, b) => A.filter(c => hypot(c.x - G.foot(c, a).x, c.y - G.foot(c, a).y) < 1e-6 && (b.t === 'C' || Math.abs(G.dist(c, G.foot(c, b)) - c.r) < 1e-6));
  for (let t = 0; t < 300; t++) {
    const a = N(ln(G.P(u(-4, 4), u(-4, 4)), t * .1), 2, 'a'), b = N(ln(G.P(u(-4, 4), u(-4, 4)), t * .1 + .5 + (t % 5) * .4), 3, 'b'), c = N(G.C(G.P(u(-4, 4), u(-4, 4)), u(.5, 2)), 3, '원1'), P = N(t % 3 ? G.P(u(-4, 4), u(-4, 4)) : G.at1(a, u(-4, 4)), 1, 'A'), on0 = !(t % 3), m = (g, id) => N(G.xform(g, [a], { k: 'm' }), id, 'z');
    for (const [id, q, way] of [['점선선-2', b, on0 ? ['점선선-1', [P, b, m(b, 4)]] : ['점점선-1', [P, m(P, 4), b]]], ['점선원-2', c, on0 ? ['점선원-1', [P, N(ln(P, t * .1 + PI / 2), 4, 'z'), c]] : ['점점원-1', [P, m(P, 4), c]]]]) {
      const A = on(ev(id, [P, a, q]), a, q), w = G.ways(id, [P, a, q]); ok(same(A, ev(...way)), `${id} 길을 따라 하면 같은 원 ${t}`); ok(!A.length === !w.some(x => x[3] === a), '그 길을 알려 줌'); const r = G.routes([P, a, q]); ok(w.length ? r.list.length === w.length : r === null, '후속 작도에 나옴'); for (const x of w) ok(G.sketch(x[2], [P, a, q], x[3]).gs.length === 2, '그림에 원과 중심');
    }
  }
  const a = N(G.L(0, 0, 1, 0), 2, 'a'), v = N(G.L(3, 0, 0, 1), 3, 'b'), r = G.ways('점선선-2', [N(G.P(-1, 0), 1, 'A'), a, v]); ok(r.length === 1 && r[0][1].includes('지름') && !r[0][1].includes('대칭'), '수직이면 지름');
}
/* 접하는 원의 보조 설명: 적힌 길을 그대로 따라 하면 후보의 원이 모두 나온다 */
{
  const ln = (q, t) => G.L(q.x, q.y, cos(t), sin(t)), th = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), thru = (a, b) => ln(a, th(a, b)), N = (g, id, name) => ({ ...g, id, name }), X = (a, b) => G.LL(a, b)[0], up = (p, l) => { const q = G.li(l); return ln(p, Math.atan2(q.dy, q.dx) + PI / 2); }, near = (a, b, e = 1e-5) => G.dist(a, b) < e * (1 + Math.abs(a.x) + Math.abs(a.y));
  const same = (A, B) => A.length === B.length && A.every(x => B.some(y => near(x, y, 1e-4))), P0 = () => G.P(u(-4, 4), u(-4, 4)), seen = {};
  /* 그림에 놓인 점이 적힌 말대로인지 확인하고, 나온 중심을 돌려준다 */
  const par2 = (a, b, c, d) => G.dist(a, b) < 1e-4 || G.dist(c, d) < 1e-4 || Math.abs(Math.sin(th(a, b) - th(c, d))) < 1e-4, follow = (w, l, p) => {
    const f = w.frames, z = {}; for (const x of f) for (const [n, q] of x.pts) { ok(!z[n] || near(z[n], q), `${n}은 단계마다 같은 자리`); z[n] = q; }
    for (const x of f) { ok(x.title && x.text.length < 130 && x.now.length + x.res.length > 0, '단계마다 새로 그리는 것: ' + x.text.length); for (const c of x.res) ok(Math.abs(G.dist(c, p) - c.r) < 1e-4 * (1 + c.r), '나온 원이 점을 지남'); }
    if (z.M) {
      const small = f[0].now.find(g => g.t === 'C'), m = f[0].old[0], T0 = G.foot(z.M, l); ok(Math.abs(G.dist(z.M, T0) - small.r) < 1e-6 * (1 + small.r) && near(G.foot(z.M, m), z.M), '작은 원은 선에 접하고 M은 중심선 위');
      const O = X(m, l), cs = f.flatMap(x => x.res); cs.forEach((c, i) => { const Q = z[i ? 'Q′' : 'Q'], C = G.P(c.x, c.y); ok(Math.abs(G.dist(Q, z.M) - small.r) < 1e-4 * (1 + small.r) && par2(O, Q, O, p) && near(G.foot(C, m), C, 1e-4), 'Q와 중심의 자리'); ok(z.N ? par2(Q, z.N, p, z[i ? 'T′' : 'T'] || G.foot(C, l)) && near(z.N, T0) : par2(z.M, Q, p, C), '평행'); });
    }
    return f.at(-1).title === '원 그리기' ? f.at(-1).res : f.flatMap(x => x.res);
  };
  for (let i = 0; i < 400; i++) {
    const O = P0(), t = u(0, 6.28), h = u(.15, 1.4), a = N(ln(O, t - h), 2, 'a'), b = N(ln(O, t + h), 3, 'b'), d = u(1, 5), l = N(a, 3, 'a'), at = (x, y) => { const p = G.at1(l, x), n = G.li(l); return G.P(p.x + y * n.dy, p.y - y * n.dx); }, par = N(ln(at(0, u(1, 3)), t - h), 3, 'b'), y = u(.5, 3), x = u(-3, 3);
    const D = { '점선선-1': { 일반: [G.at1(ln(O, t + h * u(.1, .9) * (i % 2 ? 1 : -1)), d), a, b], 이등분선: [G.at1(ln(O, t), d), a, b], 선위: [G.at1(a, d), a, b], 평행: [G.at1(ln(G.P((at(0, 0).x + par.x) / 2, (at(0, 0).y + par.y) / 2), t - h), u(-3, 3)), a, par], 평행선위: [G.at1(a, d), a, par] },
      '점점선-1': { 일반: [at(x, y), at(x + u(.5, 3), y + u(.3, 2)), l], 나란히: [at(x, y), at(x + u(.5, 3), y), l], 수직: [at(x, y), at(x, y + u(.3, 2)), l], 선위: i % 2 ? [at(x, 0), at(x + 1, y), l] : [at(x + 1, y), at(x, 0), l] } };
    for (const [id, cs] of Object.entries(D)) for (const [k, raw] of Object.entries(cs)) {
      const os = raw.map((g, j) => g.t === 'P' ? N(g, 10 + j, 'PR'[j]) : g), r = G.evaluate(G.byId[id], G.canon(os), {}).slots.filter(Boolean), w = G.howto(id, os, ['P', 'R', 'a', 'b']); if (r.some(c => c.r > 1e4)) continue;
      ok(!!w, `${id} ${k} 길이 있음`); if (!w) continue; seen[id + k] = w; ok(!/undefined|NaN|null/.test(w.frames.map(f => f.title + f.text + f.pts.map(x => x[0] + x[1].x + x[1].y)).join() + w.why + (w.far || '')), '글과 그림'); const got = follow(w, a, os[0]); ok(same(r, got), `${id} ${k} 그림의 원이 후보와 같음 ${r.length}/${got.length}`);
    }
  }
  ok(!/방멱/.test(JSON.stringify(seen)), '방멱 없음'); ok(G.howto('점선선-1', [N(G.P(0, 0), 1, 'A'), N(G.L(0, 0, 1, 0), 2, 'a'), N(G.L(0, 0, 0, 1), 3, 'b')]) === null, '안 되는 배치에는 없음');
  const z = G.howto('점선선-1', [N(G.P(3, 1), 1, 'C'), N(G.L(0, 0, 1, 0), 2, 'a'), N(G.L(0, 0, 1, 2), 3, 'b')], ['C', 'M', 'a', 'b']); { const n = [...new Set(z.frames.flatMap(f => f.pts.map(x => x[0])))]; ok(n.includes('C') && !n.includes('M') && z.frames.every(f => new Set(f.pts.map(x => x[0])).size === f.pts.length), '이름이 겹치지 않음 ' + n); } if (process.env.SHOW) for (const k in seen) console.log(k, '|', seen[k].frames.map((f, i) => `${i + 1}. ${f.title}: ${f.text}`).join('\n  '), '\n ', seen[k].why);
}
/* 끌 때 자리 번호가 이어지는지: 아주 조금 움직이면 결과도 조금만 움직여야 한다 */
let jump = 0, tot = 0;
for (const o of G.ops.filter(o => o.kinds.length > 1)) for (let t = 0; t < 60; t++) {
  const os = name([...o.kinds].map(k => mk[k]())), v = vals(o), f = x => { const e = 1e-6; return x.t === 'S' ? { ...x, x1: x.x1 + e } : { ...x, x: x.x + e }; };
  const a = G.evaluate(o, os, v), b = G.evaluate(o, os.map(f), v);
  a.slots.forEach((g, i) => { const h = b.slots[i]; if (!g || g.t === 'T' || g.t === 'L' || g.r > 50) return; tot++; if (!h || hypot((g.x ?? g.x1) - (h.x ?? h.x1), (g.y ?? g.y1) - (h.y ?? h.y1)) > .05) jump++; });
}
ok(jump <= tot * .002, `자리 이어짐 ${jump}/${tot}`);
console.log(`검사 ${checks}건, 실패 ${bad}건, 자리 튐 ${jump}/${tot}`); process.exit(bad ? 1 : 0);
