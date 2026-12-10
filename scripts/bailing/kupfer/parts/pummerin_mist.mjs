// pummerin_mist（三、9 專屬，pummerin 線；編輯部自訂 12-08）：鐘口底下那團霧身子＝一根彎的半透明管（像鬼魂的下襬），
// 半徑沿管起伏一點，外形出雲團的波邊；線法自己登記：外框細、環線稀、中空（玻璃器版畫的 rim），紙底淡掉（clear）。
// 原稿：{ "use":"pummerin_mist", "tails":[{ name, pts:[[X,Y,z]…]（畫面座標＋離地，從鐘口裡往下）, prof:[[s, 半徑]…],
//          lumps?:{ n:5, amp:0.1, seed:1 }（外形波邊）, fill:"mist", alpha:"mistA", clear:0.8, zones?:[…]（照核心 zones，s 照這根管：尾端淡掉） }],
//   "layer":"mist", "before"/"after"? }
export default function pummerinMist(ctx, sp) {
  const { Tube, fromScreen, swell } = ctx;
  ctx.kind('pmMist', {
    hatch: { ring: { h: 13, W: 0.65, g: (s) => swell(s.D, 0.55, 0.98) }, long: false },
    outw: [0.2, 0.75], stipple: 9, blur: 2.4, glow: false, gilt: false, fill: 'mist', alpha: 'mistA', wet: 0, hammer: false,
  });
  const units = [], layer = sp.layer || 'mist';
  const ord = sp.before ? { before: sp.before } : sp.after ? { after: sp.after } : {};
  for (const [i, D] of (sp.tails || []).entries()) {
    const pts = D.pts.map(fromScreen), Lm = D.lumps || { n: 5, amp: 0.1, seed: 1 };
    const base = D.prof, rAt = (s) => { for (let k = 1; k < base.length; k++) if (s <= base[k][0]) { const [s0, r0] = base[k - 1], [s1, r1] = base[k], q = (s - s0) / Math.max(1e-6, s1 - s0); return r0 + (r1 - r0) * q; } return base[base.length - 1][1]; };
    const prof = [];
    for (let k = 0; k <= 40; k++) { const s = k / 40, w = 1 + (Lm.amp ?? 0.1) * Math.sin(2 * Math.PI * (Lm.n ?? 5) * s + (Lm.seed ?? 1)), r = rAt(s) * w; prof.push([s, r, r]); }
    const t = new Tube({ name: D.name || `mistTail${i}`, pts, prof, frame: 'z', step: 1, cap: true });
    units.push({ name: t.name, layer, kind: 'pmMist', t, ...ord, fill: D.fill || 'mist', alpha: D.alpha || 'mistA', clear: D.clear ?? 0.8, rampIn: 3, rampOut: 3, wet: 0, ...(D.zones ? { zones: D.zones } : {}) });
  }
  return { units };
}
