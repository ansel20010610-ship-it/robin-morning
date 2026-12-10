// tinte 線專屬（三、9 器一 12-08）：一支彎的長羽（墨水羽狐的尾、鵝毛筆狐的筆羽），羽尖沾墨＋墜一滴墨。編輯部自訂。
// 原稿：{ "use":"tinte_feather", "pts":[[X, Y, z]…], "w":[[s, 左半寬, 右半寬]…], "normal":[x,y,z],
//         "barbs":{…}, "rachis":1.8, "fill":"tailF", "alpha":"tailFA", "fringe":{ w, fill, alpha }, "marks":[…],
//         "tip":{ "from":0.88, "fill":"ink" }, "drop":{ "r":5, "len":12, "fill":"ink", "alpha":"inkA" },
//         "layer":"tail", "before":"tail" | "after":…, "name":"plume" }
//   pts：羽軸（根→尖）的畫面座標（跟 spine 同一套）＋離地高 z；幾點都行，模組用 Catmull-Rom 取成 res 點（預設 24）。
//   w：沿羽軸的半寬（世界單位），左＝cross(normal, 羽軸) 那側。normal：片面朝外（預設朝看的人略往上 [0,-1,0.25]）。
//   tip：羽尖一段蓋墨色（扁片 marks over，只進彩稿；銅版上照羽枝）。drop：羽尖往下墜一滴墨（knob 線法的短管，cap）。
//   fringe：底下墊一片稍大的淺色片＝羽緣（照 feather.mjs vane 的做法）。
export default function tinteFeather(ctx, spec) {
  const { Tube, add, sub, mul, norm, cross, fromScreen } = ctx;
  const P0 = (spec.pts || []).map((p) => fromScreen(p));
  const res = spec.res ?? 24;
  const cr = (a, b, c, d, t) => { // Catmull-Rom 一段
    const t2 = t * t, t3 = t2 * t;
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3));
  };
  const seg = P0.length - 1, pts = [];
  for (let i = 0; i <= res; i++) {
    const u = i / res * seg, k = Math.min(seg - 1, Math.floor(u)), t = u - k;
    pts.push(cr(P0[Math.max(0, k - 1)], P0[k], P0[k + 1], P0[Math.min(seg, k + 2)], t));
  }
  const N = norm(spec.normal || [0, -1, 0.25]);
  const W = spec.w || [[0, 2, 2], [0.1, 10, 8], [0.5, 14, 11], [0.9, 8, 6], [1, 0, 0]];
  const layer = spec.layer || 'tail', pass = { layer };
  for (const k of ['after', 'before', 'onlyIn', 'wet', 'shadow']) if (spec[k] !== undefined) pass[k] = spec[k];
  const name = spec.name || 'plume', units = [];
  try { ctx.kind('quill', { flat: true, outw: [0.45, 1.15], glow: false, gilt: false, fill: 'vane', alpha: 'vaneA', wet: 0 }); } catch (e) { if (!/已經有了/.test(e.message)) throw e; }
  try { ctx.kind('fringe', { flat: true, outw: [0.25, 0.45], glow: false, gilt: false, fill: 'fringe', alpha: 'fringeA', wet: 0 }); } catch (e) { if (!/已經有了/.test(e.message)) throw e; }
  if (spec.fringe && spec.fringe.w > 0) {
    const fw = spec.fringe.w;
    units.push(ctx.flat({ ...pass, name: name + 'F', kind: 'fringe', normal: N, pts,
      w: W.map(([s, l, r], i) => (i === W.length - 1 ? [1, 0, 0] : [s, (l ?? 0) + fw * Math.min(1, s * 6), (r ?? l ?? 0) + fw * Math.min(1, s * 6)])),
      barbs: { side: 'none' }, rachis: 0, fill: spec.fringe.fill || 'fringe', alpha: spec.fringe.alpha || 'fringeA', silhouette: false, shadow: false }));
  }
  const marks = [...(spec.marks || [])];
  if (spec.tip) marks.push({ fill: spec.tip.fill || 'ink', alpha: spec.tip.alpha, s: [spec.tip.from ?? 0.88, 1], v: [-1.2, 1.2], over: true, soft: spec.tip.soft ?? 1.5 });
  units.push(ctx.flat({ ...pass, name, kind: 'quill', normal: N, pts, w: W,
    barbs: { step: 2.4, angle: 32, W: 1, ...(spec.barbs || {}) }, rachis: spec.rachis ?? 1.6,
    fill: spec.fill || 'tailF', alpha: spec.alpha || 'tailFA', ...(marks.length ? { marks } : {}) }));
  if (spec.drop) { // 羽尖一滴墨：從尖往下墜，上細下圓
    const D = spec.drop, tip = pts[pts.length - 1], r = D.r ?? 5, len = D.len ?? r * 2.4;
    const top = add(tip, [0, 0, -(D.gap ?? 0)]);
    const t = new Tube({ name: name + 'Drop', pts: [top, add(top, [0, 0, -len * 0.5]), add(top, [0, 0, -len])],
      prof: [[0, r * 0.18, r * 0.18], [0.35, r * 0.6, r * 0.6], [0.72, r, r], [0.9, r * 0.86, r * 0.86], [1, 0, 0]], frame: 'z', step: 0.4, cap: true });
    units.push({ name: name + 'Drop', layer, kind: 'knob', t, fill: D.fill || 'ink', alpha: D.alpha || 'inkA', wet: D.wet ?? 1, shadow: false, silhouette: true });
  }
  void sub; void mul; void cross;
  return { units };
}
