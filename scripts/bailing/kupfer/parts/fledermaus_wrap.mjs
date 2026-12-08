// 鐘樓蝙蝠倒掛、翅裹成一口小鐘（三、9 星二 fledermaus 線專屬，編輯部自訂 12-08；共用 ear 凍結不改，只包一層）。
// 鐘身＝主幹本身（radius 先窄後寬＝鐘口在下、頭從鐘口露出來）；這個模組只補鐘身上的東西與倒掛才要的件：
//   { "use":"fledermaus_wrap",
//     "ears":  [ {…照 ear 的參數} ],            耳往下長：照 ear 造好，再以耳根的高度為鏡面上下翻（lean 照 ear：往前、往外）。
//     "ribs":  [ { "th":0.4, "s":[0.3,0.95], "r":2.2, "lift":1, "fill":"bone", "knob":3 } ],
//              指骨：貼著主幹表面（離面 lift）的細管，th 帶號、s 沿主幹（s0 鐘口端→s1 上端）；th1＝上端的角度（幾根收到同一個腕）、ease＝收的快慢；
//              knob＝骨尖一顆小指節（世界半徑，0＝不要）。
//     "wrists": [ { "s":0.86, "th":-0.5, "r":5, "claw":{ "len":16, "r":2.4, "out":0.6 } } ]  腕節一顆＋拇指爪（往上往外勾）。
//     "feet":  [ { "at":0.985, "th":0.5, "len":34, "r":3.4, "hook":12, "fill":"toe" } ],
//              後腳：從鐘頂往上伸、尖端往前勾（倒掛抓著東西）。
//     "hem":   { "s":0.29, "th":[-2,-1.15,-0.5,…], "sag":9, "lift":0, "fill":"hem", "alpha":"hemA", "side":"left" },
//              翅的後緣：相鄰兩根指骨尖之間一片往下垂的薄膜（扁片、inner＝透光），th 照指骨尖排、s＝鐘口那一圈。
//     "inner": { "s":[0.3,0.9], "r":[[0,40],[0.5,62],[1,30]], "k":0.55, "fill":"ghost", "alpha":"ghostA" },
//              裹在翅裡的身體影子（inner 單元：透過半透明的翅膜看到裡面那團身體），中軸照主幹往裡縮 k。
//     "bar":   { "len":200, "r":6, "dz":44, "dy":-8, "fill":"iron" },  鐘樓的鐵欄（腳勾著的橫桿；不進剪影）。
//   }
// 為什麼要包 ear：ear.mjs 的耳一律往世界的上長（[0,0,H]）；倒掛的頭在最下面，耳要往下。
//   做法：給 ear 一個 Tube，第一根管（耳）以它的根 z 為鏡面翻轉，耳尖墜珠也跟著同一鏡面翻（drop 變成往下墜）。
import ear from './ear.mjs';

export default function fledermausWrap(ctx, spec) {
  const { m, Tube, add, mul } = ctx;
  const t = m.main, L = m.L, units = [];
  for (const e of spec.ears || []) {
    let z0 = null;
    function FlipTube(o) {
      if (z0 === null) z0 = o.pts[0][2];
      return new Tube({ ...o, pts: o.pts.map((p) => [p[0], p[1], 2 * z0 - p[2]]) });
    }
    const r = ear({ ...ctx, Tube: FlipTube }, e);
    units.push(...r.units);
  }
  (spec.ribs || []).forEach((rb, i) => {
    const [s0, s1] = rb.s, n = rb.n ?? 14, lift = rb.lift ?? 1, r = rb.r ?? 2.2, pts = [];
    for (let k = 0; k <= n; k++) {
      const u = (s0 + ((s1 - s0) * k) / n) * L, th = rb.th + ((rb.th1 ?? rb.th) - rb.th) * Math.pow(k / n, rb.ease ?? 1) + (rb.bend ?? 0) * Math.sin((Math.PI * k) / n);
      pts.push(add(t.S(u, th), mul(t.Ng(u, th), lift + r * 0.4)));
    }
    const name = (rb.name || 'rib') + i;
    units.push({ name, layer: rb.layer || 'body', after: rb.after || 'body', kind: rb.kind || 'leg', t: new Tube({ name, pts, prof: [[0, r * 0.5, r * 0.5], [0.08, r, r], [0.85, r * 0.85, r * 0.85], [1, r * 0.4, r * 0.4]], frame: 'z', step: 0.6 }), fill: rb.fill || 'bone', alpha: rb.alpha || 'boneA', wet: rb.wet ?? 0.4, rampIn: 3, rampOut: 3 });
    if (rb.knob) {
      const c = pts[0], kr = rb.knob;
      const kt = new Tube({ name: name + 'K', pts: [add(c, [0, 0, kr]), c, add(c, [0, 0, -kr])], prof: [[0, 0, 0], [0.15, kr * 0.65, kr * 0.65], [0.5, kr, kr], [0.85, kr * 0.65, kr * 0.65], [1, 0, 0]], frame: 'z', step: 0.4, cap: true });
      units.push({ name: name + 'K', layer: rb.layer || 'body', after: name, kind: 'knob', t: kt, fill: rb.knobFill || rb.fill || 'bone', alpha: rb.alpha || 'boneA', wet: 0.8, rampIn: 2, rampOut: 2 });
    }
  });
  (spec.feet || []).forEach((ft, i) => {
    const u = (ft.at ?? 0.985) * L, f = t.fr(u), P = t.S(u, ft.th ?? 0), Ln = ft.len ?? 34, hk = ft.hook ?? 12;
    const up = [0, 0, 1], fwd = [0, -1, 0];
    const side = mul(f.Lat, ft.out ?? 0);
    const pts = [P, add(P, add(mul(up, Ln * 0.55), side)), add(P, add(mul(up, Ln), mul(side, 1.3))), add(P, add(add(mul(up, Ln + hk * 0.5), mul(fwd, hk * 0.7)), mul(side, 1.3))), add(P, add(add(mul(up, Ln + hk * 0.2), mul(fwd, hk * 1.25)), mul(side, 1.3)))];
    const r = ft.r ?? 3.4, name = 'foot' + i;
    units.push({ name, layer: ft.layer || 'body', [ft.before ? 'before' : 'after']: ft.before || ft.after || 'body', kind: 'leg', t: new Tube({ name, pts, prof: [[0, r * 1.5, r * 1.5], [0.4, r, r], [0.7, r * 0.9, r * 0.9], [0.85, r * 0.6, r * 0.6], [1, 0, 0]], frame: 'z', step: 0.5, cap: true }), fill: ft.fill || 'toe', alpha: ft.alpha || 'toeA', wet: 0.5, rampIn: 2, rampOut: 2 });
  });
  (spec.wrists || []).forEach((w, i) => {
    const u = w.s * L, P = add(t.S(u, w.th), mul(t.Ng(u, w.th), (w.r ?? 5) * 0.5)), r = w.r ?? 5, N = t.Ng(u, w.th), name = 'wrist' + i;
    const kt = new Tube({ name, pts: [add(P, mul(N, -r)), P, add(P, mul(N, r))], prof: [[0, 0, 0], [0.15, r * 0.7, r * 0.7], [0.5, r, r], [0.85, r * 0.7, r * 0.7], [1, 0, 0]], frame: 'z', step: 0.4, cap: true });
    units.push({ name, layer: w.layer || 'body', after: w.after || 'body', kind: 'knob', t: kt, fill: w.fill || 'bone', alpha: 'boneA', wet: 0.6, rampIn: 2, rampOut: 2 });
    if (w.claw) {
      const c = w.claw, Ln = c.len ?? 16, f = t.fr(u), side = mul(f.Lat, Math.sign(w.th) * (c.out ?? 0.6));
      const d1 = add(mul([0, 0, 1], 0.8), side), base = add(P, mul(N, r * 0.6));
      const pts = [base, add(base, add(mul(d1, Ln * 0.5), mul(N, 3))), add(base, add(mul(d1, Ln * 0.85), mul(N, 6))), add(base, add(mul(d1, Ln), mul(N, 11)))];
      const cr = c.r ?? 2.4;
      units.push({ name: name + 'C', layer: w.layer || 'body', after: name, kind: 'leg', t: new Tube({ name: name + 'C', pts, prof: [[0, cr, cr], [0.5, cr * 0.8, cr * 0.8], [1, 0, 0]], frame: 'z', step: 0.4 }), fill: c.fill || 'claw', alpha: 'boneA', wet: 0.8, rampIn: 2, rampOut: 2 });
    }
  });
  if (spec.hem) {
    const H = spec.hem, u = H.s * L, ths = H.th, sag = H.sag ?? 9;
    for (let i = 0; i + 1 < ths.length; i++) {
      const a = add(t.S(u, ths[i]), mul(t.Ng(u, ths[i]), H.lift ?? 0)), b = add(t.S(u, ths[i + 1]), mul(t.Ng(u, ths[i + 1]), H.lift ?? 0));
      const thm = (ths[i] + ths[i + 1]) / 2, mid = add(add(t.S(u, thm), mul(t.Ng(u, thm), H.lift ?? 0)), [0, 0, -sag * (H.dip ?? 0.25)]);
      const N0 = t.Ng(u, thm), N = ctx.norm([N0[0], N0[1], 0]), w = H.side === 'right' ? [[0, 0, 0], [0.5, 0, sag], [1, 0, 0]] : [[0, 0, 0], [0.5, sag, 0], [1, 0, 0]];
      units.push(ctx.flat({ name: 'hem' + i, pts: [a, mid, b], w, normal: N, barbs: { side: 'none' }, rachis: 0, res: 10, inner: H.inner ?? true, shadow: false, silhouette: true,
        layer: H.layer || 'body', after: H.after || 'body', fill: H.fill || 'hem', alpha: H.alpha || 'hemA', ...(H.dots ? { dots: H.dots } : {}) }));
    }
  }
  if (spec.inner) {
    const I = spec.inner, [s0, s1] = I.s, n = 12, pts = [];
    for (let k = 0; k <= n; k++) { const u = (s0 + ((s1 - s0) * k) / n) * L; pts.push(add(t.fr(u).C, mul(t.fr(u).Up, -(I.back ?? 20)))); }
    const prof = (I.r || [[0, 40], [0.5, 62], [1, 30]]).map(([q, r]) => [q, r, r * (I.k ?? 0.8)]);
    units.push({ name: 'ghost', layer: I.layer || 'body', after: I.after || 'body', kind: I.kind || 'main', t: new Tube({ name: 'ghost', pts, prof, frame: 'z', step: 0.8 }), inner: true, fill: I.fill || 'ghost', alpha: I.alpha || 'ghostA', rampIn: 3, rampOut: 3 });
  }
  if (spec.bar) {
    const B = spec.bar, C = t.fr(L).C, c = add(C, [0, B.dy ?? -8, B.dz ?? 44]), hl = (B.len ?? 200) / 2, r = B.r ?? 6;
    const bt = new Tube({ name: 'bar', pts: [add(c, [-hl, 0, 0]), c, add(c, [hl, 0, 0])], prof: [[0, r, r], [1, r, r]], frame: 'z', step: 0.6, cap: true });
    ctx.kind('fmIron', {
      hatch: { ring: { h: 3.2, W: 1.35, g: (q) => ctx.swell(q.D, 0.28, 0.9) }, long: { h: 4.8, W: 1.0, c: 0.1, g: (q) => ctx.swell(q.D, 0.5, 0.94, 1) } },
      outw: [0.7, 2.4], stipple: 3.4, blur: 1.2, glow: false, gilt: false, fill: 'iron', alpha: 'ironA', wet: 0.3, hammer: false,
    });
    units.push({ name: 'bar', layer: B.layer || 'tail', before: B.before || 'tail', kind: 'fmIron', t: bt, fill: B.fill || 'iron', alpha: B.alpha || 'ironA', wet: 0.3, shadow: false, silhouette: false, rampIn: 0, rampOut: 0 });
  }
  return { units };
}
