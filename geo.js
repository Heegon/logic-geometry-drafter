/* 작도 규칙: 만들기 81항목(확정표 107항목에 5항목을 더하고, 편집·우클릭·후속 작도가 대신하는 31항목을 뺀 것). 화면과 무관한 순수 계산만 담는다.
   객체: {t:'P',x,y} 점 · {t:'L',x,y,dx,dy} 직선 · {t:'S',x1,y1,x2,y2} 선분 · {t:'C',x,y,r} 원 · {t:'T',s:[선분 셋]} 삼각형
   보이는 구간: 직선의 r:[t0,t1](끝을 임의로 정한 선), 원의 arc:[시작각, 벌어진 각](호), 선분의 full:true(직선으로 늘려 보임), seg(늘린 선의 원래 구간)
   양 끝이 보이는 선은 어떻게 만들었든 선분으로 다룬다(segOf).
   만남과 접함은 늘 구간을 무시한 직선과 원으로 계산하고, within()만 구간을 따진다.
   각 작도의 run()은 자리(slot)가 고정된 배열을 돌려준다. 만들 수 없는 자리는 null이고, 점을 끌어도 자리 번호는 그대로다. */
const Geo = (() => {
  const EPS = 1e-7, { hypot, abs, sqrt, cos, sin, atan2, PI } = Math;
  const P = (x, y) => ({ t: 'P', x, y });
  const L = (x, y, dx, dy) => { const h = hypot(dx, dy); return h < EPS ? null : { t: 'L', x, y, dx: dx / h, dy: dy / h }; };
  const S = (a, b) => ({ t: 'S', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  const C = (o, r) => (o && r > EPS && r < 1e6 && isFinite(o.x + o.y) ? { t: 'C', x: o.x, y: o.y, r } : null);
  const ends = s => [P(s.x1, s.y1), P(s.x2, s.y2)];
  const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
  const len = s => hypot(s.x2 - s.x1, s.y2 - s.y1);
  const isLine = o => o.t === 'L' || o.t === 'S';
  /* 직선·선분을 모두 직선으로: 방향 d, 법선 n, n·X = c */
  const li = o => {
    if (o.t === 'S') o = L(o.x1, o.y1, o.x2 - o.x1, o.y2 - o.y1);
    return { ...o, nx: -o.dy, ny: o.dx, c: -o.dy * o.x + o.dx * o.y };
  };
  const off = (l, p) => { l = li(l); return l.nx * p.x + l.ny * p.y - l.c; };
  const onL = (l, p) => abs(off(l, p)) < 1e-6;
  const onC = (c, p) => abs(dist(c, p) - c.r) < 1e-6;
  const para = (a, b) => { a = li(a); b = li(b); return abs(a.dx * b.dy - a.dy * b.dx) < EPS; };
  const perp = (a, b) => { a = li(a); b = li(b); return abs(a.dx * b.dx + a.dy * b.dy) < EPS; };
  const thru = (a, b) => L(a.x, a.y, b.x - a.x, b.y - a.y);
  const norm = a => ((a % (2 * PI)) + 2 * PI) % (2 * PI);
  const foot = (p, l) => { const k = off(l, p); l = li(l); return P(p.x - k * l.nx, p.y - k * l.ny); };
  const shift = (l, k) => { l = li(l); return L(l.x + k * l.nx, l.y + k * l.ny, l.dx, l.dy); };
  const bis = (a, b) => { const m = mid(a, b); return L(m.x, m.y, a.y - b.y, b.x - a.x); };
  const within = (o, p) => {
    if (o.t === 'C') return !o.arc || norm(Math.atan2(p.y - o.y, p.x - o.x) - o.arc[0] + 1e-6) <= o.arc[1] + 2e-6;
    if (o.t === 'L') { if (!o.r) return true; const t = (p.x - o.x) * o.dx + (p.y - o.y) * o.dy; return t > o.r[0] - EPS && t < o.r[1] + EPS; }
    if (o.t !== 'S' || o.full) return true;
    const k = ((p.x - o.x1) * (o.x2 - o.x1) + (p.y - o.y1) * (o.y2 - o.y1)) / len(o) ** 2;
    return k > -EPS && k < 1 + EPS;
  };

  /* 옮기기 */
  const map = (g, f) => {
    if (g.t === 'P') return f(g);
    if (g.t === 'S') { const [a, b] = ends(g); return S(f(a), f(b)); }
    if (g.t === 'C') return C(f(g), g.r);
    const a = f(P(g.x, g.y)), b = f(P(g.x + g.dx, g.y + g.dy));
    return thru(a, b);
  };
  const move = (g, x, y) => map(g, p => P(p.x + x, p.y + y));
  const rot = (g, o, a) => map(g, p => {
    const x = p.x - o.x, y = p.y - o.y;
    return P(o.x + x * cos(a) - y * sin(a), o.y + x * sin(a) + y * cos(a));
  });
  const half = (g, o) => map(g, p => P(2 * o.x - p.x, 2 * o.y - p.y));
  const flip = (g, l) => map(g, p => { const f = foot(p, l); return P(2 * f.x - p.x, 2 * f.y - p.y); });

  /* 만남: 무수히 많으면 배열에 inf 표시 */
  const INF = n => Object.assign(Array(n).fill(null), { inf: true });
  const LL = (a, b) => {
    a = li(a); b = li(b);
    const D = a.nx * b.ny - a.ny * b.nx;
    if (abs(D) < EPS) return abs(off(a, b)) < 1e-6 ? INF(1) : [null];
    return [P((a.c * b.ny - a.ny * b.c) / D, (a.nx * b.c - b.nx * a.c) / D)];
  };
  const LC = (l, c) => {
    if (c.r < EPS) return [null, null];
    const f = foot(c, l); l = li(l);
    let h = c.r ** 2 - dist(f, c) ** 2;
    if (abs(h) < 1e-10 * c.r ** 2) h = 0;
    if (h < 0) return [null, null];
    h = sqrt(h);
    return [P(f.x + h * l.dx, f.y + h * l.dy), P(f.x - h * l.dx, f.y - h * l.dy)];
  };
  const CC = (a, b) => {
    const d = dist(a, b);
    if (a.r < EPS || b.r < EPS) return [null, null];
    if (d < EPS) return abs(a.r - b.r) < EPS ? INF(2) : [null, null];
    const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, k = (d * d + a.r ** 2 - b.r ** 2) / 2 / d;
    return LC(L(a.x + k * ux, a.y + k * uy, -uy, ux), a);
  };
  const meet = (a, b) => a.t === 'C' ? (b.t === 'C' ? CC(a, b) : LC(b, a)) : b.t === 'C' ? LC(a, b) : LL(a, b);
  /* 자취 묶음끼리의 만남을 중심으로 하는 반지름 r 원 */
  const byR = (as, bs, r) => {
    const out = []; let inf = false;
    for (const a of as) for (const b of bs) { const m = meet(a, b); inf ||= m.inf; out.push(...m.map(p => p && C(p, r))); }
    if (inf) out.inf = true;
    return out;
  };
  const ring = (o, r) => ({ t: 'C', x: o.x, y: o.y, r });
  const touch = (o, r) => o.t === 'P' ? [ring(o, r)] : o.t === 'C' ? [ring(o, o.r + r), ring(o, abs(o.r - r))] : [shift(o, r), shift(o, -r)];

  /* 점에서 원에 그은 접선의 접점 */
  const contacts = (p, c) => {
    const d = dist(p, c);
    if (abs(d - c.r) < 1e-6) return [P(p.x, p.y), null];
    if (d < c.r) return [null, null];
    return CC(c, ring(mid(p, c), d / 2));
  };
  const tangents = (p, c) => contacts(p, c).map(q => q && L(q.x, q.y, c.y - q.y, q.x - c.x));

  /* 세 조건(지남·접함·중심이 직선 위)으로 정해지는 원.
     조건식: q(x²+y²−ρ²) + a·x + b·y + e·ρ + f = 0 */
  const cTouch = o => {
    if (o.t === 'P') return [[1, -2 * o.x, -2 * o.y, 0, o.x ** 2 + o.y ** 2]];
    if (o.t === 'C') return [1, -1].map(s => [1, -2 * o.x, -2 * o.y, -2 * s * o.r, o.x ** 2 + o.y ** 2 - o.r ** 2]);
    const l = li(o); return [1, -1].map(s => [0, l.nx, l.ny, s, -l.c]);
  };
  const cOn = o => { const l = li(o); return [[0, l.nx, l.ny, 0, -l.c]]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const solve3 = eqs => {
    eqs = [...eqs].sort((a, b) => b[0] - a[0]);
    const q = eqs[0], sub = e => (e[0] ? e.map((v, i) => v - q[i]) : e).slice(1);
    const unit = e => { const h = hypot(e[0], e[1], e[2]); return h < 1e-9 ? [0, 0, 0, e[3]] : e.map(v => v / h); };
    const [m, n] = [unit(sub(eqs[1])), unit(sub(eqs[2]))], none = [null, null];
    const zero = e => hypot(e[0], e[1], e[2]) < 0.5;
    if ((zero(m) && abs(m[3]) > 1e-6) || (zero(n) && abs(n[3]) > 1e-6)) return none;
    const d = cross(m, n), dd = dot(d, d);
    if (!q[0]) {
      const k = unit(q.slice(1)), D = dot(k, d);
      if (abs(D) > 1e-8) {
        const a = cross(n, k), b = cross(k, m), w = [0, 1, 2].map(i => -(k[3] * d[i] + m[3] * a[i] + n[3] * b[i]) / D);
        return [w, null];
      }
      /* 셋이 한 식으로 겹치는지: 겹치면 무수히 많고, 아니면 없다 */
      const rows = [k, m, n], pair = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => [rows[i], rows[j], cross(rows[i], rows[j])]).sort((x, y) => dot(y[2], y[2]) - dot(x[2], x[2]))[0];
      const [a, b, e] = pair, ee = dot(e, e);
      let ok;
      if (ee < 1e-14) ok = rows.every(r => abs(r[3] - Math.sign(dot(r, k)) * k[3]) < 1e-6);
      else { const u = cross(b, e), v = cross(e, a), w = [0, 1, 2].map(i => -(a[3] * u[i] + b[3] * v[i]) / ee); ok = rows.every(r => abs(dot(r, w) + r[3]) < 1e-6); }
      return ok ? INF(2) : none;
    }
    if (dd < 1e-14) return abs(m[3] - Math.sign(dot(m, n)) * n[3]) < 1e-6 ? INF(2) : none;
    const u = cross(n, d), v = cross(d, m), x0 = [0, 1, 2].map(i => -(m[3] * u[i] + n[3] * v[i]) / dd);
    const dn = d.map(x => x / sqrt(dd)), J = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2], w = q.slice(1);
    const A = J(dn, dn), B = 2 * J(x0, dn) + dot(w, dn), K = J(x0, x0) + dot(w, x0) + w[3];
    let ts;
    if (abs(A) < 1e-9) {
      if (abs(B) < 1e-8) return abs(K) < 1e-6 ? INF(2) : none;
      ts = B > 0 ? [-K / B, null] : [null, -K / B];
    } else {
      let D = B * B - 4 * A * K;
      /* K는 큰 수끼리 지워진 나머지라, 그 수들의 크기만큼 오차가 남는다. 점이 선 위에 있어 꼭 접할 때 원이 사라지지 않게 한다 */
      const size = x0.reduce((z, x, i) => z + x * x + abs(w[i] * x), abs(w[3]));
      if (abs(D) < 1e-10 * (B * B + abs(4 * A * K)) + 1e-13 * abs(A) * size) D = 0;
      if (D < 0) return none;
      ts = [(-B + sqrt(D)) / 2 / A, (-B - sqrt(D)) / 2 / A];
    }
    return ts.map(t => t === null ? null : x0.map((x, i) => x + t * dn[i]));
  };
  const apo = conds => {
    const out = []; let inf = false;
    for (const a of conds[0]) for (const b of conds[1]) for (const c of conds[2]) {
      const r = solve3([a, b, c]); inf ||= r.inf;
      out.push(...r.map(w => w && w[2] > 1e-6 ? C(P(w[0], w[1]), w[2]) : null));
    }
    if (inf) out.inf = true;
    return out;
  };
  const tan3 = o => apo(o.map(cTouch));
  /* 중심이 i번째 선 위에 있고 나머지에 접하거나 지나는 원 */
  const onLine = (o, idx) => {
    const rs = idx.map(i => apo(o.map((x, j) => j === i ? cOn(x) : cTouch(x))));
    const out = rs.flat(); if (rs.some(r => r.inf)) out.inf = true;
    return out;
  };

  /* 같은 도형인지 */
  const near = (a, b) => dist(a, b) < 1e-5;
  const same = (a, b) => {
    if (a.t !== b.t) return false;
    if (a.t === 'P') return near(a, b);
    if (a.t === 'C') return near(a, b) && abs(a.r - b.r) < 1e-5;
    if (a.t === 'L') return para(a, b) && abs(off(a, b)) < 1e-5;
    if (a.t === 'T') return a.s.every(x => b.s.some(y => same(x, y)));
    const [p, q] = ends(a), [r, s] = ends(b);
    return (near(p, r) && near(q, s)) || (near(p, s) && near(q, r));
  };
  const collin = (a, b) => isLine(a) && isLine(b) && para(a, b) && abs(off(a, ends2(b)[0])) < 1e-6;
  const ends2 = l => l.t === 'S' ? ends(l) : [P(l.x, l.y), P(l.x + l.dx, l.y + l.dy)];

  /* 이름과 조사 */
  const kindOf = o => o.t === 'P' ? '점' : o.t === 'C' ? (o.arc ? '호' : '원') : o.t === 'S' ? (o.full ? '직선' : '선분') : !o.r ? '직선' : isFinite(o.r[0]) && isFinite(o.r[1]) ? '선분' : '반직선';
  /* 양 끝이 보이는 선을 선분으로. 늘려 놓은 것은 원래 구간. 끝이 없으면 null */
  const segOf = o => {
    if (o.bare) return null;
    const tag = { ...(o.id != null && { id: o.id }), ...(o.name && { name: o.name }) };
    if (o.t === 'S') return { ...S(...ends(o)), ...tag };
    if (o.t !== 'L') return null;
    if (o.seg) return { ...o.seg, ...tag };
    return o.r && isFinite(o.r[0]) && isFinite(o.r[1]) ? { ...S(at1(o, o.r[0]), at1(o, o.r[1])), ...tag } : null;
  };
  const nm = o => o.t === 'C' ? kindOf(o) + (/^원\d+$/.test(o.name || '') ? o.name.slice(1) : o.name ? ' ' + o.name : '') : kindOf(o) + (o.name ? ' ' + o.name : '');
  const hasBat = s => { const c = s.at(-1), k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? k % 28 > 0 : /[LMNRlmnr013678]/.test(c); };
  const jo = (s, pair) => { const [a, b] = pair.split('/'); return s + (hasBat(s) ? a : b); };
  const deg = a => a * PI / 180;
  const R = (k, l, d) => [{ key: k, label: l, def: d }];
  const LEN = (l = '반지름') => [{ key: 'r', label: l, def: 3, len: true }];
  const ANG = [{ key: 'a', label: '각도(°)', def: 30 }], N = [{ key: 'n', label: '개수 n', def: 3, int: true, min: 2, max: 60 }];
  const seq = (n, f) => Array.from({ length: Math.max(0, n) }, (_, i) => f(i + 1));
  const lab = (gs, ls) => Object.assign(gs.map((g, i) => g && { ...g, lab: ls[i] }), { inf: gs.inf });

  const ops = [], op = (id, kinds, name, input, run, why) => ops.push({ id, kinds, name, input: input || [], run, why });
  const NONE = (m, who) => ['없음', m, who], MANY = (m, who) => ['무수히 많음', m, who], SAME = (m, who) => ['이미 있음', m, who], ZERO = (m, who) => ['크기 없음', m, who], COND = (m, who) => ['조건이 안 맞음', m, who];

  /* ───── 1개 ───── */
  op('1-1', 'P', '이 점이 중심인 원', LEN(), ([p], v) => [C(p, v.r)]);
  op('1-2', 'P', '이 점을 지나는 직선', [{ key: 'a', label: '각도(°)', def: 0, any: true }], ([p], v) => [L(p.x, p.y, cos(deg(v.a)), sin(deg(v.a)))]);
  op('1-3', 'X', '떨어진 평행선', LEN('거리'), ([l], v) => [shift(l, v.r), shift(l, -v.r)]);
  op('1-4', 'S', '중점', 0, ([s]) => [mid(...ends(s))]);
  op('1-5', 'S', '수직이등분선', 0, ([s]) => [bis(...ends(s))]);
  op('1-6', 'S', '이 선분이 지름인 원', 0, ([s]) => [C(mid(...ends(s)), len(s) / 2)]);
  op('1-7', 'S', '한 끝이 중심이고 다른 끝을 지나는 원', 0, ([s]) => ends(s).map(p => C(p, len(s))));
  op('1-8', 'S', '양쪽으로 늘린 직선', 0, ([s]) => [thru(...ends(s))]);
  op('1-9', 'S', 'n등분점', N, ([s], v) => seq(v.n - 1, i => P(s.x1 + (s.x2 - s.x1) * i / v.n, s.y1 + (s.y2 - s.y1) * i / v.n)));
  op('1-13', 'S', '양 끝에서 직각이고 길이가 같은 두 선분', 0, ([s]) => { const [a, b] = ends(s), x = b.x - a.x, y = b.y - a.y; return [1, -1].map(k => { const f = p => P(p.x - k * y, p.y + k * x); return { t: 'T', s: [S(a, f(a)), S(b, f(b))], lab: dirOf(-k * y, k * x) }; }); });
  op('1-14', 'P', '상대좌표의 점', [{ key: 'x', label: '가로', def: 3, any: true }, { key: 'y', label: '세로', def: 2, any: true }], ([p], v) => [P(p.x + v.x, p.y + v.y)], () => SAME('고른 점과 같은 자리예요.'));
  op('1-10', 'C', '중심', 0, ([c]) => [P(c.x, c.y)]);
  op('1-11', 'C', '중심이 같은 원', LEN(), ([c], v) => [C(c, v.r)], ([c]) => SAME('반지름이 같아서 이 원과 똑같아요.'));
  op('1-12', '*', '옮긴 복사본', [{ key: 'x', label: '가로', def: 2, any: true }, { key: 'y', label: '세로', def: 0, any: true }], ([g], v) => [move(g, v.x, v.y)], ([g]) => SAME('옮긴 자리가 제자리와 같아요.'));

  /* ───── 점 + 점 ───── */
  op('점점-1', 'PP', '선분', 0, ([a, b]) => [S(a, b)]);
  op('점점-2', 'PP', '두 점을 지나는 직선', 0, ([a, b]) => [thru(a, b)]);
  op('점점-3', 'PP', '중점', 0, ([a, b]) => [mid(a, b)]);
  op('점점-4', 'PP', '수직이등분선', 0, ([a, b]) => [bis(a, b)]);
  op('점점-5', 'PP', '두 점이 지름의 양 끝인 원', 0, ([a, b]) => [C(mid(a, b), dist(a, b) / 2)]);
  op('점점-6', 'PP', '한 점이 중심이고 다른 점을 지나는 원', 0, ([a, b]) => lab([C(a, dist(a, b)), C(b, dist(a, b))], [`중심 ${a.name}`, `중심 ${b.name}`]));
  op('점점-7', 'PP', '점대칭한 점', 0, ([a, b]) => lab([half(b, a), half(a, b)], [`중심 ${a.name}`, `중심 ${b.name}`]));
  op('점점-8', 'PP', '두 점 사이 n등분점', N, ([a, b], v) => seq(v.n - 1, i => P(a.x + (b.x - a.x) * i / v.n, a.y + (b.y - a.y) * i / v.n)));
  op('점점-9', 'PP', 'm:n 내분점과 외분점', [{ key: 'm', label: 'm', def: 2 }, { key: 'n', label: 'n', def: 1 }], ([a, b], { m, n }) => {
    const at = k => P(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k), eq = abs(m - n) < EPS, A = a.name, B = b.name;
    return lab([at(m / (m + n)), at(n / (m + n)), eq ? null : at(m / (m - n)), eq ? null : at(n / (n - m))], [`내분 ${A}→${B}`, `내분 ${B}→${A}`, `외분 ${A}→${B}`, `외분 ${B}→${A}`]);
  });
  op('점점-10', 'PP', '두 점을 지나는 원', LEN(), ([a, b], v) => byR([ring(a, v.r)], [ring(b, v.r)], v.r), () => NONE('두 점 사이가 지름보다 멀어서 원이 닿지 않아요.'));
  op('점점-11', 'PP', '회전한 점', ANG.map(x => ({ ...x, any: true })), ([a, b], v) => lab([rot(b, a, deg(v.a)), rot(a, b, deg(v.a))], [`중심 ${a.name}`, `중심 ${b.name}`]), () => SAME('한 바퀴를 돌아 제자리로 와요.'));

  /* ───── 점 + 선 ───── */
  const onIt = (p, l, tail) => `${jo(nm(p), '이/가')} ${nm(l)} 위에 있어서 ${tail}`;
  op('점선-1', 'PL', '점을 지나는 수선', 0, ([p, l]) => { l = li(l); return [L(p.x, p.y, l.nx, l.ny)]; });
  op('점선-2', 'PL', '점을 지나는 평행선', 0, ([p, l]) => { l = li(l); return [L(p.x, p.y, l.dx, l.dy)]; }, ([p, l]) => SAME(onIt(p, l, '평행선이 그 선과 겹쳐요.')));
  op('점선-3', 'PL', '수선의 발', 0, ([p, l]) => [foot(p, l)], ([p, l]) => SAME(onIt(p, l, '수선의 발이 그 점 자신이에요.')));
  op('점선-4', 'PL', '점이 중심이고 선에 접하는 원', 0, ([p, l]) => [C(p, abs(off(l, p)))], ([p, l]) => ZERO(onIt(p, l, '접하는 원의 반지름이 0이에요.')));
  op('점선-5', 'PL', '점을 선에 대해 선대칭한 점', 0, ([p, l]) => [flip(p, l)], ([p, l]) => SAME(onIt(p, l, '선대칭해도 제자리예요.')));
  op('점선-6', 'PL', '선을 점에 대해 점대칭한 선', 0, ([p, l]) => [half(l, p)], ([p, l]) => SAME(onIt(p, l, '점대칭해도 자기 자신이에요.')));
  op('점선-7', 'PL', '점이 중심이고 선분 길이가 반지름인 원', 0, ([p, l]) => [l.t === 'S' ? C(p, len(l)) : null], ([p, l]) => COND('직선은 길이가 없어서 반지름으로 쓸 수 없어요. 선분을 골라 주세요.', [1]));
  op('점선-8', 'PL', '선과 주어진 각을 이루는 직선', ANG.map(x => ({ ...x, any: true })), ([p, l], v) => [1, -1].map(s => { const d = li(l), a = s * deg(v.a); return L(p.x, p.y, d.dx * cos(a) - d.dy * sin(a), d.dx * sin(a) + d.dy * cos(a)); }), ([p, l]) => SAME(onIt(p, l, '이 각도로는 그 선과 겹쳐요.')));
  op('점선-9', 'PL', '점을 지나고 선에 접하는 원', LEN(), ([p, l], v) => byR(touch(l, v.r), [ring(p, v.r)], v.r), () => NONE('점과 선의 거리가 지름보다 멀어요.'));
  op('점선-10', 'PL', '중심이 선 위이고 점을 지나는 원', LEN(), ([p, l], v) => byR([l], [ring(p, v.r)], v.r), () => NONE('점과 선의 거리가 반지름보다 멀어요.'));
  op('점선-11', 'PL', '선 위에서 점까지 거리가 주어진 점', LEN('거리'), ([p, l], v) => LC(l, ring(p, v.r)), () => NONE('점과 선의 거리가 그 값보다 멀어요.'));
  op('점선-12', 'PL', '선을 점 중심으로 회전한 선', ANG.map(x => ({ ...x, any: true })), ([p, l], v) => [rot(l, p, deg(v.a))], () => SAME('돌린 선이 제자리와 겹쳐요.'));

  /* ───── 점 + 원 ───── */
  const cen = (p, c) => near(p, c), isC = (p, c, tail) => `${jo(nm(p), '이/가')} ${nm(c)}의 중심이라 ${tail}`, onO = (p, c, tail) => `${jo(nm(p), '이/가')} ${nm(c)} 위에 있어서 ${tail}`;
  op('점원-1', 'PC', '점에서 그은 접선', 0, ([p, c]) => tangents(p, c), ([p, c]) => NONE(`${jo(nm(p), '이/가')} ${nm(c)} 안에 있어서 접선을 그을 수 없어요.`));
  op('점원-2', 'PC', '접선의 접점', 0, ([p, c]) => contacts(p, c), ([p, c]) => onC(c, p) ? SAME(onO(p, c, '그 점이 바로 접점이에요.')) : NONE(`${jo(nm(p), '이/가')} ${nm(c)} 안에 있어서 접선이 없어요.`));
  op('점원-3', 'PC', '점과 중심을 잇는 직선', 0, ([p, c]) => cen(p, c) ? INF(1) : [thru(c, p)], ([p, c]) => MANY(isC(p, c, '중심을 지나는 직선이 무수히 많아요.')));
  op('점원-4', 'PC', '원에서 가장 가까운 점, 가장 먼 점', 0, ([p, c]) => { if (cen(p, c)) return INF(2); const d = dist(p, c), x = (p.x - c.x) / d * c.r, y = (p.y - c.y) / d * c.r; return lab([P(c.x + x, c.y + y), P(c.x - x, c.y - y)], ['가장 가까운 점', '가장 먼 점']); }, ([p, c]) => MANY(isC(p, c, '원 위의 모든 점까지 거리가 같아요.')));
  op('점원-5', 'PC', '점이 중심이고 원에 접하는 원', 0, ([p, c]) => cen(p, c) ? [null, null] : [C(p, abs(dist(p, c) - c.r)), C(p, dist(p, c) + c.r)], ([p, c]) => NONE(isC(p, c, '접하는 원을 그릴 수 없어요.')));
  op('점원-6', 'PC', '점을 지나고 중심이 같은 원', 0, ([p, c]) => [C(c, dist(p, c))], ([p, c]) => cen(p, c) ? ZERO(isC(p, c, '반지름이 0이에요.')) : SAME(onO(p, c, '그 원과 똑같아요.')));
  op('점원-7', 'PC', '점이 중심이고 크기가 같은 원', 0, ([p, c]) => [C(p, c.r)], ([p, c]) => SAME(isC(p, c, '그 원과 똑같아요.')));
  op('점원-8', 'PC', '원을 점에 대해 점대칭한 원', 0, ([p, c]) => [half(c, p)], ([p, c]) => SAME(isC(p, c, '점대칭해도 그대로예요.')));
  op('점원-9', 'PC', '점에서 시작하는 원의 n등분점', N, ([p, c], v) => seq(v.n - 1, i => onC(c, p) ? rot(p, c, 2 * PI * i / v.n) : null), ([p, c]) => COND(`${jo(nm(p), '이/가')} ${nm(c)} 위에 없어서 등분을 시작할 수 없어요.`, [0]));
  op('점원-10', 'PC', '원 위에서 점까지 거리가 주어진 점', LEN('거리'), ([p, c], v) => CC(c, ring(p, v.r)), ([p, c]) => NONE('원 위에 그 거리만큼 떨어진 점이 없어요.'));
  op('점원-11', 'PC', '점을 지나고 원에 접하는 원', LEN(), ([p, c], v) => byR(touch(c, v.r), [ring(p, v.r)], v.r), () => NONE('그 반지름으로는 점과 원에 함께 닿지 못해요.'));
  op('점원-12', 'PC', '중심이 원 위이고 점을 지나는 원', LEN(), ([p, c], v) => byR([c], [ring(p, v.r)], v.r), () => NONE('원 위에 점과 반지름만큼 떨어진 곳이 없어요.'));
  op('점원-13', 'PC', '원을 점 중심으로 회전한 원', ANG.map(x => ({ ...x, any: true })), ([p, c], v) => [rot(c, p, deg(v.a))], ([p, c]) => SAME(cen(p, c) ? isC(p, c, '회전해도 그대로예요.') : '한 바퀴를 돌아 제자리로 와요.'));

  /* ───── 선 + 선 ───── */
  const paraMsg = ([a, b], tail) => `${jo(nm(a), '과/와')} ${jo(nm(b), '이/가')} 평행해서 ${tail}`;
  const roles = ([a, b], t = '중심 ') => [a, a, b, b].map(o => t + o.name);
  op('선선-1', 'LL', '교점', 0, o => LL(...o).map(p => p && (o.every(l => within(l, p)) ? p : { ...p, ext: true })), o => NONE(paraMsg(o, '만나지 않아요.')));
  op('선선-2', 'LL', '각의 이등분선', 0, ([a, b]) => { const [p] = LL(a, b); if (!p) return [null, null]; a = li(a); b = li(b); return [L(p.x, p.y, a.dx + b.dx, a.dy + b.dy), L(p.x, p.y, a.dx - b.dx, a.dy - b.dy)]; }, o => COND(paraMsg(o, '각이 생기지 않아요.')));
  op('선선-3', 'LL', '두 평행선의 한가운데 평행선', 0, ([a, b]) => para(a, b) ? [shift(a, off(a, ends2(b)[0]) / 2)] : [null], ([a, b]) => COND(`${jo(nm(a), '과/와')} ${jo(nm(b), '이/가')} 평행하지 않아요.`));
  op('선선-4', 'LL', '한 선을 다른 선에 대해 선대칭한 선', 0, ([a, b]) => lab([flip(b, a), flip(a, b)], [`축 ${a.name}`, `축 ${b.name}`]), () => SAME('두 선이 수직이라 선대칭해도 자기 자신이에요.'));
  op('선선-5', 'LL', '두 선 사이를 n등분하는 선', N, ([a, b], { n }) => {
    if (para(a, b)) { const g = off(a, ends2(b)[0]); return [...seq(n - 1, i => shift(a, g * i / n)), ...seq(n - 1, () => null)]; }
    const [p] = LL(a, b); a = li(a); b = li(b);
    const s = atan2(a.dy, a.dx), al = ((atan2(b.dy, b.dx) - s) % PI + PI) % PI, ln = t => L(p.x, p.y, cos(t), sin(t));
    return [...seq(n - 1, i => ln(s + al * i / n)), ...seq(n - 1, i => ln(s + al + (PI - al) * i / n))];
  });
  op('선선-6', 'LL', '두 선에 모두 접하는 원', LEN(), ([a, b], v) => byR(touch(a, v.r), touch(b, v.r), v.r), o => NONE(paraMsg(o, '이 반지름으로는 두 선에 함께 접할 수 없어요.')));
  op('선선-7', 'LL', '중심이 한 선 위이고 다른 선에 접하는 원', LEN(), (o, v) => { const x = byR([o[0]], touch(o[1], v.r), v.r), y = byR([o[1]], touch(o[0], v.r), v.r); const r = lab([...x, ...y], roles(o)); r.inf = x.inf || y.inf; return r; }, o => NONE(paraMsg(o, '이 반지름으로는 다른 선에 접할 수 없어요.')));

  /* ───── 선 + 원 ───── */
  const cOnL = (l, c, tail) => `${jo(nm(l), '이/가')} ${nm(c)}의 중심을 지나서 ${tail}`;
  op('선원-1', 'LC', '교점', 0, ([l, c]) => LC(l, c).map(p => p && (within(l, p) && within(c, p) ? p : { ...p, ext: true })), ([l, c]) => NONE(`${jo(nm(l), '이/가')} ${nm(c)}에서 멀어 만나지 않아요. 중심까지의 거리가 반지름보다 커요.`));
  op('선원-2', 'LC', '선에 평행한 접선', 0, ([l, c]) => { l = li(l); return [1, -1].map(s => L(c.x + s * c.r * l.nx, c.y + s * c.r * l.ny, l.dx, l.dy)); });
  op('선원-3', 'LC', '선에 수직인 접선', 0, ([l, c]) => { l = li(l); return [1, -1].map(s => L(c.x + s * c.r * l.dx, c.y + s * c.r * l.dy, l.nx, l.ny)); });
  op('선원-4', 'LC', '원의 중심을 지나는 수선', 0, ([l, c]) => { l = li(l); return [L(c.x, c.y, l.nx, l.ny)]; });
  op('선원-5', 'LC', '원의 중심을 지나는 평행선', 0, ([l, c]) => { l = li(l); return [L(c.x, c.y, l.dx, l.dy)]; }, ([l, c]) => SAME(cOnL(l, c, '평행선이 그 선과 겹쳐요.')));
  op('선원-6', 'LC', '선에 접하고 중심이 같은 원', 0, ([l, c]) => [C(c, abs(off(l, c)))], ([l, c]) => onL(l, c) ? ZERO(cOnL(l, c, '반지름이 0이에요.')) : SAME(`${jo(nm(c), '이/가')} 이미 그 선에 접해 있어요.`));
  op('선원-7', 'LC', '원을 선에 대해 선대칭한 원', 0, ([l, c]) => [flip(c, l)], ([l, c]) => SAME(cOnL(l, c, '선대칭해도 그대로예요.')));
  op('선원-8', 'LC', '선과 주어진 각을 이루는 접선', ANG.map(x => ({ ...x, any: true })), ([l, c], v) => [1, -1].flatMap(s => { const d = li(l), a = s * deg(v.a), x = d.dx * cos(a) - d.dy * sin(a), y = d.dx * sin(a) + d.dy * cos(a); return [1, -1].map(k => L(c.x - k * c.r * y, c.y + k * c.r * x, x, y)); }));
  op('선원-9', 'LC', '선과 원에 모두 접하는 원', LEN(), ([l, c], v) => byR(touch(l, v.r), touch(c, v.r), v.r), () => NONE('그 반지름으로는 선과 원에 함께 닿지 못해요.'));
  op('선원-10', 'LC', '중심이 선 위이고 원에 접하는 원', LEN(), ([l, c], v) => byR([l], touch(c, v.r), v.r), () => NONE('이 반지름으로는 선 위에서 원에 닿는 자리가 없어요.'));
  op('선원-11', 'LC', '중심이 원 위이고 선에 접하는 원', LEN(), ([l, c], v) => byR(touch(l, v.r), [c], v.r), () => NONE('이 반지름으로는 원 위에서 선에 닿는 자리가 없어요.'));

  /* ───── 원 + 원 ───── */
  const cc = ([a, b]) => {
    const d = dist(a, b);
    return d < EPS ? '두 원의 중심이 같아서' : d > a.r + b.r ? '두 원이 서로 떨어져 있어서' : d < abs(a.r - b.r) - 1e-6 ? '한 원이 다른 원 안에 있어서' : '두 원이 한 점에서만 만나서';
  };
  op('원원-1', 'CC', '교점', 0, ([a, b]) => { const r = CC(a, b).map(p => p && (within(a, p) && within(b, p) ? p : { ...p, ext: true })); return r; }, o => NONE(cc(o) + ' 만나지 않아요.'));
  op('원원-2', 'CC', '공통접선', 0, ([a, b]) => {
    const d = dist(a, b); if (d < EPS) return [null, null, null, null];
    const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
    return [1, -1].flatMap(s => {
      const k = (s * b.r - a.r) / d; let h = 1 - k * k;
      if (abs(h) < 1e-9) h = 0;
      return [1, -1].map(e => { if (h < 0) return null; const nx = k * ux - e * sqrt(h) * uy, ny = k * uy + e * sqrt(h) * ux; return L(a.x - a.r * nx, a.y - a.r * ny, -ny, nx); });
    });
  }, o => NONE(cc(o) + ' 함께 닿는 접선이 없어요.'));
  op('원원-3', 'CC', '두 교점을 지나는 직선', 0, ([a, b]) => { const [p, q] = CC(a, b); return [p && q && !near(p, q) ? thru(p, q) : null]; }, o => COND(cc(o) + ' 교점이 두 개가 아니에요.'));
  op('원원-4', 'CC', '두 중심을 지나는 직선', 0, ([a, b]) => dist(a, b) < EPS ? INF(1) : [thru(a, b)], () => MANY('두 원의 중심이 같아서 중심을 지나는 직선이 무수히 많아요.'));
  op('원원-5', 'CC', '한 원의 중심에서 다른 원에 그은 접선', 0, ([a, b]) => lab([...tangents(a, b), ...tangents(b, a)], roles([a, b], '중심 ')), () => NONE('두 중심이 모두 상대 원 안에 있어서 접선을 그을 수 없어요.'));
  op('원원-6', 'CC', '한 원과 중심이 같고 다른 원에 접하는 원', 0, ([a, b]) => { const d = dist(a, b); return d < EPS ? [null, null, null, null] : lab([C(a, abs(d - b.r)), C(a, d + b.r), C(b, abs(d - a.r)), C(b, d + a.r)], roles([a, b])); }, () => NONE('두 원의 중심이 같아서 다른 원에 접할 수 없어요.'));
  op('원원-7', 'CC', '두 원에 모두 접하는 원', LEN(), ([a, b], v) => byR(touch(a, v.r), touch(b, v.r), v.r), () => NONE('그 반지름으로는 두 원에 함께 닿지 못해요.'));
  op('원원-8', 'CC', '중심이 한 원 위이고 다른 원에 접하는 원', LEN(), ([a, b], v) => { const x = byR([a], touch(b, v.r), v.r), y = byR([b], touch(a, v.r), v.r), r = lab([...x, ...y], [...Array(4).fill('중심 ' + a.name + ' 위'), ...Array(4).fill('중심 ' + b.name + ' 위')]); r.inf = x.inf || y.inf; return r; }, () => NONE('이 반지름으로는 한 원 위에서 다른 원에 닿는 자리가 없어요.'));

  /* ───── 점 + 점 + 점 ───── */
  const byRun = (id, o, v) => ops.find(x => x.id === id).run(o, v);
  const each = f => o => { const r = [0, 1, 2].map(i => f(o[i], o[(i + 1) % 3], o[(i + 2) % 3])); return lab(r, o.map(p => '꼭짓점 ' + p.name)); };
  const flat = ([a, b, c]) => { const l = thru(a, b); return !l || onL(l, c); };
  const line3 = () => COND('세 점이 한 직선 위에 있어서 삼각형이 되지 않아요.');
  const tri = f => (o, v) => flat(o) ? [null] : f(o, v);
  op('점점점-1', 'PPP', '세 점을 지나는 원', 0, tri(([a, b, c]) => { const [o] = LL(bis(a, b), bis(b, c)); return [o && C(o, dist(o, a))]; }), () => NONE('세 점이 한 직선 위에 있어서 함께 지나는 원이 없어요.'));
  op('점점점-14', 'PPP', '세 점을 지나는 호', 0, (o, v) => byRun('점점점-1', o, v), () => NONE('세 점이 한 직선 위에 있어서 함께 지나는 호가 없어요.'));
  /* 호는 어느 점이 가운데냐에 따라 셋이다. 자리 번호가 가운데 점을 가리켜서, 점을 끌어도 늘 그 점을 지난다 */
  op('점점점-15', 'PPP', '세 점을 지나는 호', 0, (o, v) => {
    const [c] = byRun('점점점-1', o, v); if (!c) return [null];
    return lab(o.map((m, i) => {
      const [p, q] = [o[(i + 1) % 3], o[(i + 2) % 3]].map(e => norm(par1(c, e))), w = norm(q - p);
      return { ...c, arc: norm(par1(c, m) - p) < w ? [p, w] : [q, 2 * PI - w] };
    }), o.map(p => '가운데 ' + p.name));
  }, () => NONE('세 점이 한 직선 위에 있어서 함께 지나는 호가 없어요.'));
  op('점점점-2', 'PPP', '삼각형', 0, tri(([a, b, c]) => [{ t: 'T', s: [S(a, b), S(b, c), S(c, a)] }]), line3);
  op('점점점-3', 'PPP', '세 변에 접하는 원', 0, tri(o => {
    const [A, B, D] = o, a = dist(B, D), b = dist(D, A), c = dist(A, B), K = abs((B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x));
    return lab([[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1]].map(([p, q, r]) => { const s = p * a + q * b + r * c; return C(P((p * a * A.x + q * b * B.x + r * c * D.x) / s, (p * a * A.y + q * b * B.y + r * c * D.y) / s), K / s); }), ['내접원', ...o.map(p => `방접원 (${p.name} 맞은편)`)]);
  }), line3);
  op('점점점-4', 'PPP', '각의 이등분선', 0, tri(o => {
    const f = s => o.map((a, i) => { const b = o[(i + 1) % 3], c = o[(i + 2) % 3], u = thru(a, b), w = thru(a, c); return L(a.x, a.y, u.dx + s * w.dx, u.dy + s * w.dy); });
    return lab([...f(1), ...f(-1)], [...o.map(p => `${p.name} 내각`), ...o.map(p => `${p.name} 외각`)]);
  }), line3);
  op('점점점-5', 'PPP', '중선', 0, tri(each((a, b, c) => S(a, mid(b, c)))), line3);
  op('점점점-6', 'PPP', '꼭짓점에서 맞은편 변에 그은 수선', 0, tri(each((a, b, c) => L(a.x, a.y, b.y - c.y, c.x - b.x))), line3);
  op('점점점-7', 'PPP', '꼭짓점을 지나고 맞은편 변에 평행한 직선', 0, tri(each((a, b, c) => L(a.x, a.y, c.x - b.x, c.y - b.y))), line3);
  op('점점점-8', 'PPP', '맞은편 변에 내린 수선의 발', 0, tri(each((a, b, c) => foot(a, thru(b, c)))), line3);
  op('점점점-9', 'PPP', '무게중심', 0, tri(([a, b, c]) => [P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3)]), line3);
  op('점점점-10', 'PPP', '수심', 0, tri(([a, b, c]) => { const [o] = LL(bis(a, b), bis(b, c)); return [o && P(a.x + b.x + c.x - 2 * o.x, a.y + b.y + c.y - 2 * o.y)]; }), o => flat(o) ? line3() : SAME('직각삼각형이라 수심이 직각인 꼭짓점 자신이에요.'));
  op('점점점-11', 'PPP', '평행사변형의 넷째 꼭짓점', 0, o => lab(each((a, b, c) => P(b.x + c.x - a.x, b.y + c.y - a.y))(o), o.map(p => `${p.name} 맞은편`)));
  op('점점점-12', 'PPP', '한 점이 중심이고 나머지 두 점의 거리가 반지름인 원', 0, o => lab(each((a, b, c) => C(a, dist(b, c)))(o), o.map(p => '중심 ' + p.name)));
  op('점점점-13', 'PPP', '꼭짓점을 맞은편 변에 대해 선대칭한 점', 0, tri(each((a, b, c) => flip(a, thru(b, c)))), line3);

  /* ───── 점이 2개인 조합 ───── */
  const FIT = '조건을 모두 만족하는 원이 이 위치에서는 없어요.';
  op('점점선-1', 'PPL', '두 점을 지나고 선에 접하는 원', 0, tan3, ([a, b, l]) => NONE(onL(l, a) && onL(l, b) ? '두 점이 모두 선 위에 있어서 접할 수 없어요.' : off(l, a) * off(l, b) < 0 ? '두 점이 선의 양쪽에 있어서, 두 점을 지나는 원은 선을 가로질러요.' : FIT));
  op('점점선-2', 'PPL', '중심이 선 위이고 두 점을 지나는 원', 0, ([a, b, l]) => { const r = LL(bis(a, b), l); const o = r.map(p => p && C(p, dist(p, a))); o.inf = r.inf; return o; }, ([a, b, l]) => NONE(`두 점을 이은 직선이 ${jo(nm(l), '과/와')} 수직이라, 두 점에서 같은 거리인 곳이 선 위에 없어요.`));
  op('점점선-3', 'PPL', '두 점의 간격만큼 평행이동한 선', 0, ([a, b, l]) => lab([move(l, b.x - a.x, b.y - a.y), move(l, a.x - b.x, a.y - b.y)], [`${a.name}→${b.name}`, `${b.name}→${a.name}`]), () => SAME('두 점의 방향이 직선과 나란해서 옮겨도 자기 자신이에요.'));
  op('점점원-1', 'PPC', '두 점을 지나고 원에 접하는 원', 0, tan3, ([a, b, c]) => NONE(onC(c, a) && onC(c, b) ? '두 점이 모두 원 위에 있어서 접할 수 없어요.' : (dist(a, c) - c.r) * (dist(b, c) - c.r) < 0 ? '한 점은 원 안, 한 점은 원 밖에 있어서, 두 점을 지나는 원은 원을 가로질러요.' : FIT));
  op('점점원-2', 'PPC', '중심이 원 위이고 두 점을 지나는 원', 0, ([a, b, c]) => LC(bis(a, b), c).map(p => p && C(p, dist(p, a))), () => NONE('두 점의 수직이등분선이 원과 만나지 않아요.'));
  op('점점원-3', 'PPC', '두 점의 간격만큼 평행이동한 원', 0, ([a, b, c]) => lab([move(c, b.x - a.x, b.y - a.y), move(c, a.x - b.x, a.y - b.y)], [`${a.name}→${b.name}`, `${b.name}→${a.name}`]));

  /* ───── 점이 1개인 조합 ───── */
  const side = (l, a, b) => off(l, a) * off(l, b) < 0;
  op('점선선-1', 'PLL', '점을 지나고 두 선에 접하는 원', 0, tan3, ([p, a, b]) => NONE(para(a, b) ? '점이 두 평행선의 바깥에 있어요.' : onL(a, p) && onL(b, p) ? '점이 두 선의 교점이라 접하는 원이 없어요.' : FIT));
  op('점선선-2', 'PLL', '중심이 한 선 위이고, 점을 지나고 다른 선에 접하는 원', 0, o => onLine(o, [1, 2]), () => NONE('한 선 위에 점과 다른 선까지의 거리가 같은 곳이 없어요.'));
  op('점선원-1', 'PLC', '점을 지나고 선과 원에 접하는 원', 0, tan3, ([p, l, c]) => NONE(side(l, p, c) && abs(off(l, c)) > c.r ? '점과 원이 선의 양쪽에 있어서, 선에 접하는 원이 둘에 함께 닿지 못해요.' : FIT));
  op('점선원-2', 'PLC', '중심이 선 위이고, 점을 지나고 원에 접하는 원', 0, o => onLine(o, [1]), () => NONE('조건에 맞는 중심이 선 위에 없어요.'));
  op('점원원-1', 'PCC', '점을 지나고 두 원에 접하는 원', 0, tan3, () => NONE(FIT));

  /* ───── 점이 없는 조합 ───── */
  const three = ([a, b, c]) => {
    if (para(a, b) && para(b, c)) return '세 선이 모두 평행해서';
    if (!para(a, b) && !para(b, c) && !para(a, c)) return onL(c, LL(a, b)[0]) ? '세 선이 한 점에서 만나서' : null;
    return '평행한 두 선이 있어서';
  };
  op('선선선-1', 'LLL', '세 선에 접하는 원', 0, tan3, o => NONE((three(o) || '') + ' 함께 접하는 원이 없어요.'));
  /* 접하는 원의 중심: 0은 내심, 1~3은 각 선의 맞은편 꼭짓점에서 본 방심. 두 선이 평행하면 4, 5 */
  const centers3 = o => {
    const m = [[1, 2], [2, 0], [0, 1]].map(([i, j]) => LL(o[i], o[j])[0]);
    if (m.every(Boolean)) {
      if (near(m[0], m[1])) return [];
      const w = [dist(m[1], m[2]), dist(m[2], m[0]), dist(m[0], m[1])];
      return [-1, 0, 1, 2].map(k => { const u = w.map((x, i) => i === k ? -x : x), t = u[0] + u[1] + u[2]; return { ...P(m.reduce((a, p, i) => a + p.x * u[i], 0) / t, m.reduce((a, p, i) => a + p.y * u[i], 0) / t), lab: k < 0 ? '내심' : '방심', why: k < 0 ? '세 변에서 거리가 같고 삼각형 안에 있는 점이다. 세 각의 이등분선이 여기서 만난다.' : '세 변이나 그 연장선에서 거리가 같고 삼각형 밖에 있는 점이다. 한 각의 이등분선과 나머지 두 각의 바깥쪽 이등분선이 여기서 만난다.' }; });
    }
    const cut = o.find((l, i) => o.every((x, j) => i === j || !para(l, x))); if (!cut) return [];
    return [null, null, null, null, ...tan3(o).filter(Boolean).map(c => P(c.x, c.y)).filter((p, i, a) => !a.slice(0, i).some(q => near(p, q))).sort((p, q) => par1(cut, p) - par1(cut, q))];
  };
  op('선선선-4', 'LLL', '접하는 원의 중심(내심, 방심)', 0, centers3, o => NONE((three(o) || '') + ' 함께 접하는 원이 없고, 그 중심도 없어요.'));
  op('선선선-2', 'LLL', '중심이 한 선 위이고 나머지 두 선에 접하는 원', 0, o => onLine(o, [0, 1, 2]), o => NONE((three(o) || '') + ' 조건에 맞는 원이 없어요.'));
  op('선선선-3', 'LLL', '세 선으로 둘러싸인 삼각형', 0, ([a, b, c]) => { const [p] = LL(a, b), [q] = LL(b, c), [r] = LL(c, a); return [p && q && r && !near(p, q) ? { t: 'T', s: [S(p, q), S(q, r), S(r, p)] } : null]; }, o => NONE((three(o) || '') + ' 삼각형이 되지 않아요.'));
  op('선선원-1', 'LLC', '두 선과 원에 접하는 원', 0, tan3, () => NONE('셋에 함께 닿는 원이 이 위치에서는 없어요.'));
  op('선선원-2', 'LLC', '중심이 원 위이고 두 선에 접하는 원', 0, ([a, b, c]) => {
    const [p] = LL(a, b); let ls;
    if (p) { const u = li(a), w = li(b); ls = [L(p.x, p.y, u.dx + w.dx, u.dy + w.dy), L(p.x, p.y, u.dx - w.dx, u.dy - w.dy)]; } else ls = [shift(a, off(a, ends2(b)[0]) / 2)];
    return ls.flatMap(l => LC(l, c).map(q => q && C(q, abs(off(a, q)))));
  }, () => NONE('두 선에서 같은 거리인 곳이 원 위에 없어요.'));
  op('선선원-3', 'LLC', '중심이 한 선 위이고, 다른 선과 원에 접하는 원', 0, o => onLine(o, [0, 1]), () => NONE('조건에 맞는 중심이 선 위에 없어요.'));
  op('선원원-1', 'LCC', '선과 두 원에 접하는 원', 0, tan3, ([l, a, b]) => NONE(side(l, a, b) ? '두 원이 선의 양쪽에 있어서, 선에 접하는 원이 둘에 함께 닿지 못해요.' : FIT));
  op('선원원-2', 'LCC', '중심이 선 위이고 두 원에 접하는 원', 0, o => onLine(o, [0]), () => NONE('조건에 맞는 중심이 선 위에 없어요.'));
  op('원원원-1', 'CCC', '세 원에 접하는 원', 0, tan3, ([a, b, c]) => NONE(near(a, b) && near(b, c) ? '세 원의 중심이 모두 같아서 함께 닿는 원이 없어요.' : FIT));

  /* 편집(이동·회전·대칭)이나 우클릭(늘리기)이 대신하는 항목. 목록에는 없지만 예전 그림을 열 때 쓴다 */
  for (const id of ['1-12', '점점선-3', '점점원-3', '점점-11', '점선-12', '점원-13', '점점-7', '점선-5', '점선-6', '점원-8', '선선-4', '선원-7', '점점-2', '1-8']) ops.find(o => o.id === id).old = true;
  /* 후속 작도: 고른 것만으로 정해지지만 한 번에 만들지 않고 이어서 작도하는 것. 조합마다 [항목, 이름, 가는 길] */
  const NEXT = {
    PPP: [
      ['점점점-4', '각의 이등분선', '삼각형의 두 변을 고르세요.'], ['점점점-5', '중선', '변의 중점을 만들고, 그 중점과 맞은편 꼭짓점을 이으세요.'],
      ['점점점-9', '무게중심', '중선 두 개의 교점이에요.'], ['점점점-6', '꼭짓점에서 맞은편 변에 그은 수선', '꼭짓점과 맞은편 변을 고르세요.'],
      ['점점점-8', '수선의 발', '꼭짓점과 맞은편 변을 고르세요.'], ['점점점-10', '수심', '수선 두 개의 교점이에요. 둔각삼각형이면 연장한 곳에서 만나요.'],
      ['점점점-3', '세 변에 접하는 원', '세 변을 고르면 그 중심(내심, 방심)과 함께 나와요. 안쪽 원(내접원)의 중심은 각의 이등분선들의 교점이에요.'], ['점점점-7', '맞은편 변에 평행한 직선', '꼭짓점과 맞은편 변을 고르세요.'],
      ['점점점-11', '평행사변형', '두 꼭짓점에서 각각 맞은편 변에 평행한 직선을 긋고, 두 직선의 교점을 만드세요. 그 교점이 넷째 꼭짓점이에요. 어느 두 꼭짓점을 고르느냐에 따라 세 가지가 나와요.'], ['점점점-13', '꼭짓점을 변에 대해 선대칭한 점', '편집의 대칭에서 꼭짓점과 맞은편 변을 차례로 누르세요.'],
    ],
    LLL: [
      ['선선선-2', '중심이 한 선 위이고 나머지 두 선에 접하는 원', '두 선의 각의 이등분선과 나머지 선의 교점이 중심이에요. 그 중심과 두 선 가운데 하나를 고르세요.', '평행한 두 선이면 이등분선 대신 한가운데 평행선을 써요.'],
      ['선선선-3', '세 선으로 둘러싸인 삼각형', '선을 두 개씩 골라 교점 세 개를 만드세요. 그 세 점을 고르면 삼각형이 나와요.'],
    ],
    PPL: [['점점선-2', '중심이 선 위이고 두 점을 지나는 원', '두 점의 수직이등분선과 선을 고르면 나오는 교점이 중심이에요. 그 중심과 두 점 가운데 하나를 고르세요.']],
    PPC: [['점점원-2', '중심이 원 위이고 두 점을 지나는 원', '두 점의 수직이등분선과 원의 교점이 중심이에요. 그 중심과 두 점 가운데 하나를 고르세요.']],
    PLL: [['점선선-2']], PLC: [['점선원-2']], /* 이름과 길은 고른 것의 배치에 따라 ways가 적는다 */
    LLC: [['선선원-2', '중심이 원 위이고 두 선에 접하는 원', '두 선의 각의 이등분선과 원의 교점이 중심이에요. 그 중심과 두 선 가운데 하나를 고르세요.', '평행한 두 선이면 이등분선 대신 한가운데 평행선을 써요.']],
  };
  for (const [id] of [...Object.values(NEXT).flat(), ['점점점-14'], ['점점점-12']]) ops.find(o => o.id === id).old = true;
  const LEAD = { LLL: '세 선은', PLL: '점과 두 선은', PLC: '점과 선과 원은', PPL: '두 점과 선은', PPC: '두 점과 원은', LLC: '두 선과 원은' };
  /* 지금 배치에서 정말로 되는 길만. 결과: null 또는 {lead, list:[[이름, 길, 항목, 중심이 놓이는 선]]} */
  const routes = objs => {
    if (objs.length !== 3) return null;
    const k = objs.map(o => key[o.t]).join(''), all = NEXT[k]; if (!all) return null;
    if (k === 'PPP') return flat(objs) ? null : { lead: '세 점은 이런 것도 정해요. 삼각형을 먼저 그린 다음 이어서 만들어 보세요.', list: all.map(x => [x[1], x[2], x[0]]) };
    if (k === 'PLL' || k === 'PLC') { const list = ways(all[0][0], objs); return list.length ? { lead: LEAD[k] + ' 이런 것도 정해요. 이어서 작도하면 나와요.', list } : null; }
    const ls = objs.filter(isLine), par = ls.some((a, i) => ls.slice(i + 1).some(b => para(a, b)));
    /* 세 선이 이미 서로 닿아 있으면 삼각형은 벌써 보인다 */
    const met = k === 'LLL' && !par && [[0, 1], [1, 2], [2, 0]].every(([i, j]) => { const [p] = LL(objs[i], objs[j]); return p && within(objs[i], p) && within(objs[j], p); });
    const list = all.filter(([id]) => !(id === '선선선-3' && met) && !evaluate(byId[id], objs, {}).bad).map(([id, n, t, more]) => [n, t + (more && par ? ' ' + more : ''), id]);
    return list.length ? { lead: LEAD[k] + ' 이런 것도 정해요. 이어서 작도하면 나와요.', list } : null;
  };
  /* 후속 작도의 작은 그림에 보일 것. 여럿이 겹쳐 알아보기 어려운 것은 대표 하나로 줄인다. base는 바탕에 깔 삼각형의 변 */
  const sketch = (id, objs, on) => {
    const o = byId[id], r = evaluate(o, objs, {}), all = r.slots.filter(c => c && (!on || onL(on, c))), small = () => all.reduce((a, b) => b.r < a.r ? b : a);
    const base = objs.every(g => g.t === 'P') ? [[0, 1], [1, 2], [2, 0]].map(([i, j]) => S(objs[i], objs[j])) : [];
    if (!all.length) return { base, gs: [] };
    if (id === '점점점-4') { const [c] = centers3(base.map(li)); return { base, gs: all.filter(l => onL(l, c)).map(g => look(o, objs, g)) }; }
    if (id === '점점점-3') return { base, gs: [small()] };
    if (id === '점점점-11') { const d = all[0], k = objs.findIndex((p, i) => near(P(objs[(i + 1) % 3].x + objs[(i + 2) % 3].x - p.x, objs[(i + 1) % 3].y + objs[(i + 2) % 3].y - p.y), d)), [a, b, c] = [objs[(k + 1) % 3], objs[k], objs[(k + 2) % 3]]; return { base, gs: [S(a, b), S(b, c), S(c, d), S(d, a), d] }; }
    if (o.name.startsWith('중심이 ')) { const c = small(); return { base, gs: [c, P(c.x, c.y)] }; }
    return { base, gs: all.map(g => look(o, objs, g)) };
  };
  /* 조건이 길어서 작도판을 덮는 것은 목록에만 두었다가, 가리키거나 누를 때 보인다 */
  for (const id of ['선선원-3', '선원원-2']) ops.find(o => o.id === id).quiet = true;
  ops.find(o => o.id === '점점점-15').arcs = true;
  /* 처음부터 늘린 모양으로 그리는 것: 수직이등분선은 보조선(우클릭하면 선분), 세 점을 지나는 원은 완전한 원 */
  for (const id of ['1-5', '점점-4']) ops.find(o => o.id === id).inf = true;
  ops.find(o => o.id === '점점점-1').whole = true;

  const WHY = {
    "1-1": "중심에서 같은 거리에 있는 점을 모두 모으면 원이다. 중심과 반지름이 원 하나를 정한다.",
    "1-2": "점 하나를 지나는 직선은 무수히 많다. 각도를 정하면 하나가 된다.",
    "1-3": "선에서 거리가 같은 점들을 한쪽에 모으면 평행선이 된다. 그래서 양쪽에 하나씩이다.",
    "1-4": "두 끝에서 거리가 같은, 선분 위의 한 점이다.",
    "1-5": "두 끝에서 거리가 같은 점들을 모두 모은 직선이다.",
    "1-6": "중점이 중심이다. 이 원 위의 점에서 두 끝을 보면 언제나 직각이다.",
    "1-7": "선분의 길이가 반지름이 된다. 두 원이 만나는 점을 두 끝과 이으면 정삼각형이다.",
    "1-9": "선분을 길이가 같은 n조각으로 나누는 점들이다.",
    "1-10": "원 위의 모든 점에서 거리가 같은 한 점이다.",
    "1-11": "중심이 같고 반지름이 다른 두 원은 만나지 않고, 간격이 어디서나 같다.",
    "점점-1": "두 점을 잇는 선 가운데 가장 짧다.",
    "점점-3": "두 점에서 거리가 같은 점 가운데 가장 가까운 점이다.",
    "점점-4": "두 점에서 거리가 같은 점들을 모두 모은 직선이다.",
    "점점-5": "두 점의 중점이 중심이다. 이 원 위의 점에서 두 점을 보면 언제나 직각이다.",
    "점점-6": "중심과 원 위의 한 점이 정해지면 반지름이 정해져 원도 하나로 정해진다.",
    "점점-8": "두 점 사이를 같은 간격으로 나누는 점들이다.",
    "점점-9": "두 점까지의 거리의 비가 m:n인 점이다. 사이에 있으면 내분점, 바깥에 있으면 외분점이다.",
    "점점-10": "중심은 두 점의 수직이등분선 위에 있다. 반지름까지 정하면 많아야 둘이다.",
    "점선-1": "한 점을 지나고 선에 수직인 직선은 하나뿐이다.",
    "점선-2": "선 밖의 한 점을 지나고 선과 만나지 않는 직선은 하나뿐이다.",
    "점선-3": "선 위에서 이 점과 가장 가까운 점이다.",
    "점선-4": "점에서 선까지의 거리, 곧 수선의 길이가 반지름이다.",
    "점선-7": "선분의 길이를 그대로 반지름으로 옮긴다.",
    "점선-8": "한 점을 지나고 선과 주어진 각을 이루는 직선은 양쪽으로 기울어 둘이다. 직각이면 하나로 겹친다.",
    "점선-9": "중심은 점에서도 선에서도 반지름만큼 떨어져 있다.",
    "점선-10": "중심은 점에서 반지름만큼 떨어진 원과 선이 만나는 곳이다.",
    "점선-11": "점에서 그 거리만큼 떨어진 원과 선이 만나는 곳이다.",
    "점원-1": "접선은 접점에서 반지름과 직각이다. 점이 원 밖에 있으면 접선은 둘이고, 접점까지의 길이가 같다.",
    "점원-2": "접점에서는 반지름과 접선이 직각이다. 그래서 점과 중심을 지름의 양 끝으로 하는 원 위에 있다.",
    "점원-3": "두 점을 지나는 직선은 하나뿐이다. 이 직선은 원을 똑같이 둘로 나눈다.",
    "점원-4": "점과 중심을 지나는 직선이 원과 만나는 두 곳이다.",
    "점원-5": "두 원이 접하면 중심 사이의 거리가 반지름의 합이거나 차다.",
    "점원-6": "중심에서 점까지의 거리가 반지름이 된다.",
    "점원-7": "반지름이 같으면 두 원은 합동이다.",
    "점원-9": "원을 한 바퀴 돌며 같은 각도로 나눈 점들이다. 고른 점까지 이으면 정n각형이 된다.",
    "점원-10": "점에서 그 거리만큼 떨어진 원과 고른 원이 만나는 곳이다.",
    "점원-11": "중심은 점에서 반지름만큼 떨어져 있고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "점원-12": "중심은 점에서 반지름만큼 떨어진 원과 고른 원이 만나는 곳이다.",
    "선선-1": "평행하지 않은 두 직선은 꼭 한 점에서 만난다.",
    "선선-2": "두 선에서 거리가 같은 점들을 모두 모은 직선이다. 둘이 나오고 서로 수직이다.",
    "선선-3": "두 평행선에서 거리가 같은 점들을 모두 모은 직선이다.",
    "선선-5": "만나는 두 선이면 사이의 각을, 평행한 두 선이면 사이의 간격을 똑같이 나눈다.",
    "선선-6": "중심은 두 선에서 모두 반지름만큼 떨어져 있다. 그래서 각의 이등분선 위에 있다.",
    "선선-7": "중심은 한 선 위에 있고, 다른 선에서 반지름만큼 떨어져 있다.",
    "선원-1": "직선과 원은 많아야 두 점에서 만난다. 중심에서 선까지의 거리가 반지름보다 짧으면 둘이다.",
    "선원-2": "접점은 중심을 지나는 수선이 원과 만나는 두 곳이다.",
    "선원-3": "접점은 중심을 지나는 평행선이 원과 만나는 두 곳이다.",
    "선원-4": "중심에서 선에 내린 수선이다. 선이 원을 자르면 잘린 현을 똑같이 둘로 나눈다.",
    "선원-5": "중심을 지나고 선과 만나지 않는 직선은 하나뿐이다.",
    "선원-6": "중심에서 선까지의 거리가 반지름이 된다.",
    "선원-8": "접점에서 반지름과 직각이면서 선과 주어진 각을 이룬다.",
    "선원-9": "중심은 선에서 반지름만큼 떨어져 있고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "선원-10": "중심은 선 위에 있고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "선원-11": "중심은 고른 원 위에 있고, 선에서 반지름만큼 떨어져 있다.",
    "원원-1": "서로 다른 두 원은 많아야 두 점에서 만난다.",
    "원원-2": "두 원에 함께 접하는 직선이다. 두 원이 서로 떨어져 있으면 넷이다.",
    "원원-3": "두 원의 공통현을 늘린 직선이다. 두 중심을 잇는 직선과 수직으로 만난다.",
    "원원-4": "두 중심을 지나는 직선은 두 원을 함께 똑같이 둘로 나눈다.",
    "원원-5": "접선은 접점에서 반지름과 직각이다. 한 중심에서 다른 원에 그은 두 접선은 길이가 같다.",
    "원원-6": "두 원이 접하면 중심 사이의 거리가 반지름의 합이거나 차다.",
    "원원-7": "두 원에 접하는 원의 중심은 각 중심에서 반지름의 합이나 차만큼 떨어져 있다.",
    "원원-8": "중심은 한 원 위에 있고, 다른 원의 중심에서 반지름의 합이나 차만큼 떨어져 있다.",
    "점점점-1": "중심은 세 점에서 거리가 같은 한 곳뿐이다. 그래서 원도 하나뿐이다.",
    "점점점-14": "세 점을 지나는 원에서, 세 점을 모두 담는 가장 짧은 부분이다.",
    "점점점-15": "세 점을 지나는 원은 하나지만, 어느 점이 가운데냐에 따라 호는 셋이다.",
    "점점점-2": "한 직선 위에 있지 않은 세 점은 삼각형 하나를 정한다.",
    "점점점-12": "두 점 사이의 거리를 그대로 반지름으로 옮긴다. 컴퍼스로 길이를 재어 옮기는 것과 같다.",
    "점점선-1": "중심은 두 점의 수직이등분선 위에 있고, 점까지의 거리와 선까지의 거리가 같다.",
    "점점선-2": "중심은 두 점의 수직이등분선과 선이 만나는 곳이다.",
    "점점원-1": "중심은 두 점의 수직이등분선 위에 있고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "점점원-2": "중심은 두 점의 수직이등분선과 고른 원이 만나는 곳이다.",
    "점선선-1": "중심은 두 선에서 거리가 같고, 점까지의 거리도 그와 같다.",
    "점선선-2": "중심은 한 선 위에 있고, 점까지의 거리와 다른 선까지의 거리가 같다.",
    "점선원-1": "중심에서 점과 선까지의 거리가 같고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "점선원-2": "중심은 선 위에 있고 점까지의 거리가 반지름이다. 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "점원원-1": "중심에서 점까지의 거리가 반지름이고, 두 원의 중심까지의 거리는 반지름의 합이거나 차다.",
    "선선선-4": "세 선에서 거리가 같은 점이다. 세 선이 삼각형을 이루면 안에 하나(내심), 밖에 셋(방심)이 있다.",
    "선선선-1": "중심은 세 선에서 거리가 같은 곳, 곧 각의 이등분선들이 만나는 곳이다. 세 선이 삼각형을 이루면 넷이다.",
    "선선선-2": "중심은 한 선이 나머지 두 선의 각의 이등분선과 만나는 곳이다.",
    "선선선-3": "세 선이 둘씩 만나는 세 점이 꼭짓점이 된다.",
    "선선원-1": "중심은 두 선에서 거리가 같고, 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "선선원-2": "중심은 두 선의 각의 이등분선이 고른 원과 만나는 곳이다.",
    "선선원-3": "중심은 한 선 위에 있고 다른 선까지의 거리가 반지름이다. 두 중심 사이의 거리는 반지름의 합이거나 차다.",
    "선원원-1": "중심에서 선까지의 거리가 반지름이고, 두 원의 중심까지의 거리는 반지름의 합이거나 차다.",
    "선원원-2": "중심은 선 위에 있고, 두 원의 중심까지의 거리는 반지름의 합이거나 차다.",
    "원원원-1": "세 원의 중심까지의 거리가 모두 반지름의 합이거나 차다. 많으면 여덟 개까지 나온다.",
    "1-13": "선분과 길이가 같고 직각인 두 변이다. 바깥쪽 두 끝을 이으면 정사각형이 된다.",
    "1-14": "고른 점을 가로와 세로로 정한 만큼 옮긴 자리다. 같은 방향과 거리로 되풀이하면 점들이 한 직선 위에 같은 간격으로 놓인다."
  };
  for (const o of ops) o.fact = WHY[o.id] || '';

  const byId = Object.fromEntries(ops.map(o => [o.id, o]));
  const rank = { P: 0, L: 1, S: 1, C: 2 }, key = { P: 'P', L: 'L', S: 'L', C: 'C' };
  /* 고른 순서를 없앤다: 종류 → 만든 순서 */
  const canon = objs => [...objs].sort((a, b) => rank[a.t] - rank[b.t] || (a.id ?? 0) - (b.id ?? 0));
  const opsFor = objs => {
    if (objs.length === 1) { const t = objs[0].t; return ops.filter(o => !o.old && (o.kinds === '*' || o.kinds === t || ('XS'.includes(o.kinds) && isLine(objs[0])))); }
    const k = objs.map(o => key[o.t]).join('');
    return ops.filter(o => !o.old && o.kinds === k && k.length > 1);
  };
  const checkInput = (o, v) => {
    for (const f of o.input) {
      const x = v[f.key];
      if (typeof x !== 'number' || !isFinite(x)) return `${jo(f.label.replace(/\(.*\)| n$/, ''), '을/를')} 숫자로 넣어 주세요.`;
      if (f.int && (x % 1 || x < f.min || x > f.max)) return `${f.min}부터 ${f.max}까지의 자연수를 넣어 주세요.`;
      if (!f.any && x <= 0) return `${jo(f.label, '은/는')} 0보다 커야 해요.`;
    }
    return null;
  };
  /* 결과: {slots:[도형|null], bad:null|{kind,msg,who}} — bad는 하나도 만들 수 없을 때의 이유 */
  const evaluate = (o, objs, v = {}) => {
    if (o.kinds === 'S' || o.id === '점선-7') objs = objs.map(x => isLine(x) ? segOf(x) || x : x);
    const n = objs.length, fail = (kind, msg, who) => ({ slots: [], bad: { kind, msg, who: (who || objs.map((_, i) => i)).map(i => objs[i].id) } });
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = objs[i], b = objs[j];
      if (same(a, b)) return fail('이미 있음', `${jo(nm(a), '과/와')} ${jo(nm(b), '이/가')} 같은 자리에 겹쳐 있어요.`, [i, j]);
      if (collin(a, b)) return fail('무수히 많음', `${jo(nm(a), '과/와')} ${jo(nm(b), '이/가')} 한 직선 위에 있어서 하나로 정해지지 않아요.`, [i, j]);
    }
    if (o.kinds === 'S' && objs[0].t !== 'S') return fail('조건이 안 맞음', `${jo(nm(objs[0]), '은/는')} ${objs[0].r ? '한쪽 끝이' : '끝이'} 없어요. 양 끝이 있는 선분이어야 해요.`);
    const inp = checkInput(o, v);
    if (inp) return fail('조건이 안 맞음', inp, []);
    const raw = o.run(objs, v), seen = [];
    let self = false;
    const slots = raw.map(g => {
      if (!g || g.t === 'T' && !g.s.every(s => len(s) > EPS)) return null;
      if (objs.some(x => same(g, x) || (g.t === 'L' && x.t === 'S' && o.id !== '1-8' && collin(g, x)))) { self = true; return null; }
      if (!o.arcs && seen.some(x => same(x, g))) return null;
      seen.push(g); return g;
    });
    if (seen.length) return { slots, raw, bad: null };
    if (raw.inf) { const w = o.why && o.why(objs, v); return w && w[0] === '무수히 많음' ? { raw, ...fail(...w) } : { raw, ...fail('무수히 많음', '조건에 맞는 것이 무수히 많아 하나로 정해지지 않아요.') }; }
    const w = o.why && o.why(objs, v);
    return { raw, ...(w ? fail(...w) : self ? fail('이미 있음', '결과가 고른 것과 똑같아요.') : fail('없음', FIT)) };
  };
  /* ───── 키보드로 친 숫자 ─────
     앞 글자가 숫자의 뜻을 정한다: r 반지름 · d 거리 · < 각도 · / 등분. 쉼표는 언제나 좌표, *는 언제나 개수.
     글자가 없으면 가능한 뜻을 모두 찾는다. 소수점이 있으면(2.도) 실수라서 등분은 아니다 */
  const read = text => {
    const t = text.replace(/\s/g, '').replace(/−/g, '-').replace(/^[Rㄱ]/, 'r').replace(/^[Dㅇ]/, 'd').replace(/^[∠＜]/, '<').replace(/[×xX]/g, '*'), num = '-?(?:\\d+\\.?\\d*|\\.\\d+)', is = r => new RegExp(`^${r}$`).exec(t);
    const kind = { r: 'r', d: 'd', '<': 'a', '/': 'n', '': 'num' };
    let m;
    if (m = is(`(${num}),(${num})(?:\\*(${num}))?`)) return { k: 'xy', x: +m[1], y: +m[2], ...(m[3] != null && { n: +m[3], nreal: m[3].includes('.') }) };
    if (is(`${num},${num},.*`)) return { k: 'xyn' };
    if (m = is(`([rd</]?)(${num})`)) return { k: kind[m[1]], v: +m[2], real: m[2].includes('.') };
    if (m = is(`([d<]?)(${num})\\*(${num})`)) return { k: kind[m[1]], v: +m[2], n: +m[3], nreal: m[3].includes('.') };
    if (/^[rd</]?(-|\.|-\.)?$/.test(t) || is(`${num},(-|\\.|-\\.)?`) || is(`[d<]?${num}\\*(-|\\.|-\\.)?`) || is(`${num},${num}\\*(-|\\.|-\\.)?`)) return { k: 'part' };
    return { k: 'bad' };
  };
  /* 같은 거리·각도로 여러 개. each는 자리마다 쓸 값과 자리 번호. 양쪽(both)은 grp가 같은 한쪽들과 겹쳐 보이지 않게 따로 본다 */
  const batch = (out, op, objs, title, sides, note = '') => {
    const grp = `${op.id}:${objs.map(o => o.id)}`, put = (dir, each, both) => {
      if (!each.length) return;
      const slots = each.map(e => op.run(objs, e.v)[e.slot]);
      if (slots.every(Boolean)) out.list.push({ op, objs, batch: true, both, grp, each, slots, note, name: title(each.length) + (dir ? ` · ${dir}` : '') });
    };
    const [a, b] = sides; if (!b) return put(a[0], a[1], false);
    const lines = e => e.map(x => op.run(objs, x.v)[x.slot]), A = lines(a[1]), B = lines(b[1]), rest = b[1].filter((_, i) => !A.some(g => same(g, B[i])));
    if (!rest.length) return put('', a[1], false);
    put(a[0], a[1], false); put(b[0], b[1], false); put('양쪽', [...a[1], ...rest], true);
  };
  const dirOf = (x, y) => abs(y) >= abs(x) - 1e-9 ? (y > 0 ? '위쪽' : '아래쪽') : x > 0 ? '오른쪽' : '왼쪽';
  const firstUp = s => ['아래쪽', '왼쪽'].includes(s[0][0]) ? [s[1], s[0]] : s;
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)), nice = x => +x.toFixed(10);
  /* 거리: 선만 → 평행선, 선 밖의 점과 함께 → 점이 있는 쪽 평행선, 선 위의 점 → 선을 따라 떨어진 점 */
  const distances = (out, p, lines, d, n, named) => {
    for (const l of lines) {
      const a = li(l), on = p && onL(l, p), w = on ? byId['점선-11'] : byId['1-3'], os = on ? [p, l] : [l], tag = named ? ` (${nm(l)})` : '';
      const res = w.run(os, { r: 1 }), from = on ? p : foot(a, a);
      let s = [0, 1].map(k => { const q = on ? res[k] : foot(from, res[k]); return [dirOf(q.x - from.x, q.y - from.y), times(n, i => ({ v: { r: nice(d * i) }, slot: k }))]; });
      if (p && !on) s = [['점이 있는 쪽', s[off(l, p) * off(l, foot(p, res[0])) > 0 ? 0 : 1][1]]]; else s = firstUp(s);
      batch(out, w, os, c => on ? `선을 따라 거리 ${d}씩 떨어진 점 ${c}개${tag}` : `간격 ${d}인 평행선 ${c}개`, s);
    }
  };
  /* 각도: 기준선(없으면 x축)에서 같은 각도씩. 180°를 돌아 겹치는 것은 뺀다 */
  const angles = (out, p, lines, a, n) => {
    for (const l of lines.length ? lines : [null]) {
      const op = byId[l ? '점선-8' : '1-2'], os = l ? [p, l] : [p], used = l && !onL(l, p) ? [] : [0], th = abs(a), ks = [];
      times(n, i => { const t = nice(th * i % 180); if (!used.some(u => abs(u - t) < 1e-7 || abs(abs(u - t) - 180) < 1e-7)) { used.push(t); ks.push(t); } });
      const base = l ? nm(l) : 'x축';
      if (!ks.length) { out.no.push({ name: `${a}° 간격 각도선 · 기준 ${base}`, kind: '이미 있음', msg: '이 각도로는 기준선과 겹쳐요.' }); continue; }
      const ccw = ['반시계', ks.map(t => ({ v: { a: t }, slot: 0 }))], cw = ['시계', ks.map(t => l ? { v: { a: t }, slot: 1 } : { v: { a: -t }, slot: 0 })];
      batch(out, op, os, c => `${th}° 간격 각도선 ${c}개 · 기준 ${base}`, a < 0 ? [cw, ccw] : [ccw, cw], ks.length < n ? `180°를 돌아 겹치는 것을 빼면 한 방향에 ${ks.length}개예요.` : '');
    }
  };
  /* 친 숫자의 가능한 뜻을 모두 찾는다. list: 만들 수 있는 뜻, no: 안 되는 뜻과 이유. all은 점만 골랐을 때 그 점이 놓인 선을 찾을 자리 */
  const typed = (objs, text, all = []) => {
    const q = read(text), out = { q, list: [], no: [], msg: '' };
    if (q.k === 'part') out.msg = /[*×xX]/.test(text) ? '* 뒤에 개수를 이어서 치세요.' : /,/.test(text) ? '쉼표 뒤에 y좌표를 이어서 치세요.' : '숫자를 이어서 치세요.';
    else if (q.k === 'bad') out.msg = '3, 2.5, /3, r3, d5*3, <30*3, 좌표 3,5처럼 치세요.';
    else if (q.k === 'xyn') out.msg = '개수는 3,2*5처럼 *를 붙여서 쳐 주세요.';
    else if (q.k === 'xy') {
      const w = byId['1-14'], one = objs.length === 1 && objs[0].t === 'P', no = msg => { out.no.push({ name: w.name, kind: '조건이 안 맞음', msg }); return out; };
      if (objs.length > 2) return no('이미 3개를 골라서 점을 더할 수 없어요. 선택을 풀고 치세요.');
      if (!one && q.n != null) return no('어디서부터 잴지 점을 하나만 골라 주세요.');
      if (!one) out.list.push({ xy: true, name: `점 (${q.x}, ${q.y})`, slots: [P(q.x, q.y)] });
      else {
        const nm1 = `${nm(objs[0])}에서 (${q.x}, ${q.y})`, v = { x: q.x, y: q.y }, r = evaluate(w, objs, v);
        if (r.bad) { out.no.push({ name: w.name, kind: r.bad.kind, msg: r.bad.msg }); return out; }
        if (q.n == null) out.list.push({ op: w, objs, v, rel: true, name: `${nm1}만큼 떨어진 점`, slots: r.slots });
        else if (q.nreal || q.n % 1 || q.n < 1 || q.n > 60) return no('개수는 1부터 60까지의 자연수로 넣어 주세요.');
        else { batch(out, w, objs, c => `${nm1}씩 이어진 점 ${c}개`, [['', times(q.n, i => ({ v: { x: nice(q.x * i), y: nice(q.y * i) }, slot: 0 }))]]); out.list.at(-1).rel = true; }
      }
    }
    if (out.msg || q.k === 'xy') return out;
    const ps = objs.filter(o => o.t === 'P'), ls = objs.filter(isLine), simple = objs.length === ps.length + ls.length && ps.length < 2 && ls.length < 2, p = simple ? ps[0] : null, own = simple ? ls[0] : null;
    const under = p && !own ? all.filter(l => onL(l, p)).filter((l, i, a) => !a.slice(0, i).some(x => collin(x, l))) : [], lines = own ? [own] : under, on = p && lines.some(l => onL(l, p));
    if (q.n != null) {
      if (!simple || !objs.length) { out.msg = '개수(*)는 선 하나나 점 하나, 또는 그 둘을 함께 골랐을 때 써요.'; return out; }
      const no = msg => { out.no.push({ name: '여러 개 만들기', kind: '조건이 안 맞음', msg }); return out; };
      if (q.nreal || q.n % 1 || q.n < 1 || q.n > 60) return no(`개수는 1부터 60까지의 자연수로 넣어 주세요.${q.nreal ? ' 소수점이 있으면 실수로 봐요.' : ''}`);
      const D = () => { if (q.v <= 0) out.no.push({ name: '같은 거리로 여러 개', kind: '조건이 안 맞음', msg: '거리는 0보다 커야 해요.' }); else if (!lines.length) { if (q.k === 'd') out.no.push({ name: '같은 거리로 여러 개', kind: '조건이 안 맞음', msg: `${jo(nm(p), '이/가')} 어느 선 위에도 없어서 따라갈 선이 없어요. 선도 함께 고르세요.` }); } else distances(out, p, lines, q.v, q.n, !own); };
      const A = () => { if (!p) { if (q.k === 'a') out.no.push({ name: '같은 각도로 여러 개', kind: '조건이 안 맞음', msg: '각도선이 지날 점이 없어요. 점도 함께 고르세요.' }); } else angles(out, p, lines, q.v, q.n); };
      if (q.k === 'd') D(); else if (q.k === 'a') A(); else if (on || !lines.length) { A(); D(); } else { D(); A(); }
      return out;
    }
    const kindOfField = f => f.int ? 'n' : /°/.test(f.label) ? 'a' : f.label === '거리' ? 'd' : 'r';
    const take = (op, os, tail = '') => {
      const f = op.input[0], v = { [f.key]: q.v }, name = f.int ? op.name.replace('n등분', `${q.v}등분`) : `${op.name} · ${f.label.replace('(°)', '')} ${q.v}${/°/.test(f.label) ? '°' : ''}${tail}`;
      if (f.int && q.real) return out.no.push({ name: op.name, kind: '조건이 안 맞음', msg: '소수점이 있으면 실수로 보아서, 등분하는 개수가 될 수 없어요.' });
      const r = evaluate(op, os, v);
      if (r.bad) out.no.push({ name, kind: r.bad.kind, msg: r.bad.msg }); else out.list.push({ op, objs: os, v, name, slots: r.slots });
    };
    const ask = k => q.k === 'num' || q.k === k;
    if (ask('a')) for (const l of under) take(byId['점선-8'], [p, l], ` · 기준 ${nm(l)}`);
    if (own && p && !on && ask('d') && q.v > 0) distances(out, p, lines, q.v, 1);
    for (const op of objs.length ? opsFor(objs).filter(o => o.input.length === 1) : []) if (ask(kindOfField(op.input[0]))) take(op, objs, op.id === '1-2' ? ' · 기준 x축' : '');
    if (q.v > 0 && ask('d')) for (const l of under) take(byId['점선-11'], [p, l], ` · ${nm(l)} 위`);
    if (!out.list.length && !out.no.length) out.msg = !objs.length ? '객체를 먼저 고르거나, 점의 좌표를 3,5처럼 치세요.' : { n: '고른 것에는 등분할 수 있는 것이 없어요.', r: '고른 것에는 반지름으로 만드는 것이 없어요.', d: '고른 것에는 거리로 만드는 것이 없어요.', a: own ? '각도선이 지날 점도 함께 고르세요.' : '고른 것에는 각도로 만드는 것이 없어요.' }[q.k] || '고른 것에는 숫자로 만드는 것이 없어요. 점의 좌표는 3,5처럼 치세요.';
    return out;
  };
  /* ───── 보이는 구간 ───── */
  const par1 = (g, p) => { if (g.t === 'C') return atan2(p.y - g.y, p.x - g.x); const l = li(g); return (p.x - l.x) * l.dx + (p.y - l.y) * l.dy; };
  const at1 = (g, t) => { if (g.t === 'C') return P(g.x + g.r * cos(t), g.y + g.r * sin(t)); const l = li(g); return P(l.x + t * l.dx, l.y + t * l.dy); };
  const uniq = ps => ps.filter((p, i) => !ps.slice(0, i).some(q => near(p, q)));
  /* 결과 위에 놓인 뜻이 있는 점: 고른 점, 선분의 끝, 접점, 중심, 수선의 발, 두 선의 교점 */
  const marks = (op, objs, g) => {
    const out = [], line = g.t === 'L', put = p => { if (p && (line ? abs(off(g, p)) < 1e-6 * (1 + hypot(p.x, p.y)) : abs(dist(g, p) - g.r) < 1e-6 * (1 + g.r))) out.push(P(p.x, p.y)); };
    for (const o of objs) {
      if (o.t === 'P') put(o);
      else if (o.t === 'C') {
        if (line) { put(o); const f = foot(o, g); if (abs(dist(f, o) - o.r) < 1e-6 * (1 + o.r)) put(f); if (op.id === '원원-3') CC(objs[0], objs[1]).forEach(put); }
        else { const d = dist(g, o); if (d > 1e-6 && (abs(d - g.r - o.r) < 1e-5 * (1 + g.r) || abs(d - abs(g.r - o.r)) < 1e-5 * (1 + g.r))) { const s = abs(d - g.r - o.r) < 1e-5 * (1 + g.r) || g.r > o.r ? 1 : -1; out.push(P(g.x + s * (o.x - g.x) / d * g.r, g.y + s * (o.y - g.y) / d * g.r)); } }
      } else {
        if (o.t === 'S' && !line) ends(o).forEach(put);
        if (line) { if (perp(g, o)) put(LL(g, o)[0]); } else { const f = foot(g, o); if (abs(dist(f, g) - g.r) < 1e-5 * (1 + g.r)) out.push(f); }
      }
    }
    if (line) {
      const ls = objs.filter(isLine), ps = objs.filter(o => o.t === 'P');
      for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) put(LL(ls[i], ls[j])[0]);
      if (op.id === '점점점-4' || op.id === '점점점-6') ps.forEach((p, i) => { const l = thru(ps[(i + 1) % 3], ps[(i + 2) % 3]); if (l && abs(off(g, p)) < 1e-6) { const q = LL(g, l)[0]; if (q && (op.id === '점점점-6' || within(S(ps[(i + 1) % 3], ps[(i + 2) % 3]), q))) out.push(q); } });
    }
    return uniq(out);
  };
  const spread = objs => {
    const b = objs.flatMap(o => o.t === 'P' ? [o] : o.t === 'S' ? ends(o) : o.t === 'C' ? [P(o.x - o.r, o.y - o.r), P(o.x + o.r, o.y + o.r)] : o.r && isFinite(o.r[0] + o.r[1]) ? [at1(o, o.r[0]), at1(o, o.r[1])] : []);
    if (!b.length) return { c: P(objs[0].x, objs[0].y), d: 4 };
    const m = k => [Math.min(...b.map(p => p[k])), Math.max(...b.map(p => p[k]))], [a, c] = m('x'), [e, f] = m('y');
    return { c: P((a + c) / 2, (e + f) / 2), d: hypot(c - a, f - e) };
  };
  /* ───── 새 선분의 길이는 고른 선과 같게 ─────
     고른 선의 양 끝(없으면 null). ex는 만들 때의 구간을 기억해 둔 것 */
  const exOf = l => l.ex || (l.t === 'S' && !l.full ? ends(l) : l.t === 'L' && l.r ? l.r.map(t => isFinite(t) ? at1(l, t) : null) : [null, null]);
  /* 선 위의 점 c에서 잰 양 끝까지의 거리 */
  const reach = (l, c) => { const t = par1(l, c), [a, b] = exOf(l); return [a ? par1(l, a) - t : -Infinity, b ? par1(l, b) - t : Infinity]; };
  const slide = ([a, b]) => a > 0 ? [0, b - a] : b < 0 ? [a - b, 0] : [a, b];
  const sized = (op, objs, g) => {
    const ls = objs.filter(isLine), l = ls[0], p = objs.find(o => o.t === 'P'), c = objs.find(o => o.t === 'C'); if (!l) return null;
    const G0 = li(g), way = m => { m = li(m); return m.dx * G0.dx + m.dy * G0.dy >= -1e-9 ? 1 : -1; };
    const lay = ([a, b], at, w) => { const t = par1(g, at); return w > 0 ? [t + a, t + b] : [t - b, t - a]; };
    const side = q => lay(slide(reach(l, q)), q, way(l));
    switch (op.id) {
      case '1-3': return lay(reach(l, at1(l, 0)), at1(l, 0), way(l));
      case '점선-2': return side(p);
      case '선원-5': return side(c);
      case '선원-2': return side(foot(c, g));
      case '점선-8': return lay(slide(reach(l, p)), p, 1);
      case '점선-1': return onL(l, p) ? lay(slide(reach(l, p)), p, 1) : null;
      case '선원-4': return onL(l, c) ? lay(slide(reach(l, c)), c, 1) : null;
      case '선원-8': { const [a, b] = reach(l, c), h = (b - a) / 2, t = par1(g, foot(c, g)); return [t - h, t + h]; }
      case '선선-2': case '선선-3': case '선선-5': {
        const m = ls[1], [x] = LL(l, m);
        if (x) { const u = reach(l, x), w = reach(m, x), n = r => r.filter(t => !isFinite(t)).length, second = n(w) - n(u) || (n(u) ? 0 : w[1] - w[0] - u[1] + u[0]); return second > 1e-7 ? lay(w, x, way(m)) : lay(u, x, way(l)); }
        const u = exOf(l); let w = exOf(m); const A = li(l), B = li(m); if (A.dx * B.dx + A.dy * B.dy < 0) w = [w[1], w[0]];
        const k = off(l, at1(g, 0)) / off(l, at1(m, 0)), e = u.map((q, i) => q && w[i] ? par1(g, P(q.x + k * (w[i].x - q.x), q.y + k * (w[i].y - q.y))) : null);
        const r = way(l) > 0 ? e : [e[1], e[0]]; return [r[0] ?? -Infinity, r[1] ?? Infinity];
      }
    }
    return null;
  };
  /* 만든 직선은 선분으로, 원은 호로 보이게 처음 구간을 정한다. early는 이 길이 규칙이 생기기 전에 그린 것 */
  const dress = (op, objs, g, early) => {
    if (g.t === 'L' && !early) {
      if (op.inf) { const h = (objs.length > 1 ? dist(objs[0], objs[1]) : len(segOf(objs[0]))) / 2; return { ...g, r: [-h, h] }; }
      const r = sized(op, objs, g);
      if (r) return isFinite(r[0]) || isFinite(r[1]) ? { ...g, r: r[0] < r[1] ? r : [r[1], r[0]], own: true } : g;
    }
    if (g.t !== 'L' && g.t !== 'C' || op.arcs) return g;
    const ms = marks(op, objs, g), keep = { ...(g.lab && { lab: g.lab }), ...(g.ext && { ext: g.ext }) };
    if (g.t === 'L') {
      const ts = ms.map(p => par1(g, p)).sort((a, b) => a - b);
      if (ts.length > 1) return { ...S(at1(g, ts[0]), at1(g, ts.at(-1))), ...keep };
      const s = spread(objs), c = ts.length ? ts[0] : par1(g, s.c), h = Math.max(1.5, Math.min(60, s.d * .6));
      return { ...g, r: [c - h, c + h] };
    }
    if (!ms.length) return g;
    const as = ms.map(p => norm(par1(g, p))).sort((a, b) => a - b);
    /* 한 점이 중심인 원은 지름인 원처럼 반원. 전에 그린 것은 짧은 호 그대로 */
    if (as.length === 1) return { ...g, arc: op.id === '점점-6' && !early ? [as[0] - PI / 2, PI] : [as[0] - PI / 6, PI / 3] };
    let best = 0, gap = -1;
    as.forEach((a, i) => { const w = norm(as[(i + 1) % as.length] - a); if (w > gap + 1e-7) { gap = w; best = i; } });
    return { ...g, arc: [as[(best + 1) % as.length], 2 * PI - gap] };
  };
  /* 끝을 가리키는 말: null 끝없음 · {d:0|1} 처음 구간의 끝 · {k} 고정한 값 · {c:id,i} 그 도형과의 i번째 교점 · {p:id} 그 점(또는 수선의 발) */
  const endAt = (raw, e, i, get) => {
    if (e === null) return { t: i ? Infinity : -Infinity };
    if ('k' in e) return { t: e.k, m: true };
    if (e.p) { const p = get(e.p); return p ? { t: par1(raw, p), m: true } : null; }
    if (e.c) { const c = get(e.c), p = c && meet(raw, c)[e.i]; return p ? { t: par1(raw, p), m: true } : null; }
    if (raw.t === 'S') return { t: e.d ? len(raw) : 0, m: true };
    if (raw.t === 'L') return { t: raw.r ? raw.r[e.d] : e.d ? Infinity : -Infinity };
    return raw.arc ? { t: raw.arc[0] + (e.d ? raw.arc[1] : 0), m: true } : null;
  };
  const ranged = (raw, rng, get) => {
    const [a, b] = rng.map((e, i) => endAt(raw, e, i, get));
    if (!a || !b) return raw;
    if (raw.t === 'C') { const w = norm(b.t - a.t); return w < 1e-7 ? raw : { ...raw, arc: [a.t, w] }; }
    let [t, u] = a.t <= b.t ? [a, b] : [b, a];
    if (u.t - t.t < 1e-7) return raw;
    const l = li(raw), g = { t: 'L', x: l.x, y: l.y, dx: l.dx, dy: l.dy };
    return isFinite(t.t) && isFinite(u.t) && t.m && u.m ? S(at1(raw, t.t), at1(raw, u.t)) : { ...g, r: [t.t, u.t] };
  };
  const widen = g => { if (g.t === 'S') return { ...g, full: true }; const { r, arc, ...x } = g; return g.t === 'C' ? { ...x, r } : x; };
  /* 후보로 보일 모양 */
  const look = (op, objs, g) => { const x = dress(op, objs, g); return op.inf || op.whole ? widen(x) : x; };
  /* 늘려 놓은 선분은 직선으로 다룬다 */
  /* 중심이 한 선 위인 원을 대칭으로 작도하는 길. 원이 나오는 선마다 하나씩 [이름, 길, 항목, 그 선] */
  const ways = (id, objs) => {
    const line = id === '점선선-2', [p, ...q] = canon(objs), r = evaluate(byId[id], [p, ...q], {}), P = nm(p); if (r.bad) return [];
    const has = (a, b) => r.slots.some(c => c && onL(a, c) && (!line || abs(abs(off(b, c)) - c.r) < 1e-6 * Math.max(1, c.r)));
    return (line ? [q, [q[1], q[0]]] : [q]).filter(([a, b]) => has(a, b)).map(([a, b]) => {
      const A = nm(a), B = nm(b), stay = `${jo(P, '은/는')} ${A} 위에 있어 대칭해도 제자리예요. 대신 `;
      return [`중심이 ${A} 위이고, ${jo(P, '을/를')} 지나고 ${B}에 접하는 원`,
        !onL(a, p) ? `편집의 대칭으로 ${jo(P, '을/를')} ${A}에 대칭한 점을 만들고, ${jo(P, '과/와')} 그 점과 ${jo(B, '을/를')} 고르세요. ${jo(A, '은/는')} 두 점의 수직이등분선이라, 두 점을 지나는 원의 중심은 모두 ${A} 위에 있어요.`
          : !line ? `${stay}${P}에서 ${A}에 수선을 긋고, ${jo(P, '과/와')} 그 수선과 ${jo(B, '을/를')} 고르세요. 중심이 ${A} 위이고 ${jo(P, '을/를')} 지나는 원은 모두 그 수선에 접해요.`
            : perp(a, b) ? `두 선의 교점을 만들고, 그 점과 ${jo(P, '을/를')} 고르세요. 두 선이 수직이라 중심이 ${A} 위인 원은 교점에서 ${B}에 접해요. 그래서 두 점이 지름의 양 끝이에요.`
              : `${stay}편집의 대칭으로 ${jo(B, '을/를')} ${A}에 대칭한 선을 만들고, ${jo(P, '과/와')} ${jo(B, '과/와')} 그 선을 고르세요. 두 선이 ${A}에 대해 대칭이라, ${A} 위의 점은 어디서나 두 선까지의 거리가 같아요.`, id, a];
    });
  };
  /* 접하는 원을 한 단계씩 작도하는 길(보조 설명). 지금 배치에 맞는 길 하나만, 단계마다 그림 하나.
     결과: {given 고른 것, why, far 그림 밖에 있는 점, frames:[{title, text, old 앞에서 그은 것, now 이번에 그리는 것, res 나오는 원, pts:[[이름, 점, 종류]], tag 선의 이름, own 그림의 크기를 따로 잡음, clip 나오는 원은 일부만 보임}]}
     점의 종류: g 고른 것, h 도움 점, c 중심 */
  const HOWTO = ['점선선-1', '점점선-1'];
  const howto = (id, objs, names = []) => {
    if (!HOWTO.includes(id)) return null;
    const os = canon(objs), r = evaluate(byId[id], os, {}), cs = r.slots.filter(Boolean).sort((a, b) => a.r - b.r); if (r.bad || !cs.length) return null;
    /* 도움 점의 이름은 이미 있는 이름과 겹치지 않게 */
    const used = new Set([...names, ...os.map(o => o.name)]), call = w => { const n = [w, ...'KRSTUVWXYZ'].find(x => !used.has(x)) || w + '″'; used.add(n); return n; };
    const ctr = c => P(c.x, c.y), C0 = ctr(cs[0]), C1 = cs[1] && ctr(cs[1]), seg = (a, b) => S(a, b), thru = (a, b) => L(a.x, a.y, b.x - a.x, b.y - a.y), turn = (p, l) => { l = li(l); return L(p.x, p.y, -l.dy, l.dx); }, along = (p, l) => { l = li(l); return L(p.x, p.y, l.dx, l.dy); };
    const pair = id === '점선선-1', p = os[0], A = p.name, q = pair ? null : os[1], ls = os.filter(isLine), gs = os.filter(o => o.t === 'P').map(o => [o.name, o, 'g']);
    const done = (why, frames, far = null) => ({ given: os, why, far, frames: frames.map(f => ({ old: [], now: [], res: [], tag: null, own: false, ...f, pts: [...gs, ...f.pts] })) });
    const big = cs[1] && cs[1].r > 4 * cs[0].r, second = (n, pts) => big ? pts : [...pts, [n, C1, 'c']], gone = n => big ? ` ${n}은 멀리 있어 그림에는 없어요.` : '';
    /* 닮음: 중심이 놓이는 선 m 위에 작은 원을 그리고, O에서 확대해 P를 지나게 한다 */
    const grow = (O, m, name, where, touch, one, why) => {
      const d = dist(O, C0), far = d > 7 * cs[0].r, f = far ? 1 - 2.4 * cs[0].r / d : .55, at = (z, k = f) => P(O.x + (z.x - O.x) * k, O.y + (z.y - O.y) * k), M = at(C0), small = C(M, cs[0].r * f), Q = at(p), Q1 = C1 && at(p, small.r / cs[1].r), F = foot(M, touch);
      const [o, mm, qq, cc] = ['O', 'M', 'Q', 'C'].map(call), q1 = qq + '′', c1 = cc + '′', T = nm(touch), flat = pair && onL(m, p), n = flat && call('N'), t = flat && call('T'), t1 = t + '′';
      const pO = far ? [] : [[o, O, 'h']], pM = [mm, M, 'h'], pQ = [qq, Q, 'h'], ray = flat ? m : far ? thru(O, p) : seg(O, at(p, 1.3)), base = one ? '' : ` ${c1}이 중심인 원이 하나 더 나와요.`;
      const first = { title: '작은 원 그리기', text: `${where(o)} ${name} 위에 아무 점 ${jo(mm, '을/를')} 잡고, ${T}에 수선을 내려 그 길이로 원을 그리세요. ${pair ? '두 선에 접해요' : `${T}에 접해요`}.${flat ? ` 수선이 닿은 점이 ${n}이에요.` : ''}`, old: [m], now: [seg(M, F), small], pts: [...pO, pM, ...(flat ? [[n, F, 'h']] : [])], tag: [name, m] };
      const find = { title: `${qq} 찾기`, old: flat ? [] : [m], now: [ray], pts: [...pO, pM, pQ, ...(Q1 ? [[q1, Q1, 'h']] : []), ...(flat ? [[n, F, 'h']] : [])], text: one ? `직선 ${o}${jo(A, '이/가')} 작은 원과 만나는 점 가운데 ${jo(o, '이/가')} 아닌 것이 ${qq}예요.` : `${flat ? '이등분선이' : `직선 ${o}${jo(A, '이/가')}`} 작은 원과 만나는 ${Q1 ? `두 점이 ${jo(qq, '과/와')} ${q1}이에요` : `점이 ${qq}예요`}.` };
      find.old.push(small);
      const toobig = !one && !C1 ? ' 원이 하나 더 있지만, 너무 커서 작도판에는 나오지 않아요.' : '';
      if (flat) {
        const T0 = foot(C0, touch), T1 = C1 && foot(C1, touch), pN = [n, F, 'h'], vast = C1 && cs[1].r > 8 * cs[0].r; /* 직각이면 5.8배라, 8배까지는 이름을 줄이고 전체를 보인다 */
        return done(why(o, qq), [first, find,
          { title: '접점 찾기', text: `${A}에서 직선 ${qq}${n}에 평행한 선을 그어 ${jo(T, '과/와')} 만나는 점이 ${t}예요.`, old: [m, small], now: [seg(Q, F), seg(p, T0)], pts: [...pO, pM, pQ, pN, [t, T0, 'h']] },
          { title: '중심 찾기', text: `${t}에서 ${T}에 수선을 그으세요. 이등분선과 만나는 점 ${jo(cc, '이/가')} 중심이고, ${jo(cc + A, '이/가')} 반지름이에요.${toobig}`, old: [m, seg(p, T0)], now: [seg(T0, C0)], res: [cs[0]], pts: [...pO, [t, T0, 'h'], [cc, C0, 'c']] },
          ...(C1 ? [{ title: `${q1}으로 하면 다른 원`, text: `같은 방법으로 ${q1}${n}에 평행한 선을 긋고, ${T}에 닿은 점에서 수선을 세우면 두 번째 원이 나와요.${vast ? gone(c1) : ''}`, old: [m, small], now: [seg(Q1, F), vast ? thru(p, T1) : seg(p, T1), vast ? thru(T1, C1) : seg(T1, C1)], res: [cs[1]], own: true, clip: vast, pts: vast ? [...pO, pM, pN, [q1, Q1, 'h']] : [pN, [q1, Q1, 'h'], [t1, T1, 'h'], [c1, C1, 'c']] }] : [])], far ? o : null);
      }
      return done(why(o, qq), [first, find,
        { title: '평행선으로 중심 찾기', text: `${A}에서 ${mm}${qq}에 평행한 선을 그으세요. ${jo(name, '과/와')} 만나는 점 ${jo(cc, '이/가')} 중심이고, ${jo(cc + A, '이/가')} 반지름이에요.${toobig}`, old: [m, ray, small], now: [seg(M, Q), seg(p, C0)], res: [cs[0]], pts: [...pO, pM, pQ, [cc, C0, 'c']] },
        ...(C1 ? [{ title: `${q1}으로 하면 큰 원`, text: `같은 방법으로 두 번째 원이 나와요.${gone(c1)}`, old: [m, ray, small], now: [seg(M, Q1), big ? thru(p, C1) : seg(p, C1)], res: [cs[1]], own: true, clip: big, pts: second(c1, [...pO, pM, [q1, Q1, 'h']]) }] : [])], far ? o : null);
    };
    /* 중심이 놓이는 선이 고른 선과 평행해서 반지름이 먼저 정해지는 배치 */
    const level = (m, name, draw, gap, why) => {
      const cc = call('C'), c1 = cc + '′', ps = [[cc, C0, 'c'], ...(C1 ? [[c1, C1, 'c']] : [])], ring = C(p, cs[0].r);
      return done(why, [{ title: `${name} 긋기`, text: draw, now: [m], pts: [], tag: [name, m] },
        { title: '중심 찾기', text: `${jo(A, '을/를')} 중심으로, ${jo(gap, '을/를')} 반지름으로 하는 원을 그리세요. ${jo(name, '과/와')} 만나는 ${C1 ? `두 점 ${jo(cc, '과/와')} ${c1}이` : `점 ${jo(cc, '이/가')}`} 중심이에요.`, old: [m], now: [ring], pts: ps },
        { title: '원 그리기', text: `${C1 ? `${jo(cc, '과/와')} ${c1}에서` : `${cc}에서`} ${A}까지를 반지름으로 하는 원을 그리세요.`, old: [m], now: cs.map(c => seg(ctr(c), p)), res: cs, pts: ps }]);
    };
    /* 고른 점이 접점이라 중심이 그 점에서 세운 수선 위에 있는 배치 */
    const stand = (t, l, ms, name, why) => {
      const cc = call('C'), c1 = cc + '′', v = turn(t, l);
      return done(why, [{ title: '수선 긋기', text: `${t.name}에서 ${nm(l)}에 수선을 그으세요.`, now: [v], pts: [], tag: ['수선', v] },
        { title: '중심 찾기', text: `${name[0]} 그으세요. 수선과 만나는 점 ${jo(cc, '이/가')} 중심이고, ${jo(cc + t.name, '이/가')} 반지름이에요.`, old: [v], now: [ms[0]], res: [cs[0]], pts: [[cc, C0, 'c']], tag: [name[1], ms[0]] },
        ...(C1 ? [{ title: '다른 이등분선으로 하면 다른 원', text: `두 선이 이루는 다른 각의 이등분선을 그으면 두 번째 원이 나와요. 중심은 ${c1}이에요.`, old: [v], now: [ms[1]], res: [cs[1]], own: true, pts: [[c1, C1, 'c']], tag: [name[1], ms[1]] }] : [])]);
    };
    if (pair) {
      const [a, b] = ls, on = ls.find(l => onL(l, p));
      if (para(a, b)) return level(along(C0, a), '한가운데 평행선', `${jo(nm(a), '과/와')} ${nm(b)}의 한가운데에 평행선을 그으세요.`, '두 선 사이 거리의 절반', '두 평행선에 접하는 원은 반지름이 모두 두 선 사이 거리의 절반이에요.');
      const [O] = LL(a, b), m = thru(O, C0);
      if (on) return stand(p, on, [m, turn(O, m)], [`${jo(nm(a), '과/와')} ${jo(nm(b), '이/가')} 이루는 각의 이등분선을`, '이등분선'], `${jo(A, '이/가')} 접점이라 중심은 그 수선 위에 있고, 두 선에서 거리가 같으니 이등분선 위에도 있어요.`);
      return grow(O, m, '이등분선', o => `두 선의 교점이 ${o}예요. ${jo(A, '이/가')} 있는 쪽 각의 이등분선을 그으세요.`, a, false, (o, k) => `작은 원을 ${o}에서 확대하면 늘 두 선에 접해요. ${jo(k, '이/가')} ${A}에 올 때까지 확대한 것이 찾는 원이에요.`);
    }
    const [l] = ls, m = turn(mid(p, q), thru(p, q)), t = [p, q].find(x => onL(l, x)), AB = `${jo(A, '과/와')} ${q.name}의 수직이등분선을`;
    if (t) return stand(t, l, [m], [AB, '수직이등분선'], `${jo(t.name, '이/가')} 접점이라 중심은 그 수선 위에 있고, 두 점에서 거리가 같으니 수직이등분선 위에도 있어요.`);
    if (para(m, l)) return level(m, '수직이등분선', `${AB} 그으세요. ${jo(nm(l), '과/와')} 평행해요.`, '두 평행선 사이의 거리', `중심이 수직이등분선 위에 있으면 ${nm(l)}까지의 거리가 늘 같아서 반지름이 정해져요.`);
    return grow(LL(m, l)[0], m, '수직이등분선', o => `${AB} 그으세요. ${jo(nm(l), '과/와')} 만나는 점이 ${o}예요.`, l, perp(m, l), (o, k) => `작은 원을 ${o}에서 확대하면 늘 ${nm(l)}에 접해요. ${jo(k, '이/가')} ${A}에 올 때까지 확대한 것이 찾는 원이에요. 중심이 수직이등분선 위라 ${q.name}도 지나요.`);
  };
  const asSeen = g => { if (g.t !== 'S' || !g.full) return g; const l = li(g); return { t: 'L', seg: segOf(g), x: l.x, y: l.y, dx: l.dx, dy: l.dy, id: g.id, name: g.name }; };
  /* 지금 보이는 구간을 raw의 값으로 */
  const shown = (raw, g) => {
    if (g.t === 'C') return g.arc ? [g.arc[0], g.arc[0] + g.arc[1]] : null;
    if (g.t === 'S') return g.full ? [-Infinity, Infinity] : ends(g).map(p => par1(raw, p)).sort((a, b) => a - b);
    return g.r || [-Infinity, Infinity];
  };

  /* ───── 다듬기·끊기·합치기: 새 구간(끝 둘)을 돌려준다 ───── */
  const cuts = (raw, id, c, real) => meet(raw, c).map((p, i) => p && (!real || within(c, p)) ? { e: { c: id, i }, t: par1(raw, p), p } : null).filter(Boolean).filter((x, i, a) => !a.slice(0, i).some(y => near(x.p, y.p)));
  const trim = (raw, g, cur, at, cs) => {
    if (!cs.length) return null;
    const s = shown(raw, g), a = par1(raw, at);
    if (raw.t === 'C') {
      if (!s) {
        if (cs.length < 2) return null;
        const o = [...cs].sort((x, y) => norm(x.t - a) - norm(y.t - a));
        return [o.at(-1).e, o[0].e];
      }
      const c = [...cs].sort((x, y) => dist(x.p, at) - dist(y.p, at))[0], w = s[1] - s[0], k = norm(c.t - s[0]);
      if (k < 1e-7 || abs(k - w) < 1e-7 || 2 * PI - k < 1e-7) return null;
      if (k < w) return norm(a - s[0]) < k ? [cur[0], c.e] : [c.e, cur[1]];
      return k - w < 2 * PI - k ? [cur[0], c.e] : [c.e, cur[1]];
    }
    const c = [...cs].sort((x, y) => dist(x.p, at) - dist(y.p, at))[0];
    if (abs(c.t - s[0]) < 1e-7 || abs(c.t - s[1]) < 1e-7) return null;
    if (c.t < s[0]) return [c.e, cur[1]];
    if (c.t > s[1]) return [cur[0], c.e];
    return a < c.t ? [cur[0], c.e] : [c.e, cur[1]];
  };
  const pieces = (raw, g, cur, cs) => {
    const s = shown(raw, g);
    if (raw.t === 'C' && !s) { if (cs.length < 2) return null; const o = [...cs].sort((x, y) => norm(x.t) - norm(y.t)); return o.map((c, i) => [c.e, o[(i + 1) % o.length].e]); }
    const v = c => raw.t === 'C' ? norm(c.t - s[0]) : c.t, [lo, hi] = raw.t === 'C' ? [0, s[1] - s[0]] : s;
    const o = cs.filter(c => v(c) > lo + 1e-7 && v(c) < hi - 1e-7).sort((x, y) => v(x) - v(y));
    if (!o.length) return null;
    const e = [cur[0], ...o.map(c => c.e), cur[1]];
    return e.slice(1).map((x, i) => [e[i], x]);
  };
  const join = (raw, a, b) => {
    const s = shown(raw, a), u = shown(raw, b), k = t => isFinite(t) ? { k: t } : null;
    if (raw.t !== 'C') return [k(Math.min(s[0], u[0])), k(Math.max(s[1], u[1]))];
    if (!s || !u) return 'full';
    const w = s[1] - s[0], b0 = norm(u[0] - s[0]), bw = u[1] - u[0], iv = [[0, w], ...(b0 + bw <= 2 * PI ? [[b0, b0 + bw]] : [[b0, 2 * PI], [0, b0 + bw - 2 * PI]])].sort((x, y) => x[0] - y[0]), m = [];
    for (const v of iv) if (m.length && v[0] <= m.at(-1)[1] + 1e-7) m.at(-1)[1] = Math.max(m.at(-1)[1], v[1]); else m.push([...v]);
    const gaps = m.map((v, i) => [v[1], (i + 1 < m.length ? m[i + 1][0] : m[0][0] + 2 * PI) - v[1]]).filter(x => x[1] > 1e-7);
    if (!gaps.length) return 'full';
    const h = gaps.reduce((x, y) => y[1] > x[1] ? y : x);
    return [{ k: s[0] + h[0] + h[1] }, { k: s[0] + h[0] }];
  };
  const carrier = (a, b) => a.t === 'C' ? b.t === 'C' && near(a, b) && abs(a.r - b.r) < 1e-5 : b.t !== 'C' && b.t !== 'P' && collin(a, b);

  /* ───── 이동·회전·대칭: rf는 기준이 되는 도형, v.m은 몇 번째 복사인지 ───── */
  const turn = (c, a, b) => {
    const dir = o => o.t === 'P' ? atan2(o.y - c.y, o.x - c.x) : atan2(li(o).dy, li(o).dx);
    let d = dir(b) - dir(a);
    if (a.t === 'P' && b.t === 'P') return d;
    d = ((d % PI) + PI) % PI; return d > PI / 2 + 1e-9 ? d - PI : d;
  };
  const xform = (g, rf, v) => {
    const m = v.m || 1;
    const f = v.k === 't' ? q => move(q, m * (rf.length ? rf[1].x - rf[0].x : v.x), m * (rf.length ? rf[1].y - rf[0].y : v.y))
      : v.k === 'r' ? q => rot(q, rf[0], m * (rf.length > 1 ? turn(rf[0], rf[1], rf[2]) : deg(v.a))) : v.k === 'h' ? q => half(q, rf[0]) : q => flip(q, rf[0]);
    const h = f(g);
    if (g.t === 'S') return g.full ? { ...h, full: true } : h;
    if (g.t === 'L') return g.r ? { ...h, r: g.r } : h;
    if (g.t === 'C' && g.arc) { const [p, q] = [g.arc[0], g.arc[0] + g.arc[1]].map(t => par1(h, f(at1(g, t)))); return { ...h, arc: [v.k === 'm' ? q : p, g.arc[1]] }; }
    return h;
  };
  return { dress, look, sketch, ways, howto, HOWTO, segOf, NEXT, routes, LL, CC, LC, tangents, para, perp, flat, ranged, widen, asSeen, shown, cuts, trim, pieces, join, carrier, xform, turn, meet, par1, at1, norm, kindOf, endAt, ops, byId, canon, opsFor, evaluate, read, typed, same, li, len, dist, foot, ends, P, L, S, C, nm, jo, within, onL, onC, isLine, rot };
})();
if (typeof module !== 'undefined') module.exports = Geo;
