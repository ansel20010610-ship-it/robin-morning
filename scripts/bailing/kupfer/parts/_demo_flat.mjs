// 示範扁片模組（只為證明扁片單元通，不是正式部位；molch2 原稿沒有掛它）：沿主幹背上鋪一排往尾巴方向的薄片，前一片壓住後一片的根（像覆瓦）。
// 原稿寫法：
//   "parts": [{ "use": "_demo_flat", "from": 0.6, "to": 0.84, "n": 10, "len": 70, "width": 11 }]
//   "palette": { …, "vane": "#c58a3a", "vaneA": 0.7 }   ← 片的顏色與不透明度；異色、形態可以各自改這兩鍵
// 參數：from／to＝主幹中軸的 s；n＝幾片；len＝片長、width＝片的半寬（世界單位）；lift＝片尖翹起幾度；th＝長在截面哪個角度（0＝背中線）；
//       stand:true＝改成立著（像一排鰭條片，片面跟身體側面平行）；
//       layer（預設 tail）、after（預設 tail）、fill／alpha（預設 vane／vaneA）；onlyIn、wet 寫在原稿這一項就整排都照它。
export default function demoFlat(ctx, spec) {
  const { m, add, mul, norm, cross, mix, flat } = ctx;
  const L = m.L, s0 = spec.from ?? 0.6, s1 = spec.to ?? 0.84, n = spec.n ?? 10, len = spec.len ?? 70, W = spec.width ?? 11;
  const lift = (spec.lift ?? 14) * Math.PI / 180, th = spec.th ?? 0;
  const units = [];
  for (let i = n - 1; i >= 0; i--) { // 從尾端那片畫起：靠頭的那片後畫，壓住後一片的根
    const q = n === 1 ? 0.5 : i / (n - 1), u = mix(s0, s1, q) * L, f = m.main.fr(u);
    const out = m.main.Ng(u, th), side = norm(cross(out, f.T));
    const dir = spec.stand ? norm(add(mul(out, 0.64), mul(f.T, 0.77))) : norm(add(mul(f.T, Math.cos(lift)), mul(out, Math.sin(lift))));
    const base = add(m.main.S(u, th), mul(out, spec.stand ? -0.8 : 1.2));
    const l = len * (0.85 + 0.3 * Math.sin(Math.PI * q));
    units.push(flat({
      name: `demoFlat${i}`, layer: spec.layer || 'tail', after: spec.after || 'tail',
      pts: [base, add(base, mul(dir, l * 0.5)), add(base, mul(dir, l))],
      w: [[0, W * 0.3, W * 0.25], [0.3, W, W * 0.75], [0.75, W * 0.8, W * 0.6], [0.95, W * 0.35, W * 0.25], [1, 0, 0]],
      normal: spec.stand ? side : cross(side, dir),   // 立著：片面朝側邊；鋪著：片面朝外（貼著身體）
      fill: spec.fill || 'vane', alpha: spec.alpha || 'vaneA',
    }));
  }
  return { units };
}
