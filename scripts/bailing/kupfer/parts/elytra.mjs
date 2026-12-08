// elytra（三、8 共用部位，編輯部自訂 12-08）：甲蟲的翅鞘——一片蓋在背上的硬殼（左右兩片合起來看是一個殼，中間一道縫）。
// 殼＝一根沿主幹中軸 s0～s1 的管，比身體大一圈、往背那側抬，下緣露出一點腹；頭端平切（核心 cap：肩的端面），尾端收圓。
// 縫（suture）＝背中線一道深溝；縱溝列＝幾道淡溝；刻點＝殼上顆粒；殼緣＝下緣一圈換色（描金、焦黑）；放射金紋＝從肩往尾散開的幾道細色帶。
// 原稿：{ "use":"elytra", "s":[0.32,1.0]（殼從主幹哪裡到哪裡；肩在 s0）, "grow":1.08（比身體大多少）, "lift":0.22（往背抬，身體半高的比例）,
//   "tip":0.35（尾端收到多細，0 收尖）, "shoulder":0.9（肩那端的大小比例）,
//   "suture"?:{ "dark":0.9, "w":1.6（世界單位）, "fill"? }（預設有）, "grooves"?:{ "n":3（每側幾道）, "dark":0.4 },
//   "pits"?:{ "n":300, "r":[0.6,1.2], "seed":4 }（刻點＝墨點）, "rim"?:{ "fill":"rim", "w":0.25（下緣多寬，弧度）, "alpha"? },
//   "rays"?:{ "n":5, "fill":"gold", "w":0.04（弧度）, "from":0.05, "alpha"? }（放射金紋：從肩往尾、往兩側散開）,
//   "spots"?:[[s, th, r]…]（圓斑：瓢蟲七點；th 帶號）, "spotFill":"spot", "spotAlpha"?,
//   "fill":"elytra", "alpha":"elytraA", "wet":0.85（硬殼亮）, "gilt"?:false（殼緣描金：寫 true 用原稿 gilt 漸層）, "layer":"body", "name":"elytra" }
// 大小：殼一個約 60～120 KB（照大小）；刻點一點約 30 bytes；圓斑一個約 5 KB；放射紋一道＝10 段分區約 50 KB（金紋多就貴）。張開飛行的翅鞘沒做（要的話寫專屬模組）。
export default function elytra(ctx, sp) {
  const { m, R, L, Tube, swell, add, sub, mul, norm, len, mix } = ctx;
  const { PI, abs, max, min, exp } = Math;
  const t = m.main, nm = sp.name || 'elytra', layer = sp.layer || 'body', last = R.seams ? 'head' : 'body';
  ctx.kind('elytra', {
    hatch: { ring: { h: 3.0, W: 1.25, g: (s) => swell(s.D, 0.1, 0.85) }, long: { h: 3.6, W: 1.05, c: 0.12, g: (s) => swell(s.D, 0.3, 0.92, 1) } },
    outw: [0.7, 2.8], stipple: sp.stipple ?? 2.4, blur: 1.6, glow: false, gilt: !!sp.gilt, fill: 'elytra', alpha: 'elytraA', wet: sp.wet ?? 0.85, hammer: true,
    ...(sp.suture !== false || sp.grooves ? { details: (U) => detail(U) } : {}),
  }, { shared: true });
  const [s0, s1] = sp.s || [0.32, 1.0], grow = sp.grow ?? 1.08, lift = sp.lift ?? 0.22, tipK = sp.tip ?? 0.35, sh = sp.shoulder ?? 0.9, N = 9;
  const pts = [], prof = [];
  for (let i = 0; i <= N; i++) {
    const q = i / N, u = min(t.L - 0.5, max(0.5, mix(s0, s1, q) * t.L)), C = t.fr(u).C, top = t.S(u, 0), side = t.S(u, PI / 2), hh = len(sub(top, C)), hw = len(sub(side, C));
    const up = norm(sub(top, C)), k = q < 0.15 ? mix(sh, 1, q / 0.15) : q > 0.6 ? mix(1, tipK, ((q - 0.6) / 0.4) ** 1.6) : 1;
    pts.push(add(C, mul(up, hh * lift * (q > 0.85 ? 1 - (q - 0.85) / 0.15 * 0.5 : 1))));
    prof.push([q, max(0.6, hw * grow * k), max(0.6, hh * (grow - lift * 0.5) * k)]);
  }
  const el = new Tube({ name: nm, pts, prof, frame: 'z', step: 1, cap: true });
  const zones = [];
  const Rm = sp.rim; if (Rm) zones.push({ fill: Rm.fill || 'rim', ...(Rm.alpha ? { alpha: Rm.alpha } : {}), th: [PI / 2 + 0.15 - (Rm.w ?? 0.25), PI], s: [0, 1], soft: 2, tone: 0.85 });
  const Ry = sp.rays; if (Ry) for (let i = 0; i < (Ry.n ?? 5); i++) { // 放射紋：每道是一串短分區，角度沿殼往兩側散
    const th1 = 0.25 + (PI / 2) * i / max(1, (Ry.n ?? 5) - 1) * 0.85, w = Ry.w ?? 0.04, a = Ry.from ?? 0.05;
    for (let j = 0; j < 10; j++) { const q0 = a + (1 - a) * j / 10, q1 = a + (1 - a) * (j + 1) / 10, th = 0.08 + (th1 - 0.08) * (q0 + q1) / 2;
      zones.push({ fill: Ry.fill || 'gold', ...(Ry.alpha ? { alpha: Ry.alpha } : {}), th: [th - w, th + w], s: [q0, q1 + 0.01], soft: Ry.soft ?? 2.5 }); }
  }
  for (const [s, th, r] of sp.spots || []) { const u = s * el.L, rho = max(1, el.rho(u)); zones.push({ fill: sp.spotFill || 'spot', ...(sp.spotAlpha ? { alpha: sp.spotAlpha } : {}), round: true, signed: true, th: [th - r / rho, th + r / rho], s: [s - r / el.L, s + r / el.L], soft: 1.5 }); }
  // 縫與縱溝：殼的花紋（排線變密），不加檔案大小
  const Su = sp.suture === false ? null : (sp.suture || {}), Gr = sp.grooves;
  if (Su || Gr) {
    const sw = Su ? (Su.w ?? 1.6) : 0, gth = Gr ? Array.from({ length: Gr.n ?? 3 }, (_, i) => 0.35 + 1.0 * i / max(1, (Gr.n ?? 3) - 1)) : [];
    el.stripe = (u, th) => { const rho = max(1, el.rho(u)), a = abs(th); let v = Su ? (Su.dark ?? 0.9) * exp(-(((a * rho) / sw) ** 2)) : 0;
      for (const g of gth) v = max(v, (Gr.dark ?? 0.4) * exp(-((((a - g) * rho) / 1.2) ** 2))); return v; };
  }
  function detail(U) { // 刻點＝殼上的墨點
    const P = sp.pits, dots = []; if (!P) return { strokes: [], dots };
    const r = ctx.rng(P.seed ?? 4), [r0, r1] = P.r || [0.6, 1.2];
    for (let i = 0; i < (P.n ?? 300); i++) { const u = r() * el.L, th = (r() - 0.5) * 2 * (PI / 2 + 0.1), rr = mix(r0, r1, r());
      if (!el.inArc(th, el.arcAt(u), 0.05)) continue; dots.push({ p: ctx.P2(el.S(u, th)), r: rr }); }
    return { strokes: [], dots };
  }
  return { units: [{ name: nm, layer, kind: 'elytra', t: el, after: sp.after || last, fill: sp.fill || 'elytra', alpha: sp.alpha || 'elytraA', rampIn: 2, rampOut: 2, ...(zones.length ? { zones } : {}) }] };
}
