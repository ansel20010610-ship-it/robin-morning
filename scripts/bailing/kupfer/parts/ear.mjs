// 四足獸的耳（parts/ear.mjs，三、9 共用部位 12-08；從 R4 樣張 katze_ear 搬來，社長挑甲那輪的心得，編輯部自訂）
// 一隻耳＝一根前後寬、左右薄的錐管（側面看是三角形），根部埋進頭裡，掛在主幹的頭頂。一次掛一隻：近耳、遠耳各寫一項。
//   { "use":"ear", "side":"near"|"far", "at":0.06, "th":0.7, "h":44, "w":17, "t":5, "lean":[往前, 往外], "sink":6,
//     "tip":0.16, "behind":false, "fill":"body", "alpha":"bodyA", "zones":[…], "bead":{ r, fill, drop, wet } }
// - at／th：主幹 s 與截面角度（th 寫正數，近側自動反號；th 0＝頭頂）。h 耳高、w 根部半寬（前後）、t 半厚（左右），都是世界單位。
// - lean：耳尖往前（負＝往後）、往外倒多少（世界單位）。一前一後＝近耳 lean[0] 正、遠耳負。
// - sink：耳根往頭裡埋多深（6～10；太淺根部露出方塊端面）。
// - tip：耳尖收多尖（0.16＝尖耳狐貓；0.4～0.5＝圓耳熊、鼠）。
// - 畫的次序：遠耳畫在頭前面的次序之前（before head）；近耳預設 after head。**近耳寫 behind:true 最乾淨**（R4 心得：根部被頭的外形蓋住，不露端面）。
// - 層：有 seams＝head 層（跟頭動）；沒有 seams 的原稿＝body 層、before／after body。也可寫 layer、after、before 自己指定。
// - zones：耳上的分區（例：耳背黑、耳內淡），s 照這根耳管（0 根～1 尖），th 照耳管自己的截面。
// - bead：耳尖墜一顆小球（墨滴小狐的墨珠）：{ r:5, fill, alpha, drop:0, wet:1 }。
// - 大小：一隻耳約 12～18 KB（四套顏色都算，推算自 R4）。
export default function ear(ctx, spec) {
  const { m, Tube, add, mul, norm, cross, R } = ctx;
  const t = m.main, L = m.L, sd = spec.side === 'near' ? -1 : 1;
  const host = R.seams ? 'head' : 'body';
  const u = (spec.at ?? 0.06) * L, th = sd * (spec.th ?? 0.7), f = t.fr(u);
  const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd);
  const P = add(t.S(u, th), mul(t.Ng(u, th), -(spec.sink ?? 6)));
  const H = spec.h ?? 44, [lf, lo] = spec.lean || [0, 8];
  const pts = [P, add(P, add(add(mul(fwd, lf * 0.45), mul(lat, lo * 0.45)), [0, 0, H * 0.5])), add(P, add(add(mul(fwd, lf), mul(lat, lo)), [0, 0, H]))];
  const W = spec.w ?? 17, TT = spec.t ?? 5, tp = spec.tip ?? 0.16;
  const name = (spec.name || 'ear') + (sd < 0 ? 'Near' : 'Far');
  const tube = new Tube({ name, pts, prof: [[0, W, TT], [0.35, W * 0.86, TT * 0.9], [0.7, W * (0.34 + tp), TT * 0.7], [0.92, W * tp, TT * 0.4], [1, 0, 0]], frame: 'z', step: 0.6 });
  const U = { name, layer: spec.layer || host, kind: spec.kind || 'leg', t: tube, fill: spec.fill || 'body', alpha: spec.alpha || 'bodyA', rampIn: 4, rampOut: 4 };
  if (spec.before) U.before = spec.before; else if (spec.after) U.after = spec.after;
  else if (sd > 0 || spec.behind) U.before = host; else U.after = host;
  if (spec.zones) U.zones = spec.zones;
  const units = [U];
  if (spec.bead) {
    const B = spec.bead, r = B.r ?? 5, tip = pts[2], c = add(tip, [0, 0, -(B.drop ?? 0)]);
    const bt = new Tube({ name: name + 'Bead', pts: [add(c, [0, 0, r]), c, add(c, [0, 0, -r])], prof: [[0, 0, 0], [0.12, r * 0.62, r * 0.62], [0.5, r, r], [0.88, r * 0.62, r * 0.62], [1, 0, 0]], frame: 'z', step: 0.4, cap: true });
    const BU = { layer: U.layer, kind: 'knob', t: bt, fill: B.fill || U.fill, alpha: B.alpha || U.alpha, rampIn: 2, rampOut: 2, wet: B.wet ?? 1 };
    if (U.before) BU.before = U.before; else BU.after = name;
    units.push(BU);
  }
  return { units };
}
