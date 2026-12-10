// 錶面與錶蓋（三、9 uhr 線專屬，編輯部自訂 12-08）：uhr2 懷錶甲蟲背上的白錶面與掀開的錶蓋；uhr3 鐘樓的大鐘面。
// 一片＝沿軸的短管（平切端面＝看得到的那面）＋可選的一圈錶圈（環管）。面上的東西用 details 畫墨線：
//   face（錶面）：60 道分刻（細短）＋12 道時刻（粗長）＋兩根指針（實心墨）＋中心轂；不放數字（社長派工：只畫刻度）。
//   lid（錶蓋）：外緣兩圈、guilloché 同心車紋＋放射細紋、中心一枚小圓章。
// 原稿：{ "use":"dial",
//   "dials":[{ "c":[X,Y,z]（中心，畫面座標＋離地，跟 spine 同寫法）, "dy"?:0, "R":40（面半徑）, "t":2.5（厚的一半）,
//              "axis":[0,-0.3,0.95]（面朝哪，世界方向）, "type":"face"|"lid"|"ring"（ring＝只有一圈環管，錶冠上的提環）, "fill"?, "kind"?,
//              "bezel"?:{ "r":3, "fill":"brass" }（錶圈，face 才常用；0／沒寫＝沒有）,
//              "up"?:180（12 點朝哪，度：從面上 E1 量；E1＝世界 x 投到面上）, "hands"?:[時針度, 分針度]（從 12 點順時針）,
//              "ticks"?:true, "rings"?:14（lid 車紋圈數）, "rays"?:48, "name"? }…],
//   "fill":"enamel", "alpha":"enamelA", "lidFill":"brass", "lidAlpha":"brassA", "layer":"body", "before"?／"after"?（預設 after body）, "wet":0.9 }
const PI = Math.PI, TAU = 2 * PI;

export default function dial(ctx, spec) {
  const { Tube, add, sub, mul, norm, cross, dot, P2, K, swell } = ctx;
  const wet = spec.wet ?? 0.9;
  ctx.kind('dialFace', {
    hatch: { ring: { h: 5.6, W: 1.1, g: (s) => swell(s.D, 0.55, 0.97) }, long: { h: 7, W: 0.8, c: 0, g: (s) => swell(s.D, 0.75, 0.99, 1) } },
    outw: [0.5, 1.8], stipple: 0.6, blur: 0.8, glow: false, fill: spec.fill || 'enamel', alpha: spec.alpha || 'enamelA', wet, hammer: false,
    details: faceDetails, sketchDetails: true,
  }, { shared: true });
  ctx.kind('dialLid', {
    hatch: { ring: { h: 4.2, W: 1.6, g: (s) => swell(s.D, 0.3, 0.92) }, long: { h: 5.2, W: 1.2, c: 0, g: (s) => swell(s.D, 0.62, 0.96, 1) } },
    outw: [0.6, 2.4], stipple: 2.4, blur: 1.0, fill: spec.lidFill || 'brass', alpha: spec.lidAlpha || 'brassA', wet,
    details: lidDetails, sketchDetails: true,
  }, { shared: true });
  ctx.kind('dialBezel', {
    hatch: { ring: { h: 3.2, W: 1.4, g: (s) => swell(s.D, 0.28, 0.9) }, long: { h: 4, W: 1.1, c: 0.4, g: (s) => swell(s.D, 0.6, 0.95, 1) } },
    outw: [0.5, 2.0], stipple: 0, blur: 0.8, glow: false, fill: spec.lidFill || 'brass', alpha: spec.lidAlpha || 'brassA', wet,
  }, { shared: true });
  const layer = spec.layer || 'body';
  const ord = {}; if (spec.before) ord.before = spec.before; if (spec.after) ord.after = spec.after; if (!spec.before && !spec.after) ord.after = 'body';
  const units = [];
  (spec.dials || []).forEach((D, i) => {
    let C = ctx.fromScreen(D.c); if (D.dy) C = add(C, [0, D.dy, 0]);
    const A = norm(D.axis || [0, -0.3, 0.95]);
    let E1 = norm(sub([1, 0, 0], mul(A, A[0])));
    const E2 = norm(cross(A, E1));
    const R = D.R, t = D.t ?? 2.5, type = D.type || 'face', nm = D.name || `dial${i}`;
    const disc = new Tube({ name: nm, pts: [add(C, mul(A, t)), add(C, mul(A, t * 0.3)), sub(C, mul(A, t * 0.3)), sub(C, mul(A, t))],
      prof: [[0, R - 1, R - 1], [0.15, R, R], [0.85, R, R], [1, R - 1, R - 1]], step: 0.5, cap: true });
    disc.dial = { C: add(C, mul(A, t)), A, E1, E2, R, type, up: (D.up ?? 180) * PI / 180, hands: D.hands || [300, 60], ticks: D.ticks !== false, rings: D.rings ?? 14, rays: D.rays ?? 48 };
    const kind = D.kind || (type === 'lid' ? 'dialLid' : 'dialFace');
    const f = D.fill || (type === 'lid' ? spec.lidFill || 'brass' : spec.fill || 'enamel');
    const a = type === 'lid' ? spec.lidAlpha || 'brassA' : spec.alpha || 'enamelA';
    if (type !== 'ring') units.push({ layer, ...ord, name: nm, kind, t: disc, fill: f, alpha: a });
    if (D.bezel && D.bezel.r) {
      const br = D.bezel.r, Cb = add(C, mul(A, t * 0.6)), NP = 96, pts = [];
      for (let k = 0; k <= NP; k++) { const q = TAU * k / NP; pts.push(add(Cb, add(mul(E1, (R + br * 0.4) * Math.cos(q)), mul(E2, (R + br * 0.4) * Math.sin(q))))); }
      const ring = new Tube({ name: nm + 'Bezel', pts, prof: [[0, br, br * 1.1], [1, br, br * 1.1]], step: 0.6, cap: false });
      units.push({ layer, ...ord, name: nm + 'Bezel', kind: 'dialBezel', t: ring, fill: D.bezel.fill || spec.lidFill || 'brass', alpha: spec.lidAlpha || 'brassA', rampIn: 0, rampOut: 0 });
    }
  });
  return { units };

  function geo(U) {
    const g = U.t.dial;
    const at = (r, f) => P2(add(g.C, add(mul(g.E1, r * Math.cos(f)), mul(g.E2, r * Math.sin(f)))));
    return { g, at };
  }
  function arcOf(at, k, out, r, f0, f1, w) {
    const N = Math.max(8, Math.ceil(Math.abs(f1 - f0) * r * k / 3)); const s = { p: [], w: [] };
    for (let j = 0; j <= N; j++) { s.p.push(at(r, f0 + (f1 - f0) * j / N)); s.w.push(w); } out.push(s);
  }
  // 錶面：分刻、時刻、兩根指針、轂
  function faceDetails(U) {
    if (!U.t.dial) return { strokes: [] };
    const { g, at } = geo(U), k = K(), strokes = [], lifts = [];
    const R = g.R, ang = (deg) => g.up - deg * PI / 180; // 順時針（從看的人那側看 E1→E2 是逆時針時）
    arcOf(at, k, strokes, R * 0.97, 0, TAU, 0.5);
    if (g.ticks) {
      for (let j = 0; j < 60; j++) {
        const f = ang(j * 6), big = j % 5 === 0;
        const r0 = big ? R * 0.76 : R * 0.86, r1 = R * 0.93;
        strokes.push({ p: [at(r0, f), at((r0 + r1) / 2, f), at(r1, f)], w: big ? [1.5, 1.7, 1.5] : [0.55, 0.6, 0.55] });
      }
      arcOf(at, k, strokes, R * 0.86, 0, TAU, 0.4);
    }
    const hand = (deg, len, wid, tail) => {
      const f = ang(deg), n = f + PI / 2, poly = [];
      const P = (r, s) => P2(add(g.C, add(mul(g.E1, r * Math.cos(f) + s * Math.cos(n)), mul(g.E2, r * Math.sin(f) + s * Math.sin(n)))));
      poly.push(P(-tail, 0), P(-tail * 0.6, wid * 0.7), P(len * 0.62, wid * 0.55), P(len * 0.72, wid * 1.3), P(len * 0.8, wid * 0.4), P(len, 0),
        P(len * 0.8, -wid * 0.4), P(len * 0.72, -wid * 1.3), P(len * 0.62, -wid * 0.55), P(-tail * 0.6, -wid * 0.7));
      strokes.push({ poly });
    };
    hand(g.hands[0], R * 0.5, Math.max(0.9, R * 0.045), -R * 0.05);
    hand(g.hands[1], R * 0.8, Math.max(0.7, R * 0.03), -R * 0.05);
    arcOf(at, k, strokes, R * 0.05, 0, TAU, 1.6);
    lifts.push({ p: [at(R * 0.8, 2.1), at(R * 0.82, 2.5), at(R * 0.8, 2.9)], w: [0.4, 1.6, 0.4] });
    return { strokes, lifts };
  }
  // 錶蓋：外緣兩圈、同心車紋、放射細紋、中心圓章
  function lidDetails(U) {
    if (!U.t.dial) return { strokes: [] };
    const { g, at } = geo(U), k = K(), strokes = [], lifts = [];
    const R = g.R;
    arcOf(at, k, strokes, R * 0.94, 0, TAU, 0.8); arcOf(at, k, strokes, R * 0.88, 0, TAU, 0.5);
    for (let j = 1; j <= g.rings; j++) { const r = R * (0.2 + 0.62 * j / g.rings); arcOf(at, k, strokes, r, 0, TAU, 0.32); }
    for (let j = 0; j < g.rays; j++) { const f = TAU * j / g.rays; strokes.push({ p: [at(R * 0.22, f), at(R * 0.5, f), at(R * 0.84, f)], w: [0.2, 0.36, 0.2] }); }
    arcOf(at, k, strokes, R * 0.18, 0, TAU, 0.9); arcOf(at, k, strokes, R * 0.12, 0, TAU, 0.5);
    lifts.push({ p: [at(R * 0.7, 2.0), at(R * 0.74, 2.45), at(R * 0.7, 2.9)], w: [0.5, 2.0, 0.5] });
    return { strokes, lifts };
  }
}
