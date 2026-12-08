// scale（三、8 共用部位，編輯部自訂 12-08）：很多片重複排在身體表面——松果鱗（igel1）、栗殼長刺（igel2）、樺皮薄片（hirsch）、八音盒音梳（spieluhr）。
// 每片＝一片扁片（ctx.flat），根貼在主幹表面、往尾巴那頭斜躺並翹起；只排朝看的人那面（背面白排），一排一排錯開。
// 疊法：靠尾巴的那排先畫、靠頭的後畫（每片的尖蓋住後一排的根，像松果、魚鱗）；同一排裡離看的人遠的先畫。
// 原稿：{ "use":"scale", "shape":"cone"（松果鱗：寬圓頭）|"spine"（長刺：細長收尖）|"flake"（樺皮：橫寬的薄片、尖端捲）|"comb"（音梳：長方鋼片）,
//   "s":[0.25,0.85]（主幹的哪一段）, "th":[-2.6,2.6]（截面角範圍；0＝背頂，照 zones 的 signed th）, "rows":8, "per":10（每排幾片，整圈算）,
//   "len"?, "w"?（片長、半寬，世界單位；不寫＝照排距自動：長＝排距×1.9、半寬＝片距×0.6，蓋滿不露底）, "lift":0.35（翹起，0 貼平～1 豎直；刺給 0.6～0.8）, "jitter":0.15（長短、角度亂一點）,
//   "taper"?:[頭端比例, 尾端比例]（片長沿 s 變化，預設 [0.7,1]）, "face"?:0.15（只排法向·看的方向大於這個值的位置）,
//   "fill":"scale", "alpha":"scaleA", "rimFill"?（片尖一圈換色：松果鱗尖深褐；用核心 marks）, "step"?, "angle"?（羽枝＝片上細紋）,
//   "layer":"body", "before"/"after"?（預設 after 主幹最後一段）, "seed":3, "name"? }
// 大小：一片約 3～5 KB（羽枝多的大）；松果背 8 排×10＝約 50 片可見約 200 KB；栗刺 150 根（spine 無羽枝）約 300 KB。
export default function scale(ctx, sp) {
  const { flat, m, add, sub, mul, norm, cross, dot, V, rng } = ctx;
  const { PI, max, min } = Math;
  ctx.kind('scaleFlake', { flat: true, outw: [0.45, 1.5], glow: false, gilt: false, fill: 'scale', alpha: 'scaleA', wet: 0.15, hammer: false }, { shared: true });
  const shape = sp.shape || 'cone', R = rng(sp.seed ?? 3), t = m.main, nm = sp.name || 'sc';
  const SH = {
    cone: { w: [[0, 0.45], [0.3, 0.9], [0.7, 1], [0.92, 0.7], [1, 0]], barbs: { step: 3.6, angle: 14, W: 0.6, side: 'both' }, rachis: 0.6 },
    spine: { w: [[0, 1], [0.3, 0.7], [1, 0.05]], barbs: { side: 'none' }, rachis: 0.5 },
    flake: { w: [[0, 1], [0.5, 0.95], [0.85, 0.8], [1, 0.4]], barbs: { step: 2.8, angle: 82, W: 0.55, side: 'both' }, rachis: 0 },
    comb: { w: [[0, 1], [0.95, 1], [1, 0.6]], barbs: { side: 'none' }, rachis: 0.4 },
  }[shape];
  if (!SH) throw new Error(`scale 的 shape 要是 cone／spine／flake／comb（現在是 ${shape}）`);
  const [s0, s1] = sp.s || [0.25, 0.85], [a0, a1] = sp.th || [-2.6, 2.6], rows = sp.rows ?? 8, per = sp.per ?? 10, face = sp.face ?? 0.15;
  const ds = (s1 - s0) * t.L / max(1, rows), lift = sp.lift ?? 0.35, jit = sp.jitter ?? 0.15, [tp0, tp1] = sp.taper || [0.7, 1];
  const list = [];
  for (let r = 0; r < rows; r++) {
    const q = rows > 1 ? r / (rows - 1) : 0.5, s = s0 + (s1 - s0) * q, u = s * t.L, f = t.fr(min(u, t.L - 1e-3)), kl = tp0 + (tp1 - tp0) * q;
    const rr = ctx.len(sub(t.S(u, 0), f.C)), L = sp.len ?? ds * 1.9, W = sp.w ?? rr * (a1 - a0) / per * 0.6;
    for (let k = 0; k < per; k++) {
      const th = a0 + (a1 - a0) * ((k + (r % 2) * 0.5) / per) + (R() - 0.5) * jit * 0.3, N = t.Ng(u, th);
      if (dot(N, V) < face) continue;
      const P = add(t.S(u, th), mul(N, -0.5)), Tt = norm(sub(f.T, mul(N, dot(f.T, N)))), la = lift * (1 + (R() - 0.5) * jit);
      const d = norm(add(mul(Tt, 1 - la), mul(N, la))), l = L * kl * (1 + (R() - 0.5) * jit), w = W * kl * (1 + (R() - 0.5) * jit * 0.5);
      const nn = norm(sub(N, mul(d, dot(N, d)))), side = norm(cross(nn, d));
      const curl = shape === 'flake' ? mul(N, l * 0.25) : [0, 0, 0];
      const pts = [P, add(P, mul(d, l * 0.5)), add(add(P, mul(d, l)), curl)];
      list.push({ key: -s * 1000 + dot(P, V) * 0.01, u: { name: `${nm}${r}_${k}`, pts, normal: shape === 'spine' ? norm(add(nn, mul(side, 0))) : nn,
        w: SH.w.map(([x, y]) => [x, w * y]), barbs: { ...SH.barbs, ...(sp.step ? { step: sp.step } : {}), ...(sp.angle ? { angle: sp.angle } : {}) }, rachis: SH.rachis,
        fill: sp.fill || 'scale', alpha: sp.alpha || 'scaleA', res: sp.res ?? 10,
        ...(sp.rimFill ? { marks: [{ s: [0.72, 1], v: [-1, 1], fill: sp.rimFill, soft: 2 }] } : {}) } });
    }
  }
  const last = ctx.R.seams ? 'head' : 'body', ord = sp.before ? { before: sp.before } : { after: sp.after || last }, layer = sp.layer || 'body';
  list.sort((a, b) => a.key - b.key);
  return { units: list.map((x) => flat({ layer, kind: 'scaleFlake', ...ord, ...x.u })) };
}
