// 貼著主幹表面的細稜（parts/meiyu_ridge.mjs，三、7 鱗一 meiyu 線專屬；編輯部自訂 12-08）
// 白龍的眉稜、鼻樑上的小稜：沿主幹表面走的一根細管，兩端收尖，略浮出皮面。
// 原稿寫法：{ "use": "meiyu_ridge", "name": "brow", "s": [0.012, 0.03], "th": [0.5, 0.42], "r": 3.5, "lift": 1.5, "side": "both" }
//   s＝主幹的起訖（0 吻端～1 尾尖）；th＝起訖的截面角度（0 背中線，寫正數，遠近側自動加號）；r＝最粗處半徑；lift＝浮出皮面多少（世界單位）；
//   bulge＝最粗在哪（0～1，預設 0.45）；side 預設 both（遠側照畫、會被頭擋住）；fill／alpha 預設 body／bodyA；layer 預設 head，畫在 head 後。
export default function meiyuRidge(ctx, spec) {
  const { m, Tube, add, mul, mix } = ctx;
  const { sin, PI, max } = Math;
  const t = m.main, L = m.L, units = [], [s0, s1] = spec.s, [t0, t1] = spec.th, r = spec.r ?? 3.5, lift = spec.lift ?? 1.5, bq = spec.bulge ?? 0.45;
  const sides = spec.side === 'near' ? [-1] : spec.side === 'far' ? [1] : [1, -1];
  for (const sd of sides) {
    const pts = [], n = 9;
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1), u = mix(s0, s1, q) * L, th = sd * mix(t0, t1, q);
      const k = sin(PI * (q < bq ? 0.5 * q / bq : 0.5 + 0.5 * (q - bq) / (1 - bq)));
      pts.push(add(t.S(u, th), mul(t.Ng(u, th), lift * k - r * 0.5)));
    }
    const prof = [[0, 0, 0], [0.12, r * 0.5, r * 0.45], [bq, r, r * 0.8], [0.85, r * 0.55, r * 0.45], [1, 0, 0]];
    const tb = new Tube({ name: `${spec.name || 'ridge'}${sd > 0 ? 'F' : 'N'}`, pts, prof, frame: 'pt', step: 0.6 });
    units.push({ name: tb.name, layer: spec.layer || 'head', kind: 'knob', t: tb, u0: 0, u1: tb.L,
      ...(sd > 0 ? { before: spec.before || 'head' } : { after: spec.after || 'head' }),
      fill: spec.fill || 'body', alpha: spec.alpha || 'bodyA', shadow: false, rampIn: 3, rampOut: 3 });
  }
  return { units };
}
