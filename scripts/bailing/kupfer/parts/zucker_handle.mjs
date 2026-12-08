// 杯耳（zucker 線專屬，三、9 器一 zucker2 米朗琪咖啡靈；編輯部自訂 12-08）：
// 直立主幹（杯身）側面一圈 C 形的瓷杯耳，兩端埋進杯壁；種類表「杯耳是牠的尾巴」→ 預設畫在 tail 層，回一個 tail 樞軸（上端根）。
// appendage feeler 的「往前」照中軸水平分量算，直立的杯身上方向不穩，所以另寫這一檔（只建 3D 管，排線、外框、淡彩全照核心）。
// 原稿：{ "use":"zucker_handle", "s":[0.42, 0.72]（上端、下端在主幹的 s）, "th":-1.57（帶號，見 README「th 與 sweep」）,
//   "out":1.15（往外鼓：耳的寬是兩端距離一半的幾倍）, "lift":0.12（上半圈多鼓一點，像維也納咖啡杯的耳）, "sink":4（兩端埋進杯壁）,
//   "r":[寬, 厚]（截面半寬、半厚；預設 [7, 4.5]，扁帶）, "fill":"body", "alpha":"bodyA", "layer":"tail", "kind":"cupHandle", "wet"?, "zones"? }
export default function zucker_handle(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, HATCH } = ctx;
  const PI = Math.PI, t = m.main, L = m.L;
  const [sa, sb] = spec.s || [0.42, 0.72], th = spec.th ?? -PI / 2, sink = spec.sink ?? 4;
  const A = t.S(sa * L, th), B = t.S(sb * L, th);
  const Na = t.Ng(sa * L, th), Nb = t.Ng(sb * L, th);
  const n = norm(add(Na, Nb)), Mid = mul(add(A, B), 0.5), vv = sub(A, B), rr = Math.hypot(...vv) / 2, v = norm(vv);
  const k = spec.out ?? 1.15, lift = spec.lift ?? 0.12;
  const pts = [add(A, mul(Na, -sink))];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const ph = (i / N) * PI; // 0＝上端 A，π＝下端 B
    const bulge = k * rr * Math.sin(ph) * (1 + lift * Math.cos(ph));
    pts.push(add(add(Mid, mul(v, rr * Math.cos(ph))), mul(n, bulge)));
  }
  pts.push(add(B, mul(Nb, -sink)));
  const [w, d] = spec.r || [7, 4.5];
  const kind = spec.kind || 'cupHandle';
  ctx.kind(kind, { hatch: HATCH.main, outw: [0.8, 3.2], stipple: 3.4, glow: false, gilt: false, hammer: spec.hammer ?? true }, { shared: true });
  const tb = new Tube({ name: spec.name || 'handle', pts, prof: [[0, w * 0.9, d], [0.12, w, d], [0.5, w * 0.92, d * 0.95], [0.88, w, d], [1, w * 0.9, d]], frame: 'pt', step: 0.6, cap: true });
  const U = { name: tb.name, layer: spec.layer || 'tail', kind, t: tb, fill: spec.fill || 'body', alpha: spec.alpha || 'bodyA', rampIn: 2, rampOut: 2 };
  for (const kk of ['wet', 'zones', 'onlyIn', 'shadow', 'silhouette', 'stipple', 'before', 'after']) if (spec[kk] !== undefined) U[kk] = spec[kk];
  return { units: [U], pivots: { [spec.pivot || 'tail']: A } };
}
