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
// ---- 三、8 補件（12-08，編輯部自訂；都是有寫才開，沒寫逐位不變）----
//   "legs"?:{ "s":[0.13,0.17,0.21]（胸足：前三節）, "th":2.3（近側角，正數）, "len":16, "r":2.2, "fwd":0.35（往頭那邊伸）, "fill":"leg", "alpha"?（預設 prolegA）,
//             "joints":true（節間刻一圈）, "claw"?:{ "fill":"claw" }（爪尖換色；不寫＝爪只是收尖的鉤）, "far"?:false }
//            胸足＝細、三節（每節間收細一圈）、末端往內勾成爪；跟腹足分開給大小、顏色。有寫 legs 時 prolegs 的 s 只放腹足那幾節。
//   prolegs.hooks?:true 或 { "n":9, "w":0.8, "at":0.7（從腹足的哪裡起，0 根～1 腳底）, "fill"?:"hook"（腳底那段換色） }：腹足腳底一圈趾鉤（往腳底變粗的短墨線，彩稿銅版都有）。腹足本來就是短胖的樁，粗細用 len／r 調。
//   head.shell?:true 或 { "grow":1.06, "wet":0.8, "fill"?（預設 head.fill）, "alpha"?, "suture"?:{ "w":1.1 }（頭殼上的倒 Y 縫，墨線；false＝不刻） }：
//            頭殼＝沿主幹 0～head.s 一根大一圈的硬殼管（頸端平切），自己的明暗（硬、亮、排線較密）。
//   head.ocelli?:{ "n":6, "at":[0.3, 1.0]（沿頭殼 s 0 前端～1 頸、th 兩側對稱）, "r":1.8（畫面 px，墨色小圓＋一點反光）, "size":4.5（那一彎的半徑，世界單位） }：單眼＝頭殼側面一小彎墨點，各帶一點反光。要 head.shell。
//   head.mouth?:{ "len":9, "r":2.4, "th":2.3, "at":0.1, "fill":"mouth", "alpha"? }：口器＝頭殼前下方一對往內勾的大顎（短管）。要 head.shell。
//   "gildFlow"?:true：流金。描金／熔金照「去掉節的鼓起」的明暗算，金沿身體流成一道（不寫：每節鼓起的亮處各冒一塊金斑，見 README）。
// 大小：節溝 0；背甲板一片約 5 KB（分區）；腹足一隻約 6 KB；尾角約 8 KB；頭殼＝一塊分區約 5 KB。（補件的實測見 README E 表 larva 那行）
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
  if (sp.gildFlow) { // 流金：法線去掉沿中軸的分量（節的鼓起）再算明暗，只給熔金、描金用（核心 unitWash 的 giltShade）
    const { shadeN } = ctx;
    t.giltShade = (u, th) => { const N0 = t.Nb(u, th), T = t.fr(u).T, N = norm(sub(N0, mul(T, dot(N0, T)))), P = t.S(u, th);
      return shadeN(N, P, t.stripe ? t.stripe(u, th) : 0, t.albAt(u, th), t.ao ? t.ao(u, th, P) : 0, t.wet); };
  }
  const SH = H && H.shell ? (H.shell === true ? {} : H.shell) : null;
  let shell = null;
  if (SH) { // 頭殼：沿主幹 0～head.s 一根大一圈的管（frame 跟主幹一樣，th 對得上），頸端平切
    const hs = H.s ?? 0.12, grow = SH.grow ?? 1.06, N = 10, pts = [], prof = [];
    for (let i = 0; i <= N; i++) { const q = i / N, u = max(0.3, min(t.L - 0.5, q * hs * L)), f = t.fr(u);
      pts.push(f.C); prof.push([q, max(0.4, f.a * grow), max(0.4, f.b * grow * (f.b > 0 ? 1 : 1))]); }
    prof[0][1] = prof[0][2] = 0; prof[N][1] *= 0.94; prof[N][2] *= 0.94; // 頸端略收（像套進前胸的領）
    shell = new Tube({ name: 'larvaHead', pts, prof, frame: 'z', step: 0.8, cap: true, belly: t.belly });
    ctx.kind('larvaHead', {
      hatch: { ring: { h: 2.8, W: 1.3, g: (s) => swell(s.D, 0.12, 0.88) }, long: { h: 3.4, W: 0.95, c: 0.15, g: (s) => swell(s.D, 0.35, 0.92, 1) } },
      outw: [0.6, 2.6], stipple: 3.2, blur: 1.4, glow: false, gilt: false, fill: 'headCap', alpha: 'prolegA', wet: SH.wet ?? 0.8, hammer: true,
      details: (U) => headDetails(U),
    }, { shared: true });
    units.push({ name: 'larvaHead', layer, kind: 'larvaHead', t: shell, after: last, fill: SH.fill || H.fill || 'headCap', alpha: SH.alpha || H.alpha || 'prolegA', rampIn: 1, rampOut: 1, shadow: false });
    const Mo = H.mouth;
    if (Mo) { // 大顎：頭殼前下方一對，往前下伸、尖往中線勾
      ctx.kind('larvaMouth', { hatch: { ring: { h: 2.4, W: 1.1, g: (s) => swell(s.D, 0.2, 0.9) } }, outw: [0.5, 1.8], stipple: 3.2, blur: 0.8, glow: false, gilt: false, fill: 'mouth', alpha: 'prolegA', wet: 0.6, hammer: true }, { shared: true });
      for (const sg of [1, -1]) { // 遠側先畫（在頭殼底下），近側後畫
        const u = (Mo.at ?? 0.1) * shell.L, th = sg * (Mo.th ?? 2.3), Nn = shell.Ng(u, th), T = shell.fr(u).T, P = add(shell.S(u, th), mul(Nn, -0.6));
        const ml = Mo.len ?? 9, r = Mo.r ?? 2.4, inw = shell.fr(u).Lat, side = sg > 0 ? -1 : 1;
        const d1 = norm(add(mul(T, -0.8), add(mul(Nn, 0.3), [0, 0, -0.5]))), p1 = add(P, mul(d1, ml * 0.55));
        const d2 = norm(add(mul(T, -0.5), add(mul(inw, side * 0.9 * (sg > 0 ? 1 : 1)), [0, 0, -0.2]))), p2 = add(p1, mul(d2, ml * 0.45));
        const tb = new Tube({ name: `larvaMouth${sg > 0 ? 'f' : 'n'}`, pts: [P, p1, p2], prof: [[0, r, r], [0.5, r * 0.75, r * 0.75], [1, 0.25, 0.25]], frame: 'pt', step: 0.6 });
        units.push({ name: tb.name, layer, kind: 'larvaMouth', t: tb, ...(sg > 0 ? { before: 'larvaHead' } : { after: 'larvaHead' }), fill: Mo.fill || 'mouth', alpha: Mo.alpha || 'prolegA', rampIn: 1, rampOut: 2, shadow: false });
      }
    }
  }
  function headDetails(U) { // 頭殼的細節：倒 Y 縫（墨線）、單眼（一小彎墨點＋反光；照 shell 的 th 兩側都放，看得到的才畫）
    const O = H.ocelli, dots = [], liftDots = [], strokes = [], P2 = ctx.P2;
    const Su = SH.suture === false ? null : (SH.suture || {});
    if (Su) { const w = Su.w ?? 1.1, path = (q, sg) => [q * shell.L, q >= 0.5 ? 0 : sg * 0.95 * (0.5 - q) / 0.5]; // 頸那半段背中線，前半段分兩叉往前下
      for (const [qa, qb, sg] of [[0.5, 0.97, 0], [0.16, 0.5, -1], [0.16, 0.5, 1]]) { let cur = null;
        for (let j = 0; j <= 24; j++) { const q = qa + (qb - qa) * j / 24, [u, th] = path(q, sg);
          if (!shell.inArc(th, shell.arcAt(u), 0.06)) { cur = null; continue; }
          if (!cur) { cur = { p: [], w: [] }; strokes.push(cur); }
          cur.p.push(P2(shell.S(u, th))); cur.w.push(w * (0.45 + 0.75 * shell.shade(u, th).D) * Math.sin(PI * (0.08 + 0.84 * j / 24))); } } }
    if (O) { const [q0, t0] = O.at || [0.3, 1.0], n = O.n ?? 6, rr = O.r ?? 1.8, sz = O.size ?? 4.5; // size：那一彎的半徑（世界單位）
      for (const sg of [-1, 1]) for (let i = 0; i < n; i++) {
        const a = PI * (0.1 + 0.8 * i / max(1, n - 1)), u = q0 * shell.L + sz * Math.cos(a), th = sg * (t0 - sz * Math.sin(a) / max(1, shell.rho(u)) + sz * 0.5 / max(1, shell.rho(u)));
        if (!shell.inArc(th, shell.arcAt(u), 0.08)) continue;
        const p = P2(shell.S(u, th)); strokes.push({ poly: ctx.circlePoly(p, rr, 12) }); liftDots.push({ p: [p[0] + ctx.L2[0] * rr * 0.4, p[1] + ctx.L2[1] * rr * 0.4], r: max(0.6, rr * 0.4) });
      } }
    return { strokes, dots, liftDots };
  }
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
  const Lg = sp.legs;
  if (Lg) {
    ctx.kind('larvaLeg', {
      hatch: { ring: { h: 2.4, W: 1.0, g: (s) => swell(s.D, 0.2, 0.92) } },
      outw: [0.45, 1.7], stipple: 3.2, blur: 0.8, glow: false, gilt: false, fill: 'leg', alpha: 'prolegA', wet: 0.4, hammer: false,
      details: (U) => jointRings(U, [0.3, 0.6, 0.8]),
    }, { shared: true });
    for (const [i, s] of (Lg.s || [0.13, 0.17, 0.21]).entries()) for (const sg of Lg.far ? [-1, 1] : [-1]) {
      const u = s * L, th = sg * (Lg.th ?? 2.3), Nn = t.Ng(u, th), T = t.fr(u).T, P = add(t.S(u, th), mul(Nn, -0.8));
      const ln = Lg.len ?? 16, r = Lg.r ?? 2.2, fwd = Lg.fwd ?? 0.35;
      const p1 = add(P, mul(norm(add(Nn, [0, 0, -0.7])), ln * 0.34));                      // 基節：往外下
      const p2 = add(p1, mul(norm(add([0, 0, -1], add(mul(T, -fwd), mul(Nn, 0.15)))), ln * 0.36)); // 腿節：往下、略往頭
      const p3 = add(p2, mul(norm(add([0, 0, -0.5], add(mul(T, -fwd * 1.6), mul(Nn, -0.55)))), ln * 0.3)); // 跗節＋爪：往內勾
      const pr = [[0, r, r], [0.25, r * 0.9, r * 0.9], [0.3, r * 0.45, r * 0.45], [0.35, r * 0.8, r * 0.8], // 基節｜腿節（節間收一圈）
        [0.55, r * 0.68, r * 0.68], [0.6, r * 0.32, r * 0.32], [0.65, r * 0.6, r * 0.6], // 脛跗節
        [0.76, r * 0.5, r * 0.5], [0.8, r * 0.26, r * 0.26], [0.85, r * 0.34, r * 0.34], [1, 0.05, 0.05]]; // 爪：收尖往內勾
      const tb = new Tube({ name: `larvaLeg${i}${sg > 0 ? 'f' : 'n'}`, pts: [P, p1, p2, p3], prof: pr, frame: 'pt', step: 0.6 });
      units.push({ name: tb.name, layer, kind: 'larvaLeg', t: tb, ...(sg > 0 ? { before: first } : { after: last }), fill: Lg.fill || 'leg', alpha: Lg.alpha || 'prolegA', rampIn: 1, rampOut: 2, shadow: false,
        ...(Lg.claw ? { zones: [{ fill: Lg.claw.fill || 'claw', ...(Lg.claw.alpha ? { alpha: Lg.claw.alpha } : {}), th: [0, PI], s: [0.8, 1], soft: 0.6 }] } : {}) });
    }
  }
  function jointRings(U, qs) { // 節間一圈墨線（腿）
    const tt = U.t, strokes = [];
    if (Lg && Lg.joints === false) return { strokes };
    for (const q of qs) { const u = q * tt.L, a = tt.arcAt(u); if (!a) continue; const st = { p: [], w: [] };
      for (let j = 0; j <= 10; j++) { const th = a[0] + (a[1] - a[0]) * j / 10; st.p.push(ctx.P2(tt.S(u, th))); st.w.push(1.25 * Math.sin(PI * j / 10)); } strokes.push(st); }
    return { strokes };
  }
  const Pr = sp.prolegs, HK = Pr && Pr.hooks ? (Pr.hooks === true ? {} : Pr.hooks) : null;
  if (HK) ctx.kind('prolegHook', { // 跟 proleg 一樣，多腳底一圈趾鉤
    hatch: { ring: { h: 3.0, W: 1.2, g: (s) => swell(s.D, 0.28, 0.92) } },
    outw: [0.5, 2.0], stipple: 3.2, blur: 1.2, glow: false, gilt: false, fill: 'proleg', alpha: 'prolegA', wet: 0.3, hammer: false,
    details: (U) => { const tt = U.t, u0 = (HK.at ?? 0.7) * tt.L, u1 = tt.L * 0.985, a = tt.arcAt((u0 + u1) / 2), strokes = []; if (!a) return { strokes };
      const n = HK.n ?? 9, w = HK.w ?? 0.8; // 腳底一圈趾鉤：靠腳底那段一排沿腳方向的短墨線（像一排小鉤），根細尖粗
      for (let j = 0; j < n; j++) { const th = a[0] + (a[1] - a[0]) * (j + 0.5) / n, st = { p: [], w: [] };
        for (let k = 0; k <= 4; k++) { const uu = u0 + (u1 - u0) * k / 4; st.p.push(ctx.P2(tt.S(uu, th))); st.w.push(w * (0.3 + 1.4 * k / 4)); } strokes.push(st); }
      return { strokes }; },
  }, { shared: true });
  if (Pr) for (const [i, s] of (Pr.s || [0.55, 0.62, 0.69, 0.76, 0.95]).entries()) for (const sg of Pr.far ? [-1, 1] : [-1]) {
    const u = s * L, th = sg * (Pr.th ?? 2.5), N = t.Ng(u, th), P = add(t.S(u, th), mul(N, -1)), len = Pr.len ?? 10, r = Pr.r ?? 4;
    const d = norm(add(N, [0, 0, -0.8]));
    const tb = new Tube({ name: `proleg${i}${sg > 0 ? 'f' : 'n'}`, pts: [P, add(P, mul(d, len * 0.5)), add(P, mul(d, len))], prof: [[0, r, r], [0.6, r * 0.8, r * 0.8], [0.85, r * 0.9, r * 0.9], [1, r * 0.5, r * 0.5]], frame: 'pt', step: 0.8, cap: true });
    units.push({ name: tb.name, layer, kind: HK ? 'prolegHook' : 'proleg', t: tb, ...(sg > 0 ? { before: first } : { after: last }), fill: Pr.fill || 'proleg', alpha: Pr.alpha || 'prolegA', rampIn: 1, rampOut: 1, shadow: false,
      ...(HK && HK.fill ? { zones: [{ fill: HK.fill, ...(HK.alpha ? { alpha: HK.alpha } : {}), th: [0, PI], s: [HK.at ?? 0.7, 1], soft: 1 }] } : {}) });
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
