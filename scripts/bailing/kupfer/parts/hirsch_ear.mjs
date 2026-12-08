// hirsch_ear（三、8 花二 hirsch 專屬，編輯部自訂 12-08）：鹿耳。一片扁片（ctx.flat），根貼在頭頂兩側，往外、往上、往後張開；
// 耳內一塊深一點的橢圓（核心 marks），耳面幾道順著耳長的細毛紋（羽枝）。fin paired 的鰭條從根放射，看起來像扇子，所以另寫。
// 原稿：{ "use":"hirsch_ear", "at":0.2（主幹 s）, "side":"both"|"near"|"far", "root":[往外, 往上]（頭半寬、半高的倍數，預設 [0.55, 0.7]）,
//   "dir":[往前, 往外, 往上]（預設 [-0.5, 0.75, 0.55]）, "len":58, "w":15, "cup":0.35（耳面朝前多少）,
//   "fill":"ear", "alpha":"earA", "inner":"earIn"（耳內那塊；false＝不畫）, "step":3.2, "layer":"head" }
export default function (ctx, spec) {
  const { add, mul, norm, cross } = ctx;
  const main = ctx.m.main, u = (spec.at ?? 0.2) * ctx.L, f = main.fr(u);
  const sides = spec.side === 'near' ? [-1] : spec.side === 'far' ? [1] : [1, -1];
  const [ro, ru] = spec.root || [0.55, 0.7];
  const [df, dl, dz] = spec.dir || [-0.5, 0.75, 0.55];
  const len = spec.len ?? 58, w = spec.w ?? 15, cup = spec.cup ?? 0.35;
  const fwd = mul(f.T, -1), units = [];
  for (const sd of sides) {
    const lat = mul(f.Lat, sd);
    const root = add(f.C, add(mul(lat, f.a * ro), mul(f.Up, f.b * ru)));
    const dir = norm(add(add(mul(fwd, df), mul(lat, dl)), mul(ctx.Z || [0, 0, 1], dz)));
    const mid = add(root, mul(dir, len * 0.5)), tip = add(root, mul(dir, len));
    // 耳面：跟耳長垂直，朝前（cup）也朝外
    const nrm = norm(add(mul(norm(cross(dir, [0, 0, 1])), sd > 0 ? -1 : 1), mul(fwd, cup)));
    units.push(ctx.flat({
      name: 'ear' + (sd > 0 ? 'Far' : 'Near'),
      pts: [root, mid, tip],
      w: [[0, w * 0.42], [0.22, w * 0.86], [0.5, w], [0.78, w * 0.78], [0.93, w * 0.42], [1, 0]],
      normal: nrm,
      barbs: { step: spec.step ?? 3.2, angle: 16, W: 0.55, side: 'both' },
      rachis: 0,
      res: 12,
      marks: spec.inner === false ? [] : [{ fill: spec.inner || 'earIn', round: true, s: [0.1, 0.86], v: [-0.62, 0.62], soft: 3 }],
      layer: spec.layer || 'head',
      ...(sd > 0 ? { before: 'head' } : { after: 'head' }),
      fill: spec.fill || 'ear', alpha: spec.alpha || 'earA',
    }));
  }
  return { units };
}
