// 銀匙（三、7 elster 線專屬的道具，照 perch.mjs 前例自成一層）。
// look：「嘴邊常叼著一根小銀匙，匙柄刻著細花紋」。匙柄一根扁管（寬面朝看的人），柄尾略寬；匙碗一顆扁的卵形（看到的是碗背，凸面）。
// 柄上刻一道捲草紋（波浪主線＋兩側小葉），碗背一道「鼠尾」脊（18 世紀銀匙碗背常見的細脊）。
// 原稿：{ "use":"elster_spoon", "pts":[[X,Y,dy]…], "w":[柄尾半寬, 柄中半寬, 柄頸半寬], "t":柄厚半寬, "bowl":{ "len":56, "w":20, "d":7 },
//         "fill":"silver", "alpha":"silverA", "line":"silverLine", "layer":"spoon", "before":"head" }
//   pts：匙柄中軸，畫面座標（適配畫框之前，跟 spine 同一套）＋往遠處的深度 dy（負＝往看的人這側）；從叼住的那頭（柄尾）寫到匙頸。
//   匙碗沿最後一段的方向接下去。layer 要在原稿 layers 裡，並在 follow 寫跟 head 走。
//   線法 hammer:false（#gold 時不被錘成金屬，匙還是銀的）；wet 預設 1（金屬亮面）。
import { screenPt } from './feather.mjs';

export default function spoon(ctx, spec) {
  const { Tube, add, sub, mul, norm, cross, swell, P2, K } = ctx;
  const fill = spec.fill || 'silver', alpha = spec.alpha || 'silverA';
  ctx.kind('spoon', {
    hatch: {
      ring: { h: 2.4, W: 1.1, g: (s) => swell(s.D, 0.32, 0.85) },
      long: { h: 3.4, W: 0.8, c: 0.3, g: (s) => swell(s.D, 0.62, 0.97, 1) },
    },
    outw: [0.5, 1.7], stipple: 0, blur: 1, glow: false, gilt: false, fill, alpha, wet: spec.wet ?? 1, hammer: false,
    details: (U) => U.name === 'spoonHandle' ? vine(U) : U.name === 'spoonBowl' ? ratTail(U) : { strokes: [] },
  });
  const layer = spec.layer || 'spoon', before = spec.before || 'head';
  const P = spec.pts.map(([X, Y, dy]) => screenPt(ctx, X, Y, dy || 0));
  const [w0, w1, w2] = spec.w || [6, 4, 2.6], th = spec.t ?? 1.6;
  const handle = new Tube({ name: 'spoonHandle', pts: P, frame: 'z', step: 0.5,
    prof: [[0, th * 0.6, w0 * 0.55], [0.03, th, w0 * 0.92], [0.12, th, w0], [0.3, th, w0 * 0.86], [0.6, th * 0.95, w1], [0.88, th * 0.85, w2 * 1.05], [1, th * 0.8, w2]] });
  const B = spec.bowl || {}, bl = B.len ?? 56, bw = B.w ?? 20, bd = B.d ?? 7;
  const e = P[P.length - 1], dir = norm(sub(e, P[P.length - 2]));
  const bowlPts = [sub(e, mul(dir, 2)), add(e, mul(dir, bl * 0.35)), add(e, mul(dir, bl * 0.7)), add(e, mul(dir, bl))];
  const bowl = new Tube({ name: 'spoonBowl', pts: bowlPts, frame: 'z', step: 0.4,
    prof: [[0, th * 0.8, w2], [0.06, bd * 0.45, bw * 0.42], [0.2, bd * 0.8, bw * 0.8], [0.45, bd, bw], [0.7, bd * 0.95, bw * 0.95], [0.88, bd * 0.75, bw * 0.75], [0.97, bd * 0.4, bw * 0.4], [1, 0, 0]] });
  const pass = { layer, kind: 'spoon', before, shadow: false, rampIn: 2, rampOut: 2, fill, alpha };
  const units = [
    { ...pass, name: 'spoonBowl', t: bowl },
    { ...pass, name: 'spoonHandle', t: handle },
  ];
  // 反光：碗背與柄上朝光那側各一道白色細長亮片（向量，不用濾鏡；銀才會亮）
  if (spec.gleam !== false) {
    ctx.kind('spoonGleam', { flat: true, outw: [0, 0], glow: false, gilt: false, fill: 'gleam', alpha: 'gleamA', wet: 0, hammer: false });
    const toV = norm(mul(ctx.V, -1));
    let pp = norm(cross(dir, ctx.V)); if (pp[0] * -1 + pp[2] * 1 < 0) pp = mul(pp, -1); // 朝左上（光那側）
    const g = (name, c, L0, wd) => ctx.flat({ name, layer, before, kind: 'spoonGleam', normal: toV, shadow: false, silhouette: false,
      pts: [sub(c, mul(dir, L0 / 2)), c, add(c, mul(dir, L0 / 2))], w: [[0, 0], [0.2, wd * 0.7], [0.5, wd], [0.8, wd * 0.7], [1, 0]],
      barbs: { side: 'none' }, rachis: 0, fill: spec.gleamFill || 'gleam', alpha: spec.gleamAlpha || 'gleamA' });
    const sub2 = (v, w) => sub(v, mul(toV, w)); // 往看的人那側浮一點，壓在管的上面
    units.push(g('spoonGleam0', sub2(add(add(e, mul(dir, bl * 0.52)), mul(pp, bw * 0.5)), -bd * 1.2), bl * 0.5, bw * 0.1));
    const hm = P[Math.floor((P.length - 1) / 2)];
    units.push(g('spoonGleam1', sub2(add(add(mul(hm, 0.7), mul(e, 0.3)), mul(pp, w1 * 0.4)), -th * 1.5), Math.hypot(...sub(e, P[0])) * 0.45, w1 * 0.16));
  }
  return { units, pivots: { [layer]: P[0] } };

  // 柄上的捲草紋：在看得到的那段截面弧（朝看的人那面）中間走一條波浪主線，波峰兩側各一片小葉（短弧），柄尾、柄頸各一道收邊線
  function vine(U) {
    const tt = U.t, L = tt.L, strokes = [], lifts = [];
    const at = (u, q) => { const a = tt.arcAt(u); return a ? a[0] + (a[1] - a[0]) * q : null; };
    const line = (fn, x0, x1, step, w) => { const s = { p: [], w: [] }; for (let x = x0; x <= x1 + 1e-9; x += step) { const q = fn(x); if (!q || q[1] == null) continue; s.p.push(P2(tt.S(q[0], q[1]))); s.w.push(w(x)); } if (s.p.length > 1) strokes.push(s); };
    const a = L * 0.07, b = L * 0.8, per = (b - a) / 3.5, amp = 0.2;
    const env = (x) => Math.min(1, 3 * Math.sin(Math.PI * (x - a) / (b - a)));
    line((x) => [x, at(x, 0.5 + amp * Math.sin((x - a) / per * 2 * Math.PI) * env(x))], a, b, 0.8 / K(), (x) => 0.55 * env(x) + 0.05);
    for (let i = 0; i < 7; i++) { // 小葉：從主線往外彎出去的短弧
      const u = a + (i + 0.5) * (b - a) / 7, ph = (u - a) / per * 2 * Math.PI, sgn = Math.sin(ph) > 0 ? 1 : -1, l = per * 0.3;
      line((x) => [x, at(x, 0.5 + amp * Math.sin(ph) * env(u) + sgn * 0.16 * Math.sin(Math.PI * (x - u) / l))], u, Math.min(b, u + l), 0.6 / K(), (x) => 0.45 * Math.sin(Math.PI * (x - u) / l) + 0.1);
    }
    for (const q of [0.035, 0.86]) { const u = L * q; line((x) => [u, at(u, x)], 0.08, 0.92, 0.05, (x) => 0.55 * Math.sin(Math.PI * x)); }
    // 亮面一道提白（銀的反光）
    const hl = { p: [], w: [] }; for (let x = L * 0.12; x <= L * 0.92; x += 1.2 / K()) { const th = at(x, 0.22); if (th == null) continue; hl.p.push(P2(tt.S(x, th))); hl.w.push(1.1 * Math.sin(Math.PI * (x - L * 0.12) / (L * 0.8))); }
    if (hl.p.length > 1) lifts.push(hl);
    return { strokes, lifts };
  }
  // 碗背的鼠尾脊：從匙頸沿碗背中線往前收尖；亮面一道弧形提白
  function ratTail(U) {
    const tt = U.t, L = tt.L, strokes = [], lifts = [];
    const at = (u, q) => { const a = tt.arcAt(u); return a ? a[0] + (a[1] - a[0]) * q : null; };
    for (const d of [-0.05, 0.05]) {
      const s = { p: [], w: [] }; for (let x = L * 0.03; x <= L * 0.4; x += 0.8 / K()) { const k = 1 - (x - L * 0.03) / (L * 0.37), th = at(x, 0.5 + d * k); if (th == null) continue; s.p.push(P2(tt.S(x, th))); s.w.push(0.75 * k + 0.1); }
      if (s.p.length > 1) strokes.push(s);
    }
    const hl = { p: [], w: [] }; for (let x = L * 0.25; x <= L * 0.85; x += 1 / K()) { const th = at(x, 0.24); if (th == null) continue; hl.p.push(P2(tt.S(x, th))); hl.w.push(2.2 * Math.sin(Math.PI * (x - L * 0.25) / (L * 0.6))); }
    if (hl.p.length > 1) lifts.push(hl);
    return { strokes, lifts };
  }
}
