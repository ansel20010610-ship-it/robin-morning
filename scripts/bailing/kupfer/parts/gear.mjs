// 齒輪（三、9 uhr 線專屬，編輯部自訂 12-08）：uhr1 齒輪幼蟲的一串黃銅齒輪；uhr2／uhr3 的錶裡、鐘裡露出來的小齒輪也用它。
// 一個齒輪＝兩根管：
//   齒圈＝沿節圓走一圈的環管（截面徑向半高一格高一格低＝齒；寬面朝軸向），畫在前面；
//   輪盤＝沿軸的短管（平切端面＝看得到的輪面），畫在齒圈後面、蓋住齒圈內半圈，只露出齒。
// 輪面上的細節（墨線，details）：外緣一圈車紋、幾道輻條之間的凹窗（同心細弧密刻＝凹下去的暗）、軸心一顆圓轂與軸孔。
// 原稿：{ "use":"gear",
//   "gears":[{ "c":[X,Y,z]（中心，畫面座標＋離地，跟 spine 同寫法）, "dy"?:0（再往遠處挪，負＝往看的人）,
//              "R":40（齒尖半徑，世界單位）, "n"?（齒數；沒寫＝照 pitch 算）, "t":4（輪厚的一半）, "spokes":5（0＝實心輪，只刻車紋）,
//              "hub":0.22（轂半徑佔 R 的比例）, "fill"?／"rim"?（這一個換色）, "phase"?（度，齒轉多少；沒寫＝跟前一個咬合時自己算）, "name"? }…],
//   "axis":[0,-1,0]（輪軸的世界方向，朝看的人；可以斜）, "pitch":11（齒距，世界單位）, "tooth":0.16（齒高佔 R 的比例，最多 9）,
//   "mesh":true（後一個的齒對前一個的齒溝）, "depthSort":true（遠的先畫）, "fill":"brass", "alpha":"brassA", "rim":"brassDark"（齒圈底色，沒寫＝fill）,
//   "layer":"body", "before"?:"body", "after"?, "wet":0.8, "sq":4（齒截面方的程度） }
// 大小：一個齒輪（兩根管＋輪面細節）約 25～40 KB 三套異色加起來（uhr1 實測寫在紀錄）。
const PI = Math.PI, TAU = 2 * PI;

export default function gear(ctx, spec) {
  const { Tube, add, sub, mul, norm, cross, dot, P2, K, HATCH, swell } = ctx;
  const fill = spec.fill || 'brass', alpha = spec.alpha || 'brassA', rimFill = spec.rim || fill;
  ctx.kind('gearDisc', {
    hatch: {
      ring: { h: 4.2, W: 1.9, g: (s) => swell(s.D, 0.3, 0.92) },
      long: { h: 5.2, W: 1.3, c: 0, g: (s) => swell(s.D, 0.62, 0.96, 1) },
    },
    outw: [0.6, 2.6], stipple: 3.4, blur: 1.2, fill, alpha, wet: spec.wet ?? 0.8, details: faceDetails, sketchDetails: true,
  }, { shared: true });
  ctx.kind('gearRim', {
    hatch: { ring: { h: 3.2, W: 1.4, g: (s) => swell(s.D, 0.28, 0.9) }, long: { h: 4, W: 1.1, c: 0.4, g: (s) => swell(s.D, 0.6, 0.95, 1) } },
    outw: [0.5, 2.0], stipple: 0, blur: 0.8, glow: false, fill: rimFill, alpha, wet: spec.wet ?? 0.8,
  }, { shared: true });
  const A = norm(spec.axis || [0, -1, 0]);
  let E1 = [1, 0, 0]; E1 = norm(sub(E1, mul(A, dot(E1, A))));
  const E2 = norm(cross(A, E1)); // A 朝看的人時 E2＝上
  const pitch = spec.pitch ?? 11, toothK = spec.tooth ?? 0.16, sq = spec.sq ?? 4;
  const layer = spec.layer || 'body';
  const ord = {}; if (spec.before) ord.before = spec.before; if (spec.after) ord.after = spec.after; if (!spec.before && !spec.after) ord.before = 'body';
  const units = [], info = [];
  (spec.gears || []).forEach((G, i) => {
    let C = ctx.fromScreen(G.c); if (G.dy) C = add(C, [0, G.dy, 0]);
    const R = G.R, h = Math.min(9, G.h ?? toothK * R), Rr = R - h; // 齒根半徑
    const n = G.n || Math.max(8, Math.round(TAU * (R - h / 2) / pitch));
    const t = G.t ?? 4;
    // 咬合：後一個的齒溝對著前一個的齒尖（照兩個中心的方向算）
    let ph = G.phase != null ? G.phase * PI / 180 : 0;
    if (G.phase == null && spec.mesh !== false && i > 0) {
      const P = info[i - 1], d = sub(C, P.C), a = Math.atan2(dot(d, E2), dot(d, E1)); // 前一個→這一個
      const f = (((a - P.ph) / (TAU / P.n)) % 1 + 1) % 1; // 前一個在接觸方向上的位置（0＝齒溝中心、0.5＝齒尖）
      const want = (f + 0.5) % 1; // 這一個在反方向上要的位置
      ph = (a + PI) - want * TAU / n;
    }
    info.push({ C, n, ph });
    const nm = G.name || `gear${i}`;
    // 齒圈：環管，從 ph（一個齒溝中心）起繞一圈
    const NP = n * 8, pts = [];
    for (let k = 0; k <= NP; k++) { const f = ph + TAU * k / NP; pts.push(add(C, add(mul(E1, Rr * Math.cos(f)), mul(E2, Rr * Math.sin(f))))); }
    const prof = [], b0 = 0.35, ta = t * 0.92;
    for (let k = 0; k < n; k++) {
      const s0 = k / n, w = 1 / n;
      prof.push([s0 + 0.02 * w, ta, b0], [s0 + 0.3 * w, ta, h * 0.9], [s0 + 0.36 * w, ta, h], [s0 + 0.64 * w, ta, h], [s0 + 0.7 * w, ta, h * 0.9], [s0 + 0.98 * w, ta, b0]);
    }
    prof.unshift([0, ta, b0]); prof.push([1, ta, b0]);
    const ring = new Tube({ name: nm + 'Rim', pts, prof, step: 0.6, sq, cap: false });
    // 輪盤：沿軸的短管，前面（朝看的人）那面＝輪面；邊上倒一點角
    const disc = new Tube({ name: nm, pts: [add(C, mul(A, t)), add(C, mul(A, t * 0.33)), sub(C, mul(A, t * 0.33)), sub(C, mul(A, t))],
      prof: [[0, Rr - 1.2, Rr - 1.2], [0.12, Rr, Rr], [0.88, Rr, Rr], [1, Rr - 1.2, Rr - 1.2]], step: 0.5, cap: true });
    disc.gear = { C: add(C, mul(A, t)), A, E1, E2, R: Rr, spokes: G.spokes ?? 5, hub: (G.hub ?? 0.22) * R, ph };
    const pass = { layer, ...ord, fill: G.fill || fill, alpha };
    units.push({ ...pass, name: nm + 'Rim', kind: 'gearRim', t: ring, fill: G.rim || G.fill || rimFill, rampIn: 0, rampOut: 0, _y: C[1] });
    units.push({ ...pass, name: nm, kind: 'gearDisc', t: disc, _y: C[1] });
  });
  // 遠的先畫（不同深度的齒輪疊在一起時，近的蓋遠的）；同深度照原稿次序
  if (spec.depthSort !== false) units.sort((a, b) => b._y - a._y);
  units.forEach((u) => delete u._y);
  return { units };

  // 輪面：外緣車紋兩圈、輻條間凹窗（窗框一圈墨線＋窗裡同心細弧密刻）、轂一圈＋軸孔
  function faceDetails(U) {
    const g = U.t.gear; if (!g) return { strokes: [] };
    const k = K(), strokes = [], dots = [], lifts = [], gold = [];
    const at = (r, f) => P2(add(g.C, add(mul(g.E1, r * Math.cos(f)), mul(g.E2, r * Math.sin(f)))));
    const arc = (r, f0, f1, w, out = strokes) => { const N = Math.max(6, Math.ceil(Math.abs(f1 - f0) * r * k / 3)); const s = { p: [], w: [] };
      for (let j = 0; j <= N; j++) { s.p.push(at(r, f0 + (f1 - f0) * j / N)); s.w.push(w); } out.push(s); };
    const R = g.R, hub = g.hub;
    arc(R * 0.9, 0, TAU, 0.55); // 車紋
    if (g.spokes > 0) {
      const ri = R * 0.8, ro = hub * 1.35, n = g.spokes, sw = Math.min(0.5, 6.5 / R) ; // 輻條寬（弧度的一半，照半徑換）
      for (let j = 0; j < n; j++) {
        const c = g.ph + TAU * j / n, f0 = c + sw + 0.06, f1 = c + TAU / n - sw;
        // 窗框
        const fr = { p: [], w: [] }, N = 22;
        for (let q = 0; q <= N; q++) { fr.p.push(at(ri, f0 + (f1 - f0) * q / N)); fr.w.push(0.9); }
        for (let q = 0; q <= 6; q++) { fr.p.push(at(ri + (ro - ri) * q / 6, f1)); fr.w.push(0.9); }
        for (let q = 0; q <= N; q++) { fr.p.push(at(ro, f1 + (f0 - f1) * q / N)); fr.w.push(0.9); }
        for (let q = 0; q <= 6; q++) { fr.p.push(at(ro + (ri - ro) * q / 6, f0)); fr.w.push(0.9); }
        strokes.push(fr);
        // 窗裡：同心細弧（凹下去的暗）
        for (let r = ro + 1.6 / k; r < ri - 0.8 / k; r += 1.9 / k) arc(r, f0 + 0.6 / (r * k), f1 - 0.6 / (r * k), 0.42);
      }
    } else arc(R * 0.62, 0, TAU, 0.45);
    arc(hub, 0, TAU, 0.8); arc(hub * 0.42, 0, TAU, 0.9);
    // 軸孔：一小塊墨
    const ph = []; for (let j = 0; j < 16; j++) ph.push(at(hub * 0.28, TAU * j / 16)); strokes.push({ poly: ph });
    // 轂上一點提白（朝光那側）
    lifts.push({ p: [at(hub * 0.7, 2.2), at(hub * 0.7, 2.6), at(hub * 0.7, 3.0)], w: [0.4, 1.2, 0.4] });
    return { strokes, dots, lifts, gold };
  }
}
