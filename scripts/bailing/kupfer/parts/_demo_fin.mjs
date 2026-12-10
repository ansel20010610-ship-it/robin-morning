// 示範部位模組（只為證明部位掛鉤通，不是正式部位；molch2 原稿沒有掛它）：沿主幹背中線長一片薄鰭。
// 原稿寫法：
//   "parts": [{ "use": "_demo_fin", "from": 0.6, "to": 0.9, "height": 46 }]
//   "palette": { …, "fin": "#b8452c", "finA": 0.62 }   ← 鰭的顏色與不透明度；異色、形態可以各自改這兩鍵
// 參數：from／to＝主幹中軸的 s（0 吻端、1 尾尖）；height＝鰭高、thick＝鰭厚（世界單位）；
//       layer＝放哪一層（預設 tail）；after＝畫在哪個單元後面（預設 tail）；fill／alpha＝調色盤的鍵（預設 fin／finA）
export default function demoFin(ctx, spec) {
  const { m, Tube, add, mul, mix, swell } = ctx;
  const L = m.L, s0 = spec.from ?? 0.6, s1 = spec.to ?? 0.9, H = spec.height ?? 46, TH = spec.thick ?? 0.9;

  // 新的 kind：鰭。環線沿截面走，在薄鰭上就成了一根根鰭條；不熔金、不描金
  ctx.kind('fin', {
    hatch: {
      ring: { h: 3.4, W: 1.25, g: (s) => swell(s.D, 0.12, 0.85) },
      long: { h: 6.5, W: 0.9, c: 0.5, g: (s) => swell(s.D, 0.6, 0.95, 1) },
    },
    outw: [0.5, 2.4], stipple: 3.4, blur: 1.2, glow: false, gilt: false,
  });

  // 鰭的中軸：沿主幹背中線（th＝0 朝上），往上抬鰭高的一半；截面＝很薄（a）很高（b）的橢圓＝一片立著的薄膜
  const n = 9, pts = [], prof = [];
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1), u = mix(s0, s1, q) * L, f = m.main.fr(u);
    const h = H * Math.sin(Math.PI * q) ** 0.7;
    pts.push(add(m.main.S(u, 0), mul(f.Up, h * 0.5 - 0.6))); // 往下埋 0.6，免得跟背線之間露一條縫
    prof.push([q, i === 0 || i === n - 1 ? 0 : TH, h * 0.5]);
  }
  const t = new Tube({ name: 'demoFin', pts, prof, frame: 'z', step: 0.8 });

  return {
    units: [{
      layer: spec.layer || 'tail', kind: 'fin', t, after: spec.after || 'tail',
      fill: spec.fill || 'fin', alpha: spec.alpha || 'finA', rampIn: 6, rampOut: 6,
    }],
  };
}
