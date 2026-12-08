// 水面小窩（parts/wasserlaeufer_pit.mjs，三、7 鱗二 wasserlaeufer 線專屬；編輯部自訂 12-08）
// 雨池水黽 look：「腳尖踩的地方，水面凹下一個小窩」。道具，自成一層（照 perch.mjs 前例：不投影、不進剪影、不錘金箔）。
// 一個小窩＝水面上一片極扁的圓盤（只給淡彩，不描外框、不墊紙底），窩本身全用細節墨線畫在畫面上：
//   窩壁朝光那半邊在陰影裡＝一排橫向細線（越深越粗，像銅版圖譜裡刻水的橫線）；背光那半邊受光＝一道白色提亮的月牙；
//   窩緣一圈細墨線（朝光那側粗、受光那側斷開），外面再一兩圈更淡的漣漪。
// 原稿寫法：
//   { "use": "wasserlaeufer_pit", "limbs": ["midNear", "hindNear", …], "r": 30, "rings": 2, "layer": "water" }
//   limbs＝在哪幾條核心 limbs 的腳尖底下做窩（照原稿 limbs 的 name；沒寫＝全部）；at＝[X, Y]（畫面座標，跟 spine 同一套）也可以另外加窩。
//   r＝窩緣半徑（世界單位）；deep＝窩壁陰影多濃（預設 1）；rings＝窩外漣漪幾圈（預設 2）；ringGap＝漣漪間距（r 的倍數，預設 0.42）；
//   hatch＝橫線間距（畫面 px，預設 2.4）；W＝橫線最粗（畫面 px，預設 1.25）；fill／alpha＝淡彩用調色盤哪一鍵（預設 water／waterA）。
//   layer 預設 water（要寫進原稿 layers，放在最底下）；回 pivots.water＝各窩中心的平均。
export default function wasserlaeuferPit(ctx, spec) {
  const { m, Tube, add, mul, swell, clamp, smooth, hash, LGT, P2, K, fromScreen } = ctx;
  const { sqrt, max, min, cos, sin, PI, hypot, atan2, abs } = Math;
  const R0 = spec.r ?? 30, deep = spec.deep ?? 1, nRing = spec.rings ?? 2, gap = spec.ringGap ?? 0.42;
  const HSTEP = spec.hatch ?? 2.4, WMAX = spec.W ?? 1.25;
  ctx.kind('pit', {
    hatch: { ring: { h: 999, W: 0, g: () => 0 } }, // 圓盤本身不排線，全部在 details 畫
    outw: [0, 0], stipple: 99, blur: 6, glow: false, gilt: false, leaf: false, hammer: false, wet: 0,
    fill: 'water', alpha: 'waterA', details: pitDetails, sketchDetails: true,
  });
  const want = spec.limbs ? new Set(spec.limbs) : null;
  const centers = [];
  for (const l of m.limbs) {
    if (want && !want.has(l.LM.name)) continue;
    const tip = l.leg.C[l.leg.C.length - 1];
    centers.push({ c: [tip[0], tip[1], 0], name: l.LM.name, r: (spec.size && spec.size[l.LM.name]) || R0 });
  }
  for (const [i, a] of (spec.at || []).entries()) { const P = fromScreen([a[0], a[1], 0]); centers.push({ c: [P[0], P[1], 0], name: 'at' + i, r: a[2] || R0 }); }
  const units = [];
  const nm = spec.name || 'pit';
  for (const C of centers) {
    // 圓盤要蓋到漣漪與兩側的水線（單元的墨線會被剪在圓盤裡）；淡彩用很淡的 waterA，看起來只是窩裡一層水色
    const Rd = C.r * (1 + gap * (nRing + 0.5)), Ax = Rd * (spec.wide ?? 1.7);
    const prof = [0, 0.06, 0.18, 0.34, 0.5, 0.66, 0.82, 0.94, 1].map((q) => { const y = sqrt(max(0, 1 - (2 * q - 1) ** 2)) * Rd; return [q, y, max(0.05, y * 0.015)]; });
    const A = [Ax, 0, 0];
    const t = new Tube({ name: `${nm}_${C.name}`, pts: [add(C.c, mul(A, -1)), C.c, add(C.c, A)], prof, frame: 'pt', step: 1.5 });
    t.pit = C;
    units.push({ name: t.name, layer: spec.layer || 'water', kind: 'pit', t, u0: 0, u1: t.L, inner: true, shadow: false, silhouette: false,
      outline: [], fill: spec.fill || 'water', alpha: spec.alpha || 'waterA', rampIn: 4, rampOut: 4 });
  }
  const avg = centers.reduce((a, C) => add(a, C.c), [0, 0, 0]);
  return { units, pivots: centers.length ? { water: mul(avg, 1 / centers.length) } : {} };

  // 窩的墨線（畫面座標）：橫線、月牙提亮、窩緣與漣漪
  function pitDetails(U) {
    const C = U.t.pit, c = C.c, r = C.r, k = K();
    const strokes = [], lifts = [], dots = [];
    const pt = (u, v) => P2([c[0] + u * r, c[1] + v * r, 0]);
    // 光在水面上的方向（世界 x、y，單位向量）
    const lx = LGT[0], ly = LGT[1], ll = hypot(lx, ly) || 1, Lx = lx / ll, Ly = ly / ll;
    // 窩的剖面 h(ρ)＝-(1-ρ²)²：坡度 4ρ(1-ρ²)；朝光的窩壁（徑向跟光同向）在陰影裡
    const dark = (u, v) => { const rho = hypot(u, v); if (rho >= 1 || rho < 1e-6) return 0; const sl = 4 * rho * (1 - rho * rho) / 1.54; return clamp(sl * (u * Lx + v * Ly) / rho * deep) * smooth(0.18, 0.5, rho); };
    const lit = (u, v) => { const rho = hypot(u, v); if (rho >= 1 || rho < 1e-6) return 0; const sl = 4 * rho * (1 - rho * rho) / 1.54; return clamp(-sl * (u * Lx + v * Ly) / rho * deep); };
    // 橫線：一列一列（世界 v 固定＝畫面上一道橫線），每列只畫陰影夠深的那幾段
    const pxPerV = hypot(...sub2(pt(0, 1), pt(0, 0))) || 1; // 世界 v 走 1（×r）在畫面上幾 px
    const dv = HSTEP / pxPerV, du = 1.2 / (r * k);
    let row = 0;
    for (let v = -1 + dv * 0.5; v < 1; v += dv, row++) {
      let s = null; const jit = 0.06 * (hash(row, 3, 41) - 0.5);
      for (let u = -1; u <= 1 + 1e-9; u += du) {
        const d = dark(u, v + jit * dv), w = WMAX * swell(d, 0.08, 0.85) * (0.85 + 0.3 * hash(row, (u * 20) | 0, 43));
        if (w > 0.18) { if (!s) { s = { p: [], w: [] }; strokes.push(s); } s.p.push(pt(u, v)); s.w.push(w); }
        else if (s) { s.p.push(pt(u, v)); s.w.push(0); s = null; }
      }
    }
    // 受光的窩壁：一道白色提亮的月牙（沿 ρ≈0.55 的弧，寬照受光多寡）
    { const s = { p: [], w: [] }; const a0 = atan2(-Ly, -Lx);
      for (let j = 0; j <= 24; j++) { const a = a0 + (j / 24 - 0.5) * PI * 1.1, q = 0.58; const L = lit(q * cos(a), q * sin(a)); s.p.push(pt(q * cos(a), q * sin(a))); s.w.push(2.2 * swell(L, 0.05, 0.8) * sin(PI * j / 24)); }
      lifts.push(s); }
    // 窩緣與漣漪：一圈細墨線，朝光那側粗，受光那側斷開；漣漪一圈比一圈淡、斷得更多
    for (let i = 0; i <= nRing; i++) {
      const q = 1 + gap * i, base = i === 0 ? 1.0 : 0.62 / i, n = 72;
      let s = null;
      for (let j = 0; j <= n; j++) {
        const a = j / n * 2 * PI, e = cos(a) * Lx + sin(a) * Ly; // e>0：朝光那側
        const brk = hash(i, (j / 6) | 0, 47) < (i === 0 ? 0.08 : 0.28) + (e < -0.2 ? 0.35 : 0);
        const w = brk ? 0 : base * (0.35 + 0.9 * swell((e + 1) / 2, 0.25, 0.95));
        const p = pt(q * cos(a) * (1 + 0.02 * sin(3 * a + i)), q * sin(a));
        if (w > 0.22) { if (!s) { s = { p: [], w: [] }; strokes.push(s); } s.p.push(p); s.w.push(w); }
        else if (s) { s.p.push(p); s.w.push(0); s = null; }
      }
    }
    // 水面：窩外上下幾道短橫線（銅版刻水的寫法），離窩越遠越短越細；朝光那側多一點
    const nW = spec.lines ?? 4;
    for (let i = 0; i < nW * 2; i++) {
      const sg = i % 2 ? 1 : -1, k2 = (i >> 1) + 1, v = sg * (1 + gap * 0.25 + (k2 - 0.5) * (HSTEP * 1.6) / pxPerV);
      if (abs(v) > 1 + gap * (nRing + 0.4)) continue;
      const half = sqrt(max(0, (1 + gap * (nRing + 0.4)) ** 2 - v * v)) * (sg * Ly > 0 ? 1.0 : 0.7) * (0.75 + 0.3 * hash(i, 1, 53));
      const off = -Lx * 0.35 * half, s = { p: [], w: [] };
      for (let j = 0; j <= 12; j++) { const q = j / 12, u = off + (q * 2 - 1) * half * 1.35; s.p.push(pt(u, v)); s.w.push(0.75 * WMAX * sin(PI * q) ** 0.7 * (1 - 0.18 * k2)); }
      strokes.push(s);
    }
    // 腳尖壓著的那一點：窩心一小點深墨
    { const p = pt(0, 0); dots.push({ p, r: 1.1 }); }
    return { strokes, dots, lifts, liftDots: [], gold: [] };
  }
  function sub2(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
}
