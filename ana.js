/* 해석: 고른 것에서 알 수 있는 것을 계산한다. 화면과 무관한 순수 계산만 담는다.
   결과: {groups:[{title, note, rows:[{k 이름, v 값, p:[점…] 작도판에 표시할 자리, how 만드는 길}]}], marks:[작도판에 겹쳐 그릴 것]}
   marks: {t:'seg',a,b,label} 점선과 값 · {t:'pt',p} 자리 · {t:'ang',c,a0,sw,label} 각
   관계(평행, 수직, 접함)는 화면의 어림값이 아니라 계산한 값으로 말한다. */
const Ana = (G => {
  const { hypot, abs, sqrt, atan2, cos, sin, PI } = Math, DEG = 180 / PI, { P, dist, nm, jo, kindOf } = G;
  const num = (x, d = 3) => { const s = String(+x.toFixed(d)); return (s === '-0' ? '0' : s).replace('-', '−'); };
  const deg = r => num(r * DEG, 2) + '°', pt = p => `(${num(p.x)}, ${num(p.y)})`, tiny = (x, s = 1) => abs(x) < 1e-7 * (1 + abs(s));
  const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2), row = (k, v, p, how) => ({ k, v, ...(p && { p: [].concat(p) }), ...(how && { how }) });
  const term = (m, x, first) => tiny(m - 1) ? `${first ? '' : '+ '}${x}` : tiny(m + 1) ? `${first ? '−' : '− '}${x}` : first ? num(m) + x : `${m < 0 ? '− ' : '+ '}${num(abs(m))}${x}`;
  const lineEq = l => { const { x, y, dx, dy } = G.li(l); if (tiny(dx)) return `x = ${num(x)}`; const m = dy / dx, n = y - m * x; if (tiny(m)) return `y = ${num(y)}`; return `y = ${term(m, 'x', true)}${tiny(n, m) ? '' : ` ${n < 0 ? '−' : '+'} ${num(abs(n))}`}`; };
  const slope = l => { const { dx, dy } = G.li(l); return tiny(dx) ? '없음 (세로선)' : num(dy / dx); };
  const sq = (v, a) => tiny(a) ? `${v}²` : `(${v} ${a < 0 ? '+' : '−'} ${num(abs(a))})²`;
  /* 보이는 쪽으로 푼 선: 끝이 둘이면 선분, 하나면 반직선 */
  const view = o => { if (o.t === 'P' || o.t === 'C') return o; const s = o.full ? null : G.segOf(o); return s ? { ...s, id: o.id, name: o.name } : G.asSeen(o); };
  const tilt = r => { const a = r * DEG; return ((a % 180) + 180) % 180; };

  const one = o => {
    const g = view(o);
    if (g.t === 'P') return [row('좌표', pt(g), g)];
    if (g.t === 'S') {
      const [a, b] = G.ends(g), dx = b.x - a.x, dy = b.y - a.y;
      return [row('길이', num(G.len(g))), row('Δx, Δy', `${num(dx)}, ${num(dy)}`), row('x축과 이루는 각', num(tilt(atan2(dy, dx)), 2) + '°'), row('기울기', slope(g)), row('방정식', lineEq(g)), row('양 끝점', `${pt(a)}, ${pt(b)}`, [a, b]), row('중점', pt(mid(a, b)), mid(a, b))];
    }
    if (g.t === 'L') {
      const l = G.li(g), r = g.r || [-Infinity, Infinity], ray = isFinite(r[0]) ? [r[0], 1] : isFinite(r[1]) ? [r[1], -1] : null, s = ray && G.at1(l, ray[0]);
      if (ray) return [row('시작점', pt(s), s), row('방향', deg(G.norm(atan2(l.dy * ray[1], l.dx * ray[1])))), row('기울기', slope(l)), row('방정식', lineEq(l))];
      const f = G.foot(P(0, 0), l), xs = tiny(l.dy) ? null : P(l.x - l.y * l.dx / l.dy, 0), ys = tiny(l.dx) ? null : P(0, l.y - l.x * l.dy / l.dx);
      return [row('지나는 점', pt(f), f), row('x축과 이루는 각', num(tilt(atan2(l.dy, l.dx)), 2) + '°'), row('기울기', slope(l)), row('방정식', lineEq(l)), row('x절편', xs ? num(xs.x) : '없음 (x축과 평행)', xs), row('y절편', ys ? num(ys.y) : '없음 (y축과 평행)', ys)];
    }
    const c = P(g.x, g.y);
    if (!g.arc) return [row('중심', pt(c), c), row('반지름', num(g.r)), row('지름', num(2 * g.r)), row('둘레', num(2 * PI * g.r)), row('넓이', num(PI * g.r * g.r)), row('방정식', `${sq('x', g.x)} + ${sq('y', g.y)} = ${num(g.r * g.r)}`)];
    const [a0, w] = g.arc, a = G.at1(g, a0), b = G.at1(g, a0 + w), m = G.at1(g, a0 + w / 2);
    return [row('중심', pt(c), c), row('반지름', num(g.r)), row('시작 각도, 끝 각도', `${deg(G.norm(a0))}, ${deg(G.norm(a0 + w))}`), row('중심각', deg(w)), row('호의 길이', num(g.r * w)), row('현의 길이', num(dist(a, b))), row('부채꼴 넓이', num(g.r * g.r * w / 2)), row('양 끝점', `${pt(a)}, ${pt(b)}`, [a, b]), row('호의 중점', pt(m), m)];
  };

  /* 만나는 곳이 보이는 부분 밖이면 그렇게 적는다 */
  const where = (os, p) => { const out = os.filter(o => o.t !== 'P' && !G.within(o, p)); return out.length ? ` · ${out.map(o => nm(o)).join(', ')}의 ${out.every(o => o.t === 'C') ? '호 밖' : '연장선 위'}` : ''; };
  const hits = (os, ps) => ps.filter(Boolean).map((p, i, a) => row(a.length > 1 ? `교점 ${i + 1}` : '교점', pt(p) + where(os, p), p));
  const pts = ps => ps.filter(Boolean).map(p => ({ t: 'pt', p: P(p.x, p.y) }));

  /* 두 객체의 관계. 점 → 선 → 원 순서로 들어온다 */
  const two = (a0, b0) => {
    const a = view(a0), b = view(b0), os = [a, b], k = os.map(o => o.t === 'P' ? 'P' : o.t === 'C' ? 'C' : 'L').join(''), arc = os.some(o => o.t === 'C' && o.arc) ? '호는 그 호가 놓인 원으로 보고 계산해요.' : '';
    if (k === 'PP') {
      const d = dist(a, b), m = mid(a, b); if (tiny(d)) return { rows: [row('위치 관계', '같은 자리에 있음')], marks: [] };
      return { rows: [row('거리', num(d)), row('Δx, Δy', `${num(b.x - a.x)}, ${num(b.y - a.y)}`), row(`${a.name}에서 ${b.name}의 방향`, deg(G.norm(atan2(b.y - a.y, b.x - a.x)))), row('중점', pt(m), m)], marks: [{ t: 'seg', a, b, label: num(d) }] };
    }
    if (k === 'PL') {
      const f = G.foot(a, b), d = dist(a, f), on = tiny(d, hypot(a.x, a.y)), ext = !G.within(b, f), rows = [row('위치 관계', on ? (ext ? '선의 연장선 위에 있음' : '선 위에 있음') : '선 밖에 있음'), row('수직 거리', num(on ? 0 : d))];
      const marks = on ? pts([f]) : [{ t: 'seg', a, b: f, label: num(d) }, ...pts([f])];
      if (b.t === 'S' || b.r) { const es = b.t === 'S' ? G.ends(b) : b.r.filter(isFinite).map(t => G.at1(b, t)), n = ext ? es.reduce((p, q) => dist(p, a) <= dist(q, a) ? p : q) : f; rows.push(row(`${kindOf(b)}까지 최단 거리`, num(dist(a, n)), n)); }
      rows.push(row('수선의 발', pt(f) + (ext ? ' · 연장선 위' : ''), f)); return { rows, marks };
    }
    if (k === 'PC') {
      const d = dist(a, b), e = d - b.r, on = tiny(e, b.r), cen = tiny(d), rows = [row('위치 관계', cen ? '원의 중심에 있음' : on ? '원 위에 있음' : e < 0 ? '원 안에 있음' : '원 밖에 있음'), row('중심까지 거리', num(d), P(b.x, b.y)), row('원까지 거리', num(on ? 0 : abs(e)))], marks = [];
      if (!on && e > 0) { rows.push(row('접선의 길이', num(sqrt(d * d - b.r * b.r)))); marks.push(...pts(G.tangents(a, b).map(l => l && P(l.x, l.y)))); }
      if (cen) rows.push(row('가장 가까운 점', '원 위의 모든 점이 같은 거리'));
      else { const n = P(b.x + (a.x - b.x) / d * b.r, b.y + (a.y - b.y) / d * b.r); rows.push(row('가장 가까운 점', pt(n) + where([b], n), n)); if (!on) marks.push({ t: 'seg', a, b: n, label: num(abs(e)) }); }
      return { rows, marks, note: arc };
    }
    if (k === 'LL') {
      const u = G.li(a), w = G.li(b), par = G.para(a, b);
      if (par) { const p = a.t === 'S' ? mid(...G.ends(a)) : b.t === 'S' ? G.foot(mid(...G.ends(b)), a) : P(u.x, u.y), f = G.foot(p, b), d = dist(p, f); if (tiny(d, hypot(p.x, p.y))) return { rows: [row('위치 관계', '같은 직선 위에 있음')], marks: [] }; return { rows: [row('위치 관계', '평행'), row('두 선 사이 거리', num(d))], marks: [{ t: 'seg', a: p, b: f, label: num(d) }] }; }
      const c = abs(u.dx * w.dx + u.dy * w.dy), th = Math.acos(Math.min(1, c)), [p] = G.LL(a, b), per = G.perp(a, b);
      /* 두 선의 보이는 쪽 사이에 각을 그린다 */
      const ray = o => { const l = G.li(o), t = G.par1(l, p), [x, y] = o.t === 'S' ? [G.par1(l, G.ends(o)[0]), G.par1(l, G.ends(o)[1])] : o.r || [-Infinity, Infinity]; return (Math.max(x, y) - t >= t - Math.min(x, y) ? 1 : -1) * 1; };
      const A = ray(a), a1 = atan2(u.dy * A, u.dx * A), a2 = [1, -1].map(s => atan2(w.dy * s, w.dx * s)).find(t => { const d = G.norm(t - a1); return Math.min(d, 2 * PI - d) <= PI / 2 + 1e-9; }), d = G.norm(a2 - a1), st = d <= PI ? a1 : a2;
      return { rows: [row('위치 관계', per ? '수직으로 만남' : '한 점에서 만남'), row('사잇각', per ? '90°' : `${deg(th)} (다른 쪽 ${num(180 - +(th * DEG).toFixed(2), 2)}°)`), ...hits(os, [p])], marks: [{ t: 'ang', c: p, a0: st, sw: per ? PI / 2 : th, label: per ? '90°' : deg(th), right: per }, ...pts([p])] };
    }
    if (k === 'LC') {
      const f = G.foot(b, a), d = dist(b, f), ps = G.LC(a, b).filter(Boolean), tan = tiny(d - b.r, b.r), c = P(b.x, b.y), zero = tiny(d);
      const rows = [row('위치 관계', tan ? '접함' : ps.length > 1 ? '두 점에서 만남' : '만나지 않음'), row('중심에서 직선까지 거리', num(zero ? 0 : d), f)], ks = tan ? [f] : ps;
      if (tan) rows.push(row('접점', pt(f) + where(os, f), f)); else rows.push(...hits(os, ps)); if (!tan && ps.length > 1) rows.push(row('현의 길이', num(dist(ps[0], ps[1]))));
      return { rows, marks: [...(zero ? [] : [{ t: 'seg', a: c, b: f, label: num(d) }]), ...pts(ks)], note: arc };
    }
    const d = dist(a, b), R = Math.max(a.r, b.r), r = Math.min(a.r, b.r), s = 1 + R, same = tiny(d, s), out = tiny(d - R - r, s), inn = tiny(d - R + r, s), ps = G.CC(a, b).filter(Boolean);
    const rel = same ? (tiny(R - r, s) ? '일치 (같은 원)' : '동심원 (중심이 같음)') : out ? '외접 (밖에서 접함)' : inn ? '내접 (안에서 접함)' : d > R + r ? '분리 (서로 떨어져 있음)' : d < R - r ? '한 원이 다른 원 안에 있음' : '두 점에서 만남';
    const ca = P(a.x, a.y), cb = P(b.x, b.y), rows = [row('위치 관계', rel), row('중심 사이 거리', num(same ? 0 : d))], meets = !same && !out && !inn && d < R + r && d > R - r; let ks = [];
    if (out || (inn && !same)) { const [big, sm] = a.r >= b.r ? [a, b] : [b, a], q = P(big.x + (sm.x - big.x) / d * big.r, big.y + (sm.y - big.y) / d * big.r); ks = [q]; rows.push(row('접점', pt(q) + where(os, q), q)); }
    if (meets) { ks = ps; rows.push(...hits(os, ps)); if (ps.length > 1) rows.push(row('공통현의 길이', num(dist(ps[0], ps[1])))); }
    return { rows, marks: [...(same ? [] : [{ t: 'seg', a: ca, b: cb, label: num(d) }]), ...pts(ks)], note: arc };
  };

  /* 세 꼭짓점의 삼각형. ns는 꼭짓점을 부르는 말 */
  const triangle = (vs, ns) => {
    const [A, B, C] = vs, a = dist(B, C), b = dist(C, A), c = dist(A, B), S = abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2, p = a + b + c, L = [a, b, c];
    const angs = L.map((x, i) => { const y = L[(i + 1) % 3], z = L[(i + 2) % 3]; return Math.acos(Math.max(-1, Math.min(1, (y * y + z * z - x * x) / (2 * y * z)))); });
    const D = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y)), q = v => v.x * v.x + v.y * v.y;
    const O = P((q(A) * (B.y - C.y) + q(B) * (C.y - A.y) + q(C) * (A.y - B.y)) / D, (q(A) * (C.x - B.x) + q(B) * (A.x - C.x) + q(C) * (B.x - A.x)) / D), I = P((a * A.x + b * B.x + c * C.x) / p, (a * A.y + b * B.y + c * C.y) / p), M = P((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3), H = P(3 * M.x - 2 * O.x, 3 * M.y - 2 * O.y);
    return {
      rows: [...[[0, 1, c], [1, 2, a], [2, 0, b]].map(([i, j, x]) => row(`변 ${ns[i]}${ns[j].length > 1 ? ', ' : ''}${ns[j]}`, num(x))), ...angs.map((t, i) => row(`각 ${ns[i]}`, deg(t), vs[i])), row('둘레', num(p)), row('넓이', num(S)),
        row('무게중심', pt(M), M, '중선 두 개의 교점이에요.'), row('외심', pt(O), O, '두 변의 수직이등분선의 교점이에요.'), row('외접원의 반지름', num(dist(O, A))), row('내심', pt(I), I, '각의 이등분선 두 개의 교점이에요.'), row('내접원의 반지름', num(2 * S / p)), row('수심', pt(H), H, '꼭짓점에서 맞은편 변에 그은 수선 두 개의 교점이에요.')],
      marks: [[A, B, c], [B, C, a], [C, A, b]].map(([a, b, x]) => ({ t: 'seg', a, b, label: num(x) })),
    };
  };
  const title = (a, b) => `${jo(nm(a), '과/와')} ${nm(b)}`;
  const analyze = objs => {
    if (!objs.length) return { groups: [], marks: [] };
    const self = objs.map(o => ({ title: nm(view(o)), rows: one(o) }));
    if (objs.length === 1) return { groups: self, marks: [] };
    if (objs.length === 2) { const r = two(...objs); return { groups: [{ title: title(...objs), rows: r.rows, note: r.note }, ...self], marks: r.marks }; }
    const pairs = why => { const rs = [[0, 1], [1, 2], [0, 2]].map(([i, j]) => [objs[i], objs[j], two(objs[i], objs[j])]); return { groups: [...(why ? [{ title: '세 객체', rows: [], note: why }] : []), ...rs.map(([a, b, r]) => ({ title: title(a, b), rows: r.rows, note: r.note }))], marks: rs.flatMap(r => r[2].marks) }; };
    if (objs.every(o => o.t === 'P')) { if (G.flat(objs)) return pairs('세 점이 한 직선 위에 있어서 삼각형이 되지 않아요.'); const r = triangle(objs, objs.map(o => o.name)); return { groups: [{ title: `삼각형 ${objs.map(o => o.name).join('')}`, rows: r.rows }], marks: r.marks }; }
    if (objs.every(G.isLine)) {
      const [a, b, c] = objs.map(view); if (G.para(a, b) || G.para(b, c) || G.para(a, c)) return pairs('평행한 선이 있어서 삼각형이 되지 않아요.');
      const v = [G.LL(b, c)[0], G.LL(c, a)[0], G.LL(a, b)[0]]; if (tiny(dist(v[0], v[1]), hypot(v[0].x, v[0].y))) return pairs('세 선이 한 점에서 만나서 삼각형이 되지 않아요.');
      const r = triangle(v, [`${b.name}∩${c.name}`, `${c.name}∩${a.name}`, `${a.name}∩${b.name}`]); return { groups: [{ title: '세 선으로 둘러싸인 삼각형', note: '∩는 두 선의 교점이에요.', rows: r.rows }], marks: r.marks };
    }
    return pairs('');
  };
  const text = r => r.groups.map(g => [`[${g.title}]`, ...(g.note ? [g.note] : []), ...g.rows.map(x => `${x.k}: ${x.v}`)].join('\n')).join('\n\n');
  return { analyze, text, num };
})(typeof module !== 'undefined' ? require('./geo.js') : Geo);
if (typeof module !== 'undefined') module.exports = Ana;
