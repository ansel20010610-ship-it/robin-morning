// 蹄下水光（三、9 星二 pegasus 線專屬，編輯部自訂 12-08）：look「蹄子是銀的，踩過的地方留一點水光」。
// 道具，自成一層（照 wasserlaeufer_pit／perch 前例：不投影、不進剪影、不錘金箔）。
// 一灘＝地上一片平躺的扁片（橢圓），淡水色、不描外框、不排線；片上一道提亮（over）＋一小點亮光。
// 原稿：{ "use":"pegasus_water", "limbs":["frontNear", …], "r":20, "k":0.55, "dx":0, "layer":"water" }
//   limbs＝在哪幾條 limbs 的蹄尖底下（沒寫＝全部）；r＝半長（世界，沿 x）；k＝寬對長的比；dx＝往前（往頭）挪；
//   size＝{ 腿名: r } 各自大小；at＝[[世界 x, 世界 y, r]…] 另加（例：身後一個蹄印的水）。
//   fill／alpha 預設 water／waterA，亮光 sheen。layer 預設 water（原稿 layers 要有，放最底下）。回 pivots.water。
export default function pegasusWater(ctx, spec) {
  const { m, flat } = ctx;
  const R0 = spec.r ?? 20, k = spec.k ?? 0.55, layer = spec.layer || 'water';
  ctx.kind('pegWater', { hatch: null, outw: [0, 0], glow: false, gilt: false, flat: true, hammer: false, leaf: false });
  const want = spec.limbs ? new Set(spec.limbs) : null;
  const C = [];
  for (const l of m.limbs) {
    if (want && !want.has(l.LM.name)) continue;
    const tip = l.leg.C[l.leg.C.length - 1];
    C.push([tip[0] - (spec.dx ?? 0), tip[1], (spec.size && spec.size[l.LM.name]) || R0]);
  }
  for (const a of spec.at || []) C.push(a);
  const units = [], prof = [0, 0.01, 0.04, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.96, 0.99, 1].map((s) => [s, Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2))]);
  C.forEach(([x, y, r], i) => {
    units.push(flat({
      name: `water${i}`, layer, kind: 'pegWater', pts: [[x - r, y, 0.3], [x, y, 0.3], [x + r, y, 0.3]],
      w: prof.map(([s, h]) => [s, h * r * k + (s === 0 || s === 1 ? 0 : 0.01)]), normal: [0, 0, 1],
      barbs: { side: 'none' }, rachis: 0, fill: spec.fill || 'water', alpha: spec.alpha || 'waterA', shadow: false, silhouette: false, res: 20,
      marks: [
        { fill: spec.sheen || 'sheen', over: true, round: true, s: [0.2, 0.62], v: [0.05, 0.55], soft: 1.5, alpha: 'waterGlintA' },
        { fill: spec.sheen || 'sheen', over: true, round: true, s: [0.66, 0.76], v: [-0.3, 0.05], soft: 0.5 },
      ],
    }));
  });
  const n = Math.max(1, C.length), cx = C.reduce((a, c) => a + c[0], 0) / n, cy = C.reduce((a, c) => a + c[1], 0) / n;
  return { units, pivots: { [layer]: [cx, cy, 0] } };
}
