// branch（三、8 共用部位，編輯部自訂 12-08）：會分岔的管——鹿角、樹枝、藤、根鬚（琥珀花的金根、曼德拉草的根）；末端可長小葉或芽。
// 遞迴：一根管走完在末端（或沿途）分成兩三支，每代變細變短、方向轉開、帶一點彎；管數有上限（每根管一個單元）。
// 原稿：{ "use":"branch",
//   "root":[X,Y,z]（畫面座標＋離地，跟 spine 同寫法）或 "on":{ s, th }（長在主幹表面）,
//   "dir":[x,y,z]（世界方向；預設往上 [0,0,1]；根鬚寫往下）, "len":120, "r":8,
//   "depth":3（分幾代）, "fork":2（每代分幾支）, "angle":32（分開幾度）, "shrink":0.72（每代長度比）, "thin":0.62（每代粗細比）,
//   "bend":0.18（每根彎多少）, "droop":0（往下垂：根鬚、柳枝給 0.2～0.5）, "twist":0（分岔面每代轉幾度；鹿角給 90）,
//   "side":0（沿途另外長幾根側枝；鹿角的眉叉給 1）, "max":40（管數上限）, "seed":5,
//   "tips"?:{ leaf:{ len:22, w:7, fill:"folium", alpha:"foliumA" } 或 bud:{ r:4, fill:"bud" } }（末端長小葉或芽）,
//   "fill":"bark", "alpha":"barkA", "kind"?:"bark"（線法：環線＋長線，啞光；金根寫 "wet":0.9 配金色調色盤）,
//   "layer":"body", "before"/"after"?, "name"? }
// 大小：一根管約 8～15 KB（照長短）；depth 3、fork 2＝1＋2＋4＋8＝15 根約 150 KB；末端小葉一片約 3 KB。
export default function branch(ctx, sp) {
  const { Tube, swell, fromScreen, add, sub, mul, norm, cross, dot, m, rng, flat, V } = ctx;
  const { PI, sin, cos, max, abs } = Math;
  ctx.kind('bark', {
    hatch: { ring: { h: 3.4, W: 1.2, g: (s) => swell(s.D, 0.28, 0.92) }, long: { h: 4.2, W: 1.0, c: 0.1, g: (s) => swell(s.D, 0.5, 0.95, 1) } },
    outw: [0.6, 2.3], stipple: 3.2, blur: 1.4, glow: false, gilt: true, fill: 'bark', alpha: 'barkA', wet: 0.15, hammer: true,
  }, { shared: true });
  if (sp.tips && sp.tips.leaf) ctx.kind('leaf', { flat: true, outw: [0.45, 1.3], glow: false, gilt: false, fill: 'folium', alpha: 'foliumA', wet: 0.1, hammer: false }, { shared: true });
  const R = rng(sp.seed ?? 5), nm = sp.name || 'br', layer = sp.layer || 'body', ord = sp.before ? { before: sp.before } : sp.after ? { after: sp.after } : {};
  const units = [], tips = [], MAX = sp.max ?? 40;
  let root, d0 = norm(sp.dir || [0, 0, 1]);
  if (sp.root) root = fromScreen(sp.root);
  else { const o = sp.on || { s: 0.1, th: 0 }, t = m.main, u = (o.s ?? 0.1) * t.L, th = o.th ?? 0; root = add(t.S(u, th), mul(t.Ng(u, th), -(sp.r ?? 8) * 0.5)); if (!sp.dir) d0 = t.Ng(u, th); }
  const perp = (d) => norm(cross(d, abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const rot = (v, k, a) => add(add(mul(v, cos(a)), mul(cross(k, v), sin(a))), mul(k, dot(k, v) * (1 - cos(a)))); // v 繞單位軸 k 轉 a
  const bendA = sp.bend ?? 0.18, droop = sp.droop ?? 0, fork = sp.fork ?? 2, ang = (sp.angle ?? 32) * PI / 180, depth = sp.depth ?? 3;
  let count = 0;
  const grow = (P, d, len, r, lv, plane) => {
    if (count >= MAX) return; count++;
    const side = perp(d), bv = norm(add(mul(side, (R() - 0.5) * 2), mul(plane, (R() - 0.5)))), pts = [P];
    let q = P, dd = d;
    for (let k = 1; k <= 3; k++) { dd = norm(add(add(dd, mul(bv, bendA * (R() - 0.3) * 0.7)), [0, 0, -droop * 0.35 * k / 3])); q = add(q, mul(dd, len / 3)); pts.push(q); }
    const r1 = r * (lv >= depth ? 0.18 : (sp.thin ?? 0.62) * 1.05), t = new Tube({ name: `${nm}${count}`, pts, prof: [[0, r, r], [0.5, (r + r1) / 2, (r + r1) / 2], [1, r1, r1]], frame: 'pt', step: 1.2, cap: true });
    units.push({ name: t.name, layer, kind: sp.kind || 'bark', t, ...ord, fill: sp.fill || 'bark', alpha: sp.alpha || 'barkA', rampIn: 2, rampOut: 2 });
    if (lv >= depth) { tips.push({ P: q, d: dd }); return; }
    const pl = norm(rot(plane, dd, (sp.twist ?? 0) * PI / 180));
    for (let k = 0; k < fork; k++) {
      const a = fork === 1 ? (R() - 0.5) * ang : -ang / 2 + ang * k / (fork - 1) + (R() - 0.5) * ang * 0.3;
      grow(q, norm(rot(dd, pl, a)), len * (sp.shrink ?? 0.72) * (0.85 + 0.3 * R()), r1 / 1.05, lv + 1, pl);
    }
    for (let k = 0; k < (sp.side ?? 0); k++) { const f = 0.3 + 0.3 * R(), P2_ = pts[1]; grow(add(P2_, mul(sub(pts[2], pts[1]), f)), norm(rot(dd, pl, (k % 2 ? 1 : -1) * ang * 1.3)), len * 0.45, r * 0.55, lv + 1, pl); }
  };
  const v0 = sub(V, mul(d0, dot(V, d0))), pl0 = Math.hypot(...v0) > 1e-3 ? norm(v0) : perp(d0); // 分岔面預設＝畫面（繞看的方向轉），分支才攤得開
  grow(root, d0, sp.len ?? 120, sp.r ?? 8, 1, pl0);
  const T = sp.tips || {};
  for (const [i, tp] of tips.entries()) {
    if (T.leaf) { const l = T.leaf.len ?? 22, w = T.leaf.w ?? 7, dd = norm(add(tp.d, [0, 0, 0.3])), nn = norm(sub(add(V, [0, 0, 0.5]), mul(dd, dot(add(V, [0, 0, 0.5]), dd))));
      units.push(flat({ name: `${nm}L${i}`, layer, kind: 'leaf', ...ord, pts: [tp.P, add(tp.P, mul(dd, l * 0.5)), add(tp.P, mul(dd, l))], normal: nn,
        w: [[0, w * 0.2], [0.35, w], [0.8, w * 0.6], [1, 0]], barbs: { step: 4, angle: 40, W: 0.7, side: 'both' }, rachis: 0.8, fill: T.leaf.fill || 'folium', alpha: T.leaf.alpha || 'foliumA' })); }
    if (T.bud) { const r = T.bud.r ?? 4, X = mul(perp(V), r), c = add(tp.P, mul(tp.d, r * 0.8));
      const pr = [0, 0.15, 0.5, 0.85, 1].map((q) => { const y = Math.sqrt(max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, y, y]; });
      const t = new Tube({ name: `${nm}B${i}`, pts: [sub(c, X), c, add(c, X)], prof: pr, frame: 'pt', step: 0.5 });
      units.push({ name: t.name, layer, kind: 'knob', t, ...ord, fill: T.bud.fill || 'bud', alpha: T.bud.alpha || 'budA', rampIn: 2, rampOut: 2, shadow: false }); }
  }
  return { units };
}
