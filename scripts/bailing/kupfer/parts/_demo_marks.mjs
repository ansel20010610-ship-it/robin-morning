// 示範扁片上的花紋（三、8 核心，只為證明 marks／dots 通，不是正式部位、外觀不算數——蛾翅長什麼樣等樣張）。
// 在主幹兩側各鋪一片前翅、一片後翅（平躺），前翅上：一道深色橫帶、一枚眼紋（三圈 round 疊：大的先寫）、一彎淺色斑（over）、一把撒點（dots）。
// 原稿寫法：
//   "parts": [{ "use": "_demo_marks", "at": 0.35, "len": 150, "width": 70 }]
//   "palette": { …, "vane":…, "vaneA":…, "band":…, "ring0":…, "ring1":…, "ring2":…, "moon":…, "star":… }
export default function demoMarks(ctx, spec) {
  const { m, add, mul, norm, cross, flat } = ctx;
  const u = (spec.at ?? 0.35) * m.L, f = m.main.fr(u), len = spec.len ?? 150, W = spec.width ?? 70;
  const units = [];
  for (const sd of [1, -1]) { // 遠側先畫
    const lat = mul(f.Lat, sd), base = add(f.C, mul(lat, f.a * 0.6));
    for (const [k, fore] of [[0, false], [1, true]]) {
      const dir = norm(add(mul(lat, 1), mul(f.T, fore ? -0.55 : 0.45)));
      const l = fore ? len : len * 0.75, w = fore ? W : W * 0.8;
      units.push(flat({
        name: `demoWing${sd > 0 ? 'F' : 'N'}${k}`, layer: 'body', ...(sd > 0 ? { before: 'body' } : { after: 'body' }),
        pts: [base, add(base, mul(dir, l * 0.5)), add(base, mul(dir, l))],
        w: [[0, w * 0.2, w * 0.15], [0.35, w * 0.7, w * 0.6], [0.75, w, w * 0.8], [0.95, w * 0.6, w * 0.5], [1, 0, 0]],
        normal: [0, 0, 1], barbs: { step: 3.2, angle: 30, W: 0.8 }, rachis: 1,
        fill: 'vane', alpha: 'vaneA', wet: 0.1,
        ...(fore ? {
          marks: [
            { fill: 'band', s: [0.3, 0.42], v: [-1, 1] },
            { fill: 'ring0', round: true, s: [0.55, 0.85], v: [-0.2, 0.75] },
            { fill: 'ring1', round: true, s: [0.6, 0.8], v: [0, 0.55] },
            { fill: 'ring2', round: true, s: [0.66, 0.74], v: [0.17, 0.38] },
            { fill: 'moon', over: true, round: true, s: [0.86, 0.95], v: [-0.6, -0.1] },
          ],
          dots: { n: 40, seed: 3 + k, s: [0.1, 0.9], v: [-0.9, -0.2], r: [0.5, 1.4], fill: 'star' },
        } : {}),
      }));
    }
  }
  return { units };
}
