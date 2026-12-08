// 音叉（三、9 器二 stimmgabel 線專屬，12-08 編輯部自訂；不是共用模組）。
// 一支音叉＝柄（stem）＋U 形叉頸（yoke）＋兩根平行的叉齒（tine），柄尾可加一顆小圓頭（knob）。
// 叉身與柄都用核心方截面管（sq），像真的音叉那樣是扁方的鋼條；金屬件不上紙紋（grain:false）、#gold 不錘（hammer:false）。
// 原稿：
//   { "use":"fork",
//     "on":{ "s":0.45, "th":0, "sink":4 }（柄插進主幹表面，往裡埋 sink）或 "at":[X, Y, z]（柄尾那一點，畫面座標＋離地，跟 spine 同寫法）,
//     "axis":[0,0.25,1]（世界方向：柄→叉齒，預設朝上）, "face":[1,0,0]（兩根叉齒排開的方向，會自動扳成跟 axis 垂直）,
//     "stem":20（柄長：柄尾到叉頸底）, "gap":9（兩齒中心距的一半＝叉頸彎的半徑）, "tine":34（叉齒長：叉頸彎心往上量）,
//     "w":2.4（鋼條半寬，在兩齒排開的那個面上）, "d":1.7（半厚）, "p":5（截面方度，2＝圓）, "tipK":0.8（齒尖收到幾倍）,
//     "stemW":[w, d]（柄的半寬半厚，沒寫＝跟叉身一樣）, "knob":{ "r":5, "len":10 }（柄尾小圓頭，沒寫＝不畫）,
//     "fill":"fork", "alpha":"forkA", "kind":"fork", "wet":0.95, "layer":"body", "after"／"before"（預設 after body）, "name":"fork",
//     "dots":99（點刻點距；99＝不點刻，拋光金屬）, "only":"knob"（只畫柄尾小圓頭，stimmgabel3 尾羽柄尾用）, "onlyIn", "shadow", "silhouette", "zones"（照核心） }
// - 柄、叉身、小圓頭是三根管，畫的次序：柄 → 叉身 → 小圓頭（同一個 after 底下照陣列次序）。
// - 線法 kind "fork"：環向細排線＋沿長細線，像拋光鋼條（照 kuckuck_bell 的金屬線法調細），描金、熔金開（wet 高才有）。
export default function fork(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, swell, fromScreen } = ctx;
  const { sin, cos, PI } = Math;
  const kind = spec.kind || 'fork', name = spec.name || 'fork';
  ctx.kind(kind, {
    hatch: {
      ring: { h: 2.2, W: 1.0, g: (s) => swell(s.D, 0.3, 0.92) },
      long: { h: 3.0, W: 0.8, c: 0.25, g: (s) => swell(s.D, 0.6, 0.95, 1) },
    },
    outw: [0.5, 1.8], stipple: spec.dots ?? 99, blur: 0.7, glow: true, gilt: true,
    fill: spec.fill || 'fork', alpha: spec.alpha || 'forkA', wet: spec.wet ?? 0.95, hammer: false, grain: false,
  }, { shared: true });

  const ax = norm(spec.axis || [0, 0, 1]);
  let base;
  if (spec.at) base = fromScreen(spec.at);
  else {
    const o = spec.on || { s: 0.45, th: 0 }, t = m.main, u = (o.s ?? 0.45) * t.L, th = o.th ?? 0;
    base = add(t.S(u, th), mul(t.Ng(u, th), -(o.sink ?? 0)));
  }
  let fc = spec.face || [1, 0, 0];
  fc = norm(sub(fc, mul(ax, dot(fc, ax)))); // 扳成跟 axis 垂直
  const stem = spec.stem ?? 20, g = spec.gap ?? 9, tine = spec.tine ?? 34;
  const w = spec.w ?? 2.4, d = spec.d ?? 1.7, sq = spec.p ?? 5, tipK = spec.tipK ?? 0.8;
  const [sw, sd] = spec.stemW || [w, d];
  // 截面方向：管框 frame 'z'＝半寬沿 Lat（水平）、半高沿 Up；鋼條要「寬面朝 face」，所以用 roll 對齊（近似：叉身大致直立時 Lat≈水平）
  const roll = (spec.roll ?? 0) * PI / 180;
  const pass = { layer: spec.layer || 'body', kind };
  if (spec.before) pass.before = spec.before; else pass.after = spec.after || 'body';
  for (const k of ['onlyIn', 'shadow', 'silhouette', 'zones', 'wet', 'stipple']) if (spec[k] !== undefined) pass[k] = spec[k];
  const fill = { fill: spec.fill || 'fork', alpha: spec.alpha || 'forkA' };
  const units = [];
  const yoke = add(base, mul(ax, stem));            // 叉頸最底那一點
  const C = add(yoke, mul(ax, g));                    // 叉頸彎心
  // 柄：從柄尾（往裡多 2，免得端面浮著）到叉頸底再往上 1.5（藏進彎裡）
  const st = new Tube({ name: name + 'Stem', pts: [add(base, mul(ax, -2)), add(base, mul(ax, stem * 0.5)), add(yoke, mul(ax, 1.5))],
    prof: [[0, sw, sd], [1, sw, sd]], frame: 'z', step: 0.6, sq, roll, cap: true });
  if (spec.only !== 'knob') units.push({ ...pass, ...fill, name: name + 'Stem', t: st });
  // 叉身：A 齒尖 → 往下 → 繞叉頸半圈 → B 齒尖
  const pts = [];
  const tipA = add(C, add(mul(fc, -g), mul(ax, tine))), tipB = add(C, add(mul(fc, g), mul(ax, tine)));
  pts.push(tipA, add(C, add(mul(fc, -g), mul(ax, tine * 0.5))));
  for (let i = 0; i <= 10; i++) { const a = PI * i / 10; pts.push(add(C, add(mul(fc, -g * cos(a)), mul(ax, -g * sin(a))))); }
  pts.push(add(C, add(mul(fc, g), mul(ax, tine * 0.5))), tipB);
  const total = 2 * tine + PI * g, e = tine / total; // 齒的長度佔整根的比例（兩端收一點）
  const body = new Tube({ name, pts, prof: [[0, w * tipK, d * tipK], [e * 0.5, w, d], [1 - e * 0.5, w, d], [1, w * tipK, d * tipK]],
    frame: spec.frame || null, step: 0.6, sq, roll, cap: true });
  if (spec.only !== 'knob') units.push({ ...pass, ...fill, name, t: body });
  // 小圓頭：柄尾一顆扁圓球，順著柄的方向
  if (spec.knob) {
    const r = spec.knob.r ?? 5, kl = spec.knob.len ?? r * 2;
    const k0 = add(base, mul(ax, -kl * 0.85)), k1 = add(base, mul(ax, kl * 0.15));
    const kb = new Tube({ name: name + 'Knob', pts: [k0, add(k0, mul(ax, kl * 0.5)), k1], frame: 'z', step: 0.5,
      prof: [[0, 0, 0], [0.1, r * 0.62, r * 0.62], [0.3, r * 0.95, r * 0.95], [0.5, r, r], [0.72, r * 0.9, r * 0.9], [0.9, r * 0.6, r * 0.6], [1, sw * 0.9, sd * 0.9]] });
    units.push({ ...pass, ...fill, name: name + 'Knob', t: kb });
  }
  return { units };
}
