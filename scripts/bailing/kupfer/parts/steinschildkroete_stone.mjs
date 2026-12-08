// steinschildkroete_stone（三、8 花二 苔蘚石龜專屬，編輯部自訂 12-08）：龜背那塊圓灰石。
// 照 dome 的 hemi 改：平面是橢圓（rx 左右、ry 前後）、表面一顆顆鈍起伏（bump 只改明暗，排線跟著疏密＝石面坑窪；cushions＝殼頂苔墊小鼓包）。
// 直立管的殼頂（俯角看得到整圈截面的那塊）核心當端面畫，不吃 zones → 底色 fill 給殼頂的苔色，石色用 zones 從 s 0.3 往下鋪。
// 中軸要直（試過微歪：離垂直 11.5° 上下框會換算法，殼面撕開）；lean < 11。
// 原稿：{ "use":"steinschildkroete_stone", "at":[X,Y,z]（頂點，畫面座標＋離地）, "h":160, "rx":205, "ry":180, "lean":6, "prof"?:[[q, 半徑比例]…],
//   "lumps":{ n:14, r:[30,60], amp:[-6,8], seed:3 }, "cushions"?:{ n:60, s:[0,0.45], r:[10,18], amp:[3,7], seed:7 },
//   "zones"?:[{ fill, alpha?, th, s?, soft?, round?, signed?, tone? }]（核心 zones，s 沿殼 0 頂～1 緣）,
//   "fill":"mossBed", "alpha":"mossBedA", "name":"shell", "layer":"body", "ringH":4.0, "stip":4.0 }
export default function stone(ctx, sp) {
  const { Tube, swell, fromScreen, add, mul, norm, hash } = ctx;
  const { PI, sin, cos, exp, max } = Math;
  ctx.kind('stoneShell', {
    hatch: { ring: { h: sp.ringH ?? 4.0, W: 1.5, g: (s) => swell(s.D, 0.18, 0.93) }, long: { h: 4.8, W: 1.0, c: 0.12, g: (s) => swell(s.D, 0.5, 0.96, 1) } },
    outw: [0.8, 2.8], stipple: sp.stip ?? 4.0, blur: 1.8, glow: false, gilt: false, fill: 'stone', alpha: 'stoneA', wet: 0.06, hammer: true,
  });
  const h = sp.h ?? 160, rx = sp.rx ?? 205, ry = sp.ry ?? rx, nm = sp.name || 'shell', layer = sp.layer || 'body';
  const apex = fromScreen(sp.at), lean = (sp.lean ?? 6) * PI / 180;
  const ax = norm([0, -sin(lean), -cos(lean)]); // 頂點→殼緣：朝下，殼頂往遠處仰
  const pr = sp.prof || [[0, 0], [0.04, 0.38], [0.15, 0.68], [0.35, 0.88], [0.6, 0.97], [0.85, 1], [1, 1]];
  const pts = [0, 0.25, 0.5, 0.75, 1].map((q) => add(apex, mul(ax, h * q)));
  // frame 'z'：直立管 Lat＝−x、Up＝+y（離垂直 11.5° 內），所以半寬 a＝左右 rx、半高 b＝前後 ry
  const t = new Tube({ name: nm, pts, prof: pr.map(([s, k]) => [s, rx * k, ry * k]), frame: 'z', step: 1, cap: true });
  const lumps = [];
  const Lm = sp.lumps || {}, nL = Lm.n ?? 14, sd = Lm.seed ?? 3, [r0, r1] = Lm.r || [30, 60], [a0, a1] = Lm.amp || [-6, 8];
  for (let i = 0; i < nL; i++) lumps.push({ u: (0.08 + 0.84 * hash(i, sd, 1)) * t.L, th: (hash(i, sd, 2) - 0.5) * 2 * PI, r: r0 + (r1 - r0) * hash(i, sd, 3), a: a0 + (a1 - a0) * hash(i, sd, 4) });
  if (sp.cushions) {
    const C = sp.cushions, n = C.n ?? 60, sc = C.seed ?? 7, [cs0, cs1] = C.s || [0, 0.45], [cr0, cr1] = C.r || [10, 18], [ca0, ca1] = C.amp || [3, 7];
    for (let i = 0; i < n; i++) lumps.push({ u: (cs0 + (cs1 - cs0) * hash(i, sc, 1)) * t.L, th: (hash(i, sc, 2) - 0.5) * 2 * PI, r: cr0 + (cr1 - cr0) * hash(i, sc, 3), a: ca0 + (ca1 - ca0) * hash(i, sc, 4) });
  }
  t.bump = (u, th) => {
    let v = 0; const f = t.fr(u), rho = max(12, (f.a + f.b) / 2);
    for (const L of lumps) { let dt = th - L.th; dt -= 2 * PI * Math.round(dt / (2 * PI)); const du = u - L.u, dd = dt * rho; v += L.a * exp(-(du * du + dd * dd) / (L.r * L.r)); }
    return v;
  };
  return { units: [{ name: nm, layer, kind: 'stoneShell', t, fill: sp.fill || 'stone', alpha: sp.alpha || 'stoneA', rampIn: 3, rampOut: 3, ...(sp.zones ? { zones: sp.zones } : {}) }] };
}
