// 琥珀裡的五瓣小花（bernsteinbluete 專屬；R5 樣張乙起手，三、8 定稿，編輯部自訂 12-08）。
// 全部是 inner 單元，預設畫在 body 層、body 之前（before:"body"）：琥珀（clear 的主幹）後畫，壓在花上，花才像封在裡面。
//   { "use":"amber_flower", "at":0.42, "th":-0.5, "k":0.25, "petals":5, "len":62, "w":30, "tilt":35, "turn":18, "cup":0.25,
//     "stamens":14, "sLen":30, "fill":"petal", "alpha":"petalA" }
// - at／th／k：花心在主幹的哪裡（沿身 s、截面角度、多深 0 中軸～1 表面）。
// - tilt：花面從「正對看的人」往上仰幾度；turn：繞看的方向轉幾度；cup：花瓣往前翹（杯狀）多少。
// - outw：花瓣外框粗細 [細, 粗]（預設 [0.45, 1.3]；手機上要讀得到花形就加粗）；veinW：瓣脈最粗（預設 0.55）。
// - 調色盤：petal／petalA、heart／heartA（花心）、stamen（花絲）、anther（花藥）。
export default function amberFlower(ctx, spec) {
  const { m, Tube, add, mul, norm, cross, mix, flat, V, rng } = ctx;
  const { PI, sin, cos } = Math;
  const L = m.L, units = [], layer = spec.layer || 'body', before = spec.before || 'body';
  const C = m.main.S((spec.at ?? 0.42) * L, spec.th ?? -0.5, spec.k ?? 0.25);
  const tilt = (spec.tilt ?? 35) * PI / 180, turn = (spec.turn ?? 18) * PI / 180;
  // 花面法向：朝看的人，往上仰 tilt
  const toEye = V, up = [0, 0, 1];
  const n = norm(add(mul(toEye, cos(tilt)), mul(up, sin(tilt))));
  const b1 = norm(cross(n, up)), b2 = norm(cross(n, b1));
  const P = spec.petals ?? 5, len = spec.len ?? 62, W = spec.w ?? 30, cup = spec.cup ?? 0.25;
  ctx.kind('amberPetal', { flat: true, outw: spec.outw || [0.45, 1.3], glow: false, gilt: false, fill: 'petal', alpha: 'petalA', wet: 0.3, hammer: false });
  ctx.kind('amberStamen', { hatch: { ring: { h: 2.6, W: 0.7, g: (s) => ctx.swell(s.D, 0.3, 0.95) } }, outw: [0.3, 0.9], stipple: 4, blur: 0.6, glow: false, gilt: false, fill: 'stamen', alpha: 'stamenA', wet: 0.5, hammer: false });
  const pet = [];
  for (let i = 0; i < P; i++) {
    const a = turn + i * 2 * PI / P, d = norm(add(mul(b1, cos(a)), mul(b2, sin(a))));
    const dz = add(d, mul(n, cup)); // 往前翹
    const root = add(C, mul(d, 4)), mid = add(root, mul(norm(add(d, mul(n, cup * 0.5))), len * 0.5)), tip = add(root, mul(norm(dz), len));
    const pn = norm(add(n, mul(d, -cup * 1.2)));
    // 遠的（往上、往後的）先畫
    pet.push({ depth: d[1] * 0.8 - d[2], u: flat({
      name: `petal${i}`, kind: 'amberPetal', layer, before, pts: [root, mid, tip], normal: pn,
      w: [[0, W * 0.16], [0.18, W * 0.5], [0.5, W * 0.92], [0.72, W], [0.88, W * 0.82], [0.96, W * 0.48], [1, 0]],
      barbs: { step: spec.vein ?? 3.4, angle: 18, W: spec.veinW ?? 0.55, side: 'both' }, rachis: 0.9,
      fill: spec.fill || 'petal', alpha: spec.alpha || 'petalA', inner: true }) });
  }
  pet.sort((x, y) => y.depth - x.depth).forEach((p) => units.push(p.u));
  // 花心：一個小圓片
  const hr = spec.heart ?? 11, round = [[0, 0], [0.1, 0.6], [0.3, 0.92], [0.5, 1], [0.7, 0.92], [0.9, 0.6], [1, 0]];
  const hc = add(C, mul(n, 3));
  units.push(flat({ name: 'heart', kind: 'amberPetal', layer, before, pts: [add(hc, mul(b1, -hr)), hc, add(hc, mul(b1, hr))], normal: n,
    w: round.map(([s, h]) => [s, h * hr]), barbs: { step: 1.8, angle: 70, W: 0.5, side: 'both' }, rachis: 0,
    fill: 'heart', alpha: 'heartA', inner: true }));
  // 雄蕊：花絲（細管）＋花藥（小圓片），從花心往外、往前
  const r = rng(spec.seed ?? 7), S = spec.stamens ?? 14, sl = spec.sLen ?? 30;
  const st = [];
  for (let i = 0; i < S; i++) {
    const a = 2 * PI * (i + 0.5 * r()) / S, d = norm(add(mul(b1, cos(a)), mul(b2, sin(a))));
    const l = sl * (0.8 + 0.4 * r()), out = 0.55 + 0.25 * r();
    const p0 = add(hc, mul(d, hr * 0.4)), dir = norm(add(mul(d, out), mul(n, 1 - out * 0.5)));
    const p1 = add(add(p0, mul(dir, l * 0.5)), mul(d, l * 0.08)), p2 = add(p0, mul(dir, l));
    const t = new Tube({ name: `stamen${i}`, pts: [p0, p1, p2], prof: [[0, 1.1, 1.1], [0.9, 0.8, 0.8], [1, 0.5, 0.5]], frame: 'pt', step: 0.6 });
    const ar = 3.2 + r() * 1.2, ac = add(p2, mul(dir, ar * 0.6));
    st.push({ depth: d[1] * 0.8 - d[2], list: [
      { name: `stamen${i}`, layer, before, kind: 'amberStamen', t, inner: true, fill: 'stamen', alpha: 'stamenA', rampIn: 1, rampOut: 1 },
      flat({ name: `anther${i}`, kind: 'amberPetal', layer, before, pts: [add(ac, mul(b1, -ar)), ac, add(ac, mul(b1, ar))], normal: n,
        w: round.map(([s, h]) => [s, h * ar * 0.62]), barbs: { side: 'none' }, rachis: 0, fill: 'anther', alpha: 'antherA', inner: true }),
    ] });
  }
  st.sort((x, y) => y.depth - x.depth).forEach((x) => units.push(...x.list));
  return { units };
}
