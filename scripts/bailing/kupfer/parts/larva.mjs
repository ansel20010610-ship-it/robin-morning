// larva（三、8 共用部位，編輯部自訂 12-08）：幼蟲的配件——節溝、背甲板、腹足、尾角、頭殼。身體本身仍是原稿的主幹。
// 一節一節的鼓起寫在原稿 radius（每節兩點：細、粗，README C 節）；C 形彎寫在 spine。這個模組只加身體上長的東西：
//   節溝＝主幹上一圈圈刻深的細帶（當主幹的花紋，排線變密；不加檔案大小）、可另外上色；
//   背甲板＝背上一片片扁片（ctx.flat），一片蓋下一片（gluehwurm1；每片兩角一點淡黃＝核心 marks c/r）；
//   腹足＝腹側一對對短管（近側才畫；鱗翅幼蟲），尾角＝背上最後一節一根往後翹的細管（mondspinner1），頭殼＝主幹前段換色（橘褐、褐）。
// 原稿：{ "use":"larva",
//   "segs"?:{ "n":10, "s":[0.12,0.95], "w":0.008（溝寬，s）, "dark":0.7, "th":[0,3.1416]（繞身範圍，兩側對稱）, "fill"?, "alpha"? },
//   "plates"?:{ "n":9, "s":[0.1,0.92], "th":1.3（板蓋住背的半角）, "fill":"plate", "alpha"?, "spots"?:{ "fill":"plateSpot", "r":3 }, "dark":0.9（後緣溝）, "tone":0.92,
//               "mode"?:"zone"（預設：分區貼著身體）|"flat"（扁片，th 預設 0.9、lift 1.5；身體本來扁才用，圓身體會像披風） },
//   "prolegs"?:{ "s":[0.55,0.62,0.69,0.76,0.95], "th":2.5（近側角，正數；畫負的＝近側）, "len":10, "r":4, "fill":"proleg", "far"?:false },
//   "horn"?:{ "s":0.93, "len":26, "r":3.2, "up":0.8（往上 0～1）, "fill":"horn" },
//   "head"?:{ "s":0.12（頭殼到哪）, "fill":"headCap", "alpha"?, "soft":2 },
//   "layer":"body", "seed"? }
// 大小：節溝 0；背甲板一片約 5 KB（分區）；腹足一隻約 6 KB；尾角約 8 KB；頭殼＝一塊分區約 5 KB。
export default function larva(ctx, sp) {
  const { m, R, L, add, sub, mul, norm, cross, dot, flat, Tube, swell, clamp, V } = ctx;
  const { PI, abs, max, min, exp } = Math;
  const t = m.main, units = [], zones = [], layer = sp.layer || 'body';
  const first = R.seams ? 'tail' : 'body', last = R.seams ? 'head' : 'body';
  ctx.kind('proleg', {
    hatch: { ring: { h: 3.0, W: 1.2, g: (s) => swell(s.D, 0.28, 0.92) } },
    outw: [0.5, 2.0], stipple: 3.2, blur: 1.2, glow: false, gilt: false, fill: 'proleg', alpha: 'prolegA', wet: 0.3, hammer: false,
  }, { shared: true });
  const G = sp.segs;
  if (G) {
    const n = G.n ?? 10, [a, b] = G.s || [0.12, 0.95], w = (G.w ?? 0.008) * L, [lo, hi] = G.th || [0, PI], list = [];
    for (let i = 1; i < n; i++) list.push((a + (b - a) * i / n) * L);
    if (G.fill) for (const u of list) zones.push({ fill: G.fill, ...(G.alpha ? { alpha: G.alpha } : {}), th: [lo, hi], s: [(u - w) / L, (u + w) / L], soft: 1.5 });
    const dark = G.dark ?? 0.7, st0 = t.stripe;
    if (dark) t.stripe = (u, th) => { let v = st0 ? st0(u, th) : 0; const at = abs(th); if (at < lo - 0.05 || at > hi + 0.05) return v;
      for (const c of list) { const d = abs(u - c); if (d < w * 3) v = max(v, dark * exp(-((d / w) ** 2))); } return v; };
  }
  const H = sp.head;
  if (H) zones.push({ fill: H.fill || 'headCap', ...(H.alpha ? { alpha: H.alpha } : {}), th: [0, PI], s: [0, H.s ?? 0.12], soft: H.soft ?? 2 });
  const Pl = sp.plates;
  if (Pl && (Pl.mode ?? 'zone') === 'zone') { // 預設：板＝背上一塊塊分區（貼著身體彎），後緣刻一道深溝，兩角圓點＝小圓分區
    const n = Pl.n ?? 9, [a, b] = Pl.s || [0.1, 0.92], hth = Pl.th ?? 1.3, ds = (b - a) / n, edges = [];
    for (let i = 0; i < n; i++) {
      const s0 = a + ds * i, s1 = s0 + ds; edges.push(s1 * L);
      zones.push({ fill: Pl.fill || 'plate', ...(Pl.alpha ? { alpha: Pl.alpha } : {}), th: [0, hth], s: [s0 + 0.002, s1 - 0.002], soft: Pl.soft ?? 1.5, tone: Pl.tone ?? 0.92 });
      if (Pl.spots) { const r = Pl.spots.r ?? 3, u = (s1 - ds * 0.28) * L, rho = max(1, t.rho(u));
        for (const sg of [-1, 1]) { const th = sg * hth * 0.62; zones.push({ fill: Pl.spots.fill || 'plateSpot', ...(Pl.spots.alpha ? { alpha: Pl.spots.alpha } : {}), round: true, signed: true, th: [th - r / rho, th + r / rho], s: [(u - r) / L, (u + r) / L], soft: 1 }); } }
    }
    const dark = Pl.dark ?? 0.9, w = 0.006 * L, st0 = t.stripe;
    if (dark) t.stripe = (u, th) => { let v = st0 ? st0(u, th) : 0; if (abs(th) > hth + 0.1) return v; for (const c of edges) { const d = u - c; if (d > -w * 3 && d < w) v = max(v, dark * exp(-((d / w) ** 2))); } return v; };
  } else if (Pl) { // mode:"flat"：一片片扁片（身體本來就扁的才用；圓身體會像披風）
    const n = Pl.n ?? 9, [a, b] = Pl.s || [0.1, 0.92], hth = Pl.th ?? 0.9, lift = Pl.lift ?? 1.5, ds = (b - a) / n, list = [];
    for (let i = 0; i < n; i++) {
      const s0 = a + ds * i, s1 = s0 + ds * 1.15, u0 = s0 * L, u1 = min(L - 0.5, s1 * L), um = (u0 + u1) / 2;
      const up = (u) => t.Ng(u, 0), P = (u) => add(t.S(u, 0), mul(up(u), lift));
      const pts = [P(u0), P(um), P(u1)], half = abs(t.rho(um) * hth) * 0.98, nn = up(um);
      const marks = Pl.spots ? [-1, 1].map((sg) => ({ c: [0.82, sg * half * 0.62], r: Pl.spots.r ?? 3, fill: Pl.spots.fill || 'plateSpot', ...(Pl.spots.alpha ? { alpha: Pl.spots.alpha } : {}) })) : null;
      list.push(flat({ name: `plate${i}`, layer, kind: 'larvaPlate', after: last, pts, normal: nn, w: [[0, half * 0.92], [0.5, half], [0.9, half * 0.95], [1, half * 0.7]],
        barbs: { side: 'none' }, rachis: 0, res: 12, fill: Pl.fill || 'plate', alpha: Pl.alpha || 'plateA', ...(marks ? { marks } : {}) }));
    }
    ctx.kind('larvaPlate', { flat: true, outw: [0.45, 1.5], glow: false, gilt: false, fill: 'plate', alpha: 'plateA', wet: 0.3, hammer: false }, { shared: true });
    units.push(...list.reverse()); // 靠尾的先畫：每片的後緣被前一片蓋住…前一片＝靠頭那片，蓋在上面
  }
  const Pr = sp.prolegs;
  if (Pr) for (const [i, s] of (Pr.s || [0.55, 0.62, 0.69, 0.76, 0.95]).entries()) for (const sg of Pr.far ? [-1, 1] : [-1]) {
    const u = s * L, th = sg * (Pr.th ?? 2.5), N = t.Ng(u, th), P = add(t.S(u, th), mul(N, -1)), len = Pr.len ?? 10, r = Pr.r ?? 4;
    const d = norm(add(N, [0, 0, -0.8]));
    const tb = new Tube({ name: `proleg${i}${sg > 0 ? 'f' : 'n'}`, pts: [P, add(P, mul(d, len * 0.5)), add(P, mul(d, len))], prof: [[0, r, r], [0.6, r * 0.8, r * 0.8], [0.85, r * 0.9, r * 0.9], [1, r * 0.5, r * 0.5]], frame: 'pt', step: 0.8, cap: true });
    units.push({ name: tb.name, layer, kind: 'proleg', t: tb, ...(sg > 0 ? { before: first } : { after: last }), fill: Pr.fill || 'proleg', alpha: Pr.alpha || 'prolegA', rampIn: 1, rampOut: 1, shadow: false });
  }
  const Ho = sp.horn;
  if (Ho) {
    const u = min(L - 2, (Ho.s ?? 0.93) * L), N = t.Ng(u, 0), T = t.fr(u).T, P = add(t.S(u, 0), mul(N, -1)), len = Ho.len ?? 26, r = Ho.r ?? 3.2, up = Ho.up ?? 0.8;
    const d1 = norm(add(mul(N, up), mul(T, 1 - up * 0.5))), d2 = norm(add(mul(N, up * 0.4), T));
    const p1 = add(P, mul(d1, len * 0.5)), p2 = add(p1, mul(d2, len * 0.5));
    const tb = new Tube({ name: 'larvaHorn', pts: [P, p1, p2], prof: [[0, r, r], [0.5, r * 0.6, r * 0.6], [1, 0.3, 0.3]], frame: 'pt', step: 0.8 });
    units.push({ name: tb.name, layer, kind: 'proleg', t: tb, after: last, fill: Ho.fill || 'horn', alpha: Ho.alpha || 'prolegA', rampIn: 1, rampOut: 2, shadow: false });
  }
  if (zones.length) R.zones = (R.zones || []).concat(zones);
  return { units };
}
